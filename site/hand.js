// The school gathers into one open hand against the light, presses the sea's surface from below and lets go.
// The second pane of glass in the film is the water: this is the same knock, from the other side.
import * as THREE from 'three';
import { SEA_COMMON } from './sea-glsl.js';

// Bones in the hand's own plane, 1 = wrist to the tip of the middle finger. x to the thumb's side, y along the fingers
const PALM = [[.0, .02], [.30, .30], [.05, .47], [-.09, .46], [-.21, .40]];
const FINGERS = [   // root, angle from straight up (positive leans to the thumb), bone lengths, radius
  [[.13, .16], 47, [.19, .15, .12], .062],
  [[.145, .455], 13, [.23, .14, .11], .049],
  [[.045, .485], 1.5, [.25, .16, .115], .051],
  [[-.055, .47], -8.5, [.235, .145, .11], .048],
  [[-.15, .425], -21, [.18, .105, .095], .042],
];
const N = 11000;
export function createHand(uniforms) {
  let sd = 90217; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const A = new Float32Array(N * 4), B = new Float32Array(N * 4), inPalm = (x, y) => {
    // Rounded trapezoid from wrist to knuckles
    const v = Math.min(1, Math.max(0, y / .47)), hw = .125 + .085 * Math.sin(Math.min(1, v * 1.25) * 1.5708), c = .005 * v;
    return y > -.02 && y < .475 + .02 * Math.cos((x - .02) * 7) && Math.abs(x - c) < hw;
  };
  // Share out the fish by area: palm, forearm, five fingers
  const area = FINGERS.map(f => f[2].reduce((a, b) => a + b) * f[3] * 1.9), palm = .17, arm = .30, total = area.reduce((a, b) => a + b) + palm + arm;
  for (let i = 0; i < N; i++) {
    let k = r() * total, id = -2, x, y, z, along = 0;
    if (k < palm) { id = -1; do { x = -.24 + .5 * r(); y = -.03 + .52 * r(); } while (!inPalm(x, y)); z = (r() - .5) * .13; along = y; }
    else if ((k -= palm) < arm) { // the forearm, fraying out into the open water
      const v = Math.pow(r(), .8); y = -v * 1.35; x = (r() + r() - 1) * (.115 + .05 * v + .30 * v * v); z = (r() - .5) * .16; along = y;
    } else { k -= arm; id = 0; while (id < 4 && k > area[id]) k -= area[id++]; along = r(); x = Math.pow(r(), .72) * (r() < .5 ? -1 : 1); z = r() * 2 - 1; y = 0; }
    A.set([x, y, z, id], i * 4); B.set([r(), r(), r(), along], i * 4);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([1,0,0, .21,.23,0, .21,0,.15, .21,-.22,0, .21,0,-.15, -.65,0,0, -1,.29,0, -.86,0,0, -1,-.29,0], 3));
  g.setIndex([0,1,2,0,2,3,0,3,4,0,4,1,5,2,1,5,3,2,5,4,3,5,1,4,5,6,7,5,7,8]);
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = N;
  const own = { uHand: { value: new THREE.Matrix4() }, uAct: { value: new THREE.Vector4() }, uBulk: { value: 1 } };   // gather, press, let go, time
  const vertexShader = `
    attribute vec4 aA, aB; uniform mat4 uHand; uniform vec4 uAct; uniform float uBulk;
    varying vec3 vWorld; varying float vFlash, vEdge, vGold;
    const float D2R = .0174533;
    // Where a point of the hand is, given how far the fingers curl
    vec3 limb(vec4 a, float along, float curl) {
      if (a.w < -.5) return a.xyz;
      vec2 root; float ang, rad; vec3 bone;
      ${FINGERS.map((f, i) => `if (a.w ${i < 4 ? '< ' + i + '.5' : '> 3.5'}) { root = vec2(${f[0].map(v => v.toFixed(4))}); ang = ${(f[1]).toFixed(2)}; bone = vec3(${f[2].map(v => v.toFixed(4))}); rad = ${f[3].toFixed(4)}; }`).join('\n      else ')}
      float len = bone.x + bone.y + bone.z, s = along * (len + rad * .6), bend = 0.; vec3 p = vec3(0.); vec2 d;
      // Three joints; the finger bends out of the plane, toward -z (the viewer)
      float a1 = curl * .55, a2 = curl * 1.05, a3 = curl * .8, q = min(s, bone.x);
      p += q * vec3(0., cos(a1), -sin(a1)); s -= q;
      q = min(max(s, 0.), bone.y); p += q * vec3(0., cos(a1 + a2), -sin(a1 + a2)); s -= q;
      q = max(s, 0.); p += q * vec3(0., cos(a1 + a2 + a3), -sin(a1 + a2 + a3));
      float knuckle = 1. + .10 * exp(-pow((along * len - bone.x) / .03, 2.)) + .08 * exp(-pow((along * len - bone.x - bone.y) / .025, 2.));
      float tip = sqrt(max(0., 1. - pow(max(0., (along - .9) / .1), 2.)));
      p.x += a.x * rad * knuckle * mix(1.08, .82, along) * tip; p.z += a.z * rad * .8 * tip * sqrt(max(0., 1. - a.x * a.x));
      float c = cos(ang * D2R), n = sin(ang * D2R);
      return vec3(root + vec2(c * p.x + n * p.y, -n * p.x + c * p.y), p.z);
    }
    void main() {
      float t = uAct.w, id = aA.w;
      // They keep swimming: up the arm and out along the fingers, round and round
      float speed = id > -.5 ? .34 + .1 * aB.y : .16, al = aB.w, live = 1.; vec4 a = aA;
      if (id > -.5) { al = fract(aB.w + t * speed); live = smoothstep(0., .06, al) * smoothstep(1., .97, al); }
      else { a.y += .035 * sin(t * 2.6 + aB.x * 6.28); a.x += .010 * sin(t * 3.7 + aB.y * 6.28 + a.y * 9.); }
      float curl = .22 + .10 * sin(t * 2.2 + id * .7) - .22 * uAct.y;
      vec3 p = limb(a, al, curl), ahead = limb(vec4(a.x, a.y + .02, a.z, id), min(1., al + .03), curl);
      vec3 fwd = ahead - p; fwd = normalize(fwd + vec3(.25 * sin(t * 4. + aB.x * 19.), .0, .3 * sin(t * 3.1 + aB.y * 23.)) * length(fwd) + vec3(0., 1e-4, 0.));
      // Gathering: streams wheel in from all round, the arm first and the fingertips last
      float order = id > -.5 ? .45 + .35 * al : clamp(.30 + .3 * a.y, .0, .42);
      float g = clamp((uAct.x - order * .62 - .10 * aB.z) / .28, 0., 1.), e = g * g * (3. - 2. * g), o = 1. - e;
      float th = aB.x * 6.283 + o * (1.4 + aB.y); vec3 far = vec3(cos(th) * (1.1 + aB.y), sin(th) * (1.0 + aB.z) - .5, (aB.y - .5) * 1.6 + .5);
      vec3 q = mix(far, p, e) + .10 * o * e * vec3(sin(aB.z * 30. + t * 5.), cos(aB.x * 30. + t * 4.), 0.);
      vec3 come = normalize(p - far + vec3(-sin(th), cos(th), 0.) * 1.2); fwd = normalize(mix(come, fwd, smoothstep(.55, 1., e)));
      // Letting go: a shock runs out from the middle of the palm and every fish bolts
      if (g <= 0. || live <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
      float b = max(0., uAct.z - .25 * length(p.xy - vec2(0., .4))); 
      vec3 away = normalize(vec3(p.xy - vec2(.0, .32), .25 * (aB.x - .5)) + .5 * (vec3(aB.x, aB.y, aB.z) - .5)); 
      q += away * (2.6 * b * b + .35 * b) * (.6 + .9 * aB.y); fwd = normalize(mix(fwd, away, smoothstep(.0, .12, b)));
      vec3 up = abs(fwd.z) > .9 ? vec3(0., 1., 0.) : vec3(0., 0., 1.), side = normalize(cross(fwd, up)); up = cross(side, fwd);
      float swing = sin((22. + 16. * b) * t + 23. * aB.z), roll = 1.2 * sin(t * 2.3 + aB.y * 9.) + 1.57 * step(.5, aB.x);
      vec3 body = position; body.z += swing * .28 * max(0., -body.x); body.yz = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * body.yz;
      float size = uBulk * (.0125 + .010 * aB.z) * live * smoothstep(0., .25, g) * (1. - smoothstep(.75, 1.15, b));
      q.z += .10 * uAct.y * (1. - o) * smoothstep(-1.2, .2, p.y) * -1.;
      vec4 w = uHand * vec4(q + mat3(fwd, up, side) * body * size, 1.); vWorld = w.xyz;
      vFlash = pow(max(0., cos(roll * 2. + t * 3. + p.y * 9.)), 18.) * (.2 + .8 * aB.z) + .22 * smoothstep(.0, .05, b) * smoothstep(.22, .06, b);
      // The palm lands, and the knock goes through them as light: a ring from the middle of the hand to the tips, each fish turning its flank as it passes
      // Two knocks, like all of them
      vGold = 0.; for (int k = 0; k < 2; k++) { float since = t - 27.60 - .27 * float(k), x = since * 2.5 - length(p.xy - vec2(0., .32)) - .02; if (since > 0.) vGold += (exp(-x * x * 95.) + .16 * step(0., x) * exp(-x * 5.)) * (.35 + .65 * aB.z); }
      vEdge = aB.y;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const fragmentShader = SEA_COMMON + `
    varying vec3 vWorld; varying float vFlash, vEdge, vGold;
    void main() {
      vec3 col = vec3(.003, .012, .018) + vec3(.16, .30, .34) * vFlash + vec3(1.5, .92, .42) * vGold;
      gl_FragColor = vec4(mix(col, seaFog(col, vWorld), .40 * (1. - .6 * min(vGold, 1.))), 1.);   // half the haze: it has to stay cut out against the sun
    }`;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...uniforms, ...own }, vertexShader, fragmentShader, side: THREE.DoubleSide }));
  m.frustumCulled = false; m.visible = false; 
  const bump = (x, a, b, c, d) => ss((x - a) / (b - a)) * (1 - ss((x - c) / (d - c)));
  const ss = x => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x));
  m.pose = (t, sec, M, light) => {
    g.instanceCount = light ? 6600 : N; own.uBulk.value = light ? 1.28 : 1;   // fewer and bigger on phones that render at one pixel per point or less
    own.uHand.value.copy(M);
    // It draws back a little toward us, then pushes
    const press = ss((sec - 27.35) / .3) - .55 * bump(sec, 26.5, 27.2, 27.2, 27.5);
    own.uAct.value.set(Math.min(1.3, Math.max(0, (t - 7.33) / .46)), press, Math.max(0, (sec - 28.0) * .85), sec);
    const u = uniforms, k = ss((t - 7.42) / .3) * (1 - ss((sec - 27.9) / .9));
    u.uPart.value.set(...M.mid, k); u.uPartAx.value.set(...M.axis, M.D); u.uPartR.value = M.R;
    u.uTouch.value.set(...M.touch, Math.max(0, sec - 27.6), sec > 27.6 && sec < 31.5 ? 1 : 0);
  };
  return m;
}
