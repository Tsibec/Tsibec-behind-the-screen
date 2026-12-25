// Sea: dive through the breach → shards sink through god rays → morph into glass fish and school → spiral up and breach the surface, leaping into birds flying toward the sunrise ✻
// All positions are pure functions of time (t = seconds since first knock, simT = bullet time clock), so freeze-frame and seeking need no per-frame integration
import { elapsed, storyAt } from './clock.js';
import { createCable } from './cable.js';
import { plankton } from './plankton.js';
import * as THREE from 'three';
import { makeWindTex } from './sea-wind.js';
import { makeSeaTex, makeFloorTex, FLOOR_D } from './sea-tex.js';
import { createSpray, createBeads } from './spray.js';
import { createWake, createScales } from './wake.js';
import { lander } from './poke.js';
import { SEA_BG_FS, SHAFT_FS, FULL_VS, BUBBLE_VS, BUBBLE_FS, SNOW_VS, SNOW_FS, FOAM_VS, FOAM_FS, CROWN_VS, CROWN_FS } from './sea-glsl.js';

export const YS = 1100;   // Sea surface height (screen center is 1100 units underwater)
export const T = { BURST: .4, DIVE: 1.8, SPLASH: 2.4, HANG0: 4.3, HANG1: 4.6, FISH0: 4.6, FISH1: 5.4, DART: 5.4, ORB: 5, RISE: 7.6, LEAD: 9.8, BREACH: 10, SLOW0: 10.14, SLOW1: 10.4, SNAP: 10.48, FLY: 11.2, END: 11.9 };
// Breach slow-motion: fish, spray and the water's own clock (fish time) slow to 7% from 10.14 to 10.4 while the lead fish spreads its fins into wings,
// then snap back running ~1.9× and catch up exactly by 11.15, so nothing before 10.02 or after 11.15 moves differently
const WS = [[10.02, 10.14, 1, .07], [10.14, 10.4, .07, .07], [10.4, 10.48, .07, 1.893], [10.48, 11.15, 1.893, 1]];
export const fishW = t => {
  if (t <= WS[0][0] || t >= WS[3][1]) return t;
  let w = WS[0][0];
  for (const [a, b, p, q] of WS) {
    const D = b - a, x = Math.min(1, (t - a) / D);
    w += D * (p * x + (q - p) * (x * x * x - x * x * x * x / 2));
    if (t <= b) break;
  }
  return w;
};
// Hang: the sinking shards slow to a near stop (4.3–4.6) and hover while they turn into fish. Warped clock for their sinking
const HANG_R = .12;
export const hangT = t => {
  if (t <= T.HANG0) return t;
  const d = T.HANG1 - T.HANG0, x = Math.min(1, (t - T.HANG0) / d);
  return T.HANG0 + d * (x - (1 - HANG_R) * (x * x * x - x * x * x * x / 2)) + HANG_R * Math.max(0, t - T.HANG1);
};
// Bullet time: slows to 3.5% after shatter, snaps back to full speed on the dive
export const slowmo = t => (t < .5 ? 1 : t < .78 ? 1 - .84 * ss((t - .5) / .28) : t < T.DIVE ? .16 - .125 * ss((t - .78) / .5) : .035 + .965 * ss((t - T.DIVE) / .45));
const ss = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const c01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const eio = k => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const TAU = Math.PI * 2;

// Sun: 12° elevation in air (near sunrise), slightly left of center; underwater direction refracted with IOR 1.333
export const SUNA = new THREE.Vector3(-.17, Math.sin(12 * Math.PI / 180), -.963).normalize();
export const SUNW = (() => { const h = Math.hypot(SUNA.x, SUNA.z), k = h / 1.333 / h; return new THREE.Vector3(SUNA.x * k, Math.sqrt(1 - (h / 1.333) ** 2), SUNA.z * k); })();
export const HDIR = new THREE.Vector3(SUNA.x, 0, SUNA.z).normalize(), LAT = [-HDIR.z, 0, HDIR.x];
export const CB = [0, -950, -1700];                       // School center
// Split-surface camera anchor: school faces the sun, camera sits 950 units in front at eye level
export const at = (dx, dy, dz) => [CB[0] - HDIR.x * 950 + LAT[0] * dx + HDIR.x * dz, YS + dy, CB[2] - HDIR.z * 950 + LAT[2] * dx + HDIR.z * dz];
export const look = (p, el) => [p[0] + HDIR.x * 1000, p[1] + Math.tan(el) * 1000, p[2] + HDIR.z * 1000];

// Fish/bird silhouettes: 12 CCW points starting at bottom-left (lower tail tip) to match shard vertices 1-to-1
export const FISH = [[-1, -.34], [-.66, -.12], [-.3, -.24], [.18, -.27], [.62, -.17], [1, 0], [.62, .21], [.18, .33], [-.3, .25], [-.66, .12], [-1, .34], [-.86, 0]];
export const FISH_CX = -.55;   // Fish fan center (at the peduncle, visible to the entire silhouette)
// After entering water, herd shards into a slowly sinking cluster ahead of the camera so they stay in frame
export const cloudAt = t => { const u = hangT(t) - 3.3; return [0, -430 - 240 * u, -1080 - 155 * u]; };

// ———————— Helpers ————————
const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function qBasis(X, Y, Z) {
  const tr = X[0] + Y[1] + Z[2];
  if (tr > 0) { const s = .5 / Math.sqrt(tr + 1); return [(Y[2] - Z[1]) * s, (Z[0] - X[2]) * s, (X[1] - Y[0]) * s, .25 / s]; }
  if (X[0] > Y[1] && X[0] > Z[2]) { const s = 2 * Math.sqrt(1 + X[0] - Y[1] - Z[2]); return [.25 * s, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s]; }
  if (Y[1] > Z[2]) { const s = 2 * Math.sqrt(1 + Y[1] - X[0] - Z[2]); return [(Y[0] + X[1]) / s, .25 * s, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s]; }
  const s = 2 * Math.sqrt(1 + Z[2] - X[0] - Y[1]); return [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, .25 * s, (X[1] - Y[0]) / s];
}
export function qSlerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1;
  if (d < 0) { d = -d; s = -1; }
  if (d > .9995) { const r = a.map((v, i) => v + (s * b[i] - v) * t), l = Math.hypot(...r); return r.map(v => v / l); }
  const th = Math.acos(d), k = 1 / Math.sin(th), sa = Math.sin((1 - t) * th) * k, sb = s * Math.sin(t * th) * k;
  return [a[0] * sa + b[0] * sb, a[1] * sa + b[1] * sb, a[2] * sa + b[2] * sb, a[3] * sa + b[3] * sb];
}
// Orientation for a fish swimming along v (dorsal toward up), or a bird along the same heading (rolled flat, wings horizontal)
export function headQ(v, up, bird) {
  const X = nrm(v);
  let Y = [up[0] - X[0] * dot(X, up), up[1] - X[1] * dot(X, up), up[2] - X[2] * dot(X, up)];
  Y = Math.hypot(...Y) < 1e-4 ? [0, 1, 0] : nrm(Y);
  const qf = qBasis(X, Y, cross(X, Y));
  return bird > 0 ? qSlerp(qf, qBasis(X, cross(Y, X), Y), bird) : qf;
}

