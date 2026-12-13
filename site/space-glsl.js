// Space backdrop: starfield depends only on ray direction (position-independent, hiding the warp relocation); black hole ray-traced from local camera position
// Earth is a unit sphere (R = 1), uAlt is camera altitude above cloud tops (in Earth radii); the sphere surface represents cloud tops
export const SPACE_FS = `
uniform mat4 uInvProj; uniform mat4 uCamMat; uniform vec2 uRes;
uniform float uK, uTilt, uThin, uTw, uTwK, uAlt, uA0, uPix, uStars, uSunI, uSunH, uMWk, uWarp, uWS, uBHon, uTau, uSpin, uHole, uCool, uSparse, uRing, uRingX, uE, uSw, uDh, uFl, uG, uNeb, uNZ, uGal, uGS, uGY, uNF, uNO;
uniform vec3 uLz;
float gThin = 0.;   // set only round the hush's bent stars, for a sparse scatter there
uniform vec3 uSun, uMW, uBHc; uniform mat3 uBHm; uniform vec4 uMoon, uSt[3];
vec3 rayDir(vec2 ndc){ vec4 v = uInvProj * vec4(ndc, 1., 1.); return normalize(mat3(uCamMat) * (v.xyz / v.w)); }
float h13(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vn(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1., 0., 0.)), f.x), mix(h13(i + vec3(0., 1., 0.)), h13(i + vec3(1., 1., 0.)), f.x), f.y),
             mix(mix(h13(i + vec3(0., 0., 1.)), h13(i + vec3(1., 0., 1.)), f.x), mix(h13(i + vec3(0., 1., 1.)), h13(i + vec3(1., 1., 1.)), f.x), f.y), f.z);
}
// Stars: project ray onto a cube face and hash grid cells, at most one star per cell. Each pixel sums the 3x3 cells around it,
// so a bright star's glow (wider than a small cell) isn't cut off at its cell border into a square; a soft window ends it by 1.15 cells
vec3 stars(vec3 d){
  vec3 col = vec3(0.), a = abs(d);
  float bb = dot(d, uMW), band = exp(-bb * bb / .02);   // Much denser stars along the Milky Way
  vec2 uv; vec3 q;
  if (a.x >= a.y && a.x >= a.z) { uv = d.yz / a.x; q = vec3(sign(d.x), 0., 0.); }
  else if (a.y >= a.z) { uv = d.xz / a.y; q = vec3(0., sign(d.y), 0.); }
  else { uv = d.xy / a.z; q = vec3(0., 0., sign(d.z)); }
  float fq = dot(q, vec3(1., 2., 3.));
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
      float ang = length(cross(d, normalize(sd)));
      float b = pow(h13(vec3(c, 9.1 + float(L))), 9.);
      float sg = uPix * (.5 + .52 * b);
      vec3 tint = mix(vec3(.62, .76, 1.), vec3(1., .8, .58), h13(vec3(c.yx, 3.3 + float(L))));
      // Thin: drop the dense fine layer and the faintest stars, leaving a sparse scatter
      float keep = mix(1., L == 0 ? smoothstep(.004, .04, b) : 0., max(max(uThin, uSparse), gThin));
      col += tint * (.06 + 3.2 * b) * exp(-ang * ang / (2. * sg * sg)) * smoothstep(1.15, .9, cd) * keep;
    }
  }
  return col;
}
// Milky Way: tilted band with dark dust lanes; uMW is its galactic pole, swapped across warp (new sky)
vec3 milky(vec3 d){
  float b = dot(d, uMW);
  float n = vn(d * 7.) * .55 + vn(d * 19.) * .3 + vn(d * 53.) * .15;
  float dust = smoothstep(.48, .72, vn(d * 13. + 3.)) * exp(-b * b / .004);
  return vec3(.5, .55, .78) * exp(-b * b / .03) * (.2 + n) * (1. - .45 * dust) * .22 * uMWk * (1. - .9 * uSparse);
}
// Accretion disk (in units of M, radius RIN–ROUT): Keplerian differential rotation shears texture into golden filaments;
// approaching side beams bright white, receding side dims to deep orange (Doppler), hotter toward the inner edge
const float RIN = 4.2, ROUT = 15.;
vec4 disk(vec3 p, float r, vec3 k){
  // Advect from the start of the encounter. Letting shear build up from
  // the opening knock winds even the broadest eddies into subpixel bands.
  float az = atan(p.z,p.x), elapsed = uTau - 20.;
  float speed = uSpin * 9. * pow(r,-1.5);
  vec2 q = vec2(cos(az-speed*elapsed),sin(az-speed*elapsed));
  // A lensed image samples nearly one azimuth along a long arc. Trace
  // the ray a short way through the hot atmosphere above the midplane.
  // Parallax separates neighbouring filaments on the upper and lower arcs.
  float los = dot(vec3(-p.z,0.,p.x)/r,k);
  float azH = az-.69*speed*elapsed + .24*los/(abs(k.y)+.26);
  vec2 halo = vec2(cos(azH),sin(azH));
  float shell = vn(vec3(halo*8.8,log(r)*6.8+elapsed*.3));
  float clump = vn(vec3(halo*24.+shell*3.,r*1.58+shell*2.));
  float skin = vn(vec3(halo*49.+clump,r*4.+shell*3.7));
  float bulk = vn(vec3(q*3.7,r*.79)+1.7);
  float arc = vn(vec3(q*6.2,r*1.73+bulk*1.9)+5.4);
  // Edge-on, the far arc is compressed into a handful of pixels. Give
  // hot knots a longer lifetime and a slower shear than the fine gas.
  vec2 drift = vec2(cos(az-.43*speed*elapsed),sin(az-.43*speed*elapsed));
  float cell = vn(vec3(drift*14.,r*1.32+3.*bulk));
  float lane = r+.72*(bulk-.5)+.36*(arc-.5)+.47*(cell-.5)
    +1.4*(shell-.5)+.43*(clump-.5)+.11*(skin-.5);
  float n1 = vn(vec3(q*2.2,lane*1.55));
  lane += .22*(vn(vec3(q*17.,r*2.+bulk))-.5);
  float n2 = vn(vec3(q*5.3,lane*4.7+arc)+4.1);
  float detail = 1.-smoothstep(.008,.036,length(p-uBHc)*uPix);
  float wisps = mix(.5,vn(vec3(q*16.,lane*19.+n2*2.1)+9.3),detail);
  float knots = smoothstep(.48,.9,.48*arc+.32*n2+.2*wisps);
  float churn = vn(vec3(q*29.,lane*4.1+arc*1.3)+13.);
  float tex = (.16+1.15*n1*n2+.68*arc*arc+knots*.95)*(.37+1.27*wisps)*(.38+1.29*churn);
  float gas = .32*shell+.45*clump+.23*skin;
  tex *= (.58+1.07*smoothstep(.24,.8,cell))*(.21+1.52*smoothstep(.25,.71,gas));
  tex += 1.32*smoothstep(.62,.89,gas)*(.42+skin);
  float edge = smoothstep(RIN,RIN+1.1,mix(r,lane,.38))*(1.-smoothstep(ROUT*.48,ROUT,lane));
  edge *= smoothstep(RIN*.92,RIN*1.06,r)*(1.-smoothstep(ROUT*.86,ROUT,r));
  float beta = inversesqrt(max(r - 2., .4));
  float g = sqrt(max(1. - beta * beta, .05)) / (1. - beta * uSpin * dot(vec3(-p.z, 0., p.x) / r, k)) * sqrt(1. - 2. / r);
  // Burning: white-gold at the inner edge → orange → deep red → dark at the rim; the approaching side beams far brighter and whiter, the receding side is embers.
  // uCool: as time stops the whole disk cools toward deep red and dims (the bright side holds out longest)
  // Art direction: drop the transverse (time-dilation) redshift so the near disk, seen side-on up close, burns instead of going dull; keep only the beaming
  float gn = g / max(sqrt(max(1. - beta * beta, .05)) * sqrt(1. - 2. / r), .05);
  float T = pow(RIN / r, .95) * pow(gn, .8) * (1. - .55 * uCool * (1. - .3 * smoothstep(1.3, 2.2, gn)));
  T *= .76+.44*gas+.095*skin;
  vec3 col = mix(vec3(.34, .04, .012), vec3(.9, .2, .04), smoothstep(.12, .38, T));
  col = mix(col, vec3(1., .5, .12), smoothstep(.36, .62, T));
  col = mix(col, vec3(1., .74, .34), smoothstep(.68, 1.02, T));
  col = mix(col, vec3(1., .95, .84), smoothstep(1.15, 1.6, T));
  // Approaching side bright, receding side dim, with soft highlight compression so disk texture never clips to flat white
  vec3 x = col * pow(gn, 2.2) * pow(RIN / r, 1.8) * .69 * tex * (1. - .4 * uCool);
  return vec4(1.6 * (1. - exp(-x / 1.6)), clamp(edge * (.5 + .5 * n2 + .3 * n1), 0., .96));
}
// Black hole: trace rays backward from camera. Geodesics stay in the camera-BH-ray plane, integrating Schwarzschild u'' = 3u² − u (u = 1/r) over deflection angle φ;
// accumulate disk color on each equatorial crossing (back side bends into arches above and below the shadow); rays hitting the horizon turn black, escaping ones sample the starfield along final direction
bool trace(vec3 O, vec3 d, inout vec3 acc, inout float tr, out vec3 dir){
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
        vec4 c = disk(rad * rc, rc, normalize(mix(up, pn, f) * rad - uc * tg));
        acc += tr * c.rgb * c.a; tr *= 1. - c.a;
        if (tr < .02) return true;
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
  vec3 rl = rd, acc = vec3(0.); float tr = 1.;
  if (uBHon > 0.) {
    vec3 dl;
    if (!trace(uBHc, uBHm * rd, acc, tr, dl)) rl = normalize(dl * uBHm);   // Local → world (right-multiply by orthonormal matrix = transpose)
  }
  vec3 S = normalize(uSun), col = vec3(0.);
  float mu = dot(rd, S), a = uAlt, up = 0., od = 0.;
  bool earth = false;
  // Earth: shrinks to a speck once warp starts (huge uAlt); shaded until it is under half a pixel across (a hard cut at a = 30 dropped a 45 px globe in one frame)
  if (a < 30. || (1. + a) * uPix < 2.) {
    // Earth's frame pitched by uTilt about the horizontal axis across the sun's azimuth (limb rises toward the sun); sun disk and stars stay in world frame
    vec3 fh = normalize(vec3(S.x, 0., S.z));
    float ct = cos(uTilt), st = sin(uTilt), fa = dot(rd, fh), fs = dot(S, fh);
    vec3 re = rd + fh * (fa * ct + rd.y * st - fa) + vec3(0., rd.y * ct - fa * st - rd.y, 0.);
    vec3 SE = S + fh * (fs * ct + S.y * st - fs) + vec3(0., S.y * ct - fs * st - S.y, 0.);
    // Both bodies see one distant source. Estimate the atmosphere's exposure
    // at the tangent point so only the sunlit limb carries a blue fringe.
    vec3 daylight = normalize(SE + vec3(0.,.86*uG,0.));
    vec3 tangent = vec3(0.,1.,0.) - re*re.y;
    float limb = mix(1.,smoothstep(-.18,.36,dot(tangent,daylight)/max(.0001,length(tangent))),uG);
    float by = (1. + a) * re.y, rh = (1. + a) * length(re.xz), disc = 1. - rh * rh, tHit = disc > 0. && re.y < 0. ? -by - sqrt(disc) : -1.;
    float hT = re.y < 0. ? max((1. + a) * sqrt(1. - re.y * re.y) - 1., 0.) : a;   // Minimum ray altitude (tangent height)
    up = exp(-(a - uA0) / 1.6e-3);                                               // Remaining atmosphere overhead (1 at start)
    // Looking level, the ray grazes the most air: ease from that horizon value to the overhead value up as the ray tilts up (a hard switch at re.y = 0 drew a straight seam across the sky)
    od = re.y < 0. ? exp(-hT / 2.2e-3) : mix(exp(-a / 2.2e-3), up, smoothstep(0., .2, re.y));
    // Sky glow: violet dusk and golden sunward glow at low altitude; fades to black higher up, leaving only Earth's atmospheric limb (blue, orange sunward)
    vec3 low = mix(vec3(.3, .2, .42), vec3(1., .52, .24), pow(max(mu, 0.), 3.));
    vec3 rim = mix(vec3(.12, .32, 1.), vec3(1., .45, .16), pow(max(mu, 0.), 5.));
    col = mix(rim * 1.6, low, min(up, 1.)) * od + rim * .08 * exp(-hT / 1.2e-2) * (1. - up);
    // Twilight dome: glow over the limb, brightest toward the hidden sun, its height uTw (radians above the limb) shrinking as we climb
    float hEl = asin(clamp(re.y, -1., 1.)) + acos(1. / (1. + a));
    vec3 tw = mix(vec3(.05, .08, .26), vec3(.95, .42, .16), pow(max(mu, 0.), 8.)) * (.3 + .7 * pow(max(mu, 0.), 2.));
    col += tw * exp(-max(hEl, 0.) / uTw) * step(0., hEl) * uTwK * 1.4;
    // A thin, clearly blue line of atmosphere hugging the limb (uE, 15.9–16.85 s): a few pixels thick, whitening at its base, only gold right at the sun
    if (uE > 0. && hEl >= 0.) { float hp = hEl / uPix, bw = exp(-pow((hp - 3.2) / 2.6, 2.)) * (1. - .85 * pow(max(mu, 0.), 900.));
      col = mix(col, vec3(.075, .26, .73), uE * bw * .85 * (1. - uG)) + uE * vec3(.5, .7, 1.) * exp(-hp / .9) * .5 * (1. - uG); }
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
        float covN = .52 + .38 * (mid - .5) + .34 * (big - .5) - .3 * smoothstep(.05, .6, up);
        float fN = f + .2 * (streets - .5 * stK) + .55 * storm;
        // Soft, wispy edges and thin cloud between the masses (hard-edged same-size blobs are what read as a camouflage floor)
        float clN = smoothstep(covN - .12, covN + .3, fN + .12 * (vn(q * .25) - .5));
        float sw = exp(-rho * rho * .3);                                   // Storm: solid spiral arms, clear gaps, an open eye
        clN = mix(clN, smoothstep(.3, .62, arm) * smoothstep(.12, .3, rho), sw * .73);
        float u = df / max(uDh, 1e-4) - uSw, lit = smoothstep(-.1, .1, u), warm = exp(-max(u, 0.) / .35) * lit;
        // Pulling away (uG): the sweep hands over to the globe's true day and night, warm along the terminator
        float nG = dot(N, daylight);   // globe lighting leans a little toward the camera so the crescent reads as a fat sunlit arc
        lit = mix(lit, smoothstep(-.06, .1, nG), uG); warm = mix(warm, (1. - smoothstep(0., .4, nG)) * lit, uG);
        // Relief toward the sun: tops facing it bright, the far side falls into long blue shadow
        vec3 sq = q * .3, sh3 = vec3(F2.x, 0., F2.y) * .7;
        float rel = mix(clamp(.88 + .95 * (vn(sq) - vn(sq + sh3)) + .15 * (f - .5), .25, 1.2), .6 + .5 * arm, sw * .7);
        vec3 cLit = mix(vec3(1., .92, .84), vec3(1., .6, .28), warm) * (.5 + .45 * fN) * rel * .9;
        cLit = mix(vec3(.16, .24, .48) * (.5 + .5 * fN), cLit, smoothstep(.3, .75, rel));
        vec3 cNight = vec3(.002, .004, .009) * (.5 + .8 * fN) * (1. - .81*uG);
        vec3 cN = mix(cNight, cLit, lit);
        // Sea: near black at night; lit, a sparkling glint path straight from the sun toward the camera
        float ratio = df > 0. ? dl / df : 9., glK = 1. - smoothstep(.2, .6, px * 1800.);
        float gl = exp(-ratio * ratio / .004) * (.35 + mix(.6, 3.2 * pow(vn(vec3(X * 1800., uTau * 3.)), 4.), glK)) * smoothstep(-.02, .05, df) * (1. - uG);
        vec3 sN = mix(vec3(.001, .0018, .0045), vec3(.012, .03, .075) + vec3(1., .72, .42) * gl * (1.2 + 1.5 * warm), lit);
        // City lights: on land, in clusters, pinpoints up close that average into a warm glow far off; dimmed under cloud, gone in sunlight
        float land = smoothstep(.48, .56, vn(P * 9. + 1.3) + .25 * (vn(P * 40.) - .5)), dens = .75 * pow(smoothstep(.5, .95, vn(P * 160. + 3.) + .25 * (vn(P * 600. + 1.) - .5)), 1.6);   // Town density: dense cores thinning out to scattered lights
        // A web of roads follows the boundaries of irregular blocks. Integrate
        // unresolved lights into the glow under clouds instead of white dots.
        vec2 district = X * 460. + vec2(mid, big)*3.;
        float route = abs(vn(vec3(district,.7))-.49);
        float footprint = px*460./max(.16,abs(dot(re,N)));
        float width = .011 + .36*footprint;
        float roads = exp(-route/width)*.011/width;
        vec2 block = X*6800.;
        float bld = vn(vec3(block,3.4)), cluster = vn(vec3(district*1.72,2.8));
        float lots = h13(vec3(floor(block*1.7),7.));
        float lamps = mix(pow(bld,4.)*(.35+7.*pow(lots,5.)),.13,smoothstep(.09,.28,footprint));
        float town = dens*(.21+cluster*cluster*2.);
        float lp = (.018+lamps*1.4)*town + roads*(.007+town*2.7) + .13*town*town;
        vec3 sodium = mix(vec3(1.,.39,.105),vec3(1.,.8,.55),cluster);
        vec3 city = sodium*land*(1.-lit)*(lp*2.8*exp(-3.2*clN)+.018*town*clN);
        vec3 flash = vec3(.7, .82, 1.) * uFl * exp(-rho * rho * 2.5) * (.3 + .7 * clN) * 2.2;
        // Broad weather fronts with a curl in the mid latitudes. Fade the
        // subpixel lights and street detail as the globe recedes.
        if (uG > 0.) {
          vec3 wind = P*3.8;
          wind.xz += vec2(vn(P*5.3),vn(P*5.3+8.)) * 1.7;
          float front = vn(wind)*.5+vn(wind*2.6)*.32+vn(wind*6.8)*.18;
          float cover = smoothstep(.39,.72,front + .21*(mid-.5) + .14*(f-.5));
          clN = mix(clN,cover,uG*.92);
          cN *= mix(1.,.23+.77*sqrt(max(nG,0.)),uG);
          sN = mix(sN,vec3(.006,.028,.081)*(.18+.82*max(nG,0.))*lit,uG);
        }
        g = mix(g, mix(sN, cN, clN) + city*(1.-.96*uG) + flash, uE);
        dayH = mix(day, lit * (.6 + .4 * warm), uE);
      }
      float vz = max(dot(N, -re), 0.), hz = exp(-vz * 6.5);                 // Grazing view occluded by atmospheric haze
      hz *= mix(.014,1.,limb);
      g = mix(g, mix(vec3(.4, .42, .85), vec3(1., .58, .32), pow(max(mu, 0.), 2.)) * (.25 + .9 * dayH), hz * .8);
      col = g + rim * .15 * hz;
    }
    // The Moon passing on the way out (uMoon: centre in Earth's frame, radius; 0 = none): grey maria and crater speckle, lit by the sun behind ✻, faint blue earthshine on its night side
    if (uMoon.w > 0.) {
      vec3 O = vec3(0., 1. + a, 0.), oc = O - uMoon.xyz;
      float bm = dot(oc, re), hm = bm * bm - dot(oc, oc) + uMoon.w * uMoon.w;
      float tm = hm > 0. ? -bm - sqrt(hm) : -1.;
      if (tm > 0. && (tHit < 0. || tm < tHit)) {
        vec3 Nm = (O + re * tm - uMoon.xyz) / uMoon.w;
        float mar = smoothstep(.42, .62, vn(Nm * 2.2 + 4.) * .7 + vn(Nm * 5. + 1.) * .3), cr = vn(Nm * 26.) * .55 + vn(Nm * 80.) * .3 + vn(Nm * 240.) * .15;
        float alb = (.62 - .3 * mar) * (.72 + .5 * cr), ml = dot(Nm, daylight);
        vec3 mc = vec3(1., .96, .9) * alb * smoothstep(-.03, .25, ml) * (.25 + .75 * max(ml, 0.)) * 1.15 + vec3(.002, .004, .008) * alb;
        // Anti-aliased silhouette over whatever is behind it
        float edge = smoothstep(0., 1.5, sqrt(hm) / (tm * uPix));
        col = mix(col, mc, edge); earth = earth || edge > .5;
      }
    }
  }
  // Subpixel bodies lose contrast into the ambient glow before the
  // orientation of the local Earth frame is released.
  if (earth) col *= 1. - smoothstep(.12,.6,(1.+a)*uPix);
  if (!earth) {
    float sd = length(cross(rd, S));
    vec3 sunC = mix(vec3(1., .93, .85), vec3(1., .6, .32), min(up, 1.));
    col += step(0., mu) * sunC * (smoothstep(.0072, .0058, sd) * 9. + exp(-sd * 70.) * .7 + exp(-sd * 10.) * .1 * (1. + 2. * min(up, 1.))) * uSunI;
    col += step(0., mu) * sunC * exp(-sd * 28.) * uSunH;   // Soft glow carrying the sky's sun into space until the limb takes it (uSunH)
    col += (stars(rl) + milky(rl)) * uStars * smoothstep(.3, .03, up) * (1. - min(od * 3., 1.) * (1. - up));
  }
  // Photon ring: a hair-thin white-gold line hugging the shadow (rays grazing the critical impact parameter 3√3), lit as the pull-back starts so it is the first thing seen closing in from the frame edges
  if (uBHon > 0. && uSparse > 0.) {
    vec3 O = uBHc, d = uBHm * rd, e1 = normalize(O);
    float cz = dot(d, e1), b = length(O) * sqrt(max(1. - cz * cz, 0.));
    // Behind the disk only where the disk is (nearly) clear, so it doesn't draw a line through the near side
    // uRingX (reveal only, 0 from 19.25 s on): the ring is also laid over the lensed disk image, so it reads as a white line closing in like an iris
    vec3 rc = cz < 0. ? vec3(1., .9, .74) * exp(-pow(abs(b - 5.25) / ((.035 + .004 * length(O))), 2.)) * 1.3 * uRing * (1. - .45 * uCool) : vec3(0.);
    col += rc * tr; acc += rc * .5 * uRingX;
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
    col += stars(normalize((lc * cos(lbe) + lp * sin(lbe)) * uBHm)) * uLz.x * smoothstep(uLz.z, uLz.z + .05, lth);
    gThin = 0.;
  }
  // Warp: blue-white core glow dead ahead with radial streaks rushing outward
  if (uWarp > 0.) {
    vec2 q = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
    float r = length(q), ph = atan(q.y, q.x);
    float n = vn(vec3(cos(ph) * 40., sin(ph) * 40., log(r + 1e-3) * 2.4 - uWS));
    // Nebula: walls of glowing gas, dust and blue scattered light, rushing past on every side (log-radius scroll), crossed by dark dust lanes; the centre stays open for ✻
    // The opening the nebula leaves (uNO 0..1): it thins first around the galaxy core, then the gap spreads unevenly to the edges
    vec2 qo = q - vec2(0., uGY); float ro = length(qo), po = atan(qo.y, qo.x);
    float bo = vn(vec3(cos(po) * 2.6, sin(po) * 2.6, 9.)), O = uNO * (.22 + .8 * bo) + uNO * uNO * .45;
    float gap = uNO > 0. ? 1. - smoothstep(-.03, .09, ro - O) : 0.;
    if (uNeb > 0.) {
      float zz = log(r + .02) * 1.7 - uNZ, wall = smoothstep(.05, .42, r);
      // Flying in (uNF 0..1): a small glow far ahead first, then the gas reaches the edges strand by strand, each direction in its own time
      float an = vn(vec3(cos(ph) * 3.1, sin(ph) * 3.1, 4.)) * .7 + vn(vec3(cos(ph) * 9., sin(ph) * 9., 1.)) * .3;
      float F = uNF * (.15 + .75 * an) + uNF * uNF * uNF * .6, arrive = smoothstep(-.02, .1, F - r);
      wall = (wall + (1. - wall) * 1.6 * (1. - uNF) * smoothstep(.0, .1, uNF)) * arrive * (1. - gap);
      vec3 pp = vec3(cos(ph) * 3.4, sin(ph) * 3.4, zz * .7);
      float gs = vn(pp * 1.2) * .45 + vn(pp * 2.7 + 3.) * .28 + vn(pp * vec3(6.3, 6.3, 3.) + 7.) * .17 + vn(pp * vec3(15., 15., 5.) + 2.) * .1;
      vec3 gc = mix(vec3(.72,.31,.17), vec3(.19,.35,.53), smoothstep(.38, .62, vn(pp * .55 + 11.)));
      float dust = smoothstep(.52, .7, vn(vec3(cos(ph) * 7., sin(ph) * 7., zz * 1.2 + 5.)) * .75 + vn(vec3(cos(ph) * 20., sin(ph) * 20., zz * 3. + 1.)) * .25);
      col = col * (1. - .7 * dust * wall * uNeb) + gc * pow(gs, 3.1) * 1.35 * wall * uNeb * (1. - .9 * dust);
      // Integrate the radial motion over a short shutter interval.
      for (int i = 0; i < 3; i++) {
        vec4 star = uSt[i];
        if (star.w>0.) {
          vec2 d = q-star.xy;
          float size = star.z*.51, exposure = 0.;
          for (int j=0;j<7;j++) {
            vec2 delta = d+star.xy*(float(j)*.029);
            exposure += exp(-dot(delta,delta)/(size*size));
          }
          float haze = exp(-length(d+star.xy*.087)/(size*3.6));
          col += vec3(.8,.88,1.)*star.w*(exposure*.26+.19*haze);
        }
      }
    }
    // The galaxy: a spiral disc seen from just above, blue-white arms, a dust lane across it and a gold core dead centre, where a small black dot (the hole) waits
    if (uGal > 0.) {
      vec2 g = (q - vec2(0., uGY)) / uGS;
      g = vec2(.985 * g.x - .174 * g.y, .174 * g.x + .985 * g.y);
      vec2 dp = vec2(g.x, g.y / .36); float rr = length(dp), th = atan(dp.y, dp.x);
      float arm = .5 + .5 * cos(2. * th - 5.2 * log(rr + .02) + .6 * vn(vec3(dp * 8., 2.)));
      float disc = exp(-rr / .5) * (.2 + .8 * arm * arm) * (.55 + .8 * pow(vn(vec3(dp * 60., 1.)), 2.)) + .25 * exp(-rr / .12);
      float bulge = exp(-dot(g, g) / .004) * .9 + .25 * exp(-dot(g, g) / .02);
      float lane = 1. - .85 * exp(-pow(abs(g.y + .012) / .022, 2.)) * smoothstep(.02, .1, abs(g.x)) * exp(-abs(g.x) / .9);
      float gv = uGal * (uNO < 1. ? gap : 1.);
      col += (vec3(.46, .58, 1.) * disc * 1.15 + vec3(1., .66, .3) * bulge * .6) * lane * gv;
      col *= 1. - gv * (1.-smoothstep(.008,.011,length(g)));
    }
    // The hole ahead: the glow parts around a black disc rimmed by a thin warm ring
    float E = uHole, re = max(r - E, 0.);
    col += vec3(.42, .58, 1.) * uWarp * (exp(-re * 16.) * .3 + exp(-re * 3.5) * .06 + smoothstep(.8, .97, n) * .1 * smoothstep(.04, .5, re));
    if (E > 0.) {
      float d = abs(r-E);
      col *= smoothstep(.76*E,1.16*E,r);
      col += vec3(1.,.78,.53)*(.18*exp(-d/(.002+.13*E))
        +.23*exp(-d/(.0008+.008*E)))*smoothstep(0.,.018,E);
      // The halo must clear the corners before the jump to the dark sky.
      col *= 1.-smoothstep(.61,1.,2.*E*uRes.y/length(uRes));
    }
  }
  gl_FragColor = vec4(col, uK);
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
  vec3 h = vec3(aP.y * cos(aP.x), aP.y * sin(aP.x), min(z, -40.)), tl = vec3(h.xy, z - uLen);
  vec4 ch = projectionMatrix * vec4(h, 1.), ct = projectionMatrix * vec4(tl, 1.);
  vec2 sh = ch.xy / ch.w * .5 * uRes, st = ct.xy / ct.w * .5 * uRes, dv = sh - st;
  float L = length(dv);
  vec2 d0 = L > 1e-3 ? dv / L : vec2(1., 0.);
  // The strip is cut into segments along its length so the lens can bend it
  vec2 a = sh + d0 * uW, b = st - d0 * uW;
  float s0 = position.x, s1 = s0 < .5 ? s0 + .05 : s0 - .05;
  vec2 p0 = lens(mix(a, b, s0)), p1 = lens(mix(a, b, s1)), dd = s0 < .5 ? p0 - p1 : p1 - p0;
  float ld = length(dd);
  vec2 dir = ld > 1e-4 ? dd / ld : d0, nr = vec2(-dir.y, dir.x);
  vec2 p = p0 + nr * position.y * uW;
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
  vec3 c = vH > .82 ? vec3(1., .74, .42) : mix(vec3(.66, .78, 1.), vec3(1.), vH);
  gl_FragColor = vec4(c * a * vB * uK * smoothstep(0., .09, vC.x), 1.);
}`;

