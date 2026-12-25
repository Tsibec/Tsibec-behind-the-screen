// Each silhouette has its own eye spacing, gait and reaction to the first knock.
export const ink = ['#ff936e','#71dfb5','#8cbaff'];
export const sprites = [
  ['..##########..','..##########..','..##########..','##############','##############','..##########..','..##########..','...#.#..#.#...','...#.#..#.#...'],
  ['.....####.....','...########...','..##########..','.############.','.############.','.############.','..##########..','..###.##.###..','..##..##..##..'],
  ['......##......','.....####.....','....######....','..##########..','##############','..##########..','....######....','.....####.....','......##......']
];
export function roster(c, x, y, width, h, text, speaker, now, knock, gaze) {
  const tiny=h<89, unit=Math.max(2,Math.floor(Math.min(width/65,(h- (tiny?28:74))/9)));
  const centers=[], twoRows=text.guides[0]!==text.names[0];
  c.save();
  c.textBaseline='middle';
  c.font='12px ui-monospace, Menlo, monospace';
  if (!tiny) {
    c.fillStyle='#c9d1ca'; c.fillText(text.dir,x+4,y+9);
    c.textAlign='right'; c.fillStyle=ink[1]; c.fillText('● '+text.online,x+width-4,y+9);
    c.fillStyle='#b6e2de42'; c.fillRect(x,y+26,width,1);
  }
  c.textAlign='center';
  for (let i=0;i<3;i++) {
    const cx=Math.round(x+width*(i+.5)/3), cy=Math.round(y+(tiny?(h-22)/2: (h-15)/2));
    const talk=i===speaker, hit=knock>0?Math.sin(Math.PI*knock):0;
    const blink=(now+1300+740*i)%(3400+527*i)<130;
    const dx=Math.round(hit*[0,5,-5][i]), dy=Math.round(-hit*[10,-3,7][i]+(talk?2:1)*Math.sin(now*.005+i*2));
    const X=cx-7*unit+dx, Y=cy-4*unit+dy;
    centers.push([cx,cy]);
    c.fillStyle=ink[i];
    sprites[i].forEach((line,row)=>{
      for(let col=0;col<line.length;col++) if(line[col]==='#')
        c.fillRect(X+col*unit,Y+row*unit,unit,unit);
    });
    c.fillStyle='#17252a';
    const d=i===0?3:2;
    const look=hit>.2?0:Math.round(Math.tanh((gaze-cx)/96)*unit*.47);
    for(const side of [-1,1]) c.fillRect(cx+dx+look+side*d*unit-Math.ceil(unit*.5),Y+(i===0?2:3)*unit+(hit>.2?0:Math.floor(unit*.4)),unit,blink && !hit?1:unit*2);
    if(talk || hit>.45) c.fillRect(cx+dx-unit,Y+(i===0?5:6)*unit,2*unit,talk?1+Math.round(unit*(.5+.5*Math.sin(.035*now))):unit);
    c.fillStyle=talk?ink[i]:'#f7f5ec'; c.font='bold '+(tiny?12:14)+'px ui-monospace, Menlo, monospace';
    c.fillText(text.names[i],cx,y+h-(tiny?10:twoRows?32:21));
    if (!tiny && twoRows) {
      c.font='13px ui-monospace, Menlo, monospace'; c.fillStyle=ink[i];
      c.fillText(text.guides[i],cx,y+h-10);
    }
  }
  c.restore();
  return centers;
}

