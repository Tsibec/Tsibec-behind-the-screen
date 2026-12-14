// A single indexed surface shared by the school and the flock. Local +X points
// forward. Paired fins open into wings, the tail fans out and the snout becomes a bill.
import * as THREE from 'three';
import { SEA_COMMON } from './sea-glsl.js';
import { CLOUD_BASE, CLOUD_FOG } from './sky-glsl.js';

function anatomy() {
  const fish = [], bird = [], part = [], indices = [];
  function patch(rows, cols, sample) {
    const offset = part.length / 3;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      const [a, b, p] = sample(i / rows, j / cols, i);
      fish.push(...a); bird.push(...b); part.push(...p);
      if (!i || !j) continue;
      const k = offset + i * (cols + 1) + j;
      indices.push(k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1);
    }
  }
  // Cross sections: longitudinal position, half-height, half-width, spine offset.
  const body = [
    [-.74,.042,.025,0],[-.62,.058,.036,0],[-.43,.115,.075,.006],[-.2,.186,.116,.012],
    [.09,.231,.142,.015],[.32,.226,.14,.015],[.54,.192,.123,.018],[.68,.161,.103,.02],
    [.79,.13,.086,.016],[.87,.094,.062,.008],[.94,.053,.044,-.004],[1,0,0,-.018]
  ];
  const gull = [
    [-.43,.015,.015,.014],[-.32,.052,.05,.019],[-.19,.081,.072,.011],[-.07,.103,.087,0],
    [.08,.095,.095,0],[.19,.073,.067,.017],[.26,.06,.056,.047],[.32,.067,.059,.061],
    [.37,.05,.048,.063],[.392,.024,.023,.052],[.465,.013,.015,.049],[.51,0,0,.041]
  ];
  patch(body.length - 1, 14, (u, v, i) => {
    const a = Math.PI * 2 * v, c = Math.cos(a), s = Math.sin(a);
    const [x,y,z,h] = body[i], [l,w,d,r] = gull[i];
    return [[x,h+y*c,z*s],[l,w*c,r+d*s],[0,c,s]];
  });
  // Nine overlapping rectrices fan out from the two lobes of the caudal fin.
  for (let i=0;i<9;i++) patch(4,2,(v,u) => {
    const a = (i+u)/9, y = 2*a-1, tip = Math.abs(y), shaft=i/4-1;
    const lift=Math.sin(Math.PI*u), web=1-.23*v*v;
    const len=.319-.046*shaft*shaft+.013*Math.cos(i*1.7)+.024*lift;
    return [[-.63-v*(.17+.27*tip),y*(.04+.245*v),.021*Math.sin(3.4*y)*v],
      [-.237-v*len,shaft*(.022+.102*v)+(u-.5)*.051*web,
       .035+.029*v+.043*shaft*shaft*v+.009*lift+.003*Math.cos(3*i)],[1,a,v]];
  });
  // Dorsal and anal fins flatten back into the body during the breach.
  for (const side of [-1,1]) patch(5,1,(u,v) => {
    const height = Math.sin(Math.PI*u) * v;
    return [[.42-.68*u-.18*height,side*(.16+.045*Math.sin(3*u)+height*(side>0?.14:.07)),0],
      [0,0,0],[2,u,v]];
  });
  for (const side of [-1,1]) {
    // An arched forearm with a rounded wrist. The hand carries overlapping
    // vanes, each with its own rachis, taper, sweep and tip deflection.
    const wing = [[.035,.131,-.168,0],[.12,.123,-.19,.022],[.21,.118,-.202,.047],
      [.32,.126,-.205,.068],[.43,.135,-.192,.084],[.52,.134,-.174,.091],
      [.59,.122,-.161,.092],[.65,.103,-.155,.089],[.72,.07,-.15,.078],
      [.79,.022,-.155,.062],[.85,-.034,-.157,.043],[.89,-.084,-.164,.028]];
    // Both wing surfaces grow out of a single pectoral fin. The
    // primaries share its attachment even while the wrist is unfolding.
    function finAt(f,v) {
      const arc = Math.sin(Math.PI*f);
      return [.39-.44*f-.092*arc*v,-.027-.13*f+.029*arc*(1-v),side*(.091+.083*f+.024*arc)];
    }
    patch(wing.length-1, 8, (u,t,i) => {
      const [y,front,back,z] = wing[i], f = y/.89;
      const a = t*Math.PI*2, v = .5-.5*Math.cos(a);
      const section = (.023*Math.sin(Math.PI*v)+.046*Math.sin(a)*(1-.62*v))*(1-f*f);
      const fin = finAt(f,v);
      fin[2] += side*.006*Math.sin(a)*(1-f*f);
      return [fin,[front+(back-front)*v,side*y,z+section],[3,y/1.23,v]];
    });
    const tips = [[1.232,-.376],[1.203,-.398],[1.139,-.394],[1.064,-.361],
      [.981,-.299],[.905,-.261],[.824,-.21],[.739,-.183]];
    tips.forEach(([endY,endX],i) => {
      const startY = .673-i*.026, startX = .061-.024*i;
      const dx = endX-startX, dy = endY-startY, len = Math.hypot(dx,dy);
      patch(5,2,(u,v,j) => {
        const w = [.026,.061,.078,.079,.058,.009][j]*(2*v-1);
        const x = startX+dx*u+.043*Math.sin(Math.PI*u)+w*dy/len;
        const y = startY+dy*u-w*dx/len;
        const z = .093-.19*(y-.56)-.097*(y-.66)**2+.013*Math.sin(Math.PI*v)-.001*i;
        return [finAt(startY/.89,.46),[x,side*y,z],[4+i,u,v]];
      });
    });
  }
  const geo = new THREE.InstancedBufferGeometry();
  for (const [key, data] of [['position',fish],['aBird',bird],['aPart',part]])
    geo.setAttribute(key, new THREE.Float32BufferAttribute(data,3));
  geo.setIndex(indices);
  return geo;
}

