// The broken screen is still on. Down in the dark every piece of it goes on showing somebody's night: a page, a chat, a film, some code.
// Thousands of small lights sink together, and each keeps its colour as it folds into a fish
import { POKE_VS } from './poke.js';
import * as THREE from 'three';

// When they come on, in played seconds since the first knock, and when the light has gone over into the school
export const LIVE = `
uniform float uLive;
float scrH(float n){ return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
float scrH2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// Mostly the white of a page at night; then the blues, ambers, greens and pinks of everything else
vec3 scrTint(float id){
  float h = scrH(id + 1.3);
  return h < .26 ? vec3(.86, .93, 1.) : h < .44 ? vec3(.22, .58, 1.) : h < .60 ? vec3(1., .56, .20) : h < .74 ? vec3(.18, .92, .62) : h < .86 ? vec3(.62, .40, 1.) : h < .95 ? vec3(1., .34, .52) : vec3(1., .86, .50);
}
// Lamps of a town coming on: not all at once, each with a stutter
float scrOn(float id, float t){
  float at = 3.05 + 2.5 * scrH(id + 7.7) + .9 * scrH(id + 2.9) * scrH(id + 5.1), a = t - at;
  float on = smoothstep(0., .07, a) * (1. - .75 * step(.10, a) * step(a, .16)) * (1. - .45 * step(.24, a) * step(a, .27));
  // Some lie face down or gave out in the fall; a few are turned right up
  float level = scrH(id + 11.9); level = level < .34 ? .03 : .16 + 1.05 * pow((level - .34) / .66, 2.2);
  return level * on * (.55 + .45 * smoothstep(.3, .9, a)) * (1. - smoothstep(12.2, 15.6, t));
}`;
// p: place on the old screen in CSS pixels; px: how many of them one drawn pixel spans
export const SCREEN_FACE = LIVE + `
float in_(float x, float aa){ return clamp(.5 - x / (2. * aa), 0., 1.); }
vec3 liveFace(vec2 p, float id, float t, float px){
  float fine = scrH(id + 6.6) < .6 ? .58 : 1.; p /= fine; px /= fine;
  float kind = scrH(id + 4.1), aa = px * .7 + .3, far = smoothstep(1.6, 5., px); vec3 tint = scrTint(id);
  if (kind > .80) {
    // A film: broad shapes of light sliding, a cut every couple of seconds
    float cut = floor(t * .55 + scrH(id) * 9.), a = scrH(cut + id) * 6.28; vec2 q = p * .019 + vec2(t * .25, scrH(cut) * 7.);
    float w = .5 + .5 * sin(dot(q, vec2(cos(a), sin(a))) * 2.3 + sin(q.y * 1.7 + t * .8));
    return mix(tint * vec3(.34, .30, .46), mix(tint, vec3(1., .92, .82), .45), w * w) * (.55 + .5 * w);
  }
  float rowH = kind < .30 ? 13. : 8., y = p.y + (kind < .55 ? -t * (4. + 7. * scrH(id + 8.)) : 0.), row = floor(y / rowH), v = abs(fract(y / rowH) - .5) * rowH;
  float colW = 74., cx = floor(p.x / colW), u = p.x - cx * colW, h = scrH2(vec2(row, cx + id)), len = colW * (.34 + .52 * h);
  if (kind < .30) {
    // A chat: bubbles left and right
    float me = step(.5, scrH2(vec2(row, id + 3.))), x0 = me > .5 ? colW - 6. - len : 6., bub = in_(v - 4.6, aa) * in_(abs(u - x0 - len * .5) - len * .5, aa) * step(.16, h);
    vec3 c = tint * .16 + bub * mix(tint * 1.05, vec3(.80, .84, .92), me * .55);
    return mix(c, tint * .55, far);
  }
  float wordy = .62 + .38 * step(.22, fract(u * .11 + h * 7. + floor(u * .055 + h * 3.) * .37)), line = in_(v - 1.35, aa) * in_(abs(u - 6. - len * .5) - len * .5, aa) * step(.18, h) * wordy;
  // Now and then a picture stands in the column instead of words
  float pic = step(.86, scrH2(vec2(floor(row / 7.), cx + id * 3.))) * in_(abs(u - colW * .5) - colW * .40, aa);
  line = mix(line, .55 + .35 * sin(u * .09 + row * .8 + id), pic);
  // A page is bright with dark lines, an editor dark with bright ones
  if (kind < .55) return mix(tint * mix(1., .20, line), tint * .72, far);
  vec3 word = mix(tint, scrTint(floor(h * 40.)), .6);
  return mix(tint * .10 + word * line * 1.25, tint * .36, far);
}`;

