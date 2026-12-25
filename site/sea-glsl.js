// Sea shaders. World units = CSS pixels; screen at z=0, sea surface at y=uYs; the flock forms around the rising sun
// uSunA: sun dir in air, uSunW: refracted sun dir underwater; when uWall=1, z>0 is still indoors (in front of the unshattered screen)

export const LENS = `
uniform float uLensAge;
uniform vec4 uWake;
// Near-lens sample point: where the waterline slices the frame during the split-surface shot
vec3 lensP(vec2 ndc){ return uCamMat[3].xyz + mat3(uCamMat) * vec3(ndc * uLens, -uLens.y * 1.3); }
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
  float wake=0.;
  if (uWake.w>.001) {
    float dx=(ndc.x-uWake.x)*uLens.x;
    // Brief draw-down at contact, two unequal lips, and the trough
    // collapsing after the tail has slipped free.
    float age=uWake.y;
    dx-=1.35*age;
    float dist=abs(dx)-max(0.,age)*(7.9+.94*sign(dx));
    float tear=cos(4.7*dx+9.*age)+.46*sin(8.3*dx-17.*age);
    float grip=smoothstep(-.073,.063,age)*(1.-smoothstep(.126,.37,age));
    float dip=1.-smoothstep(-.06,.05,age)+.84*smoothstep(.12,.23,age);
    wake=uWake.w*(exp(-.39*dx*dx)*(grip*(1.42+.35*tear)-.88*dip)+
      (.44+.10*tear)*exp(-.22*dist*dist)*cos(1.35*dist)*smoothstep(-.064,.12,age)*exp(-max(age,0.)*1.6));   // two low rolls running apart, not two teeth
  }
  float wob = wake + (.51 + .52 * uWet) * (.9 * sin(lx * .17 + t * 2.1) + .35 * sin(lx * .43 - t * 3.3 + 1.7) + .12 * sin(lx * 1.1 + t * 4.4));
  // The meniscus and the spray keep moving while the wings hang. The
  // first pulse travels outwards from the fish, leaving short ripples.
  if (abs(lp.y-uYs)<22.) {
    float age = uLensAge;
    float dx = lx+mix(2.1,1.15,smoothstep(14.,21.,uLens.x));
    // The camera crosses a short swell obliquely before the next leap.
    // Its steep face climbs the dome; the trough reveals distant water.
    float passage = smoothstep(1.19,1.37,age)*(1.-smoothstep(1.44,1.538,age));
    float crest = (age-1.359)*24.+lx*.056;
    float rise = exp(-crest*crest*1.12);
    wob += passage*(7.6*rise-3.2+.65*rise*sin(lx*.74+age*44.));
    float radius = sqrt(dx*dx+.68);
    // Water follows the rising flank, then collapses into the ripple.
    float capillary = smoothstep(-.085,-.012,age)*(1.-smoothstep(.012,.095,age));
    float grip = exp(-dx*dx/2.4)*capillary;
    wob += grip*(2.05+.38*sin(5.*lx+33.*age));
    float front = radius-45.*age;
    float wake = smoothstep(-.04,.06,age)*exp(-.009*front*front);
    // On an upright phone the frame is a hand's breadth across: the same ripples stood up in it as a row of teeth. There they lie longer and lower
    float tall_ = 1.-smoothstep(.8,1.3,uLens.x/uLens.y), lie = 1.-.48*tall_;
    float cap = sin(1.28*lx*lie-17.*age+.63*sin(.51*lx+4.9*age));
    float fold = sin(.57*lx*lie+11.7*age+(.75-.45*tall_)*cap);
    float wind = texture2D(uNoise,vec2(lx*.032-age*.114,age*.23)).a-.5;
    wob += (.36*fold+.15*cap+.064*sin(3.8*lx+21.*age+fold)*lie)*(1.-.25*tall_)+wind*.61;
    wob += wake*(1.21*cos(.57*front*lie+.41*fold)+.37*sin(1.4*front)*(1.-.7*tall_))*(1.-.35*tall_);
    wob += .52*sin(lx*.23-8.7*age+.35*fold);
    wob += .08*(texture2D(uNoise,vec2(lx*.19-age*.27,age*.29)).g-.5);
  }
  // The dome housing admits more of the sky as it lifts.
  float air = smoothstep(-.065,.064,uLensAge)*(1.-smoothstep(.39,.67,uLensAge));
  return lp.y-uYs-lensWave(lp.xz)-wob+air*mix(1.1,3.25,smoothstep(16.,37.,uLens.x));
}
// The waterline on the lens, including the water draining down it as the lens lifts out. One function for the background and for
// every object's wet/dry clip, so a fish or the foam is cut along the same line the frame shows (they used to use the undrained one)
float lensDrainDl(vec2 ndc){
  float dl = lensDl(ndc);
  // As the lens lifts out, the water drains down it unevenly: tongues of water cling and run down (dr: 0 sitting in the surface, 1 just lifted)
  float dh = uCamMat[3].xyz.y - uYs, dr = smoothstep(.5, 6., dh) * (1. - smoothstep(30., 70., dh));
  if (dr > 0.) {
    // Smooth 1-D variation across the frame for the draining tongues and drips (a bilinear noise lookup here kinked the
    // waterline into a sawtooth)
    float lx = lensX(ndc);
    float n1 = .5 + .22 * sin(lx * .21 + 1.3) + .17 * sin(lx * .37 + 4.1) + .11 * sin(lx * .61 + 2.2);
    float n2 = .5 + .22 * sin(lx * .83 + .7) + .17 * sin(lx * 1.31 + 2.9) + .11 * sin(lx * 2.07 + 5.3);
    float tall_ = 1. - smoothstep(.8, 1.3, uLens.x / uLens.y);
    dl -= dr * (.7 + mix(1.3, 1.05, tall_) * (.5 + .5 * sin(lx * mix(.42, .27, tall_) + n1 * mix(3., 1.4, tall_))) + mix(.45, .16, tall_) * sin(lx * mix(1.15, .7, tall_) + n2 * mix(4., 2., tall_)));
  }
  return dl;
}
`;

