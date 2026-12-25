// On the way out from Earth: one of the things people have put up here. It goes by close, gold foil and two wings of nine panes each, falls back towards the
// Earth it belongs to, and keeps its dish on the flock all the while. Everything typed on a screen that has to cross an ocean may pass through one of these.
// Built from boxes and a dish, shaded in one go: foil, solar cells, white paint, bare metal
import * as THREE from 'three';
import { pokes } from './poke.js';
const ss = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const FROM = 74.86, TO = 78.95;   // seconds of flight (film time − 5.3)

const VS = `
attribute float part; varying vec3 vN, vP, vO, vON; varying vec2 vU; varying float vPart;
void main(){ vPart = part; vU = uv; vO = position; vON = normal; vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * p; }`;
const FS = `
uniform vec3 uSun, uDown; uniform float uLit, uBeat, uAge, uTime;
varying vec3 vN, vP, vO, vON; varying vec2 vU; varying float vPart;
float h1(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
// What a mirror sees up here: the blue and white of the Earth below, the hard sun, and nothing else
vec3 env(vec3 r, float sharp){
  float e = smoothstep(-.15, .75, dot(r, uDown)), s = max(dot(r, uSun), 0.);
  return vec3(.20, .36, .66) * e * .9 + vec3(.30, .30, .29) * e * e + vec3(1., .95, .88) * (pow(s, sharp) * (1.5 + sharp * .05) + .10 * pow(s, 4.)) * uLit;
}
void main(){
  vec3 n = normalize(vN), v = normalize(-vP); if (!gl_FrontFacing) n = -n;
  float nl = max(dot(n, uSun), 0.) * uLit, down = .5 + .5 * dot(n, uDown);
  vec3 earth = vec3(.055, .085, .14) * down * down, c;
  if (vPart < .5) {
    // Foil: crumpled into flat facets, each throwing its own piece of the light
    vec3 an = abs(vON), q3 = vO * 5.2; vec2 q = an.x > .5 ? q3.yz : an.y > .5 ? q3.xz : q3.xy;
    vec2 g = floor(q), f = q - g; float best = 9., id = 0.;
    for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 k = vec2(i, j); float a = h1(vec3(g + k, 3.)), b = h1(vec3(g + k, 8.)); vec2 d = k + vec2(a, b) - f; float l = dot(d, d); if (l < best) { best = l; id = a * 7. + b; } }
    vec3 m = normalize(n + 1.05 * (vec3(h1(vec3(id, 1., 2.)), h1(vec3(id, 5., 1.)), h1(vec3(id, 9., 4.))) - .5));
    c = vec3(1., .62, .22) * (env(reflect(-v, m), 14.) * 1.5 + .20 * max(dot(m, uSun), 0.) * uLit + .012) * (.55 + .9 * fract(id * 5.3));
  } else if (vPart < 1.5) {
    // One wing is three by three panes; each pane a field of cells under glass, tilted by a hair so that the sun runs over them one after another
    vec2 p = vU * 3., pf = fract(p), pe = min(pf, 1. - pf); vec2 cu = pf * vec2(6., 8.), cf = fract(cu), ce = min(cf, 1. - cf); vec3 id = vec3(floor(p) * 9. + floor(cu), floor(vO.x));
    vec2 w = fwidth(cu); float line = 1. - smoothstep(.03, .03 + max(w.x, w.y) * 1.2, min(ce.x, ce.y)); line = mix(line, .10, smoothstep(.3, 1.1, max(w.x, w.y)));
    float gap = 1. - smoothstep(.022, .022 + fwidth(p.x) * 1.5, min(pe.x, pe.y));
    vec3 m = normalize(n + .075 * (vec3(h1(id), h1(id + 3.), h1(id + 7.)) - .5) + .16 * (vec3(h1(vec3(floor(p), 1.)), h1(vec3(floor(p), 5.)), 0.) - .5));
    float fr = .06 + .94 * pow(1. - max(dot(m, v), 0.), 5.);
    vec3 cell = mix(vec3(.010, .020, .075), vec3(.022, .016, .085), h1(id + 11.));
    c = cell * (.35 + 1.0 * nl) + vec3(.20, .36, .66) * (.03 + fr) * smoothstep(-.15, .75, dot(reflect(-v, m), uDown));
    float hot = max(dot(reflect(-v, m), uSun), 0.); c += vec3(1., .80, .50) * (pow(hot, 130.) * 1.55 + pow(hot, 22.) * .10) * uLit;
    c = mix(c, vec3(.55, .57, .60) * (nl + earth * 2.) + .01, line * .34);
    c = mix(c, vec3(.13, .13, .15) * (nl + earth * 2.), gap);
    if (!gl_FrontFacing) c = mix(vec3(.46, .42, .36), vec3(.2), max(gap, line * .2)) * (nl * .9 + earth * 2.2);
    // Knocked on: the panes light one after another, from the root of the wing to the tip
    float r = uAge < 0. ? 0. : exp(-pow((uAge * 5. - 1.4 - floor(p.x) - .25 * floor(p.y)) * 1.6, 2.)); c += vec3(1., .74, .36) * r * (1. - gap) * .9;
  } else if (vPart < 2.5) c = vec3(.86, .87, .90) * (nl * .92 + earth * 1.8 + .012) + env(reflect(-v, n), 20.) * .05;
  else if (vPart < 3.5) c = vec3(.34, .35, .38) * (nl + earth * 1.5) + env(reflect(-v, n), 40.) * .34;
  else c = (vPart < 4.5 ? vec3(3.2, .28, .14) : vec3(.35, 3., 1.)) * (.05 + uBeat * smoothstep(.15, .9, abs(dot(n, v))));
  gl_FragColor = vec4(c, 1.);
}`;

