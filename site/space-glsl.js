import { POKE_VS } from './poke.js';
// Space backdrop: starfield depends only on ray direction (position-independent, hiding the warp relocation); black hole ray-traced from local camera position
// Earth is a unit sphere (R = 1), uAlt is camera altitude above cloud tops (in Earth radii); the sphere surface represents cloud tops
export const SPACE_FS = `
uniform mat4 uInvProj; uniform mat4 uCamMat; uniform vec2 uRes;
uniform float uK, uTilt, uThin, uTw, uTwK, uAlt, uA0, uPix, uStars, uSunI, uSunH, uMWk, uWarp, uWS, uBHon, uKin, uTau, uSpin, uHole, uCool, uSparse, uRing, uRingX, uE, uSw, uDh, uFl, uG, uNeb, uNZ, uGal, uGS, uGY, uNF, uNO;
uniform vec3 uLz;
uniform vec4 uPoke[3];
uniform float uStarStretch;
uniform vec3 uOrbit;
uniform vec2 uRake;
uniform sampler2D uWall, uDust, uCover, uAir, uLand, uTowns; uniform float uGas;
float gThin = 0.;   // set only round the hush's bent stars, for a sparse scatter there
uniform vec3 uSun, uMW, uBHc; uniform mat3 uBHm; uniform vec4 uSt[3];
vec3 rayDir(vec2 ndc){ vec4 v = uInvProj * vec4(ndc, 1., 1.); return normalize(mat3(uCamMat) * (v.xyz / v.w)); }
float h13(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vn(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1., 0., 0.)), f.x), mix(h13(i + vec3(0., 1., 0.)), h13(i + vec3(1., 1., 0.)), f.x), f.y),
             mix(mix(h13(i + vec3(0., 0., 1.)), h13(i + vec3(1., 0., 1.)), f.x), mix(h13(i + vec3(0., 1., 1.)), h13(i + vec3(1., 1., 1.)), f.x), f.y), f.z);
}
float fbmN(vec3 p){ return vn(p) * .55 + vn(p * 2.07 + 3.) * .29 + vn(p * 4.3 + 8.) * .16; }
// The nebula's gas is baked by go/behind-notes/render/nebula.c: a real density field, lit by one star behind it, seen through from the front.
// uWall is the far cloud, uDust three pieces of nearer dust, uCover how much each hides (the far cloud's sits below the dust's). Colour is premultiplied, square-root coded
vec4 dustAt(vec2 p, vec4 box, vec4 cell, float soft, float foot){
  // p in the piece's own units; box: left, bottom, width, height of what was baked; cell: its place in the sheet, in pixels from the top left
  vec2 u = (p - box.xy) / box.zw, in_ = min(u, 1. - u);
  if (min(in_.x, in_.y) <= 0.) return vec4(0.);
  vec2 px = vec2(cell.x + clamp(u.x * cell.z, 1., cell.z - 1.), cell.y + clamp((1. - u.y) * cell.w, 1., cell.w - 1.));
  float cover = texture2D(uCover, vec2(px.x / 1792., 1. - px.y / 2304.)).r, edge = smoothstep(0., soft, in_.x) * smoothstep(0., soft, 1. - u.y) * smoothstep(0., foot, u.y);
  vec3 c = texture2D(uDust, vec2(px.x / 1792., 1. - px.y / 1536.)).rgb;
  return vec4(c * c * 1.2, cover) * edge;
}
// Stars: project ray onto a cube face and hash grid cells, at most one star per cell. Each pixel sums the 3x3 cells around it,
// so a bright star's glow (wider than a small cell) isn't cut off at its cell border into a square; a soft window ends it by 1.15 cells
vec3 gMW; float gFull = 0.; uniform float uMilk;
vec3 stars(vec3 d, vec3 tangentCorrection){
  vec3 col = vec3(0.), a = abs(d);
  float bb = dot(d, gMW), band = exp(-bb * bb / .02);   // Much denser stars along the Milky Way
  vec2 uv; vec3 q;
  if (a.x >= a.y && a.x >= a.z) { uv = d.yz / a.x; q = vec3(sign(d.x), 0., 0.); }
  else if (a.y >= a.z) { uv = d.xz / a.y; q = vec3(0., sign(d.y), 0.); }
  else { uv = d.xy / a.z; q = vec3(0., 0., sign(d.z)); }
  float fq = dot(q, vec3(1., 2., 3.));
  // Toward the edge of a wide frame a pixel covers less sky: without this the stars there swelled into grey balls
  vec2 off = gl_FragCoord.xy / uRes * 2. - 1.; vec3 vr = normalize((uInvProj * vec4(off, 1., 1.)).xyz); float lens = pow(max(.2, -vr.z), 1.5);
  for (int L = 0; L < 2; L++) {
    float n = L == 0 ? 60. : 170., th = (L == 0 ? .24 : .13) * (1. + 2.2 * band);
    vec2 c0 = floor(uv * n);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = c0 + vec2(float(i), float(j));
      vec3 r = h33(vec3(c, fq + float(L) * 7.));
      if (r.z > th) continue;
      vec2 sp = (c + .2 + .6 * r.xy) / n;
      float cd = length(uv - sp) * n;
      if (cd > 1.15) continue;
      vec3 sd = q.x != 0. ? vec3(q.x, sp) : q.y != 0. ? vec3(sp.x, q.y, sp.y) : vec3(sp, q.z);
      vec3 delta = normalize(sd)-d;
      float along = dot(delta,tangentCorrection);
      float ang2 = dot(delta,delta) + along*along;
      float b = pow(h13(vec3(c, 9.1 + float(L))), 9.);
      float sg = uPix * lens * (.44 + .28 * b);
      vec3 tint = mix(vec3(.62, .76, 1.), vec3(1., .8, .58), h13(vec3(c.yx, 3.3 + float(L))));
      // Thin: drop the dense fine layer and the faintest stars, leaving a sparse scatter
      float keep = mix(1., L == 0 ? smoothstep(.004, .04, b) : 0., max(max(uThin, uSparse), gThin) * (1. - gFull));
      col += tint * (.045 + 3.6 * b) * exp(-ang2 / (2. * sg * sg)) * (1.-smoothstep(.9,1.15,cd)) * keep;
    }
  }
  return col;
}
// Milky Way: tilted band with dark dust lanes; uMW is its galactic pole, swapped across warp (new sky)
uniform sampler2D uMilkT;
vec3 milky(vec3 d){
  float b = dot(d, uMW);
  float n = vn(d * 7.) * .55 + vn(d * 19.) * .3 + vn(d * 53.) * .15;
  float dust = smoothstep(.48, .72, vn(d * 13. + 3.)) * exp(-b * b / .004);
  // Behind the hole it is the same baked galaxy as over the Moon (milky.c), only dimmer: its star clouds and dust are what the hole bends into arcs
  if (uSparse > .001) {
    const vec3 C = vec3(0.1069, 0.1416, -0.9841), A = vec3(-0.8328, -0.5279, -0.1664), P = vec3(-0.5431, 0.8374, 0.0615); vec2 u = vec2(atan(dot(d, A), dot(d, C)) / 2.4, asin(clamp(dot(d, P), -1., 1.))) + .5, e = abs(u - .5);
    if (e.x < .499 && e.y < .499) { vec3 c = textureGrad(uMilkT, u, vec2(.0012, 0.), vec2(0., .003)).rgb; c *= c;
      // Bent this far, its faint outskirts would lie round the hole as a flat grey fog: take that floor away, let a finer copy of its own clouds break up what is stretched, and keep
      // the colour in it, old gold where the stars crowd and cold blue where they thin out
      vec3 g = textureGrad(uMilkT, fract(u * vec2(2.7, 1.9) + .17) * .9 + .05, vec2(.003, 0.), vec2(0., .006)).rgb; float l = dot(c, vec3(.33)), grain = dot(g * g, vec3(.33));
      l = max(0., l - .055) / max(l, 1e-3); c *= l * l * (.45 + 2.6 * grain); float k = smoothstep(.02, .30, dot(c, vec3(.33)));
      return max(vec3(0.), mix(vec3(dot(c, vec3(.3, .5, .2))), c, 1.9)) * mix(vec3(.50, .84, 1.65), vec3(1.34, .88, .82), k) * .62 * uSparse; }
    return vec3(0.);
  }
  return vec3(.5, .55, .78) * exp(-b * b / .03) * (.2 + n) * (1. - .45 * dust) * .22 * uMWk * (1. - .9 * uSparse);
}
// Behind the moon, with the sun and the Earth both hidden, the eye opens and the whole galaxy is there. Its band leans across the frame:
// star clouds of unresolved light, warmer and thicker towards the middle, split by dust that reddens what it doesn't hide, a few red knots of gas
const vec3 GC = vec3(0.1006, 0.6948, -0.7121), GA = vec3(0.5954, 0.5314, 0.6026), GP = vec3(0.7971, -0.4846, -0.3603);
vec3 galaxy(vec3 d){
  float b = dot(d, GP), l = atan(dot(d, GA), dot(d, GC));
  // Baked by go/behind-notes/render/milky.c: longitude across, latitude up, stored as square roots
  vec2 mu = vec2(l / 2.4, b) + .5, mi = abs(mu - .5); vec3 c = mi.x < .499 && mi.y < .499 ? texture2D(uMilkT, mu).rgb : vec3(0.); c *= c * 1.28; c = max(vec3(0.), mix(vec3(dot(c, vec3(.3, .5, .2))), c, 1.42));
  float glow = exp(-b * b / .012), dust = 1. - smoothstep(.02, .22, dot(c, vec3(.33))); c += vec3(.010, .013, .022) * exp(-b * b / .055);
  gMW = GP; gFull = .85;
  vec3 s = stars(d, vec3(0.)) * (.055 + .25 * glow * (1. - .8 * dust));
  gMW = uMW; gFull = 0.;
  return (c * .62 + s) * uMilk;
}
// Accretion disk (in units of M, radius RIN–ROUT). The gas is baked by go/behind-notes/render/disk.c: clumps drawn out into threads by an orbit
// that runs faster inside. x angle, y log radius; R threads, G broad cloud, B hot knots. Here it turns, heats up inward and beams towards us
const float RIN = 4.2, ROUT = 15.;
uniform sampler2D uDisk, uIsle;
// Orbits shear without end: left alone for a minute they wind any clump into record grooves. So the whole sheet turns as one, and the shear on top of it
// is only ever a couple of seconds old: two copies, half a life apart, each fading out while it is most drawn out and coming back fresh
vec3 gasAt(vec3 p, vec3 dx, vec3 dy, float turn, vec2 n, vec2 off){
  const float LIFE = 4.6; const vec2 S = vec2(.1591549, .69686);
  float r2 = dot(p.xz, p.xz), r = sqrt(r2), e = uTau - 20., w = uSpin * 9. * pow(r, -1.5) * turn, w0 = uSpin * .42 * turn;
  vec2 rx = p.xz * dx.xz, ry = p.xz * dy.xz; float ax = (rx.x + rx.y) / r2, ay = (ry.x + ry.y) / r2, tx = (p.x * dx.z - p.z * dx.x) / r2, ty = (p.x * dy.z - p.z * dy.x) / r2;
  float u = atan(p.z, p.x) - w0 * e, v = log(r / 3.57), c = e / LIFE + off.x; vec3 sum = vec3(0.);
  for (int i = 0; i < 2; i++) {
    float f = fract(c + .5 * float(i)), age = (f - .4) * LIFE, k = 1. - abs(2. * f - 1.), sh = 1.5 * w * age;
    vec2 o = off + vec2(.37, .59) * (floor(c + .5 * float(i)) + .5 * float(i));
    sum += k * textureGrad(uDisk, (vec2(u - (w - w0) * age, v) * S + o) * n, clamp(vec2(tx + sh * ax, ax) * S * n * .65, -.2, .2) + 1e-6, clamp(vec2(ty + sh * ay, ay) * S * n * .65, -.2, .2) + 1e-6).rgb;
  }
  float f = abs(fract(c) * 2. - 1.); f = 1. / sqrt(f * f + (1. - f) * (1. - f));   // two half-faded copies would look flat: give the contrast back
  return vec3((sum.rg - .5) * mix(1., f, .8) + .5, sum.b);
}
vec4 disk(vec3 p, float r, vec3 k, vec3 dx, vec3 dy){
  // Three sheets: the mid-plane, hot vapour a little above it that slides over it as the view changes, and close up the same gas again, finer
  float graze = 1. / (abs(k.y) + .16);
  vec3 lift = p - k * min(.34 * graze, 1.7);
  // Lensing and grazing angles squeeze the radius and stretch the turn, and any clump comes out as a groove. So the second sheet is cut to the view:
  // as many repeats around as make its eddies come out round-ish on screen, sliding between powers of two
  vec2 rx = p.xz * dx.xz, ry = p.xz * dy.xz; float across = length(vec2(rx.x + rx.y, ry.x + ry.y)), along = length(vec2(p.x * dx.z - p.z * dx.x, p.x * dy.z - p.z * dy.x));
  float L = clamp(log2(across / max(along, 1e-7) * .34), 0., 4.5), L0 = floor(L), L1 = L0 + 1., Lf = smoothstep(0., 1., L - L0); vec2 lv = vec2(.317, .213);
  vec3 a = gasAt(p, dx, dy, 1., vec2(1., 2.), vec2(0.)), b0 = gasAt(lift, dx, dy, .86, vec2(exp2(L0), .6), lv * L0 + .13), b1 = gasAt(lift, dx, dy, .86, vec2(exp2(L1), .6), lv * L1 + .13), b = mix(b0, b1, Lf);
  float thread = .42 * a.r + .62 * b.r, cloud = clamp(.5 + 1.75 * (.3 * a.g + .7 * b.g - .5), 0., 1.), knot = .7 * a.b + 1.1 * b.b;
  float x_ = clamp(thread * .60 + cloud * .62 - .17, 0., 1.), lit = x_ * x_ * (3. - 2. * x_);
  // From straight above, close to, the clumps are only what the shear has left of them: long drawn-out lanes, no ragged spots (they looked like fur), wound into two loose arms
  float above = smoothstep(.22, .62, abs(k.y)) * smoothstep(.22, .50, abs(uBHc.y) / length(uBHc)), soft_ = 0., arms = .5;   // only while we are up there ourselves: later the arches keep their bright threads
  if (above > 0.) {
    arms = .5 + .5 * sin(2. * atan(p.z, p.x) - 7. * log(r) + 2.6 * (b.g - .5) + .26 * uTau * uSpin); arms = arms * arms * (3. - 2. * arms);
    vec3 w = gasAt(p, dx, dy, 1., vec2(1., 3.), vec2(.6, .3)), y = gasAt(lift, dx, dy, .9, vec2(1., 5.), vec2(.27, .71));
    float lane = smoothstep(.25, .80, .5 * w.g + .3 * y.r + .2 * a.r), wisp = pow(1. - abs(2. * y.r - 1.), 3.) * pow(1. - abs(2. * w.r - 1.), 1.5);
    lit = mix(lit, clamp(.10 + .38 * arms + .62 * lane, .03, 1.), above * .9);
    soft_ = (.08 + .30 * arms) * (.35 + .9 * lane) + .42 * wisp * (.4 + .6 * arms) + .10 * lane * lane;   // the light in it, all glow and a few long wisps
  }
  // Skimming over it (one pixel is a small piece of gas): the broad bake opens into burning threads, bright cores with ember-dark lanes between them
  float foot = max(length(dx), length(dy)) * .5 + .5 * min(length(dx), length(dy)), close_ = 1. - smoothstep(.006, .034, foot), fire = 0.;
  if (close_ > .001) {
    vec2 slip = vec2(.012, .0045) * (cloud - .5);   // hardly any: more than this folds the fine gas along the outlines of the coarse, and it turns to polished burl
    vec3 d = gasAt(p, dx, dy, 1., vec2(2., 6.), vec2(.31, .52) + slip), f = mix(gasAt(lift, dx, dy, .93, vec2(exp2(L0) * 2., 1.7), lv * L0 + .57 + slip), gasAt(lift, dx, dy, .93, vec2(exp2(L1) * 2., 1.7), lv * L1 + .57 + slip), Lf), h = gasAt(p, dx, dy, 1.04, vec2(5., 15.), vec2(.13, .67));
    float t1 = 1. - abs(2. * d.r - 1.), t2 = 1. - abs(2. * f.r - 1.), t3 = 1. - abs(2. * h.r - 1.);
    // Right at the lens the ridges would draw every outline too: there the threads are simply the bright parts of the gas, soft-edged
    float skim = max(.80, 1. - smoothstep(.0012, .0075, foot)); t1 = mix(t1, .30 + .62 * smoothstep(.36, .80, d.r), skim); t2 = mix(t2, .30 + .64 * smoothstep(.34, .80, f.r), skim); t3 = mix(t3, .25 + .6 * smoothstep(.4, .85, h.r), skim);
    float w1 = 1. - .7 * smoothstep(.006, .018, foot); fire = lit * (.26 + .16 * (1. - w1) + .55 * w1 * pow(t1, 5.) + .60 * pow(t2, 6.) + (.20 * (h.r - .5) + .22 * pow(t3, 4.)) * (1. - smoothstep(.0015, .007, foot))) + .34 * pow(t1 * t2, 4.) * smoothstep(.1, .5, lit) + .35 * d.b * lit;
    fire *= .42 + .95 * smoothstep(.08, .88, cloud);
  }
  fire = mix(fire, (soft_ + .055 * (fire - .3)) * mix(.42, 1.30, smoothstep(.15, .85, .55 * arms + .45 * cloud)) * mix(1.18, .55, smoothstep(RIN, ROUT * .62, r)), above);
  float edge = smoothstep(RIN * .90, RIN * 1.10, r + .5 * (thread - .5)) * (1. - smoothstep(ROUT * .42, ROUT * .98, r + 5.5 * (cloud - .5) + 1.6 * (thread - .5)));
  float beta = inversesqrt(max(r - 2., .4));
  float g = sqrt(max(1. - beta * beta, .05)) / (1. - beta * uSpin * dot(vec3(-p.z, 0., p.x) / r, k)) * sqrt(1. - 2. / r);
  // Art direction: drop the transverse (time-dilation) redshift so the near disk, seen side-on up close, burns instead of going dull; keep only the beaming
  float gn = g / max(sqrt(max(1. - beta * beta, .05)) * sqrt(1. - 2. / r), .05);
  // White-gold inside → orange → deep red at the rim. uCool: as time stops the whole disk cools and dims (the bright side holds out longest)
  float T = pow(RIN / r, .82) * pow(gn, .72) * (1. - .55 * uCool * (1. - .3 * smoothstep(1.3, 2.2, gn))) * (.70 + .52 * lit) + .16 * knot;
  vec3 col = mix(vec3(.30, .028, .008), vec3(.88, .19, .035), smoothstep(.14, .40, T));
  col = mix(col, vec3(1., .42, .10), smoothstep(.36, .64, T));
  col = mix(col, vec3(1., .67, .30), smoothstep(.70, 1.10, T));
  col = mix(col, vec3(1., .95, .87), smoothstep(1.15, 1.85, T));
  vec3 x = col * pow(gn, 1.6) * pow(RIN / r, 1.3) * (.03 + 1.15 * lit * lit * (.30 + .9 * lit) + .9 * knot) * 1.15 * (1. - .4 * uCool);
  if (close_ > .001) {
    float q = fire * (.72 + .42 * T) * pow(gn, .5) * mix(1., 1.36 * pow(RIN / r, 1.0), above);
    vec3 em = mix(vec3(.035, .004, .001), vec3(.62, .085, .012), smoothstep(.06, .34, q));
    em = mix(em, vec3(1.15, .36, .055), smoothstep(.28, .56, q)); em = mix(em, vec3(1.7, .92, .34), smoothstep(.50, .84, q)); em = mix(em, vec3(2.3, 2., 1.55), smoothstep(.82, 1.25, q));
    x = mix(x, em * (1. - .4 * uCool), close_ * .92);
  }
  x *= (1. + 1.1 * exp(-(r - RIN) * 1.5)) * mix(vec3(1., .46, .20), vec3(1.), smoothstep(.25, .95, edge));   // torn wisps on the inner rim are thin, so they glow orange; left white they read as grey smoke
  // Dust among the gas: thin places near the rim are brown smoke in front of what lies behind
  float opacity = edge * (.86 + .13 * smoothstep(.12, .62, lit)) * mix(1., .84, smoothstep(10., ROUT, r));
  // Compress the brightest channel and carry the others with it, so bright gas stays the colour of fire instead of going to chalk
  float m = max(x.r, 1e-4);
  return vec4(x * (1.7 * (1. - exp(-m / 1.7)) / m), clamp(opacity, 0., .97));
}
// Black hole: trace rays backward from camera. Geodesics stay in the camera-BH-ray plane, integrating Schwarzschild u'' = 3u² − u (u = 1/r) over deflection angle φ;
// note each equatorial crossing; main shades them, where neighbouring pixels can be compared for filtering (back side bends into arches above and below the shadow); rays hitting the horizon turn black, escaping ones sample the starfield along final direction
vec3 hitP[3], hitK[3]; float hitIn[3]; int hits = 0;
bool trace(vec3 O, vec3 d, inout float tr, out vec3 dir){
  float r0 = length(O); vec3 e1 = O / r0;
  vec3 dp = d - dot(d, e1) * e1; float L = length(dp);
  vec3 e2 = L > 1e-5 ? dp / L : normalize(cross(e1, vec3(.31, .87, .17)));
  float b = r0 * L;
  dir = d;
  // Far rays missing the disk: apply weak-field gravitational deflection only
  if (b > 60.) {
    float ts = -dot(O, d), al = 2. / b * (1. + ts / sqrt(ts * ts + b * b)) + 11.8 / (b * b) * step(0., ts);
    dir = normalize(d - normalize(O + d * ts) * al);
    return false;
  }
  float u = 1. / r0, up = -dot(d, e1) / max(r0 * L, 1e-6), ph = 0.;
  float pc = atan(-e1.y, e2.y); if (pc < 1e-4) pc += 3.14159265;
  for (int i = 0; i < 120; i++) {
    float h = mix(.1, .022, smoothstep(.12, .3, u));
    float k1 = up, l1 = 3. * u * u - u;
    float u2 = u + .5 * h * k1, k2 = up + .5 * h * l1, l2 = 3. * u2 * u2 - u2;
    float u3 = u + .5 * h * k2, k3 = up + .5 * h * l2, l3 = 3. * u3 * u3 - u3;
    float u4 = u + h * k3, k4 = up + h * l3, l4 = 3. * u4 * u4 - u4;
    float un = u + h / 6. * (k1 + 2. * k2 + 2. * k3 + k4), pn = up + h / 6. * (l1 + 2. * l2 + 2. * l3 + l4);
    if (ph + h >= pc) {
      float f = (pc - ph) / h, uc = mix(u, un, f);
      if (uc > 1. / ROUT && uc < 1. / (RIN * .85)) {
        float rc = 1. / uc;
        vec3 rad = cos(pc) * e1 + sin(pc) * e2, tg = -sin(pc) * e1 + cos(pc) * e2;
        // True photon direction is opposite to backward trace (toward camera)
        vec3 k = normalize(mix(up, pn, f) * rad - uc * tg);
        if (hits < 3) { hitP[hits] = rad * rc; hitK[hits] = k; hitIn[hits] = dot(k, rad); hits++; }
      }
      pc += 3.14159265;
    }
    ph += h;
    if (un > .5) { tr = 0.; return true; }
    if (un < 0.) { float pf = ph + h * un / (u - un); dir = cos(pf) * e1 + sin(pf) * e2; return false; }
    u = un; up = pn;
  }
  tr = 0.; return true;
}
void main(){
  vec3 rd = rayDir(gl_FragCoord.xy / uRes * 2. - 1.);
  gMW = uMW;
  vec3 rl = rd, acc = vec3(0.); float tr = 1., ringTr = 1.;
  if (uBHon > 0.) {
    vec3 dl;
    for (int i = 0; i < 3; i++) { hitP[i] = vec3(0.); hitK[i] = vec3(0., 1., 0.); hitIn[i] = 0.; }
    bool out_ = !trace(uBHc, uBHm * rd, tr, dl); float fate = tr; tr = 1.;
    if (out_) rl = normalize(dl * uBHm);   // Local → world (right-multiply by orthonormal matrix = transpose)
    vec3 ax = dFdx(hitP[0]), ay = dFdy(hitP[0]), bx = dFdx(hitP[1]), by = dFdy(hitP[1]), cx = dFdx(hitP[2]), cy = dFdy(hitP[2]);
    for (int i = 0; i < hits; i++) {
      vec4 c = disk(hitP[i], length(hitP[i]), hitK[i], i == 0 ? ax : i == 1 ? bx : cx, i == 0 ? ay : i == 1 ? by : cy);
      // Out of the black the fire catches: it runs along the disk from the left, white where it is just taking, through the thick strands first
      if (uKin < 1.) {
        float reach = uKin * 1.75 - gl_FragCoord.x / uRes.x - .55 * (vn(hitP[i] * .9 + 3.) - .5) - .22 * (1. - min(1., c.a)), lit = smoothstep(-.05, .30, reach);
        c.rgb *= lit * (1. + 2.2 * exp(-pow((reach - .12) / .13, 2.))) + .05 * smoothstep(-.5, 0., reach); c.a *= mix(.0, 1., smoothstep(-.3, .2, reach));
      }
      acc += tr * c.rgb * c.a; tr *= 1. - c.a;
      // Only the inbound crossing lies ahead of the photon orbit. Keep its optical depth even if the ray later falls through the horizon
      if (hitIn[i] > 0.) ringTr = pow(tr, 1. / max(.18, abs(hitK[i].y)));
    }
    tr *= fate;
  }
  vec3 S = normalize(uSun), col = vec3(0.);
  float mu = dot(rd, S), a = uAlt, up = 0., od = 0.;
  bool earth = false; float offLimb = 1.;   // offLimb: the sky begins over a pixel and a half, not on a stair
  // Earth: shrinks to a speck once warp starts (huge uAlt); shaded until it is under half a pixel across (a hard cut at a = 30 dropped a 45 px globe in one frame)
  if (a < 30. || (1. + a) * uPix < 2.) {
    // Earth's frame pitched by uTilt about the horizontal axis across the sun's azimuth (limb rises toward the sun); sun disk and stars stay in world frame
    vec3 fh = normalize(vec3(S.x, 0., S.z));
    float ct = cos(uTilt), st = sin(uTilt), fa = dot(rd, fh), fs = dot(S, fh);
    vec3 re = rd + fh * (fa * ct + rd.y * st - fa) + vec3(0., rd.y * ct - fa * st - rd.y, 0.);
    vec3 SE = S + fh * (fs * ct + S.y * st - fs) + vec3(0., S.y * ct - fs * st - S.y, 0.);
    // Both bodies see one distant source. Estimate the atmosphere's exposure
    // at the tangent point so only the sunlit limb carries a blue fringe.
    // Let the lit crescent rotate into view on the way out.
    float azimuth = max(uOrbit.y,smoothstep(5.,8.1,uOrbit.x)*(1.-smoothstep(9.5,13.,uOrbit.x)));
    vec3 daylight = normalize(SE + vec3(0.,.86*uG,0.) + azimuth*(.35*fh+.81*vec3(-fh.z,0.,fh.x)+vec3(0.,.48,0.)));
    vec3 tangent = vec3(0.,1.,0.) - re*re.y;
    float limb = mix(1.,smoothstep(-.18,.36,dot(tangent,daylight)/max(.0001,length(tangent))),uG);
    float by = (1. + a) * re.y, rh = (1. + a) * length(re.xz), disc = 1. - rh * rh, tHit = disc > 0. && re.y < 0. ? -by - sqrt(disc) : -1.;
    float hT = re.y < 0. ? max(rh - 1., 0.) : a;   // Minimum ray altitude (tangent height)
    up = exp(-(a - uA0) / 1.6e-3);                                               // Remaining atmosphere overhead (1 at start)
    // Looking level, the ray grazes the most air: ease from that horizon value to the overhead value up as the ray tilts up (a hard switch at re.y = 0 drew a straight seam across the sky)
    od = re.y < 0. ? exp(-hT / 2.2e-3) : mix(exp(-a / 2.2e-3), up, smoothstep(0., .2, re.y));
    // Sky glow: violet dusk and golden sunward glow at low altitude; fades to black higher up, leaving only Earth's atmospheric limb (blue, orange sunward)
    // (the fire lies along the horizon as a band and lets go upwards into violet: round the sun alike in all directions it was a brown disc)
    float hEl = asin(clamp(re.y, -1., 1.)) + acos(1. / (1. + a)), lying = exp(-max(hEl, 0.) / .17), sunward = pow(max(mu, 0.), 3.);
    vec3 low = mix(vec3(.25, .185, .45), vec3(.66, .30, .36), sunward * exp(-max(hEl, 0.) / .55)); low = mix(low, vec3(1.22, .56, .20), lying * (.30 + .70 * sunward));
    vec3 rim = mix(vec3(.12, .32, 1.), vec3(1., .45, .16), pow(max(mu, 0.), 5.));
    col = mix(rim * 1.6, low, min(up, 1.)) * od + rim * .08 * exp(-hT / 1.2e-2) * (1. - up);
    // Twilight dome: glow over the limb, brightest toward the hidden sun, its height uTw (radians above the limb) shrinking as we climb
    offLimb = smoothstep(0., 1.1 * uPix, hEl);
    vec3 tw = mix(vec3(.05, .08, .26), vec3(.95, .42, .16), pow(max(mu, 0.), 8.)) * (.3 + .7 * pow(max(mu, 0.), 2.));
    col += tw * exp(-max(hEl, 0.) / uTw) * step(0., hEl) * uTwK * 1.4;
    // Climbing, the sky empties from the top: fire stays round the sun, overhead goes to indigo and then to night
    if (uG < 1.) { float high = max(smoothstep(.02, .80, re.y), .72 * smoothstep(.06, .62, 1. - mu) * smoothstep(-.02, .22, re.y)) * (1. - .85 * pow(max(mu, 0.), 9.)); col = mix(col, col * vec3(.10, .115, .27), high * (1. - uG)); }
    // A thin, clearly blue line of atmosphere hugging the limb (uE, 15.9–16.85 s): a few pixels thick, whitening at its base, only gold right at the sun
    if (uE > 0. && hEl >= 0.) { float hp = hEl / uPix, bw = exp(-pow(abs(hp - 3.2) / 2.6, 2.)) * (1. - .85 * pow(max(mu, 0.), 900.));
      col = mix(col, vec3(.075, .26, .73), uE * bw * .69 * (1. - uG)*(1.-up)) + uE * vec3(.5, .7, 1.) * exp(-hp / 2.1) * .23*(1.-up) * (1. - uG); }
    rim = mix(rim,vec3(.1,.43,1.),uOrbit.y);
    col = mix(col,col.bgr*vec3(.83,1.16,1.03),.87*uOrbit.y);
    col *= mix(.002,1.,limb);
    if (tHit > 0.) {
      earth = true;
      vec3 P = vec3(0., 1. + a, 0.) + re * tHit, N = normalize(P);
      float nl = dot(N, SE), day = smoothstep(-.1, .15, nl), fp = tHit * uPix * 2600.;
      vec3 q = P * 900.;
      q += vec3(vn(P * 160.), vn(P * 160. + 5.2), vn(P * 160. + 9.7)) * 2.4;
      float f = 0., w = .5, fr = 1., tw = 0.;
      fp *= 900. / 2600.;
      for (int k = 0; k < 6; k++) { float lod = 1. - smoothstep(.3, .7, fp * fr); f += w * mix(.5, vn(q * fr + float(k) * 7.3), lod); tw += w; w *= .52; fr *= 2.07; }
      f /= tw;
      float cov = .46 + .34 * (vn(P * 55.) - .5) + .16 * (vn(P * 18. + 2.) - .5) - .14 * min(up, 1.), cl = smoothstep(cov, cov + .2, f);
      float spec = pow(max(dot(reflect(re, N), SE), 0.), 1600.) * day;
      vec3 sea = vec3(.01, .028, .07) * (.3 + .7 * day) + vec3(1., .8, .6) * spec * 1.6;
      vec3 cloud = mix(vec3(1., .68, .55), vec3(1., .93, .86), smoothstep(.05, .45, nl)) * (.1 + 1.05 * day * (.5 + .5 * f));
      vec3 g = mix(sea, cloud, cl);
      float dayH = day;
      // A planet, not a floor (uE, 15.9–16.85 s): cloud masses, cloud streets and a spiral storm at real scale; the limb's shadow sweeps in from the camera to the horizon
      // as the sun goes behind it (uSw rising), night side with city lights in the gaps and one lightning flash (uFl); at sunrise the light runs back from the horizon
      // to the frame bottom, cloud tops gold with long blue shadows, a glint path on the sea from the sun down under the ✻, lights going out as it passes
      if (uE > 0.) {
        vec2 X = P.xz, F2 = normalize(fh.xz), L2 = vec2(-F2.y, F2.x);
        float df = dot(X, F2), dl = dot(X, L2), px = tHit * uPix;           // px: ground footprint of one pixel (Earth radii)
        float big = vn(P * 7. + 3.1), mid = vn(P * 55.);
        vec2 sd = vec2(cos(.62), sin(.62)); sd = vec2(F2.x * sd.x - F2.y * sd.y, F2.x * sd.y + F2.y * sd.x);
        float stK = 1. - smoothstep(.15, .4, px * 650.), streets = (.5 + .5 * sin(dot(X, sd) * 2100. + 7. * vn(P * 120.))) * stK * smoothstep(.45, .7, vn(P * 22. + 5.));
        vec2 sv = X - (F2 * .062 - L2 * .011);
        float rho = length(sv) / .022, th = atan(sv.y, sv.x);
        float curl = 2.*th + 5.5*log(rho+.04) - 2.3*vn(P*300.);
        float arm = .5 + .31*cos(curl) + .19*cos(2.7*log(rho+.1)+4.*th+vn(P*640.)*4.);
        arm = mix(arm, f, .48);
        float storm = exp(-rho * rho * .5) * (.25 + .75 * arm) * smoothstep(.08, .2, rho);
        // The weather is baked (go/behind-notes/render/weather.c): how much cloud, and the low sun's light on it. Only the raggedness of what is close below is added here
        float mr = length(X); vec2 mu2 = vec2(dl, df) / sqrt(mr + .02) * 1.00995 * .4985 + .5;
        // The baked sheet is drawn in long clean curves; low over it the wind frays them: every edge pushed about by eddies of three sizes, then broken into tufts
        float frayK = 1. - smoothstep(.5, 1., uG); vec2 fray = vec2(0.);
        if (frayK > 0.) fray = ((vec2(vn(P * 95. + 2.), vn(P * 95. + 31.)) - .5) * .0085 + (vec2(vn(P * 260. + 5.), vn(P * 260. + 17.)) - .5) * .0046 * (1. - smoothstep(.3, .9, px * 260.)) + (vec2(vn(P * 740. + 8.), vn(P * 740. + 23.)) - .5) * .0014 * (1. - smoothstep(.3, .9, px * 740.))) * frayK;
        // (the axes are turned before the finest noise is read, and it is bent by the larger eddies, or its grid shows as a weave)
        vec3 Q = vec3(dot(P, vec3(.36, .48, -.80)), dot(P, vec3(-.80, .60, 0.)), dot(P, vec3(.48, .64, .60))) + vec3(fray, fray.x - fray.y) * .55;
        float n1 = vn(Q * 620.), n2 = vn(Q.yzx * 1420. + n1 * 1.3), far1 = 1. - smoothstep(.25, .8, px * 1420.);
        float puff = (n1 - .5) * .62 * (1. - smoothstep(.25, .8, px * 620.)) + (n2 - .5) * .55 * far1 + (f - .5) * .22 * (1. - smoothstep(.25, .8, fp));
        vec2 mu3 = mu2 + fray;
        float clN = texture2D(uAir, vec2(mu3.x, .5 + .5 * mu3.y), 1.3 * uG).r, sunN = texture2D(uAir, vec2(mu3.x, .5 * mu3.y)).r;
        clN = clamp(clN + puff * .6 * smoothstep(0., .3, clN) * (1.15 - clN), 0., 1.); float fN = .42 + .45 * clN; clN *= 1. - .94 * smoothstep(0., .22, up);   // (from this low the baked sheet is only a smear)
        float thick = clN; clN = 1. - pow(1. - clN, 1.35);
        float u = df / max(uDh, 1e-4) - uSw, lit = smoothstep(-.24, .28, u), warm = exp(-max(u, 0.) / .35) * lit;
        // Pulling away (uG): the sweep hands over to the globe's true day and night, warm along the terminator
        float nG = dot(N, daylight);   // globe lighting leans a little toward the camera so the crescent reads as a fat sunlit arc
        lit = mix(lit, smoothstep(-.06, .1, nG), uG); warm = mix(warm, (1. - smoothstep(0., .4, nG)) * lit, uG);
        // Tops facing the sun bright and warm, the far side in long blue shadow
        float groundPx = px/max(.18,abs(dot(re,N)));
        float rel = clamp(sunN * 1.22 + puff * .34, 0., 1.3);
        vec3 cLit = mix(vec3(.30, .38, .60), mix(vec3(1.02, .95, .88), vec3(1.1, .62, .30), warm), smoothstep(.12, .92, rel)) * (.42 + .58 * rel) * (.52 + .48 * thick);
        vec3 cNight = vec3(.002, .004, .009) * (.5 + .8 * fN) * (1. - .81*uG);
        vec3 cN = mix(cNight, cLit, lit);
        // Sea: near black at night; lit, a sparkling glint path straight from the sun toward the camera
        // The sun's road on the water: narrow at the horizon, breaking up and widening toward us, brightest where the water is roughest
        float ratio = df > 0. ? dl / df : 9., rough = vn(P * 90.) * .6 + vn(P * 340.) * .4, wideG = .0022 + .011 * smoothstep(1., .1, df / max(uDh, 1e-4)); 
        // Flecks of light on the swell: three sizes on three differently turned grids, bent, and a little longer across than along (one plain grid came out as little rectangles)
        float seaFar = smoothstep(.25, .8, px * 1500.), spark = .5;
        if (seaFar < 1. && abs(ratio) < .6) { vec3 K = vec3(dl * .74, df * 1.25, .3) * 1500. + vec3(fray * 260., uTau); K.xy = mat2(.92, .39, -.39, .92) * K.xy + 1.3 * vec2(vn(K * .47), vn(K.yxz * .47 + 9.));
          float s3 = .42 * vn(K) + .33 * vn(vec3(mat2(.31, .95, -.95, .31) * K.xy * 1.63, K.z * 1.4 + 4.)) + .25 * vn(vec3(mat2(-.68, .73, -.73, -.68) * K.xy * 2.9, K.z * 2.1 + 7.)); s3 = smoothstep(.46, .82, s3); spark = mix(s3 * s3 * 5.2, .5, seaFar); }
        float gl = (exp(-ratio * ratio / wideG) * (.12 + 1.1 * rough * rough + .55 * spark * rough) + .16 * exp(-ratio * ratio / (wideG * 9.)) * rough * (.3 + spark)) * smoothstep(-.02, .05, df) * (1. - uG);
        // A glint can only survive in open water with direct sunlight.
        gl *= min(1.,uSunI)*(1.-smoothstep(.04,.87,clN))*smoothstep(.25,.68,sunN)*(1. - .9 * smoothstep(0., .22, up));
        vec3 sN = mix(vec3(.001, .0018, .0045), vec3(.012, .03, .075) + vec3(1., .72, .42) * gl * (1.2 + 1.5 * warm), lit);
        // City lights: on land, in clusters, pinpoints up close that average into a warm glow far off; dimmed under cloud, gone in sunlight
        // Where people live is baked (go/behind-notes/render/land.c): the real coast of the planet below, its ports and villages, and the roads between them.
        // Past the edge of that map, noise will do
        vec3 E0 = texture2D(uLand, mu2).rgb; E0 *= E0;
        vec2 tw = vec2(dl / .30 + .5, (df + .02) / .30), te = min(tw, 1. - tw); float here = smoothstep(0., .08, min(te.x, te.y));
        float lived = texture2D(uTowns, vec2(tw.x, .5 + .5 * clamp(tw.y, .002, .998))).r, way = texture2D(uTowns, vec2(tw.x, .5 * clamp(tw.y, .002, .998))).r;
        float land = smoothstep(-.012, .008, E0.r - .62 * E0.b), dens = mix(.75 * pow(smoothstep(.5, .95, vn(P * 160. + 3.) + .25 * (vn(P * 600. + 1.) - .5)), 1.6), lived * lived, here);   // Town density: dense cores thinning out to scattered lights
        // A web of roads follows the boundaries of irregular blocks. Integrate
        // unresolved lights into the glow under clouds instead of white dots.
        vec2 district = X * 460. + vec2(mid, big)*3.;
        float route = abs(vn(vec3(district,.7))-.49);
        float footprint = px*460./max(.16,abs(dot(re,N)));
        float width = .011 + .36*footprint;
        float roads = exp(-route/width)*.011/width, lane = max(.00011, 1.1 * px); roads = mix(roads, way * exp(-(1. - way) * .0009 / lane) * .00011 / lane * 1.6, here); route = mix(route, (1. - way) * .09, here);
        vec2 block = X*6800.;
        float bld = vn(vec3(block,3.4)), cluster = vn(vec3(district*1.72,2.8));
        float lots = h13(vec3(floor(block*1.7),7.)), nearK = smoothstep(.55,.20,px*11560./max(.35,abs(dot(re,N))));
        if (nearK > 0.) { vec2 b3 = block*5.1, ib = floor(b3), fb_ = abs(fract(b3)-.5); lots = mix(lots, h13(vec3(ib,3.))*smoothstep(.46,.30,max(fb_.x,fb_.y))*(.55+.75*lots), nearK); }   // low down, blocks come apart into houses
        float lamps = mix(pow(bld,4.)*(.35+7.*pow(lots,5.)),.13,smoothstep(.09,.28,footprint));
        float town = dens*(.21+cluster*cluster*2.);
        float lp = (.018+lamps*1.4)*town + roads*(.007+town*2.7) + .13*town*town;
        vec3 sodium = mix(vec3(1.,.39,.105),vec3(1.,.8,.55),cluster);
        vec3 city = sodium*land*(1.-lit)*(lp*2.8*exp(-3.2*clN)+.018*town*clN);
        // A knock goes through the streets as a ring, and every window it passes looks up
        float called = 0.; { vec2 at = gl_FragCoord.xy / uRes * 2. - 1.;
          for (int i = 0; i < 3; i++) { vec4 k = uPoke[i]; if (k.z < 0.) continue; float l = length((at - k.xy) * vec2(k.w, 1.)), w = (l - k.z * 1.15) * 6.;
            called += (exp(-w * w) + .7 * smoothstep(k.z * 1.15, k.z * 1.15 - .3, l) * exp(-k.z * 1.4)) * exp(-k.z * .8) * smoothstep(0., .06, k.z); } }
        // Some of those windows are screens, and someone is talking to one of the three behind each: orange asks, green answers, blue cuts in
        if (lit < .98 && uOrbit.x > 1.) {
          float lean = max(.10,abs(dot(re,N))); vec2 V2 = normalize(re.xz), W2 = vec2(-V2.y,V2.x);
          for (int j=0;j<2;j++) {
            float scale = j==0 ? 330. : 900.; vec2 hc = X*scale, id = floor(hc); vec3 h = h33(vec3(id,9.+float(j)));
            if (h.z < (j==0 ? .30 : .45)) continue;
            vec2 off = (hc-id-.25-.5*h.xy)/scale, in_ = min(hc-id, 1.-hc+id); float rim_ = smoothstep(0., .24, min(in_.x, in_.y));   // its glow dies before its plot of ground ends, or the plot itself showed
            vec2 e = abs(vec2(dot(off,W2),dot(off,V2)*lean))/px*mix(640.,330.,step(uRes.y,uRes.x))/uRes.y; float r = length(e), pane = 1.-smoothstep(.8,1.5,max(e.x/2.1,e.y/1.5)), cellPx = 1./scale/px*lean;
            float who = floor(fract(h.x*57.31)*3.), beat = uOrbit.x*1.7+h.y*5., turn = floor(beat), say = step(abs(mod(turn+floor(h.z*31.),3.)-who),.5);
            float typing = say*smoothstep(0.,.08,fract(beat))*(1.-smoothstep(.72,1.,fract(beat)))*(.62+.38*step(.35,fract(beat*4.7+h.x*9.)));
            typing = max(typing, min(1.6, called * 1.7));
            vec3 hue = who<.5 ? vec3(1.,.30,.11) : who<1.5 ? vec3(.10,.92,.52) : vec3(.20,.46,1.);
            city += hue*(.10+1.25*typing)*(pane*1.5+exp(-r/3.4)*.15*rim_)*smoothstep(8.,26.,cellPx)*(1.-lit)*smoothstep(.05,.5,land)*(.10+.9*smoothstep(.0,.16,dens+.9*exp(-route*26.)))*exp(-2.6*clN);
          }
        }
        city *= 1. + 1.5 * called;
        // Thunderstorms seen from above: no bolts, only heads of cloud lighting up from inside, one setting off the next, each with a stutter of its own. The light
        // finds the lumps in the cloud and comes out bluest at the edges
        vec3 flash = vec3(0.);
        if (lit < .9 && uOrbit.x > 1.5) {
          float lumps = .44 * vn(Q * 420. + 7.) + .28 * vn(Q.zxy * 980. + 1.1 * n1) + .16 * vn(Q.yzx * 2700. + 1.3 * n2) + .12 * f; lumps = smoothstep(.32, .68, lumps);
          for (int k = 0; k < 7; k++) {
            float n = float(k), a1 = n * 2.4 + .6, turn = uOrbit.x * (1.15 + .22 * fract(n * .37)) + n * .381, it = floor(turn), ft = fract(turn);
            vec2 jit = vec2(fract(sin(it * 12.7 + n * 3.1) * 437.5), fract(sin(it * 31.3 + n * 7.7) * 917.3)) - .5;
            vec2 at = F2 * .058 - L2 * .004 + (F2 * sin(a1) * .7 + L2 * cos(a1) * 1.5) * (.007 + .0042 * n) + (F2 * jit.x + L2 * jit.y) * .006;
            float blink = exp(-ft * 9.) + .8 * exp(-abs(ft - .13) * 34.) + .45 * exp(-abs(ft - .24) * 26.); if (blink < .02) continue;
            float d1 = length((X - at) * vec2(1.)) / (.0034 + .0030 * fract(n * .618 + it * .27));
            float body = exp(-d1 * d1 * (1.15 - .75 * lumps)), core = exp(-d1 * d1 * 5.);
            flash += blink * (mix(vec3(.30, .42, 1.), vec3(.78, .84, 1.), body) * body * (.10 + 1.5 * lumps) + vec3(1., .95, 1.) * core * (.3 + 1.1 * lumps)) * (.55 + .9 * fract(sin(it * 5.1 + n) * 91.7));
          }
          flash *= (1. - lit) * smoothstep(1.5, 2.4, uOrbit.x) * (1. + .8 * uFl) * (1. - uG);
        }
        // Broad weather fronts with a curl in the mid latitudes. Fade the
        // subpixel lights and street detail as the globe recedes.
        if (uG > 0.) {
          // Overhead sun glare narrows to an ocean glint. Let the weather
          // cast a soft shadow in the gaps facing away from the sun.
          float shine = pow(max(dot(reflect(re,N),daylight),0.),110.);
          float shade = 1.-smoothstep(.2,.7,sunN);
          float sunUp = max(nG,0.);
          // Land under it: broken coasts, shallows round them, forest running out into desert
          // (baked: go/behind-notes/render/land.c; stored as square roots). The sea is the only thing bluer than it is red
          vec3 E = texture2D(uLand, mu2).rgb; E *= E; float ld = smoothstep(-.02,.012,E.r-.62*E.b);
          vec3 ocean = E*mix(.62+1.15*sunUp,.40+1.55*sunUp,ld) + vec3(.30,.34,.38)*shine*(1.-ld);
          // Thin cloud lets the ground through; thick cloud is white on top and blue in its own shadow. Then the air over all of it
          // From out here the big masses alone look like cut paper: the same weather again, smaller and turned, tears them into streaks and strews the clear sea with specks
          vec2 k1 = clamp(abs(fract(mat2(.80,.60,-.60,.80)*mu2*1.55+.13)*2.-1.),.03,.97), k2 = clamp(abs(fract(mat2(.31,.95,-.95,.31)*mu2*3.9+.37)*2.-1.),.03,.97);
          float fine1 = texture2D(uAir,vec2(k1.x,.5+.5*k1.y)).r, fine2 = texture2D(uAir,vec2(k2.x,.5+.5*k2.y)).r, tear_ = smoothstep(.0011,.0032,uPix*max(uAlt,.001)), torn = thick*mix(1.,.90,tear_)+((fine1-.42)*.42+(fine2-.42)*.20)*tear_;
          clN = mix(clN,(1.-pow(1.-smoothstep(.16,1.10,torn+.03*(f-.5)),1.25))*.95,uG); thick = mix(thick,clamp(torn,0.,1.),uG); rel *= mix(1.,.80+.40*fine1,uG*tear_);
          vec3 white = mix(vec3(.17,.26,.44),vec3(.96,.96,.95),smoothstep(.12,1.05,rel*(.62+.5*thick)))*(.24+.92*sqrt(sunUp))*mix(vec3(1.34,.74,.40),vec3(1.),smoothstep(-.02,.15,nG));
          cN = mix(cN,mix(cNight,white,lit),uG);
          sN = mix(sN,(ocean*(1.-.55*shade)+vec3(.010,.036,.086)*(.75+.6*sunUp))*lit,uG);
          city *= mix(1.,ld*1.6,uG);
        }
        float rimAir = pow(max(0.,1.-max(dot(N,-re),0.)),3.2);
        g = mix(g, mix(sN, cN, clN) + city*(1.-.96*uG) + flash + vec3(.07,.24,.66)*rimAir*lit*uG*1.25, smoothstep(0., .10, uE));   // (the ground is already the night one when the first hole in the deck opens; the rest of uE comes slower)
        dayH = mix(day, lit * (.6 + .4 * warm), smoothstep(0., .10, uE));
      }
      float vz = max(dot(N, -re), 0.), hz = exp(-vz * 6.5);                 // Grazing view occluded by atmospheric haze
      hz *= mix(.014,1.,limb)*(1.-.62*uG);
      g = mix(g, mix(vec3(.4, .42, .85), vec3(1., .58, .32), pow(max(mu, 0.), 2.)*(1.-uOrbit.y)) * (.25 + .9 * dayH), hz * .8);
      // Integrate partial coverage along the apparent horizon.
      float coverage = smoothstep(0.,1.42*uPix,-hEl);
      col = mix(col,g + rim*.15*hz,coverage);
    }
    // Intersect a folded curtain above the weather. The ray sees
    // green lower ribbons through a taller, more diffuse violet veil.
    if (uOrbit.z>0.) {
      vec2 view = vec2(dot(re.xz,vec2(-fh.z,fh.x)),dot(re,fh));
      vec3 emission = vec3(0.);
      float slope = view.x/max(.2,view.y), above_ = smoothstep(-.035,.02,hEl);
      for (int j=0;j<4;j++) {
        float layer = float(j), u = slope*8.+layer*3.7;
        float phase = u+uOrbit.x*1.08;
        float z = .048+.011*sin(phase)+.003*sin(phase*2.31+u*.31)+.014*sin(u*.35)+.013*layer;
        // The ribbon itself is crimped, tighter where it bends; without that a fold seen from above was one smooth scalloped sheet
        float crimp = vn(vec3(u*2.1,layer*7.+2.,uOrbit.x*.5))-.5, fine_ = vn(vec3(u*5.6+crimp*3.,layer*5.,uOrbit.x*.9))-.5; z += .0068*crimp+.0016*fine_;
        float t = z/max(.2,view.y);
        float y = (a+re.y*t+.5*t*t-.009)*147.;
        float streak = .33+.64*vn(vec3(u*6.2,layer*4.,uOrbit.x*.7))+.22*vn(vec3(u*27.,layer,uOrbit.x*.84));
        // Each ray hangs to its own depth, and the ribbon comes and goes along its length. Over the ground the tall glow thins out: only the hem and single rays are left
        float ray_ = vn(vec3(u*13.+crimp*6.,layer*9.,uOrbit.x*.8)), over = 1.-above_, along = .30+1.0*smoothstep(.28,.68,vn(vec3(u*.62+layer*3.1,layer*2.,uOrbit.x*.22)));
        y += .11*(ray_-.45)*(1.+over);
        float density = smoothstep(-.26-.16*over,.05,y)*exp(-max(y,0.)*(2.9-.93*streak+over*(5.6-4.4*ray_)))*mix(1.,along*1.2,.35+.65*over);
        emission += density*streak*mix(vec3(.021,.42,.25),vec3(.23,.085,.4),smoothstep(.086,.77,y))/(1.+1.26*layer);
      }
      // Knock and the curtain catches: a bright fold runs away from the place on both sides, flushed with rose where it was struck
      float lit = 0., rose = 0.; vec2 at = gl_FragCoord.xy / uRes * 2. - 1.;
      for (int i = 0; i < 3; i++) { vec4 k = uPoke[i]; if (k.z < 0.) continue; vec2 d = (at - k.xy) * vec2(k.w, 1.); float w = (abs(d.x) - k.z * 1.0) * 4., on = smoothstep(0., .08, k.z);
        lit += (exp(-w * w) * exp(-k.z * .9) + .8 * exp(-dot(d, d) * 3.) * exp(-k.z * 1.8)) * on; rose += exp(-dot(d, d) * 2.2) * exp(-k.z * 1.3) * on; }
      emission = emission * (1. + 2.6 * lit) + vec3(.85, .16, .42) * dot(emission, vec3(.5)) * rose * 2.2;
      col += emission*uOrbit.z*smoothstep(.2,.75,view.y);
    }
  }
  // Subpixel bodies lose contrast into the ambient glow before the
  // orientation of the local Earth frame is released.
  if (earth) col *= 1. - smoothstep(.12,.6,(1.+a)*uPix);
  if (!earth && tr > 0.) {
    float sd = length(cross(rd, S));
    vec3 sunC = mix(vec3(1., .93, .85), vec3(1., .6, .32), min(up, 1.));
    col += step(0., mu) * sunC * (smoothstep(.0072, .0058, sd) * 9. + exp(-sd * 70.) * .7 + exp(-sd * 10.) * .1 * (1. + 2. * min(up, 1.))) * uSunI;
    col += step(0., mu) * sunC * exp(-sd * 28.) * uSunH;   // Soft glow carrying the sky's sun into space until the limb takes it (uSunH)
    vec3 correction = vec3(0.);
    if (uBHon > 0.) {
      // A small rotation around the lens axis sweeps different arc lengths
      // at the eye and at infinity. Limit only the tangential magnification
      // of each point source, keeping its lensed position and the sky intact.
      vec3 axis = normalize(uBHc) * uBHm;
      vec3 eye = cross(axis,rd), sky = cross(axis,rl);
      float source2 = dot(sky,sky)*uStarStretch*uStarStretch;
      correction = eye * sqrt(max(0.,1./max(1e-9,source2)-1./max(1e-9,dot(eye,eye))));
    }
    if (uMilk > 0.) col += galaxy(rl) * offLimb * (1. - smoothstep(.03, .3, up));
    col += (stars(rl,correction) + milky(rl)) * offLimb * uStars * (1.-.94*uOrbit.y) * (1.-smoothstep(.03,.3,up)) * (1. - min(od * 3., 1.) * (1. - up));
  }
  // Photon ring: a hair-thin white-gold line hugging the shadow (rays grazing the critical impact parameter 3√3), lit as the pull-back starts so it is the first thing seen closing in from the frame edges
  if (uBHon > 0. && uSparse > 0.) {
    vec3 O = uBHc, d = uBHm * rd, e1 = normalize(O);
    float cz = dot(d, e1), r0 = length(O), b = r0 * sqrt(max(1. - cz * cz, 0.));
    // Match trace's initial slope: u'^2 + u^2 - 2u^3 = 1/b^2 - 2/r0^3.
    // At the unstable circular orbit u=1/3 and u'=0.
    float critical = inversesqrt(1./27. + 2./(r0*r0*r0));
    float delta = (b-critical) / (.027 + .0022*r0);
    float iris = smoothstep(.22,.88,e1.y) * uRingX;
    float approach = uSpin * dot(cross(e1,d),vec3(0.,1.,0.))*r0/critical;
    // What it is made of is the whole disc again, wrapped round once and squeezed into fine hoops, and inside that, round twice, one hard bright thread. Nothing at all within it:
    // the edge is a cut. The side that turns towards us burns, the other smoulders
    vec3 rx = normalize(cross(e1,vec3(.05,.12,1.))), ry = cross(e1,rx); float ang = atan(dot(d,ry),dot(d,rx)), dl = delta + .02;
    float wander = .22*sin(ang*2.+.7)+.13*sin(ang*5.-uTau*.7), hoops = 0.;
    for (int i = 0; i < 3; i++) { float k = dl*(5.+9.*float(i))+wander*(1.+float(i)), c0 = floor(k), w0 = fract(k); w0 = w0*w0*(3.-2.*w0);
      hoops += mix(fract(sin(c0*78.233+float(i)*9.1)*43758.5453),fract(sin((c0+1.)*78.233+float(i)*9.1)*43758.5453),w0)*(i==0?.5:.3); }
    float clump = .72+.28*sin(ang*3.-uTau*1.3+dl*2.)*sin(ang*7.+uTau*.9+1.3), toUs = smoothstep(-.95,.75,approach);
    float body = smoothstep(-.05,.10,dl)*exp(-max(dl,0.)*1.05)*(.10+1.5*hoops*hoops)*clump, thread = exp(-dl*dl/.022)*3.4;
    vec3 tint = mix(vec3(.70,.18,.030),vec3(1.7,.78,.27),toUs);
    float glow = uRing * (1.-.55*uCool); vec3 ringC = tint*(body*1.7+thread*(.45+.55*clump)) + vec3(1.,.42,.12)*.035*exp(-abs(delta)*.8);
    if (cz < 0.) acc += ringC * glow * (.61*iris*ringTr + .46*tr*tr);
  }
  if (uRake.y>0.) {
    vec2 q=(gl_FragCoord.xy-.5*uRes)/uRes.y;
    vec2 dist=(q-vec2(uRake.x,-.044-.16*q.x))*vec2(13.,22.);
    acc+=vec3(1.,.59,.19)*uRake.y*(1.-ringTr)*exp(-dot(dist,dist))*(.21+acc);
  }
  col = acc + col * tr;
  // The hush (uLz: strength, Einstein angle, pupil angle): before the ring shows, starlight fades in bent round something unseen. Stars slide out
  // and stretch into arcs round a black pupil that swells toward the frame edges, where the photon ring then lights and closes in.
  // Art, drawn over the shadow (the camera is inside it); gone by the time the ring is in frame
  if (uLz.x > 0.) {
    vec3 lc = -normalize(uBHc), ld = normalize(uBHm * rd);
    float lct = clamp(dot(ld, lc), -1., 1.), lth = acos(lct);
    vec3 lp = ld - lc * lct; float lpl = length(lp); lp = lpl > 1e-5 ? lp / lpl : vec3(0.);
    float lbe = lth - uLz.y * uLz.y / max(lth, 1e-3);
    gThin = 1.;
    col += stars(normalize((lc * cos(lbe) + lp * sin(lbe)) * uBHm),vec3(0.)) * uLz.x * smoothstep(uLz.z, uLz.z + .05, lth);
    gThin = 0.;
  }
  // Warp: blue-white core glow dead ahead with radial streaks rushing outward
  float transmission = ringTr;
  if (uWarp > 0.) {
    vec2 q = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
    float r = length(q), ph = atan(q.y, q.x);
    float n = vn(vec3(cos(ph) * 40., sin(ph) * 40., log(r + 1e-3) * 2.4 - uWS));
    // Nebula: walls of glowing gas, dust and blue scattered light, rushing past on every side (log-radius scroll), crossed by dark dust lanes; the centre stays open for ✻
    // The opening the nebula leaves (uNO 0..1): it thins first around the galaxy core, then the gap spreads unevenly to the edges
    vec2 qo = q - vec2(0., uGY); float ro = length(qo), po = atan(qo.y, qo.x);
    float bo = vn(vec3(cos(po) * 2.6, sin(po) * 2.6, 9.)), O = uNO * (.22 + .8 * bo) + uNO * uNO * .45;
    float gap = uNO > 0. ? 1.-smoothstep(-.23,.28,ro-O) : 0.;
    float foreground = 0., opened = 1.;
    if (uNeb > 0.) {
      // Out of the warp the cloud is far ahead and small; it rushes up to full size with its own ragged edge
      float rush = 1. - uNF, away = 1. + 7. * rush * rush * rush, here = smoothstep(.0, .22, uNF) * uGas;
      vec2 curl = vec2(vn(vec3(q * 7., uNZ * .22)), vn(vec3(q * 7. + 9., uNZ * .22 + 4.))) - .5;
      vec2 fine = vec2(vn(vec3(q * 58., 3.)), vn(vec3(q * 58. + 5., 8.))) - .5;
      // The far cloud: barely moves, so everything nearer slides against it
      float farther = (1.16 - .052 * uNZ) * away * (1. - .34 * uNO);
      // We break out through a bubble: the gas is not cut away, it is pushed aside from where the galaxy core lies (part of the way only: all of it, and the rim is drawn out into layers like an agate)
      float blown = uNO > 0. ? (.12 * uNO + .95 * uNO * uNO) * (.76 + .36 * bo + .12 * vn(vec3(cos(po) * 7.5, sin(po) * 7.5, 15. + ro * 2.))) : 0., rs = max(0., ro - blown * exp(-max(ro - blown, 0.) / (1.1 + .9 * blown))); vec2 qn = uNO > 0. ? vec2(0., uGY) + qo * ((rs + .60 * min(blown, ro)) / max(ro, 1e-3)) : q;
      vec2 w = qn * farther + vec2(.020 * sin(uNZ * .5) - .035, .045 - .012 * uNZ) + curl * .012 + fine * .0022;
      vec2 wu = vec2(w.x / 3., w.y / 1.425) + .5, wi = smoothstep(vec2(0.), vec2(.03, .04), min(wu, 1. - wu));
      vec3 wc = texture2D(uWall, wu).rgb; float hide = texture2D(uCover, vec2(wu.x * 1616. / 1792., wu.y * 768. / 2304.)).r;
      // Its rim is as ragged as the gas itself: thin places give way first, the thick filaments hang on longest, lit from behind by the galaxy
      float parted = 0., lit = 0.;
      if (uNO > .001) {
        vec3 broad = texture2D(uWall, wu, 4.).rgb, mid = texture2D(uWall, wu, 1.5).rgb; float T = clamp(.55 * sqrt(dot(broad, vec3(.33))) * 1.5 + .55 * (dot(mid, vec3(.33)) - dot(broad, vec3(.33))) * 4. + .25 * hide, 0., 1.);
        const mat2 TURN = mat2(.737, .676, -.676, .737); vec2 o2 = w * 8. + curl; float t2 = 0., am = .5;
        for (int j = 0; j < 4; j++) { o2 = TURN * o2 * 2.03 + 3.7; float f = vn(vec3(o2, float(j) * 5.)); t2 += am * (1. - abs(2. * f - 1.)); am *= .56; }
        float need = (.25 + .75 * uNO) * (1.12 - 1.05 * T - 2.2 * (t2 - .60) * smoothstep(.30, .04, rs) - .55 * (bo - .5)), e = rs - need * .62 + .12 * (1. - uNO);
        parted = 1. - smoothstep(-.08, .20, e) * smoothstep(0., .07, rs) * (1. - smoothstep(.62, 1., uNO + .30 * (.5 - T)));
        lit = smoothstep(0., .10, rs) * exp(-rs * 4.) * (1. - parted) * smoothstep(0., .25, uNO) * (.3 + .9 * t2);
      }
      opened = parted;
      float left = wi.x * wi.y * here * uNeb * (1. - parted);
      // While it is still small in the distance the cloud ends in torn bays, not at the edge of what was baked
      if (rush > .1) {
        float torn = fbmN(vec3(w * vec2(2.4, 3.3), 21.)) * .62 + vn(vec3(w * 17., 4.)) * .16, reach = length(w / vec2(1.42, .70));
        left *= 1. - smoothstep(.10, .30, rush) * smoothstep(.42, .80, reach + torn - .34);
      }
      wc = wc * wc * 1.2; float wl = dot(wc, vec3(.35, .45, .2)); wc = max(vec3(0.), mix(vec3(wl), wc, 1.32)) * (.15 + .60 * wl / (.36 + wl));
      col = col * (1. - .94 * hide * left) + wc * left * 1.25;
      col += (wc * vec3(3.2, 2.5, 2.1) / (1. + 5. * dot(wc, vec3(.33))) + vec3(.20, .115, .062) * hide) * lit * left * exp(-ro * 1.3) * 1.9;
      // Young stars at two depths, seen only where the gas is thin
      for (int j=0;j<2;j++){
        float layer=float(j);
        vec2 field=(q*(1.-.013*uNZ*(1.+2.*layer))+vec2(.003*uNZ,.007*layer*uNZ))*(76.+layer*93.);
        vec3 seed=h33(vec3(floor(field),layer+5.));
        vec2 dist=fract(field)-.18-.64*seed.xy;
        float power=pow(seed.z,11.);
        float size=.05+.115*power;
        col+=mix(vec3(.68,.81,1.),vec3(1.,.64,.32),seed.y)*power*exp(-dot(dist,dist)/(size*size))*.62*(1.-hide)*left*(1.-smoothstep(.62,.98,length(vec2(w.x/2.6,w.y/1.425))*2.));
      }
      // Pillars of dust. Each has its own distance, so they part as we come through; the last swings close by, its unlit side across the frame
      float slip = smoothstep(3.2, 6.1, uNZ), stand = here * uNeb;
      vec2 wob = vec2(.046*sin(uNZ*.81), .034*cos(uNZ*.56));
      for (int i=0;i<3;i++) {
        float depth = (i==0 ? 1.62-.150*uNZ : i==1 ? 1.50-.175*uNZ : 1.42-.205*uNZ) * away;
        if (depth < .05) continue;
        vec2 p = q*depth + wob*(i==2 ? 1. : .7); vec4 d;
        p += curl*.010 + fine*.0045;
        if (i==0) { p -= vec2(.262+.20*slip,-.115); p.x += .17*p.y; d = dustAt(vec2(-p.x,p.y)*1.2+vec2(.03,.09), vec4(-.4,-1.02,.8,1.2), vec4(1024.,0.,768.,1152.), .08, .14+.7*rush); }
        else if (i==1) { p -= vec2(-.205-.34*slip,.035); d = dustAt(p*.94+vec2(.03,.09), vec4(-.4,-1.02,.8,1.2), vec4(1024.,0.,768.,1152.), .08, .14+.7*rush); }
        else { p -= vec2(.112+.40*slip,.098); p += p.y*vec2(-.05,0.)*slip;
          d = dustAt(p*.92+vec2(.20,.10), vec4(-.4,-1.02,.8,1.2), vec4(0.,0.,1024.,1536.), .06, .1+.75*rush); }
        // Wisps finer than the bake: they eat into the thin edges and leave the solid middle alone
        float w1 = vn(vec3(p*vec2(46.,30.)+curl*6.,float(i)*7.+uNZ*.12)), w2 = vn(vec3(p*vec2(118.,82.)+w1*3.,float(i)*3.));
        float wisp = (w1-.5)*.62+(w2-.5)*.42, thin = 4.*d.a*(1.-d.a), was = d.a;
        d.a = clamp(d.a+wisp*thin*.85,0.,1.); d.rgb *= (.35+.65*d.a/max(was,.02))*(1.+wisp*(.35+.65*thin));
        d *= stand*smoothstep(.06,.24,depth);
        // Haze between us and the far ones takes the edge off their shadows
        d.rgb += vec3(.010,.016,.026)*(i==2 ? .25 : 1.)*d.a;
        { float l = dot(d.rgb, vec3(.35,.45,.2)); d.rgb = max(vec3(0.), mix(vec3(l), d.rgb, 1.40)) * (.34 + .66 * l); }
        // Deep in the dark of it stars are being made: ember points, each warming the dust it is still wrapped in, a few so young that only the warmth shows
        if (d.a > .3) {
          float dark = smoothstep(.55,.95,d.a)*(1.-smoothstep(.03,.16,dot(d.rgb,vec3(.4))))*stand; vec2 cell = p*vec2(15.,12.)+float(i)*3.7, ip = floor(cell);
          for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) {
            vec2 o = vec2(float(x),float(y)); vec3 h = h33(vec3(ip+o, float(i)+11.)); if (h.z < .56) continue;
            vec2 e = (ip+o+.15+.7*h.xy-cell)/vec2(15.,12.); float r2_ = dot(e,e), age = fract(h.z*7.3), beat = .8+.2*sin(uNZ*(1.6+3.*h.x)+h.y*40.);
            d.rgb += dark*beat*(vec3(1.,.27,.07)*(.085*exp(-r2_*4200.)+.026*exp(-sqrt(r2_)*42.))*(.5+age) + mix(vec3(1.,.46,.20),vec3(1.,.86,.66),age)*step(.3,age)*(1.1+2.*age)*exp(-r2_*260000./(depth*depth*(.5+1.2*age*age))));
          }
        }
        col = col*(1.-d.a)+d.rgb; foreground += (1.-foreground)*d.a;
      }
      // Loose gas right at the lens: once on the way in, once as the pillar goes by and ✻ comes out from behind it
      for (int i=0;i<2;i++) {
        float x = (uNZ-(i==0 ? .75 : 3.75))/(i==0 ? 1.15 : 1.5); if (x<=0. || x>=1.) continue;
        float k = mix(1.25,.24,x*(2.-x)), a = float(i)*2.1+.6; vec2 p = q*k+(i==0 ? vec2(.10-.30*x,-.05-.12*x) : vec2(-.17+.42*x,.02-.10*x))+curl*.03;
        p = mat2(cos(a),sin(a),-sin(a),cos(a))*p;
        // In a wide window it only shows once it is close enough to reach past both sides
        float wide = 1. - smoothstep(.40, .62, k * .5 * uRes.x / uRes.y);
        vec4 d = dustAt(p, vec4(-.5,-.5,1.,1.), vec4(1024.,1152.,384.,384.), .1, .1)*stand*wide*sin(3.1416*x)*(i==0 ? .5 : .72);
        if (i==1) d *= .62*smoothstep(.18,.62,d.a);   // only its thick folds: the thin part of it was a grey pane that took a third of the light out of a whole second
        col = col*(1.-d.a)+d.rgb*d.rgb*vec3(.20,.25,.34)+vec3(.003,.005,.009)*d.a; foreground += (1.-foreground)*d.a;
      }
      transmission = 1.-foreground;
      // Integrate the radial motion over a short shutter interval.
      for (int i = 0; i < 3; i++) {
        vec4 star = uSt[i];
        if (star.w>0.) {
          vec2 d = q-star.xy;
          float size = star.z*.37, exposure = 0.;
          for (int j=0;j<7;j++) {
            vec2 delta = d+star.xy*(float(j)*.012);
            exposure += exp(-dot(delta,delta)/(size*size));
          }
          float haze = exp(-length(d+star.xy*.036)/(size*3.6));
          col += vec3(.8,.88,1.)*star.w*(exposure*.32+.13*haze);
        }
      }
    }
    // The galaxy: a spiral disc seen from just above, blue-white arms, a dust lane across it and a gold core dead centre, where a small black dot (the hole) waits
    if (uGal > 0.) {
      // Once the hole opens in front of it the galaxy is seen round the hole: its light bends, the gold core opens into a ring and the arms wrap
      // round that, with a second, smaller image turned inside out between the ring and the dark
      float Er = uHole * mix(1.95, 1.30, smoothstep(.09, .5, uHole)); vec2 qb = q * (1. - Er * Er / max(dot(q, q), 1e-5)) + Er * vec2(.13, -.09); float bent = smoothstep(0., .035, uHole);   // a little off the line, so the ring runs thick and thin
      vec2 g = (qb - vec2(0., uGY)) / uGS;
      float bearing = .33-.051*(uNZ-5.);
      g = mat2(cos(bearing),sin(bearing),-sin(bearing),cos(bearing))*g;
      float tilt = .33+.21*smoothstep(4.7,8.3,uNZ);
      vec2 dp = vec2(g.x, g.y / tilt)/max(.44,1.-.27*g.y); float rr = length(dp), th = atan(dp.y, dp.x);
      // Baked by go/behind-notes/render/galaxy.c, seen from above; laid flat here and turning slowly. The far half is a touch dimmer
      vec2 gu = dp / 3.2 + .5; float gv = uGal*(1.-foreground)*(.61+.39*gap)*(.06+.94*opened), in_ = step(max(abs(gu.x-.5),abs(gu.y-.5)),.499);
      vec3 isle = texture2D(uIsle, gu).rgb; isle *= isle;
      // As it fills the frame the haze it had from afar has to open up: the lanes between the arms go dark, the young arms blue, the old light gold, and the cloud breaks into stars
      { float near_ = smoothstep(.30, .85, uGS), li = dot(isle, vec3(.33)); vec3 rich = max(vec3(0.), mix(vec3(li), isle, 1.75)) * mix(vec3(1.22, .92, .66), vec3(.72, .95, 1.42), smoothstep(.16, .55, rr));
        rich *= (.16 + 1.55 * li / (li + .085)) / (1. + 1.3 * li);
        for (int j = 0; j < 2; j++) { vec2 cell = dp * (j == 0 ? 62. : 118.) + 9. * float(j), ip = floor(cell); vec3 h = h33(vec3(ip, 71. + float(j))); vec2 e = fract(cell) - .2 - .6 * h.xy; e.y *= tilt; float w = max(.0045, fwidth(cell.x) * .75);
          rich += smoothstep(.80, 1., h.z) * exp(-dot(e, e) / (w * w * 2.)) * mix(vec3(.55, .75, 1.3), vec3(1.3, .85, .5), step(.82, fract(h.z * 17.))) * (.012 + 3.6 * min(li, .10)) * smoothstep(1.5, 1.05, rr) * min(1., .16 / w) * (j == 0 ? 1.5 : .8); }
        isle = mix(isle, rich, near_); }
      isle /= 1. + bent * 2.0 * dot(isle, vec3(.34));   // and the core is held down, or the ring would be a white hoop
      float bulge = mix(exp(-dot(g, g) / .0035), 1.15 * exp(-dot(g, g) / .0009) + .26 * exp(-length(g) * 15.), bent);
      col = mix(col, col * (1. - .8 * min(1., dot(isle, vec3(1.6)))), gv * in_);
      col += isle * in_ * gv * (2.5 - .5 * smoothstep(-.2, .5, g.y)) * mix(1., .56, smoothstep(.34, 1.1, uGS)) + mix(vec3(1., .74, .42), vec3(1.05, .60, .25), bent) * bulge * .9 * gv + vec3(.30, .34, .52) * exp(-rr * rr / .5) * .05 * gv;
      // Someone in there answers. Two stars go, one after the other, and each sends its light out across the dust like a ring on water
      // A knock on the glass sets off another, wherever on the disc it lands
      for (int i = 0; i < 5; i++) {
        float age; vec2 at, fl;
        if (i < 2) {
          age = uNZ - 6.85 - .62 * float(i); if (age <= 0. || age > 3.) continue;
          at = i == 0 ? vec2(-.62, -.52) : vec2(-.44, -.74); float s = 1. / (1. + .27 * tilt * at.y); fl = g - vec2(at.x, at.y * tilt) * s;
        } else {
          vec4 k = uPoke[i-2]; age = k.z; if (age <= 0. || age > 3.) continue;
          vec2 gk = mat2(cos(bearing),sin(bearing),-sin(bearing),cos(bearing))*((k.xy * vec2(k.w, 1.) * .5 - vec2(0., uGY)) / uGS);
          at = vec2(gk.x, gk.y / tilt) / max(.44, 1. - .27 * gk.y); if (dot(at, at) > 1.7) continue; fl = g - gk;
        } float f = length(fl), l = length(dp - at), R = .04 + 1.5 * (1. - exp(-age * .62));
        float pop = smoothstep(0., .05, age) * exp(-age * 2.8);
        col += gv * pop * (vec3(1.,.96,.88) * 6. * exp(-f * f * 2600.) + vec3(.62,.78,1.) * (1.5 * exp(-f * 15.) + 1.6 * exp(-abs(fl.y) * 300.) * exp(-abs(fl.x) * 5.) + 1. * exp(-abs(fl.x) * 300.) * exp(-abs(fl.y) * 8.)));
        float w = (l - R) / (.022 + .05 * age), echo = exp(-w * w) + .16 * smoothstep(R, R * .3, l);
        col += gv * in_ * echo * smoothstep(.12, .5, rr) * (1. - smoothstep(1.6, 2.4, age)) * exp(-age * .95) * (min(isle, vec3(.10)) * vec3(7., 10., 15.) + vec3(.07, .10, .16) * smoothstep(1.5, 1., rr));
      }
      col *= 1. - gv * exp(-length(g)*91.) * step(uHole, .001);
    }
    // The hole ahead: the glow parts around a black disc rimmed by a thin warm ring
    // Its edge is sharp and what is inside is black; the light that nearly fell in is wound round it in threads, brighter on the side that turns toward us
    float E = uHole, re = max(r - E, 0.), wound = 1.;
    if (E > 0.) { float lr = re / max(E, .02); vec2 wv = vec2(cos(ph + 1.1 * exp(-lr * 2.) * 2.4), sin(ph + 1.1 * exp(-lr * 2.) * 2.4)); float side = .5 + .5 * dot(wv, vec2(-.86, .5));
      wound = mix(1., (.22 + 1.5 * side * side) * (.35 + 1.3 * vn(vec3(wv * 1.7, lr * 7. - uWS * .4)) * vn(vec3(wv * 3.1 + 5., lr * 22.)) * 2.), smoothstep(.02, .12, E)); }
    col += vec3(.42, .58, 1.) * uWarp * (exp(-re * 16.) * .28 * mix(1., .55 * wound, step(1e-4, E)) + exp(-re * 3.5) * .034 + smoothstep(.8, .97, n) * .1 * smoothstep(.04, .5, re));
    if (E > 0.) {
      float d = r < E ? (E-r)*6. : r-E;
      col *= mix(smoothstep(.76*E,1.16*E,r), smoothstep(.985*E,1.01*E,r)*(1.-.45*exp(-re/(.10*E))), smoothstep(.02,.10,E));
      col += vec3(1.,.78,.53)*(.18*wound*exp(-d/(.002+.13*E))
        +(.23+.35*wound*smoothstep(.02,.12,E))*exp(-d/(.0008+.008*E)))*smoothstep(0.,.018,E);
      // The halo must clear the corners before the jump to the dark sky.
      col *= 1.-smoothstep(.61,1.,2.*E*uRes.y/length(uRes));
    }
  }
  // Knock in the nebula and a star is born there, and the gas round it is lit from inside. By the black hole the fire flares up where it was struck
  if (uNeb > .01 || uBHon > .01) for (int i = 0; i < 3; i++) {
    vec4 k = uPoke[i]; if (k.z < 0.) continue;
    vec2 d = (gl_FragCoord.xy / uRes * 2. - 1. - k.xy) * vec2(k.w, 1.); float l = length(d), a = k.z, on = smoothstep(0., .10, a), w = (l - a * 1.15) * 5.;
    if (uBHon > .01) col *= 1. + on * (4.5 * exp(-w * w) * exp(-a * 1.1) + 4. * exp(-l * l * 5.) * exp(-a * 1.5)) / (1. + 1.5 * dot(col, vec3(.4)));
    else {
      float born = on * (exp(-a * 5.) * .7 + .75) * (1. - smoothstep(1.9, 3.1, a)) * uNeb, g = dot(col, vec3(.4));
      col += (col * vec3(1.5, 2.1, 3.2) * exp(-l * l * 5.5) + vec3(.55, .78, 1.) * (.10 + g) * .55 * exp(-l * 5.)) * born / (1. + 9. * g);
      col += vec3(.86, .94, 1.) * born * (2.8 * exp(-l * l * 5200.) + .30 * exp(-l * 30.) + 1.0 * exp(-abs(d.y) * 260.) * exp(-abs(d.x) * 9.) + .7 * exp(-abs(d.x) * 260.) * exp(-abs(d.y) * 13.));
    }
  }
  // Low down there is still a lot of air over the ground: dusk blue, not grey
  if (uG <= 0. && uBHon <= 0. && rd.y < 0. && up > .001) col = mix(col, (col * col * 1.5 + col * .12) * vec3(.80, .92, 1.25) + vec3(.004, .007, .020), smoothstep(0., -.12, rd.y) * smoothstep(0., .35, up));
  // Near billows outlast the horizon. Break the boundary up with the
  // same cloud mass that will be visible on the planet.
  float opacity=uK;
  if (uK<1.) {
    float height=gl_FragCoord.y/uRes.y;
    float stagger=.52*(height-.46)+.34*(vn(rd*11.)-.5);
    opacity=smoothstep(0.,1.,uK+4.*uK*(1.-uK)*stagger);
    // The deck opens in holes that lie flat on it, smaller and closer together towards the horizon, and the night with its lit streets is already down there
    if (rd.y < -.01) {
      vec2 fl = rd.xz / (-rd.y + .02) * 1.55; float m = 0., am = .5; mat2 T_ = mat2(.8, .6, -.6, .8);
      for (int i = 0; i < 5; i++) { float nn = vn(vec3(fl, float(i) * 3.1 + 2.)); m += am * (i > 1 ? 1. - abs(2. * nn - 1.) : nn); am *= .52; fl = T_ * fl * 2.07 + 1.7; }
      float hole = smoothstep(-.16, .16, uK * 1.55 - .42 - (m - .34) * 1.9);
      opacity = mix(opacity, hole, smoothstep(-.01, -.10, rd.y));
    }
  }
  gl_FragColor = vec4(col, opacity*transmission);
}`;