// ———————— Camera ————————
// [time, pos, lookAt, fov, stop]; stop = zero vertical velocity at this keyframe (cresting the surface)
let camKeys = [], tail = [];
// Later segments (sky, space) append camera keyframes after sea so the full path uses one cubic spline
export const setCamTail = k => { tail = k; };
const KEYS = [
  [T.SPLASH, null, null, 46],
  [3.3, [10, -110, -260], [0, -420, -1100], 48],
  // Chase the sinking shards down and close in until the cluster fills the frame, hold still while they hover and turn into fish,
  // then the new fish burst out past the lens and the camera swings round to the school arriving from the dark
  [4.0, [28, -593, -558], [0, -800, -1190], 48],
  [4.3, [30, -669, -636], [0, -830, -1210], 48],
  [4.6, [28, -696, -690], [0, -845, -1220], 48],
  [5.2, [24, -730, -767], [0, -860, -1230], 49],
  [5.5, [22, -741, -810], [0, -862, -1232], 50],
  // Vortex: drop under the school and look up at the bright surface, hold in the middle of the ring while it closes round the lens,
  // then rise up the eye of the funnel. The 6.0 key keeps the old heading out of 5.5 (same tangent), so nothing before 5.5 moves
  [6.0, [212.8, -786, -937.4], [0, -924, -1606], 51],
  // Skim the lower edge of the school, then climb into its opening.
  [6.22, [126,-958,-1120], [-120,-793,-1780], 58],
  [6.45, [-123,-1102,-1260], [-135,-722,-1740], 63],
  [6.68, [-221,-1246,-1410], [-12,-647,-1765], 68],
  [6.99, [-30,-1340,-1570], [40,-519,-1840], 74],
  [7.4, [30, -1330, -1640], [-80, -560, -1900], 76],
  [8.2, [10, -1000, -1700], [-110, -150, -1980], 78],
  [8.9, [220, -520, -1420], [-30, 800, -1720], 84],
  // Ride up right behind the lead fish, looking up past it at the surface; level off with it as the lens breaks through (split-surface shot)
  [9.5, at(-70, -640, 170), at(-110, 40, 460), 74],
  [T.BREACH, at(0, 0, 0), look(at(0, 0, 0), .1), 54, 1],
  // Creep in on the lead fish while time hangs, then rise out of the water behind the flock and tilt up after it
  [T.SLOW1, at(8, 0, 60), look(at(8, 0, 60), .12), 54, 1],
  [10.9, at(28, 57, 170), look(at(28, 57, 170), .18), 54, 1],
  [11.14, at(32, 16, 214), look(at(32, 16, 214), .14), 57],
  [11.28, at(38, .4, 251), look(at(38, .4, 251), .05), 57, 1],
  [11.51, at(51, -1, 324), look(at(51, -1, 324), .04), 57, 1],
  [11.68, at(62, 2, 358), look(at(62, 2, 358), .08), 57, 1],
  [11.78, at(69, 70, 354), look(at(69, 70, 354), .15), 56],
  [T.END, at(70, 380, 260), look(at(70, 380, 260), .2), 52],
];
// Dive trajectory passes through the screen at the knock point
export function planCam(P) {
  camKeys = KEYS.concat(tail).map(k => k.slice());
  camKeys[0][1] = [P[0] * .35, P[1] * .35 - 20, 0];
  camKeys[0][2] = [P[0] * .14, P[1] * .14 - 140, -1000];
}
// Keyframe tangents: chord / dt (halved at endpoints); keyframes flagged stop have zero vertical velocity
function tanAt(j, c) {
  const K = camKeys, n = K.length, p = K[Math.max(0, j - 1)], q = K[Math.min(n - 1, j + 1)], e = j === 0 || j === n - 1 ? .5 : 1;
  const m = q[c].map((v, k) => (v - p[c][k]) / (q[0] - p[0]) * e);
  if (K[j][4]) m[1] = 0;
  return m;
}
// Out of the split shot the lens leaves the water with the last leapers and becomes one of the flock: low and fast, leaning right, then left,
// wings going by on both sides, before it climbs after them. Birds plan their lanes against the path without this run (ref), so it really passes through them
const RUN = [11.497, 11.575, 11.735, 11.90, 12.35];
function run(t, eye, target) {
  if (t <= RUN[0] || t >= RUN[4]) return [0, 0];
  const k = c01((t - RUN[0]) / (RUN[3] - RUN[0])), back = 1 - ss((t - RUN[3]) / (RUN[4] - RUN[3])), go = 660 * k * k * (3 - 2 * k) * back;
  const w = ss((t - RUN[0]) / (RUN[1] - RUN[0])) * (1 - ss((t - RUN[2]) / (RUN[3] - RUN[2])));
  // One long S: lean in, swing across, lean the other way
  const s = Math.sin((t - 11.515) / .30 * Math.PI * 2) * w, turn = Math.cos((t - 11.515) / .30 * Math.PI * 2) * w;
  const side = -95 * turn, up = 132 * w + 26 * w * Math.sin((t - RUN[0]) * 27);
  for (const p of [eye, target]) { p[0] += HDIR.x * go + LAT[0] * side; p[1] += up; p[2] += HDIR.z * go + LAT[2] * side; }
  const yaw = .27 * s, dx = target[0] - eye[0], dz = target[2] - eye[2], c = Math.cos(yaw), n = Math.sin(yaw);
  target[0] = eye[0] + dx * c + LAT[0] * n * 1000; target[2] = eye[2] + dz * c + LAT[2] * n * 1000; target[1] -= 85 * w;
  return [w, -.42 * s];
}
// Returns [pos, lookAt, fov, roll]; from = side-orbit pose at end of bullet time, blended into the dive
export function seaCam(t, from, ref) {
  const K = camKeys, n = K.length;
  if (t < T.SPLASH) {
    const u = eio(c01((t - T.DIVE) / (T.SPLASH - T.DIVE)));
    const a = K[0], p = from[0].map((v, i) => v + (a[1][i] - v) * u), q = from[1].map((v, i) => v + (a[2][i] - v) * u);
    return [p, q, 40 + (a[3] - 40) * u];
  }
  let i = 0;
  while (i < n - 2 && t > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], h = b[0] - a[0], u = c01((t - a[0]) / h), u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = 3 * u2 - 2 * u3, h11 = u3 - u2;
  const herm = c => { const ma = tanAt(i, c), mb = tanAt(i + 1, c); return a[c].map((v, k) => h00 * v + h10 * h * ma[k] + h01 * b[c][k] + h11 * h * mb[k]); };
  const eye = herm(1), target = herm(2);
  if (t > 9.5 && t < T.BREACH) {
    // Ease the housing up to the surface before the snout reaches it.
    const lift = .68*(YS-eye[1])*ss((t-9.67)/.33);
    eye[1] += lift; target[1] += lift;
  }
  const [w, roll] = ref ? [0, 0] : run(t, eye, target);
  return [eye, target, a[3] + (b[3] - a[3]) * ss(u) + 13 * w, roll];
}

// ———————— Sinking shards, fish morph, schooling, breach, bird morph ————————
// Per-shard water drag, sink speed, flutter amplitude, fish morph time, and school slot
export function planSea(shards, rng, P, W, H, nSchool) {
  planCam(P);
  const mk = (s, school) => {
    const r = .23 + .25 * Math.pow(rng(), .7) + (school ? 0 : .06);   // School shell radius (×1000)
    const ph = Math.asin(rng() * 2 - 1) * .92;
    Object.assign(s, {
      kd: 2.2 + rng(), vt: 60 + 70 * rng(), fa: 18 + 30 * rng(), fw: 2.2 + 1.6 * rng(), fp: rng() * TAU,
      br: r * 1000, bph: ph, bth: rng() * TAU, bw: (1.05 + .3 * rng()) * Math.sqrt(.38 / r), bs: rng() * TAU,
      tr: T.RISE + .7 * (1 - (ph + .75) / 1.5) + .3 * rng(), dr: 1.8 + .6 * rng(), lv: 820 + 330 * rng(), sw: rng() * TAU,
    });
  };
  const sx = 240 * W / H + 70;
  // Portrait screens get a taller cluster so it fills the frame when the camera closes in
  const sy = 250 * Math.max(1, .75 * H / W);
  shards.forEach((s, i) => {
    mk(s, false);
    s.ox = s.cx / (W / 2) * sx * .85 + (rng() - .5) * 60; s.oy = s.cy / (H / 2) * sy + (rng() - .5) * 80; s.oz = (rng() - .5) * 400;
    s.hl = Math.max(14, Math.min(58, Math.sqrt(s.area) * .62));
    s.fj = rng();   // Same draw order as before, so the school and the breach stay as they were
  });
  for (const s of shards) if (s.guide) {
    s.ox = [0,-104,117][s.guide-1]; s.oy = [0,67,-60][s.guide-1];
    s.oz = 86 + 12*s.guide; s.hl = s.guide===1?46:36;
  }
  // Start with the orange guide; the two companions follow the same fold.
  const o0 = shards.find(s=>s.guide===1);
  const wd = shards.map(s => Math.hypot(s.ox - o0.ox, s.oy - o0.oy, (s.oz - o0.oz) * .6)), wm = Math.max(...wd, 1);
  shards.forEach((s, i) => {
    const w = Math.pow(wd[i] / wm, .8);
    s.fo = .7 * w + .04 * s.fj; s.first = s === o0;
    s.ft = s.guide ? [4.3,4.43,4.57][s.guide-1] : T.FISH0 + .2 + .5 * w + .04 * s.fj;
  });
  const school = [];
  for (let k = 0; k < nSchool; k++) {
    const s = { school: true, hl: 13 + 12 * rng() * rng(), ft: T.DART - .1 + .4 * rng(), tile: -1, stay: rng() < .7 };
    mk(s, true);
    const a = rng() * TAU, e = (rng() - .5) * .9, R = 850 + 500 * rng();   // Out in the dark, just beyond sight, so they emerge as the camera turns
    s.far = [CB[0] + Math.cos(a) * Math.cos(e) * R, CB[1] + Math.sin(e) * R * .6, CB[2] + Math.sin(a) * Math.cos(e) * R];
    // Preserve the seeded sequence for the school and subsequent breach planning.
    s.cx = (rng() - .5) * W * .8; s.cy = H * (.06 + .36 * rng());
    school.push(s);
  }
  // Neighbours break through in small groups. Leave space between the
  // first flank and the late arrivals below the surface.
  [...shards, ...school].forEach(s => {
    if (s.stay) return;
    const L = Math.min(11, Math.max(9.4, s.tr + s.dr));
    const pulse = .5 + .5*Math.sin(2*s.bth+s.bph);
    s.dr = 10.14 + .51*(L-9.4)/1.6 + .13*pulse + .105*Math.cos(s.bs) - s.tr;
  });
  // Lead fish: the first face rises just ahead of the lens, breaches first and turns into a bird in close-up
  const lead = o0;
  if (lead) {
    lead.lead = true; lead.hl = Math.min(lead.hl, 46); lead.dr = LEAD_T - lead.tr; lead.lv = LEAD_V[1];
    lead.turn = planTurn(lead);
  }
  return school;
}

// Shard phase (offset from crack origin): linear flight in bullet time, then slowed by water drag, sinking at terminal velocity and fluttering like falling leaves
// out = [dx, dy, dz, spinAngle, flutterTilt]
export function sinkAt(s, simT, simDive, out) {
  const tb = Math.max(0, simT - s.bs), td = Math.max(0, simDive - s.bs), tl = Math.min(tb, td), tau = tb - tl;
  const fz = (1 - Math.exp(-1.1 * tau)) / 1.1, fx = (1 - Math.exp(-s.kd * tau)) / s.kd, fy = (1 - Math.exp(-2 * tau)) / 2, sw = ss(tau / .9);
  out[0] = s.vx * (tl + fx);
  out[5] = tau; out[6] = Math.sin(s.fw * tau + s.fp) * s.fa * sw;
  out[1] = s.vy * (tl + fy) - s.vt * Math.max(0, tau - fy);
  out[2] = s.vz * (tl + fz);
  out[3] = s.w * (tl + (1 - Math.exp(-1.6 * tau)) / 1.6);
  out[4] = .55 * Math.cos(s.fw * tau + s.fp) * sw;
  return out;
}

