// Sea shaders. World units = CSS pixels; screen at z=0, sea surface at y=uYs; ✻ is the rising sun
// uSunA: sun dir in air, uSunW: refracted sun dir underwater; when uWall=1, z>0 is still indoors (in front of the unshattered screen)

export const SEA_BASE = `
uniform float uYs; uniform float uWall; uniform vec3 uSunW; uniform vec3 uSunA; uniform float uSeaT; uniform float uGlow;
uniform sampler2D uNoise; uniform sampler2D uShaft; uniform vec2 uRes; uniform mat4 uInvProj; uniform mat4 uCamMat;
uniform vec2 uLens; uniform float uStarAng; uniform float uSunK; uniform float uHaze;
uniform vec4 uBeamP; uniform vec4 uBeamD; uniform float uBeamF; uniform vec4 uDome; uniform float uWet;
const vec3 SIG = vec3(2.1, .62, .42) * 1e-3;
const vec3 SUNC = vec3(1., .8, .56);
float waveH(vec2 p){
  float t = uSeaT;
  return sin(dot(p, vec2(.0061, .0023)) + t * 1.3) * 4. + sin(dot(p, vec2(-.0037, .0071)) + t * 1.05) * 3.
    + (texture2D(uNoise, p / 900. + vec2(t * .011, t * .006)).g - .5) * 24.
    + (texture2D(uNoise, p / 300. - vec2(t * .019, -t * .015)).a - .5) * 9.
    // The lead fish pushing the surface up into a dome just before it breaks through (xz, height, radius)
    + uDome.z * exp(-dot(p - uDome.xy, p - uDome.xy) / (uDome.w * uDome.w));
}
vec3 waveN(vec2 p){
  float hx = waveH(p + vec2(5., 0.)) - waveH(p - vec2(5., 0.));
  float hz = waveH(p + vec2(0., 5.)) - waveH(p - vec2(0., 5.));
  return normalize(vec3(-hx, 10., -hz));
}
// Hard light shaft: distance of p from the axis and how far below the axis point it is (light dies away below it)
float beamIn(vec3 p){
  vec3 d = p - uBeamP.xyz; float s = dot(d, uBeamD.xyz), r = length(d - uBeamD.xyz * s);
  return (1. - smoothstep(uBeamD.w * .55, uBeamD.w * 1.6, r)) * exp(-max(-s, 0.) / uBeamF) * step(p.y, uYs) * uBeamP.w;
}
// Lit water inside the shaft along a view ray: a soft glowing core (no hard tube edge), threads of brighter light running down it
// that sway as the surface above moves, sparkling motes, bright near the top and dying away below the axis point
vec3 beamVol(vec3 ro, vec3 rd){
  vec3 L = uBeamD.xyz, w0 = ro - uBeamP.xyz;
  float b = dot(rd, L), dd = dot(rd, w0), e = dot(L, w0), den = max(1. - b * b, 1e-3);
  float t = (b * e - dd) / den, s = (e - b * dd) / den;
  if (t < 0.) return vec3(0.);
  vec3 pr = ro + rd * t, ax = pr - uBeamP.xyz - L * s;
  float dist = length(ax), R = uBeamD.w, sn = max(sqrt(den), .25), q = dist / R;
  float lat = dot(ax, normalize(cross(L, rd))) / R, T = uSeaT;
  // Threads are fine and many: a broad band or a single sine across the width shaded the shaft like a polished metal pole
  float thr = texture2D(uNoise, vec2(lat * .55 + .03 * sin(T * .7 + s * .004), s / 4200. + T * .004)).b;
  thr = .6 + .8 * smoothstep(.35, .8, thr) + .12 * sin(lat * 23. + T * 1.3 + s * .006);
  float flick = .85 + .15 * sin(T * 2.3 + lat * 2.1) * sin(T * 1.7 - s * .01);
  float sp = texture2D(uNoise, vec2(lat * .9 + .37, s / 260. + T * .02)).r;
  sp = pow(smoothstep(.72, 1., sp), 3.) * 3.5 * exp(-q * q * 1.5);
  float core = exp(-q * q * 3.2), body = exp(-q * q * 1.1), halo = exp(-q * q * .3) * .25;
  float fall = exp(-max(-s, 0.) / uBeamF) * (pr.y < uYs ? 1. : 0.) * (.55 + .45 * exp(-max(-s, 0.) / (uBeamF * .35)));
  vec3 c = vec3(1., .97, .9) * (core * .9 * thr + sp) + vec3(.62, .9, 1.) * (body * .55 * thr + halo);
  return c * flick * fall * exp(-SIG.g * t * .5) * R * 2.2 / sn * uBeamP.w * 3.4e-3;
}
vec3 rayDir(vec2 ndc){ vec4 v = uInvProj * vec4(ndc, 1., 1.); return normalize(mat3(uCamMat) * (v.xyz / v.w)); }
// Near-lens sample point: where the waterline slices the frame during the split-surface shot
vec3 lensP(vec2 ndc){ return cameraPosition + mat3(uCamMat) * vec3(ndc * uLens, -uLens.y * 1.3); }
bool above(vec3 p){ return p.y > uYs + waveH(p.xz); }
// Lens waterline tracks only slow swells (full wave spectrum would make it jitter wildly)
float lensWave(vec2 p){
  float t = uSeaT;
  return sin(dot(p, vec2(.0061, .0023)) + t * 1.3) * 3. + sin(dot(p, vec2(-.0037, .0071)) + t * 1.05) * 2.
    + (texture2D(uNoise, p / 900. + vec2(t * .011, t * .006)).g - .5) * 7.;
}
// Across-frame coordinate for the water on the lens. On a wide screen the frame is three times as wide as on a phone, so the same
// bulges and tongues packed a dozen sharp peaks into it (a sawtooth); past a phone-ish width they stretch with the frame instead
float lensX(vec2 ndc){ return ndc.x * min(uLens.x, 21.); }
// Water on the lens itself runs in bulges and tongues, so the waterline across the frame is never a ruled line
float lensDl(vec2 ndc){
  vec3 lp = lensP(ndc); float lx = lensX(ndc), t = uSeaT;
  float wob = (1. + 1.2 * uWet) * (.9 * sin(lx * .17 + t * 2.1) + .35 * sin(lx * .43 - t * 3.3 + 1.7) + .12 * sin(lx * 1.1 + t * 4.4));
  return lp.y - uYs - lensWave(lp.xz) - wob;
}
// Water body color: near-black downward, teal-blue horizontally, brighter upward with a glow toward the sun
vec3 waterCol(vec3 ro, vec3 rd){
  vec3 Ta = exp(-SIG * max(uYs - ro.y, 0.) * .8);
  float f = pow(smoothstep(-.95, 1., rd.y), 1.7), mu = max(dot(rd, uSunW), 0.);
  vec3 c = vec3(.0008, .006, .011) + vec3(.03, .2, .25) * (.12 + .88 * Ta) * f;
  c += vec3(.55, .8, .72) * Ta * (pow(mu, 3.) * .08 + pow(mu, 16.) * .3);
  return c * uGlow;
}
float spoke(vec2 d, float ang){
  vec2 dir = vec2(cos(ang), sin(ang));
  float u = dot(d, dir), v = dot(d, vec2(-dir.y, dir.x)), w = mix(.022, .15, smoothstep(.1, .8, u));
  return exp(-(v * v) / (w * w) * 1.3) * smoothstep(.04, .2, u) * (1. - smoothstep(.84, 1.02, u));
}
vec3 starAt(vec2 q){
  float r = length(q), a = atan(q.y, q.x), rot = uSeaT * .05, st = 3.14159265 / 4., k = floor((a - rot) / st + .5);
  float s = spoke(q, rot + k * st) + spoke(q, rot + (k + 1.) * st) + spoke(q, rot + (k - 1.) * st);
  vec3 orange = vec3(.69, .19, .095), hot = vec3(1., .6, .4);
  return orange * s * 1.15 + hot * s * (1. - smoothstep(0., .5, r)) * .9 + vec3(1., .94, .86) * exp(-r * r * 150.) * 2.1 + orange * exp(-r * 2.4) * .2;
}
// Sunrise sky: orange-red horizon toward the sun, dark purple opposite, grading to deep blue overhead
vec3 skyCol(vec3 d){
  float az = .5 + .5 * dot(normalize(d.xz + 1e-5), normalize(uSunA.xz));
  vec3 c = mix(mix(vec3(.08, .06, .12), vec3(.78, .3, .1), az * az), vec3(.16, .1, .17) * (.45 + .55 * az), smoothstep(-.02, .2, d.y));
  c = mix(c, vec3(.018, .03, .09), smoothstep(.12, .75, d.y));
  float mu = dot(d, uSunA);
  c += vec3(1., .42, .14) * (pow(max(mu, 0.), 7.) * .45 + pow(max(mu, 0.), 60.) * 1.1);
  if (mu > .8) {
    vec3 e1 = normalize(cross(uSunA, vec3(0., 1., 0.))), e2 = cross(e1, uSunA);
    c += starAt(vec2(dot(d, e1), dot(d, e2)) / (mu * uStarAng)) * uSunK;
  }
  return c;
}
// Surface from below: Snell's window shows refracted sky and ✻ (with chromatic fringes), total internal reflection of deep water outside
vec3 underSurf(vec3 P, vec3 rd){
  vec3 n = waveN(P.xz), N = -n;
  // Outside Snell's window the surface is a perfect mirror of the water below it. Grazing reflections see the bright,
  // light-filled water near the horizon (not the black deep), so clamp the mirrored ray's dip and add the scattered glow
  vec3 rr = reflect(rd, N);
  // (a soft clamp keeps the ripples' light-and-dark: steeper reflections still darken, just not to black)
  vec3 mirror = waterCol(P, vec3(rr.x, max(rr.y, -.55) * .7, rr.z)) * 1.5 + vec3(.012, .06, .07) * uGlow;
  vec3 tG = refract(rd, N, 1.333);
  if (dot(tG, tG) < 1e-4) return mirror;
  vec3 tR = refract(rd, N, 1.326), tB = refract(rd, N, 1.342);
  float F = .02 + .98 * pow(1. - clamp(dot(tG, n), 0., 1.), 5.);
  vec3 sky = vec3(dot(tR, tR) > 1e-4 ? skyCol(tR).r : mirror.r, skyCol(tG).g, dot(tB, tB) > 1e-4 ? skyCol(tB).b : mirror.b);
  // Sky is much brighter than water: Snell's window reads as a bright disc against dark TIR water
  return mix(sky * 6., mirror, F);
}
// Surface from above: sky reflection (sun glitter path) + refracted water color
vec3 overSurf(vec3 P, vec3 rd, float dist){
  vec3 n = waveN(P.xz);
  // Capillary ripples riding on the swell: two drifting noise layers tilt the normal, fading out before they alias
  float t = uSeaT, rk = 1. - smoothstep(600., 5000., dist);
  vec2 q = P.xz;
  vec2 r1 = vec2(texture2D(uNoise, q / 140. + vec2(t * .05, t * .03)).a, texture2D(uNoise, q / 140. + vec2(.5 - t * .04, .3 + t * .05)).g) - .5;
  vec2 r2 = vec2(texture2D(uNoise, q / 47. - vec2(t * .09, -t * .07)).g, texture2D(uNoise, q / 47. + vec2(.21 + t * .08, .66 - t * .06)).a) - .5;
  n = normalize(n + vec3(r1.x * .5 + r2.x * .35, 0., r1.y * .5 + r2.y * .35) * rk);
  n = normalize(mix(n, vec3(0., 1., 0.), smoothstep(2500., 16000., dist)));
  vec3 rr = reflect(rd, n); rr.y = abs(rr.y);
  float F = (.02 + .98 * pow(1. - clamp(-dot(rd, n), 0., 1.), 5.)) * .85;
  vec3 below = waterCol(vec3(P.x, uYs - 40., P.z), refract(rd, n, .75)) * .6;
  vec3 c = mix(below, skyCol(rr), F);
  // Sun glitter: facets that mirror the low sun flash on the path toward it
  float g = max(dot(rr, uSunA), 0.);
  c += vec3(1., .78, .52) * (pow(g, 1400.) * 14. + pow(g, 220.) * .5) * F * 4. * uSunK * (1. - smoothstep(3000., 14000., dist));
  return mix(c, skyCol(vec3(rd.x, .01, rd.z)) * .9, smoothstep(5000., 30000., dist));
}
vec3 waterView(vec3 ro, vec3 rd){
  vec3 c = waterCol(ro, rd);
  if (rd.y > .001) {
    float tS = (uYs - ro.y) / rd.y;
    vec3 T = exp(-SIG * tS);
    // Haze dims toward the surface glare, but must reach 1 at the horizon to meet the rays below without a seam
    c = underSurf(ro + rd * tS, rd) * T + c * (1. - T) * mix(1., mix(.6, .22, smoothstep(.3, .95, rd.y)), smoothstep(0., .3, rd.y));
  }
  return c;
}
vec3 airView(vec3 ro, vec3 rd){
  if (rd.y >= -.0005) return skyCol(rd);
  float tS = (ro.y - uYs) / -rd.y;
  return overSurf(ro + rd * tS, rd, tS);
}
// Caustics on objects: project along sun direction to the surface for the web pattern, fading with depth
float causticAt(vec3 p){
  float dep = max(uYs - p.y, 0.);
  vec2 q = (p.xz + uSunW.xz / uSunW.y * dep) / 340.;
  float a = texture2D(uNoise, q + vec2(uSeaT * .023, uSeaT * .011)).r;
  float b = texture2D(uNoise, q * 1.27 + vec2(.37, .71) - vec2(uSeaT * .015, -uSeaT * .021)).r;
  return min(a, b) * exp(-dep / 2600.);
}
`;
// Helpers below use gl_FragCoord and must stay fragment-only
export const SEA_COMMON = SEA_BASE + `
// Light shafts are marched at quarter res with per-pixel jitter; a 4-tap tent hides the jitter's cross-hatch when upsampling
vec3 shaftAt(){
  vec2 uv = gl_FragCoord.xy / uRes, e = 2.5 / uRes;
  return .25 * (texture2D(uShaft, uv + vec2(e.x, e.y)).rgb + texture2D(uShaft, uv + vec2(-e.x, e.y)).rgb + texture2D(uShaft, uv + vec2(e.x, -e.y)).rgb + texture2D(uShaft, uv - e).rgb);
}
// The waterline on the lens, including the water draining down it as the lens lifts out. One function for the background and for
// every object's wet/dry clip, so a fish or the foam is cut along the same line the frame shows (they used to use the undrained one)
float lensDrainDl(vec2 ndc){
  float dl = lensDl(ndc);
  // As the lens lifts out, the water drains down it unevenly: tongues of water cling and run down (dr: 0 sitting in the surface, 1 just lifted)
  float dh = cameraPosition.y - uYs, dr = smoothstep(.5, 6., dh) * (1. - smoothstep(30., 70., dh));
  if (dr > 0.) {
    // Smooth 1-D variation across the frame for the draining tongues and drips (a bilinear noise lookup here kinked the
    // waterline into a sawtooth)
    float lx = lensX(ndc);
    float n1 = .5 + .22 * sin(lx * .21 + 1.3) + .17 * sin(lx * .37 + 4.1) + .11 * sin(lx * .61 + 2.2);
    float n2 = .5 + .22 * sin(lx * .83 + .7) + .17 * sin(lx * 1.31 + 2.9) + .11 * sin(lx * 2.07 + 5.3);
    dl -= dr * (.7 + 1.3 * (.5 + .5 * sin(lx * .42 + n1 * 3.)) + .45 * sin(lx * 1.15 + n2 * 4.));
  }
  return dl;
}
bool pixAbove(){
  if (abs(cameraPosition.y - uYs) > 160.) return cameraPosition.y > uYs;
  return lensDrainDl(gl_FragCoord.xy / uRes * 2. - 1.) > 0.;
}
// Attenuate objects through water (or air) to camera by distance; clip underwater objects from the air half of the frame and vice versa
// Near the lead fish's dome the clip is loosened in the wet half, so the head breaking through still reads through the surface instead of being sliced flat.
bool seaClip(vec3 p){
  if (!(abs(p.y - uYs) < 400. || abs(cameraPosition.y - uYs) < 400.)) return false;
  float dm = step(.01, uDome.z) * exp(-dot(p.xz - uDome.xy, p.xz - uDome.xy) / (uDome.w * uDome.w));
  // In the dry half too: the slow-swell waterline the frame shows sits lower than the wave right under the fish, so the
  // clip left the leaping fish cut flat with a strip of sky between it and the water
  if (pixAbove()) return p.y < uYs + waveH(p.xz) - 60. * dm;
  return p.y > uYs + waveH(p.xz) + 70. * dm;
}
vec3 seaFog(vec3 col, vec3 p){
  vec3 ro = cameraPosition, d = p - ro;
  float L = length(d); vec3 rd = d / max(L, 1e-3);
  if (p.y > uYs + 30.) return mix(col, skyCol(rd), 1. - exp(-L / uHaze));
  float t0 = 0.;
  if (uWall > .5 && ro.z > 0.) t0 = rd.z < 0. ? min(-ro.z / rd.z, L) : L;
  vec3 T = exp(-SIG * (L - t0));
  return col * T + (waterCol(ro + rd * t0, rd) + shaftAt() * .8) * (1. - T);
}
`;

