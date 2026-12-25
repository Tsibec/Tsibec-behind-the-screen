// Behind the hole every point of light turns out to be a screen, with somebody in front of it. One of them is yours.
import * as THREE from 'three';
import { askPicture, picture, ASK_SHAPE } from './ask.js';
import { plate } from './mail.js';

const VS = `
attribute vec4 aAt, aLook; attribute vec3 aSize; uniform float uAmt, uTime, uAll; uniform vec4 uHoleAt; uniform vec3 uWave; uniform float uDim; varying vec2 vP, vS; varying vec4 vL; varying float vK, vPx, vTurn, vBack;
uniform float uPx;
void main() {
  // The glow reaches past the glass by half its short side
  float rim = .55 * min(aSize.x, aSize.y); vS = aSize.xy * .5; vP = position.xy * 2. * (vS + rim); vL = aLook; vTurn = aSize.z;
  float c = cos(aAt.w), s = sin(aAt.w); vec4 v = modelViewMatrix * vec4(aAt.xyz + vec3(vP.x * c, vP.y, vP.x * s), 1.);
  vPx = uPx * aSize.y / max(1., -v.z);                      // how tall it stands on the screen, in pixels
  // Lit one after another from the middle out; the ones that go right past the lens dissolve before they fill it
  vK = smoothstep(0., .34, uAmt * 1.5 - 1.16 * aLook.w) * smoothstep(120., 420., -v.z);
  gl_Position = projectionMatrix * v;
  // At rest behind the grid they are only just there; a knock on the glass runs out through them and each one looks up
  vBack = 0.; if (uDim < 1.) { vec2 on = gl_Position.xy / gl_Position.w * vec2(uHoleAt.w, 1.); float ring = uWave.z < 0. ? 0. : exp(-pow((length(on - uWave.xy * vec2(uHoleAt.w, 1.)) - 1.35 * uWave.z) / (.24 + .22 * uWave.z), 2.)) * exp(-uWave.z * .55); if (uWave.z >= 0.) vBack = smoothstep(.0, .12, 1.35 * uWave.z - length(on - uWave.xy * vec2(uHoleAt.w, 1.))) * (1. - smoothstep(2.9, 3.8, uWave.z));
    vK *= uDim * (.75 + .25 * sin(uTime * (.3 + .4 * aLook.y) + aLook.z * 30.)) + .85 * ring + .30 * vBack + (fract(aLook.y * 41.7) > .66 ? .34 : -.05) * uAll; vK = max(vK, 0.); return; }
  // Until the hole has opened past the frame they are only in its dark, never over the fire round it
  vec2 at = (gl_Position.xy / gl_Position.w - uHoleAt.xy) * vec2(uHoleAt.w, 1.); at.y *= at.y < 0. ? 1.9 : 1.22;
  vK *= 1. - smoothstep(.70, .97, length(at) / uHoleAt.z);
  // Yours is the bright one: the nearer they are to it, the more they keep their light down
  vK *= mix(.34, 1., smoothstep(.10, 1.05, length(at)));
}`;
const FS = `
varying vec2 vP, vS; varying vec4 vL; varying float vK, vPx, vTurn, vBack; uniform float uTime, uDim; uniform sampler2D uWords, uWords2; uniform float uK, uAll; uniform vec2 uFit;   // uFit: how much of the picture's width the words take, and their height to that width
float h1(float n){ return fract(sin(n * 91.17) * 4371.3); }
void main() {
  float R = min(vS.x, vS.y), aa = 2. * vS.y / max(vPx, 1.);
  vec2 q = abs(vP) - vS + .06 * R; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .06 * R;
  // Everyone has their own lamp on
  float hue = vL.x; vec3 lamp = hue < .66 ? vec3(1., .47, .16) : hue < .76 ? vec3(1., .30, .20) : hue < .93 ? vec3(.16, .50, .66) : vec3(.42, .32, .86);
  vec3 cool = vec3(.010, .032, .042);
  float side = vL.y < .5 ? -1. : 1.; vec2 p = vec2(vP.x * side, vP.y) / R;      // short side runs -1..1
  float flick = .86 + .14 * sin(uTime * (1. + 3. * vL.z) + vL.y * 40.);
  vec2 l = p - vec2(-.62, .62 * vS.y / R * .8); vec3 c = cool * (.6 + .5 * exp(-dot(p, p) * .4)) + lamp * (.40 * exp(-dot(l, l) * 2.3) + .055 * exp(-dot(l, l) * .5)) * flick;
  // Whoever sits there: a head, a neck, shoulders; hair up, hair down, or ears. One in thirty is a cat
  vec2 s = p - vec2(-.16 + .22 * sin(vL.y * 17.), -.30 * vS.y / R + .05 * sin(uTime * .6 + vL.z * 9.) * .3); s.x += .05 * sin(uTime * .5 + vL.x * 20.);
  bool cat = vL.z > .967; float r = cat ? .27 : .30; vec2 e = s / vec2(cat ? 1.12 : .86, 1.); float head = length(e) - r;
  if (cat) { vec2 ear = vec2(abs(s.x) - .19, s.y - .25); head = min(head, max(abs(ear.x) * .9 + ear.y * .55 - .085, -ear.y - .12)); }
  else if (vL.z > .62) head = min(head, length(s - vec2(.0, .33)) - .13);
  else if (vL.z > .34) head = min(head, max(abs(s.x) - .30 - .05 * s.y, max(s.y - .12, -s.y - .42)));
  float slope = -.44 - .5 * smoothstep(.05, .75, abs(s.x)) * abs(s.x), body = cat ? length((s - vec2(0., -.72)) / vec2(.42, .62)) * .42 - .42 : min(max(abs(s.x) - .12, s.y), s.y - slope);
  float who = min(head, body), soft = .025 + aa / R; float dark = 1. - smoothstep(-soft, soft, who);
  c = mix(c, vec3(.0016, .003, .004), dark * .96); c += lamp * .55 * exp(-pow(who / (.028 + aa / R), 2.)) * exp(-dot(l, l) * 1.1) * flick;
  // What they are reading, from the back
  vec2 t = vec2(-(vP.x + vS.x * .1) / R, (vP.y - vS.y * .72) / R); float row = floor(-t.y / .13), n = h1(row + vL.y * 57.), on = step(0., -t.y) * step(row, 3. + 5. * vL.x) * step(.18, n);
  float bar = smoothstep(.030, .012, abs(fract(-t.y / .13) - .5) * .13) * step(-.15, t.x) * step(t.x, -.05 + .72 * n) * step(.28, h1(floor(t.x * 13.) + row * 7. + vL.z * 31.));
  // Every third one is typing what the sea typed, and the screen on the Moon. Knock on the glass from the grid and they have their answer
  // What is meant for you they turn round, so it reads the right way from your side
  if (vBack > .02) { vec2 u = (vec2(vP.x / R, t.y) - vec2(-.58, -.52)) / vec2(1.16, .58); float inside = step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.); bar *= 1. - vBack;
    c += vec3(1., .84, .60) * smoothstep(.15, .6, texture2D(uWords2, clamp(u * vec2(32.5 / 72., 1.), 0., 1.)).r) * inside * 1.45 * vBack * (1. - .7 * dark) * smoothstep(12., 34., vPx); }
  // Not all at once: one in three, and only the ones near enough to be read. With every one of them saying it, it was a wall of words over each other
  else if (uAll > .5 && fract(vL.y * 41.7) > .66) {
    float A = vS.x / R * .90, tall = min(.86, 2. * A * uFit.y); vec2 u = (vec2(vP.x / R, vP.y / R - vS.y / R * .52) + vec2(tall / uFit.y * .5, tall * .5)) / vec2(tall / uFit.y, tall); float inside = step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.); bar = 0.;
    c += vec3(.80, .97, 1.) * smoothstep(.15, .6, texture2D(uWords, clamp(u * vec2(uFit.x, 1.), 0., 1.)).r) * inside * 1.45 * (1. - .7 * dark) * smoothstep(34., 72., vPx); }
  else if (uAll < .5 && h1(vL.y * 7.3 + vL.x) > .62) { vec2 u = (t - vec2(-.16, -.155 - .115 * uK)) / vec2(1.04, .231 * uK); float inside = step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.); bar = 0.;
    c += vec3(.70, .95, 1.) * smoothstep(.15, .6, texture2D(uWords, clamp(u, 0., 1.)).r) * inside * .75 * (1. - .85 * dark) * smoothstep(22., 60., vPx); }
  c += vec3(.55, .78, .86) * bar * on * .34 * (1. - dark) * smoothstep(26., 80., vPx);
  float in_ = 1. - smoothstep(-aa, aa, d), edge = exp(-pow(d / (.018 * R + aa), 2.));
  vec3 rimC = mix(vec3(.36, .62, .70), lamp, .45);
  // Too far to make anyone out: the pane's light, all in one point
  float far_ = smoothstep(11., 3.5, vPx); vec3 whole = mix(rimC, lamp, .6) * .50; c = mix(c, whole, far_);
  float halo = exp(-max(d, 0.) / (.13 * R)) * smoothstep(.55 * 2. * R, .2 * R, d) * (1. - in_);
  gl_FragColor = vec4(c * in_ + rimC * (edge * .20 * (1. - far_) + halo * .040) * flick, in_ * (uDim < 1. ? .30 : 1.)) * vK;
}`;
export function createOthers(unit) {
  const N = 900, g = new THREE.InstancedBufferGeometry(); g.index = unit.index; g.setAttribute('position', unit.attributes.position);
  const at = new Float32Array(N * 4), look = new Float32Array(N * 4), size = new Float32Array(N * 3);
  [['aAt', at, 4], ['aLook', look, 4], ['aSize', size, 3]].forEach(([k, a, n]) => g.setAttribute(k, new THREE.InstancedBufferAttribute(a, n)));
  const uniforms = { uAmt: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 }, uHoleAt: { value: new THREE.Vector4(0, 0, 1, 1) }, uWave: { value: new THREE.Vector3(0, 0, -1) }, uDim: { value: 1 }, uWords: { value: askPicture() }, uWords2: { value: askPicture(true) }, uK: { value: ASK_SHAPE[2] }, uAll: { value: 0 }, uFit: { value: new THREE.Vector2(1, .2) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms, transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  m.frustumCulled = false; m.visible = false; m.renderOrder = -5;
  // Somebody is writing a line on the grid: every screen out there shows it as it grows
  let own = uniforms.uWords.value; const first = own;
  m.type = s => { if (own !== first) own.dispose(); const p = s ? plate(s) : null; own = p ? picture(p) : first; uniforms.uWords.value = own; uniforms.uK.value = p ? 72 / p.cols : ASK_SHAPE[2]; uniforms.uAll.value = p ? 1 : 0; if (p) { const w = Math.min(p.cols, Math.max(p.n * p.adv, 4 * p.adv) + 4); uniforms.uFit.value.set(w / p.cols, 16 / w); } };
  // Laid out in the pane's own space: yours at the origin, theirs all round it, the farthest first so nearer ones cover them
  m.plan = (W, H, D, still) => {
    let sd = 60493; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647, S = Math.min(W, H), L = Math.max(W, H), all = [];
    while (still && all.length < 360) {
      const z = -D * (3.5 + 22 * r()), reach = .62 * (D - z) / D, phone = r() < .55, h = S * (phone ? .95 + .5 * r() : .55 + .35 * r());
      all.push([(r() - .5) * 2 * W * reach, (r() - .5) * 2 * H * reach, z, (r() - .5) * .9, h * (phone ? .47 : 1.6), h, 0]);
    }
    while (!still && all.length < N) {
      const z = -D * (.6 + 34 * Math.pow(r(), 1.25)), a = r() * 6.2832, near = z > -D * 1.5, inner = near ? 1.15 * L + 1.1 * S : .55 * L, d = inner + (L * 5 + .42 * Math.max(0, -z)) * Math.pow(r(), 1.35), phone = r() < .55;
      const h = S * (phone ? .95 + .5 * r() : .55 + .35 * r()), w = h * (phone ? .47 : 1.6), x = Math.cos(a) * d * (W > H ? 1 : .8), y = Math.sin(a) * d * (W > H ? .62 : 1.05);
      if (near && Math.abs(x) < W * .5 + w && Math.abs(y) < H * .5 + h * .9) continue;
      all.push([x, y, z, (r() - .5) * .9, w, h, d / L / 9]);
    }
    all.sort((p, q) => p[2] - q[2]).forEach((p, i) => { at.set(p.slice(0, 4), i * 4); size.set([p[4], p[5], 0], i * 3); look.set([r(), r(), r(), still ? 0 : Math.min(1, Math.hypot(p[0], p[1]) / (Math.max(D * 8, D * 12 - p[2]) * .62))], i * 4); });
    for (const k of ['aAt', 'aLook', 'aSize']) g.attributes[k].needsUpdate = true;
    g.instanceCount = all.length;
  };
  return m;
}