// ———— Vortex (6.0–9.3) ————
// The school closes into a ring of glass fish round the lens (seen from below against the bright surface), the whole ring turns
// head-up at once and flashes (7.02), then lifts into a funnel narrowing toward the sun with the camera rising in its eye.
// Blended over the old orbit and gone by 9.3, so everything from 9.5 on is as before
const VX = { IN: 5.7, TURN: 7.02, FUN: 7.38, OUT: 8.75, GONE: 9.3 };
const TILT = [SUNW.x / SUNW.y * .35, SUNW.z / SUNW.y * .35];
const vxW = t => ss((t - VX.IN) / .9) * (1 - ss((t - VX.OUT) / (VX.GONE - VX.OUT)));
const vxBase = t => -900 + 450 * ss((t - VX.FUN) / 1.5);
const bmp = (t, a, b, c, d) => ss((t - a) / (b - a)) * (1 - ss((t - c) / (d - c)));
function vortex(s, t, out) {
  const w = vxW(t);
  if (w <= 0) return;
  const k = ss((t - VX.FUN) / .95), y0 = vxBase(t), q = (s.sw * 2.3) % 1, hf = .5 + s.bph / (Math.PI * .92);
  const a = Math.atan2(out[2] - CB[2], out[0] - CB[0]) + .55 * Math.max(0, t - VX.FUN) ** 2;
  // A cross-current folds the column. Passages through the centre
  // open and close as the inner shoals cut across the rising stream.
  const stream = .5+.5*Math.sin(s.bth*3+s.bph*2+.47*t);
  const drift = .21*Math.sin(2*a+.47*t)+.107*Math.sin(5*a-s.bph);
  const cut = stream**4 * (.39+.29*Math.cos(s.bs))*(1-ss((t-7.55)/.6));
  // Break the circular rim into crossing ribbons as the wake decays.
  const eddy=ss((t-7.32)/.65)*(1-ss((t-8.57)/.61));
  const braid=.31*Math.sin(2*a+5*hf-t)+.24*Math.sin(3*a-7*hf+1.6*t);
  // The inner stream doubles back through the outer current.
  const lag=.17*hf+.06*q;
  const crossFlow = bmp(t-lag,7.16,7.68,8.31,8.97);
  const inside = ss((stream-.36)/.49);
  const rr = (195+248*q)*(1-.62*k*hf)*(1+drift-cut)*(1+eddy*braid)
    *(1-crossFlow*inside*(.63+.33*Math.cos(2*a+hf)));
  let dy = k * (hf * 900 - 100) + (1 - k) * (hf - .5) * 287 + 41 * Math.sin(2.1 * t + s.bs) + 83*Math.sin(2*a-s.bth*.5);
  let X = CB[0] + rr * Math.cos(a), Z = CB[2] + rr * Math.sin(a);
  X+=eddy*(105*Math.sin(4*hf+t)+43*Math.sin(4*a-2*t));
  const sweep=crossFlow*(.33+.67*inside);
  X+=sweep*(238*Math.sin(3.9*hf-2.27*t)+84*Math.cos(2*a+1.1*t));
  Z+=sweep*(181*Math.cos(2.48*t-5.2*hf)+106*Math.sin(a+.63*t));
  dy+=sweep*(172*Math.sin(5*hf-2*t)+68*Math.sin(s.bth+1.8*t));
  Z+=eddy*89*Math.sin(3*hf-1.25*t);
  dy+=eddy*107*Math.cos(2*a+hf*3);
  // A fold travels through the school. Compress neighbours along
  // the current, keeping a ragged leading edge and a thin trailing fan.
  const tide=bmp(t,5.76,6.36,7.12,7.68);
  if (tide>0) {
    const wave=a-3.82*(t-6.21)+.29*hf;
    const theta=a-.79*Math.sin(wave)+.09*Math.cos(2*wave+hf);
    const curl=theta+1.24*(t-6.58);
    const radius=182+229*q+87*Math.cos(2*curl+hf)+61*Math.sin(theta*3-t);
    X+=tide*(CB[0]+radius*Math.cos(theta)+67*Math.sin(curl)-X);
    Z+=tide*(CB[2]+radius*Math.sin(theta)-Z);
    const height=88+184*Math.sin(curl)+98*Math.cos(curl*2.0+hf)
      + (hf-.5)*(122+103*q)+33*Math.sin(s.bs+t*4);
    dy+=tide*(height-dy);
  }
  // A school passes over the camera in a breaking wave. The rear
  // ranks fork behind the guides, leaving two trails at different depths.
  if (!s.guide && s.sw > 1.98 && t > 6.53 && t < 7.57) {
    const row = (s.sw - 1.98) / (TAU - 1.98);
    const front = s.bth / TAU - .5;
    const reach = bmp(t - .07 * row,6.53,6.91,7.21,7.5);
    const phase = t - 7.04 + .62 * front;
    const lateral = 1070 * phase + 66 * Math.cos(7 * row + 3 * phase);
    const opening = ss((t - 6.99 - .19 * front) / .33);
    const fork = Math.tanh(9 * (row - .53 + .12 * Math.sin(7 * front)));
    const depth = 168 * row + 52 * Math.sin(phase * 8 + row * 4) + 32 * Math.cos(s.bs);
    const ridge = .39 * lateral + 101 * Math.sin(phase * 6 - row * 3)
      + (hf - .5) * 156 + 151 * fork * opening;
    X += reach * (lateral - X);
    Z += reach * (-1680 + ridge - Z);
    dy += reach * (-1075 + depth + 136 * opening * row - y0 - dy);
  }
  // Three groups peel away at different depths. The first returns
  // through the clear water ahead of the lens, the next climbs out.
  if (t>6.41 && t<7.95 && (s.guide || (s.school && s.sw<.37))) {
    const pilot=!!s.guide;
    const group=pilot ? s.guide-1 : Math.floor(s.bs*3/TAU);
    const offset=pilot ? 0 : .028+.093*q;
    const tick=t-(6.83+.216*group+offset);
    const cross=bmp(tick,-.36,-.14,.14,.45);
    if (cross>0) {
      const [eye,aim]=seaCam(t), f=nrm(aim.map((v,i)=>v-eye[i]));
      const r=nrm([-f[2],0,f[0]]), up=[-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]];
      const dir=group===1 ? -1 : 1;
      // Orange and green pass at the same moment going opposite ways: green keeps a body's depth behind
      const d=(pilot ? [195,276,237][group] : 258+216*hf)+986*tick*tick;
      const span=dir*d*(tick*2.66+(pilot?0:.11*Math.cos(s.bs)));
      const lift=d*(.23*Math.sin(7.8*tick+group*2)-.084+(pilot?0:.34*(q-.5)));
      X+=cross*(eye[0]+d*f[0]+r[0]*span+up[0]*lift-X);
      dy+=cross*(eye[1]+d*f[1]+up[1]*lift-y0-dy);
      Z+=cross*(eye[2]+d*f[2]+r[2]*span+up[2]*lift-Z);
    }
  }
  const tl = k * Math.max(0, dy);
  X += TILT[0] * tl; Z += TILT[1] * tl;
  // Dip below the axis before pulling up, carrying a little momentum past it.
  if (s.lead && t > 7.5) {
    const l = ss((t - 7.55) / .72), [cp, cl] = seaCam(t);
    const f = nrm(cl.map((v,i) => v-cp[i])), u = cross(nrm(cross(f,[0,1,0])), f);
    const lift = -32*bmp(t,7.73,8.07,8.07,8.36) + 27*bmp(t,8.19,8.43,8.43,8.75);
    const right=cross(f,u);
    const drift=46*bmp(t,7.72,8.13,8.13,8.59)-28*bmp(t,8.29,8.55,8.55,8.86);
    X += (cp[0] + f[0]*260 + u[0]*lift+right[0]*drift - X)*l;
    dy += (cp[1] + f[1]*260 + u[1]*lift - y0 - dy)*l;
    Z += (cp[2] + f[2]*260 + u[2]*lift+right[2]*drift - Z)*l;
  }
  out[0] += (X - out[0]) * w; out[1] += (y0 + dy - out[1]) * w; out[2] += (Z - out[2]) * w;
}
const schoolV = (s, t, out) => { const x = schoolAt(s, t, out); vortex(s, t, out); return x; };
// The ring's flash: as it turns head-up, a silver wave runs both ways round it from the sun side
const AS = Math.atan2(HDIR.z, HDIR.x);
// Angle round the ring from the sun side (0…π), and the moment the turn reaches that spot
const ringD = p => { const d = Math.atan2(p[2] - CB[2], p[0] - CB[0]) - AS; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); };
const ringLag = d => .28 * d / Math.PI;
export function ringFlash(p, t) {
  if (t < 6.95 || t > 7.85) return 0;
  const d = ringD(p), dl = ringLag(d);
  const sw = Math.PI * ss((t - VX.TURN) / .3);
  return 2 * Math.exp(-Math.pow((d - sw) / .55, 2)) * bmp(t, VX.TURN - .04, VX.TURN + .02, 7.32, 7.5) + .6 * bmp(t, VX.TURN + dl, VX.TURN + .06 + dl, 7.2 + dl, 7.5 + dl);
}

// School: spherical shell orbiting the vertical axis → stretched into a rising vortex → breaches the surface with momentum (cubic Hermite matching exit velocity)
function schoolAt(s, t, out) {
  const x = c01((t - s.tr) / s.dr), xe = x * x * (3 - 2 * x);
  const th = s.bth + s.bw * (t - T.ORB) + 1.4 * s.bw * s.dr * (x * x * x - x * x * x * x / 2);
  const fan = .43+.15*Math.sin(s.bs+2*s.bth);
  const r = s.br * Math.cos(s.bph) * (1 - (s.stay ? .1 : fan) * xe);
  const yb = CB[1] + s.br * Math.sin(s.bph) * (1 - xe) + 26 * Math.sin(1.3 * t + s.bs);
  // The lower shoal follows the swell and turns back down in the wake.
  const depth = s.stay ? 307+344*((s.sw*4.3)%1)+78*Math.sin(th*1.8+2.7*t+s.bs) : 25;
  const hd = YS-depth-yb, m = s.stay ? 0 : Math.min(2.5, s.lv * s.dr / Math.max(hd, 1));
  // Cross the crest at different angles. Keep the near-facing side
  // of the school out of the wake of the lead fish.
  const current = xe*xe;
  const surge = (s.stay ? 175+103*Math.sin(s.bth) : 142)*current;
  const flow = th+current*.29*Math.sin(s.sw+4.3*t);
  out[0] = CB[0]+r*Math.cos(flow)+HDIR.x*surge;
  out[2] = CB[2]+r*Math.sin(flow)+HDIR.z*surge;
  out[1] = yb + hd * ((3 - 2 * x) * x * x + m * (x - 1) * x * x);
  return x;
}

