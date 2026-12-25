// The air the lead fish tears loose on its climb: two silver ribbons wound off the tail, one for each side of the stroke, that loosen, wobble and
// chase it up. Lit from above, so every bead carries the bright window of the surface on its crown
import * as THREE from 'three';
const VS = `
attribute vec4 aP, aV; attribute vec2 aR;
uniform float uElapsed, uPx, uYs;
varying vec3 vC; varying float vS;
void main(){
  gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vC = vec3(0.); vS = 1.;
  float age = uElapsed - aP.w, life = .9 + 1.3 * aR.y; if (age < 0. || age > life) return;
  float f = (1. - exp(-3.2 * age)) / 3.2, z = aV.w, wob = age * (7. + 6. * aR.x) + aR.y * 40.;
  vec3 p = aP.xyz + aV.xyz * f + vec3(sin(wob), 0., cos(wob * .8)) * (3. + z) * min(age * 1.6, 1.);
  p.y += (34. + z * 11.) * max(age - .3 * (1. - exp(-3.3 * age)), 0.); if (p.y > uYs - 6.) return;
  vec4 mv = viewMatrix * vec4(p, 1.); float d = -mv.z; if (d < 50.) return;
  gl_Position = projectionMatrix * mv;
  float s = z * uPx / d, want = max(s, 1.5); gl_PointSize = min(want * 2., 60.); vS = clamp(s / 8. - .25, 0., 1.);
  float up = .55 + .45 * smoothstep(-420., -20., p.y - uYs), tw = .7 + .3 * sin(wob * 1.7);
  vC = vec3(.62, .92, .98) * .8 * up * tw * smoothstep(0., .05, age) * (1. - smoothstep(life * .55, life, age)) * min(1., s * s / (want * want) + .1) * exp(-d * .0009) * smoothstep(50., 140., d);
}`;
const FS = `
varying vec3 vC; varying float vS;
void main(){
  vec2 q = gl_PointCoord * 2. - 1.; float r = length(q); if (r > 1.) discard;
  float rim = smoothstep(.55, .9, r) * (1. - smoothstep(.9, 1., r)), crown = exp(-dot(q + vec2(-.1, .5), q + vec2(-.1, .5)) * 9.), dot_ = exp(-r * r * 3.5);
  gl_FragColor = vec4(vC * mix(dot_ * 1.1, rim * (.28 + .5 * smoothstep(.2, -.9, q.y)) + crown * 1.25 + .05, vS), 0.);
}`;
export function createWake(uniforms) {
  const m = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  m.frustumCulled = false; m.renderOrder = 6;
  // rows: x y z born | vx vy vz size | r r
  m.setRows = rows => {
    const n = rows.length / 10, P = new Float32Array(n * 4), V = new Float32Array(n * 4), R = new Float32Array(n * 2), g = new THREE.BufferGeometry();
    for (let i = 0; i < n; i++) { P.set(rows.slice(i * 10, i * 10 + 4), i * 4); V.set(rows.slice(i * 10 + 4, i * 10 + 8), i * 4); R.set(rows.slice(i * 10 + 8, i * 10 + 10), i * 2); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aP', new THREE.BufferAttribute(P, 4)); g.setAttribute('aV', new THREE.BufferAttribute(V, 4)); g.setAttribute('aR', new THREE.BufferAttribute(R, 2));
    m.geometry.dispose(); m.geometry = g;
  };
  return m;
}
// Turning into a bird, it sheds its scales: they come away flank by flank as the wings open, hang about it and flutter down to the sea, each one a
// small mirror that catches the sun for an instant every time it turns
const SVS = `
attribute vec4 aP, aV; attribute vec4 aR;
uniform float uElapsed, uYs; uniform vec3 uSunA;
varying vec2 vQ; varying vec3 vC; varying float vA;
void main(){
  gl_Position = vec4(2., 2., 2., 1.); vQ = position.xy; vC = vec3(0.); vA = 0.;
  float age = uElapsed - aP.w, life = 1.0 + 1.3 * aR.y; if (age < 0. || age > life) return;
  float f = (1. - exp(-1.9 * age)) / 1.9;
  vec3 p = aP.xyz + aV.xyz * f; p.y -= 38. * (age - f); p.xz += vec2(sin(age * 3.1 + aR.x * 40.), cos(age * 2.6 + aR.y * 40.)) * 9. * min(age, 1.);
  if (p.y < uYs) return;
  // Tumbling about an axis of its own
  float a = age * (5. + 9. * aR.z) + aR.x * 6.28; vec3 ax = normalize(vec3(aR.x - .5, aR.y - .5, aR.z - .5) + vec3(.01, .3, 0.));
  vec3 e = normalize(cross(ax, vec3(.31, .17, .93))), g = cross(ax, e), n = cos(a) * e + sin(a) * g, t = normalize(cross(n, ax));
  float s = aV.w * smoothstep(0., .12, age) * (1. - smoothstep(life - .5, life, age));
  p += (t * position.x + ax * position.y * .82) * s; vec4 mv = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv; vec3 V = normalize(cameraPosition - p);
  // Edge on to the light it is a dark chip; square to the half-way line it flashes; with the sun behind it lets some through
  float spec = pow(abs(dot(n, normalize(V + normalize(uSunA)))), 9.), thru = pow(abs(dot(n, normalize(uSunA))), 1.5);
  vC = mix(vec3(.060, .058, .075), vec3(.30, .36, .46), .5 + .5 * n.y) + vec3(.55, .26, .10) * thru * .5 + vec3(1., .93, .80) * spec * 6.; vA = .92;
}`;
const SFS = `
varying vec2 vQ; varying vec3 vC; varying float vA;
void main(){
  // A scale: round at the free end, cut square where it sat
  float r = length(vec2(vQ.x * 1.04, max(vQ.y, 0.))); if (r > 1. || vQ.y < -.72) discard;
  float ring = .82 + .18 * cos(r * 19.); gl_FragColor = vec4(vC * ring, vA);
}`;
export function createScales(uniforms) {
  const g0 = new THREE.PlaneGeometry(2, 2), m = new THREE.Mesh(new THREE.InstancedBufferGeometry(), new THREE.ShaderMaterial({ uniforms, vertexShader: SVS, fragmentShader: SFS, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  m.frustumCulled = false; m.renderOrder = 6; m.visible = false;
  // rows: x y z born | vx vy vz size | r r r r
  m.setRows = rows => {
    const n = rows.length / 12, col = o => { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) a[i * 4 + j] = rows[i * 12 + o + j]; return new THREE.InstancedBufferAttribute(a, 4); };
    const g = new THREE.InstancedBufferGeometry(); g.index = g0.index; g.setAttribute('position', g0.attributes.position); g.setAttribute('aP', col(0)); g.setAttribute('aV', col(4)); g.setAttribute('aR', col(8)); g.instanceCount = n;
    m.geometry.dispose(); m.geometry = g;
  };
  return m;
}
