import { askPicture, ASK_SHAPE } from './ask.js';
import * as THREE from 'three';
import { pokes } from './poke.js';

// A tile of impacts smaller than the spacing of the global elevation map.
// Rims, ejecta and bowls share a height field, so low sunlight catches the
// same rim that breaks the skyline. Reuse at a second scale for regolith.
export function impacts() {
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

export const surface = `
uniform sampler2D uHeight, uCraters;
uniform vec4 uFlight; uniform vec3 uLamp;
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
  // Turn the fine relief across the flight path. Stop before the
  // poles, where a single repeated row would run across the frame.
  vec2 debris=mat2(.81,.586,-.586,.81)*p;
  float talus = dem(vec2(debris.x*7.9+19.,58.*sin(debris.y*.136+.33)));
  return rock*.74 + talus*.13 + impact(p+.15*rock,0.)*.27
    + flank*(crest+.38*talus+.13*dem(p*15.4+1.));
}`;

const vertexShader = surface + `
void main(){
  // Anchor the dense strip to the actual flight corridor. Only the
  // spherical projection moves. A given rim keeps its vertices throughout.
  vec2 v=uv*2.-1.;
  vec2 skirt=max(abs(v)-vec2(.64,.78),0.)/vec2(.36,.22);
  vec2 p=v*vec2(5.,14.)+sign(v)*skirt*skirt*skirt*vec2(77.,68.);
  vec2 arc=(p-uFlight.xy)/R;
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
uniform sampler2D uLunar,uBaked;
uniform float uReady; uniform vec4 uSpark;
void main(){
  vec2 p = vGround, arc = (p-uFlight.xy)/R;
  vec3 eye = normalize(vEye);
  float foot = max(length(dFdx(p)),length(dFdy(p)));
  vec2 tile=p/24.+.5;
  vec3 bake=texture2D(uBaked,tile,-.48).rgb;
  float coverage=(1.-smoothstep(10.,11.9,max(abs(p.x),abs(p.y))))*uReady;
  vec2 slope=(bake.rg-.5)*3.;
  if(coverage<1.){
    float span=clamp(foot,.018,.33);
    vec2 x=vec2(span,0.), z=x.yx;
    vec2 farSlope=vec2(altitude(p+x)-altitude(p-x),altitude(p+z)-altitude(p-z))/(2.*span);
    slope=mix(farSlope,slope,coverage);
  }
  // Use a rotated second scale for the fine impacts, filtered by projected size.
  vec2 q = mat2(.74,.67,-.67,.74)*p*6.3+3.6;
  float mip = max(0.,log2(max(.001,foot*403.)));
  vec2 granular = vec2(impact(q+vec2(.017,0.),mip)-impact(q-vec2(.017,0.),mip),
    impact(q+vec2(0.,.017),mip)-impact(q-vec2(0.,.017),mip));
  slope += mat2(.74,-.67,.67,.74)*granular*7.2;
  // Low-angle sunlight resolves fine regolith inside the smooth basins.
  vec2 grit = mat2(.92,-.394,.394,.92)*p*31.+4.;
  float lod = max(0.,log2(max(.001,foot*1984.)));
  vec2 facets = vec2(impact(grit+vec2(.018,0.),lod)-impact(grit-vec2(.018,0.),lod),
    impact(grit+vec2(0.,.018),lod)-impact(grit-vec2(0.,.018),lod));
  slope += mat2(.92,.394,-.394,.92)*facets*4.2;
  // Project coarse chips across the two opposing slopes. Use the same
  // height map at a non-integer scale to avoid repeating impact rows.
  vec2 shard = mat2(.84,.54,-.54,.84)*p*2.37 + 9.1;
  float ml = max(0.,log2(max(.001,foot*152.)));
  vec2 ds = vec2(.0095,0.);
  vec2 debris = vec2(impact(shard+ds,ml)-impact(shard-ds,ml),
    impact(shard+ds.yx,ml)-impact(shard-ds.yx,ml));
  slope += mat2(.84,-.54,.54,.84)*debris*(2.8+min(4.,length(slope)*9.));
  vec3 N = normalize(vec3(sin(arc.x)-slope.x,cos(arc.x)*cos(arc.y),sin(arc.y)-slope.y));
  vec3 sun = normalize(vec3(.89,.298,.45));
  float light = max(0.,dot(sun,N));
  float shadow=mix(smoothstep(0.,.13,light),smoothstep(.42,.58,bake.b)*smoothstep(0.,.104,light),coverage);
  vec3 albedo = texture2D(uLunar,mapUV(p)).rgb;
  vec3 flecks = texture2D(uLunar,mapUV(p*49.+17.)).rgb;
  vec3 fines = texture2D(uLunar,mapUV(p*139.6+q*.7+17.)).rgb;
  vec3 rock = albedo*albedo*(.42+flecks*.65+fines*.33);
  vec3 glowOut = vec3(0.);
  float limb = light/max(.06,light+max(0.,dot(eye,N)));
  // Somebody left one on: a pool of screen light on the dust in the ridge's shadow, breathing with its cursor
  vec2 from = p-uLamp.xy; float reach = length(from);
  if (uLamp.z > 0. && reach < 1.6) {
    vec3 toward = normalize(vec3(-from.x,.085,-from.y)); vec3 NL = normalize(vec3(-slope.x,1.,-slope.y));
    float lit = max(0.,dot(toward,NL))*.9+.10; lit *= .010/(reach*reach+.010)*exp(-reach*1.6);
    // Its light goes out of the front, toward us
    lit *= .16+.84*smoothstep(.25,-.55,from.y/max(reach,1e-3));
    lit = lit/(1.+.9*lit); glowOut = vec3(.20,.78,.92)*lit*uLamp.z*(.35+4.*albedo.r*albedo.r*(.6+.8*flecks.r));
  }
  // The ✻ comes by low over the ridge and the ground under it goes gold, every rim on its near side catching (uSpark: where, how bright)
  if (uSpark.w > 0.) {
    vec3 to = uSpark.xyz + vEye; float d2 = dot(to,to); vec3 T = to/sqrt(d2);
    float face = max(0.,dot(N,T)-.06)/.94;
    float gold = uSpark.w*face*face/(d2+1.1)*(.14+.86*shadow)*.52*(.04+3.2*albedo.r*albedo.r*(.5+.9*flecks.r));
    glowOut += vec3(1.,.58,.22)*gold/(1.+.9*gold);
  }
  // Zero transmission to the sparks behind the ridge.
  gl_FragColor = vec4(rock*(vec3(.009,.011,.015)*(.38+1.21*max(0.,N.y))+vec3(.93,.94,.95)*shadow*(.67*light+.58*limb))+glowOut,0.);
}`;

// The screen itself, standing a little crooked in the dust. Same projection as the ground it stands on
const lampVS = surface + `
varying vec2 vQ;
void main(){
  vQ = position.xy*2.5; float tilt=.10; float big=uLamp.x>0.?1.7:1.; vec2 q=vec2(position.x*.1875,(position.y*1.25+.42)*.096)*big;   // a wide frame sees it from further off
  q=vec2(q.x*cos(tilt)-q.y*sin(tilt),q.x*sin(tilt)+q.y*cos(tilt));
  vec2 p=uLamp.xy, arc=(p-uFlight.xy)/R; float h=altitude(p)+q.y;
  vec3 P=(R+h)*vec3(sin(arc.x),cos(arc.x)*cos(arc.y),cos(arc.x)*sin(arc.y)); P.y-=R+uFlight.z; P.x+=q.x;
  float c=cos(uFlight.w), s=sin(uFlight.w); gl_Position=projectionMatrix*vec4(vec3(P.x,c*P.y-s*P.z,-s*P.y-c*P.z)*128.,1.);
}`;
const lampFS = `
uniform vec3 uLamp; uniform float uClock,uSaid; uniform sampler2D uWords; uniform vec3 uWordsN; varying vec2 vQ;
float box(vec2 p, vec2 a, vec2 b){ vec2 w=fwidth(p)*.7+1e-4, l=smoothstep(a-w,a+w,p)*(1.-smoothstep(b-w,b+w,p)); return l.x*l.y; }
float slab(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float soft(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y); }
void main(){
  // An old set in a thick rounded case, standing where it was put down: the back of it shows past the front, dust lies along its top and has drifted over its foot
  vec2 P=vQ*vec2(1.5625,1.); float px=max(fwidth(P.y),1e-4);
  float front=slab(P,vec2(1.56,1.),.17), back=slab(P-vec2(-.13,.085),vec2(1.50,.96),.20), body=min(front,back);
  float drift=-.90+.13*soft(vec2(P.x*1.7,3.))+.05*soft(vec2(P.x*6.,9.))+.16*smoothstep(.5,1.6,P.x)+.07*smoothstep(-.9,-1.6,P.x);
  float buried=smoothstep(drift+px,drift-px,P.y);
  float in_=smoothstep(px*.7,-px*.7,body)*(1.-buried);
  vec2 G=P-vec2(0.,.03); G+=G*dot(G,G)*vec2(.018,.030); float gl=slab(G,vec2(1.42,.86),.16);
  float glass=smoothstep(px*.7,-px*.7,gl);
  // "> " and a cursor that has been blinking for who knows how long
  vec2 c=(vQ-vec2(-.62,.34))*vec2(1.55,1.); float gt=(1.-smoothstep(.05,.11,abs(abs(c.y)-(.17-c.x*1.0)*.9)))*step(-.05,c.x)*step(c.x,.20);
  // It types what the school typed, as they come over the hill. Knock, and two marks turn up on the line below
  float typed=clamp(floor((uClock-80.35)/(1.2/uWordsN.y)),0.,uWordsN.y); vec2 a=vec2(-.40,.34-.22*uWordsN.z), sz=vec2(1.18,.44*uWordsN.z), t=(vQ-a)/sz; float edge=typed*uWordsN.x;
  float words=(t.x>0.&&t.x<min(edge,1.)&&t.y>0.&&t.y<1.)?smoothstep(.12,.62,texture2D(uWords,t).r):0., cx=a.x+sz.x*edge+.02;
  float cur=box(vQ,vec2(cx,.34-.20*uWordsN.z),vec2(cx+.10*uWordsN.z,.34+.20*uWordsN.z))*max(step(fract(uClock*.9),.55),step(typed,uWordsN.y-.5)*step(.5,typed))+box(vQ,vec2(-.62,-.44),vec2(-.46,-.04))*step(.5,uSaid)+box(vQ,vec2(-.34,-.44),vec2(-.18,-.04))*step(1.5,uSaid);
  // Somebody knocked here too, once: the crack is still in its corner
  vec2 k=G-vec2(1.02,-.50); float kr=length(k), ka=atan(k.y,k.x), crack=0., split=0.;
  for(int i=0;i<11;i++){ float f=float(i), a=f*.5712+.5*hash(vec2(f,2.)), len=.18+1.15*pow(hash(vec2(f,5.)),1.8);
    // Straight runs with a kink or two, hair-thin, thinning out as they go
    float kink=(hash(vec2(f,floor(kr*5.)))-.5)*.05+(hash(vec2(f,8.))-.5)*.30*max(kr-.25,0.); vec2 dir=vec2(cos(a),sin(a)); float along=dot(k,dir), d=abs(dot(k,vec2(-dir.y,dir.x))-kink*kr*2.);
    if(along>0.) crack=max(crack,smoothstep(px*.8+.006*(1.-kr/len),0.,d)*smoothstep(len,len*.55,kr)*(.45+.55*hash(vec2(f,floor(kr*9.))))); }
  float sector=floor((ka+3.1416)/.5712), chord=kr*cos(fract((ka+3.1416)/.5712)*.5712-.2856);
  crack=max(crack,smoothstep(px*.8+.004,0.,abs(chord-.10-.05*hash(vec2(sector,1.))))*step(.35,hash(vec2(sector,4.)))*.6); split=smoothstep(.11,.02,kr);
  // Light in the tube: brightest in the middle, thin lines across it when near, a slow bar rolling up, and dust on the outside of the glass
  float grime=.62+.38*smoothstep(-.9,.25,P.y+.35*soft(P*2.3)), lines=1.-.16*smoothstep(.020,.006,px)*(.5+.5*sin(G.y*150.)), roll=1.+.10*exp(-pow(fract(G.y*.5+.5-uClock*.23)-.5,2.)*90.);
  vec3 tube=vec3(.045,.29,.36)*(1.28-.55*dot(G*vec2(.55,.8),G*vec2(.55,.8)))*grime*lines*roll+vec3(.10,.42,.48)*smoothstep(.09,-.02,gl+.06)*smoothstep(-.10,0.,gl)*.20;
  tube+=(vec3(.55,.95,1.)*gt*.9+vec3(1.,.50,.30)*cur*1.5+vec3(.75,1.,1.)*words*1.3)*(1.-.5*split);
  tube=mix(tube,vec3(.55,.95,1.)*.85,crack*.55); tube*=1.-.45*split*(1.-crack);
  // The case: its bevel round the glass takes the glow, the rest of it is only just there; dust on top is what the sky lights
  float bevel=smoothstep(.115,.0,gl)*(1.-glass), side=(1.-smoothstep(px*.7,-px*.7,front));
  vec3 shell=vec3(.016,.021,.025)+vec3(.05,.26,.31)*bevel*bevel*.75+vec3(.030,.036,.044)*smoothstep(.05,0.,abs(front+.02))*step(P.y,.95);
  shell=mix(shell,vec3(.024,.028,.034)*(.7+.6*smoothstep(.6,1.1,P.y)),side);
  float cap=smoothstep(.045+.055*soft(vec2(P.x*5.,1.)),.0,-body)*smoothstep(.55,.95,P.y); shell=mix(shell,vec3(.17,.175,.18)*(.6+.6*soft(P*21.)),cap*.85);
  vec3 col=mix(shell,tube,glass);
  gl_FragColor=vec4(col*uLamp.z*in_,0.); if(in_<.02) discard;
}`;
const smooth = x => x<=0 ? 0 : x>=1 ? 1 : x*x*(3-2*x);
export function lunarPass(scene,albedo,terrain) {
  const flight = new THREE.Vector4();
  const ready={value:0};
  const baked=new THREE.TextureLoader().load(new URL('./lunar-light.webp', import.meta.url).href,()=>{ready.value=1;});
  baked.anisotropy=4;
  const lamp={value:new THREE.Vector3(.37,-1.30,0)}, clock={value:0}, said={value:0};
  const spark={value:new THREE.Vector4()}, sv=new THREE.Vector3();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1,1,360,512),new THREE.ShaderMaterial({
    uniforms:{uBaked:{value:baked},uReady:ready,uLunar:{value:albedo},uHeight:{value:terrain},uFlight:{value:flight},uLamp:lamp,uSpark:spark,uCraters:{value:impacts()}},
    vertexShader,fragmentShader,depthTest:false,depthWrite:false
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -8;
  mesh.visible = false;
  scene.add(mesh);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({uniforms:{...mesh.material.uniforms,uClock:clock,uSaid:said,uWords:{value:askPicture()},uWordsN:{value:new THREE.Vector3(...ASK_SHAPE)}},vertexShader:lampVS,fragmentShader:lampFS,depthTest:false,depthWrite:false,side:THREE.DoubleSide}));
  left.frustumCulled = false; left.renderOrder = -7; left.visible = false; scene.add(left);
  return {mesh,left,frame(seconds, aspect = 2, camera = null, star = null) {
    clock.value=seconds; if (aspect<1.35) lamp.value.set(-.215,-1.36,0); else lamp.value.set(.37,-1.30,0); 
    // Knock while it is in sight and it knocks back: two flashes, and two marks where its cursor was
    let age = -1; for (const p of pokes.value) if (p.z >= 0 && (age < 0 || p.z < age)) age = p.z;
    const beat = x => x < 0 ? 0 : Math.exp(-x*9), reply = age < 0 ? 0 : beat(age-.42)+beat(age-.68); said.value = age < .42 ? 0 : age < .68 ? 1 : 2;
    lamp.value.z=smooth((seconds-79.4)/.8)*(1+1.5*reply); left.visible=seconds>79.4 && seconds<84.4;
    mesh.visible = seconds>76.6 && seconds<88.1;
    if (!mesh.visible) return;
    const approach = smooth((seconds-76.6)/4.72), lift = smooth((seconds-82.1)/1.84);
    const rise = smooth((seconds-83.5)/2.7), leave = smooth((seconds-85.12)/2.98);
    const h = .48 + 49*(1-approach)**3.62 + 1.24*lift + .4*rise + 132*leave**3;
    const clearance = .123*smooth((seconds-79.2)/1.45)*(1-smooth((seconds-82.4)/1.18));
    const pitch = clearance-.29*smooth((seconds-77.56)/2.85)+.34*smooth((seconds-80.6)/2.6)-.059*rise+.35*leave;
    flight.set(.53*Math.sin(seconds*1.04+1.5),(seconds-83.62)*1.64,h,pitch);
    const glow = star && camera ? smooth((seconds-78.6)/1.1)*(1-.86*smooth((seconds-81.3)/1.5))*(1-smooth((seconds-84.6)/1.6)) : 0; spark.value.w = 0;
    if (glow > 0) {
      sv.copy(star).applyMatrix4(camera.matrixWorldInverse).normalize().multiplyScalar(5.2-2.2*smooth((seconds-78.9)/1.1));   // nearer as it drops, so the light walks up the slope to the foot of the ridge and never sits inside it
      const c = Math.cos(pitch), s = Math.sin(pitch);
      spark.value.set(sv.x, c*sv.y-s*sv.z, -s*sv.y-c*sv.z, 2.1*glow);
    }
  }};
}