export const SEA_BASE = `
uniform float uPass; uniform vec2 uStrike; uniform vec3 uPilot;
uniform float uYs; uniform float uWall; uniform vec3 uSunW; uniform vec3 uSunA; uniform float uSeaT; uniform float uGlow;
uniform sampler2D uNoise; uniform sampler2D uShaft; uniform vec2 uRes; uniform mat4 uInvProj; uniform mat4 uCamMat;
uniform vec2 uLens; uniform float uSunK; uniform float uHaze;
uniform sampler2D uShade;
uniform vec3 uBreak;
uniform vec4 uTap;     // a knock on the glass, where it lands on the water: xz, seconds since, how far off
uniform vec4 uTouch;   // the hand of fish on the surface: where (xz), seconds since, strength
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
  float shadow = texture2D(uShade, vec2(.508+.25*lat,.504-s/1600.)).r;
  float swell = texture2D(uNoise,vec2(lat*.13-T*.053,s*.00064+T*.071)).g-.5;
  // A patch of moving surface casts a fan, with shorter caustic
  // streaks crossing its axis at slightly different inclinations.
  float spread = clamp(1.-s*.00067,.6,1.6);
  float ray = lat*spread+.88*swell+.21*sin(s*.004+1.3*T);
  float broken = texture2D(uNoise,vec2(.23*lat-s*.00021+T*.05,s*.0015)).a;
  float caustic = texture2D(uNoise,vec2(ray*.33+T*.035,s/1540.+T*.035)).b;
  float cloud = texture2D(uNoise,vec2(.092*lat+.016*T,s*.00084-.022*T)).g;
  float thr = (.44+.67*smoothstep(.17,.85,caustic))*(.62+.89*broken)
    *(.17+1.35*smoothstep(.24,.79,cloud));
  float flick = (.89+1.21*swell)*(1.-smoothstep(.02,.53,shadow)*.74);
  q = abs(ray)*.66;
  float sp = texture2D(uNoise, vec2(lat * .9 + .37, s / 260. + T * .02)).r;
  sp = pow(smoothstep(.72, 1., sp), 3.) * 3.5 * exp(-q * q * 1.5);
  float core = exp(-q * q * 2.45), body = exp(-q * q * .75), halo = exp(-q * q * .3) * .25;
  float fall = exp(-max(-s, 0.) / uBeamF) * (pr.y < uYs ? 1. : 0.) * (.55 + .45 * exp(-max(-s, 0.) / (uBeamF * .35)));
  vec3 c = vec3(.74, .96, 1.) * (core * .52 * thr + sp) + vec3(.62, .9, 1.) * (body * .71 * thr + halo);
  c *= mix(vec3(.39,.77,.94),vec3(.93,1.,1.),smoothstep(-220.,460.,s));
  return c * flick * fall * exp(-SIG.g * t * .5) * R * 1.75 / sn * uBeamP.w * 3.4e-3;
}
// Night water between the last screen going out and the first daylight: every movement wakes the plankton, and the fish are drawn by the light they stir up.
// A double knock keeps running outward through the school, and everything it passes flares
float nightAt(float t){ return smoothstep(10.2,12.,t)*(1.-smoothstep(15.2,17.6,t)); }
float knockAt(vec3 p){
  float s = uPass-10.9-length(p.xy-cameraPosition.xy)*.00115-length(p.z-cameraPosition.z)*.00035, a = mod(s,1.7), c = mod(s-.27,1.7);
  return step(0.,s)*(exp(-a*7.)*smoothstep(0.,.03,a)+.8*exp(-c*7.)*smoothstep(0.,.03,c));
}
vec3 rayDir(vec2 ndc){ vec4 v = uInvProj * vec4(ndc, 1., 1.); return normalize(mat3(uCamMat) * (v.xyz / v.w)); }
bool above(vec3 p){ return p.y > uYs + waveH(p.xz); }
${LENS}
// They surface at sunrise, and the water knows before they do: from the time the school closes up, the side the sun is on turns
// from teal to gold and everything away from it falls back into deep indigo. 0 in the deep, 1 just under the surface
// First light: the night's sparks die down and the sun gets a foothold. Beams stand up out of the murk, and the water away from them goes deep
float dawn(){ return smoothstep(15.0,17.2,uPass)*(1.-smoothstep(21.,25.5,uPass)); }
float gild(){ return smoothstep(12.6,23.5,uPass)*(1.-.8*smoothstep(31.4,33.2,uPass))*(1.-smoothstep(37.,39.,uPass)); }
// Water body color: near-black downward, teal-blue horizontally, brighter upward with a glow toward the sun
vec3 waterCol(vec3 ro, vec3 rd){
  vec3 Ta = exp(-SIG * max(uYs - ro.y, 0.) * .8);
  float f = pow(smoothstep(-.95, 1., rd.y), 1.7), mu = max(dot(rd, uSunW), 0.);
  vec3 c = vec3(.0007, .005, .012) + vec3(.025, .143, .23) * (.12 + .88 * Ta) * f;
  c *= 1. - .62 * nightAt(uPass);
  float g = gild(), wide = pow(mu, 3.), tight = pow(mu, 16.);
  if (g > 0.) {
    float side = .5 + .5 * dot(rd.xz, normalize(uSunW.xz));
    c *= mix(vec3(1.), mix(vec3(.18, .20, .40), vec3(.58, .44, .64), side * side), g);
  }
  // Half in, half out: below the frame's waterline it goes down into dark blue instead of staying one flat teal
  c *= mix(vec3(1.), mix(vec3(.20, .30, .50), vec3(.92, .90, .95), smoothstep(-.72, .10, rd.y)), smoothstep(31.4, 33.4, uPass));
  // Next to that burning sky the water has to be a colour of its own: turquoise under the line, falling to ink
  float half_ = smoothstep(31.4, 33.4, uPass) * (1. - smoothstep(43.8, 45., uPass));
  c += mix(vec3(.55, .8, .72) * Ta, vec3(.42, .50, .56) * Ta.ggg, g) * wide * mix(.08, .10, g)
    + mix(vec3(.55, .8, .72) * Ta, vec3(1.7, .96, .30) * Ta.ggg, g) * (tight * mix(.3, .11, g) + g * (1.1 * pow(mu, 60.) + 2.6 * pow(mu, 500.)));
  if (half_ > 0.) { float l = dot(c, vec3(.3, .5, .2)), dn = smoothstep(.05, -.62, rd.y); c = mix(c, max(vec3(0.), mix(vec3(l), c, 1.55)) * mix(vec3(.72, 1.10, 1.06), vec3(.30, .78, 1.30), dn), half_); }
  return c * uGlow;
}
// The solar disc has finite angular size. Wisps carry the light across it.
vec3 sunDisc(vec3 d) {
  float a = length(cross(d,uSunA));
  float core = 1. - smoothstep(.009, .012, a);
  return vec3(1.,.86,.61) * (core*9. + .96*exp(-a*62.) + .29*exp(-a*15.));
}
// 朝霞不出门: a red sky means weather. From the first birds on, the gold goes over to rose and crimson and the blue behind it to violet, until the storm is there
vec3 redden(vec3 c, float mu){
  float k = smoothstep(38.5, 49.5, uPass) * (1. - smoothstep(58.6, 60.2, uPass)); if (k <= 0.) return c;
  float l = dot(c, vec3(.35, .5, .15)), warm = clamp((c.r - c.b) / (c.r + .02), 0., 1.);
  vec3 red = mix(l * vec3(.80, .66, 1.42), vec3(c.r * 1.12, c.g * .60 + c.r * .02, c.b * .72 + c.r * .115), smoothstep(.05, .62, warm));
  return mix(c, red, k * (1. - .75 * pow(max(mu, 0.), 24.)));
}
// Sunrise sky: orange-red horizon toward the sun, dark purple opposite, grading to deep blue overhead
vec3 skyScatter(vec3 d){
  float az = .5 + .5 * dot(normalize(d.xz + 1e-5), normalize(uSunA.xz));
  vec3 c = mix(mix(vec3(.08, .06, .12), vec3(.72, .38, .184), az * az), vec3(.080, .118, .180) * (.45 + .55 * az), smoothstep(-.02, .2, d.y));
  // Higher up the air is thinner: once they are over the clouds the top of the sky goes to deep blue
  float high = smoothstep(2600., 5200., cameraPosition.y - uYs);
  c *= 1. - .30 * high * smoothstep(.02, .30, d.y) * (1. - az * az);
  c = mix(c, mix(vec3(.026, .066, .125), vec3(.010, .034, .098), high), smoothstep(.12, mix(.75, .52, high), d.y));
  float mu = dot(d, uSunA);
  c += vec3(1., .42, .14) * (pow(max(mu, 0.), 7.) * .32 + pow(max(mu, 0.), 60.) * .75);
  float skyH = max(d.y, .025);
  vec2 st = d.xz / (skyH + .19) * vec2(.083,.49);
  float mist = texture2D(uNoise, st).b*.65 + texture2D(uNoise,st*2.7).g*.35;
  c *= mix(1., .74+.36*mist, smoothstep(0.,.09,d.y));
  return redden(c, mu);
}
// High cloud: a broken sheet of it, in rows running towards the sun, with the sun low down under it. Baked by go/behind-notes/render/glow.c, light and all: by bearing
// from the sun and height above the horizon, with more room for what is low. Red: sunlight on it, green: light of sky and sea, blue: how much it hides
uniform sampler2D uGlowT;
vec3 highCloud(vec3 d, vec3 sky){
  if (d.y < .012) return sky;
  vec2 az = normalize(uSunA.xz), rt = vec2(-az.y, az.x);
  // It drifts as a flat sheet: slide it overhead, then see where that lies in the sky
  vec2 p = vec2(dot(d.xz, rt), dot(d.xz, az)) / d.y + vec2(.05, .075) * (uSeaT - 44.) * .16;
  float el = atan(1., length(p)), be = atan(p.x, p.y) / 2.0944, back = 1. - smoothstep(1.32, 1.48, abs(be));
  if (abs(be) > 1.) be = sign(be) * (2. - abs(be));
  vec3 T = texture2D(uGlowT, vec2(be * .5 + .5, pow(min(el / 1.4835, 1.), .8))).rgb; T.rg *= T.rg;
  float mu = max(dot(d, uSunA), 0.), near = pow(mu, 5.), far = .5 + .5 * dot(normalize(d.xz + 1e-5), az), k = back * (1. - .6 * smoothstep(.6, .95, d.y));
  vec3 fire = mix(vec3(.42, .165, .15), vec3(1.50, .68, .22), near) * (.35 + .65 * far), shade = mix(vec3(.058, .058, .104), vec3(.26, .12, .11), near);
  return mix(sky, sky * (1. - T.b) + redden(fire * T.r * 1.5 + shade * T.g, mu), k);
}
// Only unobstructed rays see the solar disc. Air between a bird and
// the camera scatters skylight, but cannot project the sun onto its wing.
// Out on top of the storm there is no weather left overhead: the fan of cloud that burned over the sea is below now, a clean sky goes from the ember
// at the rim through rose to deep blue, a few stars are out already, and a thin new moon hangs over the sun, where the flock will go next
float skyStars(vec3 d){
  vec3 q = d * 46., f = fract(q) - .5; vec3 id = floor(q); float h = fract(sin(dot(id, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  if (h < .80) return 0.;
  vec3 o = (vec3(fract(h * 91.7), fract(h * 317.3), fract(h * 733.1)) - .5) * .6; float l = length(f - o);
  return exp(-l * l * 520.) * (.25 + 3. * pow(fract(h * 57.3), 5.)) * (.8 + .2 * sin(uSeaT * (2. + 5. * fract(h * 19.))+ h * 60.));
}
float skyTop(){ return smoothstep(58.6, 60.2, uPass); }
vec3 clearSky(vec3 d, vec3 c){
  float top = skyTop(); if (top <= 0.) return c;
  float mu = max(dot(d, uSunA), 0.), e = max(d.y, 0.), side = 1. - pow(mu, 3.);
  vec3 g = mix(vec3(1.06, .47, .17), vec3(.60, .25, .24), smoothstep(.0, .15, e));
  g = mix(g, vec3(.115, .125, .33), smoothstep(.09, .31, e)); g = mix(g, vec3(.010, .040, .205), smoothstep(.24, .66, e));
  g *= mix(1., .62, side); g += vec3(1.1, .50, .17) * pow(mu, 9.) * .42;
  return mix(c, g, top * .97);
}
vec3 skyCol(vec3 d){
  float top = skyTop();
  vec3 c = skyScatter(d);
  if (top < 1.) c = mix(highCloud(d, c), c, top);
  if (top > 0.) {
    c = clearSky(d, c);
    float e = max(d.y, 0.);
    float dark = smoothstep(.24, .62, e) * top;
    if (dark > 0.) c += vec3(.85, .9, 1.) * skyStars(d) * dark * smoothstep(61., 66., uPass);
    // The moon: lit from the sun's side, the rest of it faint with the light of the Earth
    vec3 r = normalize(cross(uSunA, vec3(0., 1., 0.))), u = cross(r, uSunA), m = normalize(uSunA + r * .145 + u * .30);
    vec2 k = vec2(dot(d - m, r), dot(d - m, u)) / .021; float l = length(k);
    if (l < 1.6 && dot(d, m) > 0.) {
      vec2 s = normalize(vec2(-.145, -.30)); float z = sqrt(max(1. - l * l, 0.)), lit = dot(vec3(k, z), normalize(vec3(s, -.62)));
      c += (vec3(1.7, 1.5, 1.25) * smoothstep(-.02, .22, lit) + vec3(.020, .024, .036)) * smoothstep(1.03, .97, l) * top;
    }
  }
  return c+(dot(d,uSunA)>.8 ? sunDisc(d)*uSunK : vec3(0.));
}
// Resolve the short wind ripples close to the lens. Out in the distance
// their unresolved slopes broaden the edge of Snell's window instead.
void windLayer(vec2 q, float size, float rms, vec2 flow, inout vec2 m, inout vec2 v);
// Rings on the water from a knock: three crests running out, as wide as the place is far. Tilts the slope m; returns how much ring there is here
float tapRing(vec2 q, inout vec2 m){
  if (uTap.z <= 0.) return 0.;
  float s = clamp(uTap.w / 700., .25, 4.), a = uTap.z; vec2 d = q - uTap.xy; float l = length(d), x = (l - 330. * s * a) / ((46. + 46. * a) * s);
  if (x > 3. || x < -5.) return 0.;
  float env = exp(-x * x * (x > 0. ? 2.2 : .16)) * smoothstep(0., .06, a) * exp(-a * 1.15), r = env * cos(x * 3.4);
  m += d / max(l, 1.) * r * .42; return max(r, 0.);
}
vec3 underSurf(vec3 P, vec3 rd, float dist){
  vec2 q = P.xz;
  float nearK = 1.-smoothstep(250.,2400.,dist);
  // The same wind waves the camera sees from above, from their other side
  vec2 m = vec2(0.), v = vec2(0.);
  windLayer(q, 520., .075, vec2(-4., 21.), m, v); vec2 mid_ = m;
  windLayer(q, 96., .085, vec2(2., 11.), m, v); vec2 small_ = m - mid_;
  if (dist < 420.) windLayer(q, 21., .05 * (1. - smoothstep(60., 420., dist)), vec2(-1., 5.), m, v);
  float ring = 0.;
  if (uTouch.w > 0.) {
    // Pressed from below: rings run out from the palm and swing the light about
    vec2 d = P.xz - uTouch.xy; float l = length(d), R = 620. * uTouch.z, x = (l - R) / (120. + 90. * uTouch.z), env = exp(-x * x * (x > 0. ? 5. : .55)) * uTouch.w * smoothstep(0., .12, uTouch.z) * exp(-uTouch.z * .75);
    ring = env * cos(x * 4.2); m += d / max(l, 1.) * ring * .34; ring = max(ring, 0.);
  }
  ring += tapRing(q, m);
  vec2 ripple = m * 2.2, cap = m;
  vec2 swell = vec2(0.), vs_ = vec2(0.); windLayer(q, 2300., .115, vec2(9., 46.), swell, vs_); windLayer(q * vec2(1., .55), 1100., .085, vec2(-14., 30.), swell, vs_);
  // From further off the small ones run together and only soften the edge of the window; the swells give it its ragged outline
  float farK = smoothstep(350., 1700., dist); vec3 glints = vec3(0.);
  vec3 n = waveN(q), nm = n;
  n.xz -= m - (small_ * .72 + mid_ * .35) * farK + swell * .9 * farK; v += vec2(.0011) * farK;
  n = normalize(n);
  // Outside Snell's window the surface is a perfect mirror of the water below it. Grazing reflections see the bright,
  // light-filled water near the horizon (not the black deep), so clamp the mirrored ray's dip and add the scattered glow
  // The mirror is of a big soft room, so it is the long swells that draw in it: broad bands of light and dark sliding by. The small ripples only fray their
  // edges (at full strength, all of one size, they made the whole ceiling look like embossed leather)
  nm.xz -= swell + mid_ * .55 + small_ * .20 + (m - mid_ - small_);
  // From deep down the water between has scattered the small ones away: only the long slow swells are left, soft (they made the ceiling look like crumpled leather all the way round)
  float deep_ = smoothstep(150., 620., dist); nm.xz = mix(nm.xz, -(swell * 1.9 + mid_ * .10), .94 * deep_); nm = normalize(nm);
  vec3 rr = reflect(rd, nm);
  // (a soft clamp keeps the ripples' light-and-dark: steeper reflections still darken, just not to black)
  vec3 mirror = waterCol(P, vec3(rr.x, max(rr.y, -.55) * .7, rr.z)) * 1.5 + vec3(.012, .06, .07)* uGlow * (1. - .8 * gild());
  // Average a small spread of slopes around the critical angle. Preserve
  // a continuous reflected image even when no ray can reach the sky.
  float ci = dot(rd,n), eta = 1.333;
  float width = mix(.105,.062,nearK)+.031*abs(ripple.x)+.5*sqrt(v.x+v.y);
  float openSky = smoothstep(.661-width,.661+width,ci);
  { float foil = smoothstep(.10, .34, dot(swell * (1. + .5 * deep_) + mid_ * .5 * (1. - .85 * deep_), normalize(rd.xz + 1e-5))) ; mirror *= .74 + .85 * foil * foil; }
  mirror += vec3(.13, .34, .37) * ring * 2.;
  // The sun comes through it in pieces: every wave that leans the right way holds one for a moment, thick near the middle, single sparks far out
  { vec2 all_ = swell * .8 + mid_ * 1.1 + small_ * 1.5; float hit = max(dot(normalize(rd + vec3(all_.x, 0., all_.y) * 1.25), uSunW), 0.), near_ = max(dot(rd, uSunW), 0.);
    vec3 gold = mix(vec3(.80, 1., .92), vec3(2.6, 1.75, .85), gild()) * uGlow * uSunK; glints = gold * (pow(hit, 700.) * 9. + pow(hit, 90.) * .9 * smoothstep(.4, .95, near_) + pow(near_, 260.) * 5.); }
  if (openSky <= 0.) return mirror + glints * .35;
  float ct = sqrt(max(.012,1.-eta*eta*(1.-ci*ci)));
  vec3 skyRay = normalize(eta*(rd-ci*n)+ct*n);
  vec2 f = (vec2(eta*ci,ci)-vec2(ct,eta*ct))/(vec2(eta*ci,ci)+vec2(ct,eta*ct));
  float trans = openSky*(1.-.5*dot(f,f));
  return glints * trans + mix(mirror, (skyScatter(skyRay)+(dot(skyRay,uSunA)>.8 ? sunDisc(skyRay)*uSunK : vec3(0.)))*(4.7+.55*cap.x), trans);
}
// Wind waves (sea-wind.js): three sizes of the baked spectrum, each laid down twice, drifting apart, so crests form and dissolve.
// m gathers the slope this pixel can resolve, v the spread of the slopes it cannot
uniform sampler2D uWind;
void windLayer(vec2 q, float size, float rms, vec2 flow, inout vec2 m, inout vec2 v){
  mat2 R = mat2(.9553,.2955,-.2955,.9553);
  vec4 a = texture2D(uWind, (q + flow * uSeaT) / size), b = texture2D(uWind, (R * q + flow.yx * vec2(.8,-1.) * uSeaT) / (size * 1.31) + .37);
  vec2 sa = (a.rg * 2. - 1.) * 3.4, sb = (b.rg * 2. - 1.) * 3.4;
  m += rms * .7071 * (sa + sb * R);
  v += rms * rms * .5 * max(vec2(0.), (a.ba + b.ba) * 11.56 - sa * sa - sb * sb);
}
vec3 overSurf(vec3 P, vec3 rd, float dist){
  float t = uSeaT; vec2 q = P.xz, wind = normalize(vec2(uSunA.x + .22 * uSunA.z, uSunA.z - .22 * uSunA.x));
  vec2 side = vec2(wind.y, -wind.x), w = vec2(dot(q, side), dot(q, wind)), m = vec2(0.), v = vec2(.00035);
  float edge = 1. - smoothstep(3., 68., abs(cameraPosition.y - uYs));
  // From a lens almost in the water everything is stretched flat along the view: calm the big waves, bring up the small
  windLayer(w, 2650., .062, vec2(3., 34.), m, v);
  windLayer(w, 520., .088 * (1. - .25 * edge), vec2(-4., 21.), m, v);
  if (dist < 6000.) windLayer(w, 96., .080, vec2(2., 11.), m, v); else v += .0064;
  float close = 1. - smoothstep(60., 420., dist);
  if (close > 0.) windLayer(w, 21., .055 * close, vec2(-1., 5.), m, v);
  vec2 big = vec2(cos(dot(q, vec2(.0061, .0023)) + t * 1.3) * vec2(.0244, .0092) + cos(dot(q, vec2(-.0037, .0071)) + t * 1.05) * vec2(-.0111, .0213));
  vec2 r1 = m * 3.2, r2 = vec2(m.y - m.x, m.x) * 3.2;   // the torn foam below follows the same waves
  m = side * m.x + wind * m.y + big;
  if (uDome.z > .001 || edge > 0.) { vec3 near = waveN(q); m = mix(m, -near.xz / near.y + m * .6, max(edge * (1. - smoothstep(200., 1500., dist)) * .8, min(1., uDome.z * .1) * exp(-length(q - uDome.xy) / (uDome.w * 2. + 1.)))); }
  if (uDome.z > .001) {
    // Short, expanding capillary waves around the breach.
    vec2 d = q - uDome.xy; float r = length(d);
    m -= d / max(1., r) * exp(-abs(r - uDome.w) * .041) * sin((r - uDome.w) * .45) * .23;
  }
  // Ripple fronts travel outwards after the school clears the surface.
  // The broken reflection follows the disturbed patch in world space.
  float age = uBreak.z, churn = 0.;
  if (age > 0. && age < 1.9) {
    vec2 off = q - uBreak.xy;
    float distW = length(off), reach = distW - 260. * age + 76. * r1.y;
    churn = smoothstep(0., .22, age) * (1. - smoothstep(.49, 1.9, age)) * (1. - smoothstep(108., 325., abs(reach)));
    float crest = sin(reach * .121 + r1.x * 5.) + .52 * sin(reach * .28 + 4. * r2.x);
    m -= (.2 * crest * off / max(1., distW) + .5 * r2) * churn;
  }
  float tapped = tapRing(q, m);
  // Seen at a grazing angle, the slopes that face away are hidden behind the ones that face us
  vec2 look = normalize(rd.xz + 1e-6);
  float sig = sqrt(dot(v, vec2(.5))), down = max(-rd.y, .002);
  m -= look * (sig * sig / (down + sig) * 1.1);
  float seen = dot(m, look); m += look * (max(0., seen - down * .92) * -1.);
  vec3 n = normalize(vec3(-m.x, 1., -m.y));
  float nv = max(dot(n, -rd), .015);
  float F = (.02 + .98 * pow(1. - nv, 5. * exp(-2.69 * sig)) / (1. + 22.7 * pow(sig, 1.5))) * .92;
  // The sky it mirrors, averaged over the spread of slopes: up and down the view, where it matters
  vec3 sky = vec3(0.);
  for (int i = 0; i < 3; i++) {
    vec2 k = m - look * sig * 1.25 * float(i - 1); vec3 rr = reflect(rd, normalize(vec3(-k.x, 1., -k.y))); rr.y = abs(rr.y) + .004;
    rr = normalize(rr); sky += (i == 1 ? highCloud(rr, skyScatter(rr)) : skyScatter(rr)) * (i == 1 ? .44 : .28);
  }
  vec3 below = waterCol(vec3(P.x, uYs - 40., P.z), refract(rd, n, .75)) * .6;
  // Low sun through the backs of the waves: a little sea green where a crest stands up towards us
  float lift = smoothstep(.02, .30, -dot(m, look)) * pow(max(dot(rd, uSunA), 0.), 4.);
  below += vec3(.016, .060, .052) * lift * uSunK;
  // Under an evening sky the sea keeps its own blue: the troughs show it, and away from the sun the faces mirror the violet overhead, not the rose
  float away = 1. - pow(max(dot(normalize(rd.xz), normalize(uSunA.xz)), 0.), 6.);
  below += vec3(.005, .027, .062) * uGlow; sky *= mix(vec3(1.), vec3(.74, .88, 1.16), .35 + .65 * away);
  vec3 c = mix(below, sky, F);
  // The sun itself: how many of the slopes in this pixel are tilted just right to throw it at us
  vec3 h = normalize(uSunA - rd); vec2 need = -h.xz / h.y - m, spread = side * side * v.x + wind * wind * v.y + .0016;
  float glint = exp(-.5 * (need.x * need.x / spread.x + need.y * need.y / spread.y)) / (6.2832 * sqrt(spread.x * spread.y));
  float gf = .02 + .98 * pow(1. - max(dot(h, -rd), 0.), 5.);
  c += vec3(1., .70, .42) * min(glint * gf * .105 / (pow(h.y, 4.) * max(nv, .06)), 9.) * uSunK;
  c += vec3(1., .74, .48) * tapped * tapped * .30 * uSunK;
  float froth = churn * smoothstep(.05, .51, r1.x + .84 * r2.y + .08) * (1. - smoothstep(1.16, 1.34, age));   // settled by the time the lens runs over it
  c = mix(c, vec3(.81, .64, .48) * (.73 + 1.4 * abs(r2.x)), froth * .87);
  // The far sea lifts into the same sky radiance on both sides of the geometric horizon.
  float haze = 1. - exp(-dist * .000088);
  return mix(c, skyCol(normalize(vec3(rd.x, 0., rd.z))), max(haze, 1. - smoothstep(.0003, .005, -rd.y)));
}
vec3 waterView(vec3 ro, vec3 rd){
  vec3 c = waterCol(ro, rd);
  if (rd.y > .001) {
    // A wet housing sees waves a few units away even as its centre crosses
    // the mean surface. Keep grazing rays from collapsing into one flat texel.
    float h = max(0.,uYs-ro.y);
    float tS = sqrt(h*h+196.) / rd.y;
    vec3 T = exp(-SIG * tS);
    float grazing = smoothstep(.001,.107,rd.y);
    vec3 surf = underSurf(ro + rd*tS,rd,tS);
    c = mix(c, surf*T + c*(1.-T)*mix(1.,.29,smoothstep(.06,.82,rd.y)), grazing);
  }
  return c;
}
vec3 airView(vec3 rd){
  if (rd.y >= -.0005) return skyCol(rd);
  // A ray just above a wet lens still sees distant wave facets. Intersect
  // from the housing rather than a point on the curved meniscus itself.
  float height = max(0.,cameraPosition.y-uYs);
  float tS = sqrt(81.+height*height) / -rd.y;
  return overSurf(cameraPosition + rd * tS, rd, tS);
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
  // The jitter repeats evenly over any 3 x 3 of its own pixels, so that is the patch to average
  vec2 uv = gl_FragCoord.xy / uRes, e = 1. / vec2(textureSize(uShaft, 0)); vec3 c = vec3(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture2D(uShaft, uv + vec2(float(i), float(j)) * e).rgb;
  return c / 9.;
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
float abyss(){ return 1.-.39*smoothstep(8.3,14.3,uPass)-.61*smoothstep(15.,26.5,uPass); }
vec3 deepLight(vec3 ro,vec3 rd){
  float t=uPass-.39;
  vec3 base=vec3(.00027,.0017,.0042)*(.72+.58*rd.y);
  vec3 v=ro-vec3(uStrike,0.);
  float reach=dot(v,rd);
  float side=sqrt(max(0.,dot(v,v)-reach*reach));
  float glow=smoothstep(.0,.24,t)*exp(-max(0.,t-1.05)*1.47);
  vec3 path=ro+rd*(850.+t*200.);
  vec2 uv=path.xy+.41*path.z;
  vec2 drift=texture2D(uNoise,uv/1600.).ga;
  float density=texture2D(uNoise,uv/720.+drift*.29).g;
  float arrival=t-side*.00097-.19*drift.y;
  float scattered=glow*smoothstep(-.06,.29,arrival)*(.19+.94*density*density);
  float after=exp(-abs(arrival-.34)*4.)*smoothstep(.04,.24,t);
  return base+vec3(.003,.34,.61)*scattered+vec3(.003,.32,.47)*after*drift.x;
}
vec3 seaFog(vec3 col, vec3 p){
  vec3 ro = cameraPosition, d = p - ro;
  float L = length(d); vec3 rd = d / max(L, 1e-3);
  // Use the same moving boundary as the clip. A fixed altitude in this
  // test draws a blue stripe across the entire flock above a receding wave.
  if (p.y > uYs + 85. || (p.y > uYs - 85. && pixAbove()))
    return mix(col, skyScatter(rd), 1. - exp(-L / uHaze));
  float t0 = 0.;
  if (uWall > .5 && ro.z > 0.) t0 = rd.z < 0. ? min(-ro.z / rd.z, L) : L;
  // Direct light and backscatter do not share the same attenuation curve.
  float path = L - t0;
  vec3 T = exp(-SIG * path * 1.45);
  vec3 veil = 1. - exp(-vec3(.00135,.00084,.00072) * path);
  vec3 beam_ = shaftAt(), haze = waterCol(ro + rd * t0, rd) + beam_ * .8;
  haze = mix(haze, min(haze, vec3(.30, .25, .27)), gild());   // the burst itself is behind them: they stay cut out against it
  if(uPass<26.5) haze=mix(haze,deepLight(ro,rd),abyss());
  if (uPass < 3.4) haze *= 1.-.72*smoothstep(.36,.62,uPass)*(1.-smoothstep(3.4,5.0,uPass));   // clear water while the glass flies: haze painted every pane one flat teal
  { float nt = nightAt(uPass); haze = mix(haze, haze * vec3(.16, .26, .50) + vec3(.0, .003, .012), nt * .86); }
  { float dw = dawn(); if (dw > 0.) { float m = smoothstep(.05, .96, dot(rd, uSunW)); vec3 b = beam_; haze = haze * mix(vec3(1.), mix(vec3(.20, .29, .46), vec3(.92), m), dw) + b * smoothstep(.02, .17, b.g) * .6 * dw; } }
  col = col*T+haze*veil;
  if (abs(ro.y-uYs)<65.) {
    // The grazing path through the underside of a crest veils the school
    // before it passes behind the moving lip. The close fish stays clear.
    float dl = lensDrainDl(gl_FragCoord.xy/uRes*2.-1.);
    float lip = smoothstep(-.86,-.06,dl)*smoothstep(421.,821.,L);
    col = mix(col,haze,.89*lip);
  }
  return col;
}
`;

