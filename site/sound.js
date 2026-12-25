import { ASK } from './ask.js';
import { elapsed, storyAt, INSIDE } from './clock.js';
// Full procedural WebAudio, zero samples: muffled splash & bubbles, breaching wingbeats, cloud wind, warm sunrise chord, warp shriek building to peak →
// hard cut to near-silence with a sub drone and faint ringing → drone swells with the black hole → pitches down to nothing as time freezes → chord returns bright on burst
// Set continuous targets from time each frame (handles seeking and freeze-frame); one-shots trigger as time crosses their cue
import { createScore } from './score.js';
import { T as ST, LEAD_TV } from './sea.js';
import { K as SK, BREATH, GLIDE, TEAR } from './sky.js';
import { U as SPU, starFlashes } from './space.js';

const ss = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const T_RES = SPU.BANG, OVERTONE = .95;
// Fade in a→b, fade out c→d
const bump = (t, a, b, c, d) => ss((t - a) / (b - a)) * (1 - ss((t - c) / (d - c)));

// real(a, d): real seconds the intro takes to play story time a → a + d (slowed stretches play longer), so offsets inside a one-shot stay on the picture
export function createSound(ac, out, real = (a, d) => d) {
  const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  const filt = (type, f, q = .7) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const noise = () => { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.loopStart = Math.random(); s.start(); return s; };
  const osc = (type, f) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; };
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5;
  const master = gain(.85); const held = filt('lowpass', 20000, .5); comp.connect(held).connect(master).connect(out);
  // Time held under a finger: the world goes deep and far away, over one low note
  const heO = osc('sine', 55), heG = gain(0); heO.connect(heG); osc('sine', 82.4).connect(gain(.4)).connect(heG); heG.connect(master); let heldK = 0;
  // A phone's speaker has nothing below a couple of hundred hertz, and the black hole, the climb out of the air and the thunder live down there. Their
  // overtones are made here and laid softly over them: the ear puts the deep note back by itself, and on headphones it only sounds a little nearer
  { const c = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; c[i] = Math.tanh(3.4 * x) + .55 * x * x - .3 * Math.tanh(9 * x) * Math.abs(x); }
    const ws = ac.createWaveShaper(); ws.curve = c; ws.oversample = '2x';
    comp.connect(filt('lowpass', 125, .6)).connect(ws).connect(filt('highpass', 190, .7)).connect(filt('highpass', 190, .7)).connect(filt('lowpass', 850, .5)).connect(gain(OVERTONE)).connect(held); }
  // One-shots go through their own bus so a hard stop (skip) can cut ones already scheduled ahead: the old bus fades out and is unplugged
  let osb = gain(1); osb.connect(comp);
  // Bus hard-cut on warp stop
  const bed = gain(1); bed.connect(comp);
  // Water: low-passed noise with slowly modulated cutoff
  const wF = filt('lowpass', 320), wG = gain(0); noise().connect(wF).connect(wG).connect(bed);
  // Wind & rush: band-passed noise, center frequency rises with intensity
  const aF = filt('bandpass', 600, .8), aG = gain(0); noise().connect(aF).connect(aG).connect(bed);
  // Chord: Dadd9 with slightly detuned oscillator pairs through a slowly opening low-pass; returns bright via res bus on burst
  const pF = filt('lowpass', 500, .5), pG = gain(0), res = gain(0);
  pF.connect(pG).connect(bed); pF.connect(res).connect(comp);
  [146.83, 220, 293.66, 369.99, 440, 659.25].forEach((f, i) => [-7, 7].forEach(c => {
    const o = osc(i < 2 ? 'sawtooth' : 'triangle', f); o.detune.value = c; o.connect(gain(i < 2 ? .07 : .11)).connect(pF);
  }));
  // Warp: three octave-spaced sines sweeping upward plus a brightening roar
  const rG = gain(0); rG.connect(bed);
  const ris = [1, 2, 4].map(m => { const o = osc('sine', 110 * m); o.connect(gain(.22 / m)).connect(rG); return o; });
  const nF = filt('lowpass', 300, .6), nG = gain(0); noise().connect(nF).connect(nG).connect(bed);
  // Post-cut: sub drone (bypasses bed so it isn't muted) and faint tinnitus ring
  const sub = osc('sine', 38), sub2 = osc('sine', 76), sG = gain(0);
  sub.connect(sG); sub2.connect(gain(.45)).connect(sG); sG.connect(comp);
  const ring = osc('sine', 6800), rgG = gain(0); ring.connect(rgG).connect(comp);
  // Thin air at the edge of space: the wind falls away to one faint high tone, which the sunrise then takes up into the warp sweep
  // The black hole showing up mid-warp: a low rumble under the shriek, on the warp bus so the hard cut takes it too
  const holeF = filt('lowpass', 160, .7), holeG = gain(0); osc('sine', 36).connect(holeG); osc('triangle', 54).connect(gain(.6)).connect(holeF).connect(holeG); holeG.connect(bed);
  // Climbing at the light: a muffled roar that swells inside the cloud and is cut off when the cloud tears open
  const cuF = filt('lowpass', 140, .8), cuG = gain(0); noise().connect(cuF).connect(cuG).connect(bed);
  // Third knock: light pressing out from behind the cracks — a low swell that rises in pitch until the burst (bypasses the cut bed)
  // Reveal: a low hum swells as the photon ring closes in like an iris (18.15–19.25 s), gone before the ✻ starts to fall
  const irO = osc('sine', 73), irO2 = osc('sine', 110), irG = gain(0); irO.connect(irG); irO2.connect(gain(.5)).connect(irG); irG.connect(comp);
  const prO = osc('sine', 48), prG = gain(0), prF = filt('lowpass', 220, .9); prO.connect(prG); noise().connect(prF).connect(gain(.5)).connect(prG); prG.connect(comp);
  // Leaving Earth: a low hum under the climb; through the nebula, a slow wind of gas
  const lvG = gain(0); osc('sine', 41).connect(lvG); osc('sine', 62).connect(gain(.55)).connect(lvG); lvG.connect(bed);
  const nwF = filt('bandpass', 420, .9), nwG = gain(0); noise().connect(nwF).connect(nwG).connect(bed);
  const thin = osc('sine', 1760), thin2 = osc('sine', 2640), thG = gain(0); thin.connect(thG); thin2.connect(gain(.35)).connect(thG); thG.connect(bed);

  // One-shots: filtered/panned noise burst, upward sine blip (bubble), low thump
  const burst = (t0, dur, type, f, q, v, pan = 0, attack = .012) => {
    const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.loopStart = Math.random();
    const b = filt(type, f, q), g = gain(0), p = ac.createStereoPanner(); p.pan.value = pan;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + Math.min(attack, dur * .42)); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    s.connect(b).connect(g).connect(p).connect(osb); s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + .05);
  };
  // Dense flurries (dozens of wingbeats) are queued and only built ~.12 s before each sounds, a few per frame,
  // instead of a hundred-odd audio nodes created in the one frame that starts them
  const queue = [];
  const at = (t0, f) => { if (t0 <= ac.currentTime + .12) f(); else queue.push([t0, f]); };
  const flush = n => { for (let i = queue.length - 1; i >= 0; i--) if (queue[i][0] <= n + .12) { const f = queue[i][1]; queue.splice(i, 1); f(); } };
  const blip = (t0, f, v) => {
    const o = ac.createOscillator(), g = gain(0); o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * 1.39, t0 + .041);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v*.49, t0 + .004); g.gain.exponentialRampToValueAtTime(.0001, t0 + .056);
    burst(t0,.13,'bandpass',f*1.2,1.28,v*1.16);
    o.connect(g).connect(osb); o.start(t0); o.stop(t0 + .12);
  };
  // Glassy ping: a soft sine with a faint overtone, panned, for each shard as it turns into a fish
  const ping = (t0, f, v, pan) => {
    const g = gain(0), p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(osb);
    [[1, 1], [2.76, .25]].forEach(([m, a]) => { const o = ac.createOscillator(); o.frequency.value = f * m; o.connect(gain(a)).connect(g); o.start(t0); o.stop(t0 + .4); });
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + .006); g.gain.exponentialRampToValueAtTime(.0001, t0 + .3);
  };
  const thump = (t0, f, v, dur) => {
    const o = ac.createOscillator(), g = gain(0); o.frequency.setValueAtTime(f * 1.8, t0); o.frequency.exponentialRampToValueAtTime(f, t0 + .12);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + .01); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    o.connect(g).connect(osb); o.start(t0); o.stop(t0 + dur + .05);
  };
  // A dead screen coming back on under water: a tick, then a soft lit tone that wavers as the picture settles
  const lamp = (t0, f, v, pan) => {
    burst(t0, .035, 'bandpass', 2600, 2.2, v * 1.5, pan, .002);
    const o = ac.createOscillator(), o2 = ac.createOscillator(), b = filt('lowpass', f * 3.2, .6), g = gain(0), p = ac.createStereoPanner(); p.pan.value = pan;
    o.type = 'triangle'; o.frequency.value = f; o2.type = 'square'; o2.frequency.value = f * 1.004; o.connect(b); o2.connect(gain(.12)).connect(b);
    g.gain.setValueAtTime(0, t0); [[.03, 1], [.09, .25], [.15, .9], [.22, .45], [.34, .8]].forEach(([d, k]) => g.gain.linearRampToValueAtTime(v * k, t0 + d)); g.gain.exponentialRampToValueAtTime(.0001, t0 + 1.5);
    b.connect(g).connect(p).connect(osb); [o, o2].forEach(x => { x.start(t0); x.stop(t0 + 1.55); });
  };
  // A satellite talking: a handful of clipped pips through a thin radio, always two and a rest
  const radio = (t0, v, pan) => [0, .085, .17, .52, .605, .69].forEach((d, i) => at(t0 + d, () => {
    const t = t0 + d, o = ac.createOscillator(), b = filt('bandpass', 1900, 3), g = gain(0), p = ac.createStereoPanner(); o.type = 'square'; o.frequency.value = [1479.98, 1864.66, 1479.98, 1479.98, 2217.46, 1864.66][i]; p.pan.value = pan;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.setValueAtTime(v, t + .048); g.gain.linearRampToValueAtTime(0, t + .06); o.connect(b).connect(g).connect(p).connect(osb); o.start(t); o.stop(t + .08);
    if (i % 3 === 0) burst(t - .02, .32, 'bandpass', 3400, .8, v * .5, pan, .01);
  }));
  // A knock on a very long wire: the high part gets there first, so it arrives as a falling chirp, twice, going by from left to right
  const wire = (t0, v, from = -.7, to = .8) => [0, .15].forEach(d => at(t0 + d, () => {
    const t = t0 + d, o = ac.createOscillator(), b = filt('lowpass', 2400, .8), g = gain(0), p = ac.createStereoPanner(); o.type = 'sine'; o.frequency.setValueAtTime(3100, t); o.frequency.exponentialRampToValueAtTime(420, t + .09); o.frequency.exponentialRampToValueAtTime(185, t + .42);
    p.pan.setValueAtTime(from, t); p.pan.linearRampToValueAtTime(to, t + .4); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + .5); o.connect(b).connect(g).connect(p).connect(osb); o.start(t); o.stop(t + .52);
  }));
  const score = createScore(ac, comp, at);
  // Three close glass harmonics return in reverse order at the rim: an A chord, so they lean the same way the music does
  const voices=[554.37,659.25,880];
  const ONE = [
    ...score.CUES.map(([sec, f]) => [storyAt(sec), f]),
    ...voices.map((f,i)=>[storyAt(4.05+i*.64),n=>ping(n,f*2,.046,(i-1)*.55)]),
    // Night water: each time the double knock runs through the school and the plankton flares, a soft pair of beats and a handful of tiny lights
    ...[10.95, 12.65, 14.35, 16.05].flatMap((sec, j) => [0, .27].map((d, k) => [storyAt(sec + d), n => {
      thump(n, 62 - 6 * k, .13 - .015 * j, .42); [1108.73, 1318.51, 1661.22, 1975.53, 2217.46].forEach((f, i) => ping(n + .03 + .045 * i + .02 * ((i * 7 + j) % 3), f, (.017 - .002 * i) * (k ? .8 : 1), Math.sin(i * 2.4 + j * 1.7 + k) * .8));
    }])),
    [storyAt(15.7),n=>{
      thump(n,42,.23,3.4);
      // Small fronts of fins pass on opposite sides of the listener.
      for(let i=0;i<11;i++) {
        const t=n+i*.55+.13*Math.sin(i*1.75);
        const side=Math.sin(i*.81);
        at(t,()=>burst(t,1.58,'bandpass',203+79*side,.68,.135,side*.84,.29));
      }
    }],
    // The hand of fish: fins stream in from both sides, a palm lands on the skin of the sea (the film's own knock, an octave under), and everyone bolts
    [storyAt(25.1),n=>{ for(let i=0;i<9;i++) at(n+i*.2,()=>burst(n+i*.2,.62,'bandpass',300+46*i,.7,.05+.011*i,(i%2?1:-1)*(.85-.08*i),.2)); }],
    [storyAt(27.6),n=>{
      thump(n,41,.42,2.3); thump(n+.005,82,.2,.7); thump(n+.27,46,.36,1.9); thump(n+.275,92,.18,.6); burst(n+.27,.4,'lowpass',240,.7,.24,0,.008); burst(n,.5,'lowpass',210,.7,.34,0,.008); burst(n+.05,2.2,'lowpass',520,.6,.10,0,.5);
      [277.18,329.63,440,554.37].forEach((f,i)=>ping(n+.05+.07*i,f,.034-.004*i,(i-1.5)*.4));
    }],
    [storyAt(28),n=>{ [-.8,.8,-.35,.35].forEach((p,i)=>burst(n+.05*i,1.15-.1*i,'bandpass',420+170*i,.55,.20-.02*i,p,.05)); for(let i=0;i<10;i++) at(n+.12+i*.06,()=>blip(n+.12+i*.06,700+130*((i*7)%9),.03)); }],
    // Pieces of the screen shorting out in the water: a crackle, then a small tone falling away as each goes dark
    ...[2.02,2.31,2.55,2.86,3.12].map((sec,i)=>[storyAt(sec),n=>{ const p=[-.6,.5,-.2,.75,.1][i]; for(let j=0;j<4;j++) burst(n+.028*j+.012*Math.sin(j*5+i),.018,'bandpass',2400+700*((i+j)%3),1.4,.07,p,.002);
      const o=ac.createOscillator(),g=gain(0),q=ac.createStereoPanner(); q.pan.value=p; o.frequency.setValueAtTime(1480-150*i,n+.1); o.frequency.exponentialRampToValueAtTime(150,n+.42); g.gain.setValueAtTime(0,n+.1); g.gain.linearRampToValueAtTime(.026,n+.115); g.gain.exponentialRampToValueAtTime(.0001,n+.46); o.connect(g).connect(q).connect(osb); o.start(n+.1); o.stop(n+.5); }]),
    // The first fish goes for the light: strokes that come faster and higher, air tearing off its tail, and the surface rushing down to meet it
    [storyAt(31.05),n=>{
      [0,.52,.96,1.33,1.64,1.89,2.08].forEach((d,i)=>at(n+d,()=>{ burst(n+d,.34-.02*i,'bandpass',260+70*i,.8,.10+.018*i,(i%2?.35:-.35),.09); thump(n+d,64+7*i,.06+.012*i,.2); }));
      for(let i=0;i<30;i++) { const t=n+.2+2.0*Math.pow(i/30,.75); at(t,()=>blip(t,620+34*i+240*Math.abs(Math.sin(i*2.3)),.012+.0006*i)); }
      burst(n+.9,1.42,'lowpass',900,.6,.15,0,1.2);
    }],
    // Scales coming away as the wings open: a handful of tiny glass chips let fall
    [storyAt(33.85),n=>{ for(let i=0;i<20;i++) { const u=i/20, t=n+1.5*Math.pow(u,.8)+.03*Math.sin(i*5.3); at(t,()=>ping(t,2093*Math.pow(2,[0,3,5,7,10][(i*7)%5]/12+(i%3?0:1)),.011*(1-.5*u),.7*Math.sin(i*2.7))); } }],
    // The sun gets into the storm: the air is drawn in, then it goes, and what is left of the cloud rains light
    [storyAt(58.15),n=>{
      burst(n,.98,'lowpass',340,.7,.30,0,.85);
      at(n+.78,()=>{ const t=n+.78; thump(t,46,.40,1.9); burst(t,1.7,'lowpass',1500,.5,.30,-.2,.02); burst(t+.03,2.3,'highpass',3200,.5,.05,.3,.1); });
      [554.37,739.99,880,1108.73,1479.98,1760].forEach((f,i)=>at(n+.95+.085*i,()=>ping(n+.95+.085*i,f,.030-.003*i,.7*Math.sin(i*2.1))));
    }],
    // A ring of ice light opens round the sun: a wet finger on the rim of a glass, from the top down both sides at once
    [storyAt(66.9),n=>{
      [[880,0],[1318.51,.35],[1760,.7],[2217.46,1.05]].forEach(([f,d],i)=>[-1,1].forEach(s=>at(n+d,()=>{ const t=n+d,o=ac.createOscillator(),g=gain(0),p=ac.createStereoPanner(); o.frequency.value=f*(1+s*.0012); p.pan.setValueAtTime(0,t); p.pan.linearRampToValueAtTime(s*.8,t+2.4);
        g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.030/(1+.45*i),t+1.1); g.gain.exponentialRampToValueAtTime(.0001,t+4.6); o.connect(g).connect(p).connect(osb); o.start(t); o.stop(t+4.7); })));
    }],
    // The cable: traffic now and then before the school comes, then one pair with every double knock
    ...[[7.6, .022, .7, -.5], [8.9, .028, -.8, .6], [10.1, .020, .6, -.7], [10.80, .040], [12.50, .036], [14.20, .028], [15.9, .018]].map(([sec, v, a, b]) => [storyAt(sec), n => wire(n, v, a, b)]),
    // The school types: a rush of small bodies falling into rank, a soft wet key for every character, and the question left hanging a fifth up
    [storyAt(ASK.IN+.3),n=>{ burst(n,1.5,'bandpass',1900,.6,.050,.5,.5); burst(n+.35,1.1,'highpass',3600,.5,.022,-.1,.4); }],
    ...Array.from({length:ASK.N},(_,i)=>[storyAt(ASK.TYPE+i*ASK.STEP),n=>{ const p=-.55+1.1*i/Math.max(1,ASK.N-1); thump(n,150+14*(i%3),.085,.10); burst(n,.045,'bandpass',2300+260*(i%2),1.6,.075,p,.002); ping(n+.015,[554.37,659.25,739.99,880,739.99,880][i%6],.020,p); }]),
    [storyAt(ASK.TYPE+1.5),n=>{ at(n,()=>ping(n,987.77,.030,-.2)); at(n+.17,()=>ping(n+.17,1479.98,.026,.3)); }],
    [storyAt(ASK.GO),n=>{ burst(n,.9,'bandpass',1500,.6,.075,0,.05); burst(n+.04,.6,'highpass',3800,.5,.030,.2,.04); }],
    // The little screen on the Moon types the same words: hardly there, there is no air
    ...Array.from({length:ASK.N},(_,i)=>[storyAt(80.35+(i+1)*1.2/ASK.N),n=>{ burst(n,.03,'bandpass',1250+120*(i%2),2.4,.060,.25,.002); ping(n+.01,[554.37,659.25,739.99,880,739.99,880][i%6]/2,.026,.25); }]),
    // The satellite: its voice as it slides by on the right, then the sun running over its cells
    [storyAt(75.5),n=>radio(n,.034,.6)],
    [storyAt(76.12),n=>{ for(let i=0;i<14;i++) { const t=n+.045*i+.02*Math.sin(i*4.1); at(t,()=>ping(t,[1760,2217.46,2637.02,3322.44][(i*3)%4]*(i%5===4?1.5:1),.013*(1-Math.abs(i-7)/11),.75-.4*i/14)); } burst(n+.1,1.1,'highpass',4200,.5,.030,.5,.35); }],
    // Setting off: the sky is wound up, and let go
    [storyAt(86.45),n=>{
      burst(n,1.15,'bandpass',360,.6,.22,-.3,1.0); burst(n+.25,.92,'bandpass',900,.7,.12,.35,.85);
      at(n+1.02,()=>{ const t=n+1.02; thump(t,36,.42,2.2); burst(t,2.4,'lowpass',620,.6,.26,0,.03); burst(t+.02,1.5,'highpass',2600,.5,.045,.2,.05); });
    }],
    // The galaxy answers: two stars, a long way off
    ...[94.85,95.47].map((sec,i)=>[storyAt(sec),n=>{ thump(n,50-5*i,.30,1.5); burst(n,1.9,'lowpass',300,.7,.12,-.25,.02); [1108.73,1661.22,2217.46].forEach((f,j)=>ping(n+.01+.06*j,f*(i?.75:1),.022-.005*j,-.3+.3*j)); }]),
    // The fire takes hold round the hole: a long soft rush from left to right, with the first strands crackling
    [storyAt(101.02),n=>{
      burst(n+.12,1.7,'lowpass',420,.6,.20,-.55,.6); burst(n+.45,1.5,'bandpass',760,.6,.10,.35,.6); thump(n+.2,44,.20,1.5);
      for(let i=0;i<22;i++) { const u=i/22, t=n+.16+1.1*Math.pow(u,.9)+.04*Math.sin(i*5.1); at(t,()=>burst(t,.03+.03*Math.abs(Math.sin(i*2.9)),'bandpass',1400+1900*Math.abs(Math.sin(i*4.7)),1.3,.045*(1-.6*u),-.7+1.3*u,.002)); }
    }],
    // Everybody's screens, everybody typing: a soft patter of keys from all round, thinning out as we come up to yours
    [storyAt(108.05),n=>{ for(let i=0;i<46;i++) { const u=i/46, w=n+1.35*Math.pow(u,.8)+.03*Math.sin(i*7.3), v=.030*Math.sin(Math.PI*Math.min(1,.12+u))*(.5+.5*Math.abs(Math.sin(i*3.1)));
      at(w,()=>{ burst(w,.028,'bandpass',1700+1500*Math.abs(Math.sin(i*2.7)),1.6,v*2.2,.95*Math.sin(i*2.4),.002); burst(w+.004,.04,'lowpass',420,.8,v*1.5,.95*Math.sin(i*2.4),.003); }); } }],
    ...[20.74,22.38,23.91].map((time,i)=>[storyAt(time),n=>{
      const side=i===1?-1:1;
      burst(n,1.03,'bandpass',254+42*i,.58,.23,-.67*side,.24);
      burst(n+.24,.86,'lowpass',482-68*i,.69,.21,.57*side,.18);
      if(!i)thump(n,53,.13,1.18);
    }]),
    ...[40.95,41.53,42.7,43.38,44.21,43.69,46.28].map((sec,i)=>[storyAt(sec),n=>{
      const pan=.58*Math.sin(i*2.4);
      burst(n,.46,'bandpass',1350+170*i,1,.22,pan);
      burst(n+.09,.38,'highpass',3000,.62,.072,pan);
      burst(n+.18,.48,'bandpass',560+70*i,.83,.12,pan);
      if(i===2||i===5) {
        burst(n+.32,.51,'bandpass',3200,.7,.087,pan);
        burst(n+.77,.55,'bandpass',405,.78,.28,pan*.7);
      }
    }]),
    [storyAt(49.4),n=>{
      // Carry the air from the wings through to the first rain.
      burst(n,3.7,'bandpass',488,.49,.32,-.25);
      burst(n+1.21,3.4,'lowpass',868,.63,.31,.29);
    }],
    [storyAt(57.1),n=>{
      thump(n,39,.36,1.7); burst(n,.35,'lowpass',1300,.66,.39,-.3);
      for(let i=0;i<8;i++){
        const t=n+.1+i*.21+.07*Math.sin(5*i);
        at(t,()=>burst(t,2.35,'lowpass',285-21*i,.82,.81-.072*i,-.38+i*.105));
      }
    }],
    ...[58.48,59.23,59.64].map((sec,i)=>[storyAt(sec),n=>{
      const pan=[-.16,-.61,.46][i];
      burst(n,.47,'bandpass',374+i*98,.88,.23,pan);
      burst(n+.065,.28,'highpass',2250,.96,.053,pan);
    }]),
    [storyAt(63.85),n=>burst(n,2.3,'lowpass',115,.71,.29,.5)],
    ...voices.map((f,i)=>[storyAt(106.21+.26*(2-i)),n=>{
      ping(n,f,.013,(i-1)*.43);
      burst(n,.36,'bandpass',1.8*f,1.8,.055,(i-1)*.48);
    }]),
    // Falling toward the lit pane: air closing in from both sides, cut off by the glass; then gold running into the cracks
    [storyAt(INSIDE.DIVE),n=>{
      const L=INSIDE.FILL-INSIDE.DIVE;
      burst(n,L*1.05,'lowpass',210,.7,.42,-.4); burst(n+.35,L*.8,'bandpass',420,.6,.2,.4); burst(n+L*.55,L*.5,'bandpass',900,.8,.12);
      thump(n+L-.1,46,.34,.9); thump(n+L-.1,92,.1,1.6);
    }],
    [storyAt(INSIDE.GOLD),n=>{
      [784,988,1175,1568,1976,2349].forEach((f,i)=>ping(n+.05+.13*i+.03*Math.sin(5*i),f,.011-.0011*i,.7*Math.sin(2.1*i)));
    }],
    [storyAt(INSIDE.KNOCK),n=>{
      // The first knock heard through the other side of intact glass.
      // Same resonances, less treble, no running cracks.
      thump(n,101,.52,.167);
      burst(n,.016,'highpass',1820,.7,.31);
      burst(n+.004,.068,'bandpass',2100,.84,.53);
      // The finger pad releases before the pane has stopped vibrating.
      burst(n+.068,.039,'bandpass',581,1.6,.62);
      thump(n+.069,137,.245,.092);
      burst(n,.074,'bandpass',518,1.2,1.58);
      burst(n+.016,.17,'lowpass',869,.83,.41);
      for (const [f,level,tail] of [[318,.095,.17],[624,.058,.12],[2350,.037,.22],[3710,.019,.19],[5180,.011,.16]]) {
        const o=ac.createOscillator(), g=gain(0);
        o.frequency.value=f;
        g.gain.setValueAtTime(0,n);
        g.gain.linearRampToValueAtTime(level,n+.003);
        g.gain.exponentialRampToValueAtTime(.0001,n+tail);
        o.connect(g).connect(osb); o.start(n); o.stop(n+tail);
      }
    }],
    [1.38,n=>{
      burst(n,1.21,'lowpass',278,.68,.23,-.35);
      burst(n+.34,1.18,'bandpass',472,.72,.13,.55);
    }],
    // Second knock: the screen gives way and the sea is behind it. The weight of it first, then the light
    [.41, n => {
      thump(n, 38, .85, 1.5); burst(n, 1.5, 'lowpass', 260, .7, .95); burst(n + .03, 1.1, 'lowpass', 900, .6, .34, -.3); burst(n + .1, 1.6, 'bandpass', 430, .6, .30, .4, .3);
      [440, 659.25, 880].forEach((f, i) => { const o = ac.createOscillator(), g = gain(0); o.frequency.value = f; g.gain.setValueAtTime(0, n + .08); g.gain.linearRampToValueAtTime(.05 - .012 * i, n + .45); g.gain.exponentialRampToValueAtTime(.0001, n + 2.6); o.connect(g).connect(osb); o.start(n + .08); o.stop(n + 2.7); });
    }],
    // The three light up one after another, then the pieces round them, here and there, some a long way off. Notes of the score's opening chord
    ...[3.25, 3.7, 4.15].map((sec, i) => [storyAt(sec), n => lamp(n, voices[i] / 2, .060, (i - 1) * .4)]),
    ...[3.5, 3.95, 4.4, 4.68, 4.95, 5.2, 5.42, 5.7, 5.88, 6.1, 6.32, 6.6].map((sec, i) => [storyAt(sec), n => lamp(n, [220, 329.63, 246.94, 440, 185, 369.99][i % 6] * (i % 5 === 3 ? 2 : 1), (.046 - .0022 * i), .85 * Math.sin(i * 2.7))]),
    // Their faces stay lit under the scales and beat, one after the other, a third of a turn apart (flock.js, uPass * 3.1): a small muffled heart each, with the
    // note that is theirs, going down into the sound of the school
    ...Array.from({ length: 11 }, (_, k) => { const i = (2 - k % 3 + 3) % 3, sec = 8.61 + .675 * k, v = 1 - .06 * k; return [storyAt(sec), n => { thump(n - .02, 58, .11 * v, .22); thump(n + .17, 50, .07 * v, .2); lamp(n, voices[i] / 2, .017 * v, (i - 1) * .35); }]; }),
    // The bolt that throws the three shadows: right overhead, dry and close, before the thunder rolls
    [storyAt(56.27), n => {
      burst(n, .05, 'highpass', 2600, .7, .85, -.1, .001); burst(n + .035, .10, 'bandpass', 1500, .8, .6, .25, .001); burst(n + .11, .22, 'bandpass', 700, .7, .55, -.3, .004);
      thump(n + .04, 46, .55, 1.1); burst(n + .16, 1.6, 'lowpass', 190, .8, .8, 0, .05);
    }],
    // Dive into the sea: deep thump + splash
    [ST.SPLASH, n => { thump(n, 55, .55, .7); burst(n, .9, 'lowpass', 1400, .7, .5); }],
    // The shaft of light drops through the hovering shards: a soft low swell, then sparse high glass pings as panes flash crossing it
    [3.38, (n, w) => {
      thump(n, 62, .1, 1.1); burst(n, .7, 'bandpass', 2600, 1.2, .05, .1);
      [.15,.47,.76].forEach((d, i) => ping(w(d), 1740 + 470 * Math.sin(i * 2.3), .009 + .005 * (i % 2), Math.sin(i * 1.9) * .6));
    }],
    // Shards turn into fish: a ripple of glass pings spreading out from the nearest, under a soft low bloom
    [ST.FISH0, (n, w) => {
      thump(n, 70, .16, .9);
      for (let i=0;i<3;i++) {
        const t=w(.02+i*.136);
        ping(t,voices[i]*1.5,.024,(i-1)*.35);
        burst(t+.076,.74,'bandpass',285+91*i,.89,.116,(i-1)*.45);
      }
    }],
    // The new fish turn as one (a silver shimmer), then the nearest eight sweep across in front of the lens, each a close whoosh on its own side
    [5.4, (n, w) => {
      burst(n,.91,'bandpass',971,.67,.083);
      for (let j = 0; j < 8; j++) burst(w(.1 + .28 * j / 7), .2, 'bandpass', 900 + 500 * ((j * .618) % 1), 1.1, .09 * (1 - .3 * j / 7), (j % 2 ? 1 : -1) * (.65 + .3 * ((j * .37) % 1)));
    }],
    // New fish dart past the lens: a soft rush, left and right
    [ST.DART + .02, (n, w) => { burst(n, .55, 'bandpass', 520, .9, .28, -.5); burst(w(.08), .5, 'bandpass', 760, .9, .22, .55); }],
    // Diving under the school as it closes into a ring: a slow low rush
    [6.05, (n, w) => { burst(n, 1.2, 'lowpass', 420, .6, .3, -.2); thump(w(.1), 48, .14, 1.1); }],
    // The whole ring turns head-up at once: one hush of thousands of fins, then a ring of glass shimmer running round
    [7.54, (n, w) => {
      burst(n, .32, 'bandpass', 1100, .8, .22);
      for (let i=0;i<10;i++) {
        const u=i/9;
        burst(w(.04+.26*u),.42,'bandpass',440+340*Math.sin(u*3.1),.78,.059*(1-.4*u),Math.cos(u*Math.PI)*.8);
      }
    }],
    // The ring lifts into a funnel: a rising swirl of water, swinging left to right
    [7.77, (n, w) => { burst(n, 1.5, 'bandpass', 340, .5, .26, -.4); burst(w(.35), 1.2, 'bandpass', 560, .6, .2, .45); }],
    // Lead fish breaks the surface above us: a muffled splash heard from under water, on the frame its head comes out
    // (its own clock, LEAD_TV; it used to fire at ST.LEAD, about .35 s before anything showed)
    [LEAD_TV - .04, n => burst(n, .5, 'lowpass', 900, .8, .3)],
    // Lens comes up into the air: a short bright spill of water
    [ST.BREACH, n => burst(n, .35, 'highpass', 1400, .7, .2)],
    // Time hangs: one water drop falls back from the lead fish into the sea
    [ST.SLOW0 + .11, (n, w) => { burst(n,.21,'bandpass',1630,.7,.082,-.16);
      burst(n+.052,.29,'bandpass',760,.67,.076,.19); }],
    // Time snaps back on the first wingbeat; the whole school bursts out behind it, then a flurry of wingbeats (panned wide, thinning out)
    [ST.SNAP - .02, (n, w) => {
      burst(n, .45, 'bandpass', 380, .7, .42); thump(n, 62, .3, .35);
      burst(w(.06), .7, 'highpass', 900, .7, .45);
      for (let i = 0; i < 34; i++) { const d = 1.1 * Math.pow(i / 34, 1.4); burst(w(.1 + d), .05 + .03 * Math.random(), 'bandpass', 900 + 900 * Math.random(), 1.3, .2 * (1 - d / 1.4), Math.random() * 1.6 - .8); }
    }],
    // The new birds rush the lens low over the water and pull up past it: a wide roar of wind splitting left and right, with wingbeats whipping by close
    [11.38, (n, w) => {
      burst(n, .75, 'bandpass', 520, .7, .34, -.65); burst(w(.1), .7, 'bandpass', 780, .7, .3, .65);
      for (let i = 0; i < 18; i++) { const d = .45 * Math.pow(i / 18, 1.2), sd = i % 2 ? 1 : -1; burst(w(.1 + d), .06 + .03 * Math.random(), 'bandpass', 700 + 900 * Math.random(), 1.3, .2 * (1 - d / .7), sd * (.4 + .5 * Math.random())); }
    }],
    // ✻ breathes: one deep whump of thousands of wings — a low thump under a dense rush of short wing flutters spreading out with the wave (second one brighter)
    ...BREATH.map((b, j) => [b.t0, (n, w) => {
      thump(n, 48 + 8 * j, .32 * b.a, .8);
      burst(n, b.d + .35, 'lowpass', 700 + 500 * j, .6, .22 * b.a);
      for (let i = 0; i < 40; i++) { const u = i / 39, d = b.d * Math.pow(u, .9), t0 = w(d + .015 * Math.random()); at(t0, () => burst(t0, .05 + .03 * Math.random(), 'bandpass', 600 + 700 * Math.random() + 500 * j, 1.2, .14 * b.a * (1 - .5 * u), (Math.random() * 2 - 1) * (.15 + .8 * u))); }
    }]),
    // The cloud tears open around the sun: a bright tearing whoosh sweeping upward
    [TEAR[0], n => {
      const s = ac.createBufferSource(); s.buffer = nb; const b = filt('bandpass', 900, 1.1), g = gain(0);
      b.frequency.setValueAtTime(900, n); b.frequency.exponentialRampToValueAtTime(6000, n + .32);
      g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(.34, n + .02); g.gain.exponentialRampToValueAtTime(.0001, n + .55);
      s.connect(b).connect(g).connect(osb); s.start(n, Math.random() * 1.5); s.stop(n + .6);
      burst(n + .01, .4, 'highpass', 2600, .7, .16);
    }],
    // Third knock: the cracks open in two more beats, each a small glassy tick
    ...[.07, .13].map((d, j) => [SPU.WAIT + d, n => { burst(n, .07, 'highpass', 3200 + 900 * j, 1, .22 - .05 * j, j ? .3 : -.3); burst(n, .12, 'bandpass', 1500, 2, .1); }]),
    // Enter the cloud
    [SK.IN - .15, n => burst(n, 1.1, 'bandpass', 700, .6, .3)],
    // Flock bursts out of the cloud top ahead of the camera: a rush and a thick flurry of wingbeats, thinning toward the sun
    [SK.OUT - .14, (n, w) => {
      burst(n, .6, 'highpass', 1100, .7, .32);
      for (let i = 0; i < 26; i++) { const d = .5 * Math.pow(i / 26, 1.3), t0 = w(.03 + d); at(t0, () => burst(t0, .05 + .03 * Math.random(), 'bandpass', 800 + 1000 * Math.random(), 1.3, .17 * (1 - d / .7), Math.random() * 1.4 - .7)); }
    }],
    // Sun breaks over Earth's limb: a bright airy shimmer on top of the thin tone
    [SPU.SUNUP, (n, w) => { burst(n, 1.1, 'bandpass', 3400, 1.1, .16, -.2); burst(w(.03), 1.0, 'bandpass', 5200, 1.4, .1, .25); }],
    // Each star the warp flies past: a short whoosh from its side
    ...starFlashes.map(([t0, a, br]) => [t0 + .05, (n, w) => { burst(n, .45, 'bandpass', 1100 + 300 * br, .9, .26 * br, Math.cos(a) * .8); burst(w(.02), .3, 'highpass', 2400, .7, .08 * br, Math.cos(a) * .9); }]),
  ];
  let last = -1;
  const set = (p, v, n, k) => p.setTargetAtTime(v, n, k);
  return {
    grip(k) { if (k === heldK || (k && Math.abs(k - heldK) < .002)) return; heldK = k; const n = ac.currentTime; held.frequency.setTargetAtTime(20000 * Math.pow(.017, k), n, .04); heG.gain.setTargetAtTime(.17 * k, n, .06); },
    // Knock from the grid and everybody answers: small voices from close by, then further and further off, all round
    crowd(x) { const n = ac.currentTime, F = [554.37, 659.25, 739.99, 880, 1108.73, 1318.51]; for (let i = 0; i < 30; i++) { const u = i / 30, d = .12 + 1.9 * Math.pow(u, 1.15) + .05 * Math.sin(i * 7.3), f = F[(i * 5) % 6] * (i % 4 === 3 ? .5 : 1), p = Math.max(-.95, Math.min(.95, x * (1 - u) + (i % 2 ? 1 : -1) * u * .9)), v = .030 * (1 - .72 * u);
      ping(n + d, f, v, p); ping(n + d + .07, f * 1.335, v * .6, p); } },
    // One of the three, out and about while everything else is stopped: the only clear sound there is
    hello() { const n = ac.currentTime; [[0, 587.33], [.13, 880], [.26, 739.99], [1.6, 1174.66], [1.72, 1479.98]].forEach(([d, f], i) => { const o = ac.createOscillator(), g = gain(0); o.type = 'triangle'; o.frequency.value = f; o.connect(g).connect(master);
      g.gain.setValueAtTime(0, n + d); g.gain.linearRampToValueAtTime(i < 3 ? .10 : .075, n + d + .008); g.gain.exponentialRampToValueAtTime(.0001, n + d + .26); o.start(n + d); o.stop(n + d + .3); }); },
    update(t, dt) {
      const n = ac.currentTime;
      if (last < 0 || t < last - .3) last = t;
      for (const [te, f] of ONE) if (last < te && t >= te) f(n, d => n + real(te, d));
      flush(n);
      // Underwater bubbles: individual blips rising
      if (t > ST.SPLASH && t < ST.BREACH && (t < ST.HANG0 - .1 || t > ST.HANG1 + .05) && Math.random() < dt * (t < ST.FISH1 ? 9 : 4)) blip(n + Math.random() * .03, 380 + Math.random() * 900, (.022 + .023 * Math.random())*(1-.93*bump(t,5.7,6.32,7.53,8.3)));
      last = t;
      const live = t < SPU.STOP, sec=elapsed(t);
      const hush = (1-.988*bump(sec,79.6,83.5,85.7,87.4))*
        (1-.79*bump(sec,89.3,91.58,92.94,95.83));
      // Time all but stops under water: the sea sinks to a low murmur under a sub hum
      const hang = bump(t, ST.HANG0 - .15, ST.HANG0 + .05, ST.HANG1, ST.HANG1 + .2);
      // Water and wind step back where the music carries the picture
      const under = 1 - .62 * bump(sec, 14, 21, 32.4, 33.4) - .5 * bump(sec, 33.4, 34.6, 45, 48.5) - .5 * bump(sec, 61.5, 63.2, 72, 74);
      set(wG.gain, .38*bump(sec,38.8,40.2,45.7,47.3) + .5 * bump(t, ST.SPLASH - .05, ST.SPLASH + .25, ST.BREACH - .15, ST.BREACH + .1) * (1 - .6 * hang) * (1 - .75 * bump(t, 6.95, 7.03, 7.3, 7.42)) * (1 + .45 * bump(t, 7.42, 8.1, 8.8, 9.4)) * under, n, .05);
      set(wF.frequency, (300 + 90 * Math.sin(sec * 1.3)) * (1 - .45 * hang), n, .1);
      // The last surface wash ebbs before the flock enters the cloud.
      // Carry its low wind through the climb to the first rain.
      const air0 = .147*bump(sec,45.72,47.84,50.32,52.4)
        + .5 * bump(t, ST.DIVE, ST.DIVE + .3, ST.SPLASH - .05, ST.SPLASH + .05) + .06 * bump(t, ST.BREACH, ST.BREACH + .05, ST.SLOW0 - .02, ST.SLOW0 + .06) + .3 * bump(t, ST.SNAP - .04, ST.SNAP + .12, ST.FLY, ST.END)
        + .5 * bump(t, SK.IN - .5, SK.IN, SK.OUT, SK.OUT + .5) + .2 * bump(t, SK.OUT, SK.VISTA, SPU.RISE0, SPU.RISE0 + .3)
        + .5 * bump(t, SPU.RISE0, SPU.RISE0 + .4, SPU.LIMB0 + .05, SPU.LIMB1);
      // The flock glides for a beat before the ✻ grows: the wind drops away
      // ...and once more as the ✻ holds its breath between its two wingbeats
      const air = air0 * (1 - .75 * bump(t, SK.VISTA - .12, SK.VISTA + .04, SK.FORM0, SK.FORM0 + .25)) * (1 - .8 * bump(t, GLIDE[0] - .05, GLIDE[0] + .08, GLIDE[1] - .06, GLIDE[1] + .04));
      set(aG.gain, air * under, n, .05); set(aF.frequency, 500 + 1500 * Math.min(air, 1), n, .08);
      // Chord: enters at sunrise, swells on ascent, opens fully at warp
      const pad = Math.min(1, .5 * ss((t - SK.VISTA) / 1.6) + .3 * ss((t - SPU.RISE0) / 1.2) + .4 * ss((t - SPU.WARP0) / .6));
      set(pG.gain, live ? .5 * pad : 0, n, live ? .2 : .005);
      if (t < T_RES) set(pF.frequency, 400 + 2400 * ss((t - SK.VISTA) / 3) + 4000 * ss((t - SPU.WARP0) / .6), n, .1);
      set(rG.gain, live ? .3 * ss((t - SPU.IGN0) / .5) : 0, n, live ? .05 : .005);
      set(thG.gain, live ? .045 * bump(t, SPU.LIMB0 + .05, SPU.LIMB1, SPU.SUNUP + .05, SPU.WARP0) : 0, n, .03);
      set(thin.frequency, 1760 * Math.pow(2, .5 * ss((t - SPU.SUNUP) / (SPU.WARP0 - SPU.SUNUP))), n, .03); set(thin2.frequency, 2640 * Math.pow(2, .5 * ss((t - SPU.SUNUP) / (SPU.WARP0 - SPU.SUNUP))), n, .03);
      ris.forEach((o, i) => set(o.frequency, 110 * (1 << i) * Math.pow(2, 2.6 * ss((t - SPU.IGN0) / (SPU.STOP - SPU.IGN0))), n, .03));
      set(nG.gain, live ? .65 * (1 - .5 * bump(sec, 87.5, 89.5, 97, 100.5)) * ss((t - SPU.WARP0 + .1) / .55) * (1 - .4 * bump(t, SPU.GAL0, SPU.GAL0 + .15, SPU.CUT - .3, SPU.CUT - .1)) : 0, n, live ? .04 : .005);
      set(lvG.gain, live ? .3 * bump(t, SPU.IGN1 - .1, SPU.IGN1 + .25, SPU.WARP0 - .15, SPU.WARP0 + .1) : 0, n, live ? .05 : .005);
      set(nwG.gain, live ? .4 * bump(t, SPU.NEB0 - .1, SPU.NEB0 + .45, SPU.NEB1 - .2, SPU.NEB1 + .3) : 0, n, live ? .05 : .005);
      set(nwF.frequency, 420 + 380 * Math.sin((t - SPU.NEB0) * 2.6), n, .08);
      set(nF.frequency, 300 + 7000 * ss((t - SPU.WARP0) / (SPU.STOP - SPU.WARP0)), n, .05);
      set(cuG.gain, t > 12.5 && t < TEAR[0] + .02 ? .38 * ss((t - 12.58) / .35) : 0, n, t < TEAR[0] ? .05 : .012);
      set(cuF.frequency, 140 + 360 * ss((t - 12.58) / .35), n, .05);
      set(holeG.gain, live ? .42 * ss((t - SPU.CUT + .1) / .3) : 0, n, live ? .04 : .004);
      set(prG.gain, t > SPU.WAIT + .01 && t < T_RES ? .3 * ss((t - SPU.WAIT) / .25) : 0, n, t < T_RES ? .03 : .006);
      set(prO.frequency, 48 + 50 * ss((t - SPU.WAIT) / .3), n, .03); set(prF.frequency, 220 + 500 * ss((t - SPU.WAIT) / .3), n, .03);
      // Hard cut
      set(bed.gain, live ? hush : 0, n, live ? .02 : .004);
      const cut = !live && sec < 104.5; set(score.out.gain, cut ? 0 : .82, n, cut ? .004 : .05);
      // Sub drone: enters after hard stop, swells with the black hole, pitches down to silence as time freezes
      // True silence through the hush after the cut, then creeps up from below as the camera pulls back (much quieter than warp, audible on headphones)
      const sv = live ? .13 * bump(t, ST.HANG0 - .15, ST.HANG0 + .1, ST.FISH1 - .2, ST.FISH1 + .4) + .1 * bump(t, ST.SLOW0 - .04, ST.SLOW0 + .08, ST.SLOW1, ST.SNAP) : t >= T_RES ? 0 : .34 * ss((t - SPU.APP0 + .05) / 1.1) * (1 - ss((t - SPU.FALL0 - .2) / (SPU.FREEZE - SPU.FALL0 - .1)));
      set(sG.gain, sv, n, .06);
      const sf = 38 + 10 * ss((t - SPU.APP0) / 1.4) - 26 * ss((t - SPU.FALL0) / (SPU.FREEZE - SPU.FALL0));
      set(sub.frequency, sf, n, .05); set(sub2.frequency, sf * 2, n, .05);
      set(irG.gain, live ? 0 : .16 * bump(t, SPU.APP0 + .05, SPU.APP0 + .45, SPU.APP0 + .65, SPU.APP1 - .05), n, .04);
      const irf = 73 + 25 * ss((t - SPU.APP0 - .1) / .5); set(irO.frequency, irf, n, .05); set(irO2.frequency, irf * 1.5, n, .05);
      set(rgG.gain, !live && t < SPU.FREEZE ? .018 * Math.exp(-(t - SPU.STOP) / .9) : 0, n, .02);
    },
    warm: b => score.warm(b),
    // A knock during the film: glass, plus one clear note of the home chord, higher the higher you touch
    poke(x, y, sec = 0) { const n = ac.currentTime, f = [554.37, 659.25, 739.99, 880, 987.77, 1108.73, 1318.51][Math.min(6, Math.max(0, Math.floor(y * 7)))]; thump(n, 118, .16, .16); ping(n + .01, f, .05, x * .7); ping(n + .09, f * 1.5, .022, -x * .5); if (sec > 75.1 && sec < 78.6) radio(n + .26, .05, .5); if (sec > ASK.TYPE && sec < ASK.GO) [659.25, 880, 1318.51].forEach((v, i) => { const w = n + .28 + .11 * i + Math.max(0, ASK.TYPE + 1.5 - sec); ping(w, v, .042, .35 * (i - 1)); burst(w, .05, 'bandpass', 2400, 1.4, .05, .35 * (i - 1), .002); }); if (sec > 7 && sec < 16) wire(n + .14, .05, x * .5, x < 0 ? .9 : -.9); 
      // and whatever is out there, in its own voice: plankton, thunder, a far star
      if (sec > 9 && sec < 17) [1108.73, 1661.22, 2217.46, 1318.51, 1975.53].forEach((f, i) => ping(n + .06 + .05 * i, f, .016 - .002 * i, x * .6 + .4 * Math.sin(i * 2.4)));
      if (sec > 33 && sec < 50) { burst(n + .02, .3, 'lowpass', 700, .8, .22, x * .6, .006); blip(n + .05, 420, .07); blip(n + .16, 610, .035); burst(n + .1, .9, 'bandpass', 1500, .6, .05, x * .5, .08); }
      if (sec > 52.5 && sec < 59.5) { burst(n + .02, .16, 'bandpass', 2100, .6, .16, x * .7, .003); burst(n + .06, 1.9, 'lowpass', 260, .7, .55, x * .6, .03); thump(n + .05, 41, .30, 1.4); burst(n + .5, 1.6, 'lowpass', 150, .8, .4, -x * .4, .2); }
      if (sec > 60 && sec < 71.5) { burst(n + .02, 1.5, 'lowpass', 420, .6, .26, x * .5, .16); burst(n + .5, 1.8, 'lowpass', 240, .7, .18, -x * .5, .4); }
      if (sec > 72 && sec < 75.4) [880, 1108.73, 1318.51, 1760].forEach((f, i) => { ping(n + .05 + .11 * i, f, .02 - .003 * i, x + .25 * i); ping(n + .05 + .11 * i, f * 1.004, .014, x - .25 * i); });
      if (sec > 88.5 && sec <= 93) { ping(n + .03, 1318.51, .03, x * .5); ping(n + .12, 1975.53, .02, x * .5); ping(n + .3, 2637.02, .012, -x * .4); burst(n + .04, 2.0, 'bandpass', 700, .5, .06, x * .4, .3); }
      if (sec > 101.5 && sec < 107.5) { thump(n + .02, 38, .34, 1.8); burst(n + .02, 1.4, 'lowpass', 240, .7, .30, x * .4, .05); }
      if (sec > 93 && sec < 99) { thump(n + .02, 48, .24, 1.4); ping(n + .05, 1661.22, .024, x * .5); }
    },
    // Knock back from behind the glass, `wait` seconds from now: who 0-2 is one of the three, 3 is all of them
    answer(who, wait) {
      const n = ac.currentTime + wait; score.out.gain.cancelScheduledValues(ac.currentTime); score.out.gain.setTargetAtTime(.82, ac.currentTime, .02);
      (who < 3 ? [who] : [0, 1, 2]).forEach((i, k) => {
        const t = n + .16 * k; for (const d of [0, .36]) { thump(t + d, 101 + 14 * i, .34, .16); burst(t + d + .004, .06, 'bandpass', 1700 + 240 * i, .9, .30, (i - 1) * .4); burst(t + d + .01, .16, 'lowpass', 800, .8, .28, (i - 1) * .4); }
        score.answer(t, i);
      });
    },
    // The rhythm they were given, played back on the other side of the glass, a note of the home chord to each knock
    echo(who, wait, beats) {
      const n = ac.currentTime + wait; score.out.gain.cancelScheduledValues(ac.currentTime); score.out.gain.setTargetAtTime(.82, ac.currentTime, .02);
      (who < 3 ? [who] : [0, 1, 2]).forEach(i => beats.forEach((d, k) => {
        const t = n + d; thump(t, 101 + 14 * i, .34, .16); burst(t + .004, .06, 'bandpass', 1700 + 240 * i, .9, .30, (i - 1) * .4); burst(t + .01, .16, 'lowpass', 800, .8, .28, (i - 1) * .4);
          ping(t + .006, [587.33, 739.99, 880][i] * (k % 2 ? 1.5 : 1), .05, (i - 1) * .4);
      }));
    },
    // Burst: chord returns bright and slowly decays over nine tile chimes
    bang() {
      const n = ac.currentTime;
      pF.frequency.cancelScheduledValues(n); pF.frequency.setValueAtTime(5200, n); pF.frequency.exponentialRampToValueAtTime(900, n + 4);
      res.gain.cancelScheduledValues(n); res.gain.setValueAtTime(0, n); res.gain.linearRampToValueAtTime(.42, n + .06); res.gain.exponentialRampToValueAtTime(.0001, n + 4.5);
      thump(n, 42, .7, 1.4); score.home();
    },
    // Every bed the intro drives, so skipping mid-way leaves nothing droning (res is the burst's own tail and dies away by itself).
    // hard (intro skipped): the burst's tail and one-shots already scheduled stop too, at once
    stop(hard = false) {
      const n = ac.currentTime, gs = [wG, aG, pG, rG, nG, sG, rgG, thG, prG, irG, cuG, holeG, lvG, nwG];
      queue.length = 0;
      if (hard) gs.push(res);
      gs.forEach(g => { g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, hard ? .015 : .06); });
      if (hard) { score.out.gain.cancelScheduledValues(n); score.out.gain.setTargetAtTime(0, n, .015); const o = osb; o.gain.setTargetAtTime(0, n, .015); setTimeout(() => o.disconnect(), 200); osb = gain(1); osb.connect(comp); }
      last = -1;
    },
  };
}