const P0 = [0, 0, 0], P1 = [0, 0, 0];
// Breach horizontal velocity: keeps a bit of swirl while fanning out toward the sun (away from camera). P0 holds the exit point
function leapV(s, leapT) {
  schoolAt(s, leapT, P0); schoolAt(s, leapT - .02, P1);
  // Pull in toward the line to the sun instead of fanning out left and right, so the flock rises as one column in the middle of the frame
  const lo = (P0[0] - CB[0]) * LAT[0] + (P0[2] - CB[2]) * LAT[2];
  const fw = 255 + 515 * ((s.sw * 3.1) % 1);
  let sd = .47 * lo + 1090 * (((s.sw * 7.3) % 1) - .5);
  // ...except the first ones out (the first fifth or so, by fish time ~10.3), right after the new bird: they rose straight up under it as one heap.
  // They fan out to both sides of it instead (the lead hangs 60 left of the sun line), so the bird holds the middle of the frame alone
  // and the flock opens around it; the rest still close into the column
  const e = 1 - ss((leapT - 10.16) / .25), off = lo + 60;
  if (e > 0) sd += ((Math.abs(off) > 30 ? Math.sign(off) : ((s.sw * 5.3) % 1 < .5 ? -1 : 1)) * (520 + 420 * ((s.sw * 7.3) % 1)) - sd) * e;
  return [(P0[0] - P1[0]) * 2 + HDIR.x * fw + LAT[0] * sd, (P0[2] - P1[2]) * 2 + HDIR.z * fw + LAT[2] * sd];
}
// ———— Lead fish ————
// Swims up out of the vortex to just ahead of the lens (8.6–9.5), breaches nearly vertically at 9.8 a little left of the sun line,
// hangs at the top of its leap in front of the sun while time slows, its fins opening into wings (story time 10.04–10.40),
// then flies off toward the sun ahead of the flock on the first wingbeat
const LEAD_T = 9.8, LEAD_A = 8.6, LEAD_B = 9.5, LEAD_F = fishW(T.SLOW1);
const LEAD_P = at(-60, -430, 330), LEAD_V = [60, 360, 40];   // velocity at breach: lateral, up, forward
const LEAD_Q = at(-30, 0, 330);
const lv3 = (l, u, f) => [LAT[0] * l + HDIR.x * f, u, LAT[2] * l + HDIR.z * f];
const herm3 = (a, ma, b, mb, h, u, out) => {
  const u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = 3 * u2 - 2 * u3, h11 = u3 - u2;
  for (let c = 0; c < 3; c++) out[c] = h00 * a[c] + h10 * h * ma[c] + h01 * b[c] + h11 * h * mb[c];
  return out;
};
const LA = [0, 0, 0], LB = [0, 0, 0];
// The approach can come from either side of the spiral. Pick the side once:
// projecting velocity anew as the camera catches up would flip the heading.
function planTurn(s) {
  schoolV(s,7.55,LA); schoolV(s,7.57,LB);
  const entry = headQ(LB.map((v,i) => v-LA[i]),[0,1,0],0);
  const [eye,aim] = seaCam(7.95), f = nrm(aim.map((v,i) => v-eye[i]));
  const right = nrm(cross(f,[0,1,0])), up = cross(right,f);
  schoolV(s,7.95,LA);
  const toAxis = eye.map((v,i) => v-LA[i]), x = dot(toAxis,right);
  const side = x < 0 ? -1 : 1;
  const pitch = Math.atan2(dot(toAxis,up),Math.max(48,Math.abs(x)));
  return { entry, side, pitch: Math.max(-.8,Math.min(.83,pitch)) };
}
function turnPose(s,t,q) {
  const { entry, side, pitch } = s.turn;
  const [eye,aim] = seaCam(Math.max(7.91,t)), f = nrm(aim.map((v,i) => v-eye[i]));
  const right = nrm(cross(f,[0,1,0])), up = cross(right,f);
  const a = pitch + (Math.PI/2-pitch)*ss((t-7.91)/.46)+side*.32*bmp(t,8.02,8.29,8.29,8.51);
  const x = side*Math.cos(a), y = Math.sin(a);
  const bank = .38*bmp(t,7.91,8.12,8.12,8.4);
  const nose = right.map((r,i) => x*r+y*up[i]+.34*f[i]);
  const back = right.map((r,i) => y*r-x*up[i]+bank*f[i]);
  const arc = headQ(nose,back,0);
  if (t < 7.91) return qSlerp(entry,arc,ss((t-7.55)/.36));
  return qSlerp(arc,q,ss((t-8.52)/.47));
}
function leadPos(s, tf, out) {
  const vb = lv3(...LEAD_V);
  if (tf < LEAD_A) return schoolV(s, tf, out), out;
  if (tf < LEAD_B) {
    schoolV(s, LEAD_A, LA); schoolV(s, LEAD_A - .02, LB);
    const ma = [0, 1, 2].map(c => (LA[c] - LB[c]) / .02);
    return herm3(LA, ma, LEAD_P, [0, 1150, 0], LEAD_B - LEAD_A, (tf - LEAD_A) / (LEAD_B - LEAD_A), out);
  }
  if (tf < LEAD_T) return herm3(LEAD_P, [0, 1150, 0], LEAD_Q, [vb[0], 900, vb[2]], LEAD_T - LEAD_B, (tf - LEAD_B) / (LEAD_T - LEAD_B), out);
  // Leap: the water drag falls away, so it decelerates from 900 to 470 in the first 0.05 s, then a ballistic arc
  const u = Math.min(tf, LEAD_F) - LEAD_T, kick = 430 * .05 * (1 - Math.exp(-u / .05));
  out[0] = LEAD_Q[0] + vb[0] * u; out[2] = LEAD_Q[2] + vb[2] * u;
  out[1] = LEAD_Q[1] + vb[1] * u + kick - 650 * u * u;
  if (tf > LEAD_F) {
    // Flight: first wingbeat lifts it, then it accelerates up and away toward the sun
    const w = tf - LEAD_F, uf = LEAD_F - LEAD_T, vy = Math.max(0, vb[1] - 1300 * uf), sp = 330 * w + 700 * w * w;
    out[0] += vb[0] * w * .3 + SUNA.x * sp; out[2] += vb[2] * w * .3 + SUNA.z * sp;
    out[1] += vy * w + SUNA.y * sp + 90 * w + 40 * w * w;
  }
  return out;
}
// The lead fish's own clock: it lingers rising into the light under the surface, then punches through just as the lens
// reaches the waterline (head out around 9.94, tail clear around 10.0) instead of leaving the water unseen at 9.8.
// Same clock from 10.08 (fish time) on, so the hang, the wings and the flight are untouched
export const LEAD_TV = 9.95;
const LT = [[LEAD_B, LEAD_B, 1], [LEAD_TV, LEAD_T, .64], [10.08, 10.08, 1]];
function leadTau(tf) {
  if (tf <= LT[0][0] || tf >= LT[2][0]) return tf;
  const [a, b] = tf < LT[1][0] ? [LT[0], LT[1]] : [LT[1], LT[2]], h = b[0] - a[0], u = (tf - a[0]) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a[1] + (u3 - 2 * u2 + u) * h * a[2] + (3 * u2 - 2 * u3) * b[1] + (u3 - u2) * h * b[2];
}
function leadAt(s, t, o) {
  const tf = leadTau(fishW(t));
  leadPos(s, tf, P0); leadPos(s, tf + .02, P1);
  o.x = P0[0]; o.y = P0[1]; o.z = P0[2];
  let dir = [P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]];
  // The breast pitches forward at the apex, drops below its ballistic
  // line, then rises as the first downstroke takes up the load.
  const load = bmp(t,10.045,10.269,10.284,10.54);
  const pitch = bmp(t,10.06,10.35,10.39,10.64);
  const bank = bmp(t,9.96,10.24,10.24,10.53);
  o.y -= 29*load;
  o.x += 25*bank*LAT[0]+24*pitch*HDIR.x;
  o.z += 25*bank*LAT[2]+24*pitch*HDIR.z;
  const up = ss((tf - LEAD_T + .15) / .1) * (1 - ss((tf - LEAD_F - .05) / .3));
  dir = [dir[0] + (7*up+9*pitch)*HDIR.x+6*bank*LAT[0], dir[1] + 14*up-6*load, dir[2] + (7*up+9*pitch)*HDIR.z+6*bank*LAT[2]];
  // Climbing straight up away from the lens it would be seen end-on, a shapeless lump; it leans across the frame
  // for that stretch so its profile shows, straightening before the breach
  const dl = Math.hypot(...dir) * -.6 * ss((tf - 8.8) / .15) * (1 - ss((tf - 9.28) / .2));
  dir = [dir[0] + LAT[0] * dl, dir[1], dir[2] + LAT[2] * dl];
  // Fins open into wings on real time, while the world around it hangs; body plane keeps facing the lens through the change
  // The mesh already eases each span independently. Start opening as
  // soon as the tail clears the spray, with no second pause at the apex.
  const spread = c01((t-10.04)/(T.SLOW1-10.04));
  const bird = .65*spread+.35*ss(spread);
  // Fish: back turns from up to sideways as it turns to climb (done before the climb steepens, or the roll is undefined
  // with heading and up both vertical and the body tumbles), so its flank faces the lens. Bird: same plane (wings along the side axis),
  // tipping flat only once it flies off. Both bases match at the morph, so the shape changes without the body turning
  const k = ss((tf - 8.5) / .4), fl = ss((tf - LEAD_F) / .4);
  let qf = headQ(dir, [LAT[0] * k, 1 - k, LAT[2] * k], 0);
  o.bow = 0;
  if (tf>6.34 && tf<7.29) {
    const pass=guidePass(s,tf,qf,t=>{ leadPos(s,t,LA); leadPos(s,t+.02,LB); return headQ(LB.map((v,i)=>v-LA[i]),[0,1,0],0); });
    qf=pass.q; o.bow=pass.bow;
  }
  if (tf > 7.55 && tf < 8.99) qf = turnPose(s,tf,qf);
  const qb = headQ(dir, [HDIR.x * (1 - fl), fl, HDIR.z * (1 - fl)], 1);
  o.q = qSlerp(qf, qb, bird);
  // Lean into the first turn while the tips finish opening.
  const lean = (.098*bird-.193*bank)*(1-fl);
  const [x,y,z,w] = o.q, c = Math.cos(lean), h = Math.sin(lean);
  o.q = [x*c+w*h, y*c+z*h, z*c-y*h, w*c-x*h];
  o.bird = bird;
  const kick=bmp(t,9.72,9.91,9.94,10.16);
  const sec = elapsed(t), climb = ss((sec-30.3)/.9)*(1-ss((sec-32.7)/.6));
  o.swim = .5 * (1 - ss((tf - LEAD_T + .1) / .15))+.92*kick+.55*climb;
  // The wrist is already on its upstroke when the tips separate.
  o.flap = bird * (.48 + .45 * ss((t-10.21)/.15));
  // Before the wings open, the flap channel carries signed tail deflection.
  if (tf > 7.91 && tf < 8.53) {
    const stroke = bmp(tf,7.91,8.18,8.18,8.45);
    o.swim += .66*stroke;
    o.flap = s.turn.side * (.12*bmp(tf,8.27,8.4,8.4,8.53)-.38*stroke);
  }
  o.ph = t < 10.04 ? 13*tf+5*TAU*ss((sec-30.2)/3.1)+s.sw+kick*4.1*(t-9.72) : Math.PI/2 - .82*(1-bird) + 3.54*ss((t-10.196)/.232)
    + 11*Math.max(0,t-T.SLOW1-.02)*ss((t-T.SLOW1)/.06);
  return o;
}
// ———— Each guide's pass across the lens ————
// The pass is choreographed relative to the moving housing, so the nose follows the path the viewer sees, not the sum of that path
// and the housing's own speed. Those two headings can point opposite ways: blending the quaternions once swapped the shorter arc between two
// frames and the fish flipped over. Here yaw, pitch and roll are blended as angles, unwound from fixed instants, and the path's heading is
// averaged over fixed neighbouring instants. A reversal becomes a turn the fish has time to make, whatever the seed
const passMid = g => 6.83+.216*(g-1);
const PASS = [-.48,-.4,.32,.45], PASS_D = .01, PASS_H = .042;
const near = (x,ref) => x-TAU*Math.round((x-ref)/TAU);
const lens = t => { const [eye,aim]=seaCam(t), f=nrm(aim.map((v,i)=>v-eye[i])), r=nrm([-f[2],0,f[0]]); return [eye,f,r,cross(r,f)]; };
// Where the hand of fish stands: square to the lens at 7.95, a thousand units off, the sun burning through its palm
const HM = new THREE.Matrix4(); let hmA = 0;
export function handFrame(asp) {
  if (hmA === asp) return HM;
  hmA = asp; const [E, f, r, u] = lens(7.95), S = asp < 1 ? 1000 : 1180, side = asp < 1 ? .10 : 0, D = 1000, w = [SUNW.x, SUNW.y, SUNW.z], k = D / (w[0] * f[0] + w[1] * f[1] + w[2] * f[2]);
  const o = E.map((e, i) => e + w[i] * k - u[i] * .30 * S - r[i] * side * S);
  // The eye's line through the palm, carried on to the surface
  const c = o.map((e, i) => e + u[i] * .3 * S - E[i]), m = (YS - E[1]) / c[1]; HM.touch = [E[0] + c[0] * m, E[2] + c[2] * m];
  HM.mid = o.map((e, i) => e + u[i] * .42 * S); HM.axis = f.map(v => -v); HM.R = .58 * S; HM.D = D;
  return HM.set(-r[0] * S, u[0] * S, -f[0] * S, o[0], -r[1] * S, u[1] * S, -f[1] * S, o[1], -r[2] * S, u[2] * S, -f[2] * S, o[2], 0, 0, 0, 1);
}
const GP = [0,0,0];
const seen = (s,t,out) => {
  if (s.lead) leadPos(s,t,GP); else schoolV(s,t,GP);
  const [eye,f,r,u]=lens(t), d=[GP[0]-eye[0],GP[1]-eye[1],GP[2]-eye[2]];
  out[0]=dot(d,r); out[1]=dot(d,u); out[2]=dot(d,f); return out;
};
// yaw 0 = nose to the lens, positive to the right of the picture
const aimOf = v => [Math.atan2(v[0],-v[2]), Math.asin(Math.max(-1,Math.min(1,v[1]/(Math.hypot(v[0],v[1],v[2])||1))))];
const course = (s,t) => { const a=seen(s,t+.008,[0,0,0]), b=seen(s,t-.008,[0,0,0]); return aimOf([a[0]-b[0],a[1]-b[1],a[2]-b[2]]); };
// Yaw, pitch and roll of a pose, in the lens's own axes
function poseAngles(q,t) {
  const [,f,r,u]=lens(t), [x,y,z,w]=q;
  const X=[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)], Y=[2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)];
  const [yaw,pitch]=aimOf([dot(X,r),dot(X,u),dot(X,f)]);
  const Y0=nrm(u.map((v,i)=>v-X[i]*dot(X,u))), Z0=cross(X,Y0);
  return [yaw,pitch,Math.atan2(dot(Y,Z0),dot(Y,Y0))];
}
function guidePass(s,t,pose,base) {
  const mid=passMid(s.guide), tick=t-mid;
  if (tick<=PASS[0] || tick>=PASS[3]) return { q:pose, bow:0 };
  const w=ss((tick-PASS[0])/(PASS[1]-PASS[0]))*(1-ss((tick-PASS[2])/(PASS[3]-PASS[2])));
  let k0=Math.ceil((t-PASS_H)/PASS_D)-1, sum=0, yaw=0, pitch=0, rate=0, last=null;
  const run=[];
  for (let k=k0; (k-1)*PASS_D < t+PASS_H; k++) {
    const a=course(s,k*PASS_D); if (last!==null) a[0]=near(a[0],last); last=a[0]; run.push(a);
  }
  for (let j=1; j<run.length-1; j++) {
    const x=((k0+j)*PASS_D-t)/PASS_H; if (Math.abs(x)>=1) continue;
    const c=(1-x*x)**2; sum+=c; yaw+=c*run[j][0]; pitch+=c*run[j][1]; rate+=c*(run[j+1][0]-run[j-1][0])/(2*PASS_D);
  }
  yaw/=sum; pitch/=sum; rate/=sum;
  // Lean into the turn, and rock a little on the way through so the flank catches the skylight
  let roll=-.62*Math.tanh(rate/26)+.2*Math.sin(29*tick+.46*s.guide);
  if (w<1) {
    // Ease from and to the free-swimming pose. Its angles are unwound from the middle of the ease, so the way round never changes
    const tr=mid+(tick<0 ? (PASS[0]+PASS[1])/2 : (PASS[2]+PASS[3])/2);
    const ref=poseAngles(base(tr),tr), own=course(s,tr), yr=near(ref[0],own[0]);
    const now=poseAngles(pose,t);
    yaw=near(yaw,own[0]); const y1=near(now[0],yr), r1=near(now[2],ref[2]);
    yaw=y1+(yaw-y1)*w; pitch=now[1]+(pitch-now[1])*w; roll=r1+(roll-r1)*w;
  }
  const [,f,r,u]=lens(t), cp=Math.cos(pitch), sp=Math.sin(pitch), sy=Math.sin(yaw), cy=Math.cos(yaw);
  const X=r.map((v,i)=>cp*(sy*v-cy*f[i])+sp*u[i]);
  const Y0=nrm(u.map((v,i)=>v-X[i]*dot(X,u))), Z0=cross(X,Y0), cr=Math.cos(roll), sr=Math.sin(roll);
  return { q:headQ(X,Y0.map((v,i)=>v*cr+Z0[i]*sr),0), bow:-w*.52*Math.tanh(rate/22) };
}

