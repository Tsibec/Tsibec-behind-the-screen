// Sky shaders: sunrise cloud sea. Same world coords as sea (CSS pixels, sea surface y=uYs)
// Volumetric cloud slab: flat base, height-mapped tops carved by 3D noise into cauliflower billows; single half-res raymarch outputting (in-scattered light, transmittance)
import { SEA_BASE } from './sea-glsl.js';

export const CLOUD_BASE = `
uniform sampler2D uMenT; uniform mat3 uMenB; uniform vec4 uMen; uniform vec2 uMenL; uniform vec2 uMenP[3];
uniform vec4 uStorm;
uniform vec2 uBurst;   // the baked storm: how much of it there is, and how far it has been torn open round the sun (0..1)
uniform float uAfter;
uniform sampler2D uNoiseRG; uniform float uCloudK; uniform float uCloudT; uniform vec2 uAsc; uniform float uIn;
// Climbing at the light (12.56–13.1): uRush tints and sharpens the cloud interior, uSunIn grows the sun's glow and beams ahead,
// uTear is the angular radius of the hole ripped in the cloud around the sun, uTearE its gold edge
uniform float uRush; uniform float uSunIn; uniform float uTear; uniform float uTearE; uniform float uTearK;
const float CBASE = 2300., CTOP = 2050.;
const vec3 SUNCL = vec3(1., .64, .4);
// 3D value noise: 256 random LUT where G is R shifted by (37, 239), fetching two adjacent Z slices in one tap
float n3(vec3 x){
  vec3 p = floor(x), f = fract(x);
  f = f * f * (3. - 2. * f);
  vec2 uv = p.xy + vec2(37., 239.) * p.z + f.xy;
  vec2 s = textureLod(uNoiseRG, (uv + .5) / 256., 0.).rg;
  return mix(s.x, s.y, f.z);
}
float fbm2(vec3 p){ return n3(p) * .66 + n3(p * 2.03 + 11.7) * .34; }
// Drop fine billow detail at distance: as k goes 1→0, replace last two octaves with their mean to halve texture fetches;
// k above 1 (close to the camera) adds a fifth, zero-mean octave of small cauliflower bumps
float fbmL(vec3 p, float k){
  float v = n3(p) * .43 + n3(p * 2.03 + 11.7) * .27, k1 = min(k, 1.), k2 = k - 1.;
  v += k1 > .01 ? mix(.15, n3(p * 4.11 + 3.1) * .19 + n3(p * 8.27 + 7.9) * .11, k1) : .15;
  return k2 > .01 ? v + (n3(p * 16.7 + 5.3) - .5) * .10 * k2 : v;
}
float fbm4(vec3 p){ return fbmL(p, 1.); }
// Billows for the parting cloud: every octave turned, so the lattice underneath never shows as squares; rounded lumps, not threads
float puffs(vec2 p, float z){
  const mat2 TURN = mat2(.737,.676,-.676,.737); float v = 0., a = .5, w = 0.;
  for (int j=0;j<5;j++) { float n = n3(vec3(p, z+float(j)*5.3)); v += a*(j==0 ? n : 1.-abs(2.*n-1.)*.9); w += a; a *= .54; p = TURN*p*2.07+vec2(3.7,1.3)+.35*(n-.5); }
  return v/w;
}
// A knock lands on the cloud sea (uHit: where on it, seconds since): it dents there, and a swell runs out over the tops
uniform vec4 uHit;
float hitAt(vec2 xz){
  float d = length(xz - uHit.xy), a = uHit.z, x = (d - 500. - 1900. * a) / (560. + 330. * a);
  return (exp(-x * x) * .15 - exp(-(x + 1.4) * (x + 1.4)) * .15 - exp(-d * d / 640000.) * .26 * exp(-a * 2.2)) * smoothstep(0., .2, a) * exp(-a * .6) * (1. - smoothstep(2.3, 3.1, a));
}
// Coverage: large cloud decks + medium undulation; guaranteed cloud along the camera's ascent column
float covAt(vec2 xz){
  // Sample a 2D slice via 3D noise: raw 8-bit texture directly as height would cause stair-stepping
  float a = n3(vec3(xz / 7000., .5)) * .6 + n3(vec3(xz / 2600., 7.5)) * .28 + n3(vec3(xz / 1100., 3.5)) * .12;
  float c = smoothstep(.36, .64, a);
  float dA = length(xz - uAsc);
  c = max(c, .92 * smoothstep(1500., 600., dA));
  // Keep only the overhead patch while below (avoiding overcast sky from the sea); expand to full cloud sea once inside
  c = mix(c,max(c,.82),uStorm.y);
  // The updraft opens onto a lower stretch of the deck. Let the
  // camera see several crests in depth instead of slicing one vertically.
  // The storm sits over a lower, continuous deck. Through breaks
  // between towers the rays should meet cloud, never the flat horizon fill.
  float deck=uCloudT*smoothstep(6.8,10.2,uStorm.x);
  c=mix(c,.705+.295*c,deck);
  c *= 1.-.34*uCloudT*(1.-smoothstep(1170.,2400.,cameraPosition.y-uYs-CBASE));
  c *= mix(smoothstep(3200., 1600., dA), 1., max(uCloudT,uStorm.y));
  return uHit.z > 0. ? c + hitAt(xz) : c;
}
// Cloud top height above base
float topAt(float c){ return 180. + 1500. * pow(c, 1.4); }
// Stratocumulus cells on the underside: pouches hang down with thinner seams between (only seen looking up from below)
float cellAt(vec3 p){ return p.y - uYs - CBASE < 900. ? n3(vec3(p.xz / 420., 1.7)) * .5 + n3(vec3(p.xz / 160., 4.2)) * .28 + n3(vec3(p.xz / 62., 2.9)) * .14 + n3(vec3(p.xz / 24., 6.6)) * .08 : .5; }
// Coarse cells for skipping through empty air below the base: fine octaves at their mean, so the true surface is within ±50
float cellLo(vec3 p){ return n3(vec3(p.xz / 420., 1.7)) * .5 + n3(vec3(p.xz / 160., 4.2)) * .28 + .11; }
float dnAt(float h, float bil, float cv){ return (bil - .5) * 260. + (cv - .5) * 440. * smoothstep(900., 600., h); }
// Cloud SDF: flat base to undulating top, displaced by billow noise; returns depth inside surface (÷90, >1 is solid)
// Soften distant edges to prevent half-res shimmering. cv = base cell relief (.5 = none)
float rawC(vec3 p, float c, float bil, float soft, float cv){
  float h = p.y - uYs - CBASE;
  return min((topAt(c) - h + (bil - .5) * 900.) / soft, (h + dnAt(h, bil, cv)) / 70.);
}
float rawD(vec3 p, float c, float bil, float soft){ return rawC(p, c, bil, soft, cellAt(p)); }
float denAt(vec3 p, float c, float bil){ return clamp(rawC(p, c, bil, 90., .5), 0., 1.) * smoothstep(.04, .22, c) * uCloudK; }
// Climb interior: vertically stretched puffs whip past with hazy gaps between them (contrast rises with uIn)
float wispW(vec3 p){
  p += uStorm.z*vec3(97.,-21.,-35.)*(uStorm.x-5.);
  float n = n3(p / vec3(210., 900., 210.) + vec3(0., uSeaT * .05, 0.)) * .58 + n3(p / vec3(80., 320., 80.) + vec3(5.1, 1.3, 0.)) * .28 + n3(p / vec3(30., 130., 30.) + vec3(2.3, 8.1, 0.)) * .14;
  return smoothstep(mix(mix(.28, .4, uIn), .47, uRush), mix(mix(.72, .64, uIn), .55, uRush), n);
}
float wispK(float d){ return max(smoothstep(2., 6., d), smoothstep(.8, 2.5, d) * uIn); }
float wispDen(float W){ float lo = mix(mix(.12, .07, uIn), .035, uRush); return lo + (1. - lo) * W; }
// Polar angle around the sun direction, scaled so one turn is one 256-texel period of the noise (seamless)
float sunPhi(vec3 rd){ vec3 e1 = normalize(cross(uSunA, vec3(0., 1., 0.))), e2 = cross(e1, uSunA); return atan(dot(rd, e2), dot(rd, e1)) * 40.7437; }
// Ragged radius of the tear: wobbles with the angle around the sun
float tearR(float ph){
  float a = ph/40.7437;
  vec2 rim = vec2(cos(a),sin(a));
  return uTear*(1.+.35*(n3(vec3(rim*4.,3.7))-.5)+.09*(n3(vec3(rim*13.,8.1))-.5));
}
// 1 where the cloud is ripped away: inside the ragged radius, and only cloud above the camera (the layer it is climbing through),
// so once the camera is out on top the cloud sea below is never touched; uTearK lets the cloud top just below the camera grow back in over .09 s instead of popping back
float tearK(vec3 p, float a, float R){
  // A sloping, wind-eroded opening, shared by the cloud and bird passes.
  vec3 d = p-cameraPosition;
  float ridge = (fbm2(p/vec3(460.,690.,290.))-.5)*430.;
  float height = d.y + ridge + .13*d.x + .08*d.z;
  return (1.-smoothstep(R*.18,R*1.64,a))*smoothstep(-390.,-42.,height)*uTearK;
}
// Loose vapour above the opaque deck. Apply the same foreground extinction to birds and sky.
vec4 crestMist(vec3 rd, float dist){
  float h = cameraPosition.y - uYs - CBASE;
  float layer = smoothstep(760., 1060., h) * (1. - smoothstep(1040., 2150., h));
  if (layer <= 0.) return vec4(0., 0., 0., 1.);
  vec3 q = (cameraPosition + 480. * rd) / vec3(360., 680., 360.);
  // Wind drives streaks at different heights across the emerging sun.
  // A close rag crosses the birds before they clear the last crest.
  vec3 wind = vec3(-.92,0.,.37)*uSeaT;
  vec3 gust = (cameraPosition+rd*236.)/vec3(185.,78.,260.)+wind;
  float folds = fbm2(gust*.42);
  float vapour = fbm2(q+wind*.24);
  float veil = smoothstep(.32,.84,.36*folds+.64*fbm2(gust+folds));
  float column = (.13+.59*smoothstep(.22,.82,vapour))*(1.-exp(-dist/480.))
    + .84*veil*(1.-exp(-dist/177.));
  float tr = exp(-layer*column);
  float mu = max(dot(rd, uSunA), 0.);
  vec3 light = vec3(.24, .22, .28) + vec3(1., .62, .32) * (.55 * pow(mu, 5.) + .85 * pow(mu, 30.));
  return vec4((1. - tr) * light, tr);
}
// Ambient sky: cloud underside receives warm sea bounce and horizon fill; grades up into blue-violet zenith light
// Above it, the hollows are lit by the blue overhead alone
vec3 ambAt(float hk){ return mix(mix(vec3(.075, .065, .1), vec3(.11, .12, .22), hk), mix(vec3(.018, .026, .062), vec3(.062, .082, .175), hk), uCloudT); }
// Inside the cloud: light pours down from the top (grey low, warm white near the top). Puffs are lit from above and shade
// what hangs below them; in the haze between puffs the light falls as vertical beams
vec3 inLight(vec3 p, float top, float h, float W){
  if (uIn < .001 || uStorm.y >= 1.) return vec3(0.);
  float up = exp(-max(top - h, 0.) / 650.);
  float sh = exp(-2.2 * wispW(p + vec3(0., 200., 0.)));
  float bm = smoothstep(.45, .8, n3(vec3(p.xz / 140., 5.3)));
  vec3 lc = mix(vec3(.66, .66, .74), vec3(1., .86, .7), up) * uIn * (.45 + .45 * up);
  return lc * ((.35 + .65 * sh) * (1. - .45 * W) + 1.5 * bm * sh * (1. - W) * (1. - .5 * up));
}
// Fill light deep in the cloud (sky occlusion fully closed) — shared by the march and by birds seen through cloud
vec3 deepS(vec3 p, float top, float h, float W){ return ambAt(clamp(h / max(top, 1.), 0., 1.)) * .6 + inLight(p, top, h, W); }
float cloudDen(vec3 p){
  float c = covAt(p.xz), d = rawD(p, c, fbm4(p / 900.), 90.);
  return clamp(d, 0., 1.) * smoothstep(.04, .22, c) * uCloudK * mix(1., wispDen(wispW(p)), wispK(d));
}
`;