// Warp streaks: camera-space line segments flying in from afar (head leading, tail trailing), projecting radially outward from screen center
export const WARP_VS = `
attribute vec4 aP;
uniform float uS, uLen, uZf, uW, uHole, uSwirl; uniform vec2 uRes;
varying vec2 vC; varying float vB; varying float vH; varying vec2 vQ;
// Lens around the hole ahead (radius uHole, screen-height units): every point is pushed outward onto the outer image (Einstein ring at uHole) and swirled,
// so streaks that would run into the centre bend round it and pile up into a bright ring. uHole = 0 leaves the plain radial streaks
vec2 lens(vec2 q){
  if (uHole <= 0.) return q;
  vec2 u = q / uRes.y; float r = length(u), E = uHole;
  float th = .5 * (r + sqrt(r * r + 4. * E * E)), ph = atan(u.y, u.x) + uSwirl * E * E / (th * th);
  return vec2(cos(ph), sin(ph)) * th * uRes.y;
}
void main(){
  float z = -uZf + mod(aP.z * uZf + uS, uZf);
  float width = uW*(.62+.74*fract(aP.w*19.37));
  vec3 h = vec3(aP.y * cos(aP.x), aP.y * sin(aP.x), min(z, -40.)), tl = vec3(h.xy, z - uLen*(.48+.76*fract(aP.w*16.9)));
  vec4 ch = projectionMatrix * vec4(h, 1.), ct = projectionMatrix * vec4(tl, 1.);
  vec2 sh = ch.xy / ch.w * .5 * uRes, st = ct.xy / ct.w * .5 * uRes, dv = sh - st;
  float L = length(dv);
  vec2 d0 = L > 1e-3 ? dv / L : vec2(1., 0.);
  // The strip is cut into segments along its length so the lens can bend it
  vec2 a = sh + d0 * width, b = st - d0 * width;
  float s0 = position.x, s1 = s0 < .5 ? s0 + .05 : s0 - .05;
  vec2 p0 = lens(mix(a, b, s0)), p1 = lens(mix(a, b, s1)), dd = s0 < .5 ? p0 - p1 : p1 - p0;
  float ld = length(dd);
  vec2 dir = ld > 1e-4 ? dd / ld : d0, nr = vec2(-dir.y, dir.x);
  vec2 p = p0 + nr * position.y * width;
  gl_Position = vec4(p / (.5 * uRes), 0., 1.);
  vC = position.xy; vQ = p / uRes.y;
  float zf = -z / uZf;
  vB = (1.-smoothstep(.8,1.,zf)) * (.06 + .94 * pow(fract(aP.w * 7.31), 2.)) * .83 / (1. + zf * 4.);
  vH = aP.w;
}`;
export const WARP_FS = `
uniform float uK, uHole;
varying vec2 vC; varying float vB; varying float vH; varying vec2 vQ;
void main(){
  // Interpolation can overshoot 1 causing NaN from negative pow (which turns bloom black); clear the center so ✻ stays visible ahead
  // Once the hole opens the centre is its: no clearing, nothing inside the shadow, streaks brighten where they pile up on the ring
  float r = length(vQ), E = uHole;
  float a = exp(-vC.y * vC.y * 2.6) * pow(clamp(1. - vC.x, 0., 1.), 1.6) * max(smoothstep(.05, .22, r), smoothstep(.03, .09, E));
  if (E > 0.) a *= smoothstep(E * .97, E * 1.03, r) * (1. + 1.2 * exp(-pow(abs(r - E) / (.01 + .06 * E), 2.)));
  // Near the speed of light the sky ahead crowds together and turns blue; what is slipping behind us sinks to red
  float shift = clamp((r - .13) / .62 + (vH - .5) * .34, 0., 1.);
  vec3 c = mix(mix(vec3(.46, .74, 1.45), vec3(1.05, 1.05, 1.10), smoothstep(0., .45, shift)), vec3(1.55, .50, .20), smoothstep(.45, 1., shift)) * (1. + .5 * smoothstep(.82, .95, vH));
  c = mix(c, mix(vec3(.66, .78, 1.), vec3(1.), vH), smoothstep(.02, .3, E));
  gl_FragColor = vec4(c * a * vB * uK * smoothstep(0., .09, vC.x), 1.);
}`;

