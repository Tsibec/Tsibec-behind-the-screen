// A knock on wood: loud out of nowhere, nearly gone a tenth of a second later. A voice or music stays, so it is let go. Fed blocks of samples
export function raps(rate) {
  let floor = .002, t = 0, peak = 0, at = -1, last = -1;
  const size = Math.round(rate * .004); let n = 0, sum = 0, l1 = 0, l2 = 0;
  const lo = 1 - Math.exp(-2 * Math.PI * 900 / rate), hi = 1 - Math.exp(-2 * Math.PI * 70 / rate);
  return data => {
    let knocked = false;
    for (let i = 0; i < data.length; i++) {
      l1 += (data[i] - l1) * lo; l2 += (l1 - l2) * hi; const x = l1 - l2; sum += x * x;   // the thump of it, 70 to 900 Hz
      if (++n < size) continue;
      const e = Math.sqrt(sum / n); n = 0; sum = 0; t += size / rate;
      if (at < 0) { if (e > Math.max(.012, floor * 7) && t - last > .11) { at = t; peak = e; } else floor += (e - floor) * (e > floor ? .012 : .05); }
      else if (t - at < .016) peak = Math.max(peak, e);
      else if (t - at > .085) { if (e < peak * .34) { knocked = true; last = at; } else { last = t + .25; floor = Math.max(floor, e * .5); } at = -1; }
    }
    return knocked;
  };
}
// Loaded a second time as an audio module, in the thread that hears the microphone (a file of its own, so that a strict content policy lets it in)
if (globalThis.registerProcessor) registerProcessor('raps', class extends AudioWorkletProcessor { constructor() { super(); this.rap = raps(sampleRate); } process(i) { const c = i[0][0]; if (c && this.rap(c)) this.port.postMessage(1); return true; } });
