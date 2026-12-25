// The water a leaping school takes up with it. Every fish drags a sheaf of fine drops and a little mist out of the sea; the sun is straight behind,
// so each drop is dark until it hangs near the light, and then it burns gold
import * as THREE from 'three';
import { SEA_BASE, SEA_COMMON } from './sea-glsl.js';
const VS = SEA_BASE + `
attribute vec4 aF, aS;
uniform float uSimT, uElapsed, uPx;
varying vec3 vC; varying float vMist;
void main(){
  gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vC = vec3(0.); vMist = step(.93, aS.w);
  float age = (aF.z > 30. ? uElapsed : uSimT) - aF.z - aS.z * .16; if (age < 0. || age > 1.9 || uGlow * uSunK < 1e-4) return;
  float a = aS.x * 6.2832, r = sqrt(aS.y), big = clamp(aF.w / 30., .5, 1.8), lift = mix(260. + 720. * aS.w * aS.w / .74, 210. + 180. * aS.y, vMist) * sqrt(big);
  // Drops fall; mist is slowed by the air at once and hangs, drifting downwind
  float drag = vMist > .5 ? (1. - exp(-age * 3.2)) / 3.2 : (1. - exp(-age * .7)) / .7;
  vec3 p = vec3(aF.x, uYs + 2., aF.y) + vec3(cos(a), 0., sin(a)) * (aF.w * .35 * r + (30. + 150. * r) * drag * (1. + vMist)) + vec3(34., 0., -20.) * age;
  p.y += lift * drag - mix(560., 38., vMist) * age * age; if (p.y < uYs - 4.) return;
  vec4 mv = viewMatrix * vec4(p, 1.); float d = -mv.z; if (d < mix(60., 420., vMist)) return;
  gl_Position = projectionMatrix * mv;
  float s = mix(1.1 + 3.4 * pow(fract(aS.x * 37.7), 4.), 70. + 90. * r, vMist) * mix(1., .5 + 1.4 * age, vMist) * uPx / d, want = max(s, 1.7);
  gl_PointSize = min(want * 2., mix(24., 90., vMist));
  vec3 dir = normalize(p - cameraPosition); float mu = max(dot(dir, uSunA), 0.);
  float fwd = .10 + .8 * pow(mu, 14.) + 1.6 * pow(mu, 90.), tw = .55 + .45 * sin(age * (17. + 40. * aS.y) + aS.x * 60.);
  float life = smoothstep(0., .05, age) * (1. - smoothstep(mix(1.1, .35, vMist), mix(1.7, 1.5, vMist), age));
  vC = mix(vec3(1., .78, .50) * 1.5 * tw, vec3(1., .62, .34) * .0040, vMist) * fwd * life * min(1., s * s / (want * want) + .12) * smoothstep(mix(60., 420., vMist), mix(260., 700., vMist), d) * uGlow * uSunK;
}`;
const FS = SEA_COMMON + `
varying vec3 vC; varying float vMist;
void main(){
  vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; float a0 = vMist > .5 ? 1. - r : exp(-r * 4.); if (a0 * max(vC.r, vC.g) < .0008 || !pixAbove()) discard;
  float a = vMist > .5 ? pow(1. - r, 2.) * (.35 + 1.3 * texture2D(uNoise, gl_PointCoord * .23 + gl_FragCoord.xy * .0004).g) : exp(-r * 4.);
  gl_FragColor = vec4(vC * a, 1.);
}`;
export function createSpray(uniforms) {
  const m = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.frustumCulled = false; m.renderOrder = 5;
  m.setExits = foam => {
    const n = foam.length / 4, K = n > 500 ? 26 : 44, F = new Float32Array(n * K * 4), S = new Float32Array(n * K * 4); let sd = 4177;
    const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) { const o = (i * K + k) * 4; F.set(foam.subarray(i * 4, i * 4 + 4), o); S.set([r(), r(), r(), r()], o); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * K * 3), 3)); g.setAttribute('aF', new THREE.BufferAttribute(F, 4)); g.setAttribute('aS', new THREE.BufferAttribute(S, 4));
    m.geometry.dispose(); m.geometry = g; m.count = n * K;
  };
  return m;
}