export const SEA_BG_FS = SEA_COMMON + `
uniform sampler2D uCloud; uniform float uCloudOn;
// Seabed 2900 below the surface (baked in uFloor): dunes and ripples in a clearing under the school, rock pinnacles rising out of the haze beyond it
uniform sampler2D uFloor; uniform float uFloorD;
const float YF = -2900.;
const vec2 CBX = vec2(0., -1700.);
vec2 floorTex(vec2 p){ return textureLod(uFloor, (p - CBX) / uFloorD + .5, 0.).rg; }
float floorH(vec2 p){ return uYs + YF + floorTex(p).r; }
// Heightfield march from where the ray dips below the tallest rock; fog blends the hit into the water color
vec3 seaFloor(vec3 ro, vec3 rd, vec3 c){
  // March only the stretch of ray between the seabed base and the tallest pinnacle (rays may climb slightly to reach peaks ahead)
  float top = uYs + YF + 1900., bot = uYs + YF - 260., t, tMax = 7800.;
  if (rd.y < -1e-4) t = max(0., (ro.y - top) / -rd.y);
  else if (ro.y < top) { t = 0.; if (rd.y > 1e-4) tMax = min(tMax, (top - ro.y) / rd.y); }
  else return c;
  if (t > tMax) return c;
  float hit = -1., tp = t;
  // Pinnacle flanks are steep (slope up to ~5), so step a fifth of the height gap to avoid tunnelling through them
  for (int i = 0; i < 96; i++) {
    vec3 p = ro + rd * t;
    float dh = p.y - floorH(p.xz);
    if (dh < 0.) { hit = t; break; }
    tp = t; t += max(dh * .2, 4. + t * .006);
    if (t > tMax || p.y < bot) break;
  }
  if (hit < 0.) return c;
  float a = tp, b = hit;
  for (int i = 0; i < 5; i++) { float m = .5 * (a + b); vec3 q = ro + rd * m; if (q.y < floorH(q.xz)) b = m; else a = m; }
  vec3 p = ro + rd * b;
  float e = 24., r = floorTex(p.xz).g;
  vec3 n = normalize(vec3(floorH(p.xz - vec2(e, 0.)) - floorH(p.xz + vec2(e, 0.)), 2. * e, floorH(p.xz - vec2(0., e)) - floorH(p.xz + vec2(0., e))));
  // Rock faces: craggy bump finer than the bake resolution
  vec2 g = vec2(texture2D(uNoise, p.xz / 170.).g - texture2D(uNoise, p.xz / 170. + vec2(.004, 0.)).g, texture2D(uNoise, p.xz / 170.).g - texture2D(uNoise, p.xz / 170. + vec2(0., .004)).g);
  n = normalize(n + vec3(g.x, 0., g.y) * 9. * smoothstep(.1, .5, r));
  // Sand ripples across the current, only near enough to resolve
  float rip = sin(dot(p.xz, vec2(.045, .021)) + (textureLod(uNoise, p.xz / 600., 0.).g - .5) * 9.) * (1. - r) * (1. - smoothstep(1500., 3500., b));
  n = normalize(n + vec3(.18 * rip, 0., .08 * rip));
  float dep = uYs - p.y, cau = causticAt(p) * exp(dep / 2600.) * exp(-dep / 5200.);
  vec3 sun = SUNC * exp(-SIG * dep / uSunW.y * .5) * (.25 + 3.2 * cau) * max(dot(n, uSunW), 0.);
  vec3 amb = vec3(.03, .17, .22) * exp(-SIG * dep * .3) * (.4 + .6 * n.y);
  // Sand mottled by patches of darker grit; rock is dark and reads as a silhouette through the haze
  float mot = textureLod(uNoise, p.xz / 90., 0.).a, pat = textureLod(uNoise, p.xz / 1300. + .5, 0.).g;
  vec3 alb = mix(vec3(.78, .7, .52) * (.55 + .5 * mot) * (.7 + .6 * pat), vec3(.12, .16, .16) * (.6 + .6 * mot), smoothstep(.08, .4, r));
  vec3 T = exp(-SIG * b * mix(.6, .42, smoothstep(.08, .4, r))) * (1. - smoothstep(4500., 7800., b));
  return (alb * (sun + amb) * uGlow) * T + c * (1. - T);
}
void main(){
  vec2 ndc = gl_FragCoord.xy / uRes * 2. - 1.;
  vec3 rd = rayDir(ndc), ro = cameraPosition, col;
  bool wet = true;
  if (uWall > .5 && ro.z > 0.) { vec3 o = ro + rd * (-ro.z / rd.z); col = rd.z < 0. ? seaFloor(o, rd, waterView(o, rd)) : vec3(0.); }
  else {
    vec3 lp = lensP(ndc);
    float dl = lensDrainDl(ndc);
    // Same drain amount and across-frame variation as in lensDrainDl, for the drips below
    float dh = cameraPosition.y - uYs, dr = smoothstep(.5, 6., dh) * (1. - smoothstep(30., 70., dh));
    float lx = lensX(ndc);
    float n1 = .5 + .22 * sin(lx * .21 + 1.3) + .17 * sin(lx * .37 + 4.1) + .11 * sin(lx * .61 + 2.2);
    float n2 = .5 + .22 * sin(lx * .83 + .7) + .17 * sin(lx * 1.31 + 2.9) + .11 * sin(lx * 2.07 + 5.3);
    wet = dl < 0.;
    if (wet) col = seaFloor(lp, rd, waterView(lp, rd));
    else {
      // Sky: composite half-res clouds by transmittance; skip sky/sea evaluation where clouds are opaque
      vec4 cl = vec4(0., 0., 0., 1.);
      if (uCloudOn > .5) {
        // Clouds render at half-res: 4-tap average hides dithering noise
        // Clouds use dithered half-res raymarching: 3×3 1-2-1 blur smooths out the dither stipple
        vec2 uv = gl_FragCoord.xy / uRes, e = 2. / uRes;
        cl = vec4(0.);
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++)
          cl += texture2D(uCloud, uv + vec2(float(i), float(j)) * e) * float((2 - i * i) * (2 - j * j));
        cl *= 1. / 16.;
      }
      col = cl.rgb + (cl.a > .004 ? airView(lp, rd) * cl.a : vec3(0.));
    }
    // Waterline: dark meniscus band when the lens straddles the surface
    if (abs(cameraPosition.y - uYs) < 160.) {
      // Draining: the band turns into a bright lip, and a wet sheet with drips trails just above it
      col *= 1. - .55 * (1. - .7 * dr) * exp(-dl * dl / 3.);
      // The water film catches the sun: a bright lip along the top of the meniscus, a paler one under it, and a warm glare
      // over the dry part just above, strongest toward the sun, so breaking through gets brighter instead of darker
      // (uWet: the moments the lens goes through, 9.86–10.06 and 10.48–10.7)
      float film = 1. - smoothstep(12., 70., abs(cameraPosition.y - uYs)), sa = pow(max(dot(rd, uSunA), 0.), 3.);
      vec3 wl = vec3(1., .8, .58) * uGlow * uSunK;
      col += film * (wl * ((.2 + .35 * uWet) * exp(-(dl - 1.1) * (dl - 1.1) / .14) + uWet * (.22 + .45 * sa) * exp(-max(dl, 0.) / 7.) * step(0., dl))
        + vec3(.75, .95, 1.) * uGlow * (.1 + .2 * uWet) * exp(-(dl + 1.1) * (dl + 1.1) / .25));
      if (dr > 0. && dl > 0.) {
        // Short drips only: long ones smeared the sea behind into vertical stripes
        float len = 1.5 + 4.5 * smoothstep(.45, .85, n1) + 2. * n2, drip = exp(-dl / len) * smoothstep(.35, .65, n2 + .25 * n1);
        float sheet = exp(-dl / 2.2);
        vec3 warm = vec3(1., .78, .55) * uGlow * uSunK;
        col = mix(col, col * vec3(.82, .92, .96) + warm * .04, dr * max(sheet, .3 * drip));
        col += warm * dr * (.35 * exp(-dl * dl / 1.2) + .06 * drip);
      }
    }
  }
  if (wet) { col += shaftAt(); if (uBeamP.w > 0.) col += beamVol(cameraPosition, rd); }
  gl_FragColor = vec4(col, 1.);
}`;

