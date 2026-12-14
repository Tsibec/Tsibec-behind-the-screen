import * as THREE from 'three';

// A tile of impacts smaller than the spacing of the global elevation map.
// Rims, ejecta and bowls share a height field, so low sunlight catches the
// same rim that breaks the skyline. Reuse at a second scale for regolith.
function impacts() {
  const n = 1024, mask = n-1, heights = new Float32Array(n*n);
  let seed = 381;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i=0;i<8700;i++) {
    const cx = random()*n, cy = random()*n, r = 32 / Math.sqrt(1+i*.155);
    const depth = r*(.14+.14*random()), stretch = .94+.12*random();
    // Weathered impacts lose part of the outer lip. Keep the impact
    // centres fixed, breaking the rim into ridges and short ejecta rays.
    const age = Math.sin(cx+cy);
    const fragments = [];
    const count = 13+Math.floor(1.54*r);
    for (let j=0; j<count; j++) fragments.push(Math.sin(cx*12.7+j*j*cy)*Math.cos(cy+j*cx));
    for (let y=Math.floor(cy-1.7*r);y<cy+1.7*r;y++) {
      for (let x=Math.floor(cx-1.7*r);x<cx+1.7*r;x++) {
        const dx = x-cx, dy = (y-cy)*stretch, d = Math.sqrt(dx*dx+dy*dy)/r;
        if (d>1.65) continue;
        const a = Math.atan2(dy,dx);
        const u = (a/(2*Math.PI)+.5)*count, j = Math.floor(u);
        const ray = fragments[j%count]*(1-(u-j))+fragments[(j+1)%count]*(u-j);
        const lip = d+Math.min(1,d)*(.052*ray+.026*Math.cos(3*a+cx));
        const rim = Math.max(0,1-Math.abs(lip-1)* (lip<1 ? 5 : 1.6));
        const debris = Math.max(0,1-1.7*Math.abs(lip-1.11));
        const h = (.31+.11*age)*rim*rim + .12*debris*ray
          - Math.min(.76,Math.max(0,1-lip*lip))*(.92+.21*age);
        heights[(y&mask)*n+(x&mask)] += depth*h;
      }
    }
  }
  const data = new Uint8Array(n*n);
  for (let i=0;i<data.length;i++) data[i] = Math.min(255,Math.max(0,180+13*heights[i]+(random()-.5)*3));
  const tex = new THREE.DataTexture(data,n,n,THREE.RedFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const surface = `
uniform sampler2D uHeight, uCraters;
uniform vec4 uFlight;
varying vec2 vGround;
varying vec3 vEye;
const float R = 54.;
vec2 mapUV(vec2 p){ return vec2(.337,.43)+p*vec2(.003,.006); }
float dem(vec2 p){ return textureLod(uHeight,mapUV(p),0.).r-.49; }
float impact(vec2 p, float mip){ return textureLod(uCraters,p/16.,mip).r-.706; }
float altitude(vec2 p){
  float rock = dem(p);
  float ridge = dem(p*2.65+4.);
  float spine = p.y-.22*p.x+1.65*rock+.54*ridge+.55*sin(p.x*.96+.56);
  float flank = exp(-spine*spine*(.48+1.2*abs(rock)));
  float shelf = exp(-.21*(p.x+2.7)*(p.x+2.7));
  float crest = .63+1.54*rock+.58*ridge+.48*shelf+.31*exp(-.86*(p.x-1.4)*(p.x-1.4));
  float talus = dem(p*7.9+19.);
  return rock*.74 + talus*.13 + impact(p+.15*rock,0.)*.27
    + flank*(crest+.38*talus+.13*dem(p*15.4+1.));
}`;

const vertexShader = surface + `
void main(){
  // Non-uniform angular spacing resolves the ground at the camera and
  // extends past the tangent point without a far-plane seam.
  vec2 v = vec2(uv.x*2.-1.,uv.y);
  vec2 arc = v*(.037+1.534*v*v*v*v);
  vec2 p = R*arc+vec2(uFlight.x,uFlight.y);
  float h = altitude(p);
  vec3 P = (R+h)*vec3(sin(arc.x),cos(arc.x)*cos(arc.y),cos(arc.x)*sin(arc.y));
  P.y -= R+uFlight.z;
  vGround = p;
  vEye = -P;
  float c = cos(uFlight.w), s = sin(uFlight.w);
  vec3 cam = vec3(P.x,c*P.y-s*P.z,-s*P.y-c*P.z);
  gl_Position = projectionMatrix*vec4(cam*128.,1.);
}`;

const fragmentShader = surface + `
uniform sampler2D uLunar;
void main(){
  vec2 p = vGround, arc = (p-uFlight.xy)/R;
  vec3 eye = normalize(vEye);
  float foot = max(length(dFdx(p)),length(dFdy(p)));
  float stepH = clamp(foot,.009,.22);
  vec2 x = vec2(stepH,0.), z = x.yx;
  float h = altitude(p);
  vec2 slope = vec2(altitude(p+x)-altitude(p-x),altitude(p+z)-altitude(p-z))/(2.*stepH);
  // Use a rotated second scale for the fine impacts, filtered by projected size.
  vec2 q = mat2(.74,.67,-.67,.74)*p*6.3+3.6;
  float mip = max(0.,log2(max(.001,foot*403.)));
  vec2 granular = vec2(impact(q+vec2(.017,0.),mip)-impact(q-vec2(.017,0.),mip),
    impact(q+vec2(0.,.017),mip)-impact(q-vec2(0.,.017),mip));
  slope += mat2(.74,-.67,.67,.74)*granular*6.;
  // Low-angle sunlight resolves fine regolith inside the smooth basins.
  vec2 grit = mat2(.92,-.394,.394,.92)*p*31.+4.;
  float lod = max(0.,log2(max(.001,foot*1984.)));
  vec2 facets = vec2(impact(grit+vec2(.018,0.),lod)-impact(grit-vec2(.018,0.),lod),
    impact(grit+vec2(0.,.018),lod)-impact(grit-vec2(0.,.018),lod));
  slope += mat2(.92,.394,-.394,.92)*facets*3.6;
  // Project coarse chips across the two opposing slopes. Use the same
  // height map at a non-integer scale to avoid repeating impact rows.
  vec2 shard = mat2(.84,.54,-.54,.84)*p*2.37 + 9.1;
  float ml = max(0.,log2(max(.001,foot*152.)));
  vec2 ds = vec2(.0095,0.);
  vec2 debris = vec2(impact(shard+ds,ml)-impact(shard-ds,ml),
    impact(shard+ds.yx,ml)-impact(shard-ds.yx,ml));
  slope += mat2(.84,-.54,.54,.84)*debris*(2.6+min(3.,length(slope)*8.));
  vec3 N = normalize(vec3(sin(arc.x)-slope.x,cos(arc.x)*cos(arc.y),sin(arc.y)-slope.y));
  vec3 sun = normalize(vec3(.89,.245,.45));
  float light = max(0.,dot(sun,N));
  // Track the highest occluder angle first. Filter the silhouette by its
  // projected width, including the far wall seen across a shallow crater.
  float horizon = -1.;
  for (int j=0;j<13;j++){
    float dist = .034*exp2(.62*float(j));
    float height = altitude(p+dist*sun.xz)-h-dist*(sun.y+dot(arc,sun.xz)+.5*dist/R);
    horizon = max(horizon,height/dist);
  }
  float penumbra = .006+clamp(fwidth(horizon)*.67,.002,.093);
  float shadow = 1.-smoothstep(-penumbra,penumbra,horizon);
  vec3 albedo = texture2D(uLunar,mapUV(p)).rgb;
  vec3 flecks = texture2D(uLunar,mapUV(p*49.+17.)).rgb;
  vec3 fines = texture2D(uLunar,mapUV(p*139.6+q*.7+17.)).rgb;
  vec3 rock = albedo*albedo*(.42+flecks*.65+fines*.33);
  float limb = light/max(.06,light+max(0.,dot(eye,N)));
  // Zero transmission to the sparks behind the ridge.
  gl_FragColor = vec4(rock*(vec3(.005,.006,.009)*(.49+.93*max(0.,N.y))+vec3(.93,.94,.95)*shadow*(.67*light+.58*limb)),0.);
}`;

const smooth = x => x<=0 ? 0 : x>=1 ? 1 : x*x*(3-2*x);
export function lunarPass(scene,albedo,terrain) {
  const flight = new THREE.Vector4();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1,1,288,196),new THREE.ShaderMaterial({
    uniforms:{uLunar:{value:albedo},uHeight:{value:terrain},uFlight:{value:flight},uCraters:{value:impacts()}},
    vertexShader,fragmentShader,depthTest:false,depthWrite:false
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -8;
  mesh.visible = false;
  scene.add(mesh);
  return {mesh,frame(seconds) {
    mesh.visible = seconds>76.6 && seconds<88.1;
    if (!mesh.visible) return;
    const approach = smooth((seconds-76.6)/4.72), lift = smooth((seconds-82.1)/1.84);
    const rise = smooth((seconds-83.5)/2.7), leave = smooth((seconds-85.12)/2.98);
    const h = .48 + 49*(1-approach)**3 + 1.24*lift + .4*rise + 132*leave**3;
    const clearance = .123*smooth((seconds-79.2)/1.45)*(1-smooth((seconds-82.4)/1.18));
    const pitch = clearance-.29*smooth((seconds-77.56)/2.85)+.34*smooth((seconds-80.6)/2.6)-.059*rise+.35*leave;
    flight.set(.53*Math.sin(seconds*1.04+1.5),(seconds-83.62)*1.64,h,pitch);
  }};
}
