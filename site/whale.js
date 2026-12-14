import * as THREE from 'three';
import { elapsed } from './clock.js';
import { SKIN_VS, SKIN_FS, SUSPENSION_VS, SUSPENSION_FS } from './whale-glsl.js';

const ease = (a,b,t) => THREE.MathUtils.smoothstep(t,a,b);
const tau = 2*Math.PI;

// One continuous series of sections from the broad rostrum through
// the deep chest and into the narrow, vertically keeled tail stock.
// Each row is distance aft, centre height, depth radius, lateral radius.
const profile = [
  [0,8,1,1],[11,6,33,71],[41,4,62,117],[105,5,91,165],
  [260,3,146,225],[510,12,208,264],[770,21,267,288],
  [1010,25,309,305],[1270,21,322,310],[1520,17,304,291],
  [1740,16,277,265],[1890,24,249,239],[2090,31,206,170],
  [2270,22,157,105],[2480,15,123,76],[2640,12,99,60],
  [2750,13,81,71],[2830,15,59,108],[2930,15,30,66],[3000,15,1,1]
];
function section(x) {
  let j=1;
  while (j<profile.length-1 && profile[j][0]<x) j++;
  const a=profile[j-1],b=profile[j],p=profile[Math.max(0,j-2)],q=profile[Math.min(profile.length-1,j+1)];
  const h=b[0]-a[0],u=(x-a[0])/h,v=1-u;
  return [1,2,3].map(k=>a[k]+(b[k]-a[k])*u*u*(3-2*u)+u*v*h*
    (v*(b[k]-p[k])/(b[0]-p[0])-u*(q[k]-a[k])/(q[0]-a[0])));
}
function skin() {
  const positions=[], features=[], faces=[];
  function sweep(rows,sides,kind,sample) {
    for(let i=0;i<=rows;i++) {
      const start=positions.length/3;
      for(let j=0;j<sides;j++) {
        const u=i/rows, a=tau*j/sides;
        positions.push(...sample(u,a));
        features.push(kind,u,Math.cos(a));
        if(i) {
          const l=start+j,r=start+(j+1)%sides;
          faces.push(l-sides,l,r,r,r-sides,l-sides);
        }
      }
    }
  }
  sweep(156,96,0,(u,a)=>{
    const x=1500*(1-Math.cos(Math.PI*u)),[cy,h,w]=section(x);
    const jaw=Math.exp(-((Math.cos(a)-.08)**2)*105)*(1-ease(450,852,x));
    const ridge=ease(1850,2035,x)*(1-ease(2035,2120,x))*Math.max(0,-Math.cos(a))**36;
    // The underside develops a keel between the two muscle bellies.
    const stock=ease(1570,2230,x)*(1-ease(2640,2890,x));
    const keel=stock*Math.max(0,Math.cos(a))**12;
    const muscle=1+stock*(.048*Math.cos(6*a)-.09*Math.cos(2*a));
    return [-x,cy-h*(Math.cos(a)+.135*keel)+65*ridge,(w-11*jaw)*muscle*Math.sin(a)];
  });
  for(const side of [-1,1]) {
    // Broad sculpted leading edge and nine tubercles on each long flipper.
    sweep(94,22,1,(u,a)=>{
      const k=Math.sqrt(1-u**3), c=Math.cos(a);
      const socket=1-ease(.02,.29,u);
      const w=(110+45*Math.sin(5.25*u)+42*socket)*k;
      const bumps=21*Math.max(0,Math.sin(53*u+7*u*u))**3*Math.max(0,c)*k;
      return [-1000-585*u-132*u**4+w*c+bumps,
        -32-277*u+126*u**3+29*Math.sin(6.1*u)+(38+61*socket)*k*(Math.sin(a)+1.81*c*u-.54*c*c),side*(220+785*u)];
    });
    // Flukes spread horizontally. Their rear edges meet at a V notch.
    sweep(88,20,2,(u,a)=>{
      const c=Math.cos(a), k=Math.sqrt(1-u**2);
      const lip=2796+110*u+309*u**3-205*Math.exp(-17*u);
      const edge=3140+85*u-104*Math.exp(-u*23)+u*(6*Math.sin(88*u)+3*Math.sin(146*u+side));
      return [-lip-.5*(1-c)*(edge-lip)*k,
        15-72*u**2+(35+22*Math.exp(-u*10))*k*Math.sin(a),side*u*655];
    });
  }
  function nodule(x,y,z,r,kind) {
    sweep(6,10,kind,(u,a)=>{
      const b=Math.sin(u*Math.PI);
      return [x+1.1*r*b*Math.cos(a),y+r*b*Math.sin(a),z+r*Math.cos(u*Math.PI)];
    });
  }
  for(const side of [-1,1]) {
    nodule(-776,24,side*287,16,4);
    for(let j=0;j<37;j++) {
      const x=42+406*(j/37)**1.8+15*Math.cos(j*2.1+side), [cy,h,w]=section(x);
      const a=1.19+.26*Math.cos(j*1.7+side)-.59*(j%4===0?1:0);
      nodule(-x,cy-h*Math.cos(a),side*w*Math.sin(a),4+8*(.5+.5*Math.cos(j*15+side)),3);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('feature',new THREE.Float32BufferAttribute(features,3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}

// Independent eddies of sand in the cut and trailing vortices shed by
// the fluke tips. All positions are evaluated at absolute playback time.
function suspension(uniforms) {
  let seed=4361;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const data=new Float32Array(2700*4);
  for(let j=0;j<data.length;j++) data[j]=rand();
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(2700*3),3));
  geo.setAttribute('aSeed',new THREE.BufferAttribute(data,4));
  const points=new THREE.Points(geo,new THREE.ShaderMaterial({
    uniforms,vertexShader:SUSPENSION_VS,fragmentShader:SUSPENSION_FS,
    transparent:true,depthWrite:false,blending:THREE.CustomBlending,
    blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor
  }));
  points.frustumCulled=false;
  points.renderOrder=3;
  return points;
}

function partSchool(shards,state,eye,time) {
  const current=ease(14.2,17.7,time)*(1-ease(23.3,26.6,time));
  const wake=ease(21.75,24.3,time)*(1-ease(25.6,29.4,time));
  if(!current&&!wake) return;
  const slope=.38+.31*(1-ease(17,20,time));
  for(let i=0;i<shards.length;i++) {
    const s=shards[i],j=i*4;
    const x=state[j], y=state[j+1], z=state[j+2];
    const depth=Math.max(0,y-eye.y);
    const d=z-eye.z+slope*depth-.577*(x-eye.x);
    const side=Math.tanh(d/69);
    const part=current*(.88+.12*Math.sin(s.bs+time*1.57))*ease(0,265,depth);
    const push=side*(115+.54*depth)*part*(1-ease(.25,1.1,Math.abs(d)/(depth+150)));
    // The flukes move along (.866, .5). A wave of pressure reaches
    // shallow shoals first, then spills around the two trailing cores.
    const along=.866*x+.5*(z+2155);
    const crossFlow=.866*(z+2155)-.5*x;
    const lag=time-23.16-along/640+.00062*(y+570)+.21*Math.sin(s.bth);
    const lift=wake*(s.lead ? .12 : 1);
    const fan=lift*ease(-.72,.26,lag)*(1-ease(.42,2.62,lag));
    const deflect=fan*Math.tanh((crossFlow-356)/80)*(258+97*Math.cos(s.bph*4));
    const rebound=lift*ease(.18,1.26,lag)*(1-ease(1.55,3.35,lag));
    const twist=lift*(.49+.29*Math.sin(5*s.bph+.4*time)), sn=Math.sin(twist),cs=Math.cos(twist);
    state[j]=x*cs-(z+1700)*sn-.48*push-.5*deflect+fan*84;
    state[j+1]+=lift*(45+56*Math.sin(.9*time+s.bth))-fan*(85+52*Math.sin(s.bs))+rebound*68;
    state[j+2]=(z+1700)*cs+x*sn-1700+.84*push+.866*deflect+fan*48;
    if(wake) {
      // Rotate the heading with the streamline, including its bank.
      const o=4*shards.length+j,yaw=-.5*twist-.0011*deflect,h=Math.sin(yaw),k=Math.cos(yaw);
      const a=state[o],b=state[o+1],c=state[o+2],w=state[o+3];
      state[o]=k*a+h*c; state[o+1]=k*b+h*w;
      state[o+2]=k*c-h*a; state[o+3]=k*w-h*b;
    }
  }
}

export function createWhale(scene,sea) {
  const pose=sea.U.uWhale={value:new THREE.Vector4()};
  const uniforms={...sea.U,uAge:{value:0}};
  const body=new THREE.Mesh(skin(),new THREE.ShaderMaterial({
    uniforms,vertexShader:SKIN_VS,fragmentShader:SKIN_FS,side:THREE.DoubleSide
  }));
  const plume=suspension(uniforms);
  body.frustumCulled=false;
  body.rotation.y=-Math.PI/6;
  body.visible=plume.visible=false;
  scene.add(body,plume);
  return {
    frame(t,camera,shards,state) {
      const on=t>5.7&&t<9.85&&sea.bg.visible;
      body.visible=plume.visible=false;
      pose.value.w=0;
      if(!on)return;
      const time=uniforms.uAge.value=elapsed(t);
      const d=430*(time-17.6);
      body.position.set(.8660254*d,-101+39*Math.sin(time*1.36),-2155+.5*d);
      pose.value.copy(body.position).w=ease(5.7,6.06,t)*(1-ease(7.9,9.32,t));
      body.visible=time<29;
      plume.visible=time<19.6||time>22.4&&time<29.6;
      partSchool(shards,state,camera.position,time);
    }
  };
}