export const SEA_BG_FS = SEA_COMMON + `
uniform sampler2D uCloud; uniform float uCloudOn, uCloudT;
// Seabed 2900 below the surface (baked in uFloor): dunes and ripples in a clearing under the school, rock pinnacles rising out of the haze beyond it
uniform sampler2D uFloor; uniform float uFloorD;
const float YF = -2900.;
const vec2 CBX = vec2(0., -1700.);
vec2 floorTex(vec2 p, bool cut){
  vec4 terrain = textureLod(uFloor, (p - CBX) / uFloorD + .5, 0.);
  return cut ? terrain.ba : terrain.rg;
}
float floorH(vec2 p, bool cut){ return uYs + YF + floorTex(p,cut).r; }
// Heightfield march from where the ray dips below the tallest rock; fog blends the hit into the water color
vec3 floorLayer(vec3 ro, vec3 rd, vec3 c, bool cut){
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
    float dh = p.y - floorH(p.xz,cut);
    if (dh < 0.) { hit = t; break; }
    tp = t; t += max(dh * .2, 4. + t * .006);
    if (t > tMax || p.y < bot) break;
  }
  if (hit < 0.) return c;
  float a = tp, b = hit;
  for (int i = 0; i < 5; i++) { float m = .5 * (a + b); vec3 q = ro + rd * m; if (q.y < floorH(q.xz,cut)) b = m; else a = m; }
  vec3 p = ro + rd * b;
  float e = 24., r = floorTex(p.xz,cut).g;
  vec3 n = normalize(vec3(floorH(p.xz - vec2(e, 0.),cut) - floorH(p.xz + vec2(e, 0.),cut), 2. * e, floorH(p.xz - vec2(0., e),cut) - floorH(p.xz + vec2(0., e),cut)));
  // Rock faces: craggy bump finer than the bake resolution
  vec2 g = vec2(texture2D(uNoise, p.xz / 170.).g - texture2D(uNoise, p.xz / 170. + vec2(.004, 0.)).g, texture2D(uNoise, p.xz / 170.).g - texture2D(uNoise, p.xz / 170. + vec2(0., .004)).g);
  n = normalize(n + vec3(g.x, 0., g.y) * 9. * smoothstep(.1, .5, r));
  // Sand ripples across the current, only near enough to resolve
  float rip = sin(dot(p.xz, vec2(.045, .021)) + (textureLod(uNoise, p.xz / 600., 0.).g - .5) * 9.) * (1. - r) * (1. - smoothstep(1500., 3500., b));
  n = normalize(n + vec3(.18 * rip, 0., .08 * rip));
  float dep = uYs-p.y;
  // Surface currents focus sunlight in isolated pools. Oblique and
  // distant rays lose the fine caustic pattern first.
  vec2 patchUV = (p.xz + uSunW.xz*dep/uSunW.y)/2350.;
  vec2 current = texture2D(uNoise,patchUV+uSeaT*.008).ga;
  float pool = smoothstep(.32,.74,.68*current.x+.32*current.y);
  float resolve = (1.-smoothstep(830.,2260.,b))*smoothstep(.06,.55,-rd.y);
  float cau = causticAt(p+vec3(current.x,0.,current.y)*158.)*exp(dep/5200.);
  cau = pool*mix(.064,cau,resolve);
  vec3 sun = SUNC * exp(-SIG * dep / uSunW.y * .5) * (.17 + .14*pool + 2.6*cau) * max(dot(n, uSunW), 0.);
  vec3 amb = vec3(.03, .17, .22) * exp(-SIG * dep * .3) * (.4 + .6 * n.y);
  // Sand mottled by patches of darker grit; rock is dark and reads as a silhouette through the haze
  float mot = textureLod(uNoise, p.xz / 90., 0.).a, pat = textureLod(uNoise, p.xz / 1300. + .5, 0.).g;
  vec3 alb = mix(vec3(.78, .7, .52) * (.55 + .5 * mot) * (.46 + .91 * pat), vec3(.12, .16, .16) * (.6 + .6 * mot), smoothstep(.08, .4, r));
  if (cut) {
    vec2 slope = vec2(p.z+.54*p.x,p.y-.21*p.z);
    vec2 folds = texture2D(uNoise,slope/311.).ga;
    vec2 grain = texture2D(uNoise,slope/74.+folds*.27).ga;
    float bed = texture2D(uNoise,slope*vec2(.004,.009)+grain*.15+folds*.26).a;
    float cracks = smoothstep(.27,.62,bed)*(.56+grain.x+.91*grain.y);
    alb *= mix(vec3(1.),vec3(.31+cracks)*mix(vec3(.94,.98,1.),vec3(1.47,1.15,.87),folds.x),r);
    amb *= 1.+r*(1.21*folds.y-.38);
  }
  vec3 T = exp(-SIG * b * mix(.6, .42, smoothstep(.08, .4, r))) * (1. - smoothstep(4500., 7800., b));
  return (alb * (sun + amb) * uGlow) * T + c * (1. - T);
}
vec3 seaFloor(vec3 ro, vec3 rd, vec3 c){
  // Keep the rock stationary, revealing the cut through the haze.
  float gorge=smoothstep(11.8,14.3,uPass)*(1.-smoothstep(27.,31.6,uPass));
  vec3 floorCol=floorLayer(ro,rd,c,gorge>0.);
  if (gorge>0. && gorge<1.) return mix(floorLayer(ro,rd,c,false),floorCol,gorge);
  return floorCol;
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
    if (wet) {
      col = seaFloor(lp, rd, waterView(lp, rd));
      // Half in, half out: the first arm's length of water has the sky in it. It glows green-gold under the waterline, most towards the sun, and lets go downwards
      float half_ = (1. - smoothstep(30., 70., abs(cameraPosition.y - uYs))) * smoothstep(31.4, 33.4, uPass);
      if (half_ > 0.) { float toSun = pow(max(dot(normalize(vec3(rd.x, 0., rd.z)), normalize(vec3(uSunA.x, 0., uSunA.z))), 0.), 5.); col += half_ * uGlow * (vec3(.05, .24, .22) * exp(dl * .16) * (.35 + .65 * toSun) + vec3(.55, .42, .16) * exp(dl * .42) * toSun * .55); }
    }
    else {
      // Sky: composite half-res clouds by transmittance; skip sky/sea evaluation where clouds are opaque
      vec4 cl = vec4(0., 0., 0., 1.);
      if (uCloudOn > .5) {
        // Clouds render at half-res: 4-tap average hides dithering noise
        // Clouds use dithered half-res raymarching: 3×3 1-2-1 blur smooths out the dither stipple
        vec2 uv = gl_FragCoord.xy / uRes, e = mix(2.,.84,uCloudT) / uRes;
        cl = vec4(0.);
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++)
          cl += texture2D(uCloud, uv + vec2(float(i), float(j)) * e) * float((2 - i * i) * (2 - j * j));
        cl *= 1. / 16.;
      }
      col = cl.rgb + (cl.a > .004 ? airView(rd) * cl.a : vec3(0.));
    }
    // Waterline: dark meniscus band when the lens straddles the surface
    if (abs(cameraPosition.y - uYs) < 160.) {
      // Only patches aligned with the sun catch the rim of the meniscus.
      float flash = pow(max(dot(rd,uSunA),0.), 55.);
      if (abs(dl)<3.) {
        vec2 film = texture2D(uNoise,vec2(lx*.057-uLensAge*.28,dl*.063+uLensAge*.24)).ag;
        float bend = dl+.29*(film.x-.5);
        float catchLight = smoothstep(.51,.78,film.x*.7+film.y*.3);
        float rim = exp(-bend*bend/.019);
        float caustic = exp(-abs(bend+.38+.52*film.y)*4.1);
        col *= 1.-(.19+.36*film.y)*rim;
        col += vec3(1.,.78,.51)*uGlow*uSunK*(.14+flash)*
          (1.4*rim*catchLight+.36*caustic*smoothstep(.24,.77,film.y));
      }
      if (dr > 0. && dl > 0.) {
        // Short drips only: long ones smeared the sea behind into vertical stripes
        float len = .42 + .91 * smoothstep(.45, .85, n1) + .68 * n2, drip = exp(-dl / (len * .62));
        // (thin uneven runs, a finger's width at most: smooth waves across the frame drew them as wide pale columns)
        { float s1 = texture2D(uNoise, vec2(lx * .083, .37 + dl * .012)).g, s2 = texture2D(uNoise, vec2(lx * .29 + .4, .71 + dl * .03)).a; drip *= smoothstep(.52, .80, s1 * .6 + s2 * .4); }
        float sheet = exp(-dl / .94);
        vec3 warm = vec3(1., .78, .55) * uGlow * uSunK;
        col = mix(col, col * vec3(.82, .92, .96) + warm * .04, dr * max(sheet, .3 * drip));
        col += warm * dr * (.04 * exp(-dl * dl / .4) + .06 * drip);
      }
    }
  }
  vec3 beams = wet ? shaftAt() : vec3(0.);
  { float h_ = smoothstep(31.4, 33.4, uPass) * (1. - smoothstep(43.8, 45., uPass)); beams *= mix(vec3(1.), vec3(.42, 1.02, .98), h_); }
  if (wet) {
    col += beams;
    if (uBeamP.w > 0.) col += beamVol(cameraPosition, rd);
    float opening=smoothstep(13.,18.,uPass)*(1.-smoothstep(24.,30.,uPass));
    float windowLight=pow(max(0.,dot(rd,normalize(vec3(-.12,1.,-.32)))),9.);
    col+=mix(vec3(.036,.26,.35),vec3(.02,.13,.25),gild())*opening*windowLight;
  }
  if(wet && uPass<26.5) {
    float opens=smoothstep(5.85,7.67,uPass)*(1.-smoothstep(8.49,11.,uPass));
    vec3 deep=deepLight(ro,rd)+col*(vec3(.023,.047,.084)+opens*vec3(.09,.24,.34));
    col=mix(col,deep,abyss());
  }
  if (wet) { float nt = nightAt(uPass); col = mix(col, col * vec3(.16, .26, .50) + vec3(.0, .003, .012), nt * .86); }
  if (wet) { float dw = dawn(); if (dw > 0.) { float m = smoothstep(.05, .96, dot(rd, uSunW)); vec3 b = beams; col = col * mix(vec3(1.), mix(vec3(.18, .27, .44), vec3(1.05), m), dw) + (b * smoothstep(.02, .17, b.g) * 1.8 + vec3(.74, .43, .15) * (.20 * pow(max(dot(rd, uSunW), 0.), 34.) + .85 * pow(max(dot(rd, uSunW), 0.), 420.)) * (.35 + 1.3 * smoothstep(.02, .22, b.g))) * dw; } }
  // The moment the screen gives way there is a light behind it. It stands where the finger struck: a white core, rays through the
  // broken water, and dark towards the corners, so every flying piece has something to catch
  if (wet && uPass > .36 && uPass < 5.) {
    // It does not go out the moment you are through: it draws in and cools as you sink away from it, until the three lamps take over
    float far_ = smoothstep(1.6,4.8,uPass), k = smoothstep(.36,.62,uPass)*mix(1.,.62,smoothstep(1.5,2.9,uPass))*(1.-smoothstep(2.9,4.9,uPass));
    vec3 v = ro-vec3(uStrike,-420.); float along = -dot(v,rd); vec3 off = v+rd*max(along,0.);
    float side = length(off), core = exp(-side*mix(.0030,.0052,far_)); vec3 lx = uCamMat[0].xyz, ly = uCamMat[1].xyz; vec2 pl = vec2(dot(off,lx),dot(off,ly));
    // The beams go through moving water: they sway, break up on their way out and are only guessed at close to the light (ruled straight from one point they looked like a drawn star)
    float pr_ = length(pl); vec2 murk = texture2D(uNoise,pl/1500.+vec2(.013,-.017)*uSeaT).ga-.5, silt = texture2D(uNoise,pl/520.-normalize(pl+.01)*uSeaT*.05).rb;
    float an = atan(pl.y,pl.x)+murk.x*.34*smoothstep(40.,1100.,pr_), wide_ = texture2D(uNoise,vec2(cos(an),sin(an))*.17+uSeaT*.012).g, ray = wide_*.62+texture2D(uNoise,vec2(cos(an),sin(an))*.42-uSeaT*.02+murk*.02).r*.38;
    ray = 1.5*smoothstep(.36,.68,ray)*(.42+.95*smoothstep(.25,.75,silt.x*.6+silt.y*.4+murk.y*.3)); ray = mix(.55,ray,smoothstep(10.,210.,pr_));
    col *= mix(vec3(1.),mix(vec3(.30,.62,1.25),vec3(.75,1.,1.1),core),k);   // away from it the water keeps only its blue
    col = col*mix(1.,.10+1.05*core+.40*ray*exp(-side*.0016),min(1.,k*(1.35-.25*far_))) + k*(mix(vec3(.004,.16,.62),vec3(.08,.56,.74),smoothstep(.15,.75,core))*pow(core,2.2)*(.35+.95*ray) + mix(vec3(.62,.95,1.),vec3(.20,.55,.80),far_)*pow(core,9.)*1.5);
  }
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
  float h = max(0.,uYs-p0.y);
  float depth = sqrt(h*h+196.);
  if (rd.y > .001)
    t1 = mix(t1,min(t1,t0+depth/rd.y),smoothstep(.001,.107,rd.y));
  float dt = (t1 - t0) / 22., j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec2 sl = uSunW.xz / uSunW.y, drift = vec2(uSeaT * .006, uSeaT * .004);
  float split = smoothstep(32.4, 33.6, uPass);
  vec3 acc = vec3(0.);
  for (int i = 0; i < 22; i++) {
    float t = (float(i) + j) * dt;
    vec3 p = p0 + rd * t;
    float dep = max(uYs - p.y, 0.);
    vec2 entry = p.xz+sl*dep;
    vec4 chop = textureLod(uNoise,entry/2250.-drift,1.);
    entry += (chop.ga-.5)*(62.+.052*dep);
    vec4 swell = textureLod(uNoise,entry/1400.+drift,1.);
    vec4 fine = textureLod(uNoise,entry/510.-drift,1.);
    float m = smoothstep(.28,.86,swell.b);
    // Uneven patches of wind break up the beams. The narrowest filaments
    // lose contrast first as the sunlight travels through the water.
    float lace = (fine.r-.15)*exp(-dep*.0013);
    float light = mix(.16,(.22+.78*m)*(.42+.56*fine.g+.63*lace)*m,
      .28+.57*smoothstep(.25,.76,chop.r));
    light = mix(light, light*light*2.1, max(max(gild(), split), dawn())) * (1. - split * (1. - exp(-dep*.0021)));
    acc += light*(.53+.94*swell.g)*exp(-SIG*(dep/uSunW.y+t));
  }
  float mu = dot(rd, uSunW), ph = min(.75 / pow(1.25 - mu, 1.5), 2.);
  gl_FragColor = vec4(acc * dt * ph * mix(SUNC, vec3(1.9, 1.02, .62), gild()) * uGlow * .78e-3 * (1. + 1.3 * gild()), 1.);
}`;

