// Sky shaders: sunrise cloud sea. Same world coords as sea (CSS pixels, sea surface y=uYs)
// Volumetric cloud slab: flat base, height-mapped tops carved by 3D noise into cauliflower billows; single half-res raymarch outputting (in-scattered light, transmittance)
import { SEA_BASE } from './sea-glsl.js';

export const CLOUD_BASE = `
uniform sampler2D uNoiseRG; uniform float uCloudK; uniform float uCloudT; uniform vec2 uAsc; uniform float uIn;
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
float fbm4(vec3 p){ return n3(p) * .52 + n3(p * 2.03 + 11.7) * .27 + n3(p * 4.11 + 3.1) * .14 + n3(p * 8.27 + 7.9) * .07; }
float fbm2(vec3 p){ return n3(p) * .66 + n3(p * 2.03 + 11.7) * .34; }
// Drop fine billow detail at distance: as k goes 1→0, replace last two octaves with their mean to halve texture fetches
float fbmL(vec3 p, float k){
  float v = n3(p) * .52 + n3(p * 2.03 + 11.7) * .27;
  return v + (k > .01 ? mix(.105, n3(p * 4.11 + 3.1) * .14 + n3(p * 8.27 + 7.9) * .07, k) : .105);
}
// Coverage: large cloud decks + medium undulation; guaranteed cloud along the camera's ascent column
float covAt(vec2 xz){
  // Sample a 2D slice via 3D noise: raw 8-bit texture directly as height would cause stair-stepping
  float a = n3(vec3(xz / 7000., .5)) * .6 + n3(vec3(xz / 2600., 7.5)) * .28 + n3(vec3(xz / 1100., 3.5)) * .12;
  float c = smoothstep(.36, .64, a);
  float dA = length(xz - uAsc);
  c = max(c, .92 * smoothstep(1500., 600., dA));
  // Keep only the overhead patch while below (avoiding overcast sky from the sea); expand to full cloud sea once inside
  return c * mix(smoothstep(3200., 1600., dA), 1., uCloudT);
}
// Cloud top height above base
float topAt(float c){ return 180. + 1500. * pow(c, 1.4); }
// Cloud SDF: flat base to undulating top, displaced by billow noise; returns depth inside surface (÷90, >1 is solid)
// Soften distant edges to prevent half-res shimmering
float rawD(vec3 p, float c, float bil, float soft){
  float h = p.y - uYs - CBASE;
  return min((topAt(c) - h + (bil - .5) * 900.) / soft, (h + (bil - .5) * 260.) / 120.);
}
float denAt(vec3 p, float c, float bil){ return clamp(rawD(p, c, bil, 90.), 0., 1.) * smoothstep(.04, .22, c) * uCloudK; }
// Break up cloud interior: vertically stretched wisps streak past during the climb
float wispAt(vec3 p){ return .12 + .88 * smoothstep(.28, .72, n3(p / vec3(200., 760., 200.) + vec3(0., uSeaT * .05, 0.))); }
// Ambient sky: cloud underside receives warm sea bounce and horizon fill; grades up into blue-violet zenith light
vec3 ambAt(float hk){ return mix(vec3(.075, .065, .1), vec3(.11, .12, .22), hk); }
// Inside the cloud: sunlight filters down from the top, brighter higher up and through thinner wisps
vec3 inGlow(vec3 p, float top, float h){ return vec3(1., .84, .7) * uIn * (.3 + 1.1 * exp(-max(top - h, 0.) / 700.)) * (1.15 - .75 * wispAt(p)); }
float cloudDen(vec3 p){
  float c = covAt(p.xz), d = rawD(p, c, fbm4(p / 900.), 90.);
  return clamp(d, 0., 1.) * smoothstep(.04, .22, c) * uCloudK * mix(1., wispAt(p), max(smoothstep(2., 6., d), smoothstep(.8, 2.5, d) * uIn));
}
`;

