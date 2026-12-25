// What really lies behind a screen: a cable on its way across the deep. It hangs behind the falling glass where the water is at its blackest,
// thick as an arm, wound with wire, a repeater every so often; and what people type runs along it as light, always two knocks close together, in the colours of the three.
// Each time the double knock goes through the school (10.95, 12.65, 14.35, 16.05) the brightest pair sets out along it
import * as THREE from 'three';
import { pokes } from './poke.js';
const PTS = [[-2264, -143, -497], [-1487, -398, -963], [-904, -591, -1292], [-487, -741, -1551], [-91, -890, -1841], [377, -1045, -2269], [995, -1210, -2908], [1867, -1386, -3838], [3007, -1610, -5028]];
const FROM = 6.2, TO = 16.9;   // seconds of dive (film time − 5.3)

const LIGHT = `
uniform float uSec, uUp, uTap; varying float vS;
// Two short lengths of light and the glow they drag behind them; dir = which way they run
#ifndef SOFT
#define SOFT 0.
#endif
float dash(float a){ return smoothstep(22. + SOFT * 2., -SOFT, a) * exp(min(a + SOFT, 0.) / (58. + SOFT * .3)); }
float pair(float x, float dir){ x *= dir; return dash(x) + .85 * dash(x + 170.); }
float train(float s, float go, float gap, float dir){ return pair((mod(s * dir - go, gap) - gap * .62) * dir, dir); }
vec3 packets(float s, float L){
  vec3 c = vec3(0.); float t = uSec;
  // Endless traffic: each colour has its own spacing, speed and way
  c += vec3(1., .47, .22) * train(s, t * 820., 2350., 1.) + vec3(.16, .95, .52) * train(s, t * 640. + 900., 2900., 1.) + vec3(.26, .50, 1.) * train(s, t * 980. + 300., 2600., -1.);
  for (int i = 0; i < 4; i++) { float a = t - (10.75 + 1.7 * float(i)); if (a > 0. && a < 4.) c += vec3(1., .82, .52) * 1.9 * pair(s - a * 2300., 1.); }
  if (uTap >= 0.) c += vec3(1., .82, .52) * 1.9 * (pair(s - 2300. - uTap * 2600., 1.) + pair(s - 2300. + uTap * 2600., -1.)) * exp(-uTap * .8);
  return c * uUp;
}`;
const VS = `
attribute vec3 mid; attribute float along; uniform float uR; varying float vS; varying vec3 vN, vV; varying float vD, vA;
void main(){
  vec3 n = normalize(position - mid); vS = along;
  // Repeaters: a stout sleeve every 1150
  float q = abs(mod(along, 1150.) - 575.), sleeve = 1. + .95 * smoothstep(92., 62., q) + .25 * smoothstep(120., 92., q);
  vec3 w = mid + n * uR * mix(sleeve, 1., step(30., uR)); vA = atan(n.y, n.z);
  vec4 p = viewMatrix * vec4(w, 1.); vV = -p.xyz; vD = length(p.xyz); vN = mat3(viewMatrix) * n; gl_Position = projectionMatrix * p; }`;
const CORE = LIGHT + `
varying vec3 vN, vV; varying float vD, vA; uniform float uL;
void main(){
  vec3 n = normalize(vN), v = normalize(vV); float up = .5 + .5 * n.y, q = abs(mod(vS, 1150.) - 575.), sl = smoothstep(95., 85., q);
  float wind = .5 + .5 * sin(vS * .42 + vA * 6.); wind = mix(wind, .5, max(sl, smoothstep(900., 2200., vD)));
  float fog = exp(-vD / 1500.);
  vec3 c = vec3(.018, .052, .085) * (.25 + 1.5 * up * up) * (.65 + .5 * wind) + vec3(.03, .10, .15) * pow(1. - max(dot(n, v), 0.), 3.);
  c = mix(c, vec3(.05, .07, .08) * (.3 + 1.6 * up), sl);
  c += packets(vS, uL) * (.35 + .95 * (1. - wind)) * mix(1., .25, sl) * 1.7 * (.35 + .65 * max(dot(n, v), 0.));
  c += vec3(1., .25, .12) * sl * smoothstep(10., 4., q) * 1.6 * (.25 + exp(-mod(uSec * 1.0, 1.7) * 5.)) * uUp;
  gl_FragColor = vec4(c, uUp * fog * 1.25);
}`;
const HALO = '#define SOFT 55.\n' + LIGHT + `
varying vec3 vN, vV; varying float vD, vA; uniform float uL;
void main(){ float k = max(dot(normalize(vN), normalize(vV)), 0.); gl_FragColor = vec4(packets(vS, uL) * pow(k, 5.) * .34 * exp(-vD / 1500.), 0.); }`;

export function createCable(scene) {
  const curve = new THREE.CatmullRomCurve3(PTS.map(p => new THREE.Vector3(...p))), L = curve.getLength();
  const tube = (R, rows, sides) => {
    const g = new THREE.TubeGeometry(curve, rows, R, sides, false), n = g.attributes.position.count, mid = new Float32Array(n * 3), along = new Float32Array(n), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const r = Math.floor(i / (sides + 1)), u = r / rows; curve.getPointAt(u, v); mid.set([v.x, v.y, v.z], i * 3); along[i] = u * L; }
    g.setAttribute('mid', new THREE.BufferAttribute(mid, 3)); g.setAttribute('along', new THREE.BufferAttribute(along, 1)); return g; };
  const un = { uSec: { value: 0 }, uUp: { value: 0 }, uTap: { value: -1 }, uL: { value: L } };
  const make = (R, rows, sides, fs, dst, order) => { const m = new THREE.Mesh(tube(R, rows, sides), new THREE.ShaderMaterial({ uniforms: { ...un, uR: { value: R } }, vertexShader: VS, fragmentShader: fs, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: dst ? THREE.OneFactor : THREE.SrcAlphaFactor, blendDst: dst ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = order; scene.add(m); return m; };
  const meshes = [make(7, 900, 10, CORE, false, 2), make(60, 300, 14, HALO, true, 2.5)];
  const ss = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  return { meshes, frame(sec) {
    const on = sec > FROM && sec < TO; for (const m of meshes) m.visible = on; if (!on) return;
    un.uSec.value = sec; un.uUp.value = ss((sec - FROM) / 2.4) * (1 - ss((sec - 15.2) / 1.7));
    let a = -1; for (const p of pokes.value) if (p.z >= 0 && (a < 0 || p.z < a)) a = p.z; un.uTap.value = a;
  } };
}