// The free-swimming pose alone, as pieceAt builds it for a fish well inside the school
function poolPose(s,t) {
  schoolV(s,t,LA); schoolV(s,t+.02,LB);
  const dir=[LB[0]-LA[0],LB[1]-LA[1],LB[2]-LA[2]];
  const dl = t > 6.9 && t < 7.95 ? ringLag(ringD(LA)) + .04 * ((s.sw * 3.7) % 1) : 0;
  const hu = bmp(t, VX.TURN - .04 + dl, VX.TURN + .1 + dl, 7.28 + dl, 7.55 + dl);
  if (hu > 0) dir[1] += Math.hypot(dir[0], dir[1], dir[2]) * 2.4 * hu;
  const ax = nrm([CB[0] - LA[0], 0, CB[2] - LA[2]]), u0 = [ax[0] * .5, 1, ax[2] * .5];
  const lat = nrm(cross(nrm(dir), u0)), rl = .5 * Math.sin(2.3 * t + s.sw * 3);
  return headQ(dir, u0.map((v,i) => v + lat[i] * rl), 0);
}

// Single fish state at time t: position, orientation, fish→bird morph, wag/flap. Distant school fish swim in from the dark first
export function pieceAt(s, tr, o) {
  if (s.lead) return leadAt(s, tr, o);
  const t = fishW(tr);
  const leapT = s.stay ? 1e9 : s.tr + s.dr;
  let dir, bird = 0, swim = .45;
  o.bow = 0;
  if (t < leapT) {
    schoolV(s, t, P0); schoolV(s, t + .02, P1);
    dir = [P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]];
    // The ring turns head-up as the wave reaches each fish, from the sun side round both ways (a touch of its own timing too)
    const dl = t > 6.9 && t < 7.95 ? ringLag(ringD(P0)) + .04 * ((s.sw * 3.7) % 1) : 0;
    const hu = bmp(t, VX.TURN - .04 + dl, VX.TURN + .1 + dl, 7.28 + dl, 7.55 + dl);
    if (hu > 0) dir[1] += Math.hypot(dir[0], dir[1], dir[2]) * 2.4 * hu;
    if (s.school && t < s.ft + 1.5) {
      const j = ss((t - s.ft) / 1.5), k = eio(j), a = s.far;
      for (let i = 0; i < 3; i++) { dir[i] = (P0[i] - a[i]) * (1 - k) + dir[i] * 50 * k; P0[i] = a[i] + (P0[i] - a[i]) * k; }
      swim = .8 - .35 * j;
    }
    o.x = P0[0]; o.y = P0[1]; o.z = P0[2];
    // Bank inward with individual roll oscillation so fins periodically tilt skyward and flash
    const ax = nrm([CB[0] - P0[0], 0, CB[2] - P0[2]]), u0 = [ax[0] * .5, 1, ax[2] * .5];
    const lat = nrm(cross(nrm(dir), u0)), rl = .5 * Math.sin(2.3 * t + s.sw * 3);
    let up = [u0[0] + lat[0] * rl, u0[1] + lat[1] * rl, u0[2] + lat[2] * rl];
    // Rising to breach the fish point nearly straight up, where banking gives no roll, and the column below the
    // surface read as a stack of glass blades seen edge-on; roll the steep ones to show their flank to the lens, as the leapers do
    // (eased in over 9.3–9.6)
    if (tr > 9.3) {
      const X = nrm(dir), vk = ss((Math.abs(X[1]) - .6) / .35) * ss((tr - 9.3) / .3) * (.61+.29*Math.sin(s.bs));
      if (vk > 0) {
        const cp = seaCam(tr)[0], V = nrm([cp[0] - o.x, cp[1] - o.y, cp[2] - o.z]);
        let Y = cross(V, X);
        if (Math.hypot(...Y) > .05) {
          Y = nrm(Y); if (Y[1] < 0) Y = [-Y[0], -Y[1], -Y[2]];
          const U = nrm(up); up = [U[0] + (Y[0] - U[0]) * vk, U[1] + (Y[1] - U[1]) * vk, U[2] + (Y[2] - U[2]) * vk];
        }
      }
    }
    o.q = headQ(dir, up, 0);
    if (s.guide && t>6.55 && t<7.72) {
      const pass=guidePass(s,t,o.q,t=>poolPose(s,t)); o.q=pass.q; o.bow=pass.bow;
    }
  } else {
    // Breach arc: parabolic leap, morphing into a bird near the apex, then accelerating toward ✻
    const tau = t - leapT, ta = s.lv / 1300, [hx, hz] = leapV(s, leapT);
    if (tau < ta) {
      o.x = P0[0] + hx * tau; o.y = P0[1] + s.lv * tau - 650 * tau * tau; o.z = P0[2] + hz * tau;
      dir = [hx, s.lv - 1300 * tau, hz];
    } else {
      // Birds: climb toward the sun at varied speeds, stretching into a long stream
      const u = tau - ta, k = .6 + .8 * ((s.sw * 5.7) % 1), sp = k * (300 * u + 380 * u * u), v = k * (300 + 760 * u);
      o.x = P0[0] + hx * (ta + u * .6) + SUNA.x * sp;
      // Climb rate varies on its own, so the flock stretches into a tall column rising toward the cloud base
      const kc = .45 + 1.1 * ((s.sw * 8.9) % 1);
      o.y = P0[1] + s.lv * ta - 650 * ta * ta + SUNA.y * sp + kc * (320 * u + 220 * u * u);
      o.z = P0[2] + hz * (ta + u * .6) + SUNA.z * sp;
      dir = [hx * .6 + SUNA.x * v, SUNA.y * v + kc * (320 + 440 * u), hz * .6 + SUNA.z * v];
    }
    // Fins open into wings on the way up, done just before the apex (over .7 of the climb they hung as half-formed chips for most of a second)
    // Unfurl on the launch, catching air immediately. The front
    // ranks brake first while the slower fish are still rising.
    bird = ss((tau - ta*(.04+.04*Math.cos(s.sw))) / (ta*(.39+.16*Math.sin(s.bs))));
    // The column climbs toward the sun, straight away from the lens, so level wings were seen edge-on and the column read as a heap
    // of pale sticks; the birds flare nose-up as they climb, which turns the spread wings toward the lens. Gone by 11.75, before the
    // sky path takes over at 11.9
    const fp = .45 * bird * (1 - ss((tr - 11.5) / .25));
    if (fp > 0) {
      const X = nrm(dir), xu = X[1], Y = nrm([-X[0] * xu, 1 - X[1] * xu, -X[2] * xu]), c = Math.cos(fp), sn = Math.sin(fp);
      dir = [X[0] * c + Y[0] * sn, X[1] * c + Y[1] * sn, X[2] * c + Y[2] * sn];
    }
    // A fish leaping straight up has no "up" to roll by, so it was often seen edge-on as a thin sliver; until the wings open,
    // roll each one to turn its flank to the lens
    let up = [0, 1, 0];
    if (bird < 1) {
      const cp = seaCam(tr)[0], X = nrm(dir), V = nrm([cp[0] - o.x, cp[1] - o.y, cp[2] - o.z]);
      let Y = cross(V, X);
      if (Math.hypot(...Y) > .05) {
        Y = nrm(Y); if (Y[1] < 0) Y = [-Y[0], -Y[1], -Y[2]];
        const k = (1 - bird)*(.61+.29*Math.sin(s.bs)); up = nrm([Y[0] * k, 1 - k + Y[1] * k, Y[2] * k]);
      }
    }
    o.q = headQ(dir, up, bird);
    swim = (1 - bird)*(.89+.38*Math.cos(s.sw+9*tau));
  }
  o.bird = bird; o.swim = swim; o.flap = .75 * bird;
  // Match the nearest wing cycle. A direct 13t to 10t switch
  // otherwise snaps both the fins and the tail during the leap.
  o.ph = 10*t+s.sw + (1-bird)*(3*t-5*TAU);
  return o;
}

