// A single indexed surface shared by the school and the flock. Local +X points
// forward. Paired fins open into wings, the tail fans out and the snout becomes a bill.
import * as THREE from 'three';
import { SEA_COMMON } from './sea-glsl.js';
import { CLOUD_BASE, CLOUD_FOG } from './sky-glsl.js';

function anatomy() {
  const fish = [], bird = [], part = [], indices = [];
  function patch(rows, cols, sample) {
    const offset = part.length / 3;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      const [a, b, p] = sample(i / rows, j / cols, i);
      fish.push(...a); bird.push(...b); part.push(...p);
      if (!i || !j) continue;
      const k = offset + i * (cols + 1) + j;
      indices.push(k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1);
    }
  }
  // Cross sections: longitudinal position, half-height, half-width, spine offset.
  const body = [
    [-.74,.042,.025,0],[-.62,.058,.036,0],[-.43,.115,.075,.006],[-.2,.186,.116,.012],
    [.09,.231,.142,.015],[.32,.226,.14,.015],[.54,.192,.123,.018],[.68,.161,.103,.02],
    [.79,.13,.086,.016],[.87,.094,.062,.008],[.94,.053,.044,-.004],[1,0,0,-.018]
  ];
  const gull = [
    [-.43,.015,.015,.014],[-.32,.052,.05,.019],[-.19,.081,.072,.011],[-.07,.103,.087,0],
    [.08,.095,.095,0],[.19,.073,.067,.017],[.26,.06,.056,.047],[.32,.067,.059,.061],
    [.37,.05,.048,.063],[.392,.024,.023,.052],[.465,.013,.015,.049],[.51,0,0,.041]
  ];
  patch(body.length - 1, 10, (u, v, i) => {
    const a = Math.PI * 2 * v, c = Math.cos(a), s = Math.sin(a);
    const [x,y,z,h] = body[i], [l,w,d,r] = gull[i];
    return [[x,h+y*c,z*s],[l,w*c,r+d*s],[0,c,s]];
  });
  // Forked caudal fin and tail feathers
  patch(10, 2, (u,v) => {
    const y = 2*u-1, tip = Math.abs(y);
    return [[-.63-v*(.17+.27*tip),y*(.04+.245*v),0],
      [-.26-v*(.35-.055*tip+.014*Math.cos(u*31.4)),y*(.038+.093*v),.026+.032*v],[1,u,v]];
  });
  // Dorsal and anal fins flatten back into the body during the breach.
  for (const side of [-1,1]) patch(5,1,(u,v) => {
    const height = Math.sin(Math.PI*u) * v;
    return [[.42-.68*u-.18*height,side*(.16+.045*Math.sin(3*u)+height*(side>0?.14:.07)),0],
      [0,0,0],[2,u,v]];
  });
  for (const side of [-1,1]) {
    // An arched forearm with a rounded wrist. The hand carries overlapping
    // vanes, each with its own rachis, taper, sweep and tip deflection.
    const wing = [[.035,.157,-.18,0],[.12,.141,-.209,.018],[.21,.128,-.222,.046],
      [.32,.133,-.222,.083],[.43,.154,-.212,.113],[.52,.172,-.19,.13],
      [.59,.175,-.167,.134],[.65,.16,-.148,.13],[.72,.117,-.133,.116],
      [.79,.049,-.12,.09],[.85,-.03,-.108,.062],[.89,-.10,-.102,.044]];
    patch(wing.length-1, 4, (u,v,i) => {
      const [y,front,back,z] = wing[i], f = y/.89;
      return [[.42-.49*f-.16*(1-f)*v,-.025-.14*f,side*(.095+.17*f)],
        [front+(back-front)*v,side*y,z+.043*(1.-.66*f)*Math.sin(Math.PI*v)],[3,y/1.23,v]];
    });
    const tips = [[1.22,-.282],[1.204,-.324],[1.158,-.349],[1.086,-.352],
      [1.01,-.33],[.914,-.295],[.802,-.249],[.702,-.208]];
    tips.forEach(([endY,endX],i) => {
      const startY = .757-i*.027, startX = .062-.021*i;
      const dx = endX-startX, dy = endY-startY, len = Math.hypot(dx,dy);
      patch(5,2,(u,v,j) => {
        const w = [.024,.047,.056,.06,.048,.011][j]*(2*v-1);
        const x = startX+dx*u+.044*Math.sin(Math.PI*u)+w*dy/len;
        const y = startY+dy*u-w*dx/len;
        const z = .136-.30*(y-.60)+.011*Math.sin(Math.PI*v)-.002*i;
        return [[-.07,-.165,side*.265],[x,side*y,z],[4+i,u,v]];
      });
    });
  }
  const geo = new THREE.InstancedBufferGeometry();
  for (const [key, data] of [['position',fish],['aBird',bird],['aPart',part]])
    geo.setAttribute(key, new THREE.Float32BufferAttribute(data,3));
  geo.setIndex(indices);
  return geo;
}

