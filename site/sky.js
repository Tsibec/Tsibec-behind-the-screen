// Sky: breaching birds lead the camera up into the overhead cloud → emerge above the cloud sea with the low sun ahead → flock arranges into a giant ✻ against the sun
// Like sea, all positions are pure functions of time (t = seconds since first knock)
import * as THREE from 'three';
import { makeRGNoise } from './sea-tex.js';
import { elapsed } from './clock.js';
import { pokes, lander } from './poke.js';
import { rainSheet } from './storm.js';
import { sprites } from './guides.js';
import { FULL_VS } from './sea-glsl.js';
import { CLOUD_FS } from './sky-glsl.js';
import { T as ST, YS, SUNA, HDIR, LAT, at, look, pieceAt, headQ, qSlerp, seaCam } from './sea.js';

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
function gustKey(t,f,r,h,angle,yaw) {
  const p = sp(f,r,h), q = look(p,angle);
  q[0] += LAT[0]*yaw; q[2] += LAT[2]*yaw;
  return [t,p,q,60];
}
export const SKY_KEYS = [
  [12.35, P1, look(P1, .62), 56],
  gustKey(12.59,640,-8,1900,.92,70),
  gustKey(12.66,718,-46,2140,.98,-62),
  [K.IN, P2, look(P2, 1), 60],
  gustKey(12.759,803,-40,2530,.91,72),
  gustKey(12.817,854,-76,2800,.88,-25),
  gustKey(12.91,926,-116,3160,.70,-35),
  gustKey(12.979,962,-88,3450,.61,36),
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
  // The column first recedes into the thinner air before ignition.
  const tipL = Math.pow(k.u, 1.6);
  const climb = ss((t-15.28-.14*tipL)/.91)*(1-ss((t-16.2)/.78));
  sc *= 1.-.27*climb-.07*ss((t-14.2)/.7)*(1-ss((t-15.4)/.5));
  const shear = ss((t-13.66)/.88)*(1-ss((t-16.24)/.56));
  const wake = shear*tipL*ss((Math.sin(2.18*k.ph)+.17)/.96);
  const a = rotAt(t) + spin + k.k * Math.PI / 4 - wake*(.07+.05*Math.cos(t*3.5-k.u*4.+k.k)) - (F ? .3 * F.om * tipL : 0), ca = Math.cos(a), sa = Math.sin(a);
  // Neighbours drift with the same gust but respond at different times.
  // While the sun stands behind it the figure is drawn tight, eight clear arms with sky between them
  const tight = ss((t-14.2)/.7)*(1-ss((t-15.95)/.5));
  const gust = Math.sin(2.2*t + 1.81*k.k - 5.6*k.u);
  const r = k.u * RS * sc * (1.+.19*wake+(.059-.035*tight)*gust+.021*Math.sin(k.ph+1.72*t));
  const w = (k.v * hw(k.u) * (1-.36*tight) + (.045-.03*tight)*gust*k.u + .019*Math.sin(k.ph+1.4*t)*k.u) * RS * sc;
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
// Let the spokes curve through a deep volume. Return to the spark
// positions as the sun rises behind the planet.
function slotAt(s, t, out) {
  const k = s.sk;
  starPt(k,t,CF,E1a,E2a,SUa,1,0,out);
  const dz = (1.-ss((t-15.52)/.87))*(k.dz*1.1+36*Math.sin(9*k.u+1.3*k.k));
  out[0] += SUa[0]*dz; out[1] += SUa[1]*dz; out[2] += SUa[2]*dz;
  return out;
}
// Center and basis axes of the sky ✻ (reused by space.js)
export const STAR = { CF, E1: E1a, E2: E2a, EZ: SUa, RS };

// The three who lead, as they were at the start: red is the shape, green the same shape gone soft, blue the light let through by the eyes. One cell of margin and more on every side
const BOLT = 12.786, V0 = new THREE.Vector3(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3();
function menShadows() {
  const S = 8, w = 18*S, h = 13*S, a = new Float32Array(w*3*h), e = new Float32Array(w*3*h), d = new Uint8Array(w*3*h*4), eyes = [[2,3,10],[3,4,9],[3,4,9]];
  sprites.forEach((rows,i) => rows.forEach((row,r) => [...row].forEach((c,x) => {
    if (c !== '#') return;
    const o = (r === eyes[i][0] || r === eyes[i][0]+1) && (x === eyes[i][1] || x === eyes[i][2]) ? e : a;
    for (let j=0;j<S;j++) for (let k=0;k<S;k++) o[(h-1-((r+2)*S+j))*w*3 + i*w + (x+2)*S+k] = 1;
  })));
  const blur = (src,R) => { let b = src; for (const step of [1,w*3]) { const o = new Float32Array(b.length); for (let i=0;i<b.length;i++) { let v = 0; for (let k=-R;k<=R;k++) v += b[i+k*step]||0; o[i] = v/(2*R+1); } b = o; } return b; };
  const hard = blur(a,2), soft = blur(blur(a,9),9), eye = blur(e,3);
  for (let i=0;i<a.length;i++) { d[i*4] = hard[i]*255; d[i*4+1] = Math.min(1,soft[i]*1.5)*255; d[i*4+2] = eye[i]*255; d[i*4+3] = 255; }
  const t = new THREE.DataTexture(d,w*3,h); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

// ———————— Birds: leapers keep flying; fish left underwater are hidden ————————
// The lead bird peels off the far right of the flock, turns back
// through the rain and catches the updraft just in front of the lens.
function returnRoute(guide) {
  // Stagger the wingmen on either side of the gap left by the leader.
  const trails = [
    [
    [12.623,730,-218,-192], [12.731,687,129,52], [12.803,823,258,159],
    [12.857,431,65,23], [12.892,302,-37,-63],
    [12.925,348,-47,8], [12.97,516,57,138], [13.055,753,151,136],
    ],
    [
      // One wingman drops out of the cloud before the bolt, then
      // banks left into the gap as the other two come through.
      [12.538,994,352,-55], [12.616,631,181,83], [12.68,342,57,31],
      [12.72,208,-7,-36], [12.768,292,-78,-9], [12.804,457,-145,51], [12.851,536,-184,-59],
      [12.9,398,-147,8], [12.949,372,-82,74], [13.015,485,13,136],
      [13.085,706,74,90],
    ],
    [
      [12.724,1270,435,-83], [12.805,904,331,-161], [12.867,539,164,-92],
      [12.918,374,67,-45], [12.958,354,42,18], [13.012,466,118,72],
      [13.087,712,193,21],
    ]
  ];
  return trails[guide-1].map(([t,d,x,y]) => {
    const [p,q] = seaCam(t);
    const f = new THREE.Vector3(...q).sub(new THREE.Vector3(...p)).normalize();
    const r = new THREE.Vector3().crossVectors(f,new THREE.Vector3(0,1,0)).normalize();
    const up = new THREE.Vector3().crossVectors(r,f);
    return [t,new THREE.Vector3(...p).addScaledVector(f,d).addScaledVector(r,x).addScaledVector(up,y).toArray()];
  });
}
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
      s.sk = { k, u: u + (rng() - .5) * d * .86, v: v + (rng() - .5) * .48, dz: (rng() - .5) * 330, ph: rng() * TAU, sc: (1.30 + .35 * Math.sin(s.sw) + .15 * Math.cos(4*s.bs)) * d * RS / (2.4 * s.hl),
        t4: K.FORM0 + ord[k] * .1 + (u - .07) * .55 + .14 * rng() - .04 };
    });
  });
  fl.forEach(s => {
    const k = s.sk;
    pieceAt(s, K.S0, o); P[0] = o.x; P[1] = o.y; P[2] = o.z;
    pieceAt(s, K.S0 - .02, o); V[0] = (P[0] - o.x) / .02; V[1] = (P[1] - o.y) / .02; V[2] = (P[2] - o.z) / .02;
    // Climb inside the cloud just above the camera's ascent column, close enough to read as dark silhouettes in the white
    const t1 = 12.8 + .12 * rng(), w1 = sp(1120 + 563 * rng(), -60 + (rng() - .5) * 935,
      2330 + 1570 * (t1 - K.IN) / (K.OUT - K.IN) + 358 + 377 * rng());
    // Trails share a turning arc on the way out, before fanning into the eight spokes.
    const lane = Math.sin(k.k * Math.PI / 4 + a0 + 1.3 * k.u);
    const t2 = K.OUT - .16 + .14 * rng(), w2 = sp(1260 + 830 * rng(), -80 + 210 * lane + (rng() - .5) * 730, 4020 + 430 * rng() + lane * 80);
    // River: strung out from below the lens toward the sun; birds that land first lead it, near ones sit low and wide in frame
    const q = Math.min(1, Math.max(0, (k.t4 - K.FORM0) / 1.1)), e = .7 - .52 * q + .08 * (rng() - .5), ne = 1 - e, wd = 300 * ne + 60;
    const t3 = K.VISTA - .2 + .2 * rng();
    const bend = 235 * Math.sin(e * 8 - 1.5) + lane * 175;
    const w3 = [QS[0] + (CF[0] - QS[0]) * e + LAT[0] * (bend + (rng() - .5) * 1.65 * wd),
      QS[1] + (CF[1] - QS[1]) * e - 785 * ne ** 1.5 + (rng() - .5) * wd * .72 + 85 * lane,
      QS[2] + (CF[2] - QS[2]) * e + LAT[2] * (bend + (rng() - .5) * 1.65 * wd)];
    slotAt(s, k.t4, sl);
    const s1 = [0, 0, 0, 0, 0, 0], s2 = [0, 0, 0, 0, 0, 0];
    slotAt(s, k.t4 - .01, s1); slotAt(s, k.t4 + .01, s2);
    k.ts = [K.S0, t1, t2, t3, k.t4];
    k.ps = [P.slice(), w1, w2, w3, sl.slice(0, 3)];
    k.ms = [V.slice(), null, null, null, [(s2[0] - s1[0]) / .02, (s2[1] - s1[1]) / .02, (s2[2] - s1[2]) / .02]];
    if (s.guide) {
      const route = returnRoute(s.guide);
      k.ts.splice(1,2,...route.map(a=>a[0]));
      k.ps.splice(1,2,...route.map(a=>a[1]));
      k.ms.splice(1,2,...route.map(()=>null));
    }
    for (let j = 1; j < k.ts.length-1; j++) k.ms[j] = [0, 1, 2].map(c => (k.ps[j + 1][c] - k.ps[j - 1][c]) / (k.ts[j + 1] - k.ts[j - 1]));
    if (s.guide===2) {
      // Store the approach and exit while the route is known. The
      // torso rolls through the arc even when relative velocity stalls.
      k.entry=skyBirdAt(s,12.655,{}).q;
      k.exit=skyBirdAt(s,12.756,{}).q;
    }
  });
}
function pathAt(k, t, out) {
  let i = 0;
  while (i < k.ts.length - 2 && t > k.ts[i + 1]) i++;
  const h = k.ts[i + 1] - k.ts[i], u = Math.min(1, Math.max(0, (t - k.ts[i]) / h)), u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = 3 * u2 - 2 * u3, h11 = u3 - u2;
  const a = k.ps[i], b = k.ps[i + 1], ma = k.ms[i], mb = k.ms[i + 1];
  for (let c = 0; c < 3; c++) out[c] = h00 * a[c] + h10 * h * ma[c] + h01 * b[c] + h11 * h * mb[c];
  return out;
}
const A = [0, 0, 0, 0, 0, 0], B = [0, 0, 0, 0, 0, 0];
function posAt(s, t, out) {
  const k = s.sk;
  if (t >= k.t4) slotAt(s,t,out);
  else pathAt(k,t,out);
  // Let the last ranks ride the wake of an earlier column before
  // joining it. The bend travels along each row rather than rotating
  // the whole pattern. Everyone meets the original ignition path.
  if (t>14.08 && t<16.42) {
    const lag = .5+.5*Math.sin(k.k*2.21+k.ph*.31);
    const rise = ss((t-14.08)/.54)*(1-ss((t-15.41-.38*lag)/.63));
    const pulse = 4.31*(t-14.3)-3.76*k.u+1.79*k.k;
    const weight = rise*k.u*(.52+.48*lag);
    const theta = weight*(.17*Math.sin(pulse)-.10*lag);   // kept small: past a quarter of this turn the arms run into each other and the figure is lost
    const a = rotAt(t)+k.k*Math.PI/4;
    const span = RS*k.u, r=span*(1+weight*(.12*Math.sin(pulse+.96)+.10*(lag-.4)));
    const x = r*Math.cos(a+theta)-span*Math.cos(a);
    const y = r*Math.sin(a+theta)-span*Math.sin(a);
    const z = .53*span*weight*Math.sin(pulse-.72);
    for (let i=0;i<3;i++) out[i]+=E1a[i]*x+E2a[i]*y+SUa[i]*z;
  }
  if (!s.guide && t > 12.38 && t < 13.3) {
    const w = ss((t-12.38)/.3)*(1.-ss((t-12.95)/.35));
    const phase = (elapsed(t)-51)*2.05 - k.u*2.7 + .42*k.ph;
    const side = w*(68*Math.sin(phase)+24*Math.sin(.54*phase+k.ph));
    out[0] += LAT[0]*side; out[2] += LAT[2]*side;
    out[1] += w*(42*Math.cos(phase*.87+k.k)+13*Math.sin(1.75*phase+k.ph));
  }
  return out;
}
// The formed ✻ breathes twice: a wave of hard wingbeats runs out from the heart along all eight spokes (each bird beats once as it's reached,
// its backlit edge flashing gold, the formation swelling a few percent), a held-breath glide, then a second faster, brighter wave that lands on the lift-off.
// Same heart-outward path the sunrise later burns along. All done by 15.8 s
export const BREATH = [{ t0: 14.7, d: .4, a: 1 }, { t0: 15.4, d: .3, a: 1.35 }], BW = .08, GLIDE = [15.12, 15.4];
const wingTime = t => t <= 12.35 ? t-K.S0 : 12.35-K.S0 + elapsed(t)-51;
const wingPhase = (s,t) => 10*K.S0 + s.sw + (10+1.65*Math.cos(s.sk.ph))*wingTime(t)
  - 3*Math.max(0,elapsed(t)-elapsed(s.sk.t4-.3));
