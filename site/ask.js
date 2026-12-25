// Under the sea's surface the school does what this film does: it turns into a screen. A sheet of small fish draws up in ranks, seventy-two across, and each is a pixel:
// flank to us it flashes silver, edge on it is gone. They type a question, wait with the cursor blinking, and break off; what answers, a moment later, is a hand on the other side of the water.
import * as THREE from 'three';
import { SEA_COMMON } from './sea-glsl.js';
import { LANG } from './content.js';
import { POKE_LIT, pokes } from './poke.js';
import { MAIL, plate } from './mail.js';
const ROWS = 16;
const ROW = LANG === 'zh' ? ["030001800000000000", "03000180fbfc0fc000", "ffff0180d80c186000", "06000180d98c303000", "0c000180d98c303000", "1ffc0180d98c003000", "3c0c03c0d998006000", "6c0c03c0d9ff00c000", "cffc0660d803018000", "0c0c0660d803018000", "0c0c0c30fbfb018000", "0ffc1818c003000000", "0c0c300cc003018000", "0c0c6006001e018000", "0c3cc0030000000000", "000000000000000000"]
  : ["000000000000000000", "3187f0400800e01c00", "71c7f8e01c01f07f00", "71c7f0e01c03f86700", "71c600e01c07180300", "71c600e01c071c0700", "7fc7f0e01c071c0e00", "7fc7f0e01c071c1c00", "71c700e01c071c1800", "71c600e01c071c1800", "71c600e01c071c1800", "71c600e01c03b81800", "71c7f8ff1fe3f81800", "3187f0ff1fe1f01800", "000000000000000000", "000000000000000000"];
// And what comes back when you knock
const BACK = LANG === 'zh' ? ["030000000000000000", "030003000000000000", "ffff03000000000000", "060003000000000000", "0c0003000000000000", "1ffc03000000000000", "3c0c03000000000000", "6c0c03000000000000", "cffc03000000000000", "0c0c03000000000000", "0c0c00000000000000", "0ffc00000000000000", "0c0c03000000000000", "0c0c03000000000000", "0c3c00000000000000", "000000000000000000"]
  : ["000000000000000000", "3187f0100000000000", "71c7f0380000000000", "71c7f0380000000000", "71c1c0380000000000", "71c1c0380000000000", "7fc1c0380000000000", "7fc1c0380000000000", "71c1c0100000000000", "71c1c0100000000000", "71c1c0000000000000", "71c1c0100000000000", "71c7f0380000000000", "3187f0380000000000", "000000000000000000", "000000000000000000"];