// ———————— Bubbles ————————
// A burst at the impact, trails behind each shard, and a plume as the camera dives in
export function buildBubbles(shards, P, simAt, rng, fish, trail = []) {
  const B = [];
  const add = (x, y, z, t0, vx, vy, vz, sz, life, k, kind = 0) => B.push([x, y, z, t0, vx, vy, vz, sz, life, rng(), kind, k]);
  const tb0 = T.BURST;
  for (let i = 0; i < 260; i++) {
    const a = rng() * TAU, r = rng() * 70, sp = 100 + 500 * rng();
    add(P[0] + Math.cos(a) * r, P[1] + Math.sin(a) * r, -2 - 8 * rng(), tb0 + .02 * rng(), Math.cos(a) * sp, Math.sin(a) * sp, -120 - 380 * rng(), 2 + 9 * rng() * rng(), 1.6 + rng(), 3);
  }
  shards.forEach(s => {
    [.03, .08, .15, .26, .4].forEach(tb => {
      const rr = Math.sqrt(s.area) * .35;
      add(s.cx + s.jx + s.vx * tb + (rng() - .5) * rr, s.cy + s.jy + s.vy * tb + (rng() - .5) * rr, s.jz + s.vz * tb, s.bs + tb,
        s.vx * .12, s.vy * .12, s.vz * .12, 1.5 + 5 * rng(), 1.6 + 1.4 * rng(), 4);
    });
  });
  // Bubble trails shed by shards knocked into the water
  const sd = simAt(T.DIVE), sk = [0, 0, 0, 0, 0, 0, 0];
  shards.forEach(s => {
    const td = Math.max(0, sd - s.bs), rr = Math.sqrt(s.area) * .3;
    [.04, .1, .18, .3, .45, .65].forEach(tau => {
      sinkAt(s, s.bs + td + tau, sd, sk);
      add(s.cx + s.jx + sk[0] + (rng() - .5) * rr, s.cy + s.jy + sk[1] + (rng() - .5) * rr, s.jz + sk[2], s.bs + td + tau, 0, 0, 0, 1.5 + 6 * rng() * rng(), 1.4 + 1.2 * rng(), 4);
    });
  });
  // Camera dive: a tunnel of bubbles along the entry path
  const st = simAt(T.SPLASH - .2), X = [P[0] * .35, P[1] * .35 - 20];
  let ti = 0;
  for (let i = 0; i < 1600; i++) {
    const a = rng() * TAU, r = 25 + 620 * Math.pow(rng(), 1.5), sp = 60 + 260 * rng(), big = rng() < .04, u = rng();
    const x = X[0] * (1 - u) + Math.cos(a) * r, y = (X[1] * (1 - u) - 150 * u) + Math.sin(a) * r * .8, z = -480 * u + 20 * rng(), t0 = st + .2 * rng();
    const vx = Math.cos(a) * sp, vy = Math.sin(a) * sp * .7 + 60 * rng(), vz = -60 - 240 * rng(), sz = big ? 14 + 12 * rng() : 1.5 + 9 * Math.pow(rng(), 2.4), lf = .7 + 1.1 * rng();
    // Part of the tunnel's budget goes to trails streaming off the panes that fall in with the lens (same rng draws either way)
    // Only tunnel bubbles that are gone by the cut are swapped, and the trails are gone by then too, so later frames are untouched
    const tr = t0 + lf < trail.cut ? trail[ti] : null;
    if (tr) { ti++; add(tr[0], tr[1], tr[2], tr[3], Math.cos(a) * 25, 20 + 30 * u, Math.sin(a) * 25, 1.5 + 4.5 * Math.pow(u, 2), Math.min(.8 + .6 * u, trail.cut - tr[3]), 3); }
    else add(x, y, z, t0, vx, vy, vz, sz, lf, 2.5);
  }
  // Breaching fish: kick up backlit spray droplets (simT differs from real time by a constant after the dive)
  // Each breach throws a crown (a ring of droplets flung outward and up) plus a column dragged up behind the tail,
  // and leaves a foam ring spreading on the surface
  const t2 = T.DIVE + .5, s2 = simAt(t2), F = [], exits = [];
  fish.forEach(s => {
    if (s.stay) return;
    const lt = s.tr + s.dr, st = s2 + (s.lead ? LEAD_TV : s.ltv ?? lt) - t2;
    if (s.lead) {
      // Kind 2 gives the lead drops the same clock as the first sheet (negative radius).
      const vb = lv3(...LEAD_V);
      for (let k = 0; k < 90; k++) {
        const a = (k + rng() * .7) / 90 * TAU, sp = 60 + 200 * rng(), up = 250 + 380 * rng();
        add(LEAD_Q[0] + Math.cos(a) * s.hl * .4, YS + 2, LEAD_Q[2] + Math.sin(a) * s.hl * .4, st - .02 + .05 * rng(),
          vb[0] * .3 + Math.cos(a) * sp, up, vb[2] * .3 + Math.sin(a) * sp, 1.2 + 3.4 * rng() * rng(), .9 + .5 * rng(), 1.3, 2);
      }
      for (let k = 0; k < 40; k++) {
        const a = rng() * TAU, sp = 10 + 40 * rng(), up = 380 + 300 * rng();
        add(LEAD_Q[0] + Math.cos(a) * s.hl * .15, YS + 2, LEAD_Q[2] + Math.sin(a) * s.hl * .15, st + .02 + .14 * rng(),
          vb[0] * .7 + Math.cos(a) * sp, up, vb[2] * .7 + Math.sin(a) * sp, 1.5 + 3 * rng(), .9 + .5 * rng(), 1.3, 2);
      }
      // Water peeling off the body as it pulls clear: a curtain of drops shed from the waterline over the whole exit, rising a little
      // slower than the fish so they trail under it like a torn sheet (own random stream, so every other draw keeps its number)
      let sd = 0x9e3779b9;
      const r2 = () => ((sd = Math.imul(sd ^ (sd >>> 15), 0x2c1b3c6d) >>> 0) / 4294967296);
      for (let k = 0; k < 220; k++) {
        const a = r2() * TAU, rr = s.hl * (.08 + .3 * Math.sqrt(r2())), sp = 15 + 55 * r2(), u = r2();
        add(LEAD_Q[0] + Math.cos(a) * rr, YS + 2, LEAD_Q[2] + Math.sin(a) * rr, st - .02 + .16 * u,
          vb[0] * (.6 + .3 * r2()) + Math.cos(a) * sp, LEAD_V[1] * (.25 + .8 * r2()) * (1 - .4 * u), vb[2] * (.6 + .3 * r2()) + Math.sin(a) * sp,
          2 + 4.5 * r2() * r2(), .7 + .5 * r2(), 1.3, 2);
      }
      F.push(LEAD_Q[0], LEAD_Q[2], st, s.hl * .9);
      exits.push(LEAD_Q[0], LEAD_Q[2], st-.053, -46);
      return;
    }
    if (s.passage) {
      const {impact:[x,,z],when}=s.passage, lift=when;
      exits.push(x,z,lift-.057,100+Math.min(43,s.hl*1.32));
      for (let k=0;k<(s.guide?82:19);k++) {
        const a=TAU*rng(), r=160*rng();
        const peel=s.guide && k%3!==0;
        const delay=(peel ? .6 : .065)*rng();
        const coat=peel ? Math.min(1,delay*2.5) : 0;
        const back=peel ? Math.max(0,1.-delay*2.9) : 0;
        add(x+(6+9*coat)*Math.sin(a)+delay*45,YS+2+delay*211-18*back,z+6*Math.cos(a)-delay*47,lift+delay,
          43+r*.7*Math.sin(a),132+229*rng()-coat*196,r*.43*Math.cos(a)-48,1.4+(s.guide?4.1:1.9)*rng(),.71,.91,3);
      }
      if (s.guide) {
        // Air peels off the moving tail under the surface. A second
        // pocket entrained in the collapsing trough rises behind it.
        for(let k=0;k<144;k++) {
          const a=k*2.39996, u=(k%24)/23, back=k>91;
          const reach=(back?42:14)*Math.sqrt(u);
          const start=back ? .16+.13*u : -.37+.44*u;
          const height=back ? 32+12*Math.cos(a) : 116-73*u;
          B.push([x+reach*Math.sin(a)+start*33,YS-height,z+reach*Math.cos(a)-start*46,lift+start,
            63*Math.sin(a),back ? -62*u : 53*u,52*Math.cos(a),1.4+3.7*(.5+.5*Math.cos(a*13.)),
            .45+.42*u,(k*.637)%1,4,3.1]);
        }
      }
      F.push(x,z,lift,s.hl);
      return;
    }
    const [hx, hz] = leapV(s, lt), big = s.hl > 28, nc = big ? 22 : 12, nk = big ? 10 : 5;
    for (let k = 0; k < nc; k++) {
      const a = (k + rng() * .6) / nc * TAU, sp = 90 + 170 * rng(), up = s.lv * (.22 + .3 * rng());
      add(P0[0] + Math.cos(a) * s.hl * .5, YS + 3, P0[2] + Math.sin(a) * s.hl * .5, st + .04 * rng(),
        hx * .3 + Math.cos(a) * sp, up, hz * .3 + Math.sin(a) * sp, 1.6 + 3 * rng(), .5 + .45 * rng(), 1.3, 1);
    }
    for (let k = 0; k < nk; k++) {
      const a = rng() * TAU, sp = 20 + 60 * rng(), up = s.lv * (.45 + .4 * rng());
      add(P0[0] + Math.cos(a) * s.hl * .2, YS + 3, P0[2] + Math.sin(a) * s.hl * .2, st + .03 + .1 * rng(),
        hx * .5 + Math.cos(a) * sp, up, hz * .5 + Math.sin(a) * sp, 2.5 + 3.5 * rng(), .6 + .5 * rng(), 1.3, 1);
    }
    F.push(P0[0], P0[2], st, s.hl * (.8 + .4 * rng()));
    if (big && F.length%12===0) exits.push(P0[0], P0[2], st, Math.min(40,s.hl));
  });
  // The lead fish climbs hard for the light: every stroke of its tail tears a sleeve of air loose (wake.js)
  const lead = fish.find(s => s.lead), W = [], SC = [];
  if (lead) {
    let sd = 7129; const r2 = () => (sd = sd * 16807 % 2147483647) / 2147483647, p = [0, 0, 0], p1 = [0, 0, 0];
    for (let k = 0; k < 5200; k++) {
      const u = (k + r2()) / 5200, sec = 30.6 + 2.85 * u, tf = leadTau(fishW(storyAt(sec))), ta = leadTau(fishW(storyAt(sec - .03)));
      leadPos(lead, tf, p); leadPos(lead, ta, p1);
      const v = [0, 1, 2].map(c => (p[c] - p1[c]) / .03), d = nrm(v), a = sec * 8.5 + (k % 2) * Math.PI + (r2() + r2() - 1) * .8, c = Math.cos(a), e = Math.sin(a);
      const w = lead.hl * (.05 + .17 * r2()), back = lead.hl * (.25 + .6 * r2()), out = 34 + 26 * r2(), keep = .55 + .3 * r2();
      W.push(p[0] - d[0] * back + (LAT[0] * c + HDIR.x * e) * w, p[1] - d[1] * back, p[2] - d[2] * back + (LAT[2] * c + HDIR.z * e) * w, sec,
        (LAT[0] * c + HDIR.x * e) * out + v[0] * keep, v[1] * keep, (LAT[2] * c + HDIR.z * e) * out + v[2] * keep, .32 + .5 * r2() + 1.7 * r2() ** 14, r2(), r2());
    }
  }
  // ...and once in the air it sheds its scales for feathers, the front of the body first
  if (lead) {
    let sd = 4177; const r2 = () => (sd = sd * 16807 % 2147483647) / 2147483647, o = {}, o1 = {};
    for (let k = 0; k < 580; k++) {
      const u = (k + r2()) / 580, sec = 33.72 + 1.15 * u ** .8; leadAt(lead, storyAt(sec), o); const at = [o.x, o.y, o.z], [qx, qy, qz, qw] = o.q; leadAt(lead, storyAt(sec - .03), o1);
      const turn = v => { const c = [qy * v[2] - qz * v[1], qz * v[0] - qx * v[2], qx * v[1] - qy * v[0]].map(x => x * 2); return [v[0] + qw * c[0] + qy * c[2] - qz * c[1], v[1] + qw * c[1] + qz * c[0] - qx * c[2], v[2] + qw * c[2] + qx * c[1] - qy * c[0]]; };
      const a = r2() * 6.283, x = (.75 - 1.5 * u + .5 * (r2() - .5)) * lead.hl, w = lead.hl * .26 * Math.sqrt(Math.max(0, 1 - (x / lead.hl) ** 2)), P = turn([x, w * Math.cos(a), w * .7 * Math.sin(a)]), N = turn([-.35, Math.cos(a), Math.sin(a)]), out = 24 + 120 * r2() ** 3;
      SC.push(at[0] + P[0], at[1] + P[1], at[2] + P[2], sec, N[0] * out + (at[0] - o1.x) / .03 * .55, N[1] * out + 16 + (at[1] - o1.y) / .03 * .55, N[2] * out + (at[2] - o1.z) / .03 * .55, lead.hl * (.015 + .021 * r2() ** 1.5), r2(), r2(), r2(), r2());
    }
  }
  const n = B.length, A = new Float32Array(n * 4), Bv = new Float32Array(n * 4), C = new Float32Array(n * 4);
  B.forEach((b, i) => {
    A.set([b[0], b[1], b[2], b[3]], i * 4); Bv.set([b[4], b[5], b[6], b[7]], i * 4); C.set([b[8], b[9], b[10], b[11]], i * 4);
  });
  return { n, A, B: Bv, C, foam: new Float32Array(F), exits: new Float32Array(exits), wake: W, scales: SC };
}

