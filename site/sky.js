// Sky: breaching birds lead the camera up into the overhead cloud → emerge above the cloud sea with the low sun ahead → flock arranges into a giant ✻ against the sun
// Like sea, all positions are pure functions of time (t = seconds since first knock)
import * as THREE from 'three';
import { makeRGNoise } from './sea-tex.js';
import { FULL_VS } from './sea-glsl.js';
import { CLOUD_FS } from './sky-glsl.js';
import { T as ST, YS, SUNA, HDIR, LAT, at, look, pieceAt, headQ } from './sea.js';

// S0 continues from sea end; IN enters cloud base, SW swaps the single overhead cloud for an endless cloud sea while blind inside, OUT breaks through the top
export const K = { S0: ST.END, IN: 12.72, SW: 12.92, OUT: 13.12, VISTA: 13.6, FORM0: 13.85, FORM1: 15.0, END: 15.9 };
const ss = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
// Cloud tears open around the sun: start, hole fills the frame, effect off (camera is out on top)
export const TEAR = [12.93, 13.09, 13.18];
const TAU = Math.PI * 2;

// ———————— Camera ————————
const O = at(70, 0, 260);                 // Sea surface directly below the camera at the end of the sea segment
const sp = (f, r, h) => [O[0] + HDIR.x * f + LAT[0] * r, YS + h, O[2] + HDIR.z * f + LAT[2] * r];
const toSun = (p, d) => [p[0] + SUNA.x * d, p[1] + SUNA.y * d, p[2] + SUNA.z * d];
const P1 = sp(420, -30, 1250), P2 = sp(760, -60, 2330), P3 = sp(1060, -80, 3900);
const QS = sp(1500, -90, 4500);           // Level off above the cloud sea and align toward the sun
export const SKY_KEYS = [
  [12.35, P1, look(P1, .62), 56],
  [K.IN, P2, look(P2, 1), 60],
  [K.OUT, P3, look(P3, .34), 62],
  [K.VISTA, QS, look(QS, .1), 56],
  [14.6, toSun(QS, 900), toSun(QS, 1900), 52],
  [K.END, toSun(QS, 1800), toSun(QS, 2800), 48],
];
export const ASC = [P2[0], P2[2]];        // Vertical ascent column through the cloud

// ———————— ✻ shape: 8 teardrop spokes, slowly rotating around the sun ————————
const CF = toSun(QS, 4100), RS = 1000;
const E1 = new THREE.Vector3().crossVectors(SUNA, new THREE.Vector3(0, 1, 0)).normalize(), E2 = new THREE.Vector3().crossVectors(E1, SUNA);
// Spoke half-width (in units of RS): narrow near center, widening outward, rounded tip
const hw = u => (.022 + .108 * ss((u - .08) / .68)) * (u > .8 ? Math.sqrt(Math.max(0, 1 - ((u - .8) / .14) ** 2)) : 1);
// Pack n birds onto one spoke: rows across the spoke scaled by local width; binary-search spacing for exact fit
function layoutSpoke(n) {
  let lo = .005, hi = .3, best = null, bsp = lo;
  for (let it = 0; it < 28; it++) {
    const d = (lo + hi) / 2, P = [];
    for (let u = .07, r = 0; u < .935; u += d * .87, r++) {
      const w = hw(u) * .9, m = Math.max(1, Math.round(2 * w / d));
      for (let i = 0; i < m; i++) P.push([u, m === 1 ? 0 : (-1 + (2 * i + 1) / m) * (r % 2 ? .97 : 1)]);
    }
    if (P.length >= n) { lo = d; best = P; bsp = d; } else hi = d;
  }
  return [best, bsp];
}
let simOff = 0;
const rotAt = t => .05 * (t - simOff);     // Sun's ✻ rotates at 0.05 × simT
// Point k on ✻ (spoke index, radial u, lateral v, depth dz): center C, plane spanned by ex/ey, ez inward;
// sc scales overall size, spin adds extra rotation (used in space as ✻ turns face-on and spins up)
// Optional F (the space frame): om = the ✻'s turn rate, so petal tips trail a turn; lag = how far the tips trail a slide across the screen
export function starPt(k, t, C, ex, ey, ez, sc, spin, out, F) {
  const tipL = Math.pow(k.u, 1.6);
  const a = rotAt(t) + spin + k.k * Math.PI / 4 - (F ? .3 * F.om * tipL : 0), ca = Math.cos(a), sa = Math.sin(a);
  // Neighbours drift with the same gust but respond at different times.
  const gust = Math.sin(2.2*t + 1.81*k.k - 5.6*k.u);
  const r = k.u * RS * sc * (1.+.035*gust);
  const w = (k.v * hw(k.u) + .045*gust*k.u + .019*Math.sin(k.ph+1.4*t)*k.u) * RS * sc;
  const dx = ex[0] * ca + ey[0] * sa, dy = ex[1] * ca + ey[1] * sa, dz = ex[2] * ca + ey[2] * sa;
  const px = -ex[0] * sa + ey[0] * ca, py = -ex[1] * sa + ey[1] * ca, pz = -ex[2] * sa + ey[2] * ca;
  // Keep formation alive: each bird traces its own small figure-8 in place, at its own pace (no two in step)
  const fr = .7 + .6 * ((k.ph * .3183) % 1);
  const i1 = Math.sin(1.7 * fr * t + k.ph) * 14 * sc, i2 = Math.sin(3.1 * (2 - fr) * t + k.ph * 1.3) * 8 * sc;
  const lg = F && F.lag ? F.lag : Z3;
  out[0] = C[0] + dx * (r + i1) + px * (w + i2) + ez[0] * k.dz * sc + lg[0] * tipL;
  out[1] = C[1] + dy * (r + i1) + py * (w + i2) + ez[1] * k.dz * sc + lg[1] * tipL;
  out[2] = C[2] + dz * (r + i1) + pz * (w + i2) + ez[2] * k.dz * sc + lg[2] * tipL;
  out[3] = dx; out[4] = dy; out[5] = dz;
  return out;
}
const Z3 = [0, 0, 0];
const E1a = E1.toArray(), E2a = E2.toArray(), SUa = SUNA.toArray();
const slotAt = (s, t, out) => starPt(s.sk, t, CF, E1a, E2a, SUa, 1, 0, out);
// Center and basis axes of the sky ✻ (reused by space.js)
export const STAR = { CF, E1: E1a, E2: E2a, EZ: SUa, RS };

