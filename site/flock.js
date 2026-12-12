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
    // Span, leading edge, trailing edge, dihedral. Unequal primary lengths
    // separate at the tip, with a curved wrist and cambered inner wing.
    const wing = [[.035,.16,-.19,0],[.17,.133,-.228,.028],[.32,.123,-.23,.068],
      [.49,.146,-.197,.117],[.61,.155,-.151,.132],[.73,.091,-.146,.116],
      [.82,.026,-.175,.087],[.865,-.009,-.216,.07],[.889,-.03,-.153,.059],
      [.942,-.084,-.245,.04],[.958,-.106,-.17,.03],[1.014,-.168,-.272,.012],
      [1.029,-.184,-.213,.005],[1.101,-.254,-.32,-.025],[1.116,-.274,-.284,-.03],[1.21,-.407,-.414,-.074]];
    patch(wing.length-1, 3, (u,v,i) => {
      const [y,front,back,z] = wing[i], f = y/1.21;
      return [[.42-.49*f-.16*(1-f)*v,-.025-.14*f,side*(.095+.17*f)],
        [front+(back-front)*v,side*y,z+.045*(1-f)*Math.sin(Math.PI*v)],[3,f,v]];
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
vec3 rot(vec4 q, vec3 p) { return p + 2.*cross(q.xyz, cross(q.xyz,p) + q.w*p); }
void main() {
  int id = gl_InstanceID;
  vec4 s = texelFetch(uState,ivec2(id,3),0);
  if (s.x <= .001 || s.z <= .001) { gl_Position = vec4(2.,2.,2.,1.); return; }
  vec3 center = texelFetch(uState,ivec2(id,0),0).xyz;
  vec4 q = texelFetch(uState,ivec2(id,1),0), move = texelFetch(uState,ivec2(id,4),0);
  float b = s.w, life = s.z;
  vSeed = fract(float(id)*.618034);
  vLife = vec4(life,b,texelFetch(uState,ivec2(id,2),0).z,s.y);
  vPart = aPart; vBody = position;
  float span = abs(aBird.y), f = smoothstep(0.,1.,b*(1.32-.32*span));
  vec3 p = mix(position,aBird,f);
  p.y *= mix(.88,1.09,vSeed);
  float wave = 3.35*p.x-move.y;
  // Keep the front third rigid even on the first kick. Bend along the
  // spine, rotating the cross section with it so the tail retains its girth.
  float bend = clamp((.46-p.x)/1.5,0.,1.);
  float amp = .35*move.x/(.71+move.x)*bend*bend*(1.-f);
  float slope = amp*(3.35*cos(wave)-1.333*sin(wave)/max(.06,bend));
  p.x -= p.z*slope;
  p.z += amp*sin(wave);
  float phase = move.y - .94*span - .24*aPart.z*step(2.5,aPart.x);
  float flap = move.z*.69*sin(phase+.36*cos(phase));
  if (aPart.x > 2.5) {
    float flex = f*span*flap;
    p.z += flex;
    p.y *= 1.-.29*f*flap*flap;
    p.x -= .07*flex*flex;
  }
  vec3 n = vec3((position.x-.12)*.38,aPart.y,aPart.z*1.48);
  n.x -= slope*n.z;
  vN = rot(q,n);
  vW = center + rot(q,p*(move.w*s.x*life) - vec3(0.,0.,3.*s.x));
  gl_Position = projectionMatrix * viewMatrix * vec4(vW,1.);
}`;

const FLOCK_FS = SEA_COMMON + CLOUD_BASE + CLOUD_FOG + `
varying vec3 vW, vN, vPart, vBody;
varying vec4 vLife;
varying float vSeed;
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
    float back = smoothstep(-.38,.78,vPart.y);
    float scale = texture2D(uNoise,p*vec2(.26,.41)+vSeed).g-.5;
    float speckle = texture2D(uNoise,p*vec2(.093,.157)+vSeed).r-.5;
    vec3 R = reflect(-V,n);
    float sky = smoothstep(-.28,.86,R.y+scale*.13*detail);
    float beam = max(dot(R,uSunW),0.);
    float silver = (.15+.85*sky)*(.68+.38*vSeed+(.52*scale+.43*speckle)*detail);
    vec3 light = exp(-SIG*max(uYs-vW.y,0.)*.62)*uGlow;
    vec3 skin = mix(vec3(.77,.86,.85),vec3(.032,.084,.105),back);
    float stripe = exp(-abs(vPart.y-.06)*22.)*detail;
    float band = exp(-abs(vPart.y+.12)*4.)*(.3+.7*sky);
    col = light*(skin*(.145+silver*.79)+band*vec3(.14,.24,.26)+vec3(.17,.28,.33)*stripe*sky
      + SUNC*(pow(beam,105.)*4.+pow(beam,13.)*.25+vLife.z*sky*1.4));
    col *= 1.+causticAt(vW)*1.5;
    if (uBeamP.w > 0.) col += light*beamIn(vW)*vec3(.63,.74,.81);
    if (fin>.5) {
      float rays = .5+.5*cos(65.*vPart.y);
      col = mix(col,light*vec3(.024,.055,.063),.59+.25*detail*rays);
    } else {
      float eye = length(p-vec2(.737,.047));
      float gill = abs(p.x-.548-.06*cos(p.y*15.));
      col *= 1.-.49*detail*exp(-gill*130.);
      float aa = max(.006,footprint*.43);
      vec3 iris = mix(vec3(.003,.006,.009),light*vec3(.57,.55,.32),smoothstep(.029-aa,.029+aa,eye));
      iris += light*.8*exp(-dot(p-vec2(.746,.062),p-vec2(.746,.062))*8000.);
      col = mix(col,iris,detail*(1.-smoothstep(.046-aa,.046+aa,eye)));
    }
  }
  if (wet<1.) {
    float sun = max(dot(-V,uSunA),0.), feather = step(2.5,vPart.x);
    float tips = feather*smoothstep(.63,.95,vPart.y);
    float barb = .5+.5*cos(99.*vPart.y + 3.*vPart.z);
    float thin = feather*smoothstep(.35,1.,vPart.z)*(.4+.6*barb);
    float lit = max(dot(n,uSunA),0.);
    vec3 featherCol = mix(vec3(.045,.051,.06),vec3(.006,.008,.011),tips);
    vec3 air = featherCol*(.29+.84*max(n.y,0.)+lit*1.3)*(.72+.42*vSeed);
    air += SUNC*vec3(1.,.68,.39)*pow(sun,12.)*(.105*thin+.053*pow(1.-clamp(dot(n,V),0.,1.),4.));
    // Wet scales retain a streak of skylight as the fish clears the wave.
    air += (1.-b)*vec3(.085,.078,.073)*pow(max(reflect(-V,n).y,0.),5.);
    air *= 1.-.88*uIn;
    col = mix(air,col,wet);
  }
  float heat = vLife.w;
  col += vec3(1.,.41,.09)*heat*heat*(.12+1.65*max(0.,1.-abs(dot(n,V))));
  col = cloudFog(seaFog(col,vW),vW);
  gl_FragColor = vec4(col,1.);
}`;

export function createFlock(uniforms) {
  const mesh = new THREE.Mesh(anatomy(), new THREE.ShaderMaterial({
    uniforms, vertexShader: FLOCK_VS, fragmentShader: FLOCK_FS, side: THREE.DoubleSide
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}
