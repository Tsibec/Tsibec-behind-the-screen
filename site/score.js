// The music. It is built from what the hand does: two knocks, .36 s apart. As notes they are A and E, and in D major that is a question:
// the ear waits for the D. The film never plays it as a goal — the bass sits under it, the harmony turns away from it — until the
// visitor knocks the third time. Times are played seconds, one call per bar so a bar keeps its own steady clock.
// Everything is synthesized: a felt piano (rendered once into three short buffers), a bowed pad, one bowed line, and the hall they stand in
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

export function createScore(ac, dest, at) {
  const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  const out = gain(.82), dry = gain(1), send = gain(.55); out.connect(dest); dry.connect(out);
  const sr = ac.sampleRate;
  let seed = 7; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
  // The hall: 3.4 s of noise that darkens as it dies, first echoes left out so notes stay clear
  try {
    const n = Math.round(sr * 3.4), ir = ac.createBuffer(2, n, sr), conv = ac.createConvolver();
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let l = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, k = .55 * Math.exp(-t * 1.3) + .06; l += k * (rnd() * 2 - 1 - l);
        d[i] = l * Math.exp(-t * 1.75) * Math.min(1, Math.max(0, (t - .018) / .05)) * (1 + .3 * Math.exp(-t * 9));
      }
    }
    conv.buffer = ir; send.connect(conv).connect(out);
  } catch (e) { /* no hall: the notes play dry */ }

  // Felt piano: stiff-string partials, the upper ones dying first, two strings a hair apart, a soft knock of the hammer
  const BASE = [45, 62, 79], bufs = [];
  const string = b => {
    const f0 = hz(BASE[b]), len = [5, 4, 2.6][b], n = Math.round(sr * len), buf = ac.createBuffer(1, n, sr), d = buf.getChannelData(0), N = [14, 9, 5][b];
    for (let p = 1; p <= N; p++) for (const det of [-.35, .4]) {
      const f = p * f0 * Math.sqrt(1 + .00035 * p * p) * (1 + det * .0009), w = 2 * Math.PI * f / sr;
      if (f > 9000) continue;
      const a = Math.pow(p, -1.45) * Math.exp(-p * .16) * (p === 1 ? 1 : .8 + .4 * rnd()) * .5, tau = [2.1, 1.35, .7][b] / (1 + .42 * (p - 1)), k = Math.exp(-1 / (tau * sr));
      let x = 0, y = a, c = Math.cos(w), s = Math.sin(w);
      for (let i = 0; i < n; i++) { d[i] += x; const x1 = (x * c + y * s) * k; y = (y * c - x * s) * k; x = x1; }
    }
    let l = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr; if (t < .05) { l += .09 * (rnd() * 2 - 1 - l); d[i] += l * .9 * Math.exp(-t / .009); }
      d[i] *= Math.min(1, t / .004) * Math.min(1, (len - t) / .4);
    }
    return buf;
  };
  const key = (t, m, v, pan = 0) => {
    const b = m < 54 ? 0 : m < 71 ? 1 : 2, s = ac.createBufferSource(), g = gain(v), p = ac.createStereoPanner(), f = ac.createBiquadFilter();
    s.buffer = bufs[b] || (bufs[b] = string(b)); s.playbackRate.value = Math.pow(2, (m - BASE[b]) / 12);
    f.type = 'lowpass'; f.frequency.value = 900 + 5200 * Math.min(1, v * 2.4); p.pan.value = pan;
    s.connect(f).connect(g).connect(p); p.connect(dry); p.connect(send); s.start(t);
  };
  // Bowed pad: detuned pairs behind one low-pass that opens and closes with the swell. peak 0–1: where in its length it is loudest
  const pad = (t, dur, notes, v, cut, peak = .5) => {
    const f = ac.createBiquadFilter(), g = gain(0), e = t + dur; f.type = 'lowpass'; f.Q.value = .4;
    f.frequency.setValueAtTime(cut * .35, t); f.frequency.linearRampToValueAtTime(cut, t + dur * peak); f.frequency.linearRampToValueAtTime(cut * .3, e + 1.6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .55, t + dur * peak * .55); g.gain.linearRampToValueAtTime(v, t + dur * peak);
    g.gain.setTargetAtTime(0, Math.max(t + dur * peak + .01, e - .5), .55);
    f.connect(g); g.connect(dry); g.connect(send);
    notes.forEach((m, i) => [-1, 1].forEach(k => {
      const o = ac.createOscillator(), a = gain((m < 38 ? .08 : m < 50 ? .14 : .15) / Math.sqrt(notes.length)), p = ac.createStereoPanner();
      o.type = m < 74 ? 'sawtooth' : 'triangle'; o.frequency.value = hz(m); o.detune.value = k * (5 + i); p.pan.value = m < 50 ? 0 : k * (.25 + .09 * i);
      o.connect(a).connect(p).connect(f); o.start(t); o.stop(e + 2.6);
    }));
  };
  // One bowed line: the attack leans in, the vibrato comes late
  const bow = (t, dur, m, v) => {
    const g = gain(0), f = ac.createBiquadFilter(), vib = ac.createOscillator(), vg = gain(0); f.type = 'lowpass'; f.frequency.value = Math.min(5200, hz(m) * 3.2); f.Q.value = .5;
    vib.frequency.value = 5.1; vg.gain.setValueAtTime(0, t + .25); vg.gain.linearRampToValueAtTime(9, t + .9); vib.connect(vg); vib.start(t); vib.stop(t + dur + .7);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .8, t + .22); g.gain.linearRampToValueAtTime(v, t + dur * .55); g.gain.setTargetAtTime(0, t + dur - .08, .16);
    [[-4, .5, 'sawtooth'], [4, .5, 'sawtooth'], [0, .35, 'triangle']].forEach(([c, a, ty]) => { const o = ac.createOscillator(); o.type = ty; o.frequency.value = hz(m); o.detune.value = c; vg.connect(o.detune); o.connect(gain(a)).connect(f); o.start(t); o.stop(t + dur + .7); });
    f.connect(g); g.connect(dry); g.connect(send);
  };
  // Knock, knock
  const knock = (t, v, oct = 0, second = 76) => { key(t, 69 + oct, v, -.18); key(t + .36, second + oct, v * .82, .18); };
  const line = (n, t0, notes, v) => notes.forEach(([t, d, m, k = 1]) => at(n + t - t0, () => bow(n + t - t0, d, m, v * k)));
  // Broken chord, one note every `step`, walking up and back
  const roll = (n, len, step, notes, v0, v1) => { const N = Math.floor(len / step), L = notes.length * 2 - 2; for (let i = 0; i < N; i++) { const j = i % L, m = notes[j < notes.length ? j : L - j], t = n + i * step, v = v0 + (v1 - v0) * i / N; at(t, () => key(t, m, v * (i % 4 ? .72 : 1), .55 * Math.sin(i * 1.7))); } };

  const CUES = [
    // Sinking. The knock comes back from a long way off
    [5.1, n => knock(n, .20)],
    [8.7, n => { knock(n, .15, -12); key(n + .36, 81, .05, .3); }],
    [10.2, n => pad(n, 6.4, [47, 54, 62, 66, 73], .30, 620, .6)],
    [12.5, n => knock(n, .17)],
    [16.5, n => { pad(n, 4.1, [43, 50, 59, 66, 69], .34, 760); knock(n + .1, .17, 0, 78); }],
    // The school closes up and the light comes: a slow line on the same two notes, then climbing
    [20.4, n => { pad(n, 4.0, [42, 54, 57, 64, 69], .62, 1100); roll(n, 3.8, .475, [57, 64, 66, 69, 76], .06, .09); line(n, 20.4, [[20.5, 1.45, 69], [21.95, 2.1, 76]], .13); }],
    [24.2, n => { pad(n, 4.0, [40, 52, 59, 62, 66], .74, 1400); roll(n, 3.8, .38, [59, 64, 66, 71, 76, 78], .07, .10); line(n, 24.2, [[24.3, 1.3, 78], [25.6, 1.0, 76], [26.6, 1.5, 71]], .145); }],
    [28.0, n => { pad(n, 3.4, [45, 52, 57, 62, 64], .88, 1800, .8); roll(n, 3.0, .30, [57, 62, 64, 69, 74, 76], .08, .12); line(n, 28, [[28.1, 1.05, 69], [29.15, 1.0, 76], [30.15, 1.0, 78]], .165); }],
    [31.1, n => { pad(n, 2.3, [45, 57, 61, 64, 71, 76], 1.1, 3000, .97); roll(n, 2.1, .19, [64, 69, 71, 73, 76, 81, 85], .09, .17); line(n, 31.1, [[31.15, 2.15, 81]], .20); }],
    // Out through the surface: wide open, and the bass still not home
    [33.34, n => { [43, 50].forEach(m => key(n, m, .30)); pad(n, 4.9, [31, 43, 50, 59, 62, 69, 71], 1.05, 3400, .12); line(n, 33.34, [[33.4, 2.9, 83], [36.3, 1.8, 81]], .19); roll(n + .5, 4.3, .43, [88, 86, 83, 81, 78, 74, 71], .13, .06); }],
    [38.2, n => { pad(n, 4.0, [42, 54, 57, 62, 69], .56, 1700, .3); line(n, 38.2, [[38.25, 2.3, 78], [40.6, 1.4, 76]], .15); roll(n, 3.8, .475, [66, 69, 74, 76, 81], .08, .06); }],
    [42.0, n => { pad(n, 4.2, [40, 52, 55, 62, 66], .50, 1300, .4); line(n, 42, [[42.1, 1.7, 79], [43.8, 1.6, 78], [45.5, 2.4, 76, .7]], .14); knock(n + 1.7, .12, 12); }],
    // Into the storm: only the floor of the harmony left
    [47.2, n => pad(n, 8.2, [35, 42, 47], .52, 330, .6)],
    [49.9, n => key(n, 35, .30)], [52.6, n => key(n, 35, .34)], [54.7, n => key(n, 34, .36)],
    // The lightning shows three figures: the knock, from inside the thunder
    [56.3, n => { knock(n, .42, -24); knock(n, .20); pad(n, 4, [34, 41, 46, 53], .36, 420, .3); }],
    [59.2, n => { pad(n, 3.0, [45, 52, 57, 62, 64, 69], .74, 2400, .98); roll(n + .9, 2.0, .2, [57, 62, 64, 69, 71, 76, 81], .06, .17); }],
    // Above the clouds
    [62.2, n => { [45, 57].forEach(m => key(n, m, .30)); pad(n, 4.5, [45, 57, 62, 66, 69, 76], .72, 2700, .12); line(n, 62.2, [[62.3, 1.0, 76], [63.3, 3.1, 81]], .12); knock(n + 2.9, .13, 12); }],
    [66.5, n => { pad(n, 3.7, [43, 55, 59, 62, 69], .56, 1700, .4); line(n, 66.5, [[66.6, 1.9, 83], [68.5, 1.5, 81]], .105); roll(n, 3.4, .43, [67, 71, 74, 78, 81], .07, .08); }],
    [70.0, n => { pad(n, 3.8, [45, 52, 57, 62, 64], .60, 2000, .85); line(n, 70, [[70.1, 1.9, 76], [72.0, 1.8, 78]], .11); roll(n, 3.6, .36, [64, 69, 74, 76, 81], .07, .11); }],
    [73.85, n => { [35, 47].forEach(m => key(n, m, .26)); pad(n, 5.4, [35, 47, 54, 62, 66, 73], .70, 2300, .15); line(n, 73.85, [[73.9, 2.7, 85], [76.6, 2.4, 81, .8]], .11); }],
    // Nothing out here. Two notes, by themselves
    [81.9, n => knock(n, .17)],
    // The nebula: the floor drops a whole tone out of the key, then lifts back to the edge
    [87.8, n => { pad(n, 4.0, [40, 52, 59, 62, 67, 78], .52, 1700, .5); roll(n + .6, 3.2, .4, [76, 78, 83, 86, 90], .05, .08); }],
    [91.6, n => { [36, 48].forEach(m => key(n, m, .22)); pad(n, 4.2, [36, 48, 55, 64, 66, 71], .66, 2300, .4); line(n, 91.6, [[91.8, 2.0, 83], [93.8, 1.9, 78]], .10); roll(n, 3.8, .4, [71, 76, 78, 83, 88], .07, .09); }],
    [95.6, n => { pad(n, 2.9, [42, 54, 57, 62, 69, 76], .64, 2300, .6); line(n, 95.6, [[95.7, 1.2, 76], [96.9, 1.4, 81]], .11); roll(n, 2.6, .3, [69, 74, 76, 81, 86], .08, .12); }],
    [98.4, n => { pad(n, 3.2, [45, 57, 62, 64, 69, 76, 81], .86, 3600, .96); roll(n, 2.6, .17, [69, 74, 76, 81, 86, 88, 93], .08, .18); line(n, 98.4, [[98.5, 2.7, 88]], .12); }],
    // Coming back to the glass: a held breath on the fifth
    [105.6, n => pad(n, 4.0, [45, 52, 57, 64], .34, 700, .8)],
    [110.02, n => knock(n, .20, -12)],
  ];
  return {
    out, CUES,
    // The third knock: the note it was all leaning on
    home() {
      const n = ac.currentTime + .005;
      [26, 38, 50, 62, 74, 86].forEach((m, i) => key(n + .012 * i, m, [.10, .22, .22, .22, .28, .13][i], (i % 2 ? 1 : -1) * .08 * i));
      pad(n, 6.5, [38, 50, 57, 62, 66, 69, 76], .42, 3600, .06);
      at(n + 1.9, () => { knock(n + 1.9, .15, 12); key(n + 1.9 + 1.08, 86, .17); });
    },
    // Their knock on the last page: home now, so it ends on a note of the chord. One each
    answer(t, i) { knock(t, .20, 0, [74, 78, 81][i]); },
    warm(b) { bufs[b] || (bufs[b] = string(b)); },
  };
}