// Low-res pass: march view rays to accumulate lit water (light shafts) shaped by blurred caustics
export const SHAFT_FS = SEA_COMMON + `
uniform vec2 uSRes;
void main(){
  vec2 ndc = gl_FragCoord.xy / uSRes * 2. - 1.;
  vec3 rd = rayDir(ndc), ro = cameraPosition;
  float t0 = 0.;
  if (uWall > .5 && ro.z > 0.) { if (rd.z >= 0.) { gl_FragColor = vec4(0.); return; } t0 = -ro.z / rd.z; }
  // Lens just above the surface while the waterline drains off it: keep lighting the water below as if from the surface
  if (ro.y > uYs + 45.) { gl_FragColor = vec4(0.); return; }
  ro.y = min(ro.y, uYs - .5);
  float t1 = t0 + 2600.;
  vec3 p0 = ro + rd * t0;
  if (rd.y > .001) t1 = min(t1, t0 + (uYs - p0.y) / rd.y);
  float dt = (t1 - t0) / 22., j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec2 sl = uSunW.xz / uSunW.y, drift = vec2(uSeaT * .006, uSeaT * .004);
  vec3 acc = vec3(0.);
  for (int i = 0; i < 22; i++) {
    float t = (float(i) + j) * dt;
    vec3 p = p0 + rd * t;
    float dep = max(uYs - p.y, 0.);
    float m = smoothstep(.28, .86, textureLod(uNoise, (p.xz + sl * dep) / 1400. + drift, 1.).b);
    acc += m * m * exp(-SIG * (dep / uSunW.y + t));
  }
  float mu = dot(rd, uSunW), ph = min(.75 / pow(1.25 - mu, 1.5), 2.);
  gl_FragColor = vec4(acc * dt * ph * SUNC * uGlow * 1.1e-3, 1.);
}`;

