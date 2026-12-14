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
    wake=uWake.w*(exp(-.39*dx*dx)*(grip*(2.39+.47*tear)-1.26*dip)+
      (.89+.25*tear)*exp(-.77*dist*dist)*cos(2.7*dist)*smoothstep(-.064,.12,age));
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
    float cap = sin(1.28*lx-17.*age+.63*sin(.51*lx+4.9*age));
    float fold = sin(.57*lx+11.7*age+.75*cap);
    float wind = texture2D(uNoise,vec2(lx*.032-age*.114,age*.23)).a-.5;
    wob += .36*fold+.15*cap+.064*sin(3.8*lx+21.*age+fold)+wind*.61;
    wob += wake*(1.21*cos(.57*front+.41*fold)+.37*sin(1.4*front));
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
    dl -= dr * (.7 + 1.3 * (.5 + .5 * sin(lx * .42 + n1 * 3.)) + .45 * sin(lx * 1.15 + n2 * 4.));
  }
  return dl;
}
`;

export const SEA_BASE = `
uniform float uYs; uniform float uWall; uniform vec3 uSunW; uniform vec3 uSunA; uniform float uSeaT; uniform float uGlow;
uniform sampler2D uNoise; uniform sampler2D uShaft; uniform vec2 uRes; uniform mat4 uInvProj; uniform mat4 uCamMat;
uniform vec2 uLens; uniform float uSunK; uniform float uHaze;
uniform sampler2D uShade;
uniform vec3 uBreak;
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
vec3 rayDir(vec2 ndc){ vec4 v = uInvProj * vec4(ndc, 1., 1.); return normalize(mat3(uCamMat) * (v.xyz / v.w)); }
bool above(vec3 p){ return p.y > uYs + waveH(p.xz); }
${LENS}
// Water body color: near-black downward, teal-blue horizontally, brighter upward with a glow toward the sun
vec3 waterCol(vec3 ro, vec3 rd){
  vec3 Ta = exp(-SIG * max(uYs - ro.y, 0.) * .8);
  float f = pow(smoothstep(-.95, 1., rd.y), 1.7), mu = max(dot(rd, uSunW), 0.);
  vec3 c = vec3(.0007, .005, .012) + vec3(.025, .143, .23) * (.12 + .88 * Ta) * f;
  c += vec3(.55, .8, .72) * Ta * (pow(mu, 3.) * .08 + pow(mu, 16.) * .3);
  return c * uGlow;
}
// The solar disc has finite angular size. Wisps carry the light across it.
vec3 sunDisc(vec3 d) {
  float a = length(cross(d,uSunA));
  float core = 1. - smoothstep(.009, .012, a);
  return vec3(1.,.86,.61) * (core*9. + .96*exp(-a*62.) + .29*exp(-a*15.));
}
// Sunrise sky: orange-red horizon toward the sun, dark purple opposite, grading to deep blue overhead
vec3 skyScatter(vec3 d){
  float az = .5 + .5 * dot(normalize(d.xz + 1e-5), normalize(uSunA.xz));
  vec3 c = mix(mix(vec3(.08, .06, .12), vec3(.72, .38, .184), az * az), vec3(.097, .119, .164) * (.45 + .55 * az), smoothstep(-.02, .2, d.y));
  c = mix(c, vec3(.026, .066, .125), smoothstep(.12, .75, d.y));
  float mu = dot(d, uSunA);
  c += vec3(1., .42, .14) * (pow(max(mu, 0.), 7.) * .32 + pow(max(mu, 0.), 60.) * .75);
  float skyH = max(d.y, .025);
  vec2 st = d.xz / (skyH + .19) * vec2(.083,.49);
  float mist = texture2D(uNoise, st).b*.65 + texture2D(uNoise,st*2.7).g*.35;
  c *= mix(1., .74+.36*mist, smoothstep(0.,.09,d.y));
  return c;
}
// Only unobstructed rays see the solar disc. Air between a bird and
// the camera scatters skylight, but cannot project the sun onto its wing.
vec3 skyCol(vec3 d){
  return skyScatter(d)+(dot(d,uSunA)>.8 ? sunDisc(d)*uSunK : vec3(0.));
}
// Resolve the short wind ripples close to the lens. Out in the distance
// their unresolved slopes broaden the edge of Snell's window instead.
vec3 underSurf(vec3 P, vec3 rd, float dist){
  vec2 q = P.xz;
  vec2 wind = vec2(.05,.03)*uSeaT;
  vec2 ripple = texture2D(uNoise,q/140.+wind).ag-.5;
  vec2 cap = texture2D(uNoise,q/47.-vec2(.09,-.07)*uSeaT).ga-.5;
  float nearK = 1.-smoothstep(250.,2400.,dist);
  vec3 n = waveN(q);
  n.xz += .32*ripple*(.38+.62*nearK)+.25*cap*nearK;
  n = normalize(n);
  // Outside Snell's window the surface is a perfect mirror of the water below it. Grazing reflections see the bright,
  // light-filled water near the horizon (not the black deep), so clamp the mirrored ray's dip and add the scattered glow
  vec3 rr = reflect(rd, n);
  // (a soft clamp keeps the ripples' light-and-dark: steeper reflections still darken, just not to black)
  vec3 mirror = waterCol(P, vec3(rr.x, max(rr.y, -.55) * .7, rr.z)) * 1.5 + vec3(.012, .06, .07) * uGlow;
  // Average a small spread of slopes around the critical angle. Preserve
  // a continuous reflected image even when no ray can reach the sky.
  float ci = dot(rd,n), eta = 1.333;
  float width = mix(.105,.071,nearK)+.031*abs(ripple.x);
  float openSky = smoothstep(.661-width,.661+width,ci);
  if (openSky <= 0.) return mirror;
  float ct = sqrt(max(.012,1.-eta*eta*(1.-ci*ci)));
  vec3 skyRay = normalize(eta*(rd-ci*n)+ct*n);
  vec2 f = (vec2(eta*ci,ci)-vec2(ct,eta*ct))/(vec2(eta*ci,ci)+vec2(ct,eta*ct));
  float trans = openSky*(1.-.5*dot(f,f));
  return mix(mirror, skyCol(skyRay)*(4.7+.55*cap.x), trans);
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
  // Short, expanding capillary waves around the breach.
  if (uDome.z>.001) {
    vec2 d = q-uDome.xy;
    float r = length(d);
    float wake = exp(-abs(r-uDome.w)*.041)*sin((r-uDome.w)*.45);
    n.xz += d/max(1.,r)*wake*.23;
  }
  // Ripple fronts travel outwards after the school clears the surface.
  // The broken reflection follows the disturbed patch in world space.
  float age = uBreak.z, churn = 0.;
  if (age>0. && age<1.9) {
    vec2 off = q-uBreak.xy;
    float distW = length(off), reach = distW-260.*age+76.*r1.y;
    churn = smoothstep(0.,.22,age)*(1.-smoothstep(.49,1.9,age))
      *(1.-smoothstep(108.,325.,abs(reach)));
    float crest = sin(reach*.121+r1.x*5.)+.52*sin(reach*.28+4.*r2.x);
    n.xz += (.2*crest*off/max(1.,distW)+.68*r2)*churn;
  }
  float edge = 1.-smoothstep(3.,68.,abs(cameraPosition.y-uYs));
  vec2 fine = texture2D(uNoise,q/19.+vec2(.13,-.075)*t).ag-.5;
  n.xz += .22*fine*(1.-smoothstep(180.,1350.,dist)) + .073*(texture2D(uNoise,P.xz*.0018+vec2(.016,-.028)*t).ag-.5);
  // At a distance of only a few centimetres, a swell covers the
  // entire frame. Resolve the small transverse capillary waves too.
  float close = 1.-smoothstep(45.,172.,dist);
  if (close>0.) {
    vec2 wind = normalize(uSunA.xz);
    vec2 basin = vec2(dot(q,vec2(wind.y,-wind.x)),dot(q,wind));
    vec2 shortWave = texture2D(uNoise,basin*vec2(.062,.175)+t*vec2(.14,-.23)).ga-.5;
    vec2 lace = texture2D(uNoise,basin*vec2(.15,.39)-t*vec2(.11,-.35)).ag-.5;
    n.xz += close*(.46*shortWave+.28*lace);
    r1.x = mix(r1.x,shortWave.y*1.43,close);
    r2.x = mix(r2.x,lace.y,close);
  }
  n = normalize(mix(n,vec3(0.,1.,0.),edge*.32));
  vec3 rr = reflect(rd, n); rr.y = abs(rr.y);
  float F = (.02 + .98 * pow(1. - clamp(-dot(rd, n), 0., 1.), 5.)) * .85;
  vec3 below = waterCol(vec3(P.x, uYs - 40., P.z), refract(rd, n, .75)) * .6;
  vec3 c = mix(below, skyCol(rr), F);
  // Sun glitter: facets that mirror the low sun flash on the path toward it
  float g = max(dot(rr, uSunA), 0.);
  float aim = length(normalize(rd.xz+1e-6)-normalize(uSunA.xz));
  float path = exp(-aim*aim*123.);
  c += SUNC*path*edge*(.025+.51*smoothstep(.27,.78,r1.x+1.4*r2.x+fine.y+.38))*(.48+.52*smoothstep(-.54,-.15,rd.y));
  g *= 1.-edge*.004*(1.-path);
  c += vec3(1., .78, .52) * (pow(g, 1400.) * 14. + pow(g, 220.) * .5) * F * 4. * uSunK * (1. - smoothstep(3000., 14000., dist));
  float froth = churn*smoothstep(.05,.51,r1.x+.84*r2.y+.7*fine.x+.08);
  c = mix(c,vec3(.81,.64,.48)*(.73+1.4*abs(r2.x)),froth*.87);
  // Blend unresolved facets into the same sky radiance on both
  // sides of the geometric horizon. Distant swells still break the glint.
  float haze = 1.-exp(-dist*.000088);
  float wind = texture2D(uNoise,q/1600.+t*vec2(.027,.036)).a;
  float distant = smoothstep(1800.,6800.,dist)*(1.-smoothstep(11500.,42000.,dist));
  c *= 1.+distant*.38*(wind-.5);
  return mix(c,skyCol(normalize(vec3(rd.x,0.,rd.z))),max(haze,1.-smoothstep(.0005,.008,-rd.y)));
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
// Soft projection along the refracted sun, shared by the sand and the school.
uniform vec4 uWhale;
float whaleShadow(vec3 p){
  if (uWhale.w<=0. || p.y>=uWhale.y) return 0.;
  float rise = uWhale.y-p.y;
  vec2 q = p.xz+rise*uSunW.xz/uSunW.y-uWhale.xz;
  q = mat2(.866,-.5,.5,.866)*q;
  float d = length((q+vec2(1320.,0.))*vec2(.24,1.));
  return uWhale.w*(1.-smoothstep(180.,392.+rise*.19,d));
}

// Light shafts are marched at quarter res with per-pixel jitter; a 4-tap tent hides the jitter's cross-hatch when upsampling
vec3 shaftAt(){
  vec2 uv = gl_FragCoord.xy / uRes, e = 2.5 / uRes;
  return .25 * (texture2D(uShaft, uv + vec2(e.x, e.y)).rgb + texture2D(uShaft, uv + vec2(-e.x, e.y)).rgb + texture2D(uShaft, uv + vec2(e.x, -e.y)).rgb + texture2D(uShaft, uv - e).rgb);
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
  vec3 haze = waterCol(ro + rd * t0, rd) + shaftAt() * .8;
  if (uWhale.w>0.) {
    float blocked = whaleShadow(p);
    col *= 1.-.79*blocked;
    haze *= 1.-.53*blocked;
  }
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
    sun *= 1.-.9*whaleShadow(p);
  }
  vec3 T = exp(-SIG * b * mix(.6, .42, smoothstep(.08, .4, r))) * (1. - smoothstep(4500., 7800., b));
  return (alb * (sun + amb) * uGlow) * T + c * (1. - T);
}
vec3 seaFloor(vec3 ro, vec3 rd, vec3 c){
  // Keep the rock stationary, revealing the cut through the haze.
  vec3 floorCol = floorLayer(ro,rd,c,uWhale.w>0.);
  if (uWhale.w>0. && uWhale.w<1.) {
    return mix(floorLayer(ro,rd,c,false),floorCol,uWhale.w);
  }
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
    if (wet) col = seaFloor(lp, rd, waterView(lp, rd));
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
      // Very shallow rays just above the front slope hit another face
      // of the wave. Shade this sliver with the actual ocean normals.
      if (uLensAge>1.17 && uLensAge<1.83 && dl<7.) {
        float age=uLensAge;
        float cap=smoothstep(1.17,1.34,age)*(1.-smoothstep(1.67,1.83,age));
        vec2 rip=texture2D(uNoise,vec2(lx*.018-age*.88,dl*.052-age*.74)).ga;
        float width=1.18+1.03*sin(.29*lx+age*29.+rip.y*.69)+1.31*rip.x;
        float low=1.-smoothstep(-.03,.073,rd.y);
        float near=cap*low*(1.-smoothstep(width-.57,width+.71,dl));
        if (near>.001) {
          float range=47.+21.*dl+83.*rip.x+16.*sin(lx+dl+age*12.);
          vec3 ray=normalize(vec3(rd.x+.038*(rip.x-.5),-.13+.045*rip.y,rd.z));
          vec3 surf=overSurf(ro+range*ray,ray,range);
          col=mix(col,surf,near*.77);
        }
      }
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
        float len = .42 + .91 * smoothstep(.45, .85, n1) + .68 * n2, drip = exp(-dl / len) * smoothstep(.35, .65, n2 + .25 * n1);
        float sheet = exp(-dl / .94);
        vec3 warm = vec3(1., .78, .55) * uGlow * uSunK;
        col = mix(col, col * vec3(.82, .92, .96) + warm * .04, dr * max(sheet, .3 * drip));
        col += warm * dr * (.04 * exp(-dl * dl / .4) + .06 * drip);
      }
    }
  }
  if (wet) {
    col += shaftAt();
    if (uBeamP.w > 0.) col += beamVol(cameraPosition, rd);
    if (uWhale.w>0.) {
      float shadow=whaleShadow(ro+rd*440.);
      float openSky=smoothstep(.52,.96,rd.y);
      col*=1.-.39*shadow-.16*whaleShadow(ro);
      // Scattered light around the moving shadow, strongest toward open water.
      col+=vec3(.009,.106,.19)*uWhale.w*openSky*(1.-.74*shadow);
    }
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
    acc += light*(.53+.94*swell.g)*exp(-SIG*(dep/uSunW.y+t));
  }
  float mu = dot(rd, uSunW), ph = min(.75 / pow(1.25 - mu, 1.5), 2.);
  gl_FragColor = vec4(acc * dt * ph * SUNC * uGlow * .78e-3, 1.);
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
  // A particle below the surface cannot float in front of an airborne wing.
  if (abs(cameraPosition.y-uYs)<160. && gl_Position.w>0.)
    vA *= 1.-smoothstep(-1.,0.,lensDrainDl(gl_Position.xy/gl_Position.w));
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
uniform float uSimT, uElapsed; uniform float uPx;
varying float vAge; varying float vEl; varying float vRnd;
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
}`;
export const FOAM_FS = SEA_COMMON + `
varying float vAge; varying float vEl; varying float vRnd;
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
  gl_FragColor = vec4(vec3(.95, .87, .75) * (ring * .045 + core * .068 + crest*.14) * life * uGlow * uSunK, 1.);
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
  if (age<=0. || age>.37) { gl_Position = vec4(2.,2.,2.,1.); return; }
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
