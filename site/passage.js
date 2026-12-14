// A second shoal drafts under the birds, then clears the wave in small groups.
// Use the same path for the body, orientation and point of impact on the water.
import { elapsed } from './clock.js';
import { at, HDIR, headQ, qSlerp } from './sea.js';
const ease = x => x<0?0:x>1?1:x*x*(3-2*x);
const mix = (a,b,k) => a+(b-a)*k;

function path(p,sec) {
  const d=sec-p.when, jump=ease((d+.66)/1.6);
  const time=(sec-42), lateral=p.x+p.speed*time+23*Math.sin(p.phase+time*.83);
  const h= -p.depth+9*Math.cos(p.phase+time*2.4);
  const z=d*233-h;
  const rise=d<0 ? h+.5*(z+Math.sqrt(z*z+155)) : 104*(1-Math.exp(-d*2.4))+20*d;
  const y=rise+ease(d)*p.crest*(1+.15*Math.sin(p.phase+time*2.1));
  return at(lateral,y,p.z+time*37+14*Math.sin(p.phase+time)+jump*27);
}
export function planPassage(shards) {
  const group=[];
  shards.forEach((s,i)=>{
    if(s.stay || s.lead || (!s.guide && (!s.school || s.sw>2.55))) return;
    const r=s.sw/2.55, a=(s.bs*1.37)%1,b=(s.bth*2.8)%1;
    const p={i, phase:s.bs, x:(a-.52)*760, z:485+720*b, depth:48+184*r,
      speed:36+42*b, when:40.4+5.9*r+.4*Math.sin(s.bth), crest:a*80};
    if(s.guide) Object.assign(p,{x:s.guide===2?-15:-152,z:480+s.guide*34,depth:s.guide*51,when:s.guide===2?42.7:45.75,speed:46});
    p.impact=path(p,p.when);
    s.passage=p; group.push(p);
  });
  return group;
}
export function passage(group,t,n,arr) {
  if(t<9.83 || t>=12.31)return;
  const sec=elapsed(t);
  for(const p of group) {
    const i=p.i*4, d=sec-p.when;
    const w=ease((t-9.83)/.36)*(1-ease((t-11.77)/.54));
    const pos=path(p,sec), next=path(p,sec+.02), b=ease((d-.055)/.69);
    const dir=next.map((x,k)=>x-pos[k]);
    const axis=[-HDIR.x*dir[1]*.42,1,-HDIR.z*dir[1]*.42];
    const q=headQ(dir,axis,b);
    const j=i+n*4, rot=qSlerp([arr[j],arr[j+1],arr[j+2],arr[j+3]],q,w);
    arr.set(rot,j);
    for(let k=0;k<3;k++) arr[i+k]=mix(arr[i+k],pos[k],w);
    const z=12*n+i, f=16*n+i;
    arr[z+3]=mix(arr[z+3],b,w);
    arr[f]=mix(arr[f],.62*(1-b),w);
    const base=arr[f+1], phase=p.phase+sec*9.7;
    arr[f+1]=w===1?phase:base+w*Math.atan2(Math.sin(phase-base),Math.cos(phase-base));
    arr[f+2]=mix(arr[f+2],b*(.31+.46*Math.exp(-Math.abs(d-1.1))),w);
    for (const k of [0,1,3]) arr[i+8*n+k]*=1-w;
  }
}