const FLOCK_VS = `
uniform highp sampler2D uState;
attribute vec3 aBird, aPart;
varying vec3 vW, vN, vPart, vBody;
varying vec4 vLife;
varying float vSeed;
varying vec2 vMotion;
vec3 rot(vec4 q, vec3 p) { return p + 2.*cross(q.xyz, cross(q.xyz,p) + q.w*p); }
void main() {
  int id = gl_InstanceID;
  vec4 s = texelFetch(uState,ivec2(id,3),0);
  if (s.x <= .001 || s.z <= .001) { gl_Position = vec4(2.,2.,2.,1.); return; }
  vec3 center = texelFetch(uState,ivec2(id,0),0).xyz;
  vec4 q = texelFetch(uState,ivec2(id,1),0), move = texelFetch(uState,ivec2(id,4),0);
  float b = s.w, life = s.z;
  vSeed = fract(float(id)*.618034);
  vec4 fx = texelFetch(uState,ivec2(id,2),0);
  vLife = vec4(life,b,fx.z,s.y);
  vPart = aPart; vBody = position;
  float span = abs(aBird.y), side = sign(aBird.y);
  float f = smoothstep(0.,1.,b*(1.32-.32*min(1.,span)));
  if (aPart.x>3.5 && b<.001) { gl_Position = vec4(2.,2.,2.,1.); return; }
  vec3 p = mix(position,aBird,f);
  p.y *= mix(.88,1.09,vSeed);
  float wave = 3.35*p.x-move.y;
  // Keep the front third rigid even on the first kick. Bend along the
  // spine, rotating the cross section with it so the tail retains its girth.
  float bend = clamp((.46-p.x)/1.5,0.,1.);
  float amp = .35*move.x/(.71+move.x)*bend*bend*(1.-f);
  // Displace the trunk on the kick; the taper keeps the head steady.
  float kick = .079*smoothstep(.52,1.6,move.x)*(1.-f);
  amp += kick*bend;
  float slope = amp*(3.35*cos(wave)-1.333*sin(wave)/max(.06,bend));
  slope += .667*kick*sin(wave);
  p.x -= p.z*slope;
  p.z += amp*sin(wave);
  float individual = fract(vSeed*13.31);
  float phase = move.y - (.73+.53*individual)*span - .19*aPart.z*step(2.5,aPart.x)*(1.-smoothstep(.56,1.21,span));
  if (aPart.x>.5 && aPart.x<1.5) {
    p.y *= 1.+f*(.43*sin(phase-.6)+.78*(individual-.5))*aPart.z;
    p.z += .07*f*aPart.z*sin(phase-1.);
  }
  float flap = move.z*.69*sin(phase+.36*cos(phase));
  // On the banking pass, some birds gather their tails while others
  // spread the outer feathers to brake. Bend at the elbow and wrist.
  float bank = smoothstep(.72,.99,b)*smoothstep(.56,.9,move.z);
  if (aPart.x>.5 && aPart.x<1.5) {
    p.x += bank*(.09*(individual-.5)+.09*abs(aPart.y*2.-1.)*(vSeed-.5))*aPart.z;
    p.y *= 1.+bank*(.9*vSeed-.34)*aPart.z;
  }
  if (aPart.x > 2.5) {
    float wrist = smoothstep(.35+.15*vSeed,1.23,span);
    float tuck = .5+.5*cos(phase+.3);
    float roll = side*(.11*sin(move.y+vSeed*6.28)+.055*(individual-.5));
    float elbow = sin(span*2.55)*(.08*bank*sin(phase+6.28*individual)+.08*(vSeed-.5));
    // Fold the hand on the recovery stroke. Keep its arc smooth where
    // the flight feathers overlap the coverts and let the tips trail.
    float lift = flap+roll+wrist*(.46*(individual-.5)-.17*tuck);
    p.z += f*(span*lift+elbow);
    p.y *= 1.-f*(wrist*(.13*tuck+.07*bank*individual)+.32*lift*lift);
    p.x += f*(.58*elbow+wrist*(.21*(individual-.5)-.15*tuck-.11*bank*(1.-vSeed)+.08*side*roll));
    if (aPart.x>3.5) {
      float vane = (aPart.x-4.)/7., tip = aPart.y*aPart.y*f;
      float spread = .5+.5*sin(phase+.5*side+individual*4.);
      p.y += side*tip*(.5-vane)*(.015+.071*spread);
      p.x -= tip*(.012+.026*spread)*vane;
      p.z += tip*(.028*sin(phase+aPart.x*.9)+.033*(aPart.z-.5));
    }
  }
  vec3 n = vec3((position.x-.12)*.38,aPart.y,aPart.z*1.48);
  n.x -= slope*n.z;
  vN = rot(q,n);
  p.x *= smoothstep(0.,.24,life);
  p.yz *= smoothstep(0.,.75,life);
  vW = center + rot(q,p*(move.w*s.x) - vec3(0.,0.,3.*s.x));
  gl_Position = projectionMatrix * viewMatrix * vec4(vW,1.);
  vMotion = vec2(0.);
  if (life>=1. && gl_Position.w>10. && dot(fx.xyw,fx.xyw)>.001) {
    vec4 travel = projectionMatrix * viewMatrix * vec4(fx.xyw,0.);
    vMotion = .5*(travel.xy-gl_Position.xy*travel.w/gl_Position.w)/gl_Position.w;
  }
}`;