// Golden sparks (burned birds, warp cluster, black hole golden threads): one per molten gold drop, brightness in aGlow
export const SPARK_VS = POKE_VS + `
attribute float aGlow, aHeat, aSize, aVoice;
attribute vec3 aHome;
uniform vec4 uRecall;
uniform float uPx, uSz, uSig, uT, uBoost, uSub, uTail;
uniform vec2 uFront;
varying float vG, vR, vL, vVoice; varying vec2 vD;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vG = aGlow * (.78 + .22 * sin(uT * 11. + position.x * .17 + position.y * .11));
  vR = aHeat; vVoice = aVoice;
  float recall=0.;
  if (aHome.z>0. && uRecall.w>0.) {
    float j=aHome.z-2., age=uRecall.w;
    float seed=fract(float(gl_VertexID)*.61803399);
    float delay=(1.-j)*.098+seed*.139;
    float gather=smoothstep(delay,.43+delay,age);
    float trail=seed*seed;
    float meet=smoothstep(1.18+delay*.53+.18*trail,1.875,age);
    vec3 heart=(modelViewMatrix*vec4(uRecall.xyz,1.)).xyz;
    float height=-2.*heart.z/projectionMatrix[1][1];
    // The three streams skim the projected rim on different arcs.
    // Their trailing sparks only catch the leaders at the pane.
    float fly=age-delay-.35*trail;
    float angle=-.03+1.24*j+1.43*(fly-.81)+.06*aHome.x;
    float radius=.162-.058*smoothstep(.14,1.18,fly)+.003*aHome.y;
    vec2 orbit=radius*vec2(sin(angle),cos(angle)) - vec2(0.,.073);
    orbit.y+=.037*sin(2.2*angle+.4);
    // Roll the strands into three close knots before they accelerate
    // towards a single point on the inner face of the pane.
    vec2 knot=vec2(j*.078+.013*sin(fly*6.+j),.017-.055*abs(j));
    knot+=.0031*aHome.xy+.015*vec2(trail,-trail);
    orbit=mix(orbit,knot,smoothstep(.49,1.38,fly)*.89);
    vec2 p=orbit*(1.-meet);
    p+=vec2(-orbit.y,orbit.x)*meet*(1.-meet)*2.05;
    float z=.35*sin(angle)*sin(angle)-.19+.08*seed;
    vec3 target=heart+height*vec3(p,z*(1.-meet));
    mv.xyz=mix(mv.xyz,target,gather);
    recall=gather*(1.-smoothstep(.76,1.,meet));
    vG=mix(vG,(.38+seed*.54)*(.56+.44*smoothstep(-.10,.06,p.y))*(1.-.95*meet),gather);
    vG*=1.-smoothstep(.94,1.,meet);
    vR*=1.-recall;
    if (gather>.26) vVoice=aHome.z;
  }
  gl_Position = vG < .002 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv;
  if (gl_Position.w > 20. && vG >= .002) { vec3 j = pokeAt(gl_Position.xy / gl_Position.w, fract(float(gl_VertexID) * .61803399)); gl_Position.xy += j.xy * gl_Position.w; vG *= 1. + 1.6 * j.z; }
  if (uFront.x>0. && aGlow>.002) {
    // The approaching rim overtakes the rear ranks first. Their
    // apparent motion curls along the arc before it recedes behind them.
    vec2 aspect=vec2(uFront.y,1.);
    vec2 q=.5*aspect*gl_Position.xy/gl_Position.w;
    float r=length(q);
    float lag=.5+.5*sin(position.z*.009+.003*position.x);
    float x=r-uFront.x*(.72+.41*lag);
    float bend=exp(-abs(x)*14.)*smoothstep(.0,.08,uFront.x);
    vec2 unit=q/max(.007,r);
    q+=bend*(.036*unit+.067*vec2(-unit.y,unit.x))*(.26+.88*lag);
    gl_Position.xy=2.*q*gl_Position.w/aspect;
    vG*=1.-(.35+.59*lag)*smoothstep(-.025,.044,-x)*(1.-smoothstep(.094,.36,-x));
    vG+=aGlow*.48*bend;
  }
  float s = uSz * uSig * max(aSize, 1.) * uPx / max(1., -mv.z);
  // Warp boost only enlarges sparks that would shrink to specks; near ones keep their size so the close ✻ doesn't bloat into a white blob
  s *= 1. + uBoost * (1.-smoothstep(3.,11.,s));
  // As ✻ is stretched into threads its sparks pile onto one spot below the 2.5 px floor: dim those so the head glows instead of burning to a white ball
  vG *= mix(1., .3 + .7 * smoothstep(.6, 2.5, s), uSub);
  if (aVoice>.5) s = max(s, uPx*.021*(1.-uSub));
  s = mix(s, (.009+.005*recall)*uPx/projectionMatrix[1][1], recall);
  s = clamp(s, 2.5, 48.);
  // Warp: each spark trails a short comet tail outward, as if streaming back past the camera; the sprite grows to hold it, the head keeps its size
  // Each spark's tail its own length, so the streaming reads as many sparks, not one stamped shape
  float hv = fract(sin(float(gl_VertexID) * 12.9898) * 43758.5453);
  float S = uTail > 0. ? min(s * (1. + 3. * uTail * (.5 + hv)), 72.) : s;
  vL = S / s; vD = length(mv.xy) > 1e-4 ? normalize(mv.xy) * vec2(1., -1.) : vec2(1., 0.);
  gl_PointSize = S;
}`;
export const SPARK_FS = `
uniform float uRed, uTail;
varying float vG, vR, vL, vVoice; varying vec2 vD;
void main(){
  vec2 p = gl_PointCoord * 2. - 1.;
  float r2 = dot(p, p) * vL * vL, tl = 0.;
  if (vL > 1.) { float al = dot(p, vD), ac = (p.x * vD.y - p.y * vD.x) * vL; tl = al > 0. ? exp(-ac * ac * 5.) * pow(1. - min(al, 1.), 1.4) * smoothstep(0., .5 / vL, al) : 0.; }
  if (r2 > 1. && tl <= .002) discard;
  r2 = min(r2, 1.);
  float core = exp(-r2 * 18.), halo = exp(-r2 * 4.) * (1. - r2);
  vec3 c = vec3(1., .58, .22) * halo * .9 + vec3(1., .8, .48) * core * 2.6 + vec3(1., .72, .4) * tl * .4 * uTail;
  if (vVoice>.5) {
    vec3 tint = vVoice<1.5 ? vec3(1.,.235,.025) : vVoice<2.5 ? vec3(.02,1.,.42) : vec3(.065,.41,1.);
    c = tint*(halo*2.3+core*1.9+tl*.78*uTail)+.54*core;
  }
  // Near the black hole: time slows and light redshifts
  c = mix(c, vec3(1., .2, .06) * (halo * .9 + core * 1.7), uRed * vR);
  gl_FragColor = vec4(c * vG, 1.);
}`;
