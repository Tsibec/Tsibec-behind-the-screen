// Space: ✻ leads the flock into orbit (sky darkens, cloud sea curves into Earth's limb, stars appear) → birds ignite from center outward into golden sparks → warp speed →
// hard stop lands right in front of the black hole: its shadow fills the screen, black and silent, ✻ the only light → camera pulls back, the photon ring slides in from the edges and the disk rises from below,
// revealing the void was the black hole (✻ holds constant size) → ✻ falls to the rim as time freezes → await the third knock
// Like sea and sky, purely time-driven (pauses at WAIT before the third knock without consuming timeline)
import { pokes } from './poke.js';
import * as THREE from 'three';
import { elapsed } from './clock.js';
import { lunarPass } from './lunar.js';
import { createSatellite } from './satellite.js';
import { FULL_VS } from './sea-glsl.js';
import { SPACE_FS, WARP_VS, WARP_FS, SPARK_VS, SPARK_FS } from './space-glsl.js';
import { SUNA } from './sea.js';
import { STAR, starPt } from './sky.js';

// RISE0 ascent starts; OPAQUE space backdrop fully covers sea/clouds (skip drawing them after); DARK sky turns pitch black
// AIM0 camera pitches up to center ✻; IGN0–IGN1 birds ignite radially into sparks
// WARP0 warp begins; CUT relocates camera to the black hole at peak warp (only camera-relative elements are visible, hiding the jump); STOP hard-cuts warp
// STOP–APP0 hush: camera parked just outside the photon sphere, shadow fills the frame; APP0–APP1 pull back to the final framing; FALL0–FREEZE ✻ falls to the rim, slowing to a full stop; WAIT holds for the third knock; BANG burst
// LIMB0–LIMB1 the cloud sea curves up into Earth's limb and swallows the sun; SUNUP the sun breaks over the limb right under ✻ (orbital sunrise) and sets off the ignition; DROP Earth falls away before warp
// After ignition the camera pulls away from Earth, skims a lunar ridge and climbs to see Earth rise,
// then inside the warp it flies through a glowing nebula (NEB0–NEB1) and out over the galaxy, its gold core dead ahead (GAL0–CUT), before the hole opens as before (JS later than before)
const JL = .85, JS = 2.55;
export const U = { RISE0: 15.5, OPAQUE: 16.22, DARK: 16.6, LIMB0: 16.0, LIMB1: 16.34, SUNUP: 16.44, DROP: 16.66, AIM0: 16.25, IGN0: 16.47, IGN1: 16.8, WARP0: 16.85 + JL, CUT: 17.15 + JS, STOP: 17.5 + JS,
  APP0: 18.1 + JS, APP1: 19.3 + JS, FALL0: 19.3 + JS, FREEZE: 20.05 + JS, WAIT: 20.2 + JS, BANG: 20.5 + JS };
U.NEB0 = U.WARP0 + .2; U.NEB1 = U.NEB0 + 1.2; U.GAL0 = U.NEB1;
const ss = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const ER = 6.371e6, A0 = 1500 / ER;
// Actual world-space camera climb (added to birds too): only matters while sea and clouds remain visible
export const riseAt = t => (t <= U.RISE0 ? 0 : 2600 * Math.pow(Math.min(t - U.RISE0, 1.5), 2) + 1740*ss((t-15.49)/.82)*(1-ss((t-16.32)/.78)));
// Backdrop altitude above cloud tops: 1500m → ~600km logarithmically; Earth shrinks to a vanishing speck at warp
// From DROP the climb steepens so Earth falls away below as a shrinking globe before warp
const altAt = t => A0 * Math.exp(Math.log(400) * ss((t - U.RISE0) / (U.DARK + .3 - U.RISE0)) + Math.log(110) * ss((t-U.DROP+.085)/.672)
  + Math.log(2e4) * ss((t - U.WARP0) / .64));
// Earth's frame pitches toward the sun so the limb rises to meet it (art direction: the sun sits 12° up and would never touch the true horizon).
// Limb lifts just past the sun (sun hidden behind the curve, only the glowing atmosphere line) → sun breaks over it at SUNUP → Earth tips away and falls out of frame before warp
const SUNE = Math.asin(SUNA.y), lsm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (6 * x - 15) + 10));
export const limbTilt = t => {
  const a = altAt(t), dip = Math.acos(1 / (1 + a));
  const over = .022 - .032 * lsm((t - U.SUNUP + .07) / .12);
  // Pulling away the limb sinks a little below ✻ (whole globe under it, lit from behind as a crescent); Earth only tips away once the warp takes it
  return (dip + SUNE + over - .07 * ss((t - U.IGN1 + .1) / (U.WARP0 - U.IGN1))) * lsm((t - U.LIMB0) / (U.LIMB1 - U.LIMB0)) * (1 - lsm((t - U.WARP0 - .28) / .3));
};
// Warp speed (0–1) and distance traveled: ramps to max in WA seconds, holds until hard-cut at STOP
const WA = .2, VMAX = 60000;
const iss = x => (x <= 0 ? 0 : x >= 1 ? x - .5 : x * x * x - x * x * x * x / 2);
// Inside the nebula the warp eases, then surges again as it aims at the core (galSlow, and its integral in sAt)
const galSlow = t => ss((t - U.NEB0) / .5) * (1 - ss((t - U.CUT + .38) / .23));
const vAt = t => (t >= U.STOP ? 0 : ss((t - U.WARP0) / WA) * (1 - .89 * galSlow(t)));
const sAt = t => {
  const u = Math.min(t, U.STOP);
  return WA * iss((u - U.WARP0) / WA) - .89 * (.5 * iss((u - U.NEB0) / .5) - .23 * iss((u - U.CUT + .38) / .23));
};
// Mid-warp the black hole shows up dead ahead (radius in screen heights): a black dot from 17.0, a ringed hole by the camera jump at CUT,
// then it swells past the screen corners just before the hard stop, so the cut lands on the shadow the viewer watched grow. 0 outside the warp
const HL = [U.CUT - .15, U.CUT, U.CUT + .13, U.STOP - .02];
export const holeAt = t => (t < HL[0] || t >= U.STOP ? 0
  : .03 * ss((t - HL[0]) / (HL[1] - HL[0])) + .06 * ss((t - HL[1]) / (HL[2] - HL[1])) + .56 * Math.max(1, Math.hypot(.5 * lay.asp, .5) / .55) * Math.pow(ss((t - HL[2]) / (HL[3] - HL[2])), 1.4));
