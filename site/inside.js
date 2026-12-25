// The back of the screen. The three streams of light gather into a cursor in the hole's shadow; the lens falls toward it and it turns out
// to be a lit pane: the visitor's own terminal, seen from behind, its lettering reversed. The cracks of their first two knocks are still
// where they made them. Gold runs in and mends them, three small figures stand against the glass, and it is they who knock.
// Everything is laid out in CSS pixels on a pane W x H that fills the frame exactly when the lens arrives, so a tap lands where it looks.
import * as THREE from 'three';
import { sprites, ink } from './guides.js';
import { elapsed, INSIDE } from './clock.js';
import { createOthers } from './others.js';

// Where the visitor's pointer is, −1..1 (set by main.js)
export const you = { x: 0, y: 0, on: false, mouse: false, px: 0, py: 0, z: 0, lx: 0, ly: 0, at: 0 };
const ss = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const mix = (a, b, k) => a + (b - a) * k;
const lin = hex => new THREE.Color(hex);
const FAR = 56;   // how many times farther than its resting place the pane starts: about the height of the cursor
// Eyes are holes: from behind, daylight shines through them. [row, left column, right column], two cells tall
const EYES = [[2, 3, 10], [3, 4, 9], [3, 4, 9]];

// What stands outside: a room at night, one lamp behind them, and whoever is looking in. Their face is lit by this very screen
const OUTSIDE = `
uniform sampler2D uBust; uniform vec2 uWH; uniform float uTime, uLit, uNear; uniform vec3 uYou; uniform vec2 uLook; uniform vec3 uHour, uLamp;   // uHour: how much night, daylight and low sun there is at this hour; uLamp: colour of the light behind them
// Along a tapering limb: x how far outside it, y how far along (0..1)
vec2 limb(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 d = b - a; float k = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return vec2(length(p - a - d * k) - mix(ra, rb, k), k); }
float sm(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float blob(vec2 q, vec2 r){ q /= r; return exp(-dot(q, q)); }
float gHand = 0.;
vec3 outside(vec2 p){
  float wide = smoothstep(.8, 1.4, uWH.x / uWH.y), s = mix(min(uWH.x * .84, uWH.y * .46), uWH.y * .92, wide);
  vec2 seat = mix(vec2(-.17 * uWH.x, .035 * uWH.y), vec2(-.325 * uWH.x, .035 * uWH.y), wide);
  // Their head goes where your pointer goes: it is you, after all
  seat += uLook * vec2(.05, .02) * s;
  float sway = sin(uTime * .47) - uLook.x * 1.6, breath = sin(uTime * 1.25);
  vec2 q = (p - seat) / s;
  vec3 c = vec3(.0022, .0055, .008) + vec3(.008, .015, .021) * exp(-dot(q, q) * .8);
  // The lamp over their shoulder, and a few lights farther back, all out of focus
  vec2 l = q - vec2(-.33, .30); float ld = dot(l, l);
  c += (vec3(.52, .25, .085) * exp(-ld * 13.) + vec3(.15, .072, .026) * exp(-ld * 2.6)) * uHour.x;
  if (uHour.x < 1.) {
    // By day nobody has a lamp on: there is a window there instead, with whatever the sky is doing at this hour
    vec2 w = q - vec2(-.36, .27), a = abs(w) - vec2(.215, .27); float pane = (1. - smoothstep(-.028, .028, a.x)) * (1. - smoothstep(-.028, .028, a.y)), bar = smoothstep(.006, .026, abs(w.x + .01)) * (.25 + .75 * smoothstep(.006, .026, abs(w.y - .02)));
    float up = smoothstep(-.27, .27, w.y), cloud = .5 + .5 * sin(w.x * 13. + 2. * sin(w.y * 9.) + uTime * .05) * sin(w.y * 17. + w.x * 5.);
    vec3 day = mix(vec3(.50, .60, .66), vec3(.24, .42, .64), up) + .10 * cloud, low = mix(vec3(.92, .44, .16), vec3(.36, .22, .36), up) + vec3(.9, .5, .2) * exp(-dot(w + vec2(-.05, .16), w + vec2(-.05, .16)) * 60.);
    vec3 sky = day * uHour.y + low * uHour.z;
    c += sky * pane * bar * .72 + (vec3(.13, .165, .19) * uHour.y + vec3(.20, .095, .045) * uHour.z) * exp(-ld * 1.5) * (1. - .5 * pane) + vec3(.022, .029, .034) * uHour.y;
  }
  for (int i = 0; i < 6; i++) { float f = float(i); vec2 at = vec2(-.62 + .31 * f + .08 * sin(f * 5.1), .06 + .24 * sin(f * 2.3 + 1.));
    float r = .030 + .012 * sin(f * 3.7), d = length(q - at); c += mix(vec3(.10, .045, .014), vec3(.02, .05, .07), step(.5, fract(f * .37))) * (1. - smoothstep(r * .82, r, d)) * (.55 + .45 * d / r) * mix(.10, 1., uHour.x); }
  // They lean in while they wait
  float near = mix(1., 1.2, uNear);
  vec2 h = (q - vec2(.012 * sway, .02 * uNear)) / near; float tip = .035 * sway + .05 * uNear; h -= vec2(0., -.2); h = mat2(cos(tip), sin(tip), -sin(tip), cos(tip)) * h; h += vec2(0., -.2);
  vec2 g = q / mix(1., 1.1, uNear) + vec2(0., .012 * breath * .4);
  // Baked by go/behind-notes/render/you.c: combed hair, ears, a face that is never quite lit, a soft jumper. The head tips and leans, the shoulders only breathe.
  // Red: the lamp behind them, green: the light of this screen, blue: where they are
  vec2 at = (mix(g, h, smoothstep(-.37, -.24, h.y)) - vec2(-.62, -.80)) / 1.24; at.y = max(at.y, .004);
  // The lens is on the glass: what is cracked and written on it is sharp, whoever sits behind it is soft
  vec3 Y = vec3(0.); if (at.x > 0. && at.x < 1. && at.y < 1.) { float tot = 0.; for (int j = 0; j < 12; j++) { float a = float(j) * 2.4, k = sqrt((float(j) + .5) / 12.); vec3 y = textureLod(uBust, at + .0125 * k * vec2(cos(a), sin(a)), 2.).rgb; y.rg *= y.rg; Y += y; tot += 1.; } Y /= tot; }
  vec2 f_ = h - vec2(.004 * uLook.x, 0.); float inFace = smoothstep(-.30, -.20, h.y) * smoothstep(.30, .16, length(h * vec2(1.35, 1.)));
  // They blink now and then; in each open eye there is a wet speck of the screen, and it follows what they follow
  float bt = mod(uTime, 4.7), lid = 1. - smoothstep(0., .06, bt) * (1. - smoothstep(.10, .20, bt));
  vec2 eye = vec2(abs(f_.x) - .0605, f_.y - .003); float open_ = .55 * blob(eye, vec2(.034, .019));
  Y.g = mix(Y.g, .30 - .20 * blob(eye + vec2(0., .010), vec2(.030, .0035)), min(open_ * 1.5, 1.) * (1. - lid));
  // The screen reaches the face from below and from the side the cracks are on, and stops short of telling who it is
  float reach = mix(1., .20 + .72 * smoothstep(-.14, .19, h.x - .40 * h.y - .02), inFace);
  vec3 in_ = vec3(.0012, .0022, .0030) + vec3(.030, .062, .076) * Y.g * reach * mix(.5, 1., uNear) * smoothstep(-1., -.35, g.y);
  c = mix(c, in_ * Y.b, Y.b) + uLamp * Y.r * 1.15 * smoothstep(-.95, -.40, g.y);
  vec2 glint = eye - vec2((f_.x < 0. ? .0035 : -.0025) + .004 * uLook.x * (f_.x < 0. ? -1. : 1.), .0025 + .002 * uLook.y);
  c += vec3(.040, .090, .100) * blob(glint, vec2(.0072, .0068)) * lid * mix(.5, 1., uNear);
  // Your hand, from this side of the glass: the fingertip is sharp where it nearly touches, the arm behind it soft
  if (uYou.z > .004) {
    vec2 f = p / s, t = uYou.xy / s, e0 = (seat + vec2(mix(.40, .52, wide) + .12 * uLook.x, -.66) * s) / s, w = normalize(e0 - t), n = vec2(-w.y, w.x);
    // Index finger out, three curled under it, the thumb across; then the wrist and a sleeve
    vec2 k0 = t + w * .078 + n * .003, k1 = t + w * .150 + n * .010, e1 = mix(k1, e0, 1.25);
    float finger = min(limb(f, t + w * .015, k0, .0150, .0175).x, limb(f, k0, k1, .0180, .0215).x);
    vec2 h0 = k1 + w * .052 - n * .020; float palm = limb(f, h0, h0 + w * .055 + n * .006, .050, .044).x;
    float c1 = limb(f, k1 - n * .034 - w * .006, k1 - n * .030 + w * .040, .0185, .020).x, c2 = limb(f, k1 - n * .066 + w * .008, k1 - n * .058 + w * .050, .0180, .019).x, c3 = limb(f, k1 - n * .092 + w * .028, k1 - n * .080 + w * .064, .0155, .017).x;
    float curl = min(c1, min(c2, c3)), thumb = min(limb(f, k1 + n * .034 + w * .012, k1 + n * .024 + w * .062, .0145, .020).x, limb(f, k1 + n * .034 + w * .012, k1 + n * .002 - w * .012, .0140, .0125).x);
    vec2 arm = limb(f, h0 + w * .05 + n * .004, h0 + w * .15 + n * .010, .034, .036), sleeve = limb(f, h0 + w * .16 + n * .010, e1, .050, .085);
    float hand = sm(sm(finger, palm, .016), min(curl, thumb), .004), d2 = min(sm(hand, arm.x, .030), sleeve.x), away = clamp(dot(f - t, w), 0., .8);
    float soft = .0016 + .030 * away * away + .002 * away + .05 * (1. - uYou.z), dk = (1. - smoothstep(-soft, soft, d2)) * uYou.z, rimW = soft * .55 + .0016;
    // The screen shines on the side we see: roundest at the middle of each finger, falling off down the arm
    float seam = min(min(abs(c1 - c2), abs(c2 - c3)), min(abs(finger - c1), abs(thumb - palm))), inner = min(min(finger, thumb), min(curl, sm(palm, arm.x, .03)));
    float round_ = smoothstep(.002, -.013, inner), crease = .45 + .55 * smoothstep(.0, .005, seam), cloth = smoothstep(.003, -.003, sleeve.x);
    vec3 skin = vec3(.006, .010, .013) + (vec3(.10, .20, .22) + vec3(.16, .095, .055)) * 1.25 * exp(-away * 4.2) * (.12 + .88 * round_) * crease * (1. - .82 * cloth);
    c = mix(c, skin, dk); gHand = dk;
    c += (uLamp * smoothstep(.02, -.035, dot(f - t, n)) * .62 + vec3(.06, .17, .20) * exp(-away * 7.)) * exp(-pow((d2 + .002) / rimW, 2.)) * uYou.z * mix(.5, 1., exp(-away * 3.));
  }
  return c * uLit;
}`;
const PANE_VS = `
varying vec2 vP; varying vec3 vView; varying vec3 vN;
void main(){ vP = position.xy; vec4 mv = modelViewMatrix * vec4(position, 1.); vView = -mv.xyz; vN = normalMatrix * vec3(0., 0., 1.); gl_Position = projectionMatrix * mv; }`;
const PANE_FS = `
uniform sampler2D uTerm, uGold; uniform vec2 uTexel, uScar; uniform vec3 uTap; uniform vec4 uHits[3];
uniform float uGone, uDpr, uCursor, uFill, uKnock, uHush, uR, uEdge;
varying vec2 vP; varying vec3 vView; varying vec3 vN;
${OUTSIDE}
float hgt(vec2 uv){ return texture2D(uGold, uv).r; }
void main(){
  // Seen from behind: the left of the terminal is on the right
  vec2 uv = vec2(.5 - vP.x / uWH.x, .5 + vP.y / uWH.y);
  // The sheet is broken: every piece sits at its own slight angle and bends what is behind it a little differently
  vec3 G = texture2D(uGold, uv).rgb; vec2 lean = (G.gb - .5) * 2.; float gone = smoothstep(.12, .02, max(G.g, G.b)) * smoothstep(0., .02, uGone);
  lean *= 1. - gone;
  vec3 term = texture2D(uTerm, uv + lean * vec2(-9., 9.) / uWH).rgb * (1. - gone);
  float peak = max(term.r, max(term.g, term.b));
  float text = smoothstep(.085, .24, peak);
  // The bottom line belongs to what they are about to say
  float foot = uWH.y * .5 + vP.y;
  float mute = mix(1., smoothstep(78., 112., foot), uHush);
  text *= mute; term *= mix(.03, 1., mute);
  vec3 V = normalize(vView), N0 = normalize(vN);
  vec3 col = outside(vP + lean * min(uWH.x, uWH.y) * .05);
  // Pieces turned toward the lamp pass its light on, the others go dim; a few catch the dark room's one bright thing, the ring behind us
  float turn = dot(lean, normalize(vec2(-.7, .6)));
  col *= 1. + 1.1 * turn; col += vec3(.30, .155, .062) * pow(max(turn, 0.), 1.6) * .75 * uLit + vec3(.03, .055, .066) * max(-turn, 0.) * uLit;
  col += mix(uLamp, vec3(1.), .25) * gone * .85 * uLit;
  float wave = .5 + .5 * sin(vP.x * .021 + 1.7 * sin(vP.y * .013 + uTime * .23) + uTime * .31);
  col += term * (.5 + .3 * wave) * (1. - text) * (1. - .82 * gHand) * uLit;
  col = mix(col, term * 1.05, text * uLit);
  // Reflection of the room behind the lens: the ring they came from, very faint
  float fres = pow(1. - clamp(dot(V, N0), 0., 1.), 3.);
  col += vec3(.5, .24, .1) * fres * .5;
  // The cracks. First raw slits of daylight; then gold runs in from the edge of the screen and sets flush in the glass, the front still molten
  float h = G.r, r = length(vP - uScar);
  float vein = smoothstep(.30, .62, h);
  float front = r - uR * (1.08 - 1.16 * uFill) + 14. * sin(vP.x * .05 + vP.y * .037);
  float set = smoothstep(-6., 10., front);
  // The lip of each crack: one side takes the light, the other keeps it out. This is what sinks the seam into the sheet
  vec2 o = uTexel * uDpr; float lip = hgt(uv + vec2(-o.x, o.y)) - hgt(uv + vec2(o.x, -o.y));
  float hair = smoothstep(.05, .2, h) * (1. - vein);
  col *= 1. - .45 * max(-lip, 0.) - .3 * hair;
  col += vec3(.42, .60, .66) * (max(lip, 0.) * .15 + hair * .035) * uLit;
  vec3 F = vec3(1., .53, .13);
  // Flush metal: nearly dark until something is there to reflect. The lamp slides along it as the lens and the room move
  float sweep = dot(vP - uScar, vec2(.83, -.56)) / uR;
  float gl = exp(-pow((sweep - .55 * sin(uTime * .33) - V.x * .8) * 4.2, 2.));
  float grain = .5 + .5 * sin(vP.x * .37 + 2.1 * sin(vP.y * .29) + 1.3 * sin(vP.x * .13 - vP.y * .21)), bit = .5 + .5 * sin(vP.x * .11 + 3. * sin(vP.y * .083) + uTime * .5);
  vec3 gold = F * (.20 + .30 * bit) + mix(F, vec3(1., .9, .7), .45) * (gl * (.3 + .7 * grain) * 1.25 + pow(bit, 8.) * .7 * smoothstep(.35, .8, grain));
  gold += vec3(1., .33, .05) * 1.9 * exp(-max(front, 0.) / 24.) * step(uFill, .999);
  // Every knock from inside runs out along the gold
  float ring = 0., press = 0.;
  if (uKnock > 0. && uKnock < 1.4) {
    for (int i = 0; i < 3; i++) {
      float d = length(vP - uHits[i].xy), a = d - uKnock * 1150.;
      ring = max(ring, exp(-a * a / 2600.) * exp(-uKnock * 2.6));
      press = max(press, exp(-d * d / 900.) * exp(-uKnock * 6.));
    }
    ring = max(ring, .8 * exp(-pow(r - uKnock * 1150., 2.) / 2600.) * exp(-uKnock * 2.6));
  }
  gold += vec3(1., .72, .36) * ring * 1.5 + F * exp(-uKnock * 2.4) * step(0., uKnock) * .45 * exp(-r / 220.);
  vec3 slit = vec3(.62, .9, 1.) * 1.1 * uLit;
  col = mix(col, mix(slit, gold, set), vein * mix(.7, 1., set));
  col += slit * smoothstep(.03, .3, h) * .22 * (1. - set);
  // Gold throws a little of its light on the glass beside it
  col += F * smoothstep(.0, .3, h) * (1. - vein) * set * (.05 + .5 * ring);
  col += vec3(1., .82, .58) * (ring * .055 + press * .5);
  // The visitor's finger, from the other side
  float td = length(vP - uTap.xy);
  col += uTap.z * (vec3(1., .93, .82) * .9 * exp(-td * td / 260.) + vec3(1., .72, .42) * .2 * exp(-td / 58.));
  // Polished edge of the sheet
  vec2 e = uWH * .5 - abs(vP); float ed = min(e.x, e.y);
  col += vec3(.7, .93, 1.) * (exp(-ed * ed / 5.) * .8 + exp(-ed / 9.) * .12) * uLit * uEdge;
  col = mix(vec3(.97, .28, .092), col, uCursor);
  gl_FragColor = vec4(col, 1.);
}`;
const GLOW_FS = `
uniform vec2 uHalf; uniform float uAmt; uniform vec3 uTint;
varying vec2 vP;
void main(){
  vec2 d = max(abs(vP) - uHalf, 0.); float r = length(d) / uHalf.y;
  gl_FragColor = vec4(uTint * uAmt * (exp(-r * 9.) * .22 + exp(-r * 3.) * .075) * smoothstep(2., .1, r), 1.);
}`;
// Light falling into the dark through the pane: thin slices of it, each a little wider and fainter than the last
const BEAM_VS = `
attribute float aSlice; uniform vec2 uHalf; varying vec2 vQ; varying float vS;
void main(){ vS = aSlice; vQ = position.xy; float k = 1. + .42 * aSlice; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * uHalf * k * 1.25, aSlice * uHalf.y * 2.1, 1.); }`;
const BEAM_FS = `
uniform vec2 uHalf; uniform float uAmt, uTime; uniform vec4 uFig[3];
varying vec2 vQ; varying float vS;
void main(){
  float soft = .05 + .4 * vS; vec2 q = abs(vQ * 1.25);
  float box = (1. - smoothstep(1. - soft, 1. + soft * .6, q.x)) * (1. - smoothstep(1. - soft, 1. + soft * .6, q.y));
  vec2 p = vQ * 1.25 * uHalf; float shade = 1.;
  for (int i = 0; i < 3; i++) { vec2 d = abs(p - uFig[i].xy) - uFig[i].zw; float b = 6. + 60. * vS; shade *= 1. - (.95 - .55 * vS) * (1. - smoothstep(-b, b, max(d.x, d.y))); }
  float haze = .72 + .28 * sin(p.x * .017 + 2. * sin(p.y * .011 + vS * 4.) + uTime * .2 + vS * 9.);
  gl_FragColor = vec4(vec3(.42, .60, .66) * box * shade * haze * uAmt * pow(1. - vS, 1.6), 1.);
}`;
const DUST_VS = `
attribute vec4 aRnd; uniform vec2 uHalf; uniform float uTime, uPx, uAmt; varying float vA;
void main(){
  vec3 p = position; p.y = mod(p.y + uTime * (.006 + .012 * aRnd.x), 2.) - 1.;
  p.x += .03 * sin(uTime * .3 * aRnd.y + aRnd.z * 6.28);
  p *= vec3(uHalf * 1.15, uHalf.y * 1.5);
  vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uPx * (1.1 + 2.6 * aRnd.w * aRnd.w) / -mv.z, 1., 14.);
  vA = uAmt * (.25 + .75 * pow(.5 + .5 * sin(uTime * (.6 + aRnd.x) + aRnd.y * 40.), 3.)) * (1. - .6 * position.z);
}`;
const DUST_FS = `varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.78, .92, 1.) * .55 * vA * smoothstep(.5, .08, d), 1.); }`;
const FIG_VS = `
attribute vec2 aUv; attribute vec4 aOpen; varying vec2 vUv; varying vec4 vOpen; varying vec3 vN; varying vec3 vW;
void main(){ vUv = aUv; vOpen = aOpen; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
// They stand against the light: what faces the pane is bright, what faces us is nearly dark, and light creeps round every open edge
const FIG_FS = `
uniform vec3 uInk; uniform vec3 uToPane; uniform float uLit, uWarm, uFlash;
varying vec2 vUv; varying vec4 vOpen; varying vec3 vN; varying vec3 vW;
void main(){
  float f = dot(normalize(vN), uToPane), e = .5 + .5 * f; e = e * e * 1.5;
  vec4 d = vec4(vUv.x, 1. - vUv.x, vUv.y, 1. - vUv.y);
  vec4 wrap = vOpen * exp(-d * 4.2);
  float rim = min(1.2, wrap.x + wrap.y + wrap.z + wrap.w) * smoothstep(-1., -.2, -abs(f + 1.) );
  vec3 day = vec3(.78, .95, 1.);
  vec3 c = uInk * day * e * uLit * (1. + uFlash);
  c += uInk * rim * (.62 + 1.3 * uFlash) * uLit;
  c += uInk * vec3(1., .8, .62) * (.05 + .035 * vN.y) * uWarm;
  float seam = min(min(d.x, d.y), min(d.z, d.w));
  c *= .86 + .14 * smoothstep(0., .07, seam);
  gl_FragColor = vec4(c, 1.);
}`;

function figure(rows, eyes, colour) {
  const solid = (c, r) => rows[r]?.[c] === '#' && !((r === eyes[0] || r === eyes[0] + 1) && (c === eyes[1] || c === eyes[2]));
  const pos = [], nor = [], uv = [], open = [], DEEP = 3;
  const face = (a, b, c, d, n, o) => { for (const [p, u] of [[a, [0, 0]], [b, [1, 0]], [c, [1, 1]], [a, [0, 0]], [c, [1, 1]], [d, [0, 1]]]) { pos.push(...p); nor.push(...n); uv.push(...u); open.push(...o); } };
  const none = [0, 0, 0, 0];
  rows.forEach((line, r) => { for (let c = 0; c < line.length; c++) {
    if (!solid(c, r)) continue;
    const x = c - 7, y = 4 - r - .5, X = x + 1, Y = y + 1, L = !solid(c - 1, r), R = !solid(c + 1, r), U = !solid(c, r - 1), B = !solid(c, r + 1);
    const o = [L, R, B, U].map(Number);
    face([x, y, DEEP], [X, y, DEEP], [X, Y, DEEP], [x, Y, DEEP], [0, 0, 1], o);
    face([X, y, 0], [x, y, 0], [x, Y, 0], [X, Y, 0], [0, 0, -1], [o[1], o[0], o[2], o[3]]);
    for (let z = 0; z < DEEP; z++) {
      if (L) face([x, y, z], [x, y, z + 1], [x, Y, z + 1], [x, Y, z], [-1, 0, 0], none);
      if (R) face([X, y, z + 1], [X, y, z], [X, Y, z], [X, Y, z + 1], [1, 0, 0], none);
      if (U) face([x, Y, z + 1], [X, Y, z + 1], [X, Y, z], [x, Y, z], [0, 1, 0], none);
      if (B) face([x, y, z], [X, y, z], [X, y, z + 1], [x, y, z + 1], [0, -1, 0], none);
    }
  } });
  const g = new THREE.BufferGeometry();
  [['position', pos, 3], ['normal', nor, 3], ['aUv', uv, 2], ['aOpen', open, 4]].forEach(([n, a, k]) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: FIG_VS, fragmentShader: FIG_FS,
    uniforms: { uInk: { value: lin(colour) }, uToPane: { value: new THREE.Vector3(0, 0, -1) }, uLit: { value: 1 }, uWarm: { value: 1 }, uFlash: { value: 0 } } }));
  m.frustumCulled = false; return m;
}

export function createInside() {
  const scene = new THREE.Scene(), room = new THREE.Group(); scene.add(room);
  const camera = new THREE.PerspectiveCamera(40, 1, 2, 2e5);
  const WH = { value: new THREE.Vector2(1, 1) }, HALF = { value: new THREE.Vector2(1, 1) }, TIME = { value: 0 }, LIT = { value: 0 };
  const goldCanvas = document.createElement('canvas');
  let goldTex = new THREE.CanvasTexture(goldCanvas), goldKey = null;
  // Their room at any hour of the day: ?hour=11 has a window with daylight in it, ?hour=18.2 a low sun. It touches the ending, so until the author says yes it is always night here;
  // to follow the visitor's own clock put new Date().getHours() + new Date().getMinutes() / 60 in place of 22
  const qs = new URLSearchParams(location.search), hr = qs.has('hour') ? +qs.get('hour') || 0 : 22;
  const light = ss((hr - 5.7) / .9) * (1 - ss((hr - 18.6) / .9)), low = light * Math.max(1 - ss((hr - 6.9) / 1.3), ss((hr - 16.6) / 1.2)), hour = new THREE.Vector3(1 - light, light - low, low);
  const lamp = new THREE.Vector3(1, .54, .21).multiplyScalar(hour.x).add(new THREE.Vector3(.66, .82, .96).multiplyScalar(hour.y)).add(new THREE.Vector3(1, .47, .24).multiplyScalar(hour.z));
  const bust = new THREE.TextureLoader().load(new URL('./you.webp', import.meta.url).href);
  const U = { uBust: { value: bust }, uHour: { value: hour }, uLamp: { value: lamp }, uWH: WH, uTime: TIME, uLit: LIT, uNear: { value: 0 }, uYou: { value: new THREE.Vector3() }, uLook: { value: new THREE.Vector2() }, uTerm: { value: null }, uGold: { value: goldTex }, uTexel: { value: new THREE.Vector2(1, 1) },
    uScar: { value: new THREE.Vector2() }, uTap: { value: new THREE.Vector3() }, uHits: { value: [0, 1, 2].map(() => new THREE.Vector4()) },
    uGone: { value: 0 }, uDpr: { value: 1 }, uCursor: { value: 0 }, uFill: { value: 0 }, uKnock: { value: -1 }, uHush: { value: 0 }, uEdge: { value: 1 }, uR: { value: 1 } };
  const unit = new THREE.PlaneGeometry(1, 1);
  const add = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false };
  const glow = new THREE.Mesh(unit, new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: GLOW_FS, uniforms: { uHalf: HALF, uAmt: { value: 0 }, uTint: { value: new THREE.Color(.42, .56, .6) } }, ...add }));
  const pane = new THREE.Mesh(unit, new THREE.ShaderMaterial({ vertexShader: PANE_VS, fragmentShader: PANE_FS, uniforms: U }));
  const SL = 22, bg = new THREE.InstancedBufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  bg.setAttribute('aSlice', new THREE.InstancedBufferAttribute(Float32Array.from({ length: SL }, (_, i) => (i + .5) / SL), 1)); bg.instanceCount = SL;
  const FIGS = { value: [0, 1, 2].map(() => new THREE.Vector4()) };
  const beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({ vertexShader: BEAM_VS, fragmentShader: BEAM_FS, uniforms: { uHalf: HALF, uTime: TIME, uAmt: { value: 0 }, uFig: FIGS }, ...add }));
  const ND = 320, dg = new THREE.BufferGeometry(), dp = new Float32Array(ND * 3), dr = new Float32Array(ND * 4);
  for (let i = 0; i < ND; i++) { const h = k => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
    dp.set([h(1) * 2 - 1, h(2) * 2 - 1, h(3)], i * 3); dr.set([h(4), h(5), h(6), h(7)], i * 4); }
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aRnd', new THREE.BufferAttribute(dr, 4));
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({ vertexShader: DUST_VS, fragmentShader: DUST_FS, uniforms: { uHalf: HALF, uTime: TIME, uPx: { value: 1 }, uAmt: { value: 0 } }, ...add }));
  const others = createOthers(unit); let othersKey = ''; room.add(others);
  const figs = sprites.map((rows, i) => figure(rows, EYES[i], ink[i]));
  glow.renderOrder = 0; pane.renderOrder = 1; figs.forEach(f => { f.renderOrder = 2; }); beam.renderOrder = 3; dust.renderOrder = 4;
  [glow, pane, beam, dust].forEach(m => { m.frustumCulled = false; }); room.add(glow, pane, beam, dust, ...figs);

  let W = 1, H = 1, D = 1, dpr = 1, scar = [0, 0], home = [], cell = 6;
  const v = new THREE.Vector3(), lay = { zoom: 1, at: [0, 0], cover: false };
  // The visitor's own cracks, drawn once. Red: how much gold. Green and blue: which way each piece of glass leans (both zero: the piece is gone)
  function drawGold(o, second) {
    const { shards, crackEdge } = o, CHIP = Math.max(15, Math.min(W, H) * .055), F = o.first;
    const k = Math.min(dpr, 2), cw = Math.round(W * k), ch = Math.round(H * k), rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    goldCanvas.width = cw; goldCanvas.height = ch;
    const c = goldCanvas.getContext('2d'); c.fillStyle = 'rgb(0,128,128)'; c.fillRect(0, 0, cw, ch);
    c.setTransform(k, 0, 0, k, cw / 2, ch / 2); c.lineCap = 'round'; c.lineJoin = 'round';
    const tone = (x, y) => `rgb(0,${Math.round(128 + 127 * Math.max(-.86, Math.min(1, x)))},${Math.round(128 + 127 * Math.max(-.86, Math.min(1, y)))})`;
    const shape = pts => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
    let n = 0;
    for (const s of shards) { if (s.school) continue; n++;
      const d = Math.hypot(s.cx - F[0], s.cy - F[1]), amp = .10 + .62 * Math.exp(-d / 95), a = rnd(n, 1) * 6.283;
      c.fillStyle = c.strokeStyle = tone(Math.cos(a) * amp, Math.sin(a) * amp); c.lineWidth = .8; shape(s.srcR.map(([x, y]) => [s.cx + x, -s.cy - y])); c.fill(); c.stroke(); }
    // Where a knuckle landed the glass is crumbs: small pieces at every angle, some missing, gold only in the joints between them
    const seg = [], crumbs = (cx, cy, R, salt) => {
      const rings = [0, .2, .42, .68, 1], cnt = [1, 5, 8, 12, 15], pt = (j, i) => { const m = cnt[j], w = ((i % m) + m) % m, a = (w + .5 * (j % 2) + .55 * (rnd(w + salt, j) - .5)) / m * 6.283, q = R * rings[j] * (1 + .3 * (rnd(w + salt, j + 9) - .5)); return [cx + q * Math.cos(a), cy + q * Math.sin(a), a]; };
      const near = (j, a) => { let b = 0, e = 9; for (let i = 0; i < cnt[j]; i++) { const d = Math.abs(Math.atan2(Math.sin(pt(j, i)[2] - a), Math.cos(pt(j, i)[2] - a))); if (d < e) { e = d; b = i; } } return b; };
      for (let j = 1; j < 5; j++) for (let i = 0; i < cnt[j]; i++) {
        const A = pt(j, i), B = pt(j, i + 1), ia = j > 1 ? near(j - 1, A[2]) : 0, ib = j > 1 ? near(j - 1, B[2]) : 0, P = j > 1 ? pt(j - 1, ia) : [cx, cy], Q = j > 1 ? pt(j - 1, ib) : [cx, cy];
        const g = rnd(i + salt, j + 20), a = rnd(i, j + 30 + salt) * 6.283, amp = .45 + .5 * rnd(i, j + 40);
        c.fillStyle = c.strokeStyle = g < .2 && j < 4 ? 'rgb(0,0,0)' : tone(Math.cos(a) * amp, Math.sin(a) * amp); c.lineWidth = .4; shape([A, B, Q, P]); c.fill(); c.stroke();
        const w = .34 + .5 * rnd(i, j + 50); if (j < 4) seg.push([A[0], A[1], B[0], B[1], w, true, w * .8]); seg.push([P[0], P[1], A[0], A[1], w, true, w]); } };
    crumbs(F[0], -F[1], CHIP, 0); if (second) crumbs(second[0], -second[1], CHIP * .5, 5);
    const seen = new Set();
    for (const s of shards) { if (s.school) continue;
      s.srcR.forEach(([ax, ay], i) => { const [bx, by] = s.srcR[(i + 1) % s.srcR.length], x0 = s.cx + ax, y0 = s.cy + ay, x1 = s.cx + bx, y1 = s.cy + by;
        const id = Math.round((x0 + x1) * 2) + ',' + Math.round((y0 + y1) * 2); if (seen.has(id)) return; seen.add(id);
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, r = Math.hypot(mx - F[0], my - F[1]); if (r < CHIP * .92) return;
        const [, lum] = crackEdge(mx, my, x1 - x0, y1 - y0); if (lum < .075) return;
        // The three main cracks carry gold to the edge of the screen. Of the rest, some took it part of the way and most stay as hairlines: a mend, not a web
        const across = Math.abs((mx - F[0]) * (x1 - x0) + (my - F[1]) * (y1 - y0)) / (r * Math.hypot(x1 - x0, y1 - y0) || 1) < .8;
        const spoke = Math.floor((Math.atan2(my - F[1], mx - F[0]) + Math.PI) * 17 / 6.2832), luck = rnd(across ? spoke * 7 + Math.round(Math.log(r) * 3.4) : spoke, 3);
        const reach = CHIP * (2.1 + 3.4 * luck) + (luck > .7 ? (luck - .7) * .9 * Math.min(o.W, o.H) : 0), main = !across && lum > 1.45 * (.35 + .65 * Math.exp(-r / 600)), pour = main || (across ? luck < .3 && r < CHIP * 1.7 : r < reach);
        const thick = q => main ? .5 + 1. * Math.exp(-q / 150) : across ? .42 : .1 + 1.05 * Math.max(0, 1 - q / reach);
        seg.push([x0, -y0, x1, -y1, thick(Math.hypot(x0 - F[0], y0 - F[1])), pour, thick(Math.hypot(x1 - F[0], y1 - F[1]))]); }); }
    c.globalCompositeOperation = 'lighten';
    c.strokeStyle = 'rgb(46,0,0)'; for (const [x0, y0, x1, y1, , pour] of seg) if (!pour) { c.lineWidth = .8; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
    // A thinning vein also fades, so it ends as the crack it came from
    for (const [pad, t] of [[1.5, 40], [.7, 110], [0, 255]]) {
      for (const [x0, y0, x1, y1, w, pour, w2] of seg) { if (!pour) continue;
        const g = q => `rgb(${Math.round(Math.max(Math.min(t, 46), t * Math.min(1, .1 + 1.7 * q)))},0,0)`; if (Math.abs(w - w2) > .04) { const G = c.createLinearGradient(x0, y0, x1, y1); G.addColorStop(0, g(w)); G.addColorStop(1, g(w2)); c.fillStyle = G; } else c.fillStyle = g((w + w2) / 2);
        const l = Math.hypot(x1 - x0, y1 - y0) || 1, a = Math.max(.12, w * .5) + pad * Math.min(1, w), b = Math.max(.12, w2 * .5) + pad * Math.min(1, w2), nx = -(y1 - y0) / l, ny = (x1 - x0) / l, th = Math.atan2(ny, nx);
        c.beginPath(); c.arc(x0, y0, a, th, th + Math.PI); c.lineTo(x1 - nx * b, y1 - ny * b); c.arc(x1, y1, b, th + Math.PI, th + Math.PI * 2); c.closePath(); c.fill(); } }
    c.globalCompositeOperation = 'source-over';
    goldTex.dispose(); goldTex = new THREE.CanvasTexture(goldCanvas); goldTex.anisotropy = 4;
    U.uGold.value = goldTex; U.uTexel.value.set(1 / cw, 1 / ch); U.uDpr.value = k; U.uGone.value = 1;
  }
  let mir = null;
  return {
    scene, camera, lay, U,
    // The same person in the same chair, as the dark glass shows them to themselves when it first cracks: left and right the other way round from in here
    mirror(renderer, w, h) {
      if (!mir) { const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        mir = { cam, wh: new THREE.Vector2(), rt: new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false }), key: '', scene: new THREE.Scene() };
        mir.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
          fragmentShader: OUTSIDE + 'varying vec2 vUv; void main(){ gl_FragColor = vec4(outside(vec2(.5 - vUv.x, vUv.y - .5) * uWH), 1.); }',
          uniforms: { uBust: { value: bust }, uWH: { value: mir.wh }, uTime: { value: 1.6 }, uLit: { value: 1 }, uNear: { value: .5 }, uYou: { value: new THREE.Vector3() }, uLook: { value: new THREE.Vector2() }, uHour: { value: hour }, uLamp: { value: lamp } } }));
        mir.mesh.frustumCulled = false; mir.scene.add(mir.mesh); }
      const key = w + 'x' + h + !!bust.image; if (mir.key === key) return mir.rt.texture;
      const k = Math.min(1.5, 1100 / Math.max(w, h)), was = renderer.getRenderTarget(); mir.key = key; mir.wh.set(w, h); mir.rt.setSize(Math.round(w * k), Math.round(h * k));
      renderer.setRenderTarget(mir.rt); renderer.render(mir.scene, mir.cam); renderer.setRenderTarget(was); return mir.rt.texture;
    },
    // k: identity of the current plan. Cheap when nothing changed
    plan(o) {
      if (goldKey === o.key && W === o.W && H === o.H) return;
      goldKey = o.key; W = o.W; H = o.H; D = o.D; dpr = o.dpr;
      camera.fov = 40; camera.aspect = W / H; camera.position.set(0, 0, 0); camera.updateProjectionMatrix();
      WH.value.set(W, H); HALF.value.set(W / 2, H / 2); pane.scale.set(1, 1, 1);
      const put = (m, w, h, z) => { m.geometry.dispose(); m.geometry = new THREE.PlaneGeometry(w, h); m.position.z = z; };
      put(pane, W, H, 0); put(glow, W + 2.1 * H, H * 3.1, -2);
      const far = Math.hypot(o.second[0] - o.first[0], o.second[1] - o.first[1]) > 26;
      drawGold(o, far ? o.second : null);
      scar = [-o.first[0], o.first[1]]; U.uScar.value.set(...scar);
      U.uR.value = Math.hypot(W / 2 + Math.abs(scar[0]), H / 2 + Math.abs(scar[1]));
      cell = Math.max(4.6, Math.min(W / 57, H / 62));
      const gap = Math.min(W * .29, cell * 21), floor = -H / 2 + 106 + cell * 5, down = Math.max(floor, scar[1] - Math.max(H * .15, cell * 12)), y = scar[1] - down < cell * 9 ? Math.min(H * .3, scar[1] + Math.max(H * .15, cell * 12)) : down;
      const cx = Math.max(-W / 2 + gap + cell * 8, Math.min(W / 2 - gap - cell * 8, scar[0]));
      // Mirrored like everything else on the pane: orange, first on the left out there, stands on the right in here
      if (W > H * 1.15) { const g2 = Math.min(W * .235, cell * 25), X = Math.max(-W / 2 + g2 + cell * 9, Math.min(W / 2 - g2 - cell * 9, scar[0]));
        const under = scar[1] - cell * 8 > -H / 2 + 104 + cell * 4.5, Y = Math.max(-H / 2 + 84 + cell * 5, Math.min(H * .08, scar[1] - cell * 1.5));
        home = [[X + g2, Y], [X, under ? Math.max(-H / 2 + 104 + cell * 4.5, scar[1] - cell * 9.5) : scar[1] + cell * 9.5], [X - g2, Y - cell * .8]]; } else
      home = [[cx + gap, y + cell * 2.2], [cx, y - cell * 1.6], [cx - gap, y + cell * 1.2]];
    },
    scar: () => scar,
    // t: story time; time: running clock for the idle motion; wait: seconds the story has stood still for the third knock; from: where the cursor sits, in clip space; tap: the visitor's knock [x, y] or null
    frame({ t, time, wait, from, tap, term, buffer }) {
      const e = elapsed(t), k = ss((e - INSIDE.DIVE) / (INSIDE.FILL - INSIDE.DIVE)), x = Math.max(0, Math.min(1, (e - INSIDE.DIVE) / (INSIDE.FILL - INSIDE.DIVE)));
      // Fall: distance shrinks at an even rate to the eye, gathers pace, and lands softly
      const go = x * x * (3 - 2 * x) * .72 + .28 * (1 - Math.pow(1 - x, 3.2)) * ss(x / .35);
      const dist = D * Math.exp(Math.log(FAR) * (1 - go)) * mix(1, .982, ss((x - .8) / .2));
      const wide = W / H, turn0 = -Math.acos(Math.min(1, .55 / wide)) * (wide > .55 ? 1 : 0);
      const settle = ss((x - .42) / .58);
      room.rotation.set(.13 * Math.sin(Math.PI * ss(x)) , mix(mix(turn0, -.62, ss(x / .5)), 0, settle), .05 * Math.sin(Math.PI * x));
      const th = Math.tan(Math.PI / 9), s = ss(x / .8);
      const sx = from[0] * (1 - s), sy = from[1] * (1 - s);
      room.position.set(sx * th * wide * dist, sy * th * dist, -dist);
      const tall = H * D / dist;
      const L = .55 + .45 * ss((x - .35) / .5);
      TIME.value = time; LIT.value = L; U.uNear.value = ss((e - INSIDE.FILL + .3 + wait) / 2.2);
      // A mouse is there all along; a finger only at the moment it lands
      const ease = 1 - Math.exp(-Math.min(.1, Math.max(0, time - you.at)) * 9), at = tap || (you.on ? [you.x * WH.value.x / 2, you.y * WH.value.y / 2] : null); you.at = time;
      if (at) { const k = tap || you.z < .01 ? 1 : 1 - Math.pow(1 - ease, 1.7); you.px += (at[0] - you.px) * k; you.py += (at[1] - you.py) * k; }
      you.z = tap ? 1 : you.z + ((you.on && you.mouse ? .94 * U.uNear.value : 0) - you.z) * ease;
      you.lx += ((you.on ? you.x : 0) - you.lx) * ease * .6; you.ly += ((you.on ? you.y : 0) - you.ly) * ease * .6;
      U.uYou.value.set(you.px, you.py, you.z); U.uLook.value.set(you.lx, you.ly);
      U.uTerm.value = term; U.uCursor.value = ss((tall - 22) / 90); U.uEdge.value = 1 - ss((x - .82) / .18);
      U.uFill.value = ss((e - INSIDE.GOLD) / (INSIDE.SET - INSIDE.GOLD)); U.uHush.value = ss((e - INSIDE.KNOCK + .1) / .35);
      const kn = e - INSIDE.KNOCK + wait; U.uKnock.value = kn;
      U.uTap.value.set(tap ? tap[0] : 0, tap ? tap[1] : 0, tap ? 1 : 0);
      const fades = 1 - ss((x - .74) / .26);
      // Everybody else's screens come out as the hole opens round the lens
      const far = dist / D, crowd = others.material.uniforms; others.visible = far < 52 && x < .985;
      if (others.visible) { const key = W + 'x' + H + 'x' + D; if (key !== othersKey) { othersKey = key; others.plan(W, H, D); } crowd.uAmt.value = ss((52 - far) / 42); crowd.uTime.value = time; crowd.uHoleAt.value.set(sx, sy, Math.min(.84, .82 * wide) * Math.pow(FAR / far, .74), wide); crowd.uPx.value = buffer / (2 * th); }
      glow.material.uniforms.uAmt.value = .72 * ss((tall - 14) / 80) * L; glow.visible = x < 1;
      beam.material.uniforms.uAmt.value = .013 * ss((tall - 60) / 260) * fades; beam.visible = fades > 0 && tall > 60;
      dust.material.uniforms.uAmt.value = ss((tall - 80) / 300); dust.material.uniforms.uPx.value = buffer / (2 * th);
      figs.forEach((f, i) => {
        f.visible = tall > 40;
        const [hx, hy] = home[i], ph = time * (1.1 + .13 * i) + i * 2.1;
        // Lean back together, strike together (each a hair apart), rebound; then look round to see whether you heard
        const own = kn - .012 * (i - 1), back = ss((own + .46) / .3) * (1 - ss((own + .075) / .075)), hit = own < 0 ? 0 : Math.exp(-own * 7.5) * Math.cos(own * 21);
        const look = ss((own - .5 - .16 * i) / .42), hop = own > 1.4 ? Math.max(0, Math.sin(time * 2.4 + i * 1.7)) ** 6 : 0;
        const squash = 1 + .13 * hit - .05 * back;
        f.scale.set(cell * squash, cell * (2 - squash), cell);
        f.position.set(hx + 1.4 * Math.sin(ph), hy + cell * (.32 * Math.sin(ph * 1.3) + 1.1 * back + .8 * hop), 1.5 + cell * (.35 + 5.2 * back + 1.1 * Math.max(0, -hit)));
        f.rotation.set(-.22 * back + .1 * hit, (.06 * Math.sin(ph * .7) + [-.62, .56, .6][i] * look) , [.05, -.03, -.05][i] * back);
        const fu = f.material.uniforms; f.updateMatrixWorld(); fu.uToPane.value.set(0, 0, -1).transformDirection(room.matrixWorld);
        fu.uLit.value = L; fu.uFlash.value = own > 0 ? 1.1 * Math.exp(-own * 4.5) : 0;
        U.uHits.value[i].set(hx, hy, 0, 0); FIGS.value[i].set(hx, hy, cell * 5.6, cell * 4.4);
      });
      room.updateMatrixWorld(true);
      // What is behind keeps falling away past the frame, slower than the pane because it is so much farther off
      lay.zoom = Math.pow(D * FAR / dist, .74); lay.at = [sx, sy]; lay.cover = x >= .97;
    },
  };
}