// Ease toward the nearest downstroke before the short flash. Keep the same whole-turn offset on both sides.
function breathAt(s, t, o) {
  let e = 0;
  for (const b of BREATH) {
    const centre = b.t0 + b.d * s.sk.u, dt = t - centre;
    if (Math.abs(dt) >= .29) continue;
    const error = Math.PI / 2 - wingPhase(s, centre);
    o.ph += (error - TAU * Math.round(error / TAU)) * ss(1 - Math.abs(dt) / .29) + 10 * dt * ss(1 - Math.abs(dt) / .15);
    if (Math.abs(dt) < BW) e += Math.cos(dt / BW * Math.PI / 2) ** 2 * b.a;
  }
  return e;
}
// Whole-flock level (for the light through the gaps and the sound): on while a wave is travelling
export const breathG = t => BREATH.reduce((v, b) => v + b.a * ss((t - b.t0 + .04) / .08) * (1 - ss((t - b.t0 - b.d) / (b.a > 1 ? .4 : .14))), 0);
const glideK = t => ss((t - GLIDE[0]) / .08) * (1 - ss((t - GLIDE[1] + .04) / .08));
// Single bird state in sky: pos, orientation, wing flap; rolls wings toward camera with head outward on ✻
export function skyBirdAt(s, t, o) {
  const k = s.sk;
  posAt(s, t, A); posAt(s, t + (s.guide ? .004 : .02), B);
  o.x = A[0]; o.y = A[1]; o.z = A[2];
  let vx = B[0] - A[0], vy = B[1] - A[1], vz = B[2] - A[2];
  // The torso carries momentum through the tightest part of the dive.
  // Average its heading over the bank, not just the current wingtips.
  const dive=s.guide===2 ? ss((t-12.6)/.062)*(1-ss((t-12.78)/.068)) : 0;
  if (dive) {
    posAt(s,t-.023,A); posAt(s,t+.027,B);
    vx+=dive*((B[0]-A[0])*.08-vx);
    vy+=dive*((B[1]-A[1])*.08-vy);
    vz+=dive*((B[2]-A[2])*.08-vz);
    posAt(s,t,A);
  }
  const vl=Math.hypot(vx,vy,vz)||1;
  const hk = ss((t - k.t4 + .45) / .55);
  const sweep = ss((t-14.08)/.56)*(1-ss((t-15.74)/.66));
  const wind = Math.sin(2.6 * (K.S0+wingTime(t)) + k.ph - 4 * k.u), lift = ss((t - K.S0) / .36);
  // Lean into the approaching turn. Once in place, each bird trims its heading and roll in the gust.
  const returning = s.guide ? ss((t-12.68)/.08)*(1-ss((t-13.02)/.15)) : 0;
  posAt(s, t + .115-.085*returning, B);
  const ax = B[0] - A[0], az = B[2] - A[2];
  const turn = (vx * az - vz * ax) / (vl * Math.max(1, Math.hypot(ax, az)));
  const glideUp = ss((t-13.13)/.24)*(1-ss((t-13.69)/.49))*(1-hk);
  const bank = .61*returning*Math.sin((t-12.88)*34-(s.guide||1)+1) + .36*glideUp*Math.cos(k.ph+1.3*t)
    + lift*((1-hk)*(.18*wind+.68*Math.tanh(3*turn)) + hk*(.76*wind+.55*Math.sin(3*k.ph+t)));
  slotAt(s, t, B);
  const yaw = .63*Math.sin(k.ph+1.85*t) + .46*Math.cos(2.7*k.ph-t);
  // On leaving the cloud, even the smallest gliders still expose a
  // little of their backs. Birds banking into a spoke pitch separately.
  const pitch = hk*(.43*Math.cos(k.ph+3.1*t)+.25*Math.sin(s.sw+1.37*t));
  const heading=hk*(1-.33*sweep*k.u);
  const dx = pitch*SUNA.x + vx / vl * (1 - heading) + (B[3] + yaw * E1a[0] * B[4]) * heading;
  // As the flock levels out in the cloud, the wings take up
  // a positive angle of attack and the tail drops to brake.
  const flare = ss((t-12.47)/.27)*(1-ss((t-12.94)/.25));
  const dy = pitch*SUNA.y + glideUp*(.39+.19*wind+.09*Math.sin(s.sw)) + vy / vl * (1 - heading) + flare*(.39+.21*wind)*(1-returning) + (B[4] - yaw * (B[3] * E1a[0] + B[5] * E1a[2])) * heading;
  const dz = pitch*SUNA.z + vz / vl * (1 - heading) + (B[5] + yaw * E1a[2] * B[4]) * heading;
  const ux = -SUNA.x * hk - HDIR.x*returning, uy = 1 - hk - SUNA.y * hk, uz = -SUNA.z * hk - HDIR.z*returning;
  o.q = headQ([dx, dy, dz], [ux + bank * (dy * uz - dz * uy), uy + bank * (dz * ux - dx * uz), uz + bank * (dx * uy - dy * ux)], 1);
  if (s.guide===2 && t>12.655 && t<12.756) {
    const u=(t-12.655)/.101;
    const arc=qSlerp(k.entry,k.exit,ss(u));
    o.q=qSlerp(o.q,arc,ss(u/.23)*ss((1-u)/.22));
  }
  // Finish fish→bird morph for late leapers
  const ta = s.lv / 1300, tau = t - s.tr - s.dr;
  o.bird = ss((tau - ta * .45) / (ta * .7)); o.swim = .5 * (1 - o.bird);
  // Glide with wings spread for a beat before the ✻ starts growing
  const glide = t + .13 * Math.sin(k.ph);
  o.flap = (.75 - hk*(.11+.26*Math.sin(k.ph+s.sw))) * o.bird * (1 - .8 * ss((glide - K.VISTA + .1) / .15) * (1 - ss((glide - K.FORM0 - .05) / .25)));
  o.flap *= (1-.46*lift*ss((wind+.1)/1.1))*(1-.49*flare);
  o.flap += returning*(.39+.29*Math.cos(wingTime(t)*2.2+k.ph));
  o.ph = wingPhase(s, t);
  if (dive) {
    o.swim=dive*.63*Math.sin((t-12.665)*27);
    o.flap+=dive*(.22*Math.sin((t-12.659)*42)-.14);
  }
  // Breathing: hold-breath glide between the two waves; each wave forces one big synced downstroke and a slight outward swell
  const pass = s.lead ? 12.896 : s.guide===2 ? 12.94 : 12.962;
  o.glow = returning * (.049+.175*Math.exp(-Math.pow((t-pass)/.042,2)));
  if (s.guide===2) o.glow+=.185*Math.exp(-(((t-12.723)/.055)**2));
  if (t > BREATH[0].t0 - .29 && t < BREATH[1].t0 + BREATH[1].d + .29) {
    const e = breathAt(s, t, o), w = Math.min(1, e);
    o.flap = o.flap * (1 - .85 * glideK(t)) * (1 - w) + 1.15 * e * o.bird;
    const sw = RS * .045 * e * k.u;
    o.x += B[3] * sw; o.y += B[4] * sw; o.z += B[5] * sw;
    o.glow = e;
  }
  o.sc = (1 + (k.sc - 1) * ss((t - k.t4 + .8) / .9))*(1.-.35*ss((t-15.35)/.91)*(1-ss((t-16.47)/.65)));
  o.sc += glideUp*(.055+Math.max(0,24/s.hl-1)*.84);
  return o;
}