export const FULL_VS = 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }';

// Bubbles (rising and wobbling underwater) and droplets (falling under gravity in air); driven by simT so bullet time slows them too
export const BUBBLE_VS = `
attribute vec4 aA; attribute vec4 aB; attribute vec4 aC;
uniform float uSprayLead, uElapsed;
uniform float uSimT; uniform float uPx; uniform float uMaxPt; uniform float uYs;
varying float vA; varying float vK; varying vec3 vF; varying vec2 vPulse; varying float vDiameter;
void main(){
  float age = aC.z>2.5?uElapsed-aA.w:uSimT - aA.w + (aC.z>1.5 ? uSprayLead : 0.);
  vA = 0.; vK = aC.z>3.5 ? 0. : aC.z; vF = vec3(0.); vPulse = vec2(0.);
  if (age < 0. || age > aC.x) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  float k = aC.w, f = (1. - exp(-k * age)) / k, sz = aB.w;
  vec3 p = aA.xyz + aB.xyz * f;
  if (vK < .5) {
    p.y += (24. + sz * 7.) * max(age - .25 * (1. - exp(-4. * age)), 0.);
    p.x += sin(age * (5. + aC.y * 4.) + aC.y * 30.) * sz * .35;
    p.z += cos(age * (4. + aC.y * 3.) + aC.y * 17.) * sz * .3;
  } else {
    p.y -= 700. * age * age;
    vF = vec3(aC.y,clamp(abs(aB.y*exp(-k*age)-1400.*age)/800.,0.,1.),age);
  }
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(sz * uPx / max(-mv.z, 20.), uMaxPt);
  vA = clamp(age / .05, 0., 1.) * (1. - smoothstep(aC.x * .7, aC.x, age)) * exp(-length(p - cameraPosition) * .0006);
  if (vK > .5 && p.y < uYs) vA = 0.;
  if (aC.z>3.5) vA*=1.-smoothstep(uYs-24.,uYs-8.,p.y);
  // A physically large bubble rises as a rocking cap. Resolve some of
  // that motion on small bubbles swept right up against the housing too.
  if (vK < .5) {
    float big = max(smoothstep(2.,13.,sz),.72*smoothstep(.008,.056,gl_PointSize/uPx));
    float phase = age*(11.+aC.y*6.)+aC.y*40.;
    vPulse = big*vec2(sin(phase),cos(phase*.63+8.*aC.y));
    vF = vec3(big*(.075+.37*aC.y)+.1*vPulse.x,.52*vPulse.y,aC.y);
    gl_PointSize *= 1.+.12*big;
  }
  vDiameter = gl_PointSize;
}`;
export const BUBBLE_FS = `
varying float vA; varying float vK; varying vec3 vF; varying vec2 vPulse; varying float vDiameter;
void main(){
  vec2 q = gl_PointCoord * 2. - 1.;
  if (vK < .5) {
    float c = cos(vF.y), s = sin(vF.y);
    q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    // The underside dimples as the shoulders roll in opposite phases.
    q.x *= 1.+.14*vF.x;
    q.y *= 1.+vF.x*(.96+.37*smoothstep(-.34,.47,q.y));
    q.y += vF.x*(.18-.39*q.x*q.x)+.085*vPulse.x*cos(q.x*4.4+vPulse.y);
    q.x += .11*vPulse.y*(q.y*q.y-.36)+.044*vPulse.x*q.y;
  }
  float r = length(q);
  if (r > 1.) discard;
  // RGB carries the cap reflection. Alpha carries the direction and
  // magnitude of refraction through the curved water-air interface.
  if (vK>.5) {
    q.x += q.y*.34*(vF.x-.52); q.x *= 1.+1.6*vF.y;
    if (dot(q,q)>1.) discard;
    float glint = exp(-dot(q-vec2(.2,.4),q-vec2(.2,.4))*18.);
    if (vK>2.5) {
      // Skylight reflected off the lower edge of a droplet.
      float sun = exp(-dot(q-vec2(.08,.41),q-vec2(.08,.41))*8.);
      gl_FragColor=vec4(vec3(1.,.74,.41)*vA*(.14+vF.x)*(.18+sun*2.32+glint*.66),1.);
      return;
    }
    gl_FragColor = vec4(vec3(1.,.81,.64)*(.12*exp(-dot(q,q)*4.)+.8*glint+.14*exp(-abs(dot(q,q)-.66)*6.))*vA*(.15+vF.x),1.);
    return;
  }
  float size = .5*vDiameter;
  float lens = smoothstep(2.,12.,size);
  vec2 sun = normalize(vec2((vF.z-.5)*1.06+.51*vPulse.y,-1.));
  float orient = dot(q,sun);
  float along = dot(q,vec2(-sun.y,sun.x));
  float edge = 1.-smoothstep(.87,1.,r);
  // The overhead window forms one arc across the cap. Its inverted
  // image is compressed along the underside as the cap tips.
  float lean = .78*(vF.z-.5)+.29*vPulse.x;
  float strip = r-.76-.084*vPulse.x-.074*along*vPulse.y;
  float glint = exp(-strip*strip*128.)*smoothstep(.31,.81,orient);
  float window = along-lean;
  float foot = along+.72*lean+.21*vPulse.y;
  float ridge = r-.84+.064*foot*foot-.045*vPulse.y;
  float skirt = exp(-ridge*ridge*108.-foot*foot*(3.+4.*vF.z))*smoothstep(.16,.78,-orient);
  float polarity=smoothstep(.16,.78,vF.z+.29*vPulse.x);
  float shine = (.035+.64*exp(-window*window*(6.+15.*polarity)))*glint*(.28+.85*polarity)
    + (.055+.42*(1.-polarity))*skirt + .012*smoothstep(.49,.96,r);
  float angle = floor(atan(q.y,q.x+.000001)*10.18592+32.5);
  float amount = lens*vA*min(1.,.049*size)*smoothstep(.0,.66,r)*edge;
  float code = amount<.024 ? 1. : (mod(angle,64.)+64.*floor(1.+13.*amount))/1024.;
  gl_FragColor = vec4(vA*vec3(.68,.9,1.)*shine*edge,code);
}`;