// Refract a low-resolution lattice through two crossing swells.
// Keep the bright folds away from the dialogue.
const pool = document.createElement('canvas');
const ctx = pool.getContext('2d');
let last = -1;
// A mouse drawn over the glass leaves rings on the water behind it, and the fish has noticed
const rings=[], near={x:-1,y:-1,k:0,shy:0,at:0};
// A phone turned in the hand: what is behind the glass slides against it, the near things most
const tip={x:0,y:0,tx:0,ty:0};
export function tipGlass(x,y) { tip.tx=x; tip.ty=y; }
export function wade(x,y,now) {
  const p=rings[rings.length-1];
  if(!p||Math.hypot(p.x-x,p.y-y)>34&&now-p.t>70) { rings.push({x,y,t:now}); if(rings.length>7)rings.shift(); }
  near.x=x; near.y=y; near.at=now;
}
export function shallows(c,w,h,now,clock=now) {
  const width=Math.max(1,Math.round(160*w/h)), height=160;
  if (pool.width!==width || pool.height!==height || Math.abs(now-last)>(rings.length?40:95)) {
    pool.width=width; pool.height=height; last=now;
    while(rings.length&&clock-rings[0].t>1500)rings.shift();
    const sc=height/h, R=rings.map(r=>{const a=(clock-r.t)/1000; return [r.x*sc,r.y*sc,a*26,Math.pow(1-a/1.5,2)*Math.min(1,a*9)];});
    const t=now*.00038, img=ctx.createImageData(width,height);
    for (let y=0;y<height;y++) {
      const b=y*.126;
      for(let x=0;x<width;x++) {
        const a=x*.142, u=a+.48*Math.sin(b*1.8+t)+.3*Math.sin(b*3.4-a*.7-t);
        const v=b+.46*Math.cos(a*2.1-t)+.25*Math.sin(a*3+b*1.6+t);
        const f=Math.abs(Math.sin(1.8*u+t)+Math.cos(1.8*v-.8*t)+.39*Math.cos(3*u+v));
        const z=(.22+.78*Math.pow(2*y/height-1,2))*(.6+.4*Math.cos(a*.4-b*.26))*(13+38/(1+40*f*f));
        let s=0; for(const [rx,ry,rr,ra] of R) { const d=Math.hypot(x-rx,y-ry)-rr; if(d>-9&&d<5) s+=ra*(Math.exp(-d*d*.5)-.45*Math.exp(-(d+4)*(d+4)*.25)); }
        const i=4*(y*width+x);
        img.data.set([23+.35*z+70*s,29+z+190*s,32+z+205*s,255],i);
      }
    }
    ctx.putImageData(img,0,0);
  }
  c.drawImage(pool,0,0,w,h);
}

// Behind the terminal glass. Draw one column at a time on a pixel grid,
// with the tail lagging behind the body and separate rays on each fin.
function minnow(c,x,y,u,phase) {
  c.save();
  c.translate(Math.round(x),Math.round(y));
  c.scale(u,u);
  const pixel=(i,j,n,color)=>{
    c.fillStyle=color;
    c.fillRect(i,j,1,n);
  };
  const glint=13+9*Math.sin(phase*.43);
  for(let i=0;i<=39;i++) {
    const k=i/39, tail=Math.max(0,(i-23)/16);
    const mid=Math.round(3.3*tail*tail*Math.sin(phase-5*k)+.9*Math.sin(phase-2*k));
    if(i>=31) {
      const d=i-31, l=Math.round(.79*d);
      for(const side of [-1,1]) {
        const a=mid+side*l;
        pixel(i,a-(side>0?Math.ceil(1+(8-d)*.39):0),1+Math.ceil(1+(8-d)*.39),'#356a84');
        pixel(i,a,1,side<0?'#92dce2':'#4b98ac');
      }
      continue;
    }
    const r=Math.round(.88+5.4*Math.sin(Math.PI*Math.pow(i/31,.74))*(1.09-.49*k));
    if(i>9&&i<22)pixel(i,mid-r-Math.ceil((22-i)*.32),5,'#2e6378');
    if(i>13&&i<20)pixel(i,mid+r-1,1+Math.floor((i-13)*.61),'#3c788e');
    pixel(i,mid-r,r*2+1,'#22465e');
    pixel(i,mid-r,1,i%6===0?'#6cc3d9':'#b0ebed');
    pixel(i,mid-Math.floor(.52*r),Math.ceil(r*.83),i%4===0?'#437e93':'#559aab');
    pixel(i,mid+1,Math.max(1,r-1),'#86bece');
    pixel(i,mid+1,1,Math.abs(i-glint)<4?'#ffefcb':'#b6e9e5');
    if(i>7&&i<26)pixel(i,mid-1,1,Math.abs(i-glint)<5?ink[0]:'#dd956f');
    if(i>10&&i<18)pixel(i,mid+Math.floor((i-10)*.48),2,'#376079');
    if(i===8||i===9)pixel(i,mid-2,5,i===8?'#274960':'#eed6ab');
    if(i<4) pixel(i,mid+1,1,'#193d56');
    if(i>2&&i<6) {
      pixel(i,mid-2,3,'#071c2a');
      if(i===4)pixel(i,mid-2,1,'#fff7cf');
    }
  }
  c.restore();
}

