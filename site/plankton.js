import * as THREE from 'three';
import { POKE_LIT, pokes } from './poke.js';

// Colonies ride folded sheets of water. A passing pressure front excites
// each cell once. The current carries the afterglow away from the strike.
const vertex = POKE_LIT + `
uniform float uPass, uPx;
uniform vec2 uStrike;
uniform vec3 uPilot;
attribute vec3 cell;
varying vec3 vLight;
void main() {
  vec3 p=position;
  float r=length(p-vec3(uStrike,0.));
  float t=uPass-.39;
  float age=t-r*.00068-cell.z*.13;
  float wake=smoothstep(-.06,.045,age)*exp(-max(age,0.)*(1.7+cell.y*3.));
  float phase=.007*p.x+.005*p.y+.002*p.z;
  p.xy+=vec2(31.*sin(phase+t*.7),22.*cos(phase+t*.43));
  p+=normalize(p-vec3(uStrike,0.))*88.*smoothstep(0.,1.12,age);
  // A short, curling eddy opens at the first loaded tailbeat.
  // Only the water close to the fish moves. The far particles drift on.
  vec3 trail=p-uPilot;
  float lag=uPass-8.57-length(trail)*.002;
  float push=smoothstep(0.,.31,lag)*(1.-smoothstep(.38,1.46,lag));
  p+=push*exp(-dot(trail,trail)*.000012)*vec3(-126.,trail.z*.65,-trail.y*.73);

  float swim=exp(-dot(trail,trail)*.000052)*smoothstep(7.7,8.6,uPass);
  float spark=pow(.5+.5*sin(phase*3.4+t*1.7+cell.y*12.),8.);
  float energy=5.7*wake+.85*swim+.068*spark*smoothstep(1.9,3.1,t);
  vec4 mv=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  if (gl_Position.w>20.) energy+=5.5*pokeLit(gl_Position.xy/gl_Position.w);
  float d=max(42.,-mv.z);
  float width=uPx*(3.7+18.*cell.x*cell.x)/d;
  gl_PointSize=clamp(width,2.,42.);
  vLight=mix(vec3(.015,.24,1.12),vec3(.09,1.23,1.49),cell.y)
    *energy*min(1.,.25*width*width)*(.25+cell.x*cell.x*1.8)*smoothstep(55.,220.,d)
    *(1.-smoothstep(9.,12.45,uPass));
}`;
const fragment = `
varying vec3 vLight;
void main(){
  vec2 p=gl_PointCoord-.5;
  float r=dot(p,p);
  gl_FragColor=vec4(vLight*(exp(-r*139.)+.17*exp(-r*22.)),0.);
}`;

export function plankton(uniforms) {
  let seed=912;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const xyz=[],cells=[];
  for(let i=0;i<176;i++){
    const x=(rand()-.5)*2050,y=(rand()-.57)*1950,z=-145-1500*rand();
    const a=rand()*6.283, slope=rand()*1.6-.8;
    for(let j=0;j<152;j++){
      const u=(rand()-.5)*696, width=11+98*rand()**3;
      const v=width*(rand()-.5)+36*Math.sin(u*.016+a)+u*slope;
      xyz.push(x+u,y+v+83*Math.sin(x*.012+u*.006),z+105*Math.sin(a+u*.008)+v*.48);
      cells.push(rand(),rand(),rand());
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('cell',new THREE.Float32BufferAttribute(cells,3));
  const cloud=new THREE.Points(geometry,new THREE.ShaderMaterial({
    uniforms:{...uniforms,uPoke:pokes},vertexShader:vertex,fragmentShader:fragment,transparent:true,
    depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,
    blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor
  }));
  cloud.frustumCulled=false;
  cloud.renderOrder=3;
  return cloud;
}