const FLOCK_VS = `
uniform highp sampler2D uState;
uniform vec2 uRes;
uniform vec3 uGuides;
attribute vec3 aBird, aPart;
varying vec3 vW, vN, vPart, vBody;
varying vec4 vLife;
varying float vSeed, vGuide;
varying vec2 vMotion;
vec3 rot(vec4 q, vec3 p) { return p + 2.*cross(q.xyz, cross(q.xyz,p) + q.w*p); }
void main() {
  int id = gl_InstanceID;
  vec4 s = texelFetch(uState,ivec2(id,3),0);
  if (s.x <= .001 || s.z <= .001) { gl_Position = vec4(2.,2.,2.,1.); return; }
  vec3 center = texelFetch(uState,ivec2(id,0),0).xyz;
  vec4 q = texelFetch(uState,ivec2(id,1),0), move = texelFetch(uState,ivec2(id,4),0);
  float b = s.w, life = s.z;
  vSeed = fract(float(id)*.618034);
  vGuide = float(id)==uGuides.x?1.:float(id)==uGuides.y?2.:float(id)==uGuides.z?3.:0.;
  vec4 fx = texelFetch(uState,ivec2(id,2),0);
  vLife = vec4(life,b,fx.z,s.y);
  vPart = aPart; vBody = position;
  float span = abs(aBird.y), side = sign(aBird.y);
  float f = smoothstep(0.,1.,b*(1.32-.32*min(1.,span)));
  if (aPart.x>3.5 && b<.001) { gl_Position = vec4(2.,2.,2.,1.); return; }
  vec3 p = mix(position,aBird,f);
  p.y *= mix(.88,1.09,vSeed);
  float individual = fract(vSeed*13.31);
  float brood = fract(vSeed*3.771);
  // Depth of the belly, snout and taper vary independently. The
  // cross sections carry the attached fins along with them.
  float build = smoothstep(.16,.83,fract(vSeed*21.19));
  float trunk = 1.-smoothstep(.11,.96,abs(p.x-.09));
  p.y *= 1.+(1.-f)*trunk*(build-.5)*.76;
  p.z *= 1.+(1.-f)*trunk*(.24+.31*(build-.5));
  p.x += (1.-f)*smoothstep(.32,1.,p.x)*(.14*(brood-.5)-.12*(build-.5));
  // Narrow silver sprats and deep-bodied jacks have different
  // foreheads, peduncles and jaw positions, including in profile.
  // Smaller members of the school are juveniles, with deeper
  // bodies and shorter jaws relative to the size of their tails.
  float young = (1.-smoothstep(15.,29.,move.w))*(1.-f);
  float slender = smoothstep(.31,.64,brood)*(1.-f)*(1.-.73*young);
  p.yz *= 1.+young*vec2(.35,.39);
  float brow = smoothstep(.41,.92,p.x);
  p.y *= 1.-slender*(.26+.14*brow);
  p.x += slender*(.072*brow+.11*p.x);
  p.y += (1.-f)*(.056*(build-.5)*brow+.08*(individual-.5)*p.x*p.x);
  float wave = (2.91+.97*brood)*p.x-move.y;
  float fork = 1.-smoothstep(-.76,-.43,p.x);
  p.y *= 1.+(1.-f)*fork*(brood-.5)*.68;
  p.x *= 1.+(1.-f)*(.23*(individual-.5)-.16*fork*(brood-.5));
  // Keep the front third rigid even on the first kick. Bend along the
  // spine, rotating the cross section with it so the tail retains its girth.
  float bend = clamp((.46-p.x)/1.5,0.,1.);
  float swim = max(0.,move.x);
  float amp = .35*swim/(.71+swim)*bend*bend*(1.-f);
  // Displace the trunk on the kick; the taper keeps the head steady.
  float kick = .079*smoothstep(.52,1.6,move.x)*(1.-f);
  amp += kick*bend;
  float slope = amp*((2.91+.97*brood)*cos(wave)-1.333*sin(wave)/max(.06,bend));
  slope += .667*kick*sin(wave);
  p.x -= p.z*slope;
  p.z += amp*sin(wave);
  // The thin leading ray of a fin is stiffer than its trailing edge.
  if (aPart.x>1.5 && aPart.x<3.5) {
    float fan = (1.-f)*(1.-smoothstep(.0,.14,b))*sin(wave-.7*aPart.z+6.28*brood);
    if (aPart.x<2.5) {
      p.z += .074*fan*aPart.z;
      p.y *= 1.+(1.-f)*aPart.z*(.17*fan+.39*(brood-.5));
    } else {
      p.z += side*.15*fan*aPart.y;
      p.y += .17*fan*aPart.y;
    }
  }
  float turn = b == 0. ? move.z : 0.;
  float roll = .31*sin(move.y*.52+brood*6.28);
  turn += (1.-f)*bend*swim/(.4+swim)*(.12*sin(wave-.6)+roll*.18);
  if (aPart.x>.5 && aPart.x<1.5) {
    p.z += (1.-f)*aPart.z*(.095*sin(wave-.9)+.09*(aPart.y-.5)*cos(wave));
    p.y *= 1.+(1.-f)*aPart.z*.11*sin(wave-.38);
  }
  float curve = -1.333*turn*bend;
  p.x -= p.y*curve;
  p.y += turn*bend*bend;
  float phase = move.y - (.73+.53*individual)*span - .19*aPart.z*step(2.5,aPart.x)*(1.-smoothstep(.56,1.21,span));
  if (aPart.x>.5 && aPart.x<1.5) {
    p.y *= 1.+f*(.26*sin(phase-.6)+.54*(individual-.5))*aPart.z;
    p.z += .07*f*aPart.z*sin(phase-1.);
  }

  float steering = side*move.x*f;
  // The thorax rises as the wings drive down. The head counter-pitches
  // and the tail follows the pelvis before fanning to brake.
  float stroke = sin(move.y-.32);
  float load = f*max(0.,move.z);
  float neck = smoothstep(.17,.43,aBird.x);
  float tail = 1.-smoothstep(-.43,-.18,aBird.x);
  float pitch = (.146*stroke+.074*cos(move.y))*load;
  p.z -= load*.088*stroke*(1.-.65*neck)+pitch*(p.x-.1)*(1.-neck);
  p.y += f*(.062*move.x+.029*sin(move.y*.71+brood*6.28))*(neck-.9*tail);
  p.x += f*(.072*(brood-.5)*neck+.14*(vSeed-.5)*tail);
  if (aPart.x<.5) {
    float breast = 1.-smoothstep(.08,.29,abs(aBird.x-.023));
    p.z *= 1.+f*(.34*(brood-.5)+.24*breast);
    p.y *= 1.+f*(.18*breast+.13*neck);
    p.z += f*(.052*neck-.023*breast);
  }
  // On the banking pass, some birds gather their tails while others
  // spread the outer feathers to brake. Bend at the elbow and wrist.
  float bank = smoothstep(.72,.99,b)*smoothstep(.56,.9,move.z);
  if (aPart.x>.5 && aPart.x<1.5) {
    p.x += bank*(.09*(individual-.5)+.09*abs(aPart.y*2.-1.)*(vSeed-.5))*aPart.z;
    float brake = smoothstep(.37,.96,cos(move.y-.19)+.41*abs(move.x));
    p.y *= 1.+f*(-.31+.79*(brood-.5)+.75*brake)*aPart.z;
    p.x -= f*aPart.z*.135*pow(abs(2.*aPart.y-1.),2.)*smoothstep(.37,.97,individual);
    p.x += f*(.06+.04*individual)*aPart.z*(.5-brood)*cos(6.283*aPart.y);
    p.z += f*aPart.z*(.11*move.x*(aPart.y-.5)-.08*stroke*load);
  }
  if (aPart.x > 2.5) {
    float wrist = smoothstep(.23+.17*vSeed,1.23,span);
    float curveOut = span*span*(.38+.62*build);
    p.z += f*curveOut*(.138*sin(move.y+individual)-.09+.065*side*move.x);
    p.x -= f*curveOut*.095;
    p.x += f*(.31*(brood-.5)*wrist+.076*(individual-.5)*sin(3.8*span));
    p.y *= 1.+f*(.31*(individual-.5)+.085*steering);
    float tuck = smoothstep(-.45,.96,cos(phase+.17))*clamp(move.z,0.,1.);
    float fold = clamp(tuck*(.54+.34*individual)+.38*steering,0.,1.);
    float coast = smoothstep(.42,.91,brood)*(1.-smoothstep(.14,.78,move.z));
    fold = mix(fold,.58+.32*individual,coast);
    // Integrate the wing tangent along the humerus, forearm and
    // hand. The three lengths sum to the span at every point. Round
    // the joints over the coverts so the wrist cannot double back.
    float shoulder = move.y-.23;
    float arm = .87*move.z*sin(shoulder+.18*cos(shoulder))
      + side*.13*sin(move.y+vSeed*6.28) - .19*steering;
    float recovery = fold*(.36+.25*individual);
    float inner = arm+.06+.14*recovery;
    float outer = arm*.78-.15*move.z*cos(shoulder)-.18*recovery;
    // During recovery the outer hand trails the elbow. In a glide
    // the loaded wrist arches and only the primaries droop.
    float hand = .68*arm-.52*move.z*cos(shoulder)-.56*recovery+.34*(individual-.5)
      -.19*(1.-clamp(move.z,0.,1.));
    vec2 joints = span-vec2(.335,.715);
    vec2 rest = .5*(joints+sqrt(joints*joints+vec2(.033,.055)));
    vec3 len = vec3(span-rest.x,rest.x-rest.y,rest.y);
    vec3 angles = vec3(inner,outer,hand);
    float reach = dot(len,cos(angles))/max(span,.01);
    p.y *= mix(1.,reach*(1.-.19*recovery*wrist),f);
    p.z += f*(dot(len,sin(angles))-.056*sin(span*2.6));
    p.x += f*(recovery*(.041*sin(span*3.14)-.14*wrist)
      +wrist*(.13*(individual-.5)-.06*bank*(1.-vSeed)));
    if (aPart.x>3.5) {
      float vane = (aPart.x-4.)/7., tip = aPart.y*aPart.y*f;
      float spread = .43+.41*sin(phase+.5*side+individual*4.);
      p.y += side*tip*(.5-vane)*(.018+.046*spread);
      p.z += tip*(.5-vane)*(.035+.07*recovery);
      p.x += tip*(.5-vane)*(.031+.052*spread);
      p.x -= tip*(.014+.036*spread)*vane;
      p.z += tip*(.012*sin(phase+aPart.x*.9)+.017*(aPart.z-.5));
    }
  }
  vec3 n = vec3((position.x-.12)*.38,aPart.y,aPart.z*1.48);
  n.x -= slope*n.z + curve*n.y;
  if (aPart.x<.5) {
    // A section's two radial coordinates remain smooth as it turns
    // from a vertical flank to a bird's back.
    vec3 bodyN=vec3(.31*(aBird.x-.08)+.48*smoothstep(.33,.41,aBird.x),aPart.y,aPart.z);
    n=mix(n,bodyN,b);
  }
  vN = rot(q,n);
  p.x *= smoothstep(0.,.24,life);
  float fill = vGuide>.5 ? smoothstep(0.,.84,life+.23*p.x*life) : smoothstep(0.,.75,life);
  p.yz *= fill;
  // The long-winged offshore birds are lighter than their diving forms.
  float size = 1.-smoothstep(.66,1.,b)*(.135+.2*build)*(vGuide>.5?0.:1.);
  vW = center + rot(q,p*(move.w*s.x*size) - vec3(0.,0.,3.*s.x));
  gl_Position = projectionMatrix * viewMatrix * vec4(vW,1.);
  // Subpixel wingtips lose their individual barbs. Thicken the
  // projected airfoil toward one pixel instead of leaving dotted lines.
  if (b>.85 && gl_Position.w>0.) {
    float px = uRes.y*projectionMatrix[1][1]*move.w*s.x*.5/gl_Position.w;
    float far = (1.-.77*smoothstep(4.,18.,px))*smoothstep(0.,1.5,px);
    vec3 across = mat3(viewMatrix)*rot(q,vec3(1.,0.,0.));
    vec2 axis = across.xy/max(.1,length(across.xy));
    float edge = aPart.x>2.5 ? 1.-2.*aPart.z : 0.;
    vec2 off = axis*(edge*.56)+vec2(-axis.y,axis.x)*sign(aBird.y)*.34;
    gl_Position.xy += off*(2.*far/uRes)*gl_Position.w;
  }
  vMotion = vec2(0.);
  if (life>=1. && gl_Position.w>10. && dot(fx.xyw,fx.xyw)>.001) {
    vec4 travel = projectionMatrix * viewMatrix * vec4(fx.xyw,0.);
    vMotion = .5*(travel.xy-gl_Position.xy*travel.w/gl_Position.w)/gl_Position.w;
  }
}`;

