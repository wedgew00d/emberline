// v0.19.0. A short, depth-limited scattering pass shares the existing fog
// and temporal targets. No new render textures or image assets are required.
const aerial={skipVolume:false,skipScatter:false,skipGrains:false,mode:0,car:-1,motes:0,falls:0,spray:0};
function airMode(){return opt.sky&&opt.volume&&!opt.lightDebug&&!opt.inspect&&!opt.indirect?opt.aerial:0}
function aerialPlan(c){
 let mode=opt.airGain>0?airMode():0;
 if(aerial.skipScatter)mode&=~3;
 if(aerial.skipVolume)mode&=~2;
 if(aerial.skipGrains)mode&=~4;
 const quality=opt.quality;
 let car=-1,inside=false,falls=0;
 if(mode&&opt.dense)for(const [i,deck] of saloons.entries()){
  const d=sub(c.eye,deck.centre),[x,y,z]=deck.axes.map(a=>dot(d,a));
  if(abs(x)>9.66||abs(z)>6.8||abs(y-2.22)>3.85)continue;
  car=i;inside=abs(x)<9.35&&abs(z)<1.66&&y>1.18&&y<3.31;break
 }
 if(mode&&!inside)for(const [i,[x,z,h]] of mistSources.entries()){
  const d=[x-c.eye[0],h*.2-c.eye[1],z-c.eye[2]];
  if(dot(d,d)<105*105&&dot(d,c.b[2])> -23)falls|=1<<i
 }
 const motes=mode&4?(car>=0?[1200,3000,4900]:[460,970,1720])[quality]:0;
 const spray=mode&4&&falls?[380,950,1536][quality]:0;
 Object.assign(aerial,{car,mode,motes,spray,falls});
 const coach=saloons[Math.max(0,car)];
 return {aero:[mode&1,(mode>>1)&1,(mode>>2)&1,opt.airGain],
  airCar:[car,+inside,falls,quality],coachOrigin:coach.centre,coachAxes:coach.axes.flat(),
  moteBudget:[motes,spray],airDraft:opt.wind?opt.breeze:0}
}
function initAerial(){
 aerial.ray=createProgram(screen,volumePass);
 aerial.compose=createProgram(screen,scatterPass);
 aerial.grains=createProgram(motesVertex,motesFragment);
}
function drawGrains(dst,args){
 const [motes,spray]=args.moteBudget;
 if(!motes&&!spray)return;
 bind(dst);G.disable(G.DEPTH_TEST);G.bindVertexArray(null);
 use(aerial.grains,args);
 G.enable(G.BLEND);G.blendFuncSeparate(G.ONE,G.ONE,G.ZERO,G.ONE);
 // Expand in clip space. This path needs neither hardware point sprites
 // nor a driver-generated geometry shader for programmable point sizes.
 G.drawArrays(G.TRIANGLES,0,3*(motes+spray*3));
 G.disable(G.BLEND)
}
const airUniforms=`
uniform vec4 torrent,aero,airCar;
uniform mat3 coachAxes;
uniform vec3 coachOrigin;
uniform float airDraft;
vec3 fallBase(int i){
 return i==0?vec3(-38.,0.,-63.):i==1?vec3(38.,0.,-105.):vec3(20.,0.,-178.);
}
vec2 fallAxis(int i){
 return i==0?vec2(.771,-.637):i==1?vec2(.606,.796):vec2(.858,.514);
}
float fallWidth(int i){return i==0?11.:i==1?9.:14.;}
`;
// Reuse the very same apertures, stanchions and dynamic transmittance field
// as the surface shader. Only the lead coach has a close-up foliage atlas.
const airWindows=`
uniform mat3 bankLeaves;
uniform vec3 crownOrigin;
uniform float leafRange;
`+cabinCode.slice(0,cabinCode.indexOf('float panelPower'))+`
float paneFlux(vec3 p){
 float z=1.64-p.z;
 vec2 h=p.xy+z*bankRay.xy;
 int car=max(0,int(airCar.x));
 float inFrame=sideOpening(h,.022+.012*z,1.,car);
 if(inFrame<.001)return 0.;
 float through=car==0?leafyPane(h,0.):1.;
 float x=h.x;
 // Individual clear patches in the upper panes. The beam is a volume
 // extending inward from the window, not a gradient in screen space.
 vec2 d=vec2((x+3.68)*2.69,(h.y-2.695+.028*(x+3.68))*9.4);
 vec2 e=vec2((x+2.33)*2.31,(h.y-3.13)*10.75);
 vec2 f=vec2((x-1.48)*2.47,(h.y-2.88)*8.5);
 vec2 g=vec2((x-3.81)*1.94,(h.y-3.16)*11.);
 float core=exp(-dot(d,d))+.87*exp(-dot(e,e))+.58*exp(-dot(f,f))+.37*exp(-dot(g,g));
 float cut=mix(.078,1.,through);
 float open=.013+.042*smoothstep(2.39,3.25,h.y);
 return inFrame*railShadow(p,bankRay,car)*((open*cut)+core*(.31+.69*through));
}
`;
const volumePass=lightCode+airUniforms+airWindows+`
float interiorLight(vec3 rd,float limit,float j){
 vec3 o=(eye-coachOrigin)*coachAxes,v=rd*coachAxes;
 vec3 inv=1./mix(min(v,vec3(-.00001)),max(v,vec3(.00001)),step(vec3(0.),v));
 vec3 a=(vec3(-7.66,1.19,-1.535)-o)*inv;
 vec3 b=(vec3(9.22,3.28,1.535)-o)*inv;
 vec3 lo=min(a,b),hi=max(a,b);
 float l=max(0.,max(lo.x,max(lo.y,lo.z))),r=min(limit,min(hi.x,min(hi.y,hi.z)));
 if(r<=l||dayBank()<.01)return 0.;
 float reach=min(15.,r-l),sum=0.;
 int count=int(min(airCar.w<.5?16.:airCar.w<1.5?44.:60.,10.+reach*5.5));
 float stepM=reach/float(count);
 for(int i=0;i<60;i++){
  if(i>=count)break;
  vec3 p=o+(l+(float(i)+.5+.42*(j-.5))*stepM)*v;
  float flux=paneFlux(p);
  if(flux<=0.)continue;
  vec2 s=p.xy*2.8+p.z*vec2(1.6,2.7)-vec2(.139,.085)*tm*airDraft;
  float wisps=.65+.54*noise(s)+.18*noise(s*2.9);
  sum+=flux*wisps*smoothstep(-1.45,-.13,p.z)*(.61+.42*smoothstep(-.93,1.32,p.z));
 }
 return sum*stepM*dayBank()*cabin.y*(.89+.5*pow(sat(dot(v,normalize(bankRay))),3.));
}
float spindrift(vec3 p,int id){
 vec3 q=p-fallBase(id);
 vec2 ax=fallAxis(id),front=vec2(-ax.y,ax.x);
 float height=max(q.y,0.),x=dot(q.xz,ax),z=dot(q.xz,front);
 vec3 flow=vec3(x-.22*height,height,z-2.2-.32*height);
 float edge=max(0.,abs(flow.x)-.36*fallWidth(id));
 float belly=exp(-.032*edge*edge-.019*flow.z*flow.z-.026*height*height);
 float veil=exp(-.09*edge*edge-.18*(z-1.)*(z-1.)-.103*height);
 if(belly+veil<.003)return 0.;
 vec3 st=flow*vec3(.16,.26,.19)-vec3(.28*airDraft,.59,.22)*tm;
 vec3 swirl=textureLod(weatherTex,st*.046,0.).ggg;
 float cluster=noise(st.xy+st.z*.62+swirl.xx*1.6);
 float fine=noise(2.56*st.zy+vec2(.67,1.)*st.x+cluster*1.71);
 float billow=smoothstep(.23,.81,cluster*.51+fine*.25+swirl.y*.24);
 return (.63*belly+.31*veil)*(.135+billow*1.82);
}
void main(){
 vec3 r=ray(uv),rd=normalize(r);
 float len=min(1240.,length(r)*dist(texture(depthTex,uv).r));
 if(rd.y<-.0001)len=min(len,eye.y/-rd.y);
 float j=randP(gl_FragCoord.xy+phase*9.7);
 float beams=0.,shafts=0.,spray=0.;
 if(airCar.x>=0.&&aero.y>.0)beams=interiorLight(rd,len,j);
 bool sunlit=night<.5&&rain<.5&&aero.y>.5;
 bool mist=airCar.z>.5&&aero.x>.5;
 if(airCar.y<.5&&len>.5&&(sunlit||mist)){
  float end=min(len,123.);
  int steps=int(min(airCar.w<.5?13.:airCar.w<1.5?33.:46.,10.+end*.42));
  float last=0.;
  for(int i=0;i<46;i++){
   if(i>=steps)break;
   float u=float(i+1)/float(steps);
   float en=end*u*(.57+.43*u),ds=en-last;
   float t=last+ds*(.12+.76*fract(j+float(i)*.618));last=en;
   vec3 p=eye+t*rd;
   float sunbeam=shadowAt(p)*aperture(p);
   if(sunlit&&sunbeam>.005){
    float n=textureLod(weatherTex,p*.004+windClock*vec3(-.003,.001,.002),0.).g;
    float vol=.0039+.023*exp(-.066*max(p.y,0.))+.003*exp(-abs(p.y-32.)*.13);
    shafts+=ds*vol*sunbeam*exp(-.022*t)*(.6+.83*n);
   }
   if(mist&&p.y<35.)for(int k=0;k<3;k++){
    if((int(airCar.z)&(1<<k))!=0)spray+=spindrift(p,k)*ds*(.056+.026*sunbeam);
   }
  }
 }
 outC=vec4(1.-exp(-beams),1.-exp(-shafts),log2(1.+len)/11.,1.-exp(-spray));
}
`;

