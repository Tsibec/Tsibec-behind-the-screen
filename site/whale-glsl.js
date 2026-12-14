export const SKIN_VS = `
attribute vec3 feature;
uniform float uAge;
varying vec3 vPoint,vN,vF,vWorld;
vec3 bend(vec3 p){
  float t=uAge*1.63;
  if(feature.x==1.){
    float stroke=sin(.63*t-1.14*feature.y+.39*sign(p.z));
    p.y+=feature.y*204.*stroke;
    p.z*=1.-.043*stroke*stroke;
  }
  float aft=max(0.,(-p.x-1050.)/1850.);
  aft-=.66*max(0.,aft-.86)*smoothstep(.86,1.17,aft);
  float wave=t-4.3*aft;
  float roll=.18*sin(.59*t-.8*aft)+.18+.19*aft*cos(wave);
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
    float fold=a*(61.+3.4*sin(.004*x))+1.78*sin(13.*a+.002*x)+1.14*sin(.005*x+9.*a)+.48*cloud.r;
    fold+=.42*sin(27.*a-.002*x);
    float aa=1.-smoothstep(1.4,4.2,fwidth(fold));
    float groove=pow(.5+.5*cos(fold),6.);
    relief-=throat*aa*(.37*groove+.087*sin(fold))*(.09+.91*cloud.x);
    relief*=1.-.86*(1.-smoothstep(.005,.047,abs(vF.z-.08)))*(1.-smoothstep(635.,815.,x));
    float belly=smoothstep(.24,.43,vF.z*.38+f*.57-.13);
    float taper=smoothstep(1500.,2150.,x+184.*(cloud.x-.5));
    float tendon=smoothstep(.0,.89,vF.z)*(.63+.37*cos(6.*a+.32*grain.x));
    float stock=.12+.55*tendon+.16*smoothstep(.31,.64,f);
    white=mix(belly,stock,taper)*(.4+.6*pearl);
    white+=.28*smoothstep(.56,.69,f);
    relief*=1.+.19*taper*sin(8.*a+sin(.006*x)+.36*grain.x);
    relief*=1.+.26*taper*(scars-.5);
  } else if(vF.x<2.5){
    float rim=smoothstep(.55,.98,abs(vF.z));
    float pigment=f+.21*vF.y-.27*rim-.1*cos(vF.y*7.);
    white=smoothstep(.434,.54,pigment);
    white*=1.-.74*smoothstep(.55,.69,fleck+.11*(grain.y-.5));
    white+=.45*smoothstep(.62,.73,fleck);
    if(vF.x>1.5)white*=mix(.17,1.,smoothstep(.09,.51,vF.y))*(.51+.49*cloud.x);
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
  float back=pow(1.-abs(dot(N,V)),2.4);
  float lit=max(0.,dot(N,uSunW));
  float caustic=texture2D(uNoise,vWorld.xz/638.+vec2(uAge*.034,.01)).r;
  vec3 albedo=mix(vec3(.009,.019,.03),vec3(.205,.374,.4),white);
  float bounce=.165+.145*dot(N,normalize(vec3(.42,-.52,-.65)))+.08*caustic;
  float body=vF.x<.5?1.:max(root,smoothstep(.06,.38,vF.y));
  vec3 col=albedo*(bounce+lit*(.96+caustic))*relief*(.32+.78*f+.41*grain.x)*(.63+.37*body);
  // Blue skylight grazes the moving flanks, revealing the changing curvature.
  float sky=pow(max(0.,dot(reflect(-V,N),normalize(vec3(.62,.28,-.72)))),4.);
  col+=vec3(.063,.234,.28)*back*(.23+lit)+vec3(.029,.071,.069)*scratch;
  col+=vec3(.026,.084,.109)*sky*(.23+grain.x+.72*caustic);
  float spot=smoothstep(.56,.7,pores.x*.62+grain.y*.38);
  col*=.57+.49*grain.y+.37*pores.x+.31*spot;
  col+=vec3(.036,.08,.082)*spot*smoothstep(.52,.7,cloud.x);
  vec3 fog=vec3(.004,.054,.088)*(.79+.21*V.z);
  col=mix(fog,col,exp(-d*vec3(.00165,.00054,.00043)));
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
    float x=(a.y-.56)*1580.+64.*t;
    float z=side*(421.-49.*t)+radius*cos(b);
    p=vec3(.866*x-.5*z,-135.+radius*sin(b)-138.*t,-2155.+.5*x+.866*z);
    strength=smoothstep(.0,.82,t)*(1.-smoothstep(1.28,3.5,t));
    size=3.3+5.*a.z;
    vCol=vec3(.09,.29,.32)*strength*(.3+.63*a.x);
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
