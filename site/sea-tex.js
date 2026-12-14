// Sea texture baked once on CPU at startup: R caustics (sharp web), G wave noise, B blurred caustics (shafts), A secondary noise
import * as THREE from 'three';

function rng32(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// Tileable value noise with period per cells
function tileNoise(N, periods, seed) {
  const out = new Float32Array(N * N), rnd = rng32(seed);
  let wsum = 0;
  periods.forEach((P, o) => {
    const lat = new Float32Array(P * P).map(() => rnd()), w = Math.pow(.55, o);
    wsum += w;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = x / N * P, fy = y / N * P, ix = Math.floor(fx), iy = Math.floor(fy);
      let ux = fx - ix, uy = fy - iy; ux = ux * ux * (3 - 2 * ux); uy = uy * uy * (3 - 2 * uy);
      const a = lat[iy * P + ix], b = lat[iy * P + (ix + 1) % P], c = lat[((iy + 1) % P) * P + ix], d = lat[((iy + 1) % P) * P + (ix + 1) % P];
      out[y * N + x] += w * ((a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy);
    }
  });
  for (let i = 0; i < out.length; i++) out[i] /= wsum;
  return out;
}

function blurWrap(src, N, r) {
  const tmp = new Float32Array(N * N), out = new Float32Array(N * N), k = 1 / (2 * r + 1);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0; for (let d = -r; d <= r; d++) s += src[y * N + (x + d + N) % N]; tmp[y * N + x] = s * k;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0; for (let d = -r; d <= r; d++) s += tmp[((y + d + N) % N) * N + x]; out[y * N + x] = s * k;
  }
  return out;
}

export function makeSeaTex(N = 256) {
  const rnd = rng32(1234), G = 7, fp = [];
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) fp.push([(i + .12 + .76 * rnd()) / G, (j + .12 + .76 * rnd()) / G]);
  const caus = new Float32Array(N * N), T2 = Math.PI * 2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let u = (x + .5) / N, v = (y + .5) / N;
    // Warp UVs first to curve the caustic filaments (integer frequencies keep it tileable)
    const u2 = u + .028 * Math.sin(T2 * (2 * v + .3)) + .014 * Math.sin(T2 * (3 * u + 5 * v));
    const v2 = v + .028 * Math.sin(T2 * (2 * u + .7)) + .014 * Math.sin(T2 * (4 * u - 3 * v));
    u = u2; v = v2;
    const ci = Math.floor(u * G), cj = Math.floor(v * G);
    let f1 = 9, f2 = 9;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      const cx = ci + di, cy = cj + dj, wx = (cx % G + G) % G, wy = (cy % G + G) % G;
      const p = fp[wy * G + wx], d = Math.hypot(p[0] + (cx - wx) / G - u, p[1] + (cy - wy) / G - v);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    const e = (f2 - f1) * G;
    caus[y * N + x] = .72 * Math.exp(-e * 13) + .28 * Math.exp(-e * 3.2);
  }
  let bl = blurWrap(blurWrap(caus, N, 7), N, 7), mx = 0;
  for (const s of bl) mx = Math.max(mx, s);
  const n1 = tileNoise(N, [4, 8, 16, 32], 77), n2 = tileNoise(N, [8, 16, 32, 64], 91);
  const data = new Uint8Array(N * N * 4), b = v => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let i = 0; i < N * N; i++) {
    data[i * 4] = b(caus[i]); data[i * 4 + 1] = b(n1[i]); data[i * 4 + 2] = b(bl[i] / mx); data[i * 4 + 3] = b(n2[i]);
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.needsUpdate = true;
  return tex;
}

// 3D noise LUT for clouds: R is random grid values, G is R offset by (37, 239) so one fetch reads two adjacent Z slices
export function makeRGNoise(N = 256) {
  const rnd = rng32(4321), R = new Uint8Array(N * N), data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) R[i] = (rnd() * 256) | 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    data[i * 4] = R[i]; data[i * 4 + 1] = R[((y + 239) % N) * N + (x + 37) % N]; data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false; tex.needsUpdate = true;
  return tex;
}

// Seabed heightfield baked once: R height above the seabed base, G rock mask. One texel = FLOOR_D / N units, tile centered under the school
export const FLOOR_D = 12400;
export function makeFloorTex(N = 512) {
  const dune = tileNoise(N, [4, 8, 16, 32], 13), rock = tileNoise(N, [5, 10, 20, 40], 29), crag = tileNoise(N, [20, 40, 80, 160], 47);
  const data = new Uint16Array(N * N * 4), sm = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = (x / N - .5) * FLOOR_D, dz = (y / N - .5) * FLOOR_D;
    // Sandy clearing under the school; pinnacles only rise beyond it
    // Rock noise read rotated a quarter turn so its biggest cluster stands ahead of the camera, toward the sun
    const r = sm(.46, .74, rock[x * N + (N - y) % N]) * (.25 + .75 * sm(1100, 2600, Math.hypot(dx, dz)));
    const h = (dune[i] - .5) * 380 + r * r * (900 + 900 * crag[i]);
    // Two weathered shoulders leave a winding cut open for the camera.
    const ridge = Math.abs(dx-142*Math.sin(.004*dz)-.14*dz);
    const shore = ridge-178*sm(350,-160,dz);
    const faults = crag[y*N+(x+39)%N]-.5;
    const cliff = sm(184,485,shore+223*(crag[i]-.5)+161*faults)*sm(990,765,ridge) *
      (sm(-690,-163,dz)*sm(1060,658,dz));
    const ledge = cliff*(804+623*rock[i]+702*(crag[i]-.45)+202*faults);
    let outcrop=0;
    if (Math.abs(dx)<740 && Math.abs(dz)<630) {
      const left = Math.hypot(dx+349,1.13*(dz-72));
      const right = Math.hypot(dx-413,1.25*(dz-184));
      const edge = Math.min(left,right)+139*(crag[i]-.47)+95*faults;
      outcrop=sm(282,53,edge)*(1205+236*crag[i]+215*faults);
    }
    const wall = Math.max(ledge,outcrop);
    data[i*4+2] = THREE.DataUtils.toHalfFloat(Math.max(h,wall+(dune[i]-.5)*380));
    data[i*4+3] = THREE.DataUtils.toHalfFloat(Math.max(r,sm(0,340,wall)));
    data[i * 4] = THREE.DataUtils.toHalfFloat(h); data[i * 4 + 1] = THREE.DataUtils.toHalfFloat(r);
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false; tex.needsUpdate = true;
  return tex;
}