// Half-res pass: raymarch from camera through the cloud slab to accumulate scattering
export const CLOUD_FS = SEA_BASE + CLOUD_BASE + `
// How much the three stand in the way at v (tangent plane of the view at the flash), and how much their eyes let through; soft 0..1 goes from a clean edge to a blurred one
// A piece of the baked storm, in its own units; box: left, bottom, size; cell: its place in the sheet. soft > 0 fades its border, 0 carries the edge on
uniform sampler2D uStormT, uStormC, uCeilT; uniform vec4 uPoke[3];
vec4 cumulus(vec2 p, vec4 box, vec4 cell, float soft){
  vec2 u = (p-box.xy)/box.zw, in_ = min(u,1.-u); float k = 1.;
  if (soft > 0.) { if (min(in_.x,in_.y) <= 0.) return vec4(0.); k = smoothstep(0.,soft,in_.x)*smoothstep(0.,soft,in_.y); }
  if (soft <= 0.) { vec2 o_ = max(abs(u-.5)-.47,0.); float w_ = smoothstep(0.,.10,max(o_.x,o_.y)); if (w_ > 0.) u += w_*vec2(.10,.17)*(vec2(n3(vec3(p*1.7,3.)),n3(vec3(p*1.7,8.)))-.5)*2.;   // bent out there, so the fold does not read as a mirror
    vec2 m = 34./cell.zw, t = (u-m)/(1.-2.*m); u = m+(1.-2.*m)*(1.-abs(1.-mod(abs(t),2.))); }   // the bank folds back on itself past its border
  vec2 px = clamp(vec2(cell.x+u.x*cell.z,cell.y+(1.-u.y)*cell.w),cell.xy+(soft>0. ? 2. : 34.),cell.xy+cell.zw-(soft>0. ? 2. : 34.)), at = vec2(px.x/3168.,1.-px.y/1100.);
  vec3 c = texture2D(uStormT,at).rgb; return vec4(c*c*1.2,texture2D(uStormC,at).r)*k;
}
vec2 menAt(vec2 v, float soft){
  vec2 k = vec2(0.);
  for (int i=0;i<3;i++) {
    vec2 u = (v-uMenP[i])/uMen.x/vec2(18.,13.)+.5;
    if (min(min(u.x,u.y),min(1.-u.x,1.-u.y)) <= 0.) continue;
    vec3 m = texture2D(uMenT,vec2((u.x+float(i))/3.,u.y)).rgb;
    k = max(k,vec2(mix(m.r,m.g,min(soft,1.)),m.b));
  }
  return k;
}
uniform vec2 uCRes;
float hg(float mu, float g){ float g2 = g * g; return (1. - g2) / pow(1. + g2 - 2. * g * mu, 1.5); }
void main(){
  vec2 ndc = gl_FragCoord.xy / uCRes * 2. - 1.;
  vec3 rd = rayDir(ndc), ro = cameraPosition;
  float yb = uYs + CBASE, yt = yb + CTOP, t0 = 0., t1 = 70000.;
  // Include the underside of the descending shelf in the march.
  float floorY = yb - uStorm.y*325.;
  vec4 outc = vec4(0., 0., 0., 1.);
  bool hit = true;
  if (rd.y > 1e-4) { if (ro.y > yt) hit = false; t0 = max(0., (floorY - ro.y) / rd.y); t1 = min(t1, (yt - ro.y) / rd.y); }
  else if (rd.y < -1e-4) { if (ro.y < floorY) hit = false; t0 = max(0., (yt - ro.y) / rd.y); t1 = min(t1, (floorY - ro.y) / rd.y); }
  else if (ro.y < floorY || ro.y > yt) hit = false;
  vec3 acc = vec3(0.);
  float T = 1.;
  if (uBurst.x > .999 && uBurst.y <= 0.) hit = false;   // the baked storm covers the whole frame: nothing behind it to march through
  if (hit && t1 > t0) {
    float mu = dot(rd, uSunA);
    // Dual-lobe phase: forward-scattering silver lining toward the sun plus slight backscatter
    float ph = min(mix(hg(mu, .5), hg(mu, -.15), .3), 3.2);
    // Sharp forward lobe for the direct sun only: sun-facing cloud tops near the sun's direction flare into gold rims
    float phR = min(.26 * hg(mu, .85), 1.6);
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    // Climbing at the light: angle to the sun, beams fanning out from it, ragged tear radius along this ray
    float a0 = acos(clamp(mu, -1., 1.)), ph0 = uRush > 0. || uTear > 0. ? sunPhi(rd) : 0.;
    float bm0 = uSunIn > 0. ? .34 + .42 * smoothstep(.34, .8, n3(vec3(10. * cos(ph0 / 40.7437), 10. * sin(ph0 / 40.7437), uSeaT * .35))) : 0.;
    float R0 = uTear > 0. ? tearR(ph0) : 0.;
    vec3 tint = mix(vec3(.3, .24, .48), vec3(1.2, 1., .8), smoothstep(.3, .985, mu));
    float t = t0, outN = 0., lastOut = t0;
    bool inside = false;
    vec3 hzD = normalize(vec3(rd.x, max(rd.y, .015), rd.z)), haze = clearSky(hzD, skyScatter(hzD));
    // Seen from below, near enough to matter: the baked ceiling of hanging pouches, raked by the low sun (ceiling.c)
    vec3 ceil_ = vec3(0.); float ceilK = 0.;
    if (ro.y < yb && rd.y > .02) {
      float tb = (yb + 30. - ro.y) / rd.y;
      if (tb < 11000.) {
        vec2 az = normalize(uSunA.xz), w2 = (ro + rd * tb).xz - vec2(0., -1500.);
        // The bake repeats mirrored; where it folds over, a straight dark band ran away from the lens. Bent like this the fold is one more crease in the cloud
        w2 += 620. * (vec2(n3(vec3(w2 / 1900., 21.)), n3(vec3(w2.yx / 2100., 27.))) - .5) + 130. * (vec2(n3(vec3(w2 / 520., 33.)), n3(vec3(w2.yx / 560., 39.))) - .5);
        vec2 u = vec2(dot(w2, vec2(-az.y, az.x)), dot(w2, az)) / 4500. + vec2(.76, .3);
        u = 1. - abs(1. - 2. * fract(u * .5));
        vec3 L = texture2D(uCeilT, u).rgb; L *= L;
        // Close overhead the same relief again, three times finer, on the backs of the big pouches
        float close_ = 1. - smoothstep(500., 2700., tb);
        if (close_ > 0.) {
          vec2 f = 1. - abs(1. - 2. * fract((mat2(.94, .34, -.34, .94) * vec2(dot(w2, vec2(-az.y, az.x)), dot(w2, az)) / 1350. + .17) * .5));
          vec3 F = texture2D(uCeilT, f).rgb; F *= F;
          L = mix(L, L * (.42 + 1.25 * F) + .10 * F, close_);
        }
        float toward = smoothstep(-.35, .95, mu);
        ceil_ = vec3(1.42, .56, .23) * L.r * (.45 + .65 * L.r) * (.26 + .95 * toward) + vec3(.092, .078, .128) * L.g * (.25 + L.g) + vec3(.10, .035, .06) * L.b * L.b;
        ceilK = .96 * (1. - smoothstep(5600., 11000., tb));
      }
    }
    for (int i = 0; i < 110; i++) {
      if (t >= t1 || T < .015) break;
      vec3 p = ro + rd * t;
      // Larger steps inside the cloud where visibility is short and camera moves fast
      float dtc = 50. + t * .055, dtf = (14. + t * .012) * (1. + 2. * uIn);
      float soft = mix(mix(48. + t * .023,37. + t*.016,uCloudT),90. + t * .02,uIn);
      float lod = 2. - smoothstep(7000.+4400.*uCloudT,14000.+8000.*uCloudT,t)
        - smoothstep(1500.+2850.*uCloudT,4000.+4200.*uCloudT,t);
      float c = covAt(p.xz), h = p.y - yb, top = topAt(c);
      if (!inside) {
        if (c < .03) { lastOut = t; t += dtc * 3.; continue; }
        // Well above cloud tops: skip down in one large step
        float gap = h - top - 470.;
        if (gap > 0. && rd.y < 0.) { lastOut = t; t += max(dtc, gap / max(-rd.y, .12) * .8); continue; }
        // Outside cloud: sphere-trace by signed height (×.6 avoids overshooting gentle billows, which causes hit/miss stippling across pixels)
        float bil = fbmL(p / 900., lod), g = min(top - h + (bil - .5) * 900., h + dnAt(h, bil, h < -420. ? 1. : cellLo(p)) + 50. * smoothstep(900., 600., h));
        // Jitter distant step lengths per pixel: breaks synchronized missed-billow banding into fine noise that blurs out
        if (g <= 0.) { lastOut = t; t += clamp(-g * .6, dtf, dtc) * mix(1., .7 + .6 * jit, smoothstep(4000., 12000., t)); continue; }
        // On coarse hit: bisect back to the surface before fine marching so cloud edges stay smooth
        float ta = lastOut, tb = t;
        for (int k = 0; k < 7; k++) {
          float tm = (ta + tb) * .5;
          vec3 pm = ro + rd * tm;
          if (rawD(pm, covAt(pm.xz), fbmL(pm / 900., lod), soft) > 0.) tb = tm; else ta = tm;
        }
        t = ta + dtf * .3;
        inside = true; outN = 0.;
        continue;
      }
      float bil = fbmL(p / 900., lod), cv = cellAt(p), dn = dnAt(h, bil, cv);
      float d = min((top - h + (bil - .5) * 900.) / soft, (h + dn) / 70.), den = clamp(d, 0., 1.) * smoothstep(.04, .22, c) * uCloudK;
      if (den < .002) { t += dtf; outN += 1.; if (outN > 8.) { inside = false; lastOut = t - dtf; } continue; }
      outN = 0.;
      // ...and their skin is pebbled all the way down to a few metres
      if (uCloudT > 0. && uIn < 1. && t < 5200. && den < 1.) den = clamp(den + uCloudT * (1. - uIn) * (1. - smoothstep(2200., 5200., t)) * 1.5 * (n3(p / 27. + 2.7 * bil) * .62 + n3(p / 12.3 + 5.1) * .38 - .56) * (1. - den), 0., 1.);
      float wk = wispK(d), W = wk > 0. || uIn > 0. ? wispW(p) : .5;
      den *= mix(1., wispDen(W), wk);
      float tk = uTear > 0. ? tearK(p, a0, R0 * (.45 + bil * 1.08)) : 0.;
      den *= 1. - tk;
      float hk = clamp(h / max(top, 1.), 0., 1.);
      // Deep inside (>540) no direct sun survives: skip the sun and sky-occlusion taps
      float Tl = 0., Tm = 0., occ = .27;
      if (d < 6.) {
        // 4-tap sun transmittance: 3 near taps with billow detail, 1 far tap using macro coverage (long shadows from low sun)
        vec3 q1 = p + uSunA * 70., q2 = p + uSunA * 220., q3 = p + uSunA * 650., q4 = p + uSunA * 1700.;
        float od = (denAt(q1, c, fbmL(q1 / 900., lod)) * 70. + denAt(q2, c, fbm2(q2 / 900.)) * 150.) * .02
          + (denAt(q3, covAt(q3.xz), .5) * 430. + denAt(q4, covAt(q4.xz), .5) * 1050.) * .011;
        Tl = exp(-od); Tm = exp(-od * .28);
        // Overhead sky occlusion: crevices beneath cloud mass darken to define billow form
        vec3 pu = p + vec3(0., 160., 0.);
        occ = exp(-clamp(rawC(pu, c, fbm2(pu / 900.), 90., .5), 0., 1.) * 1.3);
      }
      // A broad, less directional bounce fills the shadow below each sunlit crest.
      float crest = smoothstep(300., 1000., h);
      float relief = clamp(.5 + (bil - .5) * 2.4, 0., 1.);
      vec3 amb = ambAt(hk) * (.45 + .55 * occ) * mix(1., .56 + .65 * relief, crest);
      vec3 direct = SUNCL * (Tl * ph + .32 * Tm * mix(1., ph, .16)) + vec3(1., .5, .22) * Tl * phR;
      vec3 S = direct * (.3 + .7 * hk) * (1. - .32 * crest - .48 * uIn) + amb;
      // Resolve sunlight and small self-shadows in world space.
      // Fade before these folds get smaller than a march step.
      if (uCloudT > 0. && h > 300. && t < 19500.) {
        float level = uCloudT*smoothstep(300.,570.,h)*(1.-smoothstep(6300.,19500.,t));
        vec3 q = p / vec3(132.,93.,137.) + .82*bil;
        float fold = fbm2(q);
        float lee = fbm2(q+.48*uSunA);
        float flecks = n3(3.15*q+fold*1.18);
        float fringe = clamp(1.+2.24*(fold-lee)+1.23*(fold-.5)+.72*(flecks-.5),.14,2.23);
        // Low, indirect light in the lee. On the sunward side of
        // each updraft a much smaller amount of water catches full sun.
        float lip = smoothstep(.05,.38,fold-lee+.25*(flecks-.5));
        vec3 shadow = vec3(.53,.64,.84)+.46*occ;
        S = mix(S,S*fringe*mix(shadow,vec3(1.),Tm)+SUNCL*lip*Tl*.18,level);
      }
      // Underside: pouches are lit by the sunlit sea, warm on the faces turned toward the sun's glitter, cool violet on the far sides;
      // the seams between them sink into shadow. Normal from the relief gradient (only near the bottom surface)
      float bot = exp(-max(h + dn, 0.) / 110.) * smoothstep(900., 500., h);
      if (bot > .15) {
        float cs = smoothstep(.27, .74, cv+.53*(fbm2(p/164.+bil)-.5));
        float gs = (dnAt(h, bil, cellAt(p + normalize(vec3(uSunA.x, 0., uSunA.z)) * 50.)) - dn) / 50.;
        // n = (-∇dn, -1) normalized, light = sun-side horizontal ×1.4 + down; only the slope toward the sun side is sampled
        float kd = pow(clamp((1. - 1.4 * gs) / (sqrt(1. + gs * gs) * 1.72) * .6 + .4, 0., 1.), 1.6);
        S += (vec3(.46, .26, .2) * kd + vec3(.05, .05, .085) * (1. - kd)) * (.45 + .55 * cs) * (bot - .15) * 1.18;
        if (ceilK > 0.) S = mix(S, ceil_, ceilK * smoothstep(.15, .5, bot));
      }
      S += inLight(p, top, h, W);
      if (uHit.z > 0.) { float kw = hitAt(p.xz); S = S * (1. + 2.4 * kw) + vec3(1., .56, .24) * smoothstep(.02, .12, kw) * .5 * hk * hk; }
      if (uRush > 0.) {
        // Dark violet away from the light, warm toward it; the sun's disc swells ahead with beams through the gaps,
        // and when the cloud tears, its ragged edge burns gold
        S *= mix(vec3(1.), tint, uRush);
        S += vec3(1., .8, .56) * uSunIn * (2.2 * exp(-a0 * a0 / .009) + 1. * exp(-a0 / .3) * bm0) * (1. - .7 * W);
        if (uTear > 0.) S += vec3(1., .55, .2) * uTearE * .37 * exp(-pow(abs(a0 - R0) / (.025 + .21 * R0), 2.)) * step(R0 * .78, a0) * smoothstep(cameraPosition.y - 300., cameraPosition.y - 60., p.y);
      }
      // Out in the open: thick gold where the sun gets through, and nothing in between
      if (uCloudT > 0.) S = mix(S, S * mix(vec3(.62, .66, .84), vec3(1.42, 1.13, .80), smoothstep(.06, .62, Tl + .35 * Tm)), uCloudT * (1. - uIn));
      S = mix(S, haze, 1. - exp(-t / mix(18100., 30000., uCloudT)));
      if (uStorm.y > 0.) {
        float under = 1.-smoothstep(0.,360.,h);
        vec3 cold = vec3(.037,.061,.096)*(.43+.74*relief+.41*occ);
        cold += (S*vec3(.23,.29,.36)+.025)*under;
        S = mix(S,cold,uStorm.y);
      }
      // Up on the open deck the tops nearest the lens are packed tighter, or they looked out of focus next to the far ones
      float a = 1. - exp(-den * dtf * .011 * (1. + 2.1 * uCloudT * (1. - uIn) * (1. - smoothstep(1800., 7000., t))));
      acc += T * a * S;
      T *= 1. - a;
      t += dtf;
    }
  }
  // The undersides catch the same red light
  if (uCloudT < .5) acc = mix(acc, redden(acc, 0.), .7);
  // Looking down from above: blend residual transmittance into distant horizon cloud sea (faded into haze) to avoid a hard cutoff
  if (uCloudT > .5 && ro.y > yb && rd.y < 0. && T > 0.) {
    vec3 fd = normalize(vec3(rd.x, .004, rd.z)), far = clearSky(fd, skyScatter(fd));
    acc += T * mix(far, far * .55 + SUNCL * .12, smoothstep(-.02, -.25, rd.y));
    T = 0.;
  }
  // High-altitude cirrus layer: stretched wisps tinted rose-gold toward the sun
  if (uCloudK > 0. && rd.y > .02 && T > .02) {
    float tc = (uYs + 9000. - ro.y) / rd.y;
    if (tc > 0.) {
      vec2 xz = (ro + rd * tc).xz;
      vec2 uv = vec2(xz.x * .866 + xz.y * .5, -xz.x * .5 + xz.y * .866);
      float n = texture2D(uNoise, uv / vec2(52000., 9000.) + vec2(.1, .6)).a * .7 + texture2D(uNoise, uv / vec2(15000., 3100.)).g * .3;
      float a = smoothstep(.52, .8, n) * .38 * smoothstep(.25, .6, texture2D(uNoise, uv / 40000. + .4).g) * exp(-tc / 60000.) * uCloudK;
      float mu = max(dot(rd, uSunA), 0.);
      vec3 cc = mix(vec3(.5, .3, .42), vec3(1., .62, .42), pow(mu, 3.)) * (.55 + 1.4 * pow(mu, 12.));
      acc += T * a * cc;
      T *= 1. - a;
    }
  }
  vec4 mist = crestMist(rd, 70000.);
  acc = mist.rgb + mist.a*acc;
  T *= mist.a;
  if (max(uStorm.y,uBurst.x) > 0.) {
    // A scud layer shears sideways below the shelf. Closer rags
    // overtake the soft bank behind them as the camera climbs.
    vec3 drift = vec3(112.,-35.,-54.)*(uStorm.x-5.);
    vec3 puff = (ro+rd*575.+.54*drift)/vec3(448.,284.,435.);
    float roll = fbmL(puff*1.64,2.);
    vec3 nearQ = (ro+rd*215.+drift)/vec3(191.,92.,268.);
    float filaments = fbm4(nearQ*vec3(8.4,10.,9.8)+roll*.49);
    // Independent layers of vapour cross the light at different depths.
    // Keep their coordinates independent to avoid contour bands.
    float middle = fbmL((ro+rd*363.+.72*drift)/vec3(94.,70.,124.),2.);
    float lace = .62*fbmL(nearQ*1.83+.28*roll,2.)+.38*middle;
    lace += .15*(filaments-.5);
    float shadow = smoothstep(.35,.66,.77*lace+.23*filaments);
    float bank = smoothstep(.29,.73,.65*roll+.35*lace);
    // The storm itself is baked (go/behind-notes/render/storm.c) as three lights that are turned up and down here: fire in the rift, sky, bolt.
    // A bank with a rift through it stands far ahead; towers of the same cloud go by on both sides as the lens climbs
    float opening = smoothstep(1.,3.1,uStorm.x)*(1.-smoothstep(6.9,9.2,uStorm.x));
    // It closes over the light just before the flash
    opening *= 1.-.88*smoothstep(3.98,5.0,uStorm.x)*(1.-smoothstep(5.29,6.32,uStorm.x));
    float ahead_ = max(.15,dot(rd,uMenB[2]));
    vec2 sv = vec2(dot(rd,uMenB[0]),dot(rd,uMenB[1]))/ahead_;
    // Out of the storm we break through its wall: everything in the frame is pushed aside from where the sun stands, and rushes past the edges
    vec2 sv0 = sv, sunV = vec2(dot(uSunA,uMenB[0]),dot(uSunA,uMenB[1]))/max(.2,dot(uSunA,uMenB[2])); float hole = 0., past = 1.;
    if (uBurst.y > 0.) {
      vec2 e_ = sv-sunV; float re = length(e_), ae = atan(e_.y,e_.x), k_ = uBurst.y, b_ = n3(vec3(2.3*cos(ae),2.3*sin(ae),4.));
      hole = (.20*k_+1.75*k_*k_)*(.72+.56*b_); past = max(0.,re-hole*exp(-max(re-hole,0.)/(1.1+.9*hole)));
      sv = sunV+e_*((past+.55*min(hole,re))/max(re,1e-3));
    }
    float boltK = uStorm.w*(1.+.6*uMen.z);
    // Knock on the storm and it goes off right there: two strokes inside the cloud, the nearest billows brightest. Slow to fade and capped, so a hurried finger cannot make it strobe
    float struck = 0.;
    for (int i=0;i<3;i++) { vec4 k = uPoke[i]; if (k.z<0.) continue; float l = length((ndc-k.xy)*vec2(k.w,1.)), a = k.z;
      struck += (exp(-a*6.)+smoothstep(.24,.29,a)*.6*exp(-(a-.26)*3.6))*smoothstep(0.,.05,a)*(1.2*exp(-l*l*1.7)+.22); }
    struck = min(struck,1.); boltK += struck*1.75; float hush_ = 1.-.62*struck;
    vec3 fireC = vec3(1.42,.50,.155)*opening*(1.-.9*uMen.z)*hush_, airC = vec3(.026,.046,.088)*(1.+.5*boltK), boltC = vec3(.50,.72,1.25)*boltK*1.7;
    // Past the rift, the burning sky they left behind
    float far_ = length(sv-vec2(.36,.24));
    float streaks = fbmL(vec3(sv.x*1.3-sv.y*.8+3.,(sv.y+.35*sv.x)*5.2,1.7+.03*uStorm.x),2.);
    vec3 beyond = mix(vec3(.62,.15,.10),vec3(1.32,.74,.35),clamp(1.12-1.15*far_+.9*(streaks-.5),0.,1.))*(.10+.90*opening)*mix(vec3(1.02,.74,1.75),vec3(1.),smoothstep(.12,.85,opening))*(1.-.9*uMen.z)*hush_;   // half-lit it is rose, not a dim yellow gone olive
    // ...with the same burning rows of cloud in it, seen small through the gap
    { float gx = sqrt((sv.x+.24)*(sv.x+.24)+.03)-.60, gy = sv.y+.55*max(0.,-.24-sv.x);   // turned back at the left, where that sheet has a bare patch and the sky was one flat coral
      vec2 gv = vec2(.525+gx*.155,pow(clamp((.66+(gy-.24)*.52+.004*uStorm.x)/1.4835,.03,1.),.8)); vec3 G = texture2D(uGlowT,gv).rgb; G.rg *= G.rg;
      vec3 rose = mix(vec3(.20,.085,.105),vec3(.52,.25,.19),clamp(1.1-.9*far_,0.,1.))*(.25+.75*opening)*(1.-.9*uMen.z)*hush_;
      beyond *= .72+.56*streaks*smoothstep(-.1,-.9,sv.x)+.28*smoothstep(-.9,-.1,sv.x); beyond = mix(beyond, rose*(.40+.65*G.g)+beyond*G.r*1.9, G.b*.88); }
    vec3 body_ = beyond + boltC*.10; float c_ = 0.;
    { // the bank
      float dep = .98-.034*(uStorm.x-2.);
      vec4 c = cumulus((sv-vec2(.02,.03))*dep+vec2(.0,.02), vec4(-2.4,-1.1,4.8,2.2), vec4(0.,0.,2400.,1100.), 0.);
      body_ = body_*(1.-c.a)+c.r*c.r*fireC*1.7+c.r*fireC*.28+c.g*c.g*airC*1.5+c.b*boltC;
      body_ = mix(body_, airC*.9+fireC*.05, .13*c.a); c_ = c.g*c.a;
    }
    for (int i=0;i<5;i++) {
      // where it stands, how far, when it reaches us, how big; every other one mirrored so its lit side faces the rift
      vec4 K = i==0 ? vec4(-1.05,-.30,4.6,1.30) : i==1 ? vec4(1.50,-.55,5.3,1.25) : i==2 ? vec4(-.62,-.62,6.9,1.0) : i==3 ? vec4(.95,-.72,7.9,1.15) : vec4(-1.55,-.28,8.9,1.3);
      float z = (K.z-uStorm.x)*.42; if (z<.10 || z>1.75) continue;
      vec2 p = sv*z-K.xy*vec2(uCRes.x<uCRes.y ? .55 : 1.,1.); p /= K.w; if (K.x>0.) p.x = -p.x;
      vec4 c = cumulus(p, vec4(-.62,-.75,1.24,1.5), vec4(2400.,0.,768.,930.), .06);
      c *= smoothstep(1.75,1.35,z)*smoothstep(.10,.34,z);
      float haze = .30*smoothstep(.5,1.7,z);
      vec3 t_ = c.r*c.r*fireC*.95+c.r*fireC*.1+c.g*c.g*airC*(1.3-.5*smoothstep(1.,.2,z))+c.b*boltC*.8;
      body_ = body_*(1.-c.a)+mix(t_, (airC*.9+fireC*.06)*c.a, haze);
    }
    // Thin scud at the lens
    float tr = exp(-uStorm.y*(.02+.34*bank*bank)-uStorm.z*(.04+.30*lace*lace));
    vec3 fog = (airC*1.5+vec3(.03,.035,.045))*(.3+.9*lace)*(.67+.59*shadow)+fireC*.07*lace;
    // Out of the storm: the cloud thins and parts from the sun outward. Where it is thin the light soaks through it, where it is thick it stays slate, and loose rags of it blow past the lens
    float wall_ = max(uStorm.y,uBurst.x);
    if (uBurst.y <= 0. && wall_ < 1.) {
      // Into it: the deck does not fade into the storm. The storm's own heads come down over it like a shelf, a far row and then a near one, slate above and lit from below by the dawn they are shutting out
      vec3 dark_ = vec3(.020,.024,.046), glowU = vec3(1.05,.40,.33); vec3 shelf = vec3(0.); float in_ = 0., above_ = 0.;
      for (int i=0;i<2;i++) {
        float f = float(i), w_ = clamp(wall_*(1.45-.15*f)-.10-.22*f,0.,1.), fall = mix(2.5,-3.1,w_*(1.25-.25*w_)), k = mix(1.05,.72,w_)*(1.-.30*f);
        vec2 p = vec2((i==0 ? sv.x : -sv.x)*k+.55-1.3*f,(fall-sv.y)*k-.12*sv.x);
        vec4 c = cumulus(p, vec4(-2.4,-1.1,4.8,2.2), vec4(0.,0.,2400.,1100.), 0.); c = mix(c, vec4(0.,.18,0.,1.), 1.-smoothstep(-1.05,-.70,p.y)); c *= 1.-smoothstep(.72,1.,p.y); above_ = max(above_,1.-smoothstep(-1.0,-.25,p.y+.25*(c.g-.5)));
        float lit_ = exp(-max(0.,-p.y-.1)*1.1);
        shelf = shelf*(1.-c.a)+c.r*c.r*glowU*(.55+.75*lit_)+c.r*glowU*.16*lit_+c.g*c.g*vec3(.050,.062,.105)*1.3+dark_*c.a*(.5+.5*f); in_ += (1.-in_)*c.a;
      }
      body_ = mix(shelf/max(in_,.02), body_, max(above_*smoothstep(.2,.5,wall_),smoothstep(.62,.98,wall_))); wall_ = in_;
    }
    if (uBurst.y > 0.) {
      vec2 d2 = sv0-sunV; float ra = length(d2), k_ = uBurst.y;
      // The open sky behind it changes over first, quietly; the cloud itself gives way where it is thin, and its thick heads hang on round the hole with the sun behind them
      float big = puffs(mat2(.86,.51,-.51,.86)*sv*2.1,3.1), fine = puffs(mat2(.45,-.89,.89,.45)*sv*6.3+1.7*big,7.3);
      float need = (.22+.78*k_)*(1.05-.62*c_-1.5*(big-.56)-.9*(fine-.56))+1.5*k_*smoothstep(-.62,-1.05,sv.y), e1 = past-need*.80+.16*(1.-k_);
      float held = smoothstep(-.10,.42,e1)*smoothstep(0.,.10,past)*(1.-smoothstep(.70,1.,k_+.5*(.5-c_))), thru = 1.-held*mix(1.-smoothstep(.02,.42,k_),1.,smoothstep(.10,.55,c_));
      float rim = held*(1.-held)*4.*exp(-past*1.1)*smoothstep(0.,.10,k_), soak = held*exp(-past*2.6)*smoothstep(0.,.16,k_);
      wall_ *= 1.-thru;
      body_ = body_*(1.-.35*rim)+(vec3(1.42,.72,.31)*(.55+.75*c_)+vec3(.24,.10,.05))*(.80*rim+.55*soak);
      // rags at the lens: two sheets of them, quick, dark in the middle, lit at the rims
      for (int i=0;i<2;i++) {
        float f = float(i), age = k_*(1.15+.55*f)-.18*f; if (age<=0.) continue;
        vec2 q = d2*(2.3-1.5*min(age,1.4))+vec2(3.7,1.9)*(f+1.); float r_ = puffs(q*1.25,11.+4.*f);
        float dr = max(0.,(r_-.62)*6.)*smoothstep(.10,.75,ra*1.2-.25*age)*smoothstep(0.,.2,age)*(1.-smoothstep(.55,1.05,age-.25*f));
        float t2 = exp(-dr*2.6); acc = mix(acc,vec3(.13,.12,.17)*(.7+.6*r_)+vec3(1.15,.62,.32)*t2*(1.-t2)*3.2*exp(-ra*.5),1.-t2); T *= t2;
      }
    }
    acc = mix(acc, body_, wall_);
    acc = mix(fog,acc,mix(1.,tr,wall_));
    T *= (1.-wall_)*(1.-uStorm.z*wall_);
    if (uStorm.w > 0.) {
      // A buried discharge backlights the cloud body. The nearer
      // folds stay dark, even when the distant bank is luminous.
      vec3 src = normalize(vec3(.092,.71,-.74));
      float shape = 1.-dot(rd,src)+.076*(roll-.52)+.052*(middle-.5);
      float glow = .1+.84*exp(-max(0.,shape)*7.)+.72*exp(-max(0.,shape)*37.);
      float relief = exp(-1.74*shadow-.64*(middle-.5)-.55*(filaments-.5));
      float bloom = smoothstep(.24,.78,roll+.38*(middle-lace));
      glow *= .41+1.37*bloom;
      vec3 lit = vec3(.61,.77,1.)*uStorm.w*glow*relief*(.46+1.2*roll)*.30;
      // The bolt opens behind the three who lead. They stand between it and us, so the cloud carries their shadows:
      // black where they are, then long shafts of dark running outward, with light pouring through the eyes
      if (uMen.z > 0.) {
        float ahead = dot(rd,uMenB[2]);
        if (ahead > .2) {
          vec2 v = vec2(dot(rd,uMenB[0]),dot(rd,uMenB[1]))/ahead + vec2(roll-.5,middle-.5)*uMen.x*1.5;
          vec2 q = v-uMenL; float far = length(q)/uMen.y;
          // Folds of cloud in front of them blur one part of an edge and leave the next part sharp
          float veil = smoothstep(.30,.72,.6*lace+.4*roll);
          vec2 here = menAt(v,.08+.62*veil*veil); float body = here.x, shaft = 0., eyes = 0., w = 1., sum = 0.;
          for (int j=0;j<18;j++) {
            float n = float(j)+.4+.6*roll; vec2 m = menAt(v-q*n*.036,.2+.045*n);
            shaft += w*m.x; eyes += w*m.y; sum += w; w *= .93;
          }
          shaft = smoothstep(.05,.8,shaft/sum); eyes = max(here.y,min(.7,2.1*eyes/sum)*(1.-.94*body)*exp(-2.6*max(far-.62,0.)));
          vec2 dir = q/max(length(q),1e-4);
          float streak = fbmL(vec3(dir*3.1,uStorm.x*.6+2.),2.)*.62+fbmL(vec3(dir*9.,uStorm.x*.9),1.)*.38;
          float halo = 1.05*exp(-far*far*1.5)+.62*exp(-far*1.25)+1.3*exp(-far*7.);
          float air = (.40+1.05*bloom)*(.55+.9*relief)*mix(1.,.45+1.1*streak,smoothstep(.12,.7,far));
          vec3 bolt = mix(vec3(.30,.50,1.),vec3(.90,.95,1.),smoothstep(.15,1.,halo))*halo*air*uMen.w;
          bolt *= (1.-.98*body)*(1.-.74*shaft*(1.-eyes));
          acc *= 1.-uMen.z*(.50+.45*body+.16*shaft*(1.-body));
          bolt += vec3(.80,.90,1.)*eyes*(.30+.75*halo)*uMen.w*.55;
          lit = mix(lit,bolt+vec3(.010,.017,.034)*body*(.5+air),uMen.z);
        }
      }
      acc += lit;
    }
  }
  if (uAfter > 0. && rd.y < 0.) {
    vec3 q = (ro + rd*((uYs+3560.-ro.y)/min(-.1,rd.y)))/vec3(640.,795.,640.);
    float folds = fbm4(q);
    float charge = exp(-13.*max(0.,1.-dot(rd,normalize(vec3(-.39,-.52,-.73)))+.23*(folds-.51)));
    // It is inside: the hollows light up, the tops that the sun already has don't, and the folds in front stay dark against it
    float veins = pow(1.-abs(2.*fbmL(q*2.3+vec3(1.7*folds,3.,0.),2.)-1.),2.), hollow = 1.-smoothstep(.18,.75,dot(acc,vec3(.35,.5,.15)));
    acc += (vec3(.30,.27,.78)*(.12+.95*hollow*folds)+vec3(.62,.66,1.05)*veins*hollow*pow(charge,1.6))*charge*uAfter*.62*smoothstep(.0,.24,-rd.y);
  }
  gl_FragColor = vec4(acc,T);
}`;

