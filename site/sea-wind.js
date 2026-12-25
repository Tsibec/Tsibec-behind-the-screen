// Wind waves as slopes, baked once: a directional ocean spectrum summed by one inverse FFT into a tile that repeats without a seam.
// RG = slope across and along the wind (unit variance, ±RANGE); BA = the same slopes squared. Mipmaps average both, so
// E[s²]−E[s]² is exactly the roughness a far pixel can no longer resolve: the shader widens the reflection with it instead of shimmering in lines
import * as THREE from 'three';
const RANGE = 3.4;
function rng32(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
// In-place inverse FFT of n values starting at `at`, `step` apart
function fft(re, im, n, at, step, cos, sin) {
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b;
    if (i < j) { const a = at + i * step, c = at + j * step; let v = re[a]; re[a] = re[c]; re[c] = v; v = im[a]; im[a] = im[c]; im[c] = v; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1, skip = n / len;
    for (let i = 0; i < n; i += len) for (let j = 0; j < half; j++) {
      const a = at + (i + j) * step, b = a + half * step, wr = cos[j * skip], wi = sin[j * skip];
      const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
    }
  }
}
export function makeWindTex(N = 512) {
  const rnd = rng32(20261225), gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2831853 * rnd());
  const hr = new Float32Array(N * N), hi = new Float32Array(N * N), re = new Float32Array(N * N), im = new Float32Array(N * N);
  const ss = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const kx = x < N / 2 ? x : x - N, ky = y < N / 2 ? y : y - N, k = Math.hypot(kx, ky);
    if (k < 2.5 || k > N * .36) continue;
    // Each octave tilts the surface about as much as the next (k⁻⁴ heights); long ones run closer to the wind, short ones spread
    const c = ky / k, dir = Math.pow(Math.abs(c), 2.6 - 1.7 * ss(8, 70, k)) * (c < 0 ? .35 : 1) + .05;
    const amp = Math.sqrt(dir) / (k * k) * ss(2.5, 6, k) * (1 - ss(N * .16, N * .36, k));
    hr[y * N + x] = gauss() * amp; hi[y * N + x] = gauss() * amp;
  }
  // Real heights need h(−k) = h*(k); the slopes i·kx·h and i·ky·h then share one transform as sx + i·sy
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, j = ((N - y) % N) * N + (N - x) % N, a = hr[i] + hr[j], b = hi[i] - hi[j];
    const kx = x < N / 2 ? x : x - N, ky = y < N / 2 ? y : y - N;
    re[i] = -b * kx - a * ky; im[i] = a * kx - b * ky;
  }
  const cos = new Float32Array(N / 2), sin = new Float32Array(N / 2);
  for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos(6.2831853 * i / N); sin[i] = Math.sin(6.2831853 * i / N); }
  for (let y = 0; y < N; y++) fft(re, im, N, y * N, 1, cos, sin);
  for (let x = 0; x < N; x++) fft(re, im, N, x, N, cos, sin);
  let sum = 0; for (let i = 0; i < N * N; i++) sum += re[i] * re[i] + im[i] * im[i];
  const g = 1 / Math.sqrt(sum / (2 * N * N)), out = new Uint8Array(N * N * 4), b = v => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let i = 0; i < N * N; i++) {
    const u = Math.max(-RANGE, Math.min(RANGE, re[i] * g)), v = Math.max(-RANGE, Math.min(RANGE, im[i] * g));
    out[i * 4] = b(u / RANGE * .5 + .5); out[i * 4 + 1] = b(v / RANGE * .5 + .5); out[i * 4 + 2] = b(u * u / RANGE / RANGE); out[i * 4 + 3] = b(v * v / RANGE / RANGE);
  }
  const t = new THREE.DataTexture(out, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