// Marine snow: wrapped inside a 2400-unit box ahead of the camera so it never runs out
export const SNOW_VS = SEA_BASE + `
attribute vec4 aRnd;
uniform vec3 uCen; uniform float uPx;
varying float vA; varying float vSpark; varying float vBlur; varying vec2 vTum;
void main(){
  vTum = vec2(aRnd.w * 6.283 + uSeaT * (.25 + .5 * aRnd.x) * (aRnd.y < .5 ? -1. : 1.), aRnd.z * 17.);
  vec3 p = position + vec3(sin(uSeaT * (.13 + aRnd.x * .2) + aRnd.y * 6.28) * 22., cos(uSeaT * (.1 + aRnd.y * .15) + aRnd.x * 6.28) * 18. - uSeaT * (6. + aRnd.z * 9.), 0.);
  vec3 w = mod(p - uCen + 1200., 2400.) - 1200.;
  p = uCen + w;
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float d = -mv.z, e = max(abs(w.x), max(abs(w.y), abs(w.z)));
  // Depth of field focused on the school (~950 ahead): motes off the focal plane spread into faint discs, energy kept constant
  float sz = (1. + aRnd.z * 2.4) * uPx / max(d, 30.), coc = 7. * uPx * abs(1. / max(d, 30.) - 1. / 950.);
  gl_PointSize = clamp(max(sz, coc), 1., 45. * uPx / 1000.);
  vBlur = max(smoothstep(2., 10., coc - sz), smoothstep(3., 7., gl_PointSize));   // whatever the reason it is big, a big one is fluff
  vA = (1. - smoothstep(1000., 1200., e)) * exp(-d * .0007) * (uWall > .5 && p.z > 0. ? 0. : 1.) * (p.y > uYs ? 0. : 1.) * (cameraPosition.y > uYs + 10. ? 0. : 1.) * smoothstep(70., 240., d)
    * min(1., sz * sz / (gl_PointSize * gl_PointSize) * 2.5 + .015) * mix(1., .28, smoothstep(3., 7., sz));
  // A particle below the surface cannot float in front of an airborne wing.
  if (abs(cameraPosition.y-uYs)<160. && gl_Position.w>0.)
    vA *= 1.-smoothstep(-1.,0.,lensDrainDl(gl_Position.xy/gl_Position.w));
  vSpark = causticAt(p) * (.5 + .5 * sin(uSeaT * (2. + aRnd.w * 4.) + aRnd.x * 40.));
}`;
export const SNOW_FS = `
uniform float uGlow;
varying float vA; varying float vSpark; varying float vBlur; varying vec2 vTum;
void main(){
  vec2 q = gl_PointCoord - .5; float d = length(q);
  // In focus: soft dot. Close to the lens it is what it really is, a loose tumbling fluff of crumbs: a few soft lumps strung together, never a disc
  float c = cos(vTum.x), s = sin(vTum.x), h = vTum.y; q = mat2(c, s, -s, c) * q;
  vec2 a1 = vec2(cos(h * 3.1), sin(h * 3.1)) * .17, a2 = vec2(cos(h * 5.7 + 2.), sin(h * 5.7 + 2.)) * .22, a3 = vec2(cos(h * 9.3 + 4.), sin(h * 9.3 + 4.)) * .13;
  float fluff = exp(-dot(q - a1, q - a1) * 58.) + .75 * exp(-dot(q - a2, q - a2) * 92.) + .85 * exp(-dot(q - a3, q - a3) * 74.) + .5 * exp(-dot(q + a1 * .7, q + a1 * .7) * 130.);
  float a = mix(smoothstep(.5, .12, d), 1.25 * fluff * smoothstep(.5, .30, d), vBlur) * vA;
  gl_FragColor = vec4((vec3(.16, .36, .4) * .5 + vec3(1., .92, .75) * min(vSpark * 2.2, mix(3., .55, vBlur))) * a * uGlow, 1.);
}`;

