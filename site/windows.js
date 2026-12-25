// Nine windows: each tile of the grid is a small scene that keeps moving, painted into one sheet the glass pieces sample.
// Scenes drawn on a 2D canvas (content.js) take turns, two a frame; the liquid gold and the before/after film run on the GPU every frame.
// The number and the title sit on their own layer, painted once, so they stay sharp over anything that moves beneath
import * as THREE from 'three';

const QUAD_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const LAYER = `
uniform sampler2D uTitles; uniform vec2 uCell; uniform float uShade, uName;
varying vec2 vUv;
// Darken the foot of the scene for the title, then lay the title layer over it (both in linear light; the sheet stores sRGB)
void finish(vec3 c){
  c *= mix(1., mix(.10, 1., smoothstep(.10, .47, vUv.y)), uShade * uName);
  c *= 1. - .42 * uShade * uName * exp(-dot(vUv - vec2(.09, .91), vUv - vec2(.09, .91)) * 60.);
  vec4 t = texture2D(uTitles, (uCell + vUv) / 3.) * uName;
  gl_FragColor = vec4(c * (1. - t.a) + t.rgb, 1.);
}`;
const PICTURE_FS = `uniform sampler2D uMap; ${LAYER}
void main(){ finish(texture2D(uMap, vUv).rgb); }`;
// Two frames of the same shot, before and after: a bright line crosses and the new one is there
const FILM_FS = `uniform sampler2D uMap; uniform float uT; ${LAYER}
vec3 cell(float i, float row, vec2 p){ return texture2D(uMap, vec2((mod(i, 4.) + clamp(p.x, .004, .996)) / 4., (1. - row + clamp(p.y, .004, .996)) / 2.)).rgb; }
void main(){
  float shot = floor(uT / 4.4), k = fract(uT / 4.4) * 4.4;
  vec2 p = (vUv - .5) * (.94 - .012 * k) + .5;
  float at = 1.12 - 1.24 * smoothstep(.75, 2.05, k), lean = vUv.x + (vUv.y - .5) * .16;
  vec3 was = cell(shot, 0., p), now = cell(shot, 1., p), c = mix(was, now, smoothstep(at - .002, at + .002, lean));
  float d = lean - at, on = step(.6, k) * step(k, 2.2);
  c += vec3(1., .62, .28) * on * (exp(-d * d * 90000.) * 2.6 + exp(-abs(d) * 26.) * .34);
  // The next shot slides up, the way a frame is pulled through the gate
  float pull = smoothstep(4.12, 4.4, k); pull *= pull;
  if (vUv.y < pull) c = cell(shot + 1., 0., (vec2(vUv.x, vUv.y + 1. - pull) - .5) * .94 + .5);
  c *= 1. - .85 * exp(-abs(vUv.y - pull) * 60.) * step(.001, pull) * step(pull, .999);
  finish(c * 1.05);
}`;
// Liquid gold: a dye carried round and round by a moving current. The frog of the fluid lab stands in it: it gathers the gold to its belly,
// raises a palm, and pushes a jet of it out to the right (the three poses are the lab's own pictures)
const FLOW = `
uniform float uT; uniform vec4 uPtr;
vec2 curl(vec2 p){
  float t = uT * .23;
  vec2 v = vec2(cos(p.y * 7.1 + sin(p.x * 3.3 + t) * 1.4 - t * 1.7), -cos(p.x * 6.3 + sin(p.y * 4.1 - t) * 1.5 + t * 1.3)) * .055;
  v += vec2(cos(p.y * 15. - t * 3.1 + p.x * 4.), -cos(p.x * 13. + t * 2.7 - p.y * 5.)) * .021;
  vec2 c = p - vec2(.5 + .16 * sin(t * 1.9), .56 + .08 * cos(t * 2.3));
  return v + vec2(-c.y, c.x) * .62 * exp(-dot(c, c) * 9.);
}
float palmT(){ return mod(uT + 1.2, 4.6); }
const vec2 BELLY = vec2(.38, .50), HAND = vec2(.70, .775);
vec2 palms(vec2 p){
  float k = palmT(), draw = smoothstep(0., .4, k) * (1. - smoothstep(.95, 1.1, k)), jet = smoothstep(1.05, 1.12, k) * exp(-max(0., k - 1.12) * 2.2);
  vec2 a = p - BELLY, b = p - HAND;
  return (-a * 1.5 + vec2(-a.y, a.x) * 2.6) * draw * exp(-dot(a, a) * 9.) + vec2(3.2, .10 * sin(uT * 19.)) * jet * exp(-dot(b * vec2(.45, 1.), b * vec2(.45, 1.)) * 110.);
}`;
const STEP_FS = `uniform sampler2D uPrev; uniform float uDt; ${FLOW} varying vec2 vUv;
void main(){
  vec2 p = vUv, v = curl(p) + palms(p), d = p - uPtr.xy;
  v += uPtr.zw * exp(-dot(d, d) * 90.);
  vec2 q = p - v * uDt; vec4 c = texture2D(uPrev, q);
  float k = palmT(), g = 0.;
  vec2 a = p - BELLY, b = p - HAND; float ring = length(a) - .27, jet = smoothstep(1.05, 1.1, k) * (1. - smoothstep(1.35, 1.7, k));
  g += smoothstep(0., .3, k) * (1. - smoothstep(.9, 1.1, k)) * exp(-ring * ring * 420.) * 2.6 * (.5 + .5 * sin(atan(a.y, a.x) * 3. + uT * 5.));
  g += jet * exp(-dot(b, b) * 620.) * 16.;
  g += length(uPtr.zw) * 3. * exp(-dot(d, d) * 420.);
  float hot = smoothstep(1.05, 1.18, k) * exp(-max(0., k - 1.18) * 5.) * exp(-dot(b, b) * 90.);
  float wall = smoothstep(0., .04, min(min(p.x, 1. - p.x), min(p.y, 1. - p.y)));
  gl_FragColor = vec4(min(c.r * (1. - .16 * uDt) * wall + g * uDt, 1.6), max(c.g * (1. - 1.9 * uDt), hot), 0., 1.);
}`;
const GOLD_FS = `uniform sampler2D uMap; uniform sampler2D uFrog; uniform float uT, uPx, uHas; ${LAYER}
void main(){
  vec2 e = vec2(uPx, 0.); vec4 s = texture2D(uMap, vUv);
  float x = texture2D(uMap, vUv + e).r - texture2D(uMap, vUv - e).r, y = texture2D(uMap, vUv + e.yx).r - texture2D(uMap, vUv - e.yx).r;
  float x2 = texture2D(uMap, vUv + e * 4.).r - texture2D(uMap, vUv - e * 4.).r, y2 = texture2D(uMap, vUv + e.yx * 4.).r - texture2D(uMap, vUv - e.yx * 4.).r;
  vec3 n = normalize(vec3(-(vec2(x, y) * 5. + vec2(x2, y2) * 1.8), .55));
  float d = s.r, body = smoothstep(.02, .34, d);
  vec3 r = reflect(vec3(0., 0., -1.), n);
  float key = pow(max(dot(r, normalize(vec3(-.45, .62, .64))), 0.), 22.), fill = .5 + .5 * r.y, rim = pow(max(0., 1. - n.z), 2.);
  vec3 gold = mix(vec3(.16, .036, .006), vec3(.95, .42, .075), smoothstep(-.1, 1.05, fill * .75 + d * .28)) * (.35 + .8 * fill);
  gold += vec3(1., .74, .36) * key * 1.7 + vec3(.55, .10, .32) * rim * .42;
  vec2 g = vUv - vec2(.5, .55);
  vec3 back = mix(vec3(.030, .010, .052), vec3(.006, .003, .016), smoothstep(.0, .62, length(g))) + vec3(.20, .055, .012) * exp(-dot(g, g) * 12.) * (.5 + s.g);
  vec3 c = mix(back, gold, body) + vec3(1., .66, .3) * s.g * 1.3;
  float k = mod(uT + 1.2, 4.6), pose = k < .55 || k > 2.5 ? 0. : k < 1.05 ? 1. : 2., hit = exp(-abs(k - 1.12) * 9.), sink = pose == 0. ? .012 * sin(uT * 2.4) : pose == 1. ? -.02 : .015;
  vec2 f = (vUv - vec2(.05 + .018 * hit, .245)) / vec2(.68 * (1. - sink), .68 * (1. + sink));
  if (uHas > .5 && f.x > 0. && f.x < 1. && f.y > 0. && f.y < 1.) {
    vec4 frog = texture2D(uFrog, vec2((pose + clamp(f.x, .004, .996)) / 3., f.y));
    float charge = smoothstep(0., .9, k) * step(k, 1.1);
    // Lit by what it holds: warm from below while it gathers, bright from the right as the palm goes out
    vec3 lit = frog.rgb * (.62 + .30 * charge * (1. - f.y) + 1.1 * hit * smoothstep(.3, 1., f.x)) + vec3(.9, .42, .08) * .22 * d * frog.rgb;
    c = mix(c, lit, frog.a);
  }
  finish(c);
}`;