const FLOCK_FS = SEA_COMMON + CLOUD_BASE + CLOUD_FOG + `
varying vec3 vW, vN, vPart, vBody;
varying vec4 vLife;
varying float vSeed;
varying vec2 vMotion;
void main() {
  vec3 V = normalize(cameraPosition-vW);
  vec3 face = cross(dFdx(vW),dFdy(vW));
  face /= max(.000001,length(face));
  vec2 p = vBody.xy;
  float footprint = max(length(fwidth(p)),.0001);
  float detail = 1.-smoothstep(.022,.14,footprint);
  if (seaClip(vW)) discard;
  float b = vLife.y, fin = step(.5,vPart.x);
  vec3 smoothN = normalize(vN);
  if (dot(smoothN,face)<0.) smoothN = -smoothN;
  vec3 n = normalize(mix(smoothN,face,max(fin,b)));
  if (dot(n,V)<0.) n = -n;
  float wet = 1.-smoothstep(-16.,6.,vW.y-uYs-waveH(vW.xz));
  vec3 col = vec3(0.);
  if (wet > 0.) {
    // A dark dorsal stripe, silver belly and directional scale glints.
    float tint = fract(7.13*vSeed);
    float back = smoothstep(-.46+.21*tint,.65,vPart.y);
    float scale = texture2D(uNoise,p*vec2(.26,.41)+vSeed).g-.5;
    float speckle = texture2D(uNoise,p*vec2(.093,.157)+vSeed).r-.5;
    // Each scale has a slightly different surface slope. Let a wide
    // reflection replace the narrow highlight on sub-pixel fish.
    vec3 micro = texture2D(uNoise,p*vec2(.65,.71)+vSeed).gba-.5;
    vec3 R = reflect(-V,normalize(n+micro*(.15*detail)));
    float sky = smoothstep(-.28,.86,R.y+scale*.13*detail);
    float beam = max(dot(R,uSunW),0.);
    float ripples = texture2D(uNoise, R.xz*.26 + vW.xz*.0009 + uSeaT*.018).b;
    // Broken specular highlights on rows of overlapping scales.
    vec2 tile = (p+vec2(.045*p.y,.021*sin(5.*p.x)))*vec2(27.,35.);
    tile.x += .5*mod(floor(tile.y),2.);
    vec2 sc = fract(tile)-.5;
    float plate = texture2D(uNoise,(floor(tile)+.5)/37.+vSeed).a;
    float edge = exp(-abs(sc.x-.25+sc.y*sc.y*1.7)*10.);
    float fleck = (plate-.5+.34*edge)*smoothstep(.002,.022,.024-footprint)
      *(1.-smoothstep(.39,.6,p.x))*smoothstep(-.8,-.2,vPart.y);
    float silver = (.15+.85*sky)*(.69+1.05*ripples)*max(.08,.68+.38*vSeed+(.76*scale+.64*speckle+1.24*fleck)*detail);
    float glitter = mix(.21*pow(beam,14.),1.85*pow(beam,69.),detail*detail);
    glitter *= .11+1.55*smoothstep(.19,.87,ripples+.22*scale+.6*fleck);
    vec3 light = exp(-SIG*max(uYs-vW.y,0.)*.62)*uGlow;
    vec3 skin = mix(vec3(.77,.86,.85),mix(vec3(.016,.046,.065),vec3(.069,.143,.102),tint),back);
    float stripe = exp(-abs(vPart.y-.06)*22.)*detail;
    float band = exp(-abs(vPart.y+.12)*4.)*(.3+.7*sky);
    col = light*(skin*(.166+silver*.88)+band*vec3(.14,.24,.26)+vec3(.17,.28,.33)*stripe*sky
      + SUNC*(glitter+pow(beam,13.)*.15+vLife.z*sky*(.32+1.72*pow(beam,5.))));
    col *= 1.+causticAt(vW)*1.5;
    if (uBeamP.w > 0.) col += light*beamIn(vW)*vec3(.63,.74,.81);
    if (fin>.5) {
      float rays = .5+.5*cos(65.*vPart.y);
      col = mix(col,light*vec3(.024,.055,.063),.59+.25*detail*rays);
    } else {
      float eye = length(p-vec2(.737,.047));
      float gill = abs(p.x-.548-.06*cos(p.y*15.));
      float mouth = abs(p.y+.031+.17*(p.x-.91));
      float bars = smoothstep(.18,.85,vPart.y)*smoothstep(.48,.78,.5+.5*cos((40.+18.*tint)*p.x+6.*vPart.y+speckle*7.));
      col *= 1.-detail*(.58*exp(-gill*130.)+(.26+.32*tint)*bars*(1.-smoothstep(.25,.56,p.x))
        + .86*exp(-mouth*162.)*smoothstep(.81,.91,p.x));
      col += light*vec3(.31,.34,.31)*detail*exp(-gill*47.)*sky;
      float aa = max(.006,footprint*.43);
      vec3 iris = mix(vec3(.003,.006,.009),light*vec3(.57,.55,.32),smoothstep(.029-aa,.029+aa,eye));
      iris += light*.8*exp(-dot(p-vec2(.746,.062),p-vec2(.746,.062))*8000.);
      col = mix(col,iris,detail*(1.-smoothstep(.046-aa,.046+aa,eye)));
    }
  }
  if (wet<1.) {
    float sun = max(dot(-V,uSunA),0.), feather = step(2.5,vPart.x);
    float primary = step(3.5,vPart.x);
    float tips = mix(feather*smoothstep(.53,.81,vPart.y),.15+.85*vPart.y,primary);
    float barb = .53+.27*cos((87.+19.*vSeed)*vPart.y + 3.*vPart.z + vSeed*6.)+.2*sin(41.*vPart.y);
    float vane = abs(2.*vPart.z-1.);
    float thin = mix(feather*smoothstep(.4,1.,vPart.z)*(.4+.6*barb),
      smoothstep(.25,1.,vPart.y)*(.15+.65*vane),primary);
    float lit = max(dot(n,uSunA),0.);
    vec3 featherCol = mix(vec3(.11,.105,.098),vec3(.015,.016,.019),tips);
    float rachis = primary*exp(-vane*16.)*smoothstep(.12,.74,vPart.y);
    featherCol *= 1.+.33*rachis+.26*feather*(barb-.5);
    vec3 air = featherCol*(.37+.92*max(n.y,0.)+lit*1.3)*(.65+.55*vSeed);
    air += SUNC*vec3(1.,.65,.36)*pow(sun,10.)*(.19*thin+.024*pow(1.-clamp(dot(n,V),0.,1.),4.));
    // Wet scales retain a streak of skylight as the fish clears the wave.
    air += (1.-b)*vec3(.085,.078,.073)*pow(max(reflect(-V,n).y,0.),5.);
    air *= 1.-.88*uIn;
    col = mix(air,col,wet);
  }
  float heat = vLife.w;
  col += vec3(1.,.41,.09)*heat*heat*(.12+1.65*max(0.,1.-abs(dot(n,V))));
  col = cloudFog(seaFog(col,vW),vW);
  float coverage = 1.;
  if (dot(vMotion,vMotion)>.0000002) {
    vec2 shift = vMotion*vec2(uRes.x/uRes.y,1.);
    float angle = mod(floor(atan(shift.y,shift.x)*20.37183+.5),64.);
    coverage = (angle+64.*clamp(floor(length(shift)/.00092+.5),1.,14.))/1024.;
  }
  gl_FragColor = vec4(col,coverage);
}`;

export function createFlock(uniforms) {
  const mesh = new THREE.Mesh(anatomy(), new THREE.ShaderMaterial({
    uniforms, vertexShader: FLOCK_VS, fragmentShader: FLOCK_FS, side: THREE.DoubleSide
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}