const scatterPass=lightCode+airUniforms+`
uniform sampler2D sceneTex,volumeMap,albedo;
uniform float hasVolume;
vec3 depthGather(float len){
 vec2 size=vec2(textureSize(volumeMap,0)),at=uv*size-.5;
 vec2 f=fract(at);
 float z=log2(1.+len)/11.,sum=0.;
 vec3 light=vec3(0.);
 // Keep the front edge of a pole or a leaf dark instead of bleeding
 // the more distant volume into it when upsampling.
 for(int i=0;i<4;i++){
  vec2 off=vec2(i&1,i>>1);
  vec4 s=textureLod(volumeMap,(floor(at)+off+.5)/size,0.);
  vec2 w=mix(vec2(1.)-f,f,off);
  float k=w.x*w.y*exp2(-121.*abs(s.b-z));
  light+=s.rga*k;sum+=k;
 }
 return light/max(.009,sum);
}
void main(){
 vec3 col=unpackColor(textureLod(sceneTex,uv,0.));
 float dep=textureLod(depthTex,uv,0.).r;
 vec3 r=ray(uv),rd=normalize(r);
 float len=min(1240.,length(r)*dist(dep));
 if(rd.y<-.0001)len=min(len,eye.y/-rd.y);
 vec3 field=hasVolume>.5?depthGather(len):vec3(0.);
 float day=(1.-night)*(1.-rain);
 float facing=sat(dot(rd,sun));
 float horizonMask=dep<1.||rd.y<0.?1.:.48*(1.-smoothstep(.0,.31,rd.y));
 vec3 p=eye+rd*len;
 float height=max(0.,min(eye.y,p.y));
 float hazeMix=aero.x*aero.w;
 float canal=afterRain*(1.-smoothstep(27.,65.,eye.y))*(1.-airCar.y);
 // The low fog travels in sheets along the channels. Intersect three
 // horizontal layers, integrating only the portion in front of geometry.
 float lace=0.;
 if(airCar.z>.5&&rd.y<-.008&&eye.y>1.&&hazeMix>.0){
  for(int i=0;i<3;i++){
   float layerY=.45+float(i)*.72;
   float t=(layerY-eye.y)/rd.y;
   if(t<1.||t>len+4.||t>144.)continue;
   vec2 st=eye.xz+rd.xz*t;
   vec2 q=st*vec2(.061,.144)+vec2(16.24*float(i)-.22*windClock,.063*windClock);
   float warp=noise(q*.58);
   float a=noise(q+vec2(warp,1.66*warp));
   float b=noise(q*2.92+a-.13*tm);
   float ribbon=smoothstep(.43,.81,.53*a+.31*b+.16*warp);
   lace+=ribbon*smoothstep(.05,.6,eye.y-layerY)*smoothstep(.0,6.,len-t+2.7)
     *smoothstep(4.,21.,t)*(1.-smoothstep(88.,144.,t));
  }
 }
 if(hazeMix>0.){
  // Resolve fine spray only within sight of a weir. Damp the sheet nearest
  // the eye so the water and its reflections remain visible from above.
  float localFall=0.,closeFall=0.;
  int nearby=-1;
  if(airCar.z>.5){
   float nearest=42.;
   for(int i=0;i<3;i++){
    float d=length(eye.xz-fallBase(i).xz);
    if(d<nearest){nearby=i;nearest=d;}
   }
   localFall=1.-smoothstep(36.,42.,nearest);
   closeFall=1.-smoothstep(10.,28.,nearest);
   if(localFall>0.){
    vec2 water=eye.xz+rd.xz*min(len,eye.y/max(.01,-rd.y));
    float eddy=fbm(water*vec2(.21,.53)-vec2(.37,.23)*windClock);
    lace*=mix(1.,.19+.43*eddy,localFall);
   }
  }
  float deep=smoothstep(11.,105.,len);
  float far=smoothstep(78.,334.,len);
  float low=exp(-.033*height);
  float extinction=(.10*deep+.23*far+.08*low*deep)*horizonMask;
  vec3 skyFog=mix(fogCol*.84+ambient*.26,horizon*.36+ambient*.47,far);
  skyFog*=vec3(.57,.88,1.01);
  skyFog+=solar*(.006+.042*pow(facing,6.));
  float fade=1.-exp(-extinction*hazeMix*veil);
  float nearBank=canal*min(1.,hazeMix)*smoothstep(3.,24.,len);
  float warm=pow(facing,98.);
  // Reserve highlight headroom for rays near the sun disc.
  col*=mix(vec3(1.),mix(vec3(.52,.65,.61),vec3(.84,.75,.55),warm),nearBank);
  col=mix(col,skyFog,fade);
  col=mix(col,ambient*1.11+solar*.052,sat(lace*.235*hazeMix*veil));
  float plume=field.b*hazeMix*(.74+.26*veil);
  vec3 steam=ambient*1.98+solar*(.045+.097*pow(facing,4.))+incident(rd);
  if(nearby>=0){
   // Project falling streaks along the real lip, then scatter fine spray
   // outwards near impact. Keep terraces and rock faces in the depth test.
   vec3 q=p-fallBase(nearby);
   vec2 ax=fallAxis(nearby),across=vec2(-ax.y,ax.x);
   float x=dot(q.xz,ax),z=dot(q.xz,across);
   float wet=(1.-smoothstep(.47,.89,abs(x)/fallWidth(nearby)))*(1.-smoothstep(2.,6.8,abs(z-1.)));
   float front=1.-smoothstep(.45,4.65,q.y);
   float detail=localFall*min(1.,hazeMix);
   col*=1.-closeFall*detail*.29;
   if(wet>.0&&torrent.x<.5){
    // The depth-only clear leaves the previous material under sky pixels.
    // On a switch to the old waterfall that stale ID would streak across water.
    int material=dep<1.?(int(textureLod(albedo,uv,0.).a*255.+.5)&31):0;
    float fall=q.y+tm*8.7;
    vec2 st=vec2(x*2.8,fall*.72);
    float body=noise(st+vec2(.21*fall,.3*x));
    float fork=noise(vec2(x*10.+body*1.4,fall*1.37));
    float wick=noise(vec2(x*38.+fork*2.58,fall*2.9+body));
    float strand=smoothstep(.26,.85,.31*body+.39*fork+.30*wick);
    if(material==7){
     vec3 rivulet=col*vec3(.45,.575,.57)*(.36+1.48*strand);
     rivulet+=vec3(.64,.84,.92)*pow(strand,3.)*(.31+front*.38)*(.17+.83*day);
     col=mix(col,rivulet,wet*detail);
    }
    if(front>.001){
     vec2 sp=vec2(x+sin(z*1.23)*.27,q.y-tm*.97+z*.31);
     float swirl=fbm(sp*2.2+vec2(.76,.92)*noise(sp*.93));
     float ball=smoothstep(.23,.81,swirl+.057*wick);
     float sprayMask=front*wet*detail;
     vec3 foam=mix(ambient*.29,ambient*1.93+solar*.119,ball);
     float froth=smoothstep(.82,.967,noise(sp*43.+tm))*.44;
     col=mix(col,foam+froth*(.19+.81*day),sprayMask*(material==8?.94:.34));
     plume+=sprayMask*ball*.29;
    }
   }
   plume*=1.-.67*closeFall;
   if(torrent.x>.5){
    float floorCloud=wet*exp(-.46*max(0.,q.y))*detail;
    float curl=fbm(vec2(x+z*.38,q.y-tm*1.31-z*.6)*2.2);
    float drift=fbm(vec2(x*.62+.41*z,1.5*q.y-tm*1.26-.56*z)+curl*1.45);
    float edge=exp(-.32*abs(z-2.4)-.78*max(0.,q.y-.65));
    float pearly=wet*edge*smoothstep(.18,.77,drift*.54+.46*curl);
    float beyond=smoothstep(.42,.55,abs(x)/fallWidth(nearby));
    plume=plume*.52+(1.-.84*beyond)*(floorCloud*smoothstep(.27,.74,curl)*.105+pearly*.48);
    steam*=vec3(1.09,1.,.89);
    col*=mix(vec3(1.),vec3(.81,.75,.67),localFall);
   }
  }
  col=mix(col,steam,clamp(plume,0.,.91));
 }
 if(aero.y>.0){
  float front=field.g*day*aero.w;
  // Directional separation of long clear paths and cloudy occlusion.
  // The angular coordinate is sun-relative and follows the moving camera.
  vec2 axis=(rd*sunCam).xy;
  float width=length(axis);
  vec2 n=axis/max(.001,width);
  float cut=dot(n,vec2(.665,.747));
  float slit=exp(-95.*cut*cut)+.69*exp(-166.*(cut-.31)*(cut-.31))+.31*exp(-250.*(cut+.35)*(cut+.35));
  float lobe=slit*smoothstep(.12,.6,n.x)*(1.-smoothstep(.12,.63,width))*smoothstep(.01,.13,width)*pow(facing,3.);
  float glow=(.015+.033*pow(facing,7.)+.23*pow(facing,195.))*front;
  float streak=lobe*front*1.33;
  if(airCar.y<.5&&airCar.z>.5){
   float nearFall=0.;
   for(int i=0;i<3;i++)nearFall=max(nearFall,1.-smoothstep(36.,42.,length(eye.xz-fallBase(i).xz)));
   streak*=1.+.54*nearFall;
  }
  col+=solar*(glow+vec3(1.,.68,.33)*streak)*mix(.38,1.,horizonMask);
  if(airCar.x>=0.){
   vec3 local=(eye-coachOrigin)*coachAxes;
   float inTrain=(1.-smoothstep(1.28,1.82,abs(local.z)))*(1.-smoothstep(.88,1.18,abs(local.y-2.23)))
                 *(1.-smoothstep(8.07,9.24,abs(local.x)));
   float amount=day*aero.w*inTrain;
   // Retain the contrast of the dark walls beside an illuminated window.
   float luma=dot(col,vec3(.24,.66,.10));
   col*=1.-amount*.28*(1.-smoothstep(.025,.32,luma));
   float segment=field.r*aero.w;
   vec3 amber=mix(vec3(.84,.65,.36),vec3(1.,.402,.115),1.-smoothstep(.36,.68,sun.y));
   col=col*(1.-.26*segment)+amber*(.33*segment+.84*segment*segment);
  }
 }
 outC=packColor(col,1.);
}
`;

