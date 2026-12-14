import { elapsed, storyAt } from './clock.js';
// Full procedural WebAudio, zero samples: muffled splash & bubbles, breaching wingbeats, cloud wind, warm sunrise chord, warp shriek building to peak →
// hard cut to near-silence with a sub drone and faint ringing → drone swells with the black hole → pitches down to nothing as time freezes → chord returns bright on burst
// Set continuous targets from time each frame (handles seeking and freeze-frame); one-shots trigger as time crosses their cue
import { T as ST, LEAD_TV } from './sea.js';
import { K as SK, BREATH, GLIDE, TEAR } from './sky.js';
import { U as SPU, starFlashes } from './space.js';

const ss = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const T_RES = SPU.BANG;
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
  const master = gain(.85); comp.connect(master).connect(out);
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
  const burst = (t0, dur, type, f, q, v, pan = 0) => {
    const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.loopStart = Math.random();
    const b = filt(type, f, q), g = gain(0), p = ac.createStereoPanner(); p.pan.value = pan;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + Math.min(.012, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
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
  // Three close glass harmonics return in reverse order at the rim.
  const voices=[523.25,659.25,783.99];
  const ONE = [
    ...voices.map((f,i)=>[storyAt(4.05+i*.64),n=>ping(n,f*2,.046,(i-1)*.55)]),
    [storyAt(15.7),n=>{
      thump(n,42,.23,3.4);
      // The low sweep crosses behind the listener before the flukes pass.
      const voice=osc('sine',88), g=gain(0), pan=ac.createStereoPanner();
      voice.frequency.setValueAtTime(88,n); g.gain.setValueAtTime(0,n);
      voice.frequency.exponentialRampToValueAtTime(129,n+2.45);
      voice.frequency.exponentialRampToValueAtTime(67,n+6.55);
      pan.pan.setValueAtTime(-.56,n); pan.pan.linearRampToValueAtTime(.56,n+6.55);
      g.gain.linearRampToValueAtTime(.042,n+2.6);
      g.gain.exponentialRampToValueAtTime(.0001,n+6.55);
      voice.connect(g).connect(pan).connect(osb); voice.stop(n+6.6);
      for(let i=0;i<9;i++) {
        const t=n+i*.73;
        at(t,()=>burst(t,2.6,'lowpass',87+31*Math.sin(i*.55),.9,.32,-.7+i*.17));
      }
    }],
    [storyAt(22.1),n=>{burst(n,2.25,'lowpass',235,.7,.64,.44); thump(n,49,.21,1.95);}],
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
    [storyAt(107.67),n=>{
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
      set(wG.gain, .38*bump(sec,38.8,40.2,45.7,47.3) + .5 * bump(t, ST.SPLASH - .05, ST.SPLASH + .25, ST.BREACH - .15, ST.BREACH + .1) * (1 - .6 * hang) * (1 - .75 * bump(t, 6.95, 7.03, 7.3, 7.42)) * (1 + .45 * bump(t, 7.42, 8.1, 8.8, 9.4)), n, .05);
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
      set(aG.gain, air, n, .05); set(aF.frequency, 500 + 1500 * Math.min(air, 1), n, .08);
      // Chord: enters at sunrise, swells on ascent, opens fully at warp
      const pad = Math.min(1, .5 * ss((t - SK.VISTA) / 1.6) + .3 * ss((t - SPU.RISE0) / 1.2) + .4 * ss((t - SPU.WARP0) / .6));
      set(pG.gain, live ? .5 * pad : 0, n, live ? .2 : .005);
      if (t < T_RES) set(pF.frequency, 400 + 2400 * ss((t - SK.VISTA) / 3) + 4000 * ss((t - SPU.WARP0) / .6), n, .1);
      set(rG.gain, live ? .3 * ss((t - SPU.IGN0) / .5) : 0, n, live ? .05 : .005);
      set(thG.gain, live ? .045 * bump(t, SPU.LIMB0 + .05, SPU.LIMB1, SPU.SUNUP + .05, SPU.WARP0) : 0, n, .03);
      set(thin.frequency, 1760 * Math.pow(2, .5 * ss((t - SPU.SUNUP) / (SPU.WARP0 - SPU.SUNUP))), n, .03); set(thin2.frequency, 2640 * Math.pow(2, .5 * ss((t - SPU.SUNUP) / (SPU.WARP0 - SPU.SUNUP))), n, .03);
      ris.forEach((o, i) => set(o.frequency, 110 * (1 << i) * Math.pow(2, 2.6 * ss((t - SPU.IGN0) / (SPU.STOP - SPU.IGN0))), n, .03));
      set(nG.gain, live ? .65 * ss((t - SPU.WARP0 + .1) / .55) * (1 - .4 * bump(t, SPU.GAL0, SPU.GAL0 + .15, SPU.CUT - .3, SPU.CUT - .1)) : 0, n, live ? .04 : .005);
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
    // Burst: chord returns bright and slowly decays over nine tile chimes
    bang() {
      const n = ac.currentTime;
      pF.frequency.cancelScheduledValues(n); pF.frequency.setValueAtTime(5200, n); pF.frequency.exponentialRampToValueAtTime(900, n + 4);
      res.gain.cancelScheduledValues(n); res.gain.setValueAtTime(0, n); res.gain.linearRampToValueAtTime(.42, n + .06); res.gain.exponentialRampToValueAtTime(.0001, n + 4.5);
      thump(n, 42, .7, 1.4);
    },
    // Every bed the intro drives, so skipping mid-way leaves nothing droning (res is the burst's own tail and dies away by itself).
    // hard (intro skipped): the burst's tail and one-shots already scheduled stop too, at once
    stop(hard = false) {
      const n = ac.currentTime, gs = [wG, aG, pG, rG, nG, sG, rgG, thG, prG, irG, cuG, holeG, lvG, nwG];
      queue.length = 0;
      if (hard) gs.push(res);
      gs.forEach(g => { g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, hard ? .015 : .06); });
      if (hard) { const o = osb; o.gain.setTargetAtTime(0, n, .015); setTimeout(() => o.disconnect(), 200); osb = gain(1); osb.connect(comp); }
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