function merge(parts) {
  const P = [], N = [], U = [], K = [];
  for (const [g0, part, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0; g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); U.push(...g.attributes.uv.array); for (let i = 0; i < g.attributes.position.count; i++) K.push(part);
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); o.setAttribute('part', new THREE.Float32BufferAttribute(K, 1)); return o;
}
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), rod = (r, h) => new THREE.CylinderGeometry(r, r, h, 8), dot = r => new THREE.SphereGeometry(r, 12, 8);

export function createSatellite(scene) {
  const un = { uSun: { value: new THREE.Vector3(0, 0, -1) }, uDown: { value: new THREE.Vector3(0, -1, 0) }, uLit: { value: 1 }, uBeat: { value: 0 }, uAge: { value: -1 }, uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: un, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide });
  const wing = s => { const g = new THREE.PlaneGeometry(3.3, 1.9); if (s < 0) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); } return [
    [g, 1, s * 2.75, 0, .02], [box(3.36, .05, .06), 3, s * 2.75, .97, 0], [box(3.36, .05, .06), 3, s * 2.75, -.97, 0], [box(.05, 1.96, .06), 3, s * 1.09, 0, 0], [box(.05, 1.96, .06), 3, s * 4.42, 0, 0],
    [rod(.05, .62), 3, s * .82, 0, 0, 0, 0, Math.PI / 2]]; };
  const body = new THREE.Mesh(merge([[box(1.15, 1.5, 1.25), 0], [box(.9, .16, 1.0), 3, 0, .82, 0], [rod(.30, .34), 3, 0, -.90, 0], [new THREE.CylinderGeometry(.16, .34, .4, 20, 1, true), 3, 0, -1.22, 0],
    [rod(.02, 1.3), 3, .42, 1.42, -.35, .2, 0, -.18], [rod(.02, 1.0), 3, -.40, 1.3, .3, -.15, 0, .22], [box(.36, .36, .30), 2, .34, .30, .72], [rod(.13, .30), 3, -.28, -.32, .74, Math.PI / 2],
    [dot(.055), 4, 4.46, .98, .03], [dot(.055), 5, -4.46, .98, .03], ...wing(1), ...wing(-1)]), mat);
  // The dish: a shallow bowl on a neck, its feed held out in front on three struts
  const pts = []; for (let i = 0; i <= 14; i++) { const r = 1.02 * i / 14; pts.push(new THREE.Vector2(r, .42 * r * r)); }
  const st = [0, 1, 2].map(k => { const a = k * 2.0944 + .5; return [rod(.016, 1.02), 3, .46 * Math.cos(a), .66, .46 * Math.sin(a), -Math.sin(a) * .98, 0, Math.cos(a) * .98]; });
  const dish = new THREE.Mesh(merge([[new THREE.LatheGeometry(pts, 40), 2], [new THREE.CylinderGeometry(.13, .08, .2, 12), 3, 0, .98, 0], [new THREE.CylinderGeometry(.10, .22, .26, 12), 3, 0, -.10, 0], ...st]), mat);
  dish.position.set(0, 1.18, 0); dish.rotation.order = 'YXZ'; body.add(dish);
  const root = new THREE.Group(); root.add(body); root.visible = false; for (const m of [body, dish]) { m.frustumCulled = false; m.renderOrder = -6; } scene.add(root);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), up = new THREE.Vector3(0, 1, 0), want = new THREE.Quaternion(), inv = new THREE.Quaternion(), z = new THREE.Vector3(), xx = new THREE.Vector3(), yy = new THREE.Vector3(), bas = new THREE.Matrix4(), SUN1 = new THREE.Vector3(.84, .42, .55).normalize();
  return { meshes: [body, dish], frame(sec, camera, star) {
    root.visible = sec > FROM && sec < TO; if (!root.visible) return;
    const a = camera.aspect, wide = ss((a - .7) / .9), T = Math.tan(camera.fov * Math.PI / 360), u = (sec - FROM) / (TO - FROM);
    // A straight line past the lens and back down to Earth; what falls away is the distance, as fast as the Earth's own
    const far = Math.exp(3.7 * Math.pow(u, 1.7)), d = 400 + 330 * (1 - wide), k = 1 / far, x = .42 - .02 * wide + (.92 + .12 * wide) * k + 1.05 * Math.exp(-u * 8.5), y = -.36 - .10 * wide + (1.28 - .70 * wide) * k + (.42 - .25 * wide) * Math.exp(-u * 8.5);
    const D = d * far; p.set(x * T * a * D, y * T * D, -D); root.position.copy(p).applyMatrix4(camera.matrixWorld);
    // It turns slowly on its long axis, and at 76.3 the wings catch the sun full on: halfway between us and the light
    z.set(-x * T * a, -y * T, 1).normalize().add(SUN1).normalize(); xx.set(.93, -.36 + .10 * Math.sin(sec * .5), 0); xx.addScaledVector(z, -xx.dot(z)).normalize(); yy.crossVectors(z, xx);
    root.quaternion.copy(camera.quaternion).multiply(q.setFromRotationMatrix(bas.makeBasis(xx, yy, z))).multiply(want.setFromEuler(e.set(.10 * (sec - 76.3), .34 * (sec - 76.3), 0))); root.scale.setScalar(82);
    // The dish keeps to the flock
    if (star) { root.updateMatrixWorld(true); p.copy(star).sub(root.position).normalize().applyQuaternion(inv.copy(root.quaternion).invert()); p.y = Math.max(p.y, .12); want.setFromUnitVectors(up, p.normalize()); dish.quaternion.copy(want); }
    // Sun: still low over the limb ahead when it comes by, then round to our side as the Earth turns full
    const s = ss((sec - 75.1) / 1.5); un.uSun.value.set(.10 + .74 * s, -.10 + .52 * s, -1 + 1.55 * s).normalize(); un.uLit.value = 1.25;
    let age = -1; for (const k of pokes.value) if (k.z >= 0 && (age < 0 || k.z < age)) age = k.z;
    const flash = z => z < 0 ? 0 : Math.exp(-z * 7); un.uAge.value = age; un.uTime.value = sec;
    un.uBeat.value = Math.max(flash((sec * .9) % 1 - .05), age < 0 ? 0 : flash(age - .3) + flash(age - .55));
  } };
}