// Stable IDs generate world-space motes. Each emitter has its own support,
// fade-in and velocity, so the air stays put as the camera moves.
const motesVertex=common+airUniforms+`
uniform float tm,night,rain,overcast,afterRain;
uniform vec2 res,moteBudget;
uniform vec3 sun,ambient,solar;
uniform highp sampler2DArray boltMap;
uniform mat3 sunCam;
uniform sampler2DShadow nearSh,farSh;
out vec2 sprite;
flat out vec3 particleLux;
flat out vec2 particleDepth;
vec3 hash3(float k){
 vec3 p=fract(vec3(k)*vec3(.1031,.11369,.13787));
 p+=dot(p,p.yzx+19.19);return fract((p.xxy+p.yzz)*p.zyx);
}
float litAt(vec3 p){
 vec3 a=((p-vec3(0.,44.,-62.))*sunCam)/vec3(246.,246.,2320.)+.5;
 if(max(abs(a.x-.5),abs(a.y-.5))<.498)return textureLod(nearSh,a,0.);
 vec3 b=((p-vec3(0.,74.,-183.))*sunCam)/vec3(974.,974.,2320.)+.5;
 return textureLod(farSh,b,0.);
}
`+airWindows+`
void main(){
 gl_Position=vec4(3.,3.,3.,1.);sprite=vec2(0.);particleLux=vec3(0.);particleDepth=vec2(0.);
 float k=float(gl_VertexID/3)+1.;
 vec3 h=hash3(k),u=hash3(k+5666.2);
 float flicker=.72+.28*sin(tm*(.82+u.x*1.14)+h.y*91.);
 float radius;
 vec3 p,rgb;
 float day=(1.-night)*(1.-rain);
 bool spray=k>moteBudget.x;
 if(spray){
  float j=k-1.-moteBudget.x;
  int id=int(floor(j/moteBudget.y));
  if((int(airCar.z)&(1<<id))==0)return;
  vec2 ax=fallAxis(id),outward=vec2(-ax.y,ax.x);
  float age=fract(h.z+tm*(.19+.27*u.x));
  float height=age*(.99+13.*u.y)*(1.-.61*age);
  vec2 base=fallBase(id).xz+ax*((h.x-.5)*(fallWidth(id)+age*7.)+.68*age*airDraft)
    +outward*(1.1+age*(2.+9.*h.y));
  p=vec3(base.x,.18+height,base.y);
  radius=.006+.02*u.z;
  rgb=(1.-torrent.x*.82)*(ambient*.56+.11*solar)*sin(3.14159*age)*(.28+1.36*u.z)*(.4+.6*litAt(p));
 }else if(airCar.x>=0.){
  float age=fract(h.y+tm*(.018+.035*u.y));
  vec3 q=vec3(-5.48+h.x*12.29,3.21-1.9*age,(h.z-.5)*2.83);
  q+=vec3(.103*sin(.41*tm+u.y*44.),.053*sin(.83*tm+h.x*37.),.086*cos(.57*tm+u.z*36.))*(.37+.63*airDraft);
  p=coachOrigin+coachAxes*q;
  float shine=paneFlux(q)*dayBank()*cabin.y;
  float fade=smoothstep(.01,.14,age)*(1.-smoothstep(.85,.99,age));
  float bulb=.075*night*exp(-abs(q.x+3.39)*1.62);
  radius=.00061+.00184*u.z*u.z;
  rgb=vec3(1.,.664,.288)*(.003+5.15*shine+bulb)*fade*flicker*(.31+.85*u.z);
 }else{
  // A sparse, camera-independent, periodic cell around the viewer.
  vec3 span=vec3(17.,12.,17.);
  vec3 q=h*span+vec3(.175*tm*airDraft,.125*tm,.074*tm*airDraft);
  q+=.24*sin(u*29.+tm*vec3(.76,.49,.31));
  vec3 r=mod(q-eye+.5*span,span)-span*.5;
  float fade=1.-smoothstep(.35,.49,max(abs(r.y)/span.y,max(abs(r.x),abs(r.z))/span.x));
  p=eye+r;
  if(p.y<.07||fade<.01)return;
  radius=.0011+.0027*u.z*u.z;
  rgb=(vec3(.024,.033,.039)+solar*vec3(.33,.215,.086)*litAt(p))*(.22+.77*u.z)*fade*flicker*(1.-.8*rain);
 }
 vec3 rel=(p-eye)*cam;
 if(rel.z<=max(nearP,.21))return;
 vec2 ndc=rel.xy/(lens*rel.z)+jit;
 if(any(greaterThan(abs(ndc),vec2(1.03))))return;
 float pixel=radius*res.y/(lens.y*rel.z);
 float focus=1.-smoothstep(.25,1.36,rel.z);
 float size=clamp(1.41+pixel+focus*4.3,1.5,9.);
 float fade=smoothstep(.21,.53,rel.z)*(1.-smoothstep(spray?32.:7.,spray?68.:15.,rel.z));
 particleLux=rgb*aero.w*fade*min(1.4,(spray?2.5:1.57)*pixel/size);
 particleDepth=vec2(rel.z,clamp(rel.z*.034,.023,.37));
 // One oversized triangle per disk. Each vertex shares its particle ID.
 int vertex=gl_VertexID%3;
 sprite=vec2(vertex==1?3.:-1.,vertex==2?3.:-1.);
 gl_Position=vec4(ndc+sprite*size/res,0.,1.);
}
`;
const motesFragment=common+`
uniform sampler2D depthTex;
in vec2 sprite;
flat in vec3 particleLux;
flat in vec2 particleDepth;
out vec4 outC;
void main(){
 float r=dot(sprite,sprite);
 if(r>=1.)discard;
 float z=dist(texelFetch(depthTex,ivec2(gl_FragCoord.xy),0).r);
 float fade=smoothstep(0.,particleDepth.y,z-particleDepth.x);
 vec3 c=particleLux*fade*(.69*exp(-r*4.2)+.31*exp(-r*1.82))*(1.-smoothstep(.68,1.,r));
 #ifndef HDR
 c=sqrt(c*.126)*.59;
 #endif
 outC=vec4(c,0.);
}
`;

