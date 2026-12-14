// Each silhouette has its own eye spacing, gait and reaction to the first knock.
export const ink = ['#ff936e','#71dfb5','#8cbaff'];
export const sprites = [
  ['..##########..','..##########..','..##########..','##############','##############','..##########..','..##########..','...#.#..#.#...','...#.#..#.#...'],
  ['.....####.....','...########...','..##########..','.############.','.############.','.############.','..##########..','..###.##.###..','..##..##..##..'],
  ['......##......','.....####.....','....######....','..##########..','##############','..##########..','....######....','.....####.....','......##......']
];
export function roster(c, x, y, width, h, text, speaker, now, knock) {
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
    const blink=now%(3400+527*i)<130;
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
    for(const side of [-1,1]) c.fillRect(cx+dx+side*d*unit-Math.ceil(unit*.5),Y+(i===0?2:3)*unit,unit,blink && !hit?1:unit*2);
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
export function shallows(c,w,h,now) {
  const width=Math.max(1,Math.round(160*w/h)), height=160;
  if (pool.width!==width || pool.height!==height || Math.abs(now-last)>95) {
    pool.width=width; pool.height=height; last=now;
    const t=now*.00038, img=ctx.createImageData(width,height);
    for (let y=0;y<height;y++) {
      const b=y*.126;
      for(let x=0;x<width;x++) {
        const a=x*.142, u=a+.48*Math.sin(b*1.8+t)+.3*Math.sin(b*3.4-a*.7-t);
        const v=b+.46*Math.cos(a*2.1-t)+.25*Math.sin(a*3+b*1.6+t);
        const f=Math.abs(Math.sin(1.8*u+t)+Math.cos(1.8*v-.8*t)+.39*Math.cos(3*u+v));
        const z=(.22+.78*Math.pow(2*y/height-1,2))*(.6+.4*Math.cos(a*.4-b*.26))*(13+38/(1+40*f*f));
        const i=4*(y*width+x);
        img.data.set([23+.35*z,29+z,32+z,255],i);
      }
    }
    ctx.putImageData(img,0,0);
  }
  c.drawImage(pool,0,0,w,h);
}