// Golden sparks (burned birds, warp cluster, black hole golden threads): one per molten gold drop, brightness in aGlow
export const SPARK_VS = `
attribute float aGlow, aHeat, aSize;
uniform float uPx, uSz, uSig, uT, uBoost, uSub, uTail;
varying float vG, vR, vL; varying vec2 vD;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vG = aGlow * (.78 + .22 * sin(uT * 11. + position.x * .17 + position.y * .11));
  gl_Position = aGlow < .002 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv;
  vR = aHeat;
  float s = uSz * uSig * max(aSize, 1.) * uPx / max(1., -mv.z);
  // Warp boost only enlarges sparks that would shrink to specks; near ones keep their size so the close ✻ doesn't bloat into a white blob
  s *= 1. + uBoost * (1.-smoothstep(3.,11.,s));
  // As ✻ is stretched into threads its sparks pile onto one spot below the 2.5 px floor: dim those so the head glows instead of burning to a white ball
  vG *= mix(1., .3 + .7 * smoothstep(.6, 2.5, s), uSub);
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
varying float vG, vR, vL; varying vec2 vD;
void main(){
  vec2 p = gl_PointCoord * 2. - 1.;
  float r2 = dot(p, p) * vL * vL, tl = 0.;
  if (vL > 1.) { float al = dot(p, vD), ac = (p.x * vD.y - p.y * vD.x) * vL; tl = al > 0. ? exp(-ac * ac * 5.) * pow(1. - min(al, 1.), 1.4) * smoothstep(0., .5 / vL, al) : 0.; }
  if (r2 > 1. && tl <= .002) discard;
  r2 = min(r2, 1.);
  float core = exp(-r2 * 18.), halo = exp(-r2 * 4.) * (1. - r2);
  vec3 c = vec3(1., .58, .22) * halo * .9 + vec3(1., .8, .48) * core * 2.6 + vec3(1., .72, .4) * tl * .4 * uTail;
  // Near the black hole: time slows and light redshifts
  c = mix(c, vec3(1., .2, .06) * (halo * .9 + core * 1.7), uRed * vR);
  gl_FragColor = vec4(c * vG, 1.);
}`;