// posters: nine entries, each a function (canvas context, seconds, images) drawing a 512 x 512 scene, or the name of a GPU scene ('gold' or 'film')
export function createWindows(renderer, posters, titles, imgs, fonts) {
  const cam = new THREE.OrthographicCamera(0, 3, 3, 0, -1, 1), scene = new THREE.Scene(), geo = new THREE.PlaneGeometry(1, 1), full = new THREE.OrthographicCamera(-.5, .5, .5, -.5, -1, 1);
  let S = 0; const rt = new THREE.WebGLRenderTarget(3, 3, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.SRGBColorSpace });
  rt.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const over = document.createElement('canvas'), titleTex = new THREE.CanvasTexture(over); titleTex.colorSpace = THREE.SRGBColorSpace; titleTex.premultiplyAlpha = true;
  titleTex.generateMipmaps = false; titleTex.minFilter = THREE.LinearFilter;
  const N = 224, simOpt = { type: THREE.HalfFloatType, depthBuffer: false }, sim = [0, 1].map(() => new THREE.WebGLRenderTarget(N, N, simOpt)); let turn = 0, warm = false;
  const stepMat = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: STEP_FS, depthTest: false, uniforms: { uPrev: { value: null }, uDt: { value: 0 }, uT: { value: 0 }, uPtr: { value: new THREE.Vector4(-9, -9, 0, 0) } } });
  const stepScene = new THREE.Scene(); { const m = new THREE.Mesh(geo, stepMat); m.frustumCulled = false; stepScene.add(m); }
  const wins = posters.map((p, i) => {
    const col = i % 3, row = 2 - (i / 3 | 0), u = { uTitles: { value: titleTex }, uCell: { value: new THREE.Vector2(col, row) }, uShade: { value: 1 }, uName: { value: 1 }, uMap: { value: null }, uT: { value: 0 }, uPx: { value: 1 / N }, uFrog: { value: null }, uHas: { value: 0 } };
    const w = { i, draw: typeof p === 'function' ? p : null, kind: p, u, t: -1 };
    if (p === 'gold') { const tex = u.uFrog.value = w.frog = new THREE.Texture(); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; }
    if (w.draw) { w.cv = document.createElement('canvas'); w.c = w.cv.getContext('2d'); w.tex = new THREE.CanvasTexture(w.cv); w.tex.colorSpace = THREE.SRGBColorSpace; w.tex.generateMipmaps = false; w.tex.minFilter = THREE.LinearFilter; u.uMap.value = w.tex; }
    else if (p === 'film') { const tex = u.uMap.value = w.sheet = new THREE.Texture(); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; }
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: p === 'gold' ? GOLD_FS : p === 'film' ? FILM_FS : PICTURE_FS, uniforms: u, depthTest: false, depthWrite: false }));
    m.position.set(col + .5, row + .5, 0); scene.add(m); w.shade = p.still ? 0 : 1; u.uShade.value = w.shade; return w;
  });
  const drawn = wins.filter(w => w.draw && !w.kind.still); let next = 0, last = -9;
  function paint(w, t, act) { const k = S / 512; w.c.setTransform(k, 0, 0, k, 0, 0); w.draw(w.c, t, imgs, act); w.tex.needsUpdate = true; w.t = t; }
  function paintTitles() {
    const c = over.getContext('2d'); over.width = over.height = S * 3; c.scale(S / 512, S / 512);
    titles.forEach((name, i) => {
      const x = (i % 3) * 512, y = (i / 3 | 0) * 512;
      c.font = `600 34px ${fonts.mono}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = 'rgba(255,248,238,.92)'; c.fillText(String(i + 1), x + 34, y + 48);
      let fs = 74; const lines = name.split('\n'); c.letterSpacing = '0px';
      do { c.font = `700 ${fs}px ${fonts.sans}`; } while (Math.max(...lines.map(l => c.measureText(l).width)) > 444 && --fs > 30);
      c.textBaseline = 'alphabetic'; c.fillStyle = '#fffaf2'; lines.forEach((l, j) => c.fillText(l, x + 34, y + 470 - (lines.length - 1 - j) * fs * 1.06));
    });
    titleTex.dispose(); titleTex.needsUpdate = true;
  }
  return {
    texture: rt.texture,
    // px: how many device pixels a tile covers. Sheets are rebuilt only when that changes a lot (rotation, a new window size)
    resize(px) {
      const s = Math.max(256, Math.min(640, Math.ceil(px / 64) * 64)); if (s === S) return; S = s;
      rt.setSize(S * 3, S * 3); wins.forEach(w => { if (w.draw) { w.cv.width = w.cv.height = S; w.tex.dispose(); w.t = -1; } }); paintTitles(); last = -9;
    },
    // inside: 0..1 on the way into the hovered tile, where its name lets go of the picture
    // act: seconds since the hovered tile was clicked, for a scene that answers
    // Two canvas scenes a frame take their turn; the one under the pointer goes every frame. A jump in time (first draw, a paused seek) paints them all
    frame(t, hover = -1, ptr = null, inside = 0, act = -1) {
      if (!S) return;
      const dt = t - last, jump = dt < 0 || dt > .3; last = t;
      for (const w of wins) { w.u.uT.value = t; w.u.uName.value = w.i === hover ? 1 - inside : 1; if (w.frog && !w.frog.image && imgs.palms) { w.frog.image = imgs.palms; w.frog.needsUpdate = true; w.u.uHas.value = 1; } if (w.sheet && !w.sheet.image && imgs.rounds) { w.sheet.image = imgs.rounds; w.sheet.needsUpdate = true; } if (w.draw && (w.t < 0 || (jump && !w.kind.still))) paint(w, t); }
      if (!jump) { for (let n = 0; n < 2; n++) paint(drawn[next++ % drawn.length], t); const h = wins[hover]; if (h && h.draw && !h.kind.still && (h.t !== t || act >= 0)) paint(h, t, act); }
      const prev = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false;
      const gold = wins.find(w => w.kind === 'gold');
      if (gold) {
        const n = warm ? 1 : 150; warm = true; if (ptr) stepMat.uniforms.uPtr.value.copy(ptr); else stepMat.uniforms.uPtr.value.set(-9, -9, 0, 0);
        const h = n > 1 ? 1 / 40 : Math.min(.034, Math.max(0, dt));
        for (let k = 0; k < n; k++) { stepMat.uniforms.uT.value = t - (n - 1 - k) * h; stepMat.uniforms.uDt.value = h; stepMat.uniforms.uPrev.value = sim[turn].texture; turn ^= 1; renderer.setRenderTarget(sim[turn]); renderer.render(stepScene, full); }
        gold.u.uMap.value = sim[turn].texture;
      }
      renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(prev); renderer.autoClear = auto;
    },
  };
}
