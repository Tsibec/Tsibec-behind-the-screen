// A second shoal drafts under the birds, then clears the wave in small groups.
// Use the same path for the body, orientation and point of impact on the water.
import { elapsed } from './clock.js';
import { at, HDIR, headQ, qSlerp, seaCam } from './sea.js';
const ease = x => x<0?0:x>1?1:x*x*(3-2*x);
const mix = (a,b,k) => a+(b-a)*k;

function path(p,sec) {
  const d=sec-p.when, jump=ease((d+.66)/1.6);
  const time=(sec-42), lateral=p.x+p.speed*time+23*Math.sin(p.phase+time*.83);
  const h= -p.depth+9*Math.cos(p.phase+time*2.4);
  // Bring the soft knee exactly through zero at contact. Both halves
  // share the tangent there, including on a shallow approach.
  const z=d*248-h;
  const knee=78+45*Math.sin(p.phase);
  const rise=d<0 ? h+.5*(z+Math.sqrt(z*z+knee))-.5*(h+Math.sqrt(h*h+knee)) :
    110*(1-Math.exp(-d*2.073))+20*d;
  // A brief settling of the breast before the first loaded downstroke.
  const load=ease((d-.58)/.33)*(1-ease((d-.91)/.4));
  const y=rise+ease(d)*p.crest*(1+.15*Math.sin(p.phase+time*2.1))-14*load;
  return at(lateral,y,p.z+time*37+14*Math.sin(p.phase+time)+jump*27+31*ease((d-.8)/1.32));
}
export function planPassage(shards) {
  const group=[];
  shards.forEach((s,i)=>{
    if(s.stay || s.lead || (!s.guide && (!s.school || s.sw>2.55))) return;
    const r=s.sw/2.55, a=(s.bs*1.37)%1,b=(s.bth*2.8)%1;
    const p={i, phase:s.bs, x:(a-.52)*760, z:485+720*b, depth:48+184*r,
      speed:36+42*b, when:40.4+5.9*r+.4*Math.sin(s.bth), crest:a*80};
    if(s.guide) Object.assign(p,{x:s.guide===2?-15:-205,z:451+s.guide*33,depth:s.guide*51,when:s.guide===2?42.7:43.69,speed:s.guide===2?46:67,crest:s.guide===2?90:60});
    p.guide=s.guide;
    p.impact=path(p,p.when);
    s.passage=p; group.push(p);
  });
  return group;
}
export function passage(group,t,n,arr) {
  if(t<9.83 || t>=12.31)return;
  const sec=elapsed(t);
  // Once the lens flies low among them, whoever would come up right under it keeps a little further out: a snout as big as the frame,
  // there for five frames and gone, was only a jolt
  const run=ease((t-11.49)/.05)*(1-ease((t-11.95)/.35)), [eye,to]=run>0?seaCam(t):[], F=run>0?to.map((v,k)=>v-eye[k]):null, fl=F?Math.hypot(...F):1;
  for(const p of group) {
    const i=p.i*4, d=sec-p.when;
    const w=ease((t-9.83)/.36)*(1-ease((t-11.77)/.54));
    const pos=path(p,sec), next=path(p,sec+.02), b=ease((d-.083)/(.73+.085*Math.sin(p.phase)));
    const dir=next.map((x,k)=>x-pos[k]);
    // Bank out of the water with the lit flank toward the camera, then
    // flatten into flight. Stagger the roll along with the exit times.
    const bank=(1-b)*ease((d+1.1)/.77)*(.24+.26*Math.sin(p.phase));
    const axis=[-HDIR.x*dir[1]*.42+bank,1,-HDIR.z*dir[1]*.42];
    // A rising fish rolls its flank toward the sun. The upper fin
    // carries that roll into the wing instead of spinning the whole body.
    if (p.guide) {
      const bankIn=ease((d+.92)/.66)*(1-ease((d-.095)/.57));
      const turn=(p.guide===2 ? -1.53 : -1.32)*bankIn;
      const x=axis[0],z=axis[2];
      axis[0]=x*Math.cos(turn)+z*Math.sin(turn);
      axis[2]=z*Math.cos(turn)-x*Math.sin(turn);
      axis[1]*=1-.68*bankIn;
    }
    const q=headQ(dir,axis,b);
    const j=i+n*4, rot=qSlerp([arr[j],arr[j+1],arr[j+2],arr[j+3]],q,w);
    arr.set(rot,j);
    for(let k=0;k<3;k++) arr[i+k]=mix(arr[i+k],pos[k],w);
    if(run>0) {
      const v=[0,1,2].map(k=>arr[i+k]-eye[k]), al=(v[0]*F[0]+v[1]*F[1]+v[2]*F[2])/fl, off=v.map((x,k)=>x-F[k]/fl*al), far=Math.hypot(...off)||1;
      const push=run*Math.max(0,190-far)*(1-ease((Math.abs(al)-60)/280));
      if(push>0) for(let k=0;k<3;k++) arr[i+k]+=off[k]/far*push;
    }
    const z=12*n+i, f=16*n+i;
    arr[z+3]=mix(arr[z+3],b,w);
    const kick=ease((d+.36)/.24)*(1-ease((d-.03)/.28));
    arr[f]=mix(arr[f],(.62+kick*1.3)*(1-b),w);
    const base=arr[f+1], swim=p.phase+sec*9.7+.63*Math.sin(p.phase*3.7+sec*1.8);
    const phase=p.guide ? 1.23+8.1*(d-.6)+.28*Math.sin(p.phase) : swim;
    arr[f+1]=w===1?phase:base+w*Math.atan2(Math.sin(phase-base),Math.cos(phase-base));
    arr[f+2]=mix(arr[f+2],b*(.26+.65*Math.exp(-Math.abs(d-.92))),w);
    for (const k of [0,1,3]) arr[i+8*n+k]*=1-w;
  }
}