// Breach foam: a ring spreading on the surface where each fish left the water. Point sprites squashed by the view's
// elevation so they lie flat; only drawn on the above-water part of the frame
export const FOAM_VS = SEA_BASE + `
attribute vec4 aF;
uniform float uSimT, uElapsed; uniform float uPx;
varying float vAge; varying float vEl; varying float vRnd; varying float vNear;
void main(){
  float age = (aF.z>30.?uElapsed:uSimT) - aF.z;
  vAge = age; vRnd = fract(aF.x * .0137 + aF.y * .0291);
  // A ring is fully faded by 1.6 s (life below): drop it from then on rather than draw a hundred invisible quads
  if (age < 0. || age > 1.6 || uGlow * uSunK < 1e-4) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  vec3 p = vec3(aF.x, uYs + waveH(aF.xy) + 1.5, aF.y);
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float R = aF.w * (1.1 + 3.2 * pow(age, .6));
  gl_PointSize = min(2. * R * uPx / max(-mv.z, 20.), 400.);
  vEl = max(abs(normalize(cameraPosition - p).y), .08);
  // From above and close by a ring reads as a drawn circle: leave the water to its own waves
  vNear = 1. - smoothstep(.10, .24, vEl) * (1. - smoothstep(500., 1100., -mv.z));
}`;
export const FOAM_FS = SEA_COMMON + `
varying float vAge; varying float vEl; varying float vRnd; varying float vNear;
void main(){
  // Cheap ellipse test first; the waterline test (pixAbove) only for pixels that could show
  vec2 q = gl_PointCoord * 2. - 1.;
  // A ragged crown rises ballistically before breaking into the separately
  // simulated drops. Its foot follows the wave at each individual breach.
  float h = -q.y, rise = max(0., vAge*(5.8+3.*vRnd-24.*vAge));
  float crest = 0.;
  if (h>0. && h<rise && abs(q.x)<.85) {
    vec2 uv = vec2(q.x*.069+vRnd,h*.027-vAge*.08);
    float spray = texture2D(uNoise,uv).r*.67+texture2D(uNoise,uv*2.8).g*.33;
    float cap = rise*(.1+.9*spray)*(1.-abs(q.x));
    crest = (1.-smoothstep(.0,.085,h-cap))*smoothstep(.25,.63,spray)*smoothstep(.0,.06,h);
  }
  q.y /= vEl;
  float r = length(q);
  if (r > 1. && crest < .001) discard;
  if (!pixAbove()) discard;
  float a = atan(q.y, q.x), life = 1. - smoothstep(.3, 1.6, vAge);
  // Broken white-water ring (lumpy along its length) plus the churned patch in the middle that fades first
  float lump = .55 + .45 * sin(a * 7. + vRnd * 40.) * sin(a * 3. - vRnd * 17.);
  float ring = exp(-pow(abs(r - .78) / .12, 2.)) * lump, core = exp(-r * r * 5.) * exp(-vAge * 3.);
  // The whole school breaches in one column, so a hundred rings pile up on one spot: each stays very faint
  gl_FragColor = vec4(vec3(.95, .87, .75) * (ring * .045 + core * .068 + crest*.14) * vNear * life * uGlow * uSunK, 1.);
}`;