// ———————— GL: sea backdrop, light shafts, marine snow, bubbles ————————
export function createSea(renderer, scene, W, H, DPR) {
  const glowT = new THREE.TextureLoader().load(new URL('./glow.webp', import.meta.url).href);
  const shaftRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const U = {
    uPass:{value:0}, uStrike:{value:new THREE.Vector2()}, uPilot:{value:new THREE.Vector3()},
    uYs: { value: YS }, uWall: { value: 1 }, uSunW: { value: SUNW }, uSunA: { value: SUNA }, uSeaT: { value: 0 }, uGlow: { value: 1 },
    uGlowT: { value: glowT }, uNoise: { value: null }, uWind: { value: null }, uFloor: { value: null }, uFloorD: { value: FLOOR_D }, uShaft: { value: shaftRT.texture }, uRes: { value: new THREE.Vector2() },
    uInvProj: { value: new THREE.Matrix4() }, uCamMat: { value: new THREE.Matrix4() }, uLens: { value: new THREE.Vector2(30, 30) },
    uSunK: { value: 1 }, uHaze: { value: 9000 },
    // One hard shaft of light through the hovering shards (3.4–4.6): axis point + strength, axis direction + radius, falloff below the point
    uBeamP: { value: new THREE.Vector4(0, 0, 0, 0) }, uBeamD: { value: new THREE.Vector4(0, 1, 0, 50) }, uBeamF: { value: 700 },
    uBreak: { value: new THREE.Vector3(CB[0],CB[2],0) }, uTouch: { value: new THREE.Vector4() }, uTap: { value: new THREE.Vector4() },
    uDome: { value: new THREE.Vector4(0, 0, 0, 60) }, uWake:{ value:new THREE.Vector4() }, uWet: { value: 0 }, uLensAge: { value: 0 },
  };
  // Project panes onto a narrow slice containing the beam. Each column
  // accumulates shadow downstream, softening as scattered light fills in.
  const shade = new Uint8Array(64*128);
  const shadow = new THREE.DataTexture(shade,64,128,THREE.RedFormat);
  shadow.minFilter = shadow.magFilter = THREE.LinearFilter;
  U.uShade = { value: shadow };
  const axis = new THREE.Vector3(), side = new THREE.Vector3(), delta = new THREE.Vector3();
  function castShadows(panes, state, cameraPos) {
    const origin = U.uBeamP.value, radius = U.uBeamD.value.w;
    axis.copy(U.uBeamD.value);
    side.crossVectors(axis,delta.subVectors(origin,cameraPos)).normalize();
    shade.fill(0);
    for (let i=0; i<panes.length; i++) {
      if (panes[i].school) continue;
      delta.fromArray(state,i*4).sub(origin);
      const along = delta.dot(axis), offset = delta.dot(side);
      const depthSq = Math.max(0,delta.lengthSq()-along*along-offset*offset);
      const x = 32+offset*16/radius, y = 64-along*.08;
      const w = Math.min(22,panes[i].hl*10/radius);
      if (x<-w || x>64+w || y<0 || y>=127 || depthSq>22000) continue;
      const strength = 93*Math.exp(-depthSq/4800)*(1-state[i*4+3]);
      const base = 64*Math.floor(y), f = y-Math.floor(y);
      for (let j=Math.max(0,Math.ceil(x-w)); j<Math.min(64,x+w); j++) {
        const d = strength*(1-((j-x)/w)**2), k=base+j;
        shade[k] = Math.min(255,shade[k]+(1-f)*d);
        shade[k+64] = Math.min(255,shade[k+64]+f*d);
      }
    }
    for (let i=64; i<shade.length; i++) shade[i] = Math.min(225,shade[i]+.89*shade[i-64]);
    shadow.needsUpdate = true;
  }
  const bakeTex = (u, make) => { if (!u.value) { u.value = make(); renderer.initTexture(u.value); } };
  const tri = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };
  const bg = new THREE.Mesh(tri(), new THREE.ShaderMaterial({ uniforms: U, vertexShader: FULL_VS, fragmentShader: SEA_BG_FS, depthTest: false, depthWrite: false }));
  bg.frustumCulled = false; bg.renderOrder = -10; scene.add(bg);
  // Half-res copy of the backdrop (water, seabed, surface, shafts, clouds): glass fish and shards sample it to show what lies behind them
  const refrRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  U.uRefr = { value: refrRT.texture };
  const refrScene = new THREE.Scene(), refrMesh = new THREE.Mesh(bg.geometry, bg.material);
  refrMesh.frustumCulled = false; refrScene.add(refrMesh);
  const fullRes = new THREE.Vector2(), halfRes = new THREE.Vector2();
  const shaftU = { ...U, uSRes: { value: new THREE.Vector2(1, 1) } };
  const shaftScene = new THREE.Scene(), shaftMesh = new THREE.Mesh(tri(), new THREE.ShaderMaterial({ uniforms: shaftU, vertexShader: FULL_VS, fragmentShader: SHAFT_FS, depthTest: false, depthWrite: false }));
  shaftMesh.frustumCulled = false; shaftScene.add(shaftMesh);

  const NS = W < 700 ? 2600 : 4800, sp = new Float32Array(NS * 3), sr = new Float32Array(NS * 4);
  for (let i = 0; i < NS * 3; i++) sp[i] = Math.random() * 2400;
  for (let i = 0; i < NS * 4; i++) sr[i] = Math.random();
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aRnd', new THREE.BufferAttribute(sr, 4));
  const snowU = { ...U, uCen: { value: new THREE.Vector3() }, uPx: { value: 1 } };
  const cells=plankton(snowU); scene.add(cells);
  const cable=createCable(scene);
  // Motes add light only. Preserve the underlying lens data even
  // where an out-of-focus particle covers a large square sprite.
  const snow = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: snowU, vertexShader: SNOW_VS, fragmentShader: SNOW_FS,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  snow.frustumCulled = false; snow.renderOrder = 4; scene.add(snow);

  // The lead splash keeps falling as the fish hangs at the apex.
  const uSprayLead = { value: 0 };
  const bubU = { uSprayLead, uElapsed: {value:0}, uSimT: { value: 0 }, uPx: { value: 1 }, uMaxPt: { value: 120 }, uYs: { value: YS } };
  const bubbles = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: bubU, vertexShader: BUBBLE_VS, fragmentShader: BUBBLE_FS,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor }));
  bubbles.frustumCulled = false; bubbles.renderOrder = 6; scene.add(bubbles);

  const foamU = { ...U, uElapsed:bubU.uElapsed, uSprayLead, uSimT: bubU.uSimT, uPx: bubU.uPx };
  const foam = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: foamU, vertexShader: FOAM_VS, fragmentShader: FOAM_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  foam.frustumCulled = false; foam.renderOrder = 5; scene.add(foam);
  const spray = createSpray(foamU); scene.add(spray);
  const beads = createBeads(foamU, [LEAD_Q[0], YS, LEAD_Q[2]], lv3(LEAD_V[0], LEAD_V[1] * 1.28, LEAD_V[2]), [LAT[0], LAT[2]]); scene.add(beads);
  const wake = createWake(bubU); scene.add(wake);
  const scales = createScales({ ...U, uElapsed: bubU.uElapsed }); scene.add(scales);

  // The suspended sheet shares its impact point and clock with the drops.
  const sheets = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1,52,8));
  const crown = new THREE.Mesh(sheets, new THREE.ShaderMaterial({
    uniforms: foamU, vertexShader: CROWN_VS, fragmentShader: CROWN_FS,
    side: THREE.DoubleSide, transparent: true, depthWrite: false
  }));
  crown.frustumCulled = false; crown.visible = false; crown.renderOrder = 5; scene.add(crown);
  const land = lander();
  const sea = {
    setBreach(t,sec) {
      U.uPass.value=bubU.uElapsed.value=sec;
      const tf = fishW(t);
      uSprayLead.value = .42*(t-tf);
      U.uLensAge.value = tf-LEAD_TV+uSprayLead.value;
      crown.visible = tf>LEAD_TV-.053 && tf<11.16 || (sec>40 && sec<47);
      U.uBreak.value.z = Math.max(0,tf-10.14);
      beads.visible = bg.visible && tf > LEAD_TV - .02 && U.uLensAge.value < 1.7;
    },
    U, bg, snow, bubbles, foam, castShadows,
    set on(v) { cells.visible=v && U.uPass.value>.38 && U.uPass.value<12.45; if (!v) crown.visible = beads.visible = false; bg.visible = snow.visible = bubbles.visible = foam.visible = v; spray.visible = v && U.uPass.value > 33 && U.uPass.value < 49; wake.visible = v && U.uPass.value > 30.5 && U.uPass.value < 36; scales.visible = v && U.uPass.value > 33.6 && U.uPass.value < 38.8; },
    resize(w, h, dpr) {
      U.uRes.value.set(Math.round(w * dpr), Math.round(h * dpr));
      const sw = Math.max(1, Math.round(w * dpr / 4)), sh = Math.max(1, Math.round(h * dpr / 4));
      shaftRT.setSize(sw, sh); shaftU.uSRes.value.set(sw, sh);
      halfRes.set(Math.max(1, Math.round(w * dpr / 2)), Math.max(1, Math.round(h * dpr / 2))); refrRT.setSize(halfRes.x, halfRes.y);
      U.uLens.value.set(30 * w / h, 30);
      bubU.uMaxPt.value = h * dpr * .3;
    },
    setBubbles(b) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.n * 3), 3));
      g.setAttribute('aA', new THREE.BufferAttribute(b.A, 4)); g.setAttribute('aB', new THREE.BufferAttribute(b.B, 4)); g.setAttribute('aC', new THREE.BufferAttribute(b.C, 4));
      bubbles.geometry.dispose(); bubbles.geometry = g;
      const n = b.foam.length / 4, f = new THREE.BufferGeometry();
      f.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      f.setAttribute('aF', new THREE.BufferAttribute(b.foam, 4));
      foam.geometry.dispose(); foam.geometry = f; spray.setExits(b.foam); wake.setRows(b.wake); scales.setRows(b.scales);
      // Give the strongest impacts individual water sheets. The smaller
      // splashes use the same point foam and ballistic drops as before.
      sheets.dispose();
      sheets.setAttribute('aExit', new THREE.InstancedBufferAttribute(b.exits,4));
      sheets.instanceCount = b.exits.length/4;
    },
    // The water and seabed noise textures are built on the CPU (a tenth of a second or more): made while the prompt types, or at the latest on the first knock, never for the grid alone
    bake() { bakeTex(U.uNoise, makeSeaTex); bakeTex(U.uWind, makeWindTex); bakeTex(U.uFloor, makeFloorTex); },
    // Work to spread over the typing, one piece per frame: the two textures, then each shader built for the target it draws into (rt: like the composer's)
    warm(camera, rt) {
      const c = (o, sc, t) => () => { renderer.setRenderTarget(t); return renderer.compile(o, camera, sc); };
      return [() => { if (glowT.image) renderer.initTexture(glowT); }, () => bakeTex(U.uNoise, makeSeaTex), () => bakeTex(U.uWind, makeWindTex), () => bakeTex(U.uFloor, makeFloorTex),
        c(bg, scene, rt), c(cells, scene, rt), ...cable.meshes.map(m => c(m, scene, rt)), c(snow, scene, rt), c(bubbles, scene, rt), c(foam, scene, rt), c(spray, scene, rt), c(beads, scene, rt), c(wake, scene, rt), c(crown, scene, rt), c(shaftMesh, shaftScene, shaftRT)];
    },
    // Per frame: update camera matrices and clocks; render low-res light shafts first
    frame(camera, time, simT, h, dpr, sec = -1) {
      camera.updateMatrixWorld(); land(camera, YS, 9000, U.uTap.value); cable.frame(sec);
      U.uInvProj.value.copy(camera.projectionMatrixInverse); U.uCamMat.value.copy(camera.matrixWorld);
      U.uSeaT.value = time; bubU.uSimT.value = simT;
      const px = h * dpr / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      bubU.uPx.value = snowU.uPx.value = px;
      const f = new THREE.Vector3(); camera.getWorldDirection(f);
      snowU.uCen.value.copy(camera.position).addScaledVector(f, 1100);
      renderer.setRenderTarget(shaftRT); renderer.render(shaftScene, camera); renderer.setRenderTarget(null);
    },
    // After clouds are rendered: draw the backdrop at half res for the glass to refract
    refract(camera) {
      fullRes.copy(U.uRes.value); U.uRes.value.copy(halfRes);
      renderer.setRenderTarget(refrRT); renderer.render(refrScene, camera); renderer.setRenderTarget(null);
      U.uRes.value.copy(fullRes);
    },
  };
  sea.resize(W, H, DPR);
  return sea;
}