export const FULL_VS = 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }';

// Bubbles (rising and wobbling underwater) and droplets (falling under gravity in air); driven by simT so bullet time slows them too
export const BUBBLE_VS = `
attribute vec4 aA; attribute vec4 aB; attribute vec4 aC;
uniform float uSimT; uniform float uPx; uniform float uMaxPt; uniform float uYs;
varying float vA; varying float vK; varying vec3 vF;
void main(){
  float age = uSimT - aA.w;
  vA = 0.; vK = aC.z; vF = vec3(0.);
  if (age < 0. || age > aC.x) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  float k = aC.w, f = (1. - exp(-k * age)) / k, sz = aB.w;
  vec3 p = aA.xyz + aB.xyz * f;
  if (aC.z < .5) {
    p.y += (24. + sz * 7.) * max(age - .25 * (1. - exp(-4. * age)), 0.);
    p.x += sin(age * (5. + aC.y * 4.) + aC.y * 30.) * sz * .35;
    p.z += cos(age * (4. + aC.y * 3.) + aC.y * 17.) * sz * .3;
  } else p.y -= 700. * age * age;
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(sz * uPx / max(-mv.z, 20.), uMaxPt);
  vA = clamp(age / .05, 0., 1.) * (1. - smoothstep(aC.x * .7, aC.x, age)) * exp(-length(p - cameraPosition) * .0006);
  if (aC.z > .5 && p.y < uYs) vA = 0.;
  // Bigger bubbles are squashed and wobble as they rise (a big one is a flattened, trembling lens, not a perfect ball); each catches
  // the light at its own spot. x: flattening, y: tilt, z: highlight offset seed
  if (aC.z < .5) {
    float big = smoothstep(8., 20., sz);
    vF = vec3(big * (.13 + .07 * sin(age * (11. + aC.y * 6.) + aC.y * 40.)), big * .16 * sin(age * (5. + aC.y * 3.) + aC.y * 11.), aC.y);
  }
}`;
export const BUBBLE_FS = `
varying float vA; varying float vK; varying vec3 vF;
void main(){
  vec2 q = gl_PointCoord * 2. - 1.;
  if (vK < .5) {
    float c = cos(vF.y), s = sin(vF.y);
    q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    q.y *= 1. + vF.x * (q.y > 0. ? 2.4 : .9); q.x *= 1. - vF.x * .2;
  }
  float r = length(q);
  if (r > 1.) discard;
  // Droplets: bright backlit specks against the sunrise
  if (vK > .5) { gl_FragColor = vec4(vec3(1., .74, .5) * (exp(-r * r * 5.) * 1.6 + exp(-r * r * 40.) * 2.) * vA, 1.); return; }
  // Underwater bubbles act like tiny lenses: bright silver TIR rim, clear interior, top specular highlight, focused caustic spot at bottom
  vec2 h = q - vec2(-.3 + .2 * fract(vF.z * 7.3) - .1, -.42 + .14 * fract(vF.z * 3.7) - .07), b = q - vec2(.1, .5);
  float edge = 1. - smoothstep(.9, 1., r), rim = pow(r, 3.2) * edge, hl = exp(-dot(h, h) * 40.), lo = exp(-dot(b, b) * 10.) * smoothstep(.9, .5, r);
  gl_FragColor = vec4((vec3(.7, .9, 1.) * (rim * 1.05 + .02 * edge) + vec3(1.) * hl * 1.1 + vec3(.55, .9, 1.) * lo * .22) * vA, 1.);
}`;