// Shards (birds) in clouds: sample transmittance along camera-to-bird ray and blend occluded portion into cloud color
export const CLOUD_FOG = `
uniform sampler2D uCloud;
uniform vec2 uFlockDepth;
vec3 deckFog(vec3 col, vec3 ro, vec3 rd, float L){
  vec4 mist = crestMist(rd, L);
  float yb = uYs + CBASE, yt = yb + CTOP, t0 = 0., t1 = L;
  if (abs(rd.y) > 1e-4) {
    float ta = (yb - ro.y) / rd.y, tb = (yt - ro.y) / rd.y;
    t0 = max(0., min(ta, tb)); t1 = min(L, max(ta, tb));
  } else if (ro.y < yb || ro.y > yt) return mist.rgb + mist.a * col;
  if (t1 <= t0) return mist.rgb + mist.a * col;
  float dt = (t1 - t0) / 6., Tr = 1.;
  vec3 acc = vec3(0.);
  // Climbing at the light: birds read as black silhouettes (less fog between them and the lens); none inside the torn hole
  float aF = uTear > 0. ? acos(clamp(dot(rd, uSunA), -1., 1.)) : 0., RF = uTear > 0. ? tearR(sunPhi(rd)) : 0.;
  for (int i = 0; i < 6; i++) {
    vec3 q = ro + rd * (t0 + (float(i) + .5) * dt);
    float c = covAt(q.xz), d = rawD(q, c, fbm4(q / 900.), 90.), W = wispW(q);
    float den = clamp(d, 0., 1.) * smoothstep(.04, .22, c) * uCloudK * mix(1., wispDen(W), wispK(d)) * (1. - .68 * uRush) * (uTear > 0. ? 1. - tearK(q, aF, RF) : 1.);
    if (den < .002) continue;
    float h = q.y - uYs - CBASE, a = 1. - exp(-den * dt * .011);
    acc += Tr * a * deepS(q, topAt(c), h, W);
    Tr *= 1. - a;
  }
  return mist.rgb + mist.a * (col * Tr + acc);
}
vec3 cloudFog(vec3 col, vec3 p){
  if (uCloudK < .001) return col;
  vec3 ro = cameraPosition, d = p - ro;
  float L = length(d);
  vec3 rd = d / max(L, 1e-3);
  if (uFlockDepth.y > 0.) {
    float farWing = smoothstep(-400.,410.,dot(p,uSunA)-uFlockDepth.x);
    col = mix(col,clearSky(rd,skyScatter(rd)),.32*uFlockDepth.y*farWing);
  }
  float volume = smoothstep(0.,2.55,uStorm.x)*(1.-smoothstep(9.6,10.9,uStorm.x));
  if (volume > 0.) {
    // Use the actual illuminated volume behind each bird, so that
    // distant silhouettes disappear into the same folds of fog.
    vec4 cl = texture2D(uCloud,gl_FragCoord.xy/uRes);
    vec3 sky = cl.rgb+cl.a*clearSky(rd,skyScatter(rd));

    float depth = L*mix(.00048,.00076,uStorm.z)*(1.-.65*uStorm.w);
    float rag = smoothstep(5.8,6.86,uStorm.x)*(1.-smoothstep(7.94,9.45,uStorm.x));

    depth = mix(depth,depth*.4 + max(0.,L-395.)*.0053,rag);
    float air = exp(-depth*(.43+.92*wispW(ro+rd*256.)));
    vec3 bird = col*mix(vec3(1.),vec3(.31,.46,.65),uStorm.y)*(1.+1.65*uStorm.w);
    bird += rag * max(vec3(0.),col-.92*min(col.r,min(col.g,col.b)))*.51;
    vec3 fogged = mix(sky,bird,air);
    if (volume >= 1.) return fogged;
    return mix(deckFog(col,ro,rd,L),fogged,volume);
  }
  return deckFog(col,ro,rd,L);
}
`;