// The light each piece throws into the water round it: one soft point per piece, following its place in the state texture
const HALO_VS = LIVE + `
uniform highp sampler2D uState; uniform float uPass, uPx, uGain; uniform vec3 uGuides; attribute float aId; attribute float aR; varying vec3 vC;
void main(){
  vec4 s0 = texelFetch(uState, ivec2(int(aId + .5), 0), 0), s3 = texelFetch(uState, ivec2(int(aId + .5), 3), 0);
  vec4 mv = viewMatrix * vec4(s0.xyz, 1.); float d = max(-mv.z, 1.), size = aR * s3.x * 5.2 * uPx / d;
  float on = scrOn(aId, uPass) * (1. - .55 * s0.w);
  gl_Position = projectionMatrix * mv; gl_PointSize = min(size, 420.);
  bool guide = aId == uGuides.x || aId == uGuides.y || aId == uGuides.z;
  if (mv.z > -30. || (on < .05 && !guide) || size < 1.5) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  vec3 tint = scrTint(aId);
  if (aId == uGuides.x || aId == uGuides.y || aId == uGuides.z) { tint = (aId == uGuides.x ? vec3(1., .40, .20) : aId == uGuides.y ? vec3(.16, .86, .55) : vec3(.27, .50, 1.)); on = 1.5 * smoothstep(3.2, 4.2, uPass) * (1. - smoothstep(8.2, 9.4, uPass)); gl_PointSize = min(size * 1.25, 480.); }
  // Water eats the warm end first: far lights turn blue and small
  vC = tint * exp(-vec3(1.15, .52, .40) * d * .00125) * on * uGain * smoothstep(30., 150., d) * min(1., size * size / 160.);
}`;
const HALO_FS = `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r >= 1.) discard; float w = 1. - r; gl_FragColor = vec4(vC * (.55 * w * w * w * w + .16 * w * w), 0.); }`;