// Marine snow: wrapped inside a 2400-unit box ahead of the camera so it never runs out
export const SNOW_VS = SEA_BASE + `
attribute vec4 aRnd;
uniform vec3 uCen; uniform float uPx;
varying float vA; varying float vSpark; varying float vBlur;
void main(){
  vec3 p = position + vec3(sin(uSeaT * (.13 + aRnd.x * .2) + aRnd.y * 6.28) * 22., cos(uSeaT * (.1 + aRnd.y * .15) + aRnd.x * 6.28) * 18. - uSeaT * (6. + aRnd.z * 9.), 0.);
  vec3 w = mod(p - uCen + 1200., 2400.) - 1200.;
  p = uCen + w;
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float d = -mv.z, e = max(abs(w.x), max(abs(w.y), abs(w.z)));
  // Depth of field focused on the school (~950 ahead): motes off the focal plane spread into faint discs, energy kept constant
  float sz = (1. + aRnd.z * 2.4) * uPx / max(d, 30.), coc = 7. * uPx * abs(1. / max(d, 30.) - 1. / 950.);
  gl_PointSize = clamp(max(sz, coc), 1., 45. * uPx / 1000.);
  vBlur = smoothstep(2., 10., coc - sz);
  vA = (1. - smoothstep(1000., 1200., e)) * exp(-d * .0007) * (uWall > .5 && p.z > 0. ? 0. : 1.) * (p.y > uYs ? 0. : 1.) * (cameraPosition.y > uYs + 10. ? 0. : 1.) * smoothstep(70., 240., d)
    * min(1., sz * sz / (gl_PointSize * gl_PointSize) * 2.5 + .015);
  vSpark = causticAt(p) * (.5 + .5 * sin(uSeaT * (2. + aRnd.w * 4.) + aRnd.x * 40.));
}`;
export const SNOW_FS = `
uniform float uGlow;
varying float vA; varying float vSpark; varying float vBlur;
void main(){
  float d = length(gl_PointCoord - .5);
  // In focus: soft dot. Out of focus: flat bokeh disc with a slightly brighter rim
  float a = mix(smoothstep(.5, .12, d), (smoothstep(.5, .46, d) * (.75 + .5 * smoothstep(.3, .46, d))), vBlur) * vA;
  gl_FragColor = vec4((vec3(.16, .36, .4) * .5 + vec3(1., .92, .75) * vSpark * 2.2) * a * uGlow, 1.);
}`;

