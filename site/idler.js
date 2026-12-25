// Time stops for everyone but these three. Hold the film still and one of them strolls out among the hanging birds, built of real blocks so that walking
// round shows its side; it looks where you look, waves, and is gone the moment time runs again
import * as THREE from 'three';
import { sprites, ink } from './guides.js';
const EYE = [[2, 3], [3, 2], [3, 2]];   // row, half spacing
const VS = `
attribute vec4 aC; uniform float uT, uUp, uFlap; varying vec3 vN; varying float vE, vH;
void main(){
  vec3 p = position * vec3(.98, .98, 1.); vec2 c = aC.xy;
  // The outermost blocks are its hands: one of them goes up and waves
  float hand = step(4.6, abs(c.x)) * aC.w, wave = hand * step(0., c.x) * uUp;
  c.y += wave * (1.9 + .9 * sin(uT * 13.)); c.x += wave * .35 * cos(uT * 13.);
  c.y += hand * uFlap * (abs(c.x) - 4.) * .75 * sin(uT * 11.);
  // Feet take turns
  c.y += step(c.y, -3.) * max(0., sin(uT * 9. + step(0., c.x) * 3.14159)) * .55 * (1. - uUp);
  p.z *= mix(3.2, 1.6, hand); if (aC.z > .5) { p.z = p.z * .3 + 1.62; }
  vN = normalize(mat3(modelMatrix) * normal); vE = aC.z; vH = c.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vec3(c, 0.) + p, 1.);
}`;
const FS = `
uniform vec3 uInk, uKey, uFill; varying vec3 vN; varying float vE, vH;
void main(){
  vec3 n = normalize(vN); // Lit from inside like a screen, with the light of wherever it has turned up lying along its top and edges
  vec3 c = uInk * (.46 + .035 * vH) + uInk * uFill * (.5 - .5 * n.y) + (uInk * .6 + .12) * uKey * max(0., n.y * .8 - n.z * .5 + abs(n.x) * .35);
  c = mix(c, vec3(.012, .02, .026), vE);
  gl_FragColor = vec4(c, 1.);
}`;
// What falls on it: under water, in the evening sky, out in space
const PLACE = [[[.35, .95, 1.2], [.02, .10, .14]], [[1.7, 1.0, .55], [.10, .07, .10]], [[1.0, 1.0, 1.05], [.02, .03, .06]]];
export function createIdler() {
  const box = new THREE.BoxGeometry(1, 1, 1), group = new THREE.Group();
  const figs = sprites.map((rows, v) => {
    const at = []; const [er, es] = EYE[v];
    rows.forEach((row, y) => { for (let x = 0; x < 14; x++) if (row[x] === '#') at.push(x - 6.5, 4 - y, 0, y > 1 && y < 6 ? 1 : 0); });
    for (const s of [-1, 1]) for (const d of [0, 1]) at.push(s * es, 4 - er - d, 1, 0);
    const g = new THREE.InstancedBufferGeometry(); g.index = box.index; g.setAttribute('position', box.attributes.position); g.setAttribute('normal', box.attributes.normal);
    g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.instanceCount = at.length / 4;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, uniforms: { uT: { value: 0 }, uUp: { value: 0 }, uFlap: { value: 0 }, uKey: { value: new THREE.Vector3() }, uFill: { value: new THREE.Vector3() }, uInk: { value: new THREE.Color(ink[v]) } } }));
    m.frustumCulled = false; m.renderOrder = 7; m.visible = false; group.add(m); return m;
  });
  let who = -1, on = false, way = 1, a = 0, t = 0, u = 1; const home = new THREE.Vector3(), side = new THREE.Vector3(), turn = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), roll = new THREE.Quaternion();
  const back = x => 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2);
  // k: how held; from: which side of the screen the finger is on (-1..1); look: where it looks. Returns true as one comes out
  group.tick = (k, camera, from, look, dt, place) => {
    let out = false;
    if (!on && k > .72) {
      on = out = true; who = (who + 1) % 3; t = 0; riding = -1; figs[who].material.uniforms.uFlap.value = 0; figs.forEach((f, i) => { f.visible = i === who; });
      const d = 430, h = 2 * d * Math.tan(camera.fov * Math.PI / 360), w = h * camera.aspect; u = Math.min(h * .095, w * .165) / 9; const [key, fill] = PLACE[place]; figs[who].material.uniforms.uKey.value.set(...key); figs[who].material.uniforms.uFill.value.set(...fill);
      way = from > 0 ? -1 : 1; side.set(way, 0, 0);
      home.set(way * w * .20, h * .10, -d);
    } else if (on && k < .5) on = false;
    a = Math.max(0, Math.min(1, a + dt * (on ? 2.6 : -5))); t += dt;
    group.busy = a > 0; if (a <= 0) { if (who >= 0) figs[who].visible = false; return out; }
    const f = figs[who], s = u * (on ? back(a) : a * a), walk = Math.max(0, 1 - t / 1.5);
    f.scale.set(s * (1 + .05 * Math.sin(t * 9)), s * (1 - .05 * Math.sin(t * 9)), s);
    f.position.copy(home).addScaledVector(side, walk * walk * u * 26); f.position.y += u * (Math.abs(Math.sin(t * 4.5)) * (walk > 0 ? 1.1 : .35) + (on ? 0 : (1 - a) * 9));
    // It keeps its place in the picture as it was before anyone leaned, so the slow creep of the film carries it along
    f.position.applyQuaternion(group.base.quaternion).add(group.base.position);
    f.quaternion.copy(group.base.quaternion).multiply(turn.setFromAxisAngle(Y, walk > 0 ? -way * walk * .9 : look * .55));
    f.material.uniforms.uT.value = t; f.material.uniforms.uUp.value = Math.min(1, Math.max(0, (t - 1.6) * 5)) * (Math.sin(t * 1.1 - 1.6) > -.2 ? 1 : 0);
    return out;
  };
  // Whoever has been here before knows they are back there, and gets to see them go by: one swims through the shoal, one tries to keep up with the birds,
  // one drifts over the Moon. Places are in halves of the picture, from the middle
  const RIDES = [[0, 0, 24.4, 28.6, [-1.2, .16], [1.2, .52], 560, .075], [1, 1, 45.6, 49.6, [1.2, .62], [-1.2, .34], 620, .070], [2, 2, 79.4, 84.6, [1.15, .62], [-1.15, .30], 520, .066]];
  let riding = -1;
  group.ride = (sec, camera, dt) => {
    const R = on || a > 0 ? null : RIDES.find(R => sec > R[2] && sec < R[3]);
    if (!R) { if (riding >= 0 && !(on || a > 0)) figs[riding].visible = false; if (riding >= 0) figs[riding].material.uniforms.uFlap.value = 0; riding = -1; return; }
    const [v, place, t0, t1, A, B, d, size] = R, f = figs[v], x = (sec - t0) / (t1 - t0), un = f.material.uniforms, h = d * Math.tan(camera.fov * Math.PI / 360), w = h * camera.aspect;
    if (riding !== v) { riding = v; un.uKey.value.set(...PLACE[place][0]); un.uFill.value.set(...PLACE[place][1]); figs.forEach((g, i) => { g.visible = i === v; }); t = 0; }
    t += dt; const s = Math.min(h * 2 * size * 1.25, w * 2 * .13) / 9, dir = Math.sign(B[0] - A[0]);
    f.scale.setScalar(s); f.position.set((A[0] + (B[0] - A[0]) * x) * w, (A[1] + (B[1] - A[1]) * x + [.05 * Math.sin(sec * 2.3), .07 * Math.sin(sec * 3.1), .03 * Math.sin(sec)][v]) * h, -d);
    const near = Math.exp(-Math.pow((x - .5) / .16, 2)), look3 = [[dir * .95 * (1 - near), -dir * .22 + .12 * Math.sin(sec * 5)], [dir * .8 * (1 - near), .16 * Math.sin(sec * 3.1 + 1)], [.5 * Math.sin(sec * .7), sec * .55]][v];
    f.position.applyQuaternion(group.base.quaternion).add(group.base.position);
    f.quaternion.copy(group.base.quaternion).multiply(roll.setFromAxisAngle(Z, look3[1])).multiply(turn.setFromAxisAngle(Y, look3[0]));
    // Half way across it notices it is being watched, and waves
    un.uT.value = t; un.uUp.value = near; un.uFlap.value = v < 2 ? 1 - near : 0;
  };
  group.base = new THREE.Object3D();
  group.clear = () => { on = false; riding = -1; a = 0; group.busy = false; figs.forEach(f => { f.visible = false; }); };
  return group;
}