const FLOCK_FS = SEA_COMMON + CLOUD_BASE + CLOUD_FOG + `
varying vec3 vW, vN, vPart, vBody;
varying vec4 vLife;
varying float vSeed, vGuide;
varying vec2 vMotion;
void main() {
  vec3 V = normalize(cameraPosition-vW);
  vec3 face = cross(dFdx(vW),dFdy(vW));
  face /= max(.000001,length(face));
  vec2 p = vBody.xy;
  float footprint = max(length(fwidth(p)),.0001);
  float detail = 1.-smoothstep(.022,.14,footprint);
  if (seaClip(vW)) discard;
  float b = vLife.y, fin = step(.5,vPart.x);
  vec3 smoothN = normalize(vN);
  if (dot(smoothN,face)<0.) smoothN = -smoothN;
  vec3 n = normalize(mix(smoothN,face,max(fin,.095*b)));
  if (dot(n,V)<0.) n = -n;
  float wet = 1.-smoothstep(-16.,6.,vW.y-uYs-waveH(vW.xz));
  vec3 col = vec3(0.);
  if (wet > 0.) {
    // A dark dorsal stripe, silver belly and directional scale glints.
    float tint = fract(7.13*vSeed);
    float pattern = fract(21.19*vSeed);
    float back = smoothstep(-.32+.28*tint,.38+.39*pattern,vPart.y);
    float scale = texture2D(uNoise,p*vec2(.26,.41)+vSeed).g-.5;
    float speckle = texture2D(uNoise,p*vec2(.093,.157)+vSeed).r-.5;
    // Each scale has a slightly different surface slope. Let a wide
    // reflection replace the narrow highlight on sub-pixel fish.
    vec3 micro = texture2D(uNoise,p*vec2(.65,.71)+vSeed).gba-.5;
    vec3 R = reflect(-V,normalize(n+micro*(.15*detail)));
    float shoal = fract(vSeed*3.771);
    float sky = smoothstep(-.42,.89,R.y+scale*.16*detail);
    float flecks = texture2D(uNoise,p*vec2(.046,.075)+vSeed).a;
    float beam = max(dot(R,uSunW),0.);
    float ripples = texture2D(uNoise, R.xz*.26 + vW.xz*.0009 + uSeaT*.018).b;
    // Broken specular highlights on rows of overlapping scales.
    vec2 tile = (p+vec2(.045*p.y,.021*sin(5.*p.x)))*vec2(19.,24.);
    tile.x += .5*mod(floor(tile.y),2.);
    vec2 sc = fract(tile)-.5;
    float plate = texture2D(uNoise,(floor(tile)+.5)/37.+vSeed).a;
    float edge = exp(-abs(sc.x-.25+sc.y*sc.y*1.7)*10.);
    float fleck = (plate-.5+.34*edge)*(1.-smoothstep(.018,.055,footprint))
      *(1.-smoothstep(.39,.6,p.x))*smoothstep(-.8,-.2,vPart.y);
    float silver = (.15+.85*sky)*(.69+1.05*ripples)*max(.08,.68+.38*vSeed+(.96*scale+.76*speckle+2.03*fleck)*detail);
    float glitter = mix(.21*pow(beam,14.),1.85*pow(beam,69.),detail*detail);
    glitter *= .11+1.55*smoothstep(.19,.87,ripples+.22*scale+.6*fleck);
    vec3 light = exp(-SIG*max(uYs-vW.y,0.)*.62)*uGlow;
    // The sun is behind the school at water level. Bodies in front
    // of the lens block the blue skylight, leaving a rim on the fins.
    float backlit = smoothstep(.54,.97,dot(-V,uSunA))*smoothstep(-540.,-90.,cameraPosition.y-uYs);
    light *= mix(vec3(1.),vec3(.62,.35,.29),backlit);
    vec3 skin = mix(vec3(.77,.86,.85),mix(vec3(.016,.046,.065),vec3(.069,.143,.102),tint),back);
    float line = vPart.y-.06+.13*sin(p.x*4.+shoal*4.);
    float stripe = exp(-abs(line)*26.)*detail*(.12+1.45*tint)*flecks;
    float band = exp(-abs(line+.18)*5.)*(.19+.7*sky)*(.35+.62*shoal);
    skin *= mix(vec3(.61,.86,1.),vec3(1.19,1.06,.71),shoal);
    float mantle = smoothstep(.19,.74,pattern+.38*(tint-.5));
    skin *= .47+.72*mantle;
    silver *= .48+.63*mantle;
    vec3 iridescent = mix(vec3(.35,.69,1.09),vec3(1.2,1.1,.55),shoal);
    float saddle = smoothstep(.15,.51,vPart.y+.23*speckle);
    float pepper = smoothstep(.52,.75,flecks-.2*speckle);
    skin *= mix(vec3(1.),iridescent,.82*(1.-smoothstep(.07,.66,abs(line))));
    skin *= 1.+detail*(.74*(flecks-.5)+.64*(plate-.5)-.61*pepper*saddle*pattern);
    // Broken flank markings and the iridescent bases of the scales.
    float mottle = smoothstep(.48,.76,flecks+.39*speckle+.2*scale);
    skin *= 1.-detail*mottle*(.16+.44*shoal)*saddle;
    skin += iridescent*max(fleck,0.)*detail*(.09+.41*ripples)*(.17+1.13*pattern);
    float lateral = exp(-abs(line)*12.)*smoothstep(.43,.72,pattern);
    skin *= 1.-.38*lateral;
    col = light*(skin*(.218+silver*.72)+band*vec3(.14,.24,.26)+vec3(.17,.28,.33)*stripe*sky
      + SUNC*(glitter+pow(beam,13.)*.15+vLife.z*sky*(.32+1.72*pow(beam,5.))));
    col *= (.42+.67*pattern)*(1.+causticAt(vW)*1.23);
    col*=mix(.64+.36*shoal,1.,detail);
    if (uBeamP.w > 0.) col += light*beamIn(vW)*vec3(.63,.74,.81);
    if (fin>.5) {
      float rays = .5+.5*cos(53.*vPart.y+6.*vPart.z+shoal*8.);
      float web = smoothstep(.15,.87,vPart.z);
      float translucent = .24+.46*web*(1.-.65*rays)*detail;
      if (vPart.x>2.5) {
        // Skylight through the base of the fin picks up the scales
        // underneath. Only the thin tips transmit the open water.
        float tip = smoothstep(.27,.72,vPart.y);
        col = mix(light*vec3(.255,.391,.418)*(.79+.36*tint),col,tip*.34);
        translucent = (.16+.32*rays)*tip;
      }
      col = mix(col,light*vec3(.021,.051,.057),.56+.37*detail*rays);
      col = mix(col,waterCol(vW,-V)+shaftAt(),translucent);
      if (vPart.x<1.5) col += light*vec3(.24,.34,.36)*(.26+web)*(.18+.48*rays)*(.33+.96*shoal);
    } else {
      vec2 eyePos = p-vec2(.685+.121*shoal,.018+.065*tint);
      float eye = length(eyePos)*(.76+.68*tint);
      float lip = p.x-.55-.073*(pattern-.5)+.085*cos(p.y*14.+.4*tint);
      float gill = abs(lip);
      float mouth = abs(p.y+.031+.17*(p.x-.91));
      float bars = smoothstep(.18,.85,vPart.y)*smoothstep(.48,.78,.5+.5*cos((40.+18.*tint)*p.x+6.*vPart.y+speckle*7.));
      col *= 1.-detail*(.58*exp(-gill*130.)+(.11+.42*tint*pattern)*bars*(1.-smoothstep(.25,.56,p.x))
        + .86*exp(-mouth*162.)*smoothstep(.81,.91,p.x));
      float lid = smoothstep(.0,.046,lip)*(1.-smoothstep(.034,.15,lip));
      float cover = .57+.43*cos(21.*lip+19.*p.y+4.*shoal);
      col += light*detail*(.09+.87*sky)*iridescent*(exp(-gill*54.)*.29+.39*lid*cover);
      float spot = length((p-vec2(.37,.051))*vec2(.77,1.));
      col *= 1.-detail*.72*(1.-smoothstep(.024,.048,spot))*smoothstep(.56,.81,tint);
      float aa = max(.006,footprint*.43);
      vec3 iris = mix(vec3(.003,.006,.009),light*mix(vec3(.12,.15,.14),vec3(.54,.5,.22),shoal),smoothstep(.029-aa,.029+aa,eye));
      iris += light*.8*exp(-dot(eyePos-vec2(.009,.015),eyePos-vec2(.009,.015))*8000.);
      col = mix(col,iris,detail*(1.-smoothstep(.046-aa,.046+aa,eye)));
    }
  }
  if (wet<1.) {
    float sun = max(dot(-V,uSunA),0.), feather = step(2.5,vPart.x);
    float primary = step(3.5,vPart.x);
    float tips = mix(feather*smoothstep(.53,.81,vPart.y),.15+.85*vPart.y,primary);
    float vaneAge = texture2D(uNoise,vPart.yz*vec2(.083,.023)+vSeed).a;
    float barb = .46+.09*cos((87.+19.*vSeed)*vPart.y+3.*vPart.z+vSeed*6.+vaneAge)+.31*vaneAge;
    float vane = abs(2.*vPart.z-1.);
    float thin = mix(feather*smoothstep(.4,1.,vPart.z)*(.34+.39*barb),
      smoothstep(.25,1.,vPart.y)*(.15+.65*vane),primary);
    float lit = max(dot(n,uSunA),0.);
    vec3 featherCol = mix(mix(vec3(.061,.052,.046),vec3(.153,.155,.158),vSeed),vec3(.012,.013,.016),tips);
    float tufts = texture2D(uNoise,vec2(p.x,vPart.y)*vec2(.15,.67)+vSeed).g;
    featherCol *= .67+.27*vaneAge+.31*tufts;
    if (vPart.x<.5) {
      float bib=smoothstep(.46,.89,p.x)*(.5+.38*tufts);
      featherCol *= .75 + .65*bib + .27*tufts;
      float eye=length(vec2(p.x-.67,(vPart.z-.11)*.17));
      featherCol *= 1.-.83*(1.-smoothstep(.018,.034,eye))*detail;
    } else if(vPart.x<1.5) {
      float seam=abs(fract(vPart.y*9.)-.5);
      featherCol *= .74+.22*tufts+.27*smoothstep(.25,.5,seam);
    }
    float rachis = primary*exp(-vane*16.)*smoothstep(.12,.74,vPart.y);
    featherCol *= 1.+.33*rachis+.26*feather*(barb-.5);
    vec3 air = featherCol*(.37+.92*max(n.y,0.)+lit*1.3)*(.65+.55*vSeed);
    air += SUNC*vec3(1.,.65,.36)*pow(sun,10.)*(.21*thin+.037*pow(1.-clamp(dot(n,V),0.,1.),4.));
    // Silver flanks reflect the warm horizon as the tail leaves
    // the wave. The sky and sea separate along the turning flank.
    vec3 env = reflect(-V,n);
    float glisten = pow(max(env.y,0.),5.);
    float scales = texture2D(uNoise,vBody.xy*.28+vSeed).b;
    float lateralWet = smoothstep(-.45,.48,vPart.y+.25*(scales-.5));
    float beads = texture2D(uNoise,vBody.xy*vec2(.33,.56)+vSeed).a;
    air *= mix(1.,.51+.62*lateralWet+.31*scales,1.-b);
    air += (1.-b)*vec3(.19,.17,.145)*glisten*(.12+1.74*scales)*(.25+beads);
    air += (1.-b)*SUNC*.19*smoothstep(.69,.94,beads)*smoothstep(.37,.85,scales);
    air += (1.-b)*SUNC*(.13+.33*scales)*pow(max(dot(reflect(-V,n),uSunA),0.),25.);
    if (b<.75 && fin<.5) {
      // On clearing the wave the wet operculum catches the sky behind it.
      float cover = p.x-.54+.086*cos(14.*p.y);
      float eye = length(p-vec2(.73,.049));
      float glimmer = smoothstep(.51,.81,beads+.16*scales);
      float wetSkin = 1.-smoothstep(.08,.72,b);
      float stripe = exp(-abs(env.y+.08*beads)*5.);
      vec3 belly = mix(vec3(.038,.073,.076),vec3(.21,.175,.145),smoothstep(-.26,.12,env.y));
      belly *= (.43+.78*beads)*(.5+.44*lateralWet);
      belly += stripe*SUNC*(.055+.28*glimmer);
      air = mix(air,belly,.83*wetSkin);
      air += SUNC*wetSkin*(.18*exp(-abs(cover)*45.)+.48*glimmer*pow(max(n.y,0.),2.));
      float glint=exp(-length(p-vec2(.747,.063))*138.);
      float edge=max(fwidth(eye),.002);
      float iris=1.-smoothstep(.045-edge,.045+edge,eye);
      vec3 ring=mix(vec3(.003,.006,.007),vec3(.34,.23,.106),smoothstep(.018,.041,eye));
      float band=exp(-abs(p.y-.028+.03*sin(3.1*p.x))*37.);
      air+=wetSkin*detail*(.16*stripe+.048)*band;
      air *= 1.-wetSkin*(.46*exp(-abs(cover+.023)*90.)+.37*smoothstep(.02,.16,p.y));
      air=mix(air,ring+glint*1.9,wetSkin*detail*iris);
    }
    air *= 1.-.88*uIn;
    col = mix(air,col,wet);
  }
  if (vGuide>.5) {
    vec3 hue = vGuide<1.5?vec3(1.,.38,.105):vGuide<2.5?vec3(.1,1.,.53):vec3(.15,.52,1.);
    // The same pigment passes from the operculum to the coverts.
    // Its brightness follows the wing's angle to the sun.
    float shoulder=smoothstep(.04,.21,vPart.y)*(1.-smoothstep(.37,.57,vPart.y));
    float covert=vPart.x>2.5 && vPart.x<3.5 ? shoulder :
        (vPart.x<.5 ? 1.-smoothstep(.08,.34,abs(p.x-.33)) : 0.);
    float plane=.009+.062*max(n.y,0.)+.057*pow(abs(dot(n,uSunA)),3.);
    plane*=.51+.78*texture2D(uNoise,vPart.yz*.18+vSeed).g;
    col=mix(col,col*mix(vec3(1.),hue,.51)+hue*plane,covert*b*(1.-uIn*.8)*.57);
    float sheen=pow(max(0.,1.-abs(dot(n,V))),2.)*.52+.36*pow(max(0.,dot(n,uSunW)),6.);
    float stripe=exp(-abs(vBody.y-.105+.034*sin(vBody.x*6.))*14.);
    float flash=pow(max(0.,dot(n,normalize(V+uSunW))),5.);
    col += hue*(sheen*(.16+.42*max(n.y,0.))*(1.-b)
        +stripe*(.14+.46*flash)*(.42+.72*texture2D(uNoise,vBody.xy*.84).r)*(1.-b)*smoothstep(-.85,-.5,vBody.x));
  }
  if (vLife.x<1. && vGuide>.5) {
    // The pane rounds out under its reflection before the first scales
    // appear. The water overhead is reflected along the new flank.
    float silver = smoothstep(.03,.79,vLife.x+.13*vBody.x);
    vec3 reflection=waterCol(vW,reflect(-V,n));
    col = mix(reflection*1.29+vec3(.006,.039,.058),col,silver);
  }
  float heat = vLife.w;
  vec3 tint = vec3(1.,.41,.09);
  if (uStorm.x>2. && uStorm.x<13. && vGuide>.5) {
    tint = vGuide<1.5 ? vec3(1.,.42,.105) : vGuide<2.5 ? vec3(.09,.91,.54) : vec3(.12,.47,1.);
    float wash = max(0.,dot(n,normalize(vec3(.092,.71,-.74))));
    float grazing = pow(1.-abs(dot(n,V)),2.);
    col += (wash*.36+grazing*.28)*uStorm.w*vec3(.43,.61,1.);
    float vane=texture2D(uNoise,vPart.yz*.78+vSeed).r;
    col += tint*heat*(.013+.38*wash+.24*grazing)*(.26+1.08*vane);
  }
  col += tint*heat*heat*(.12+1.65*max(0.,1.-abs(dot(n,V))));
  col = cloudFog(seaFog(col,vW),vW);
  float coverage = 1.;
  if (dot(vMotion,vMotion)>.0000002) {
    vec2 shift = vMotion*vec2(uRes.x/uRes.y,1.);
    float angle = mod(floor(atan(shift.y,shift.x)*20.37183+.5),64.);
    coverage = (angle+64.*clamp(floor(length(shift)/.00092+.5),1.,14.))/1024.;
  }
  gl_FragColor = vec4(col,coverage);
}`;

export function createFlock(uniforms) {
  const mesh = new THREE.Mesh(anatomy(), new THREE.ShaderMaterial({
    uniforms, vertexShader: FLOCK_VS, fragmentShader: FLOCK_FS, side: THREE.DoubleSide
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}
