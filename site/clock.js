// Story coordinates keep the original geometry, reveal and input cues addressable.
// The monotone cubic maps them to seconds on the uninterrupted journey.
const beats = [
  [0,0], [1.8,1.8], [2.45,3], [2.82,4.6], [3.5,6.3], [4.55,8.2], [5.05,10.1],
  [5.7,12], [6.2,15], [6.85,21], [7.4,25], [8.4,29], [9.85,33],
  [10.04,33.6], [10.43,35.1], [10.92,37], [11.25,40], [11.6,45], [11.85,48],
  [12.35,51], [12.7,55], [12.93,59], [13.2,63], [13.7,65], [14.4,67], [15.5,70],
  [16.47,74], [16.8,75.5], [17.15,79], [17.52,85], [17.7,87], [17.9,88], [19.1,94],
  [19.7,99], [20.05,101], [20.65,101.75], [21.85,104.7], [22.25,105.9], [22.6,110.4],
  [22.75,110.55], [24.55,112.35]
];
const slope = i => (beats[i+1][1]-beats[i][1])/(beats[i+1][0]-beats[i][0]);
const tangents = beats.map((_,i) => i < 2 || i >= beats.length-3 ? 1 : 2/(1/slope(i-1)+1/slope(i)));
export function elapsed(t) {
  if (t <= 1.8) return t;
  if (t >= 22.6) return t+87.8;
  let i=1;
  while (beats[i+1][0]<t) i++;
  const [a,x]=beats[i], [b,y]=beats[i+1], u=(t-a)/(b-a), v=1-u;
  return x+(y-x)*u*u*(3-2*u)+(b-a)*u*v*(v*tangents[i]-u*tangents[i+1]);
}
export function storyAt(seconds) {
  if (seconds <= 1.8) return seconds;
  if (seconds >= 110.4) return seconds-87.8;
  let a=1.8,b=22.6;
  for (let i=0;i<28;i++) {
    const m=(a+b)/2;
    if (elapsed(m)<seconds) a=m; else b=m;
  }
  return (a+b)/2;
}
// The way in to the back of the screen, in played seconds: the light gathers into a cursor, the lens falls to it, gold mends the cracks, they knock
export const INSIDE = { GATHER: 107.67, DIVE: 107.8, FILL: 109.5, GOLD: 108.75, SET: 109.62, KNOCK: 110 };