// ✻ holds its sky size in front of the camera through the warp and only shrinks to its hover size in the last moments before the stop
const zoomK = t => ss((t - U.STOP + .36) / .34);
// Local "scene time" near the black hole: slows as ✻ falls and halts at FREEZE (disk, stars, and ✻ all stop)
export const tauAt = t => {
  if (t <= U.FALL0) return t;
  const L = U.FREEZE - U.FALL0, x = Math.min(1, (t - U.FALL0) / L);
  return U.FALL0 + L * (x - x * x * x + x * x * x * x / 2);
};

// ———————— Black hole ————————
// Geometric units: mass M = 1 (horizon 2, photon sphere 3, shadow critical impact parameter 3√3). Placed at SW with 1 unit = BH.m world units
// Local basis: y is disk normal (tilted slightly right on screen), z points toward final camera
const UP = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
const SW = new THREE.Vector3(), qCut = new THREE.Quaternion(), qf = new THREE.Quaternion();
const ROLL = -.13;
const BX = new THREE.Vector3(Math.cos(ROLL), Math.sin(ROLL), 0), BY = new THREE.Vector3(-Math.sin(ROLL), Math.cos(ROLL), 0), BZ = new THREE.Vector3(0, 0, 1);
export const BH = { m: 60, mat: new THREE.Matrix3().set(BX.x, BX.y, BX.z, BY.x, BY.y, BY.z, BZ.x, BZ.y, BZ.z) };   // World direction → local
// Camera (local spherical): starts inside the disk's inner edge, just outside the photon sphere (shadow wider than the frame, no disk in front) → pulls back,
// settling slightly above the disk (disk rises from below, back side lenses into an arch over the shadow). DN: early look-down past the hole (radians) so the ring shows at the bottom edge first
const R0 = 5.2, R1 = 21, EL0 = .3, EL1 = .155, AZ0 = -.2, AZ1 = .03, DN = .42;
// ✻ hover offset in upper-left (in half-width / half-height units) and outer radius (in half-height units)
const OX = -.44, OY = .36, SZ = .25, OYF = .22;
const lay = { D: 1, asp: 1, F0: 66, F1: 40, Zf: 1, tf: .36, rim: new THREE.Vector3(), sb: [4, 0, 2, 1], end: [0, 0, 0], endV: new THREE.Vector3() };
export const toLocal = (p, out) => {
  const x = (p[0] - SW.x) / BH.m, y = (p[1] - SW.y) / BH.m, z = (p[2] - SW.z) / BH.m;
  out[0] = x * BX.x + y * BX.y + z * BX.z; out[1] = x * BY.x + y * BY.y + z * BY.z; out[2] = x * BZ.x + y * BZ.y + z * BZ.z;
  return out;
};
export const toWorld = (x, y, z, out) => {
  out[0] = SW.x + (x * BX.x + y * BY.x + z * BZ.x) * BH.m; out[1] = SW.y + (x * BX.y + y * BY.y + z * BZ.y) * BH.m; out[2] = SW.z + (x * BX.z + y * BY.z + z * BZ.z) * BH.m;
  return out;
};
const tw = [0, 0, 0];
// A slight creep during the hush lets a sliver of disk glow show at the bottom edge before the real pull-back
const pullK = t => .05 * ss((t - U.STOP) / (U.APP0 - U.STOP)) + .95 * ss((t - U.APP0) / (U.APP1 - U.APP0));
// The reveal opens like a pupil: through APP0–APP1 the camera first rises above the disk plane (near disk drops below the frame, only the shadow,
// its photon ring closing in from the frame edges and the lensed back-disk arch show), then sinks back to the side view as the near disk sweeps up across the lower half.
// Zero (with zero slope) at both ends, so the hush before APP0 and everything from APP1 on is untouched
const EH = 1.15, KR = 8;
const appX = t => Math.min(1, Math.max(0, (t - U.APP0) / (U.APP1 - U.APP0)));
const elHump = t => { const x = appX(t); return EH * x * x * Math.pow(1 - x, 5) / .015184; };
// Radius pulls back fast early (the ring reaches the frame edges by 18.3 s), easing in long; same end points and zero slope at both ends. Look-down DN eases off by 18.45 s so the hole sits dead centre
const kR = t => { const x = appX(t); return pullK(t) + .95 * (1 - Math.pow(1 - x, KR) * (1 + KR * x) - ss(x)); };
// Through APP0–APP1 the pull-back runs on knots in log distance: the black hush (ring still beyond the frame) goes fast, then the stretch where
// the ring crosses the frame edges (r 8.6 → 10.5 M) runs evenly over .25 s instead of in one frame. Same end points and zero slope at both ends as kR
const RK = [[0, Math.log(R0) + (Math.log(R1) - Math.log(R0)) * .05, 0], [.15, Math.log(8.6), .96], [.36, Math.log(10.5), .96], [1, Math.log(R1), 0]];
function rRing(x) {
  let i = 0; while (i < 2 && x > RK[i + 1][0]) i++;
  const [x0, y0, m0] = RK[i], [x1, y1, m1] = RK[i + 1], h = x1 - x0, u = (x - x0) / h, u2 = u * u, u3 = u2 * u;
  return Math.exp((2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * h * m1);
}
function bhCamPos(t, out) {
  const k = pullK(t), kd = Math.max(0, tauAt(t) - U.APP1);
  const x = appX(t), r = (x > 0 && x < 1 ? rRing(x) : Math.exp(Math.log(R0) + (Math.log(R1) - Math.log(R0)) * kR(t))) * (1 - .02 * kd);
  const el = EL0 + (EL1 - EL0) * k + .006 * kd + elHump(t), az = AZ0 + (AZ1 - AZ0) * k + .012 * kd;
  toWorld(r * Math.cos(el) * Math.sin(az), r * Math.sin(el), r * Math.cos(el) * Math.cos(az), tw);
  return out.set(tw[0], tw[1], tw[2]);
}
const lookQ = (eye, at, q) => q.setFromRotationMatrix(m4.lookAt(eye, at, UP));
// Look target: below the hole while close (hole sits high in frame, the bottom edge reaches the ring first), easing onto the hole as the camera pulls back
const tgt = [0, 0, 0];
function bhTarget(t, eye, out) {
  const d = eye.distanceTo(SW), dn = DN * Math.pow(1 - pullK(t), 2) * (1 - ss((t - U.APP0) / .35));
  return out.copy(SW).addScaledVector(BY, -d * Math.tan(dn));
}
const skyCenter = (t, out) => out.set(STAR.CF[0], STAR.CF[1] + riseAt(t) * 1.12, STAR.CF[2]);
// Angular radius of the shadow viewed from distance r (in M)
export const shadowAng = r => Math.asin(Math.min(1, 3 * Math.sqrt(3) / r * Math.sqrt(Math.max(0, 1 - 2 / r))));
const fovAt = () => lay.F1;
// Called once after the 3x3 grid layout: SW is black hole position; fit adapts landscape FOV to the current aspect ratio
export function layoutSpace(sw, D, W, H, fit) {
  SW.copy(sw); lay.D = D; lay.asp = W / H;
  lay.F0 = fit(66); lay.F1 = fit(40); lay.tf = Math.tan(lay.F1 * Math.PI / 360);
  // Black hole scale: final camera sits at R1·m; ✻ hovers at Zf ahead of camera (40% of black hole distance)
  BH.m = .22 * Math.min(W, H);
  lay.Zf = .4 * R1 * BH.m;
  bhCamPos(U.CUT, va); lookQ(va, bhTarget(U.CUT, va, vb), qCut);
  // Final resting point of ✻: from the frozen camera, along ✻'s direction just inside the shadow edge (objects inside the photon sphere appear within the shadow rim), at closest approach to the black hole
  const C = bhCamPos(U.FREEZE, vb), th = shadowAng(C.distanceTo(SW) / BH.m) * .94;
  lookQ(C, SW, qf);
  const ps = Math.atan2(OY, OX * lay.asp);
  va.set(Math.tan(th) * Math.cos(ps), Math.tan(th) * Math.sin(ps), -1).normalize().applyQuaternion(qf);
  lay.rim.copy(C).addScaledVector(va, vc.subVectors(SW, C).dot(va));
  // Golden thread origin (disk-local polar: radius, angle, height above disk) and sweep angle across the black hole face; disk spins the same way
  const R = toLocal([lay.rim.x, lay.rim.y, lay.rim.z], [0, 0, 0]), CL = toLocal([C.x, C.y, C.z], [0, 0, 0]);
  const aS = Math.atan2(R[2], R[0]);
  let dA = Math.atan2(CL[2], CL[0]) - aS;
  dA -= Math.round(dA / (2 * Math.PI)) * 2 * Math.PI;
  lay.sb = [Math.hypot(R[0], R[2]), aS, R[1], dA];
}
// Camera: base = end-of-sky pose {p, q, fov}; writes {pos, quat, fov}
// Ascent: climb from sky pose tilting slightly down to reveal Earth → pitch up to ✻ → rotate and jump to black hole at peak warp → approach black hole after hard stop
export function spaceCam(t, base, out) {
  // Landscape only: the journey's view is widened as the camera pulls away, so Earth and the Moon stay in frame below ✻ as they do in portrait
  // (a 4:3 or wider frame is short, and both sank out of the bottom edge). Written back into base so ✻'s warp framing carries on from it, and eased back out
  // once the warp is under way (Earth is gone by then), so the rest matches the earlier landscape framing; 0 in portrait
  if (t > U.IGN1 - .1 && t < U.WARP0 + .8) { const kL = Math.min(1, Math.max(0, (lay.asp - .8) / .55)) * ss((t - U.IGN1 + .1) / .45) * (1 - ss((t - U.WARP0 - .1) / .6));
    if (kL > 0) base.fov = 360 / Math.PI * Math.atan(Math.tan(base.fov * Math.PI / 360) * (1 + .55 * kL)); }
  if (t < U.CUT) {
    // No look-down: ✻ stays face-on in the middle while Earth's limb rises up into frame by itself
    const ry = riseAt(t), dip = 0;
    out.pos.set(base.p[0], base.p[1] + ry, base.p[2]);
    va.set(base.q[0], base.q[1] + ry - dip, base.q[2]).lerp(skyCenter(t, vb), ss((t - U.AIM0) / (16.85 - U.AIM0)));
    lookQ(out.pos, va, out.quat);
    const w = ss((t - U.CUT + .2) / .2);
    if (w > 0) out.quat.slerp(qCut, w);
  } else {
    bhCamPos(t, out.pos);
    lookQ(out.pos, bhTarget(t, out.pos, va), out.quat);
  }
  // FOV: flares wide entering warp, settles at F0; tightens to F1 as the black hole swells
  out.fov = t < U.STOP
    ? base.fov + (lay.F0 - base.fov) * ss((t - U.WARP0) / (U.STOP - U.WARP0)) + 22 * ss((t - U.WARP0) / .16) * (1 - ss((t - U.WARP0 - .16) / .5))
    : fovAt(t);
  return out;
}

// ———————— ✻: sky formation → face-on ahead during warp → parked at upper-left → falls to the top of the shadow, stretched, reddened and frozen ————————
// Per-frame star basis: sky ✻ (rising with birds), camera-facing ✻ at distance Z, blend weight wc, and infall progress pf
const spinAt = t => 1.2 * ss((t - U.WARP0) / (U.STOP - U.WARP0)) + .45 * Math.max(0, tauAt(t) - U.STOP);
const SO = [0, 0];
// Start the glide while the closing iris is still outside the tips. The
// horizontal travel in a wide frame is longer, so start that turn earlier.
const glideK = t => ss((t - U.APP0 - .17) / .86);
function slideOff(t) {
  const m = glideK(t), ko = ss((t - U.STOP + .4) / .4);
  SO[0] = OX * (1 - m) * (1 - ss((lay.asp-1)/1.3)*m) * ko;
  SO[1] = (OY + (OYF - OY) * m - .023*m*(1-ss((t-U.FALL0)/.29))) * ko;
  return SO;
}
export function starFrame(t, base, cam, F) {
  skyCenter(t, va); F.cs[0] = va.x; F.cs[1] = va.y; F.cs[2] = va.z;
  // Recede more slowly than Earth, then stretch back into the warp.
  F.retreat = 1 - .33 * ss((t - U.IGN1) / .88) * (1 - ss((t - U.WARP0) / .63));
  const sec = elapsed(t), glide = ss((sec-76.19)/3.92)*(1-ss((sec-86.15)/2.46));
  // The flock races ahead, skims the saddle, then falls back
  // toward the lens as we overtake it above the near rim.
  const lead=ss((sec-77.22)/3.08)*(1-ss((sec-81.9)/2.84));
  const catchUp=ss((sec-81.91)/2.18)*(1-ss((sec-84.1)/1.71));
  const sweep=ss((sec-85.02)/1.64)*(1-ss((sec-86.72)/1.29));
  F.retreat *= (1-.52*lead+.78*catchUp+.83*sweep);
  F.retreat *= (1-.64*glide)*(1-.47*galSlow(t));
  F.wc = ss((sec-75.5)/1.2); F.pf = 0; F.sig = F.sigH = F.retreat;
  if (F.wc <= 0) return F;
  const kz = zoomK(t), tanH = Math.tan(cam.fov * Math.PI / 360);
  // Distance from camera: sky distance → hover distance (tracks FOV narrowing to hold screen size); surges far ahead at warp onset
  // Close to the hole the hover distance shrinks with the camera distance so ✻ stays in front of the shadow (sizes scale with it, screen size unchanged)
  const zk = Math.min(1, .45 * cam.pos.distanceTo(SW) / lay.Zf);
  const zs = va.distanceTo(vb.set(base.p[0], base.p[1] + riseAt(t), base.p[2])), zl = lay.Zf * zk * lay.tf / tanH;
  // Sky distance is scaled against the warp's FOV flare so the ✻ keeps its screen size while the streaks open up around it
  const zw = zs * Math.tan(base.fov * Math.PI / 360) / tanH;
  // Keep apparent size and range on separate curves. A linear range
  // blend loses most of its projected size in the last few frames.
  const Z = zw * Math.pow(zl / zw, kz);
  va.set(1, 0, 0).applyQuaternion(cam.quat); F.ex[0] = va.x; F.ex[1] = va.y; F.ex[2] = va.z;
  vb.set(0, 1, 0).applyQuaternion(cam.quat); F.ey[0] = vb.x; F.ey[1] = vb.y; F.ey[2] = vb.z;
  vc.set(0, 0, -1).applyQuaternion(cam.quat); F.ez[0] = vc.x; F.ez[1] = vc.y; F.ez[2] = vc.z;
  // Slide to upper-left near warp end to clear center frame for the black hole; on the fall it glides to the top middle of the shadow, in front of pure black
  const x = Math.min(1, Math.max(0, (t - U.FALL0) / (U.FREEZE - U.FALL0))), m = ss(x / .3);
  const off = slideOff(t);
  // The inside arc of the turn runs behind the near column. Keep
  // the arc in units of frame height, like the gas in the sky pass.
  const cross = ss((sec-87.2)/2.8)*(1-ss((sec-90.9)/2.62));
  const exit = ss((sec-91.13)/1.85)*(1-ss((sec-93.17)/2.71));
  // The flock dives into the saddle, then opens out as Earth rises.
  const dip = ss((sec-79.23)/1.85)*(1-ss((sec-81.22)/1.63));
  const open = ss((sec-82.81)/2.34)*(1-ss((sec-86.18)/1.53));
  // The camera pulls away faster than the flock can follow. Let
  // the near disk take its leading edge before the survivors climb.
  const dive = ss((sec-101.7)/1.96)*(1-ss((sec-104.06)/1.66));
  const turn = ss((sec-102.45)/1.77)*(1-ss((sec-104.42)/1.93));
  // Sweep across the foreground rim before climbing out to the left.
  const skim = ss((sec-103.45)/1.54)*(1-ss((sec-105.04)/1.67));
  const ox = ((.132*cross-.171*exit+.131*dive-.208*skim)/Math.max(.46,lay.asp)+off[0]+glide*(.172*Math.sin((sec-78.7)*.71)+.196*catchUp-.305*ss((sec-79)/3.76)))*tanH*lay.asp*Z;
  const oy = (off[1]-.267*dive-.072*turn-.057*skim-.475*dip-.196*catchUp+.095*sweep-.322*cross+.065*exit+.28*galSlow(t)+glide*(.63-.109*ss((sec-79.8)/3.3)+.072*Math.sin(sec*1.37)))*tanH*Z;
  // Petal tips trail the slide across the screen: offset against the last 0.08 s of the heart's screen motion, growing toward the tips
  {
    const x0 = off[0], y0 = off[1], o1 = slideOff(t - .08);
    const lx = (o1[0]-x0)*tanH*lay.asp*Z, ly = (o1[1]-y0)*tanH*Z;
    for (let c = 0; c < 3; c++) F.lag[c] = F.ex[c] * lx + F.ey[c] * ly;
  }
  F.cc[0] = cam.pos.x + F.ez[0] * Z + F.ex[0] * ox + F.ey[0] * oy;
  F.cc[1] = cam.pos.y + F.ez[1] * Z + F.ex[1] * ox + F.ey[1] * oy;
  F.cc[2] = cam.pos.z + F.ez[2] * Z + F.ex[2] * ox + F.ey[2] * oy;
  // Bank the actual formation through the turn. As the camera overtakes
  // one side, the nearer tips sweep past first and the far side recedes.
  const rolling = ss((t-U.STOP+.12)/1.23)*(1.-.54*ss((t-U.FALL0)/.73));
  const bank = .91*rolling+.85*glide*(1-.71*open)+.81*ss((sec-76.11)/1.76)*(1-ss((sec-77.87)/2.36))+ss((t-U.WARP0+.11)/.56)*(1-ss((t-U.CUT+.28)/.55));
  if (bank>0) {
    const u = t<U.STOP-.12 ? t-U.WARP0 + glide*.74*Math.sin((sec-80)*.83)
      + .46*ss((sec-76.34)/1.76)*(1-ss((sec-78.1)/1.66))
      : .24 + (tauAt(t)-U.STOP)*.68;
    const yaw = bank*.74*Math.cos(2.17*u-.45), pitch = bank*.63*Math.sin(2.17*u-.45);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    for (let i=0; i<3; i++) {
      const x = F.ex[i], y = F.ey[i], z = F.ez[i];
      F.cc[i] += Z*tanH*bank*(1.-.63*rolling)*(.105*y*Math.sin(2.1*u)-.094*x*lay.asp*Math.sin(3.2*u));
      F.ex[i] = cy*x+sy*z;
      F.ey[i] = cp*y+sp*(cy*z-sy*x);
      F.ez[i] = cp*(cy*z-sy*x)-sp*y;
    }
  }
  F.sig = F.sigH = F.retreat * Z * ((1-kz)/zw + kz*SZ*tanH/(.95*STAR.RS)) * (1-.105*bank);
  // In portrait the shadow occupies less frame height. Gather the petals
  // sooner, giving both the upper arc and the rising disk room to pass.
  const gather = .2 * ss((.67-lay.asp)/.21) * glideK(t);
  F.sig *= 1 - gather * (1-m) - .2 * m;
  F.sig *= 1-.38*dive-.20*turn;
  F.sigH *= 1-.31*dive;
  // Infall: ✻ never shrinks away. It settles a little smaller at the top of the shadow; the tidal stretch, slowdown and redshift (main.js) carry the fall, then time freezes it there
  if (x > 0) {
    F.pf = (1 - Math.pow(1 - x, 3)) * m;
    lay.end[0] = F.cc[0]; lay.end[1] = F.cc[1]; lay.end[2] = F.cc[2];
  }
  // Spins partially during warp; turns slowly while hovering, stops when time freezes
  F.spin = spinAt(t);
  // Inside the shadow, shear peaks on the outer arm as it swings
  // past the camera. Use slowed local time so it freezes with the core.
  F.shear=ss((t-U.STOP+.06)/1.26)*(.81+.19*Math.sin(tauAt(t)*4.7));
  for (let c=0;c<3;c++) {
    F.lag[c]+=Z*tanH*(.087*lead-.13*catchUp+.15*sweep)*F.ey[c];
    F.lag[c]+=skim*Z*tanH*(.111*F.ex[c]-.116*F.ey[c]);
  }
  F.drift = .87*turn+glide*(1-.81*open)+.65*sweep + cross + .72*exit;
  F.phase = (sec-79)*1.43;
  F.om = (spinAt(t) - spinAt(t - .05)) / .05;
  return F;
}
// Where ✻ hangs frozen (the third knock cracks from its heart)
export const rimPoint = () => lay.endV.fromArray(lay.end);
// Infall length relative to the original 1.1 s: scene-time offsets of the golden threads scale with it so the frozen tableau keeps its shape
export const FALL_S = (U.FREEZE - U.FALL0) / 1.1;
export const newFrame = () => ({ cs: [0, 0, 0], cc: [0, 0, 0], ex: [1, 0, 0], ey: [0, 1, 0], ez: [0, 0, -1], wc: 0, sig: 1, sigH: 1, spin: 0, pf: 0, om: 0, lag: [0, 0, 0] });
const tmp = [0, 0, 0, 0, 0, 0];
// World position of the k-th spark on ✻ (wobble uses scene time so it halts when time freezes)
export function sparkPt(k, t, F, out) {
  if (F.wc < 1) starPt(k, t, F.cs, STAR.E1, STAR.E2, STAR.EZ, F.retreat, 0, out);
  if (F.wc > 0) {
    starPt(k, tauAt(t), F.cc, F.ex, F.ey, F.ez, F.sig, F.spin, tmp, F);
    if (F.shear>0 || F.drift>0) {
      const dx=tmp[0]-F.cc[0],dy=tmp[1]-F.cc[1],dz=tmp[2]-F.cc[2];
      const x=dx*F.ex[0]+dy*F.ex[1]+dz*F.ex[2];
      const y=dx*F.ey[0]+dy*F.ey[1]+dz*F.ey[2];
      // The outside birds peel off first and bank back in waves.
      const wake=F.drift*k.u*(.63+.37*Math.sin(2.18*k.ph));
      const turn=Math.sin(F.phase-2.6*k.u+1.81*k.k);
      const theta=wake*(.77*turn-.51)+F.shear*k.u*k.u*(.61+.37*Math.sin(k.ph*.14+1.7*k.k+F.spin));
      const a=Math.sin(theta), b=Math.cos(theta)-1+.88*wake*(1-turn);
      const side=b*x-a*y, up=a*x+b*y;
      for(let i=0;i<3;i++) tmp[i]+=side*F.ex[i]+up*F.ey[i]-.38*theta*y*F.ez[i];
    }
    const w = F.wc;
    for (let c = 0; c < 3; c++) out[c] = w >= 1 ? tmp[c] : out[c] + (tmp[c] - out[c]) * w;
  }
  return out;
}
// Ignition time per bird: burns into sparks radially from center outward
export const igniteTime = (sk, r) => U.IGN0 + (U.IGN1 - U.IGN0 - .05) * Math.min(1, Math.max(0, (sk.u - .07) / .87)) + .05 * r;

// Young stars flashing past in the nebula: start time, screen angle, brightness
const STF = [[U.NEB0 + .22, 2.3, 1], [U.NEB0 + .58, -.5, .8], [U.NEB0 + .9, 1.0, 1.1]];
export const starFlashes = STF;

// ———————— GL: backdrop (with black hole), warp streaks, sparks ————————
export function createSpace(scene, W, DPR) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  // LRO maps share a zero-longitude meridian. Load once while the
  // terminal is still on screen, leaving elevation in data space.
  const loader = new THREE.TextureLoader();
  const albedo = loader.load(new URL('./lroc_color_2k.jpg', import.meta.url).href);
  const terrain = loader.load(new URL('./ldem_3_8bit.jpg', import.meta.url).href);
  // Gas baked offline; until it arrives the warp simply stays dark there
  const gasDisk = loader.load(new URL('./disk-gas.webp', import.meta.url).href); gasDisk.wrapS = THREE.RepeatWrapping; gasDisk.wrapT = THREE.RepeatWrapping; 
  const isle = loader.load(new URL('./galaxy.webp', import.meta.url).href); isle.anisotropy = 4;
  const milk = loader.load(new URL('./milky.webp', import.meta.url).href); milk.anisotropy = 4;
  const air = loader.load(new URL('./weather.webp', import.meta.url).href); air.format = THREE.RedFormat; air.anisotropy = 4;
  const land = loader.load(new URL('./land.webp', import.meta.url).href); land.anisotropy = 4;
  const towns = loader.load(new URL('./towns.webp', import.meta.url).href); towns.format = THREE.RedFormat; towns.anisotropy = 8;
  const gasReady = { value: 0 }; let gasLeft = 3;
  const [wall, dust, cover] = ['wall', 'dust', 'cover'].map(n => { const x = loader.load(new URL(`./nebula-${n}.webp`, import.meta.url).href, () => { if (!--gasLeft) gasReady.value = 1; }); x.anisotropy = 2; if (n === 'cover') x.format = THREE.RedFormat; return x; });
  albedo.wrapS = terrain.wrapS = THREE.RepeatWrapping;
  const Un = {
    uPoke: pokes,
    uInvProj: { value: new THREE.Matrix4() }, uCamMat: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2(1, 1) },
    uK: { value: 0 }, uMilk: { value: 0 }, uTilt: { value: 0 }, uThin: { value: 0 }, uTw: { value: 1 }, uTwK: { value: 0 }, uAlt: { value: A0 }, uA0: { value: A0 }, uPix: { value: .001 }, uStars: { value: 1 }, uSunI: { value: 1 }, uSunH: { value: 0 }, uMWk: { value: 1 },
    uWarp: { value: 0 }, uWS: { value: 0 }, uBHon: { value: 0 }, uKin: { value: 1 }, uTau: { value: 0 }, uSpin: { value: 1 }, uHole: { value: 0 }, uCool: { value: 0 }, uSparse: { value: 0 }, uRing: { value: 0 }, uRingX: { value: 0 }, uLz: { value: new THREE.Vector3() }, uE: { value: 0 }, uSw: { value: -1.6 }, uDh: { value: .1 }, uFl: { value: 0 }, uG: { value: 0 }, uOrbit: { value: new THREE.Vector3() },
    uNeb: { value: 0 }, uNZ: { value: 0 }, uSt: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uGal: { value: 0 }, uGS: { value: 1 }, uGY: { value: 0 }, uNF: { value: 0 }, uNO: { value: 0 },
    uSun: { value: SUNA.clone() }, uMW: { value: new THREE.Vector3(.42, .78, -.46).normalize() },
    uBHc: { value: new THREE.Vector3(0, 0, 100) }, uBHm: { value: BH.mat },
    uDisk: { value: gasDisk }, uIsle: { value: isle }, uMilkT: { value: milk }, uAir: { value: air }, uLand: { value: land }, uTowns: { value: towns }, uWall: { value: wall }, uDust: { value: dust }, uCover: { value: cover }, uGas: gasReady,
    uRake: {value:new THREE.Vector2()}, uStarStretch: { value: 1 },
  };
  const moon = lunarPass(scene,albedo,terrain), sat = createSatellite(scene);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: Un, vertexShader: FULL_VS, fragmentShader: SPACE_FS, depthTest: false, depthWrite: false,
    // Bypass transparent queue: draw before birds so it covers sea and clouds without occluding birds
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  mesh.frustumCulled = false; mesh.renderOrder = -9; mesh.visible = false; scene.add(mesh);
  // Warp streaks: ~1k lines scattered in a long cylinder ahead of camera (radius 60–2700), streaming in from ZF
  const M = W < 700 ? 900 : 1600, ZF = 24000;
  const wg = new THREE.InstancedBufferGeometry();
  // Each streak is a strip of NS segments so the lens around the hole can bend it
  const NS = 10, wp = [], wi = [];
  for (let j = 0; j <= NS; j++) wp.push(j / NS, -1, 0, j / NS, 1, 0);
  for (let j = 0; j < NS; j++) { const a = 2 * j; wi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
  wg.setIndex(wi);
  const ap = new Float32Array(M * 4);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < M; i++) { ap[i * 4] = rnd() * Math.PI * 2; ap[i * 4 + 1] = 60 + 2640 * Math.sqrt(rnd()); ap[i * 4 + 2] = rnd(); ap[i * 4 + 3] = rnd(); }
  wg.setAttribute('aP', new THREE.InstancedBufferAttribute(ap, 4));
  wg.instanceCount = M;
  const Uw = { uS: { value: 0 }, uLen: { value: 0 }, uZf: { value: ZF }, uW: { value: 1.2 * DPR }, uRes: { value: new THREE.Vector2(1, 1) }, uK: { value: 0 }, uHole: { value: 0 }, uSwirl: { value: 1.3 } };
  // Quad corners are computed in screen space so winding varies: render double-sided
  const warp = new THREE.Mesh(wg, new THREE.ShaderMaterial({ uniforms: Uw, vertexShader: WARP_VS, fragmentShader: WARP_FS,
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  warp.frustumCulled = false; warp.renderOrder = 7; warp.visible = false; scene.add(warp);
  const sparkMat = new THREE.ShaderMaterial({ uniforms: { uPoke: pokes, uRecall: { value: new THREE.Vector4() }, uPx: { value: 1 }, uSz: { value: 18 }, uSig: { value: 1 }, uT: { value: 0 }, uBoost: { value: 0 }, uSub: { value: 0 }, uRed: { value: 0 }, uTail: { value: 0 }, uFront: {value:new THREE.Vector2()} },
    vertexShader: SPARK_VS, fragmentShader: SPARK_FS, transparent: true, depthWrite: false,
    blendSrc: THREE.DstAlphaFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, blending: THREE.AdditiveBlending });
  const v2 = new THREE.Vector2(), MW1 = Un.uMW.value.clone(), MW2 = new THREE.Vector3(.4, .92, -.02).normalize(), cp = [0, 0, 0];
  return {
    U: Un, mesh, sparkMat,
    opaque: false, star: null,   // where the ✻ is, set by main.js
    setDpr(d) { Uw.uW.value = 1.2 * d; },
    warm(renderer, camera, scene, rt) {
      const c = o => () => { renderer.setRenderTarget(rt); return renderer.compile(o, camera, scene); };
      return [c(mesh), c(moon.mesh), c(moon.left), ...sat.meshes.map(c), c(warp)];
    },
    frame(camera, renderer, t, on) {
      const k = on ? ss((t - U.RISE0 - .1) / (U.OPAQUE - U.RISE0 - .1)) : 0;
      mesh.visible = k > 0; this.opaque = k >= 1;
      warp.visible = on && t > U.WARP0 - .02 && t < U.STOP;
      const sec = elapsed(t);
      moon.frame(on ? sec : 0, camera.aspect, camera, this.star); sat.frame(on ? sec : 0, camera, this.star);
      if (!mesh.visible) return;
      renderer.getDrawingBufferSize(v2);
      Un.uRes.value.copy(v2); Un.uK.value = k; Un.uAlt.value = altAt(t);
      // From the projection itself, so a zoom through a view offset counts too
      const half = 1 / camera.projectionMatrix.elements[5];
      Un.uPix.value = 2 * Math.atan(half) / v2.y;
      Un.uInvProj.value.copy(camera.projectionMatrixInverse); Un.uCamMat.value.copy(camera.matrixWorld);
      // Sun dims as ✻ ignites (absorbing its light); stars stretch into warp streaks; after hard stop stars fade back sparsely, then reach full brightness as the black hole swells
      // Sun flares as it breaks over the limb, then dims as ✻ ignites (absorbing its light)
      Un.uSunI.value = (1 + .73 * ss((t - U.SUNUP) / .094) * (1 - ss((t - U.SUNUP - .06) / .2))) * (1 - ss((t - U.IGN0 - .08) / .32));
      // Rising off the cloud sea the sky's big sun gives way to space's tiny disk, which the birds at ✻'s heart kept hiding and uncovering (a blink at 16.0–16.13);
      // a soft glow around it fades out slowly instead, and only the rising limb finally covers it
      Un.uSunH.value = .8 * ss((t - U.RISE0 - .15) / .35) * (1 - ss((t - U.LIMB0 - .05) / .4));
      Un.uTilt.value = on ? limbTilt(t) : 0;
      // Planet look (15.9–16.85 s): uSw is where the light ends, in horizon distances ahead (−1.6 all lit … 1.2 all dark); dusk runs out from the camera as the limb hides the sun,
      // sunrise runs back in from the horizon over 0.3 s; one double lightning flash in the storm at 16.3 s
      // The planet look comes in under the climb's crossfade, so the cloud sea below turns into Earth's own cloud cover instead of a grey haze
      Un.uE.value = ss((t - U.RISE0 - .1) / .61) * (1 - ss((t - U.WARP0 - .02) / .27));
      // Climb over the near ridge and bring the lit hemisphere up above it.
      Un.uG.value = ss((t - U.IGN1 + .33) / .55);
      const earthrise = ss((sec-82.14)/3.16)*(1-ss((sec-86.7)/1.65));
      Un.uTilt.value += earthrise*.555
        +.075*ss((sec-76.4)/1.29)*(1-ss((sec-78.)/1.65));
      Un.uOrbit.value.set(sec-70,earthrise,ss((sec-72.48)/.85)*(1-ss((sec-74.1)/1.25)));
      // Dusk edge moves out geometrically (most of the screen is ground close below), so the shadow is seen running from the frame bottom to the horizon
      // Sunrise runs back the same way, geometrically from the horizon in toward the frame bottom (1.2 → .03 over .3 s), then the last of the ground below lights up
      const xs = ss((t - U.SUNUP) / .3);
      Un.uSw.value = -1.6 + (1.6 + .03 * Math.pow(40, Math.min(Math.max((t - U.LIMB0) / .3, 0), 1))) * ss((t - U.LIMB0 + .12) / .12) - 1.2 * (1 - Math.pow(.087, xs)) - 1.63 * ss((t - U.SUNUP - .25) / .15);
      Un.uDh.value = Math.sin(Math.acos(1 / (1 + altAt(t))));
      Un.uFl.value = Math.exp(-(((t - 16.3) / .012) ** 2)) + .6 * Math.exp(-(((t - 16.345) / .01) ** 2));
      // Twilight dome over the limb: the sky blackens from the top down, a glowing band hugging the limb narrows until only the thin atmosphere line is left
      Un.uTw.value = .95 * Math.pow(.15, ss((t - U.LIMB0) / (U.SUNUP + .12 - U.LIMB0))) * (1 - .6 * ss((t - U.SUNUP - .1) / .25));
      Un.uTwK.value = t < U.STOP ? ss((t - U.OPAQUE + .42) / .52) * (1 - ss((t - U.DROP) / .2)) : 0;
      // On the climb only a sparse scatter of fine stars comes out, late; the full field returns after the hard stop
      Un.uThin.value = t < U.STOP ? 1 : 0;
      Un.uStars.value = t < U.STOP ? .11*galSlow(t) + (.014 * ss((t - U.OPAQUE + .1) / .35) + .05 * ss((t - U.IGN1 - .3) / .58)) * (1 - ss((t - U.WARP0) / .12)) : .62 + .38 * ss((t - U.APP0) / 1.2);
      Un.uMilk.value = on ? ss((sec - 78.9) / 4) * (1 - ss((sec - 86.7) / 1.1)) : 0;
      const far = t >= U.CUT;
      Un.uMW.value.copy(far ? MW2 : MW1); Un.uMWk.value = far ? 1.25 : 1;
      const v = vAt(t);
      Un.uWarp.value = v * .9; Un.uWS.value = sAt(t) * 14; Un.uHole.value = holeAt(t);
      // Black hole: appears the instant warp cuts; transform camera position into black hole local space
      Un.uBHon.value = t >= U.STOP ? 1 : 0; Un.uKin.value = Math.max(0, Math.min(1, (sec - 101.0) / 1.25));
      // Measure the pull-back and the final slowing drift over a short
      // exposure. Sample the same camera path even when seeking or paused.
      if (t >= U.STOP) {
        const a = bhCamPos(t, va), b = bhCamPos(Math.max(U.STOP,t-1/30), vb);
        const speed = 30*a.distanceTo(b)/a.distanceTo(SW);
        Un.uStarStretch.value = 1 + 14*speed/(speed+.46);
      }
      // The sky around the hole thins to sparse sharp stars on black as the camera pulls back; the disk cools with ✻ as time stops
      Un.uSparse.value = t >= U.STOP ? ss((t - U.APP0) / .6) : 0;
      Un.uRing.value = t >= U.STOP ? .15 * ss((t - U.APP0) / .2) + .85 * ss((t - U.APP0 - .24) / .3) : 0;
      // The hush: starlight bent round the unseen hole (fades in .2 s after the stop, out as the ring reaches the frame edges); the pupil swells with the bend
      { const le = .06 + .44 * ss((t - U.STOP - .2) / .7); Un.uLz.value.set(t > U.STOP ? .55 * ss((t - U.STOP - .2) / .3) * (1 - ss((t - U.APP0 - .12) / .2)) : 0, le, .75 * le); }
      Un.uRingX.value = ss((t - U.APP0 - .05) / .15) * (1 - ss((t - U.APP0 - .75) / .4));
      // Inside the warp: the nebula (gas walls rushing past, three young stars flashing by close) and then the galaxy, its core where the hole will open
      // In: from NEB0-.1 over .6 s the gas comes from far ahead to the edges (uNF); out: from NEB1-.22 over .55 s it opens around the galaxy core (uNO)
      Un.uNF.value = Math.min(Math.max((t - U.NEB0 + .1) / .6, 0), 1); Un.uNO.value = Math.min(Math.max((t - U.NEB1 + .34) / .68, 0), 1);
      Un.uNeb.value = t < U.STOP ? ss((t - U.NEB0 + .1) / .03) * (1 - ss((t - U.NEB1 + .03) / .49)) : 0;
      // Once the sky completely fills the frame, its alpha can carry
      // dust and disk transmission to every spark without a second texture pass.
      const behind = Un.uNeb.value > 0 || Un.uBHon.value > 0;
      mesh.material.blending = behind ? THREE.NoBlending : THREE.CustomBlending;
      sparkMat.blending = behind || moon.mesh.visible ? THREE.CustomBlending : THREE.AdditiveBlending;
      Un.uNZ.value = sec - 88;
      STF.forEach(([t0, a, br], i) => { const x = (t - t0) / .42, r = .05 * Math.exp(3.4 * x);
        Un.uSt.value[i].set(Math.cos(a) * r, Math.sin(a) * r, .006 + .05 * x * x, x > 0 && x < 1 ? br * Math.sin(Math.PI * Math.pow(x, .7)) : 0); });
      Un.uGal.value = t < U.STOP ? ss((t - U.GAL0 + .42) / .42) * (1 - .45 * ss((t - U.CUT + .26) / .21)) * (1 - ss((t - U.STOP + .30) / .24)) : 0;
      Un.uGS.value = Math.min(1,lay.asp)*(.217+.058*ss((t-U.GAL0+.2)/.55)+1.26*ss((t-U.CUT+.32)/.38));
      // The galaxy spreads out below ✻; in the last moments the warp swings onto its core, so the core lands dead centre where the hole opens
      Un.uGY.value = -.19 * (1 - ss((t - U.CUT + .36) / .3));
      // The crossing only lights the near, optically thick gas.
      Un.uRake.value.set(.083-.206*ss((sec-103.46)/1.42),
        ss((sec-102.82)/.74)*(1-ss((sec-104.47)/.84)));
      Un.uCool.value = ss((t - U.FALL0) / (U.FREEZE - U.FALL0));
      Un.uTau.value = tauAt(t); Un.uSpin.value = lay.sb[3] < 0 ? -1 : 1;
      toLocal([camera.position.x, camera.position.y, camera.position.z], cp);
      Un.uBHc.value.set(cp[0], cp[1], cp[2]);
      if (warp.visible) {
        const w = warp.material.uniforms;
        w.uRes.value.copy(v2); w.uS.value = VMAX * sAt(t); w.uLen.value = VMAX * v * .027 + 20;
        w.uK.value = ss((t - U.WARP0 + .02) / .1)*(1-.76*galSlow(t)); w.uHole.value = holeAt(t);
      }
      // Sparks: boost small points during warp so distant ✻ isn't drowned by streaks; redshift near the black hole as time slows
      const su = sparkMat.uniforms;
      su.uPx.value = v2.y / 2 / half; su.uT.value = tauAt(t);
      // Boost fades before the stop so the ✻ lands on the hard cut at the same brightness it hovers at
      // The boost starts on the journey out, not at warp: after ignition the far ✻'s sparks were specks no brighter than the stars around it, so on a phone it all but vanished over Earth and the Moon
      // ...and again while the bright disk swells in behind ✻ (its thin gold got lost against the band), easing off as the fall begins and the sparks stretch into threads
      su.uBoost.value = Math.max(Math.max(.53 * ss((t - U.IGN1 + .05) / .3), .93 * v) * (1 - ss((t - U.STOP + .25) / .25)),
        .4 * ss((t - U.APP0 - .2) / .4) * (1 - ss((t - U.FALL0) / .35)));
      su.uRecall.value.set(...lay.end,elapsed(t)-105.79);
      su.uFront.value.set(holeAt(t),v2.x/v2.y);
      su.uTail.value = v * ss((t - U.WARP0 - .03) / .12) * (1 - ss((t - U.STOP + .28) / .22));
      su.uSub.value = ss((t - U.FALL0) / .3);
      su.uRed.value = .9 * ss((t - U.FALL0) / .2);   // per-spark redness (aHeat) is set in main.js: tips first, heart last
    },
  };
}
