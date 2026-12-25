// A knock on the glass at any moment of the film. Whatever is behind it flinches: fish bolt from the spot, birds scatter, the sparks of ✻ open round the
// finger and close again. Everything that moves asks this one function how far to jump; the glass itself rings in the last pass (main.js, COMP_FS)
import * as THREE from 'three';
export const POKES = 3;
// x, y on the screen (−1..1), seconds since the knock (−1 = none), width / height
export const pokes = { value: Array.from({ length: POKES }, () => new THREE.Vector4(0, 0, -1, 1)) };
let next = 0;
const born = new Array(POKES).fill(-1e9);
export function poke(x, y, aspect) { pokes.value[next].set(x, y, 0, aspect); born[next] = performance.now(); next = (next + 1) % POKES; }
export function pokeTick() { let on = false; pokes.value.forEach((p, i) => { const age = (performance.now() - born[i]) / 1000; p.z = age < 3.2 ? age : -1; on ||= p.z >= 0; }); return on; }
export function pokeClear() { born.fill(-1e9); pokes.value.forEach(p => { p.z = -1; }); }
export const POKE_VS = `
uniform vec4 uPoke[${POKES}];
// How far something at this place on the screen has jumped; z: how startled it is
vec3 pokeAt(vec2 at, float seed){
  vec3 sum = vec3(0.);
  for (int i = 0; i < ${POKES}; i++) {
    vec4 k = uPoke[i]; if (k.z < 0.) continue;
    vec2 d = (at - k.xy) * vec2(k.w, 1.); float l = length(d) + 1e-4, a = max(0., k.z - l * .22 - seed * .05);
    float bolt = exp(-l * l * 3.2) * smoothstep(0., .16, a) * exp(-a * 1.8) * (.26 + .34 * seed), w = (l - k.z * 1.5) * 4.5, ring = exp(-w * w) * exp(-k.z * 1.9);
    vec2 u = d / l; u = normalize(u + vec2(-u.y, u.x) * (seed - .5) * 1.1);
    sum += vec3(u / vec2(k.w, 1.) * (bolt + .07 * ring), bolt * 2. + ring);
  }
  return sum;
}`;

// What the world does about it, for whatever draws light: a ring of light running out from the place, and a glow where it was struck
export const POKE_LIT = `
uniform vec4 uPoke[${POKES}];
float pokeLit(vec2 at){
  float sum = 0.;
  for (int i = 0; i < ${POKES}; i++) {
    vec4 k = uPoke[i]; if (k.z < 0.) continue;
    float l = length((at - k.xy) * vec2(k.w, 1.)), w = (l - k.z * 1.15) * 5.5;
    sum += (exp(-w * w) * exp(-k.z * 1.2) + exp(-l * l * 9.) * exp(-k.z * 2.6)) * smoothstep(0., .06, k.z);
  }
  return sum;
}`;

// Where the youngest knock lands on a level surface (the sea, the cloud tops), carried along the line of sight as it was when the finger came down.
// out: x, z, seconds since (0 = none), how far off it landed
export function lander() {
  let x = 9, y = 9, on = false; const d = new THREE.Vector3();
  return (camera, height, reach, out) => {
    let k = null; for (const p of pokes.value) if (p.z >= 0 && (!k || p.z < k.z)) k = p;
    if (!k) { out.z = 0; return; }
    if (k.x !== x || k.y !== y || k.z < out.z) {
      x = k.x; y = k.y; d.set(x, y, .5).unproject(camera).sub(camera.position).normalize();
      const far = Math.abs(d.y) > .015 ? (height - camera.position.y) / d.y : -1; on = far > 0 && far < reach;
      if (on) out.set(camera.position.x + d.x * far, camera.position.z + d.z * far, 0, far);
    }
    out.z = on ? Math.max(k.z, 1e-3) : 0;
  };
}