// Breach foam: a ring spreading on the surface where each fish left the water. Point sprites squashed by the view's
// elevation so they lie flat; only drawn on the above-water part of the frame
export const FOAM_VS = SEA_BASE + `
attribute vec4 aF;
uniform float uSimT; uniform float uPx;
varying float vAge; varying float vEl; varying float vRnd;
void main(){
  float age = uSimT - aF.z;
  vAge = age; vRnd = fract(aF.x * .0137 + aF.y * .0291);
  // A ring is fully faded by 1.6 s (life below): drop it from then on rather than draw a hundred invisible quads
  if (age < 0. || age > 1.6 || uGlow * uSunK < 1e-4) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  vec3 p = vec3(aF.x, uYs + 1.5, aF.y);
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float R = aF.w * (1.1 + 3.2 * pow(age, .6));
  gl_PointSize = min(2. * R * uPx / max(-mv.z, 20.), 400.);
  vEl = max(abs(normalize(cameraPosition - p).y), .03);
}`;
export const FOAM_FS = SEA_COMMON + `
varying float vAge; varying float vEl; varying float vRnd;
void main(){
  // Cheap ellipse test first; the waterline test (pixAbove) only for pixels that could show
  vec2 q = gl_PointCoord * 2. - 1.;
  q.y /= vEl;
  float r = length(q);
  if (r > 1.) discard;
  if (!pixAbove()) discard;
  float a = atan(q.y, q.x), life = 1. - smoothstep(.3, 1.6, vAge);
  // Broken white-water ring (lumpy along its length) plus the churned patch in the middle that fades first
  float lump = .55 + .45 * sin(a * 7. + vRnd * 40.) * sin(a * 3. - vRnd * 17.);
  float ring = exp(-pow((r - .78) / .12, 2.)) * lump, core = exp(-r * r * 5.) * exp(-vAge * 3.);
  // The whole school breaches in one column, so a hundred rings pile up on one spot: each stays very faint
  gl_FragColor = vec4(vec3(1., .82, .66) * (ring * .03 + core * .05) * life * uGlow * uSunK, 1.);
}`;