const stock = (R, adv, n) => ({ cols: 72, adv, n, rows: R.map(h => [...h].flatMap(v => [8, 4, 2, 1].map(b => +!!(parseInt(v, 16) & b)))) });
// Unless somebody sent a line of their own with the link: then it is theirs, and what comes back is that it arrived
const WORDS = MAIL ? plate(MAIL) : stock(ROW, LANG === 'zh' ? 16 : 11, LANG === 'zh' ? 4 : 6), YES = MAIL ? plate(LANG === 'zh' ? '收到' : 'OK!') : stock(BACK, 16, 2);
// Knock while they are asking, and they turn to it: they heard
const HEARD = plate(MAIL ? (LANG === 'zh' ? '收到' : 'OK!') : LANG === 'zh' ? '听见了！' : 'HEARD!');
const { cols: COLS, adv: ADV, n: N } = WORDS, SC = 72 / COLS;
// The same words as a picture, for the little screen on the Moon and everybody's: they have been asking too
export const picture = p => { const w = p.cols, d = new Uint8Array(w * ROWS); p.rows.forEach((r, y) => { for (let x = 0; x < w; x++) d[(ROWS - 1 - y) * w + x] = r[x] * 255; });
  const t = new THREE.DataTexture(d, w, ROWS, THREE.RedFormat); t.unpackAlignment = 1; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
export const askPicture = (back = false) => picture(back ? YES : WORDS);
export const ASK_SHAPE = [ADV / COLS, N, SC];
export const ASK = { IN: 19.9, TYPE: 21.25, STEP: 1.5 / N, N, GO: MAIL ? 24.35 : 23.75 };   // played seconds; a line from somebody is given longer to be read
const ss = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function createAsk(uniforms) {
  let sd = 5119; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647, A = [], B = [], H = [], off = Math.round((COLS - HEARD.n * HEARD.adv) / 2);
  for (let y = 0; y < ROWS; y++) { const bits = WORDS.rows[y];
    for (let x = 0; x < COLS; x++) for (let k = 0; k < 2; k++) { A.push(x + .28 + .44 * k + .16 * (r() - .5), y + .5 + (k ? .22 : -.22) + .12 * (r() - .5), +bits[x], x); B.push(r(), r(), r(), y); H.push(HEARD.rows[y][x - off] || 0); } }
  const g = new THREE.InstancedBufferGeometry();
  // A sardine from the side: ring of the outline, a high point on either flank to fan from, and a forked tail
  const ring = [[1,-.01],[.80,.11],[.45,.20],[.05,.235],[-.35,.16],[-.70,.045],[-.70,-.045],[-.35,-.15],[.05,-.225],[.45,-.20],[.80,-.12]], P = [], ix = [];
  for (const [a, b] of ring) P.push(a, b, 0); P.push(.18, 0, .13, .18, 0, -.13, -1.02, .27, 0, -.86, 0, 0, -1.02, -.27, 0); const m0 = ring.length;
  for (let i = 0; i < m0; i++) ix.push(m0, i, (i + 1) % m0, m0 + 1, (i + 1) % m0, i); ix.push(5, m0 + 2, m0 + 3, 5, m0 + 3, 6, 6, m0 + 3, m0 + 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix);
  g.setAttribute('aH', new THREE.InstancedBufferAttribute(new Float32Array(H), 1)); g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4;
  const own = { uSheet: { value: new THREE.Matrix4() }, uSec: { value: 0 }, uPoke: pokes, uHeard: { value: new THREE.Vector4(-1, 0, 0, ASK.GO) } }, f = v => v.toFixed(5);
  const vertexShader = POKE_LIT + `
    attribute vec4 aA, aB; attribute float aH; uniform vec4 uHeard; uniform mat4 uSheet; uniform float uSec; varying vec3 vWorld; varying float vLit, vTone; varying vec2 vB;
    void main() {
      float t = uSec, x = aA.x / ${f(COLS)} - .5, y = (.5 * ${f(ROWS)} - aA.y) / ${f(COLS)};
      // Which character this fish belongs to, and when that one is typed; the cursor stands where the next one goes
      float ch = floor(aA.w / ${f(ADV)}), typed = floor((t - ${f(ASK.TYPE)}) / ${f(ASK.STEP)}) + 1.;
      float on = aA.z * smoothstep(0., .10, t - ${f(ASK.TYPE)} - ch * ${f(ASK.STEP)} - .09 * fract(aA.w / ${f(ADV)}) - .07 * aB.x);
      float cu = clamp(typed, 0., ${f(N)}) * ${f(ADV)}, cur = step(cu + .5, aA.w) * step(aA.w, cu + 5.5) * step(.5, aB.w) * step(aB.w, 14.5);
      float busy = step(t, ${f(ASK.TYPE + 1.5)}); cur *= max(busy, step(fract((t - ${f(ASK.TYPE + 1.5)}) * 1.55), .55)) * smoothstep(0., .1, t - ${f(ASK.TYPE - .55)} - .1 * aB.x);
      // The knock runs out through the ranks, and behind it stands what they say to it
      float turned = 0., wave = 0.; if (uHeard.x >= 0.) { float late = uHeard.x - .12 - .85 * length(vec2(x, y) - uHeard.yz); turned = smoothstep(0., .13, late); wave = exp(-late * late * 520.); on = mix(on, aH, turned); cur *= 1. - turned; }
      float gone = max(0., t - uHeard.w - .30 * abs(x) - .16 * aB.y), lit = max(max(on, cur), wave) * (1. - smoothstep(0., .22, gone));
      // They come in from the right in a loose stream and fall into rank, the far column last
      float g = clamp((t - ${f(ASK.IN)} - .45 * (x + .5) - .30 * aB.z) / .95, 0., 1.), e = g * g * (3. - 2. * g), o = 1. - e;
      vec3 p = vec3(x, y, 0.); p.z += .020 * sin(x * 9. + t * 2.1) + .010 * sin(y * 30. - t * 1.7); p.y += ${f(.0035 * SC)} * sin(x * 14. + t * 2.6); p.xy += ${f(.0022 * SC)} * vec2(sin(t * 3.1 + aB.x * 40.), cos(t * 2.7 + aB.y * 40.));
      vec3 far = vec3(x + .75 + .5 * aB.x, y * 2.2 + (aB.y - .5) * .30 - .16, (aB.z - .5) * .7); vec3 q = mix(far, p, e); q.y += .10 * sin(e * 3.14159) * (aB.z - .3);
      vec3 fwd = normalize(vec3(-1., -.05 * cos(x * 14. + t * 2.6) + (p.y - far.y) * .9 * o, -.18 * cos(x * 9. + t * 2.1) + (p.z - far.z) * .6 * o));
      // Off they go, down to where the hand will be
      vec3 away = normalize(vec3(.35 * (aB.x - .5) - x * .8, -1. + .5 * aB.y, .5 * (aB.z - .5))); q += away * (1.1 * gone * gone + .22 * gone); fwd = normalize(mix(fwd, away, smoothstep(0., .16, gone)));
      if (g <= 0. || gone > .95) { gl_Position = vec4(2., 2., 2., 1.); return; }
      vec3 up = normalize(vec3(0., 1., .0) - fwd * fwd.y), side = cross(fwd, up);
      float swing = sin(21. * t + 23. * aB.z + aA.x * .8);
      // Edge on: rolled onto its side. Lit: flank square to us
      float roll = mix(1.36 + .16 * sin(t * 2. + aB.x * 9.), .10 * swing, max(lit, .55 * o));
      vec3 body = position * vec3(1., 1.75, 1.); body.z += swing * .24 * max(0., -body.x); body.yz = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * body.yz;
      float size = ${(SC).toFixed(4)} * (.0098 + .0016 * aB.z) * smoothstep(0., .2, g) * (1. - smoothstep(.55, .95, gone)) * mix(.80, 1.08, lit);
      vec4 w = uSheet * vec4(q + mat3(fwd, up, side) * body * size, 1.); vWorld = w.xyz;
      vLit = lit * (.72 + .28 * aB.y) + .6 * lit * (1. - lit) * 4. * aB.x; vB = position.xy;
      // No two hang at quite the same angle, and the light from below rolls over the ranks as they sway: most are pewter, some are bright, and a few flash as they turn
      float roll_ = .5 + .5 * sin(x * 13. - t * 3.1 + y * 9. + 1.7 * sin(t * 1.1 + x * 5.)), spark = pow(.5 + .5 * sin(t * (2.2 + 2.6 * aB.x) + aB.y * 90.), 14.); vTone = .34 + .20 * aB.x + .34 * roll_ * roll_ + .95 * spark; gl_Position = projectionMatrix * viewMatrix * w;
      if (gl_Position.w > 20.) vLit += .9 * pokeLit(gl_Position.xy / gl_Position.w);   // knock on it and a ring of flanks goes over
    }`;
  const fragmentShader = SEA_COMMON + `
    varying vec3 vWorld; varying float vLit, vTone; varying vec2 vB;
    void main() {
      vec3 dark = vec3(.003, .014, .022); float px = max(fwidth(vB.x), 1e-4), fine = 1. - smoothstep(.05, .13, px);
      // A sardine's side: blue-green along the back, spots under it, a mirror of a band, and the belly warm from the sun that waits below
      float top_ = .235 - .16 * vB.x * vB.x, k = clamp(.5 + .5 * vB.y / max(top_, .04), 0., 1.);
      vec3 flank = mix(vec3(.86, .74, .58), vec3(.42, .92, 1.08), smoothstep(.06, .34, k)); flank = mix(flank, vec3(.03, .17, .25), smoothstep(.52, .78, k));
      flank *= 1. + .55 * exp(-pow((k - .47) / .10, 2.)); flank *= 1. - .45 * fine * smoothstep(.030, .012, length(vec2(fract(vB.x * 6.) / 6. - .083, vB.y - .085))) * step(-.4, vB.x) * step(vB.x, .5);
      flank *= 1. - .5 * fine * smoothstep(.022, .0, abs(vB.x - .52 + 1.6 * vB.y * vB.y)); flank *= 1. - .92 * smoothstep(.050 + px * .5, .030, length(vB - vec2(.77, .025))) * (1. - smoothstep(.10, .2, px));
      flank = mix(flank, vec3(.16, .34, .38), smoothstep(-.66, -.78, vB.x));
      vec3 col = dark + flank * vLit * vTone;
      gl_FragColor = vec4(mix(col, seaFog(col, vWorld), .30 * (1. - .8 * min(vLit, 1.))), 1.);
    }`;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...uniforms, ...own }, vertexShader, fragmentShader, side: THREE.DoubleSide }));
  m.frustumCulled = false; m.visible = false;
  const inv = new THREE.Matrix4(), O = new THREE.Vector3(), Q = new THREE.Vector3(); let heard = -1;
  const R = new THREE.Vector3(), U = new THREE.Vector3(), F = new THREE.Vector3(), C = new THREE.Vector3();
  m.pose = (sec, camera) => {
    m.visible = sec > ASK.IN && sec < 26.5; if (!m.visible) return; own.uSec.value = sec;
    const a = camera.aspect, wide = ss((a - .7) / .8), T = Math.tan(camera.fov * Math.PI / 360), D = 560, W = 2 * T * D * Math.min(a * .95, (.60 * a + .06 / a) * (1 + .3 * ss((COLS - 72) / 60)));
    camera.updateMatrixWorld(); const e = camera.matrixWorld.elements; R.set(e[0], e[1], e[2]); U.set(e[4], e[5], e[6]); F.set(-e[8], -e[9], -e[10]);
    // It hangs in the water ahead, sliding slowly left as it swims, turned a little so that the ranks run off into the distance
    C.copy(camera.position).addScaledVector(F, D).addScaledVector(U, T * D * (.26 - .06 * wide)).addScaledVector(R, W * (.045 - .012 * (sec - ASK.TYPE) + .03 * wide));
    const y = .16 * wide - .10 * (sec - 22.5) * wide, c = Math.cos(y), n = Math.sin(y); const X = R.clone().multiplyScalar(c).addScaledVector(F, n), Z = F.clone().multiplyScalar(-c).addScaledVector(R, n);
    own.uSheet.value.makeBasis(X.multiplyScalar(W), U.clone().multiplyScalar(W), Z.multiplyScalar(W)).setPosition(C);
    if (sec < ASK.TYPE) heard = -1;
    if (heard < 0 && sec > ASK.TYPE + .1 && sec < ASK.GO) { let p = null; for (const q of pokes.value) if (q.z >= 0 && q.z < .25 && (!p || q.z < p.z)) p = q;
      if (p) { heard = Math.max(sec - p.z, ASK.TYPE + 1.5);   // they finish the question first
        inv.copy(own.uSheet.value).invert(); O.copy(camera.position).applyMatrix4(inv); Q.set(p.x, p.y, .5).unproject(camera).applyMatrix4(inv).sub(O); const k = -O.z / Q.z; own.uHeard.value.set(0, O.x + Q.x * k, O.y + Q.y * k, Math.min(24.9, Math.max(ASK.GO, heard + 1.75))); } }
    if (heard >= 0 && sec >= heard) own.uHeard.value.x = sec - heard; else own.uHeard.value.set(-1, 0, 0, ASK.GO);
    const go = own.uHeard.value.w; m.visible = sec < go + 1.5;
    // The others leave room in front of it
    const k = ss((sec - ASK.IN - .2) / 1.2) * (1 - ss((sec - go + .1) / .5));
    if (sec < go + .5) { uniforms.uPart.value.set(C.x, C.y, C.z, k); uniforms.uPartAx.value.set(-F.x, -F.y, -F.z, D); uniforms.uPartR.value = W * (.52 - .14 * wide); }
  };
  return m;
}