// What the first fish tears out of the sea: a rope of water that follows its tail up and comes apart into beads. Against a bright sky added light cannot be seen, so these are laid over it:
// each is a small ball lens, dark round its edge, holding the sea and the burning sky upside down and, wherever the sun falls, one hot point. When time slows they hang there
const BEAD_VS = SEA_BASE + `
attribute vec4 aS, aT;
uniform float uPx; uniform vec3 uFrom, uVel; uniform vec2 uAcross;
varying vec2 vSun; varying float vPx, vTw, vStretch; varying vec2 vDir;
void main(){
  gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vSun = vec2(0.); vPx = vTw = 0.; vStretch = 0.; vDir = vec2(0., 1.);
  float wait = aS.x * .19, age = uLensAge - wait + .012; if (age < 0. || age > 1.5) return;
  // Three quarters go up in the rope, slower the later they were let go; the rest is flung round in an arc by the stroke of the tail
  float rope = step(.30, aT.x), a = aS.y * 6.2832, r = sqrt(aS.z), k = 1. - aS.x;
  // The rope is a handful of strands, each let go from its own place on the body and pulled thin before it beads up
  float strand = floor(aS.y * 9.); a = mix(a, strand * 2.39996 + .34 * (aT.z - .5), rope); r = mix(r, .35 + .65 * fract(strand * .618) + .14 * (aT.w - .5), rope);
  vec2 side = uAcross * cos(a) + vec2(-uAcross.y, uAcross.x) * sin(a);
  float up = uVel.y * mix(.35 + .95 * aT.y * aT.y, .06 + 1.10 * pow(k, 1.1 + .5 * fract(strand * .37)) + .05 * (aT.y - .5), rope), out_ = mix(60. + 190. * aT.z, 3. + 34. * r * (.15 + aS.x) + 16. * (aT.w - .5) * aS.x, rope);
  float after = mix(.8, .35 + 1.75 * k * k, rope); vec3 v = vec3(uVel.x * after, up, uVel.z * after) + vec3(side.x, 0., side.y) * out_ + vec3(uAcross.x, 0., uAcross.y) * 120. * (1. - rope) * (aT.y - .35);
  vec3 p = uFrom + vec3(side.x, 0., side.y) * (4. + 9. * r) + v * age - vec3(0., 650. * age * age, 0.); if (p.y < uYs - 6.) return;
  vec4 mv = viewMatrix * vec4(p, 1.); float d = -mv.z; if (d < 60.) return;
  gl_Position = projectionMatrix * mv; vec2 at = gl_Position.xy / gl_Position.w;
  float s = .17 + .26 * aS.w + 1.15 * pow(aS.w, 9.); float px = s * uPx / d; vPx = max(px, .75); vStretch = .65 * smoothstep(.16, .0, age) * rope;
  gl_PointSize = min(vPx * 2. * (1. + vStretch) + 1., 72.);
  vec4 sc = projectionMatrix * vec4(mat3(viewMatrix) * uSunA, 0.); vSun = (sc.xy / max(sc.w, 1e-3) - at) * vec2(uRes.x / uRes.y, 1.);
  vTw = min(1., px * px / (vPx * vPx) + .35) * (.5 + .5 * sin(uLensAge * (9. + 26. * aT.w) + aT.z * 60.)) * (1. - smoothstep(1.1, 1.5, age));
}`;
const BEAD_FS = SEA_COMMON + `
varying vec2 vSun; varying float vPx, vTw, vStretch; varying vec2 vDir;
void main(){
  if (!pixAbove()) discard;
  vec2 q = (gl_PointCoord * 2. - 1.) * vec2(1., -1.) * (1. + 1. / max(vPx, 1.)); q.x *= 1. + vStretch * 1.6; float r = length(q), w = 1. / max(vPx, 1.), a = 1. - smoothstep(1. - w, 1. + w, r); if (a < .01) discard;
  // Upside down: the sky lies in the bottom of the bead, the sea in the top, and it all bends away to dark at the rim
  float y = q.y + .25 * q.x * q.x * sign(q.y), sky = smoothstep(.16, -.20, y), rim = smoothstep(.62, 1., r);
  vec3 c = mix(vec3(.030, .060, .072), mix(vec3(1.35, .78, .40), vec3(.80, .46, .36), smoothstep(-.15, -.9, y)), sky) * uGlow; c *= 1. - .82 * rim;
  c += vec3(.30, .34, .38) * smoothstep(.70, .86, r) * smoothstep(1., .90, r) * smoothstep(.2, .9, q.y) * .5;
  vec2 hot = -vSun * .52; float l = length(hot); hot *= min(1., .74 / max(l, 1e-3)); float near = exp(-dot(vSun, vSun) * 5.);
  c += vec3(1., .84, .58) * uGlow * uSunK * (exp(-dot(q - hot, q - hot) * mix(30., 5., smoothstep(4., 1., vPx))) * (2.2 + 5. * near) * (.15 + 1.2 * vTw * vTw) + .55 * near * (1. - rim));
  gl_FragColor = vec4(c, a * mix(.88, .42 + .5 * vTw, smoothstep(3., 1., vPx)));
}`;
export function createBeads(uniforms, from, vel, across) {
  let sd = 90210; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647, n = 3200, S = new Float32Array(n * 4), T = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) { S[i] = r(); T[i] = r(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 4)); g.setAttribute('aT', new THREE.BufferAttribute(T, 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...uniforms, uFrom: { value: new THREE.Vector3(...from) }, uVel: { value: new THREE.Vector3(...vel) }, uAcross: { value: new THREE.Vector2(...across) } }, vertexShader: BEAD_VS, fragmentShader: BEAD_FS,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  m.frustumCulled = false; m.renderOrder = 6; m.visible = false; return m;
}