// ———— One-shots (knock crack, shatter, ✻ igniting, burst boom): synthesized once into buffers when sound is turned on, zero samples ————
// Deterministic (seeded per sound) so every visit sounds the same. Returns one builder per sound; each builder returns a stereo
// AudioBuffer that main.js plays through play(name, gain). main.js builds crack at once and the rest one per task, so no long stall.
export function makeSfx(ac) {
  const SR = ac.sampleRate;
  let seed = 0x5eed1;
  const rnd = () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (a, b) => a + (b - a) * rnd();
  const pans = p => [Math.cos((p + 1) * Math.PI / 4), Math.sin((p + 1) * Math.PI / 4)];
  // RBJ biquad, coefficients refreshed every 32 samples when f is a function of time (seconds since the layer starts)
  const biq = (type, f, q) => {
    let b0, b1, b2, a1, a2, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const set = fr => {
      const w = 2 * Math.PI * Math.min(fr, SR * .45) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
      if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
      b0 /= a0; b1 /= a0; b2 /= a0; a1 = -2 * c / a0; a2 = (1 - al) / a0;
    };
    const dyn = typeof f === 'function';
    set(dyn ? f(0) : f);
    return (x, i) => {
      if (dyn && i % 32 === 0) set(f(i / SR));
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y; return y;
    };
  };
  const make = (dur, build, peak, sd) => () => {
    seed = sd;
    const n = Math.ceil(dur * SR), L = new Float32Array(n), R = new Float32Array(n);
    // Decaying sine (f may be a function of time for a pitch drop); att = attack seconds
    const sine = (t0, f, amp, tau, pan = 0, att = .002, len = tau * 5) => {
      const [gl, gr] = pans(pan), s = Math.floor(t0 * SR), e = Math.min(n, s + Math.floor(len * SR)), dk = Math.exp(-1 / (tau * SR)), na = Math.max(1, att * SR);
      let ph = rnd() * 6.283, env = amp;
      if (typeof f === 'function') {
        for (let i = s; i < e; i++) {
          const j = i - s; ph += 6.2832 * f(j / SR) / SR;
          const v = Math.sin(ph) * env * Math.min(1, j / na); env *= dk;
          L[i] += v * gl; R[i] += v * gr;
        }
        return;
      }
      // Fixed pitch: sine by recurrence (y = 2cos(w)·y1 − y2), much cheaper than Math.sin per sample
      const w = 6.2832 * f / SR, c2 = 2 * Math.cos(w);
      let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w);
      for (let i = s; i < e; i++) {
        const y = c2 * y1 - y2; y2 = y1; y1 = y;
        const j = i - s, v = y * env * (j < na ? j / na : 1); env *= dk;
        L[i] += v * gl; R[i] += v * gr;
      }
    };
    // Filtered noise layer: env(t) is the envelope, filters chained in order
    const noise = (t0, len, env, filters, pan = 0) => {
      const [gl, gr] = pans(pan), s = Math.floor(t0 * SR), e = Math.min(n, s + Math.floor(len * SR)), fs = filters.map(a => biq(...a));
      for (let i = s; i < e; i++) {
        let x = rnd() * 2 - 1; const j = i - s;
        for (const f of fs) x = f(x, j);
        const v = x * env(j / SR); L[i] += v * gl; R[i] += v * gr;
      }
    };
    const exd = (att, tau) => t => Math.min(1, t / att) * Math.exp(-t / tau);
    build({ sine, noise, exd });
    let m = 0;
    for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(L[i]), Math.abs(R[i]));
    // Short fade at the end so nothing clicks off
    const k = peak / (m || 1), fo = Math.floor(.02 * SR);
    for (let i = 0; i < n; i++) { const f = i > n - fo ? (n - i) / fo : 1; L[i] *= k * f; R[i] *= k * f; }
    const b = ac.createBuffer(2, n, SR); b.getChannelData(0).set(L); b.getChannelData(1).set(R); return b;
  };
  return {
    // Knuckle on glass: a dull knock, a sharp tick, the pane ringing at a few glassy partials, then the crack running out in tiny ticks
    crack: make(.6, ({ sine, noise, exd }) => {
      sine(0, t => 150 - 50 * Math.min(1, t / .04), .55, .045);
      noise(0, .02, exd(.0004, .004), [['hp', 1800, .7]]);
      noise(0, .05, exd(.001, .012), [['bp', 3400, 2.5]]);
      [2350, 3710, 5180, 6620, 8040].forEach((f, i) => sine(.001, f * rr(.97, 1.03), .13 - .018 * i, .16 - .022 * i, rr(-.2, .2)));
      for (let i = 0; i < 30; i++) {
        const u = i / 29, t = .008 + .22 * Math.pow(u + rr(-.02, .02), 1.7), a = .55 * Math.pow(1 - u, 1.4) + .04, p = rr(-.55, .55);
        noise(Math.max(0, t), .006, exd(.0002, .0012), [['hp', 3000, .7]], p);
        sine(Math.max(0, t), rr(3000, 9000), a * .14, rr(.008, .022), p);
      }
    }, .7, 0x1c4ac),
    // A bead of water letting go of the crack: a small round note bending up, and the wet tick before it
    drip: make(.34, ({ sine, noise, exd }) => {
      noise(0, .02, exd(.0006, .004), [['bp', 2600, 1.2]], .15);
      sine(.006, t => 640 + 900 * Math.min(1, t / .055) ** 1.6, .5, .034, .15, .004); sine(.05, t => 1240 - 260 * Math.min(1, t / .1), .16, .05, -.25, .006);
    }, .5, 0xd417),
    // Glass bursting into pieces: a hard bright hit with some body, then a shower of tinkling shards thinning out, panned wide
    shatter: make(1.5, ({ sine, noise, exd }) => {
      noise(0, .4, exd(.0006, .06), [['hp', 1500, .7]]);
      noise(0, .4, exd(.002, .1), [['bp', 820, 1.2]]);
      sine(0, t => 110 - 40 * Math.min(1, t / .08), .3, .07);
      for (let i = 0; i < 120; i++) {
        const u = rnd(), t = .006 + 1.15 * u * u, f = 2200 * Math.pow(4.3, rnd()), a = .26 * Math.pow(1 - t / 1.3, 1.2) * rr(.35, 1), tau = rr(.03, .2) * 3200 / f + .015, p = rr(-.85, .85);
        sine(t, f, a, tau, p); sine(t, f * 2.41, a * .3, tau * .6, p);
        noise(t, .004, exd(.0002, .0009), [['hp', 4000, .7]], p);
      }
    }, .6, 0x5a77e),
    // ✻ catching fire: a rushing breath sweeping up into a warm D–A bloom (the score's key) with a few sparks on top
    ignite: make(1.6, ({ sine, noise, exd }) => {
      noise(0, .7, t => Math.min(1, t / .1) * Math.exp(-Math.max(0, t - .12) / .16), [['bp', t => 350 * Math.pow(9, Math.min(1, t / .35)), 1.3]]);
      [[293.66, .18], [440, .14], [587.33, .1], [739.99, .06], [1174.66, .03]].forEach(([f, a]) => [-6, 6].forEach(c =>
        sine(.04, f * Math.pow(2, c / 1200), a, .55, c / 20, .09, 1.5)));
      for (let i = 0; i < 14; i++) sine(rr(.1, .55), rr(4000, 8000), .035, rr(.01, .03), rr(-.7, .7));
    }, .5, 0x16a17),
    // The burst: a sub drop, a blast of low noise, a bright crack on top and a long rumble underneath
    boom: make(2.6, ({ sine, noise, exd }) => {
      sine(0, t => 30 + 48 * Math.exp(-t / .18), 1, .7, 0, .004, 2.5);
      noise(0, 1.2, exd(.002, .35), [['lp', 180, .7]]);
      noise(0, .5, exd(.001, .12), [['lp', 900, .7]]);
      noise(0, .15, exd(.0003, .03), [['hp', 2500, .7]]);
      noise(.03, 2.5, exd(.08, 1.1), [['lp', 70, .7], ['lp', 90, .7]]);
    }, .75, 0xb00b5),
  };
}