// The rim spreads faster than the foot. Each lobe follows a different arc.
export const CROWN_VS = SEA_BASE + `
attribute vec4 aExit;
uniform float uSimT, uSprayLead, uElapsed;
varying float vTime;
varying vec3 vPos;
varying vec2 vSheet;
void main() {
  bool late=aExit.w>100.;
  float age = (late?uElapsed:uSimT)-aExit.z + (aExit.w<0. ? uSprayLead : 0.);
  // A crown right under the lens would read as shards, so only the spray is left there
  if (age<=0. || age>.37 || (late && distance(cameraPosition.xz,aExit.xy)<300.)) { gl_Position = vec4(2.,2.,2.,1.); return; }
  vTime = late ? -age : age;
  float angle = uv.x*6.283185, h = uv.y, scale = (late?aExit.w-100.:abs(aExit.w))/46.;
  float seed = aExit.x*.17+aExit.y*.19;
  vec2 dir = vec2(cos(angle),sin(angle));
  float lobe = .51+.17*sin(7.*angle+seed)+.16*cos(13.*angle-seed)+.15*sin(19.*angle+seed);
  float speed = (255.+385.*lobe)*sqrt(scale)*(aExit.w<0. ? .76 : 1.);
  float top = max(0.,age*(speed-1230.*age));
  float radius = scale*(10.+age*(114.+h*h*(88.+74.*lobe))-5.*sin(h*3.));
  vec2 xz = aExit.xy+dir*radius;
  // At grazing incidence the sea is drawn from a raised housing.
  // Project the same effective sea level into the base of the sheet.
  float camH = max(0.,cameraPosition.y-uYs);
  float level = camH-sqrt(camH*camH+81.);
  float root = level+min(0.,waveH(xz));
  if (aExit.w<0.) {
    float pull = 1.-smoothstep(.045,.12,age);
    float push = dot(dir,vec2(.75,-.66));
    float tongue=.5+.5*sin(4.*angle+.55*seed+13.*age);
    top *= (.51+.43*tongue+.21*push);
    xz+=dir*(3.+19.*age)*h*h*(.4+tongue);
    top += pull*(7.+7.*lobe+4.*push);
    xz += h*h*vec2(.75,-.66)*(3.+28.*age);
    xz -= pull*h*dir*min(5.,radius*.43);
  }
  if(late) {
    xz+=h*age*vec2(45.,-33.)+dir*age*(100.+108.*h*lobe);
    top*=(.68+.25*dir.x+.26*sin(angle*3.+seed));
    top+=(5.+8.*lobe)*(1.-smoothstep(.06,.21,age));
  }
  vPos = vec3(xz.x,uYs+mix(root-5.,top,h),xz.y);
  vSheet = vec2(angle,h);
  gl_Position = projectionMatrix*viewMatrix*vec4(vPos,1.);
}`;
export const CROWN_FS = SEA_COMMON + `
varying float vTime;
uniform sampler2D uRefr;
varying vec3 vPos;
varying vec2 vSheet;
void main() {
  vec3 normal = cross(dFdx(vPos),dFdy(vPos));
  normal /= max(.00001,length(normal));
  float h = vSheet.y, age = abs(vTime);
  vec2 uv = vec2(cos(vSheet.x),sin(vSheet.x))*(.16+.09*h)+age*.27;
  vec4 foam = texture2D(uNoise,uv);
  float holes = texture2D(uNoise,uv*4.3).a*.55+texture2D(uNoise,uv*10.3).g*.45;
  float mist = texture2D(uNoise,uv*23.+vPos.y*.004).g;
  holes += .25*(mist-.5);
  float mask = smoothstep(.215,.35,holes-.35*h*h-1.67*max(0.,age-.079));
  mask = max(mask, (1.-smoothstep(.13,.39,h))*(.62+.38*foam.r));
  if (vTime<0.) mask *= (.23+.77*smoothstep(.31,.65,holes))*(1.-smoothstep(.135,.32,age));
  if (!pixAbove() || mask<.005) discard;
  vec2 screen = gl_FragCoord.xy/uRes;
  vec2 bend = ((mat3(viewMatrix)*normal).xy*.047 + (foam.ga-.5)*.1)*(vTime<0. ? .27 : 1.);
  vec3 behind = texture2D(uRefr,screen+bend).rgb;
  float glint = smoothstep(.53,.94,foam.r*.56+.45*holes);
  float rim = smoothstep(.46,.9,h)*smoothstep(.33,.61,holes);
  vec3 sheet = behind*vec3(.54,.64,.71) + vec3(1.,.8,.63)*(.055+glint*2.+rim*.63
    +.85*smoothstep(.53,.74,mist));
  float life = smoothstep(0.,.032,age)*(1.-smoothstep(.13,.365,age));
  gl_FragColor = vec4(sheet,life*mask*(.39+.43*glint)*smoothstep(0.,.095,h));
}`;