// ———————— GL: half-res volumetric clouds ————————
export function createSky(renderer, U, W, H, DPR, world) {
  const land = lander();
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const [stormT, stormC] = [new URL('./storm.webp', import.meta.url).href, new URL('./storm-cover.webp', import.meta.url).href].map(u => new THREE.TextureLoader().load(u)); stormC.format = THREE.RedFormat;
  const ceilT = new THREE.TextureLoader().load(new URL('./ceiling.webp', import.meta.url).href); ceilT.anisotropy = 4;
  for (const x of [stormT, stormC]) { x.generateMipmaps = false; x.minFilter = THREE.LinearFilter; }
  Object.assign(U, {
    uPoke: pokes, uHit: { value: new THREE.Vector4(0, 0, 0, 0) },
    uFlockDepth: { value: new THREE.Vector2(new THREE.Vector3(...CF).dot(SUNA),0) },
    uStorm: { value: new THREE.Vector4(0,0,0,0) }, uBurst: { value: new THREE.Vector2() }, uMenT: { value: menShadows() }, uStormT: { value: stormT }, uCeilT: { value: ceilT }, uStormC: { value: stormC }, uMenB: { value: new THREE.Matrix3() }, uMen: { value: new THREE.Vector4() }, uMenL: { value: new THREE.Vector2() }, uMenP: { value: [0,1,2].map(() => new THREE.Vector2()) }, uRain: { value: 0 }, uAfter: { value: 0 },
    uNoiseRG: { value: makeRGNoise() }, uCloudK: { value: 0 }, uCloudT: { value: 0 }, uAsc: { value: new THREE.Vector2(ASC[0], ASC[1]) }, uIn: { value: 0 },
    uCloud: { value: rt.texture }, uCloudOn: { value: 0 },
    uRush: { value: 0 }, uSunIn: { value: 0 }, uTear: { value: 0 }, uTearE: { value: 0 }, uTearK: { value: 0 },
  });
  const rain = rainSheet(U);
  world.add(rain);
  const cu = { ...U, uCRes: { value: new THREE.Vector2(1, 1) } };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: cu, vertexShader: FULL_VS, fragmentShader: CLOUD_FS, depthTest: false, depthWrite: false }));
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  let div = 2, last = [W, H, DPR];
  const sky = {
    rain,
    // Low: a slow device steps the clouds down from half to a third of the screen resolution (they are soft; the cost is per pixel)
    setLow(v) { rain.geometry.instanceCount = v ? 1800 : 3700; div = v ? 3 : 2; this.resize(...last); },
    resize(w, h, dpr) {
      last = [w, h, dpr];
      const cw = Math.max(1, Math.round(w * dpr / div)), ch = Math.max(1, Math.round(h * dpr / div));
      rt.setSize(cw, ch); cu.uCRes.value.set(cw, ch);
    },
    warm(camera) { return [...[stormT, stormC, ceilT].map(x => () => { if (x.image) renderer.initTexture(x); }), () => { renderer.setRenderTarget(rt); return renderer.compile(mesh, camera, scene); }, () => renderer.compile(rain,camera,world)]; },
    // Fade clouds in slowly while the camera tilts up after the birds (full by 12.35 as before, no pop at the sea's end); swap to endless cloud sea inside the cloud
    frame(camera, t) {
      const time = elapsed(t)-51;
      const wall = ss(time/2.55)*(1-ss((time-6.85)/2.62));
      const mist = ss((time-1.65)/2.68)*(1-ss((time-6.75)/2.41));
      const flash = .32*ss((time-4.96)/.12)*(1-ss((time-5.08)/.24))
        + 1.18*ss((time-5.27)/.12)*(1-ss((time-5.39)/.78));
      U.uFlockDepth.value.y = ss((t-13.98)/.7)*(1-ss((t-15.52)/.74));
      U.uStorm.value.set(time,wall,mist,flash);
      U.uBurst.value.set(time < 10.3 ? ss(time/2.55) : 0, Math.min(1, Math.max(0, (time-7.84)/2.4)));
      // One light opens behind the three, and crawls from left to right while it burns, so their shadows swing through the cloud
      const men = ss((time-5.21)/.06)*(1-ss((time-5.66)/.36));
      U.uMen.value.z = men;
      if (wall > 0 || U.uBurst.value.x > 0) {
        const [p,q] = seaCam(BOLT), f = V0.set(...q).sub(V1.set(...p)).normalize(), right = V1.crossVectors(f,V2.set(0,1,0)).normalize(), up = V2.crossVectors(right,f), tan = Math.tan(camera.fov*Math.PI/360), wide = camera.aspect, tall = wide < 1;
        U.uMenB.value.set(right.x,up.x,f.x, right.y,up.y,f.y, right.z,up.z,f.z);
        if (men > 0) {
        const cell = tan*(tall ? wide*.068 : Math.min(.068,wide*.042)), x = cell*(tall ? 7.4 : 15.5), y = cell*(tall ? 11 : 1.6);
        U.uMen.value.set(cell,cell*(tall ? 17 : 15),men,1.02+.85*ss((time-5.25)/.08)*(1-ss((time-5.36)/.5)));
        U.uMenP.value[0].set(0,tall ? -.35*y : -y); U.uMenP.value[1].set(x,tall ? .75*y : y); U.uMenP.value[2].set(-x,tall ? .62*y : .7*y);
        U.uMenL.value.set(cell*(-6+13*ss((time-5.22)/.62)),cell*(tall ? 3.2 : 1.5));
        }
      }
      U.uAfter.value = ss((time-12.25)/.10)*Math.exp(-Math.max(0,time-12.35)*5.5) + .8*ss((time-12.62)/.08)*Math.exp(-Math.max(0,time-12.70)*3.2)*(1-ss((time-13.2)/.5));
      U.uRain.value = ss((time-1.1)/1.75)*(1-ss((time-7.7)/2.39));
      rain.visible = U.uRain.value>0;
      U.uCloudK.value = ss((t - 11.45) / .85);
      U.uCloudT.value = ss((t - K.SW + .06) / .12);
      U.uIn.value = ss((t - K.IN + .1) / .14) * (1 - ss((t - 12.925) / .1));
      // Climbing at the light: the cloud darkens to violet and the sun swells ahead (12.56–13.0), then the cloud tears open around the sun
      // from 12.93. Let the long interior wisps fade before exposing the low, sunlit deck.
      // The hole's gold edge is gone by 13.04, before it sweeps off the top of the frame (lit there it flashed the streaks above for one frame)
      const live = t > 12.5 && t < TEAR[2];
      U.uRush.value = live ? ss((t - 12.56) / .16) * (1 - ss((t - 12.955) / .08)) : 0;
      U.uSunIn.value = live ? ss((t - 12.72) / .22) * (1 - ss((t - 12.95) / .11)) : 0;
      U.uTear.value = live && t > TEAR[0] ? .03 + 1.75 * Math.pow(ss((t - TEAR[0]) / (TEAR[1] - TEAR[0])), 1.5) : 0;
      U.uTearK.value = 1 - ss((t - 13.09) / .09);
      U.uTearE.value = live && t > TEAR[0] ? ss((t - TEAR[0]) / .03) * (1 - ss((t - 12.98) / .06)) : 0;
      const on = U.uCloudK.value > 0;
      // The youngest knock that landed on the open cloud sea: carried along the line of sight to the tops
      if (U.uCloudT.value < 1) U.uHit.value.z = 0; else land(camera, YS + 3650, 16000, U.uHit.value);
      U.uCloudOn.value = on ? 1 : 0;
      if (on) { renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); }
    },
  };
  sky.resize(W, H, DPR);
  return sky;
}
