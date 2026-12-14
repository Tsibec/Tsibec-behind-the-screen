export const SKIN_VS = `
attribute vec3 feature;
uniform float uAge;
varying vec3 vPoint,vN,vF,vWorld;
vec3 bend(vec3 p){
  float t=1.38*(uAge-23.)+37.49+.24*sin(uAge*1.12);
  if(feature.x==1.){
    float stroke=sin(.63*t-1.14*feature.y+.39*sign(p.z));
    p.y+=feature.y*(158.*stroke+43.*sin(t-.95*feature.y));
    p.z*=1.-.043*stroke*stroke;
  }
  float aft=max(0.,(-p.x-1050.)/1850.);
  aft-=.66*max(0.,aft-.86)*smoothstep(.86,1.17,aft);
  float wave=t-4.3*aft;
  float roll=.18*sin(.59*t-.8*aft)+.18+.115*aft*cos(wave);
  p.yz=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*p.yz;
  // Turn each section with the tangent to the swimming stroke.
  float slope=aft*(2.*sin(wave)-4.3*aft*cos(wave))*.143;
  float lateral=sin(t*.45-aft*4.12);
  p.x+=slope*p.y*inversesqrt(1.+slope*slope);
  p.y=p.y*inversesqrt(1.+slope*slope)+aft*aft*265.*sin(wave)+.02*p.x;
  p.z+=97.*lateral*aft+52.*sin(wave)*sin(3.14*aft);
  return p;
}
void main(){
  vec3 p=bend(position);
  vec3 b=normalize(cross(normal,abs(normal.y)<.95?vec3(0.,1.,0.):vec3(1.,0.,0.)));
  vec3 c=cross(normal,b);
  vec3 n=cross(bend(position+3.*b)-p,bend(position+3.*c)-p);
  vN=mat3(modelMatrix)*normalize(n);
  vF=feature; vPoint=position;
  vec4 w=modelMatrix*vec4(p,1.);
  vWorld=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

export const SKIN_FS = `
uniform sampler2D uNoise;
uniform vec3 uSunW;
uniform float uAge;
varying vec3 vPoint,vN,vF,vWorld;
void main(){
  vec3 V=normalize(cameraPosition-vWorld), N=normalize(vN);
  if(dot(N,V)<0.)N=-N;
  float d=length(cameraPosition-vWorld),x=-vPoint.x;
  float root=smoothstep(2660.,2800.,x)*(1.-smoothstep(59.,176.,abs(vPoint.z)));
  vec2 uv=vec2(x,vPoint.z)+vec2(.21,-.54)*vPoint.y*(1.-root);
  // Stagger grain directions across scales to keep marks off the pleat grid.
  uv=mat2(.8,-.6,.6,.8)*uv;
  vec2 wash=texture2D(uNoise,uv/1380.).ga;
  uv=mat2(.92,.39,-.39,.92)*uv+wash*54.;
  vec2 cloud=texture2D(uNoise,uv/317.+wash*.22).ga;
  vec2 grain=texture2D(uNoise,uv/102.+vec2(.1,.42)).ga;
  vec2 pores=texture2D(uNoise,uv/39.+vec2(.49,.7)).ga;
  float f=.25*wash.y+.2*wash.x+.27*cloud.y+.21*grain.x+.07*pores.x;
  float scars=texture2D(uNoise,uv*vec2(.0018,.018)+cloud*.08).a;
  float scratch=smoothstep(.65,.81,scars)*smoothstep(.43,.61,wash.y);
  float fleck=grain.x*.56+pores.x*.34+cloud.y*.1;
  float pearl=smoothstep(.415,.57,f);
  float white=0., relief=1.;
  if(vF.x<.5){
    // Longitudinal throat pleats fan out from the underside of the jaw.
    float a=atan(vPoint.z,20.-vPoint.y);
    float throat=(1.-smoothstep(1220.,1730.,x+180.*(1.-vF.z)+178.*wash.x))*
       smoothstep(.08,.39,vF.z)*smoothstep(24.,170.,x);
    float fold=a*(77.+2.3*sin(.003*x))+1.1*sin(9.*a+.002*x)+.6*sin(.005*x+6.*a)+.26*cloud.r;
    float aa=1.-smoothstep(1.1,3.9,fwidth(fold));
    float groove=pow(max(0.,.5+.5*cos(fold)),4.);
    relief-=throat*aa*(.48*groove+.12*sin(fold))*(.59+.41*cloud.x);
    relief*=1.-.83*(1.-smoothstep(.005,.047,abs(vF.z-.08)))*(1.-smoothstep(635.,815.,x));
    // The pale ventral field follows the paired tendons, breaking up at
    // its margins. Keep the grain much finer than the throat grooves.
    float taper=smoothstep(1270.,2140.,x+132.*cloud.x);
    float boundary=.58+.22*taper+.08*sin(.006*x+2.*a)+.13*sin(.003*x-4.*a);
    float belly=smoothstep(-.15,.17,vF.z-boundary+.37*(wash.y-.5)+.33*(f-.5));
    float tendon=.61+.33*cos(5.*a+.39*grain.x+.38*sin(.006*x));
    white=belly*(.88-.54*taper)*(.82+.18*pearl)+.15*taper*tendon;
    white+=.19*smoothstep(.586,.66,f);
    relief*=1.+.16*taper*sin(8.*a+sin(.006*x)+.36*grain.x);
  } else if(vF.x<2.5){
    float rim=smoothstep(.54,.98,abs(vF.z));
    float pigment=f+.21*vF.y-.27*rim-.1*cos(vF.y*7.);
    white=smoothstep(.36,.51,pigment)*(.74+.23*pearl);
    if(vF.x>1.5) {
      float lobe=.53+.12*sin(9.*vF.y+sign(vPoint.z)*2.);
      white=.05+.73*smoothstep(lobe-.06,lobe+.04,f-.21*rim+.094*vF.y)
          *smoothstep(.06,.35,vF.y);
    }
    white*=1.-.6*smoothstep(.58,.68,fleck+.13*(grain.y-.5));
  } else if(vF.x<3.5){
    white=.24+.56*grain.x;
    relief*=.49+.8*abs(vF.z);
  } else relief=.075;
  float shoulder=(1.-smoothstep(85.,232.,abs(x-1075.)))*smoothstep(192.,295.,abs(vPoint.z))*
    (1.-smoothstep(303.,470.,abs(vPoint.z)))*(1.-smoothstep(76.,189.,abs(vPoint.y+58.)));
  white=mix(white,.07+.32*pearl,shoulder);
  relief=mix(relief,.78,shoulder);
  // Continuous pigmentation and dermal grain across the stock/fluke junction.
  white=mix(white,.09+.26*pearl,root);
  relief=mix(relief,1.,root);
  N=normalize(mix(N,vec3(.17,-.93,-.26),root*.65)+vec3(grain.x-.5,pores.x-.5,grain.y-.5)*.21);
  N=normalize(mix(N,normalize(vec3(.11,-.76,.65*sign(vPoint.z))),.85*shoulder));
  if(vF.x>.5 && vF.x<1.5){
    float arc=sin(3.*vF.z+.5*cloud.x);
    relief*=.83+.31*arc+.31*grain.y;
    white*=.74+.25*smoothstep(.12,.72,cloud.y);
  }
  float back=pow(max(0.,1.-abs(dot(N,V))),2.4);
  float lit=max(0.,dot(N,uSunW));
  vec2 sunUV=(vWorld.xz+uSunW.xz*(1100.-vWorld.y)/uSunW.y)/1560.;
  vec2 caustic=texture2D(uNoise,sunUV+vec2(uAge*.018,.01)).rg;
  vec3 albedo=mix(vec3(.006,.014,.022),vec3(.42,.57,.61),white);
  float bounce=.128+.112*dot(N,normalize(vec3(-.48,-.46,-.68)));
  float body=vF.x<.5?1.:max(root,smoothstep(.06,.38,vF.y));
  vec3 col=albedo*(bounce+lit*(.33+.9*caustic.x))*(.64+.72*caustic.y)
    *relief*(.66+.39*f+.21*grain.x)*(.66+.34*body);
  vec3 R=reflect(-V,N);
  float sky=pow(max(0.,dot(R,normalize(vec3(-.42,.56,-.72)))),5.);
  col+=vec3(.082,.27,.36)*back*(.086+lit)+vec3(.026,.056,.055)*scratch;
  col+=vec3(.053,.158,.205)*sky*(.39+.52*grain.x+.69*caustic.x);
  float spot=smoothstep(.6,.71,pores.x*.62+grain.y*.38);
  col*=.82+.21*grain.y+.17*pores.x+.18*spot;
  col+=vec3(.039,.09,.095)*spot*smoothstep(.52,.7,cloud.x);
  vec3 fog=vec3(.003,.066,.137)*(.65+.35*V.z);
  col=col*exp(-d*vec3(.002,.00064,.00055))+fog*(1.-exp(-d*vec3(.0014,.00072,.00063)));
  gl_FragColor=vec4(col,1.);
}`;

export const SUSPENSION_VS = `
attribute vec4 aSeed;
uniform vec2 uRes;
uniform float uAge;
varying vec3 vCol;
void main(){
  vec4 a=aSeed;
  float theta=a.x*6.2832, strength, size;
  vec3 p;
  if(a.w<.45){
    float t=uAge-12.-a.y*2.6;
    p=vec3(108.+sin(theta)*(96.+184.*a.z)+52.*t,
      -1680.+(102.+72.*a.z)*t+cos(theta+1.1*t)*55.,-1400.-a.y*700.+114.*a.z);
    strength=smoothstep(.0,1.2,t)*(1.-smoothstep(2.1,5.,t));
    size=mix(2.4,70.,pow(a.z,10.));
    vCol=vec3(.26,.29,.19)*strength*mix(.78,.027,smoothstep(2.,11.,size));
  } else {
    float t=uAge-22.4-a.y*3.66;
    float side=sign(a.w-.71);
    float b=theta+side*t*1.77;
    float radius=35.+a.z*104.+45.*t;
    float x=(a.y-.56)*1510.+102.*t;
    float z=side*(470.+112.*t)+radius*cos(b);
    p=vec3(.866*x-.5*z,-245.+radius*sin(b)-233.*t,-2155.+.5*x+.866*z);
    strength=smoothstep(.0,.82,t)*(1.-smoothstep(1.28,3.5,t));
    size=3.7+7.*a.z;
    vCol=vec3(.09,.29,.32)*strength*(.41+.67*a.x);
  }
  vec4 q=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*q;
  float px=size*.5*uRes.y*projectionMatrix[1][1]/max(70.,-q.z);
  gl_PointSize=clamp(px,1.,64.);
  vCol*=min(1.,px)*smoothstep(60.,290.,-q.z);
}`;
export const SUSPENSION_FS = `
varying vec3 vCol;
void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float a=max(0.,1.-dot(q,q));
  gl_FragColor=vec4(vCol*a*a,0.);
}`;