// Night water: what each fish leaves behind it. A string of plankton lights along the path its tail has just cut, curling apart as it fades
const WAKE_VS = POKE_VS + `
uniform highp sampler2D uState; uniform float uPass, uPx, uSeaT; attribute vec4 aW; attribute vec3 aJ; varying vec3 vC;
vec3 rot(vec4 q, vec3 p){ return p + 2.*cross(q.xyz, cross(q.xyz,p) + q.w*p); }
float nightAt(float t){ return smoothstep(10.2,12.,t)*(1.-smoothstep(15.2,17.6,t)); }
void main(){
  int id = int(aW.x + .5); gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vC = vec3(0.);
  float night = nightAt(uPass); if (night < .002) return;
  vec4 s3 = texelFetch(uState, ivec2(id, 3), 0), mv4 = texelFetch(uState, ivec2(id, 4), 0); if (s3.x <= .001 || s3.z < .5 || s3.w > .5) return;
  vec3 c = texelFetch(uState, ivec2(id, 0), 0).xyz; vec4 q = texelFetch(uState, ivec2(id, 1), 0);
  float len = mv4.w * s3.x, k = aW.y, ph = mv4.y - k * 7.;
  vec3 p = c + rot(q, vec3(-(.70 + 7.0 * k) * len, len * (.05 + .30 * k) * aJ.y, len * (.32 * sin(ph) * (1. - .5 * k) + (.05 + .28 * k) * aJ.z)));
  p += vec3(sin(uSeaT * 1.3 + aW.w * 40.), cos(uSeaT * 1.1 + aW.w * 70.), 0.) * len * .22 * k;
  vec4 mv = viewMatrix * vec4(p, 1.); float d = -mv.z; if (d < 40.) return;
  vec4 at = projectionMatrix * viewMatrix * vec4(c, 1.); vec3 jump = at.w > 20. ? pokeAt(at.xy / at.w, fract(float(id) * .618034)) : vec3(0.); mv.xy += jump.xy / vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * at.w;
  float s = uPass - 10.9 - length(p.xy - cameraPosition.xy) * .00115 - abs(p.z - cameraPosition.z) * .00035, a = mod(s, 1.7), b = mod(s - .27, 1.7);
  float hit = step(0., s) * (exp(-a * 7.) * smoothstep(0., .03, a) + .8 * exp(-b * 7.) * smoothstep(0., .03, b));
  hit += jump.z * .9;
  float size = (1.3 + 4.6 * pow(aW.z, 5.)) * uPx / d, want = max(size, 1.6);
  gl_Position = projectionMatrix * mv; gl_PointSize = min(want * 3., 40.);
  float e = exp(-k * 2.8) * (.42 + .9 * pow(aW.z, 4.)) * (.55 + .45 * sin(uSeaT * (5. + 9. * aW.w) + aW.w * 90.)) * (.42 + 2.6 * hit);
  vC = mix(vec3(.02, .28, 1.0), vec3(.12, 1.1, 1.05), fract(float(id) * .618034 * 5.3)) * e * night * min(1., size * size / (want * want) + .08) * exp(-d * .00055) * smoothstep(40., 220., d);
}`;
const WAKE_FS = `varying vec3 vC; void main(){ vec2 p = gl_PointCoord - .5; float r = dot(p, p); gl_FragColor = vec4(vC * (1.5 * exp(-r * 90.) + .16 * exp(-r * 18.)) * smoothstep(.25, .16, r), 0.); }`;
export function createWakes(uniforms) {
  const m = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms, vertexShader: WAKE_VS, fragmentShader: WAKE_FS, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  m.frustumCulled = false; m.renderOrder = 4; m.visible = false;
  m.setPieces = n => {
    const K = 44, w = new Float32Array(n * K * 4), j = new Float32Array(n * K * 3), zero = new Float32Array(n * K * 3); let sd = 77; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) { const o = i * K + k; w.set([i, (k + r()) / K, r(), r()], o * 4); j.set([0, r() * 2 - 1, r() * 2 - 1], o * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(zero, 3)); g.setAttribute('aW', new THREE.BufferAttribute(w, 4)); g.setAttribute('aJ', new THREE.BufferAttribute(j, 3));
    m.geometry.dispose(); m.geometry = g;
  };
  return m;
}
export function createHalos(uniforms) {
  const m = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: { ...uniforms, uGain: { value: .30 } }, vertexShader: HALO_VS, fragmentShader: HALO_FS, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  m.frustumCulled = false; m.renderOrder = 4; m.visible = false;
  m.setPieces = shards => {
    const ids = [], rs = []; shards.forEach((s, i) => { if (s.school || s.tile >= 0) return; ids.push(i); let r = 0; s.srcR.forEach(p => { r += Math.hypot(p[0], p[1]); }); rs.push(r / s.srcR.length); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(ids.length * 3), 3)); g.setAttribute('aId', new THREE.Float32BufferAttribute(ids, 1)); g.setAttribute('aR', new THREE.Float32BufferAttribute(rs, 1));
    m.geometry.dispose(); m.geometry = g;
  };
  return m;
}
