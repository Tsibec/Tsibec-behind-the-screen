// Knocks that never touch the glass. A phone feels a knuckle on its back (its motion sensor), which is behind the screen for real; a computer can be asked to
// listen for a knock on the desk it stands on. Only moments come out of here: the sound is looked at as it goes by, never kept and never sent
import { raps } from './raps.js';
const until = { shake: 0, sound: 0 };
// Things that would be mistaken for a knock: a finger on the glass, a key, the phone's own buzz, the page's own sounds
export const deaf = (ms, what) => { const t = performance.now() + ms; if (what !== 'sound') until.shake = Math.max(until.shake, t); if (what !== 'shake') until.sound = Math.max(until.sound, t); };
let armed = false;
function arm() { if (armed) return; armed = true; for (const k of ['pointerdown', 'pointerup', 'keydown', 'keyup', 'wheel']) addEventListener(k, () => deaf(230), { passive: true, capture: true }); }

// One sharp jolt along the axis through the glass, out of stillness, with the phone hardly turning. Fed one reading at a time: t in ms, acceleration, degrees per second
export function jolts() {
  let p = null, floor = .3, turn = 0, last = -1e4, calm = 0;
  return (t, a, spin = 0) => {
    if (!p) { p = { t, a }; return false; }
    const dt = Math.min(100, Math.max(4, t - p.t)), d = a.map((v, i) => Math.abs(v - p.a[i])), j = d[2], k = 1 - Math.exp(-dt / 220); p = { t, a };
    turn += (spin - turn) * k; const hit = j > Math.max(2.4, 6 * floor) && j > 1.25 * Math.max(d[0], d[1]) && turn < 45 && floor < .7 && calm > 160;
    if (t - last > 130) { floor += (Math.min(j, 3) - floor) * k; calm = j < 1.2 ? calm + dt : 0; }   // the ringing after a knock does not count as unrest
    if (!hit || t - last < 110) return false;
    last = t; return true;
  };
}
export const backAsks = () => typeof window.DeviceMotionEvent?.requestPermission === 'function';
export function feelBack(cb) {
  if (!window.DeviceMotionEvent || !matchMedia('(pointer: coarse)').matches) return false;
  const jolt = jolts(); let low = null; arm();
  addEventListener('devicemotion', e => {
    let a = e.acceleration; const g = e.accelerationIncludingGravity, r = e.rotationRate;
    if (a?.z == null) { if (g?.z == null) return; const v = [g.x, g.y, g.z]; low = low ? low.map((x, i) => x + (v[i] - x) * .1) : v; a = { x: v[0] - low[0], y: v[1] - low[1], z: v[2] - low[2] }; }
    if (jolt(e.timeStamp, [a.x, a.y, a.z], r ? Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0) : 0) && !document.hidden && performance.now() > until.shake) cb();
  }, { passive: true });
  return true;
}

export const canHear = () => !!(navigator.mediaDevices?.getUserMedia && window.AudioContext && window.AudioWorkletNode && window.isSecureContext);
// Resolves to a function that stops listening. Rejects if the visitor says no
export async function hearDesk(cb) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
  const ac = new AudioContext(), end = () => { stream.getTracks().forEach(t => t.stop()); ac.close().catch(() => {}); };
  try {
    arm();
    if (location.protocol === 'file:') {   // the one-file offline build has no raps.js to fetch
      const url = URL.createObjectURL(new Blob([`registerProcessor('raps', class extends AudioWorkletProcessor { constructor() { super(); this.rap = (${raps})(sampleRate); } process(i) { const c = i[0][0]; if (c && this.rap(c)) this.port.postMessage(1); return true; } });`], { type: 'text/javascript' }));
      await ac.audioWorklet.addModule(url); URL.revokeObjectURL(url);
    } else await ac.audioWorklet.addModule(import.meta.url.replace(/thump\.js.*$/, 'raps.js'));
    const node = new AudioWorkletNode(ac, 'raps', { numberOfOutputs: 0 }); ac.createMediaStreamSource(stream).connect(node);
    node.port.onmessage = () => { if (!document.hidden && performance.now() > until.sound) cb(); };
    await ac.resume();
  } catch (e) { end(); throw e; }
  return end;
}
