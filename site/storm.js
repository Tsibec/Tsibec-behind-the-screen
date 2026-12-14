// The cloud light, rain and birds share the same flash envelope.
import * as THREE from 'three';

const RAIN_VS = `
uniform vec2 uRes;
uniform vec4 uStorm;
uniform float uRain;
varying vec2 vSide;
varying float vLight;
void main(){
  float t = uStorm.x;
  float id = float(gl_InstanceID);
  vec3 seed = fract(vec3(id)*vec3(.13871,.26943,.35317));
  seed += dot(seed,seed.zxy+19.19);
  seed = fract((seed.xxy+seed.yzz)*seed.zyx);
  // Recycle in a box around the moving camera. Project both ends
  // of a short exposure so the closest drops stream past the lens.
  float gust = sin(t*2.6)+.36*sin(t*6.8);
  vec3 drift = vec3(-.38*t+.031*gust,-t*(1.02+.32*seed.x),.16*t);
  vec3 box = fract(seed+drift*.51)-.5;
  vec3 p = mat3(viewMatrix)*box;
  vec3 v = mat3(viewMatrix)*vec3(-.38+.08*cos(t*2.6)+.075*cos(t*6.8),-1.02-.32*seed.x,.16);
  float z = max(-p.z,.055);
  vec2 f = vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
  vec2 len = (v.xy+p.xy*v.z/z)*f/z*(.003+.003*seed.y);
  vec2 side = normalize(vec2(-len.y,len.x)*uRes.yx);
  float radius = (.62+.067/z)*max(1.,min(uRes.x,uRes.y)/610.);
  vec2 pt = f*p.xy/z+position.y*len+position.x*side*radius*2./uRes;
  gl_Position = vec4(pt,.5,1.);
  vSide = position.xy;
  float edge = max(abs(box.x),max(abs(box.y),abs(box.z)));
  vLight = uRain*smoothstep(.055,.135,-p.z)*(1.-smoothstep(.39,.50,edge))
    *(.008+.094*seed.z*seed.z)*(.72+.11/z)*(1.+2.*uStorm.w);
}`;
const RAIN_FS = `
varying vec2 vSide;
varying float vLight;
void main(){
  float blur = exp(-3.8*vSide.x*vSide.x)*(1.-vSide.y*vSide.y);
  gl_FragColor = vec4(vec3(.65,.81,1.)*(vLight*blur),0.);
}`;
export function rainSheet(U) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, -1,1,0, 1,1,0],3));
  g.setIndex([0,1,2,2,1,3]);
  g.instanceCount = 3700;
  const rain = new THREE.Mesh(g,new THREE.ShaderMaterial({
    uniforms: U, vertexShader: RAIN_VS, fragmentShader: RAIN_FS,
    side: THREE.DoubleSide, depthWrite: false, depthTest: false, transparent: true,
    blending: THREE.AdditiveBlending, premultipliedAlpha: true, forceSinglePass: true,
  }));
  rain.frustumCulled = rain.visible = false;
  return rain;
}