// A letter held by one corner in the fish's mouth, swinging a little behind every beat of the tail
export const courier={on:false};
function letter(c,x,y,u,phase) {
  c.save(); c.translate(Math.round(x+2*u),Math.round(y+2*u)); c.rotate(.16+.13*Math.sin(phase-1.1)); c.scale(u,u);
  const W=13,H=9,L=-W+1; c.fillStyle='#0a2230'; c.fillRect(L-1,-1,W+2,H+2);
  c.fillStyle='#efe6d2'; c.fillRect(L,0,W,H); c.fillStyle='#cdbf9f'; c.fillRect(L,H-1,W,1);
  c.fillStyle='#b09f7e'; for(let i=0;i<W;i++) c.fillRect(L+i,Math.round(4.6*(1-Math.abs(i-6)/6)),1,1);
  c.fillStyle=ink[0]; c.fillRect(L+5,3,3,3); c.fillStyle='#ffd9b8'; c.fillRect(L+6,4,1,1);
  c.restore();
}

export function behindGlass(c,w,h,age,startle) {
  const small=h<490;
  // A phone on its side: the talk is on the left, so the fish comes to rest on the right, half as big again, in light that falls from the top
  const wide=small && h>=360 && w>1.5*h, rest=wide?.62:.41;
  const u=wide?3:Math.max(1,Math.min(7,Math.round(Math.min(h/(w>1.2*h?150:212),w/102))));
  const t=age*.001, kick=Math.min(1,startle);
  const approach=1-Math.pow(Math.max(0,1-t/2.74),2);
  let x=w*(.90+(wide?.12:0)-(.90+(wide?.12:0)-rest)*approach)-11*u+u*3*Math.sin(t*2)-w*kick*kick*.89;
  // It drifts up or down towards the pointer to have a look, and backs off when it comes too close
  const live=near.at&&startle<=0, y0=h*(wide?.62:small?.593:.645);
  near.k+=((live?Math.max(-1,Math.min(1,(near.y-y0)/(h*.3))):0)-near.k)*.05;
  near.shy+=((live&&Math.hypot(near.x-x-19*u,near.y-y0-near.k*u*9)<u*24?1:0)-near.shy)*.09;
  tip.x+=(tip.tx-tip.x)*.12; tip.y+=(tip.ty-tip.y)*.12;
  x+=near.shy*u*9*(near.x<x+19*u?1:-1)-tip.x*u*6;
  const y=y0+u*(3*Math.sin(2.3*t)-6*(1-approach)+7*kick+9*near.k*(1-near.shy)-5*near.shy+4*tip.y);
  c.save();
  const depth=c.createLinearGradient(0,0,0,h);
  depth.addColorStop(0,'#03152463');
  depth.addColorStop(.42,'#020d17ca');
  depth.addColorStop(.72,'#04172399');
  depth.addColorStop(1,'#020b14ed');
  c.fillStyle=depth;c.fillRect(0,0,w,h);
  const shaft=c.createRadialGradient(w*(rest+.02),y,0,w*(rest+.02),y,wide?.62*h:Math.min(.78*w,.36*h));
  shaft.addColorStop(0,'#0a658796');shaft.addColorStop(1,'#0c516100');
  c.fillStyle=shaft;c.fillRect(0,0,w,h);
  // Flecks rise at several depths, catching light from the passing flank.
  for(let i=0;i<108;i++){
    const s=i%4===0?2:1;
    const px=w*((i*.61803+.02*Math.sin(i*3.7+t))%1)-tip.x*(s===2?34:13);
    const py=h*(1-((i*.34153+.016*t*s)%1))+tip.y*(s===2?22:9);
    const near=Math.exp(-Math.hypot(px-x-u*24,py-y)/(18*u));
    c.globalAlpha=.035+.14*(.5+.5*Math.sin(i*47+t*1.7))+.63*near;
    c.fillStyle='#8ddae2';c.fillRect(Math.floor(px),Math.floor(py),s,s);
  }
  c.globalAlpha=1;
  // The same patch of rippling surface throws moving shafts across
  // the glass and narrow reflections across the passing scales.
  c.save();
  c.globalCompositeOperation='lighter';
  if(wide) for(let i=0;i<44;i++) {
    // Many faint blades fanning from one bright patch of surface: their edges melt into each other
    const k=(i+.5)/44-.5, dim=Math.pow(Math.cos(k*3.0),1.5), on=.5+.5*Math.sin(i*2.4+t*(.5+.3*Math.sin(i*5.1)));
    const a=w*(.70+.20*k), b=w*(.010+.016*on), lx=a+w*(-.17+.62*k), lb=b*4.2;
    const beam=c.createLinearGradient(0,0,0,h*.97);
    beam.addColorStop(0,'#00000000');beam.addColorStop(.28,`rgba(3,46,62,${dim*(.05+.13*on)})`);beam.addColorStop(.62,`rgba(0,38,54,${dim*(.05+.13*on)})`);beam.addColorStop(1,'#00000000');
    c.fillStyle=beam;c.beginPath();c.moveTo(a-b,0);c.lineTo(a+b,0);c.lineTo(lx+lb,h*.97);c.lineTo(lx-lb,h*.97);c.fill();
  } else for(let i=0;i<46;i++) {
    // Upright: the same light, leaning in from the top right and only showing once it is below the talk
    const k=(i+.5)/46-.5, dim=Math.pow(Math.cos(k*3.0),1.4), on=.5+.5*Math.sin(i*2.4+t*(.5+.3*Math.sin(i*5.1)));
    const a=w*(.74+.34*k), b=w*(.008+.016*on), lx=w*(.36+1.02*k), lb=b*3.6;
    const beam=c.createLinearGradient(0,0,0,h*.96);
    beam.addColorStop(.30,'#00000000');beam.addColorStop(.52,`rgba(2,40,56,${dim*(.07+.17*on)})`);beam.addColorStop(.74,`rgba(0,36,52,${dim*(.08+.19*on)})`);beam.addColorStop(1,'#00000000');
    c.fillStyle=beam;c.beginPath();c.moveTo(a-b,0);c.lineTo(a+b,0);c.lineTo(lx+lb,h*.96);c.lineTo(lx-lb,h*.96);c.fill();
  }
  // Far down there is a floor, and the light plays over it; far back, others are passing. Not one fish, then
  const fy=h*(wide?.90:small?.92:.885), px1=Math.max(2,Math.round(u*.8));
  // Two sets of slow waves; the light gathers in a net where they cross, wider towards us
  for(let r=0, yy=fy;yy<h;r++) {
    const persp=1+(yy-fy)/(h-fy)*2.6, sx=Math.max(2,Math.round(px1*persp*.8)), sy=Math.max(1,Math.round(px1*.36*persp)), z=r*1.15;
    for(let g=0;g<w;g+=sx) {
      const q=(g-w*(wide?.62:.42))/persp/u;
      const v=Math.abs(Math.sin(q*.21+z*.55+t*.8+1.1*Math.sin(z*.31+q*.07-t*.4)))*.5+Math.abs(Math.sin(q*.17-z*.62-t*.6+1.3*Math.sin(q*.09+z*.23+t*.5)))*.5;
      const lit=Math.pow(Math.max(0,1-v*1.9),1.5)*Math.exp(-Math.pow((g-w*(wide?.66:.40))/(w*(wide?.24:.40)),2))*Math.min(1,r/3);
      if(lit>.05){c.globalAlpha=Math.min(1,lit*.62);c.fillStyle='#2fa3b8';c.fillRect(g,Math.floor(yy),sx,sy);}
    }
    yy+=sy;
  }
  const far=['..###...#','.######.##','##########','.######.##','..###...#'], fu=Math.max(1,Math.round(u*.42));
  for(let i=0;i<9;i++) {
    const s=.6+.4*((i*.618)%1), px=((i*.37+t*(.018+.012*s))%1.3-.15)*w, py=h*((wide?.36:.47)+(wide?.40:.33)*((i*.7548)%1))+Math.sin(t*.7+i*2)*u*1.5;
    c.globalAlpha=.10+.13*s;c.fillStyle='#2f8fa8';
    far.forEach((row,ry)=>{for(let cx=0;cx<10;cx++)if(row[cx]==='#')c.fillRect(Math.floor(px-cx*fu),Math.floor(py+(ry-2)*fu+(cx>7?Math.sin(t*6+i)*fu*.6:0)),fu,fu);});
  }
  c.globalAlpha=1;
  for(let i=0;i<49;i++) {
    const k=i/49, life=(k+t*.63)%1;
    const d=u*(28+life*53), ang=7*i+2*life;
    const s=1+Math.floor(2*(.5+.5*Math.cos(i)));
    c.fillStyle=i%4?'#62d3e9':'#efb492';
    c.globalAlpha=(1-Math.abs(2*life-1))*.52;
    const px=x+d*(1+kick*1.15);
    const py=y+u*(.6+Math.sin(ang)*(2+life*(6+kick*7))-5*life);
    c.fillRect(Math.floor(px),Math.floor(py),s,s);
  }
  c.restore();
  c.globalAlpha=.62+.38*approach;
  minnow(c,x,y,u,t*4.3+1.3*Math.sin(t*1.36)+kick*8);
  if(courier.on) letter(c,x,y,u,t*4.3+1.3*Math.sin(t*1.36)+kick*8);
  c.restore();
  return x+4*u;
}