// Half-res pass: raymarch from camera through the cloud slab to accumulate scattering
export const CLOUD_FS = SEA_BASE + CLOUD_BASE + `
uniform vec2 uCRes;
float hg(float mu, float g){ float g2 = g * g; return (1. - g2) / pow(1. + g2 - 2. * g * mu, 1.5); }
void main(){
  vec2 ndc = gl_FragCoord.xy / uCRes * 2. - 1.;
  vec3 rd = rayDir(ndc), ro = cameraPosition;
  float yb = uYs + CBASE, yt = yb + CTOP, t0 = 0., t1 = 70000.;
  vec4 outc = vec4(0., 0., 0., 1.);
  bool hit = true;
  if (rd.y > 1e-4) { if (ro.y > yt) hit = false; t0 = max(0., (yb - ro.y) / rd.y); t1 = min(t1, (yt - ro.y) / rd.y); }
  else if (rd.y < -1e-4) { if (ro.y < yb) hit = false; t0 = max(0., (yt - ro.y) / rd.y); t1 = min(t1, (yb - ro.y) / rd.y); }
  else if (ro.y < yb || ro.y > yt) hit = false;
  vec3 acc = vec3(0.);
  float T = 1.;
  if (hit && t1 > t0) {
    float mu = dot(rd, uSunA);
    // Dual-lobe phase: forward-scattering silver lining toward the sun plus slight backscatter
    float ph = min(mix(hg(mu, .5), hg(mu, -.15), .3), 3.2);
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    float t = t0, outN = 0., lastOut = t0;
    bool inside = false;
    vec3 haze = skyCol(vec3(rd.x, max(rd.y, .015), rd.z));
    for (int i = 0; i < 110; i++) {
      if (t >= t1 || T < .015) break;
      vec3 p = ro + rd * t;
      // Larger steps inside the cloud where visibility is short and camera moves fast
      float dtc = 50. + t * .055, dtf = (14. + t * .012) * (1. + 2. * uIn), soft = 90. + t * .02, lod = 1. - smoothstep(7000., 14000., t);
      float c = covAt(p.xz), h = p.y - yb, top = topAt(c);
      if (!inside) {
        if (c < .03) { lastOut = t; t += dtc * 3.; continue; }
        // Well above cloud tops: skip down in one large step
        float gap = h - top - 470.;
        if (gap > 0. && rd.y < 0.) { lastOut = t; t += max(dtc, gap / max(-rd.y, .12) * .8); continue; }
        // Outside cloud: sphere-trace by signed height (×.6 avoids overshooting gentle billows, which causes hit/miss stippling across pixels)
        float bil = fbmL(p / 900., lod), g = min(top - h + (bil - .5) * 900., h + (bil - .5) * 260.);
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
      float d = rawD(p, c, fbmL(p / 900., lod), soft), den = clamp(d, 0., 1.) * smoothstep(.04, .22, c) * uCloudK;
      if (den < .002) { t += dtf; outN += 1.; if (outN > 8.) { inside = false; lastOut = t - dtf; } continue; }
      outN = 0.;
      den *= mix(1., wispAt(p), max(smoothstep(2., 6., d), smoothstep(.8, 2.5, d) * uIn));
      // 4-tap sun transmittance: 3 near taps with billow detail, 1 far tap using macro coverage (long shadows from low sun)
      vec3 q1 = p + uSunA * 70., q2 = p + uSunA * 220., q3 = p + uSunA * 650., q4 = p + uSunA * 1700.;
      float od = (denAt(q1, c, fbm2(q1 / 900.)) * 70. + denAt(q2, c, fbm2(q2 / 900.)) * 150.) * .02
        + (denAt(q3, covAt(q3.xz), .5) * 430. + denAt(q4, covAt(q4.xz), .5) * 1050.) * .011;
      float Tl = exp(-od), Tm = exp(-od * .4);
      float hk = clamp(h / max(top, 1.), 0., 1.);
      // Overhead sky occlusion: crevices beneath cloud mass darken to define billow form
      vec3 pu = p + vec3(0., 160., 0.);
      float occ = exp(-clamp(rawD(pu, c, fbm2(pu / 900.), 90.), 0., 1.) * 1.3);
      vec3 amb = ambAt(hk) * (.45 + .55 * occ);
      vec3 S = SUNCL * (Tl * ph + .25 * Tm * mix(1., ph, .2)) * (.3 + .7 * hk) + amb;
      S += inGlow(p, top, h);
      S = mix(S, haze, 1. - exp(-t / 24000.));
      float a = 1. - exp(-den * dtf * .011);
      acc += T * a * S;
      T *= 1. - a;
      t += dtf;
    }
  }
  // Looking down from above: blend residual transmittance into distant horizon cloud sea (faded into haze) to avoid a hard cutoff
  if (uCloudT > .5 && ro.y > yb && rd.y < 0. && T > 0.) {
    vec3 far = skyCol(vec3(rd.x, .015, rd.z));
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
  gl_FragColor = vec4(acc, T);
}`;

// Shards (birds) in clouds: sample transmittance along camera-to-bird ray and blend occluded portion into cloud color
export const CLOUD_FOG = `
vec3 cloudFog(vec3 col, vec3 p){
  if (uCloudK < .001) return col;
  vec3 ro = cameraPosition, d = p - ro;
  float L = length(d);
  vec3 rd = d / max(L, 1e-3);
  float yb = uYs + CBASE, yt = yb + CTOP, t0 = 0., t1 = L;
  if (abs(rd.y) > 1e-4) {
    float ta = (yb - ro.y) / rd.y, tb = (yt - ro.y) / rd.y;
    t0 = max(0., min(ta, tb)); t1 = min(L, max(ta, tb));
  } else if (ro.y < yb || ro.y > yt) return col;
  if (t1 <= t0) return col;
  float dt = (t1 - t0) / 6., od = 0.;
  for (int i = 0; i < 6; i++) od += cloudDen(ro + rd * (t0 + (float(i) + .5) * dt));
  float tr = exp(-od * dt * .011);
  float c = covAt(p.xz), h = p.y - uYs - CBASE, top = topAt(c);
  float hk = clamp(h / max(top, 1.), 0., 1.);
  return col * tr + (ambAt(hk) + SUNCL * .08 * hk + inGlow(p, top, h)) * (1. - tr);
}
`;