// ———————— Birds: leapers keep flying; fish left underwater are hidden ————————
// Waypoints per bird: final sea pos/vel → enter cloud base → exit cloud top → midpoint → slot on ✻
export function planSky(birds, rng, off) {
  simOff = off;
  const fl = birds.filter(s => !s.stay);
  for (let i = fl.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [fl[i], fl[j]] = [fl[j], fl[i]]; }
  // Spokes grow clockwise starting from 12 o'clock
  const a0 = rotAt(K.FORM0), ord = [];
  for (let k = 0; k < 8; k++) ord[k] = ((Math.PI / 2 - (a0 + k * Math.PI / 4)) % TAU + TAU * 2) % TAU / (Math.PI / 4);
  const spokes = [[], [], [], [], [], [], [], []];
  fl.forEach((s, i) => spokes[i % 8].push(s));
  const P = [0, 0, 0], V = [0, 0, 0], o = {}, sl = [];
  spokes.forEach((list, k) => {
    // Pack evenly, drop surplus slots randomly; vary the apparent size and depth within each row
    const [pts, d] = layoutSpoke(list.length);
    for (let i = pts.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
    list.forEach((s, j) => {
      const [u, v] = pts[j];
      s.sk = { k, u: u + (rng() - .5) * d * .76, v: v + (rng() - .5) * .34, dz: (rng() - .5) * 195, ph: rng() * TAU, sc: (1.21 + .24 * Math.sin(s.sw)) * d * RS / (2.4 * s.hl),
        t4: K.FORM0 + ord[k] * .1 + (u - .07) * .55 + .06 * rng() };
    });
  });
  fl.forEach(s => {
    const k = s.sk;
    pieceAt(s, K.S0, o); P[0] = o.x; P[1] = o.y; P[2] = o.z;
    pieceAt(s, K.S0 - .02, o); V[0] = (P[0] - o.x) / .02; V[1] = (P[1] - o.y) / .02; V[2] = (P[2] - o.z) / .02;
    // Climb inside the cloud just above the camera's ascent column, close enough to read as dark silhouettes in the white
    const t1 = 12.8 + .12 * rng(), w1 = sp(820 + 380 * rng(), -60 + (rng() - .5) * 800, 2330 + 1570 * (t1 - K.IN) / (K.OUT - K.IN) + 260 + 320 * rng());
    // Burst out of the cloud top just before the camera (OUT), packed in front of it
    const t2 = K.OUT - .16 + .14 * rng(), w2 = sp(1260 + 700 * rng(), -80 + (rng() - .5) * 900, 4050 + 350 * rng());
    // River: strung out from below the lens toward the sun; birds that land first lead it, near ones sit low and wide in frame
    const q = Math.min(1, Math.max(0, (k.t4 - K.FORM0) / 1.1)), e = .7 - .52 * q + .08 * (rng() - .5), ne = 1 - e, wd = 300 * ne + 60;
    const t3 = K.VISTA - .2 + .2 * rng();
    const w3 = [QS[0] + (CF[0] - QS[0]) * e + LAT[0] * (rng() - .5) * 2 * wd, QS[1] + (CF[1] - QS[1]) * e - 900 * ne ** 1.5 + (rng() - .5) * wd * .6,
      QS[2] + (CF[2] - QS[2]) * e + LAT[2] * (rng() - .5) * 2 * wd];
    slotAt(s, k.t4, sl);
    const s1 = [0, 0, 0, 0, 0, 0], s2 = [0, 0, 0, 0, 0, 0];
    slotAt(s, k.t4 - .01, s1); slotAt(s, k.t4 + .01, s2);
    k.ts = [K.S0, t1, t2, t3, k.t4];
    k.ps = [P.slice(), w1, w2, w3, sl.slice(0, 3)];
    k.ms = [V.slice(), null, null, null, [(s2[0] - s1[0]) / .02, (s2[1] - s1[1]) / .02, (s2[2] - s1[2]) / .02]];
    for (let j = 1; j < 4; j++) k.ms[j] = [0, 1, 2].map(c => (k.ps[j + 1][c] - k.ps[j - 1][c]) / (k.ts[j + 1] - k.ts[j - 1]));
  });
}
function pathAt(k, t, out) {
  let i = 0;
  while (i < 3 && t > k.ts[i + 1]) i++;
  const h = k.ts[i + 1] - k.ts[i], u = Math.min(1, Math.max(0, (t - k.ts[i]) / h)), u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = 3 * u2 - 2 * u3, h11 = u3 - u2;
  const a = k.ps[i], b = k.ps[i + 1], ma = k.ms[i], mb = k.ms[i + 1];
  for (let c = 0; c < 3; c++) out[c] = h00 * a[c] + h10 * h * ma[c] + h01 * b[c] + h11 * h * mb[c];
  return out;
}
const A = [0, 0, 0, 0, 0, 0], B = [0, 0, 0, 0, 0, 0];
function posAt(s, t, out) { if (t >= s.sk.t4) slotAt(s, t, out); else pathAt(s.sk, t, out); return out; }
// The formed ✻ breathes twice: a wave of hard wingbeats runs out from the heart along all eight spokes (each bird beats once as it's reached,
// its backlit edge flashing gold, the formation swelling a few percent), a held-breath glide, then a second faster, brighter wave that lands on the lift-off.
// Same heart-outward path the sunrise later burns along. All done by 15.8 s
export const BREATH = [{ t0: 14.7, d: .4, a: 1 }, { t0: 15.4, d: .3, a: 1.35 }], BW = .08, GLIDE = [15.12, 15.4];
// Pulse (0..~1.35) for a bird at radial position u; ph gets the synced stroke phase while the pulse is on
export function breathAt(u, t, o) {
  let e = 0, ph = 0;
  for (const b of BREATH) {
    const x = (t - b.t0 - b.d * u) / BW;
    if (x > -1 && x < 1) { const w = Math.cos(x * Math.PI / 2) ** 2; e += w * b.a; ph = Math.PI / 2 + Math.PI * x; }
  }
  if (o) o.bph = ph;
  return e;
}
// Whole-flock level (for the light through the gaps and the sound): on while a wave is travelling
export const breathG = t => BREATH.reduce((v, b) => v + b.a * ss((t - b.t0 + .04) / .08) * (1 - ss((t - b.t0 - b.d) / (b.a > 1 ? .4 : .14))), 0);
const glideK = t => ss((t - GLIDE[0]) / .08) * (1 - ss((t - GLIDE[1] + .04) / .08));
// Single bird state in sky: pos, orientation, wing flap; rolls wings toward camera with head outward on ✻
export function skyBirdAt(s, t, o) {
  const k = s.sk;
  posAt(s, t, A); posAt(s, t + .02, B);
  o.x = A[0]; o.y = A[1]; o.z = A[2];
  const vx = B[0] - A[0], vy = B[1] - A[1], vz = B[2] - A[2], vl = Math.hypot(vx, vy, vz) || 1;
  const hk = ss((t - k.t4 + .45) / .55);
  slotAt(s, t, B);
  o.q = headQ([vx / vl * (1 - hk) + B[3] * hk, vy / vl * (1 - hk) + B[4] * hk, vz / vl * (1 - hk) + B[5] * hk],
    [-SUNA.x * hk, 1 - hk - SUNA.y * hk, -SUNA.z * hk], 1);
  // Finish fish→bird morph for late leapers
  const ta = s.lv / 1300, tau = t - s.tr - s.dr;
  o.bird = ss((tau - ta * .45) / (ta * .7)); o.swim = .5 * (1 - o.bird);
  // Glide with wings spread for a beat before the ✻ starts growing
  o.flap = (.75 - .32 * hk) * o.bird * (1 - .8 * ss((t - K.VISTA + .1) / .15) * (1 - ss((t - K.FORM0 - .05) / .25)));
  // Once formed, random wingbeats sync into waves rippling outward from the center
  o.ph = 10 * t - 3 * Math.max(0, t - k.t4 + .3) + s.sw * (1 - ss((t - k.t4 - .1) / .9)) - k.u * 9 * ss((t - k.t4 - .1) / .9);
  // Breathing: hold-breath glide between the two waves; each wave forces one big synced downstroke and a slight outward swell
  o.glow = 0;
  if (t > BREATH[0].t0 - .1 && t < BREATH[1].t0 + BREATH[1].d + .1) {
    const e = breathAt(k.u, t, o), w = Math.min(1, e);
    o.flap = o.flap * (1 - .85 * glideK(t)) * (1 - w) + 1.15 * e * o.bird;
    o.ph += (o.bph - o.ph) * w;
    const sw = RS * .045 * e * k.u;
    o.x += B[3] * sw; o.y += B[4] * sw; o.z += B[5] * sw;
    o.glow = e;
  }
  o.sc = 1 + (k.sc - 1) * ss((t - k.t4 + .8) / .9);
  return o;
}

// ———————— GL: half-res volumetric clouds ————————
export function createSky(renderer, U, W, H, DPR) {
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  Object.assign(U, {
    uNoiseRG: { value: makeRGNoise() }, uCloudK: { value: 0 }, uCloudT: { value: 0 }, uAsc: { value: new THREE.Vector2(ASC[0], ASC[1]) }, uIn: { value: 0 },
    uCloud: { value: rt.texture }, uCloudOn: { value: 0 },
    uRush: { value: 0 }, uSunIn: { value: 0 }, uTear: { value: 0 }, uTearE: { value: 0 }, uTearK: { value: 0 },
  });
  const cu = { ...U, uCRes: { value: new THREE.Vector2(1, 1) } };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: cu, vertexShader: FULL_VS, fragmentShader: CLOUD_FS, depthTest: false, depthWrite: false }));
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  let div = 2, last = [W, H, DPR];
  const sky = {
    // Low: a slow device steps the clouds down from half to a third of the screen resolution (they are soft; the cost is per pixel)
    setLow(v) { div = v ? 3 : 2; this.resize(...last); },
    resize(w, h, dpr) {
      last = [w, h, dpr];
      const cw = Math.max(1, Math.round(w * dpr / div)), ch = Math.max(1, Math.round(h * dpr / div));
      rt.setSize(cw, ch); cu.uCRes.value.set(cw, ch);
    },
    warm(camera) { return [() => { renderer.setRenderTarget(rt); return renderer.compile(mesh, camera, scene); }]; },
    // Fade clouds in slowly while the camera tilts up after the birds (full by 12.35 as before, no pop at the sea's end); swap to endless cloud sea inside the cloud
    frame(camera, t) {
      U.uCloudK.value = ss((t - 11.45) / .85);
      U.uCloudT.value = ss((t - K.SW + .06) / .12);
      U.uIn.value = ss((t - K.IN + .1) / .14) * (1 - ss((t - K.OUT + .08) / .14));
      // Climbing at the light: the cloud darkens to violet and the sun swells ahead (12.56–13.0), then the cloud tears open around the sun
      // from 12.93 and the hole sweeps past the edges as the camera bursts through; the cloud top just below grows back 13.09–13.18. All zero from 13.18 (uIn is 0 by then), so later frames are untouched
      // The hole's gold edge is gone by 13.04, before it sweeps off the top of the frame (lit there it flashed the streaks above for one frame)
      const live = t > 12.5 && t < TEAR[2];
      U.uRush.value = live ? ss((t - 12.56) / .16) * (1 - ss((t - 13.02) / .08)) : 0;
      U.uSunIn.value = live ? ss((t - 12.72) / .22) * (1 - ss((t - 12.99) / .09)) : 0;
      U.uTear.value = live && t > TEAR[0] ? .03 + 1.75 * Math.pow(ss((t - TEAR[0]) / (TEAR[1] - TEAR[0])), 1.5) : 0;
      U.uTearK.value = 1 - ss((t - 13.09) / .09);
      U.uTearE.value = live && t > TEAR[0] ? ss((t - TEAR[0]) / .03) * (1 - ss((t - 12.98) / .06)) : 0;
      const on = U.uCloudK.value > 0;
      U.uCloudOn.value = on ? 1 : 0;
      if (on) { renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); }
    },
  };
  sky.resize(W, H, DPR);
  return sky;
}
