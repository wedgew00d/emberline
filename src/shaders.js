const common=`
uniform vec3 eye;
uniform mat3 cam;
uniform vec2 lens,jit;
uniform float nearP;
float sat(float t){return clamp(t,0.,1.);}
vec3 ray(vec2 uv){return cam*vec3((uv*2.-1.-jit)*lens,1.);}
float dist(float depth){return nearP/max(1.-depth,.00005);}
vec2 projected(vec3 relative){vec3 v=relative*cam;return .5+.5*(v.xy/(lens*v.z)+jit);}
`;
const boxesVert=common+`
layout(location=0) in vec3 p;
layout(location=1) in vec3 ax;
layout(location=2) in vec3 bx;
layout(location=3) in vec3 cx;
layout(location=4) in vec4 pigment;
layout(location=5) in vec2 reach;
#define cutoff reach.x
uniform float detailRange;
#ifdef WEATHERED
out vec3 wallPoint;
#endif
flat out vec3 N;
flat out vec4 mat;
out vec2 sideUV;
flat out vec2 sideSize;
flat out vec3 tangentX,tangentY;
uniform float newMeadow,newFloor,newFan,newWood,newFalls,mirror,breeze,windTime,sprayTime,tideOn;
uniform vec3 walkerEye;
#ifdef DECK
uniform vec4 sole;
out float heightOverDeck;
#endif
uniform float formed;
uniform vec3 fitMask;
#ifndef SHADOW
`+plantVertex+`
#endif
void main(){
 // Detail axes come from signed 16-bit lanes in 1/1024 m units.
 #ifdef DECK
 heightOverDeck=dot(p,sole.xyz)-sole.w;
 float extent=.5*(abs(dot(ax,sole.xyz))+abs(dot(bx,sole.xyz))+abs(dot(cx,sole.xyz)));
 if(heightOverDeck+extent*(pigment.w>.5?.0009765625:1.)<=0.){
  gl_Position=vec4(2.,2.,2.,1.);return;
 }
 #endif
 bool fine=pigment.w>.5;
 float scale=fine?.0009765625:1.;
 #ifndef SHADOW
 // Ease the transition before an entire detail cell leaves the active radius.
 if(cutoff>0.){
  float end=cutoff*detailRange;
  float d2=dot(p-eye,p-eye);
  if(d2>=end*end){gl_Position=vec4(2.,2.,2.,1.);return;}
  scale*=1.-smoothstep(.7*end*end,end*end,d2);
 }
 #endif
 // Push foliage aside locally as a pedestrian passes through it.
 #ifndef SHADOW
 if(walkerEye.y>0.&&abs((pigment.w-(fine?128./255.:0.))*255.-3.)<.1){
  float clearance=length(p-walkerEye)-.46*scale*max(length(ax),max(length(bx),length(cx)));
  if(clearance<.26){gl_Position=vec4(2.,2.,2.,1.);return;}
  scale*=smoothstep(.25,1.67,clearance);
 }
 #endif
 vec3 a=ax*scale,b=bx*scale,c=cx*scale;
 vec4 ink=vec4(pigment.rgb,pigment.w-(fine?128./255.:0.));
 // Grass (19/24) has no work-mesh proxies. The offsets label a whole
 // inflorescence or its surrounding leaves, including inside the depth pass.
 int plant=int(ink.w*255.+.5);
 if(fine&&(plant==51||plant==56||plant==83||plant==88)){
  bool blossom=plant<64;
  if((int(newMeadow)&(blossom?1:2))!=0){gl_Position=vec4(2.,2.,2.,1.);return;}
  ink.w=float(plant-(blossom?32:64))/255.;
 }
 // Leave small player-generated splashes intact.
 if(newFalls>.5&&(abs(ink.w*255.-7.)<.1||(abs(ink.w*255.-8.)<.1&&length(a)>.19))){
  gl_Position=vec4(2.,2.,2.,1.);return;
 }
 if(fine&&((newFloor>1.5&&reach.y==252.&&(ink.w<.001||abs(ink.w*255.-19.)<.1))||
           (newFloor>.5&&reach.y==251.&&abs(ink.w*255.-1.)<.1))){
  gl_Position=vec4(2.,2.,2.,1.);return;
 }
 // 46 marks a city-tree beam, 254 is a path retained from wood().
 if(newFan>.5&&fine&&(abs(ink.w*255.-22.)<.1||(reach.y==253.&&abs(ink.w*255.-25.)<.1))){
  gl_Position=vec4(2.,2.,2.,1.);return;
 }
 bool street=abs(ink.w*255.-46.)<.1;
 bool guide=fine&&reach.y==254.&&(abs(ink.w*255.-25.)<.1||abs(ink.w*255.-9.)<.1);
 if(newWood>.5&&(street||guide)){gl_Position=vec4(2.,2.,2.,1.);return;}
 if(street)ink.w=6./255.;
 // Bit 6 marks only blocks replaced by the structural mesh. Bit 7 is LOD encoding.
 if(ink.w>.19){
  if(formed>.5){gl_Position=vec4(2.,2.,2.,1.);return;}
  ink.w-=64./255.;
 }
 // 32..37 are pairs of legacy seat / strap batches, one pair per car.
 if(ink.w>.124){
  int id=int(ink.w*255.+.5)-32;
  if((int(fitMask[id/2])&(1<<(id&1)))!=0){gl_Position=vec4(2.,2.,2.,1.);return;}
  ink.w=16./255.;
 }
 int i=gl_VertexID/4;
 vec3 A=i==0?b:i==1?c:a;
 vec3 B=i==0?c:i==1?a:b;
 vec3 C=i==0?a:i==1?b:c;
 #ifdef SHADOW
 vec3 toEye=-cam[2];
 #else
 vec3 toEye=eye-p;
 #endif
 float s=dot(toEye,C)>0.?1.:-1.;
 vec2 st=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)-.5;
 #ifndef SHADOW
 if(plantPart(a,b,c,ink,i,st))return;
 #endif
 vec3 world=p+C*(s*.5)+A*st.x+B*st.y;
 #ifdef SHADOW
 vec3 v=(world-eye)*cam;
 gl_Position=vec4(v.xy/lens,v.z/1160.,1.);
 #else
 // A coherent gust acts on each foliage voxel. Keep its faces rigid.
 if(windTime>=0.&&abs(ink.w*255.-3.)<.1){
 float gust=sin(windTime*1.41+dot(p,vec3(.26,.14,.28)))+.38*sin(windTime*3.48+p.x*1.48-p.z*1.05);
 world.xz+=breeze*vec2(.048,.012)*gust*min(1.,.4+length(a));
 }
 if(windTime>=0.&&abs(ink.w*255.-19.)<.1){
  float stalkBase=world.y>15.?16.74:world.y>9.?11.21:world.y>2.9?3.4:.48;
  float sway=smoothstep(.0,1.43,world.y-stalkBase);
  float wave=sin(dot(world.xz,vec2(1.19,.88))+windTime*1.76)+.41*sin(world.z*3.11-windTime*3.1);
  world.xz+=breeze*sway*wave*vec2(.083,.018);
 }
 if(windTime>=0.&&ink.w*255.>21.5&&ink.w*255.<24.5){
  float id=round(ink.w*255.);
  float speed=windTime*1.48;
  float front=dot(world.xz,vec2(.47,.19))-speed;
  float gust=sin(front)+.47*sin(2.37*front+.82*speed+world.z*.57);
  float bend=id==22.?.083:id==23.?.048*reach.y/37.:.118*max(0.,world.y-(p.y-reach.y/80.));
  world.xz+=breeze*bend*(.34+gust)*vec2(.87,.32);
  world.y-=breeze*bend*.13*abs(gust);
 }
 // The foam bank breaks into short rising pulses rather than rigid pillars.
 if(tideOn>.5&&abs(ink.w*255.-8.)<.1&&length(a)>.23&&p.y<3.6){
  float pulse=.5+.5*sin(dot(p.xz,vec2(2.38,1.44))+sprayTime*4.27);
  world.y=world.y*(.12+.34*pulse);
  world.xz+=(world.xz-p.xz)*(.31*pulse-.24);
 }
 if(tideOn>.5&&abs(ink.w*255.-7.)<.1){
  float w=1.-smoothstep(0.,18.,world.y);
  world.xz+=w*vec2(.076,.093)*sin(dot(p.xz,vec2(8.7,.9))+sprayTime*3.1);
 }
 #ifdef DECK
 heightOverDeck=dot(world,sole.xyz)-sole.w;
 #endif
 if(mirror>0.)world.y=max(world.y,-.03);
 vec3 v=(world-eye)*cam;
 gl_Position=vec4(v.xy/lens+jit*v.z,v.z-2.*nearP,v.z);
 #ifdef WEATHERED
 wallPoint=world;
 #endif
 N=normalize(C)*s;mat=ink;
 tangentX=normalize(A);tangentY=normalize(B);
 sideUV=st;sideSize=vec2(length(A),length(B));
 #endif
}
`;
const boxesFrag=`
#ifdef DECK
in float heightOverDeck;
#endif
flat in vec3 N;
flat in vec4 mat;
in vec2 sideUV;
flat in vec2 sideSize;
flat in vec3 tangentX,tangentY;
uniform float pbrOn;
layout(location=0) out vec4 color;
layout(location=1) out vec4 normedge;
`+plantFragment+masonryGL+`
void main(){
 #ifdef DECK
 if(heightOverDeck<=0.)discard;
 #endif
 #ifdef WEATHERED
 float px=max(length(dFdx(wallPoint)),length(dFdy(wallPoint)));
 #endif
 if(sideSize.x<0.){plantInk();return;}
 vec2 gap=(.5-abs(sideUV))*sideSize;
 float d=min(gap.x,gap.y);
 vec3 n=N;
 int m=int(mat.w*255.+.5);
 if(pbrOn>.5&&(m==0||m==1||m==4||m==10||m==11||m==13||m==17||m==20)){
  float radius=min(m==0?.045:.021,.22*min(sideSize.x,sideSize.y));
  vec2 bevel=sign(sideUV)*(1.-smoothstep(vec2(0.),vec2(max(.0001,radius)),gap));
  n=normalize(N+(tangentX*bevel.x+tangentY*bevel.y)*.45);
 }
 // Store proximity to the actual upper edge of this face in the spare
 // three bits of the ID lane. Tangent signs also handle reversed instances.
 float dy=abs(tangentX.y)>abs(tangentY.y)?
  (.5-sign(tangentX.y)*sideUV.x)*sideSize.x:(.5-sign(tangentY.y)*sideUV.y)*sideSize.y;
 float catchment=m==26?0.:(1.-abs(N.y))*exp2(-1.03*max(0.,dy));
 // Mark narrow steel separately so cables keep their dark protective skin.
 int kind=(m==1&&min(sideSize.x,sideSize.y)<.115)?27:m;
 vec3 colour=mat.rgb;
 #ifdef WEATHERED
 exposureMarks(kind,1.-smoothstep(.0,.104,d),catchment,px,colour,n);
 #endif
 color=vec4(colour,(float(kind)+32.*floor(.5+7.*catchment))/255.);
 normedge=vec4(.5+.5*n,1.-smoothstep(0.,.104,d));
}
`;
const screen=`out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`;
const lightCode=common+`
in vec2 uv;out vec4 outC;
uniform sampler2D depthTex,noiseMap;
uniform sampler2DShadow nearSh,farSh;
uniform mat3 sunCam;
uniform float density,tideOn,reliefOn;
uniform vec3 sun,solar,ambient,skyTop,horizon,fogCol;
uniform float tm,night,overcast,haze,phase,rain;
uniform vec2 shStep;
vec3 shadowCoord(vec3 pos,vec3 center,float width){
 return ((pos-center)*sunCam)/vec3(width,width,2320.)+.5;
}
float shadowAt(vec3 p){
 vec3 a=shadowCoord(p,vec3(0,44,-62),246.);
 if(max(abs(a.x-.5),abs(a.y-.5))<.498)return texture(nearSh,a);
 vec3 b=shadowCoord(p,vec3(0,74,-183),974.);
 if(max(abs(b.x-.5),abs(b.y-.5))<.498)return texture(farSh,b);
 return .89;
}
float shade(vec3 p,vec3 n){
 float b=1.-max(0.,dot(n,sun));
 vec3 v=shadowCoord(p,vec3(0,44,-62),246.);
 bool close=max(abs(v.x-.5),abs(v.y-.5))<.496;
 float texel=close?shStep.x:shStep.y;
 float dx=texel*(close?246.:974.);
 vec3 offset=dx*(n*(.6+1.45*b)+sun*(.54+.61*b));
 vec3 a=close?shadowCoord(p+offset,vec3(0,44,-62),246.):shadowCoord(p+offset,vec3(0,74,-183),974.);
 if(max(abs(a.x-.5),abs(a.y-.5))>.498)return .91;
 float sum=0.;
 #if defined(MIRROR) || defined(FAST)
 return close?texture(nearSh,a):texture(farSh,a);
 #else
 for(int i=0;i<5;i++){
 vec2 k=i==0?vec2(-.92,-.37):i==1?vec2(.37,-.92):i==2?vec2(.92,.37):i==3?vec2(-.37,.92):vec2(0.);
 vec3 q=a+vec3(k*texel*1.21,0.);
 sum+=close?texture(nearSh,q):texture(farSh,q);
 }
 return sum*.2;
 #endif
}
float noise(vec2 p){return textureLod(noiseMap,(p+.5)/512.,0.).r;}
float cells(vec2 p){return textureLod(noiseMap,(floor(p)+.5)/512.,0.).g;}
float fbm(vec2 p){
 mat2 spin=mat2(1.62,1.21,-1.21,1.62);
 float n=noise(p)*.5;p=spin*p+3.1;n+=noise(p)*.265;p=spin*p-21.;n+=noise(p)*.138;p=spin*p+13.;n+=noise(p)*.067;p=spin*p+32.;return n+noise(p)*.03;
}
float randP(vec2 v){return fract(52.982*fract(dot(v,vec2(.06711056,.00583715))));}
`+airLibrary+`
float dens(vec3 p){return .22+.81*exp(-max(p.y,0.)*.016)+.33*exp(-abs(p.y-36.)*.038);}
float mie(vec3 rd){return .013/(.045+max(.0,1.-dot(sun,rd)));}
vec3 scatterColor(vec3 rd){
 float m=mie(rd);
 return fogCol+solar*(.013+m*.32);
}
vec4 packColor(vec3 rgb,float a){
 #ifdef HDR
 return vec4(max(rgb,0.),a);
 #else
 return vec4(sqrt(clamp(rgb*.126,0.,1.)),a);
 #endif
}
vec3 unpackColor(vec4 rgba){
 #ifdef HDR
 return rgba.rgb;
 #else
 return rgba.rgb*rgba.rgb*7.9365;
 #endif
}
`;
const airFrag=lightCode+`
uniform float fogOn;
void main(){
 vec3 r=ray(uv),rd=normalize(r);
 float dep=texture(depthTex,uv).r,len=min(1240.,length(r)*dist(dep));
 if(rd.y<-.0001)len=min(len,eye.y/-rd.y);
 float l=min(425.,len);
 float T=1.,ins=0.,fog=0.,bank=0.,last=0.,j=randP(gl_FragCoord.xy+phase*25.38);
 #ifdef FAST
 const int N=18;
 #else
 const int N=39;
 #endif
 if(fogOn>.5){
 for(int i=0;i<N;i++){
 float t=(float(i)+1.)/float(N);
 float en=l*t*(.45+.55*t),ds=en-last;
 vec3 p=eye+rd*(last+(airOn>.5?.155+.69*fract(j+float(i)*.618):j)*ds);last=en;
 float y=max(0.,p.y);
 float m=noise(p.xz*.036+vec2(.012*tm,y*.04));
 float d=dens(p)*(.79+.5*m);
 d+=2.4*smoothstep(.49,.84,noise(p.xz*.019+vec2(.019*tm,y*.021))*.67+.33*m)*exp(-abs(y-5.)*.17);
 float steam=min(length(p.xz-vec2(-36,-61)),length(p.xz-vec2(36,-103)));
 if(tideOn>.5)steam=min(steam,length(p.xz-vec2(19.,-176.)));
 d+=mix(17.,10.6,tideOn)*exp(-.019*steam*steam-.016*y*y)*(.26+m);
 float pocket=0.;
 if(airOn>.5){
  pocket=banks(p)*veil*(1.+.3*rain);
  if(rain>.5)pocket+=1.45*rainWall(p)*veil;
  d=d*(.82+.16*rain)+pocket*1.38;
 }
 float a=1.-exp(-haze*ds*d);
 float vis=shadowAt(p)*aperture(p);
 bank+=T*a*(.09+.91*vis)*sat(pocket*1.34);
 ins+=vis*T*a;
 fog+=T*a;
 T*=1.-a;
 }
 }else{
 T=exp(-haze*l*dens(eye+rd*l*.5));fog=1.-T;ins=fog*.58;
 }
 float farT=exp(-haze*max(0.,len-l)*dens(eye+rd*(len+l)*.5));
 ins+=T*(1.-farT)*.8;fog+=T*(1.-farT);
 outC=vec4(fog,ins,log2(len+1.)/11.,bank);
}
`;
const shadeFrag=lightCode+spillField+torrentLight+`
uniform sampler2D albedo,normTex,mirrorTex,fogTex;
uniform vec4 aero;
uniform sampler3D voxel;
uniform float ambientOn,hasMirror,contactOn;
uniform vec2 res;
vec3 sky(vec3 rd){
 if(airOn>.5)return skydome(rd);
 float d=max(.001,rd.y),m=max(0.,dot(rd,sun)),e=1.-m;
 vec3 base=mix(horizon,skyTop,1.-exp(-d*3.15));
 vec3 c=base+solar*(.047*exp(-6.4*e)+.00076/(.006+e));
 vec2 st=rd.xz/(d+.065);
 vec2 p=st*2.85+vec2(tm*.006,3.);
 float n=fbm(p*vec2(.77,1.34));
 float cloud=smoothstep(.472-overcast*.24,.683-overcast*.26,n)*smoothstep(.018,.22,d);
 float edge=smoothstep(.39,.57,n)-smoothstep(.54,.76,n);
 float puff=fbm(st*vec2(1.48,1.63)+vec2(-.012*tm,2.));
 float crest=puff*.66+n*.34;
 cloud=max(cloud,.9*smoothstep(.51,.615,crest)*smoothstep(0.,.11,d));
 edge+=.69*(smoothstep(.48,.58,crest)-smoothstep(.57,.66,crest));
 vec3 cl=ambient*(.52+1.3*(1.-n))+solar*(.015+.054*edge+.159*edge*pow(m,8.));
 c=mix(c,cl,cloud*.92);
 float wisp=fbm(p*vec2(.48,3.82)+15.);
 c+=ambient*.4*smoothstep(.5,.8,wisp)*smoothstep(0.,.26,d);
 if(night>.5){
 float star=cells(st*352.);
 c+=vec3(.68,.85,1.1)*smoothstep(.9985,1.,star)*(1.-cloud)*smoothstep(.13,.48,d);
 }
 float disk=(1.-rain)*(1.-smoothstep(.000152,.000205,e));
 c+=solar*(disk*(3.44+1.9*night)+.19*exp(-234.*e)+.33*exp(-1550.*e))*(1.-cloud*.82);
 return c;
}
float occ(vec3 p,float level){return textureLod(voxel,(p+vec3(256,0,336))/vec3(512,256,512),level).r;}
float openSpace(vec3 p,vec3 n){
 float inside=1.-smoothstep(.85,1.,max(max(abs(p.x),abs(p.z+80.))/256.,p.y/256.));
 vec3 v=n+vec3(0,.36,0);
 float o=occ(p+3.25*v,1.)*.56+occ(p+9.*v,2.4)*.68+occ(p+22.*v,3.8)*.8+occ(p+vec3(0,26,0)+6.*n,4.1)*.42;
 return 1.-inside*clamp(o*.76,0.,.84);
}
float ssao(vec3 p,vec3 n,float z){
 float r=clamp(2.6/z,.008,.115);
 vec2 sc=.5*r/lens;
 float o=0.;
 float phi=6.283185*randP(gl_FragCoord.xy+phase*3.);
 vec2 u=vec2(cos(phi),sin(phi));
 #ifdef FAST
 const int N=6;
 #else
 const int N=15;
 #endif
 for(int i=0;i<N;i++){
 u=mat2(-.737,.676,-.676,-.737)*u;
 float t=(float(i)+.61)/float(N);
 vec2 v=uv+u*sc*t*t;
 float d=dist(texture(depthTex,v).r);
 vec3 q=ray((floor(v*res)+.5)/res)*d-p;
 float qq=dot(q,q);
 o+=max(0.,dot(n,q)*inversesqrt(qq+.0001)-.052)*max(0.,1.-qq/14.);
 }
 return max(.22,1.-o*(2.34/float(N)));
}
uniform sampler3D cityFlux,railFlux;
uniform float giGain,giOnly;
// Gather widening cones along the receiver's hemisphere. A voxel with a high
// alpha consumes most of the remaining cone visibility, reducing light leaks.
vec3 cone(sampler3D volume,vec3 coord,vec3 dir,vec3 unit){
 vec3 v=dir*unit;
 vec4 a=textureLod(volume,coord+1.45*v,.55);
 vec4 b=textureLod(volume,coord+3.3*v,1.49);
 vec4 c=textureLod(volume,coord+6.8*v,2.52);
 vec4 d=textureLod(volume,coord+13.8*v,3.55);
 vec3 L=d.rgb*.64;
 L=c.rgb*.91+(1.-c.a*.87)*L;
 L=b.rgb+(1.-b.a*.89)*L;
 L=a.rgb*.93+(1.-a.a*.89)*L;
 return L*4.;
}
float gridEdge(vec3 uv){
 vec3 edge=min(uv,1.-uv);
 return smoothstep(.001,.096,min(edge.x,min(edge.z,edge.y)));
}
vec3 gather(sampler3D volume,vec3 uv,vec3 unit,vec3 n){
 // Local basis with a tangent biased towards the water, preserving the
 // different colour of the ground and sky at the underside of a bridge.
 vec3 t=normalize(cross(n,abs(n.y)>.96?vec3(0.,0.,1.):vec3(0.,1.,0.)));
 vec3 up=cross(t,n);
 vec3 ray=n*.622;
 vec3 o=uv+n*unit*.38;
 #if defined(FAST) || defined(MIRROR)
 return cone(volume,o,ray-up*.782,unit)*.46+cone(volume,o,n,unit)*.54;
 #else
 vec3 L=cone(volume,o,ray+up*.782,unit)+cone(volume,o,ray-up*.782,unit);
 L+=cone(volume,o,ray+t*.782,unit)+cone(volume,o,ray-t*.782,unit);
 L+=cone(volume,o,n,unit);
 return L*.2;
 #endif
}
vec3 bounceLight(vec3 p,vec3 n,float ao,float sh,int mat){
 vec3 g=(p+vec3(160.,2.,228.))/vec3(320.,192.,320.);
 float w=gridEdge(vec3(g.x,max(g.y,.12),g.z));
 if(w<=0.)return vec3(0.);
 vec3 city=gather(cityFlux,g,1./vec3(textureSize(cityFlux,0)),n);
 vec3 closeUv=(p-vec3(-32.,5.,-66.))/vec3(96.,24.,56.);
 float local=gridEdge(closeUv);
 #ifndef MIRROR
 if(local>0.){
  vec3 tight=gather(railFlux,closeUv,1./vec3(textureSize(railFlux,0)),n);
  city=city*(1.-local*.4)+tight*local*.82;
 }
 #endif
 // A moving water return, limited by the radiance at the foot of this surface.
 float side=.25+.75*sat(.71-n.y);
 if(p.y<21.&&side>.28){
  vec2 q=p.xz+n.xz*(1.9+.32*p.y);
  vec3 bank=textureLod(cityFlux,vec3((q.x+160.)/320.,.5/float(textureSize(cityFlux,0).y),(q.y+228.)/320.),.45).rgb*4.;
  float canal=smoothstep(.028,.145,bank.g)*smoothstep(-.035,.019,bank.b-bank.r*.37);
  vec2 st=vec2(p.x*.39+p.z*.34,p.y*.59-p.z*.11+p.x*.12);
  vec2 ripple=texture(noiseMap,(st*1.73+tm*vec2(.38,-.24))/512.).rg;
  float h=noise(st*vec2(1.24,2.95)+ripple*1.25+tm*vec2(-.49,.31));
  float ring=pow(1.-sat(abs(h-.51)*2.35),5.);
  city+=bank*vec3(.31,.69,.74)*canal*side*exp(-.114*p.y)*(.58+ring*1.21);
 }
 // Keep the chroma of the incident light. Highlight compression limits the
 // influence of nearby lamps and the sunlit water under a dark overhang.
 city*=vec3(1.53,1.41,1.29);
 city=city/(1.+max(city.r,max(city.g,city.b))*.91);
 return city*(.47+.53*ao)*(1.-.23*sh*max(0.,dot(n,sun)))*w*giGain;
}

`+localCode+canopyCode+cabinCode+surfaceCode+fanLighting+meadowLighting+treeLighting+`
uniform float organic,trained;
float caustic(vec2 p,float time,float deep);
vec3 surf(vec3 p,vec3 rd,vec3 n,vec3 al,int mat,float edge,float z,float sill){
 if(torrent.x>.5&&(mat==7||(mat==8&&edge>.998)))return cascadeLight(p,n,al,rd,mat,edge);
 if(mat==26&&sill>.06)return meadowLight(p,n,al,rd,sill,edge);
 if(mat==22&&fanState.x>.5)return amberLight(p,n,al,rd,z,sill,edge);
 if(mat==21&&sill>.06)return treeLight(p,n,al,rd,z,sill,edge);
 if(mat==21)return wrackLight(p,n,al,rd,edge);
 int finishID=mat>=28?mat:0;
 if(finishID!=0)mat=16;
 receiverID=0.;
 if(mat==3&&leafLight>.5&&edge>.12){
  float bits=floor(edge*255.+.5);
  receiverID=(1.+8.*(floor(bits/32.)-1.)+floor(sill*7.+.5))/255.;
  sill=mod(bits,32.)/31.;
  edge=0.;
 }
 bool slender=mat==27;if(slender)mat=1;
 bool honey=mat==22,petal=mat==23;
 if(honey||petal||mat==24)mat=3;
 vec3 base=al*al;
 float nv=max(0.,dot(n,-rd)),nl=max(0.,dot(n,sun));
 vec2 lobes=crownCover(p);
 vec2 cover=vec2(0.);
 if(leafLight>.5&&mat==3&&receiverID==0.)cover=boughShade(p);
 float sh=shade(p,n)*aperture(p)*fanSun(p)*(1.-.94*lobes.x)*(1.-.87*cover.x);
 #ifndef MIRROR
 // Screen-space refinement inside one shadow texel, plus a short range extension for thin structures.
 if(contactOn>.5 && sh>.02 && z<132. && nl>.02){
 float jitter=randP(gl_FragCoord.xy+phase*15.81);
 float hit=0.;
 float bias=.028+z*.00066;
 vec3 a=p-eye+n*bias;
 for(int j=0;j<9;j++){
 float l=(float(j)+jitter+.29)/9.;
 vec3 q=a+sun*(bias+1.61*l*l);
 vec3 f=q*cam;
 vec2 st=.5+.5*(f.xy/(lens*f.z)+jit);
 if(min(st.x,st.y)<0.||max(st.x,st.y)>1.)break;
 float dz=f.z-dist(texture(depthTex,st).r);
 if(dz>bias*.84 && dz<.46+z*.002)hit=max(hit,1.-l*l);
 }
 sh*=1.-hit*.71*(1.-smoothstep(69.,132.,z))*smoothstep(.03,.42,nl);
 }
 #endif
 vec3 pn=abs(n);bool side=pn.y<.7;
 vec2 q=side?vec2(pn.x>pn.z?p.z:p.x,p.y):p.xz;
 vec2 sp=q;
 float luma=noise(p.xz*.21+p.y*.092);
 float grit=texture(noiseMap,q*.017).r;
 float grain=noise(sp*vec2(1.,.18)),pat=cells(q*vec2(1.,.85));
 vec3 emit=vec3(0.);
 float glass=0.,spec=.018;
 if(mat==2||mat==14){
 vec2 b=vec2(q.x*(mat==2?.79:.4),p.y*.25);
 vec2 f=fract(b);vec4 rr=textureLod(noiseMap,(floor(b)+.5)/512.,0.);
 float panel=step(.085,f.x)*step(.19,f.y)*step(f.y,.92)*(side?1.:0.);
 float lit=step(.998-night*.011,rr.r)*step(.28,rr.g);
 if(mat==14)base*=.75;
 float broken=step(.36,rr.a);
 base*=mix(.71,.017+.46*rr.g*broken,panel);
 base*=.52+.48*smoothstep(0.,.16,f.y);
 if(mat==2)base=mix(base,vec3(.23,.229,.193),.77*(1.-panel));
 glass=panel*step(.27,rr.b)*(.22+.73*rr.a)*broken;
 emit=lit*panel*vec3(1.,.46,.13)*(.23+night*2.24);
 }else if(mat==16){
 // Amber spill hits the seats and stanchions rather than an opaque lit pane.
 float strip=.62+.27*sin(p.x*2.22+p.y)+.11*sin(p.x*3.59);
 emit=base*vec3(1.39,.68,.21)*(.26+night*.86)*strip*(.82+.35*n.y);
 }else if(mat==17||mat==20){
 base*=.81+.22*grain+.12*grit;
 emit=base*vec3(.076,.042,.014)*(1.-.65*night);
 spec=.13;glass=mat==17?.033:0.;
 }else if(mat==18){
 emit=base*vec3(2.46,1.79,1.01);
 }else if(mat==19){
 base*=vec3(.7,.61,.58)*(.69+.31*grain);
 nl=.054+.39*abs(dot(n,sun));
 emit=base*vec3(1.24,1.07,.56)*solar*sh*(.012+.039*pow(max(0.,dot(rd,sun)),4.));
 }else if(mat==4){
 glass=.88;spec=.18;
 }else if(mat==1||mat==11||mat==10){
 spec=mat==11?.116:.058;
 float flake=smoothstep(.52,.88,grit*.35+noise(q*vec2(4.5,1.48))*.65);
 base=mix(base,vec3(.161,.072,.029),flake*.67);
 base*=.64+.35*grain+.21*grit;
 if(mat==11)glass=.053;
 }else if(mat==5||mat==12){
 emit=base*(mat==5?3.:.43+1.9*smoothstep(.16,.76,sin(tm*2.7+p.y)));
 }else if(mat==3||mat==9){
 vec2 leafUV=q*6.+floor((p.x+p.z+p.y)*.01);
 float tiled=cells(leafUV);
 base*=.44+.39*pat+.13*grit+.65*tiled;
 base*=vec3(.81,.97,.87);
 nl=.125+.81*abs(dot(n,sun));
 spec=.017;
 emit+=base*vec3(1.2,1.15,.51)*solar*sh*pow(max(0.,dot(rd,sun)),5.)*.19;
 if(honey||petal){
  base*=honey?vec3(1.37,1.06,.93):vec3(1.18,1.03,1.11);
  emit+=base*(ambient*.29+solar*(.043+sh*.131)*pow(sat(dot(rd,sun)),2.));
 }
 }else if(mat==25){
  float veins=noise(q*vec2(8.3,.45)+noise(q*.63)*2.4);
  base*=.36+veins*.65+pat*.23;
  spec=.026;
 }else if(mat==7||mat==8){
 float st=mat==7?noise(vec2(q.x*3.4,(p.y+tm*10.)*.45)):noise(p.xz*2.1+tm*1.7);
 float stream=noise(vec2(q.x*1.52,p.y*.21+tm*1.98));
 float strands=noise(vec2(q.x*7.1,(p.y+tm*11.6)*.12));
 base*=.41+.39*st+.35*stream+.53*strands;
 emit=base*(mat==7?.25:.56)*(ambient+solar*.083);
 emit+=vec3(.55,.82,1.)*.11*night;
 if(tideOn>.5){
  float down=p.y+tm*12.6;
  float curtain=dot(p.xz,abs(p.x+38.)<9.?vec2(.77,-.636):p.z< -145.?vec2(.86,.51):vec2(.61,.79));
  float jet=noise(vec2(curtain*4.1,down*.51)+vec2(.31*strands,.67*stream));
  float bright=smoothstep(.28,.79,.42*jet+.41*strands+.17*st);
  float foam=(1.-smoothstep(.2,3.55,p.y))*smoothstep(.16,.63,jet);
  if(mat==7){
   base=mix(vec3(.082,.242,.256),vec3(.657,.865,.904),sat(bright+foam*.55));
   emit=base*(ambient*.31+solar*.036)*(.54+bright*.53)+vec3(.006,.028,.04);
  }else{
   base*=mix(.53,.89,jet);
   emit*=.57;
  }
 }
 }else if(mat==26){
 emit=base*vec3(4.1,6.8,1.89);
 }else if(mat==15){
 emit=base*(sh*solar*1.23+night*2.5);
 }else{
 float streak=noise(q*vec2(4.,.095)),large=noise(q*.13);
 float g=grain*.22+pat*.18+grit*.25+streak*.23+large*.26;
 base*=.24+g;
 float worn=smoothstep(.48,.82,noise(q*vec2(.78,.172))*.53+cells(q*vec2(2.,2.))*.27+.2*large);
 base=mix(base,base*vec3(.43,.42,.36),worn);
 base*=.62+.46*smoothstep(.0,3.9,p.y);
 vec2 panel=fract(q*vec2(.25,.5));
 base*=.82+.18*smoothstep(0.,.024,min(panel.x,panel.y));
 float moss=smoothstep(.61,.78,.33*grain+.42*large+.25*luma+.083*n.y);
 base=mix(base,vec3(.051,.113,.024),moss*.88);
 base=mix(base,base*vec3(.49,.32,.21),.63*smoothstep(.58,.93,streak*.6+.4*large));
 }
 if(reliefOn>.5&&honey){base*=vec3(.86,.78,.84);emit*=.74;}
 base*=1.+edge*mix(.49,.21,pbrOn);
 if(mat==0||mat==13||mat==1){
 float stain=1.-smoothstep(.68,1.19,p.y+pat*.22);
 base=mix(base,base*vec3(.35,.42,.38),stain);
 if(!side&&n.y>.9)glass+=rain*.32+.055*luma;
 }
 if(mat==13){
 float stripe=1.-step(.185,abs(mod(p.z+1.7,4.)-2.));
 base=mix(base,vec3(.64,.344,.086),stripe*.62*step(.35,grain));
 }
 float ao=1.;
 if(ambientOn>.5){
 ao=openSpace(p,n);
 #ifndef MIRROR
 if(z<255.)ao*=ssao(p-eye,n,z);
 #endif
 }
 float tight=0.;
 vec3 bleed=vec3(0.);
 float detail=1.-smoothstep(29.,89.,z);
 bool solid=mat==0||mat==1||mat==10||mat==11||mat==13||mat==16||mat==17||mat==20||mat==25;
 if(solid&&detail>.001&&(proximity.x+proximity.y)>.001){
  vec4 closeLight=vec4(0.);
  #ifndef MIRROR
  closeLight=nearby(p,n,z);
  #endif
  float occlusion=pocketCover(p,n,z);
  tight=clamp((closeLight.a*1.75+occlusion*.65)*detail*proximity.x,0.,.82);
  // Preserve open edges and direct sunlight. Occlude broad, diffuse
  // illumination more than the screened return on opposing surfaces.
  ao*=1.-tight*.87;
  if(proximity.y>0.){
   // Ambient transfer under the deck. Use the local flux to tint the
   // open faces, and the actual canal cells for the first wet courses.
   vec3 at=(p+n*.42-vec3(-32.,5.,-66.))/vec3(96.,24.,56.);
   vec3 rail=textureLod(railFlux,at,1.75).rgb*gridEdge(at)*4.;
   float access=ao*(1.-tight)*(1.-.74*sh*nl);
   vec3 low=rail*vec3(1.12,.87,.72)*.88;
   low+=ambient*vec3(.72,.55,.38)*(.33+.56*sat(n.y+.24));
   if(p.y<5.&&p.y>0.&&tideOn>.5){
    vec2 bank=p.xz+n.xz*(1.34+p.y*.33);
    vec3 st=vec3((bank.x+160.)/320.,.5/float(textureSize(cityFlux,0).y),(bank.y+228.)/320.);
    vec3 pool=textureLod(cityFlux,st,.33).rgb*4.;
    float wet=smoothstep(.058,.169,pool.g)*smoothstep(.018,.083,pool.b-pool.r*.55);
    float caust=caustic(bank+p.y*.74,tm,p.y*.51)*causticOn;
    low+=pool*vec3(.18,.77,.715)*wet*exp(-p.y*.84)*(.6+2.8*caust)*(.89-.69*n.y);
   }
   bleed=(closeLight.rgb*4.8*(1.-tight*.73)+low*access)*detail*proximity.y;
   bleed/=1.+.67*max(bleed.r,max(bleed.g,bleed.b));
  }
 }
 if(proximity.w>.5)return proximity.w<1.5?vec3(1.-tight):sqrt(max(vec3(0.),bleed*2.));
 vec3 bounce=mix(vec3(.64,.77,.68),vec3(1.05),sat(n.y*.54+.49));
 float skyLight=.66+.36*n.y;
 vec3 diffuse=ambient*bounce*(skyLight*ao)+solar*(nl*sh*.55+.009*ao*max(0.,n.x+.43));
 if(reliefOn>.5&&(mat==0||mat==1||mat==13||mat==25)){
  float access=smoothstep(.09,.86,ao)*(1.-smoothstep(60.,156.,z));
  diffuse+=vec3(.21,.169,.134)*access*(1.-night*.86)*(.54+.46*abs(n.x))*(.76+.52*abs(n.y)+.55*edge);
 }
 diffuse+=vec3(.019,.061,.056)*(1.-night*.79)*exp(-p.y*.114)*ao;
 vec3 refl=reflect(rd,n);
 float rs=max(dot(refl,sun),0.);
 // Local bounce on riveted girders and the sodium lamps of the train.
 vec3 center=vec3(21.,19.6,-38.4);
 float trainD=length((p-center)*vec3(.17,.79,.36));
 diffuse+=vec3(1.3,.548,.142)*(night*.97+.14)/(1.+trainD*trainD);
 if(density<.5&&mat==4&&abs(p.y-19.7)<2.4&&abs(p.x*.411-47.49-p.z)<2.7&&p.x>2.){
 float q1=cells(vec2(floor(p.x*.94),1.));
 emit+=vec3(1.,.37,.073)*night*(.056+1.15*step(.38,q1));
 }
float sig=length(p-vec3(1.67,16.,60.7));
 float lightP=length(p-vec3(19.3,21.9,-35.3));
 diffuse+=vec3(1.,.094,.017)*(.1+night*1.32)*min(1.,4./(.37+min(sig*sig,lightP*lightP)));
 vec3 gi=vec3(0.);
 if(giGain>0.){
  gi=bounceLight(p,n,ao,sh,mat);
  // Thin leaves transmit the filtered warm return from the far side.
  if(mat==3||mat==19)gi+=vec3(.22,.172,.067)*solar*giGain*sh*pow(sat(dot(rd,sun)),5.)*.071;
  gi=gi*(1.-tight*.61)+bleed;
  diffuse+=gi;
 }
 if(organic>.5&&(mat==3||mat==19)){
  // Backlight and edge scatter through the thin lamina, in linear space.
  float wrap=sat(.47+.51*dot(rd,sun));
  float rim=pow(1.-abs(dot(n,rd)),3.);
  float pass=sh*(.16+.77*wrap*wrap+rim*.15)*(.23+.77*sill);
  vec3 warmth=honey?vec3(1.,.68,.25):petal?vec3(1.,.69,1.1):vec3(.79,.97,.27);
  diffuse+=solar*warmth*pass*.34+ambient*(.13+.19*sill)*ao;
  if(!honey&&!petal){
   base=mix(base,vec3(.16,.234,.043)*(.46+.58*sill),.215);
   base*=vec3(.95,1.02,.96);
   if(trained>.5){
    float live=(1.-smoothstep(11.,44.,z));
    diffuse+=live*(solar*pass*.24+ambient*(.32+.42*sill)*ao);
    base*=mix(vec3(1.),vec3(.88,1.045,.94),live);
   }
  }else if(petal){base*=vec3(.86,.76,.94);emit*=.65;}
  else base*=vec3(.87,.83,.79);
 }
 if(giOnly>.5)return gi*base*2.6;
 if(leafLight>.5){
  // The train roof screens direct sunlight. Sky reflected from the open
  // bank lights the outboard leaves, casting a softer second silhouette.
  float day=(1.-night*.92)*(1.-.79*overcast);
  float bank=sat(dot(n,openBank));
  float bankLight=(1.-lobes.y)*day;
  float local=leafRange*(1.-smoothstep(6.,11.,length(p-crownOrigin)));
  if(mat==3||mat==19||mat==9){
   float thin=smoothstep(.13,.96,sill);
   float window=sat(.43+.57*dot(rd,sun));
   float through=sat(-dot(n,sun)*.68+.32);
   float cuticle=pow(sat(dot(refl,openBank)),25.);
   float exposed=sat(.15+.85*ao);
   float skySide=sat(.18+.62*bank+.27*max(n.y,0.));
   float tips=thin*thin*(.3+.7*window);
   vec3 dye=honey?vec3(1.,.59,.14):petal?vec3(.75,.52,1.):vec3(.82,.91,.18);
   // Thin margins transmit more than the central rib. The interior of
   // the crown receives a cool return even when both light paths close.
   float inside=max(.72*lobes.x,lobes.y);
   float fill=local*(1.-lobes.y)*(.74+.26*(1.-lobes.x))*(petal?.16:receiverID==0.?.41:1.);
   diffuse*=mix(vec3(1.),vec3(.55,.65,.81),local)*mix(vec3(1.),vec3(.28,.35,.47),inside);
   if(!honey&&!petal)base*=mix(vec3(1.),vec3(.69,.79,.86),.36+.64*local);
   diffuse+=dye*solar*sh*(.034+.36*tips)*(1.-.71*max(al.r,al.g))*(.17+.8*through);
   diffuse+=vec3(1.,.69,.27)*day*fill*skySide*(.31+.43*thin);
   emit+=(petal?vec3(.71,.44,1.):vec3(1.,.81,.16))*day*fill*(.003+.38*tips)*(.23+.77*skySide);
   emit+=day*vec3(1.,.85,.58)*(.16*pow(rs,36.)*sh+.32*cuticle*local*bankLight*(receiverID==0.?.39:1.))*exposed;
   diffuse*=mix(vec3(1.),vec3(.19,.28,.35),cover.y*(honey?.79:1.));
   emit*=1.-.72*cover.y;
   float pack=1.-smoothstep(.21,.86,ao);
   if(honey||petal||mat==19)diffuse*=1.-.34*pack;
  }else if(local>0.){
   diffuse*=1.-lobes.y*(.44+.32*day);
   if(solid){
    diffuse+=vec3(.81,.56,.29)*bankLight*local*(.23+.77*bank)*ao;
    // A broad warm reflection from the open bank breaks up across paint.
    if(mat==10||mat==11||mat==17||mat==20){
     emit+=base*vec3(.39,.27,.12)*bankLight*local*(.25+.75*bank)*(.35+.65*ao);
    }
   }
  }
 }
 if(dapple>0.&&leafRange>.0){
  vec2 cut=sunFleck(p);
  if(cut.x>.0){
   float open=1.-cut.y;
   float level=cut.x*(1.-.96*night)*(1.-.83*overcast+.25*afterRain);
   float fleck=level*open;
   float lightAngle=dot(n,normalize(vec3(.116,.82,.84)));
   vec3 shaft=mix(vec3(1.,.78,.43),vec3(1.,.66,.22),afterRain);
   if(mat==3){
    float grazing=pow(1.-nv,3.);
    float lightSide=.26+.74*sat(abs(lightAngle));
    float trans=smoothstep(.26,.94,sill);
    float vein=(.18+.82*trans)*(.25+.75*sat(.35-lightAngle));
    diffuse*=1.-level*(.22+.46*cut.y);
    emit*=1.-(.13+.52*cut.y)*level;
    diffuse+=fleck*lightSide*(shaft*.92+vec3(.53,.84,.12)*vein);
    float lacquer=pow(sat(dot(refl,normalize(vec3(.116,.82,.84)))),44.);
    emit+=fleck*shaft*(.13*vein+.075*grazing+lacquer*(.13+.34*afterRain));
   }else if(solid){
    diffuse*=1.-level*(.07+.39*cut.y);
    emit*=1.-level*(.08+.33*cut.y);
    float strong=(.15+.85*sat(lightAngle))*(.41+.59*ao);
    float colour=1.-.67*smoothstep(.17,.63,min(base.r,base.g));
    strong*=colour;
    diffuse+=shaft*fleck*strong*(mat==16?1.45:.81);
    if(mat==10||mat==11||mat==16||mat==17||mat==20)
     emit+=shaft*base*fleck*strong*.39;
   }
  }
 }
 diffuse*=1.-tight*(.38-.23*sh*nl);
 if(pbrOn>.5){
  vec3 c=finish(p,n,-rd,q,mat,base,edge,glass,ao,sh,z,diffuse,emit,sill,honey,petal,slender,tight,bleed);
  if(cabin.w>0.&&z<94.&&inspect<.5)
   c=coachLight(p,n,-rd,mat,base,edge,ao,z,c,finishID);
  return c;
 }
 vec3 color=base*diffuse+emit;
 color+=spec*(pow(rs,mat==4?180.:34.)+.03)*solar*sh*nl;
 color+=glass*(ambient*vec3(.48,.75,.95)*(.33+sat(refl.y))*(.24+pow(1.-nv,3.))*ao+pow(rs,240.)*solar*sh*.68);
 return color;
}
`;

const shadeEnd=canalCode+`
uniform vec4 contacts[4];
vec3 water(vec3 p,vec3 rd,float t,float depth){
 vec2 st=p.xz;
 float fade=1.-smoothstep(140.,410.,t);
 vec2 k=st*vec2(.44,.84);
 vec2 flow=vec2(tm*.39,tm*-.31);
 vec2 ripple=(texture(noiseMap,(k+flow)*.003).gb-.5)*.065;
 ripple+=(texture(noiseMap,(k*vec2(2.1,6.1)-flow*2.53)*.0021).rg-.5)*.082;
 ripple+=(texture(noiseMap,(k*vec2(6.,14.)+flow*5.)*.002).rb-.5)*.061;
 ripple.y+=sin(5.*p.z+tm*1.94+sin(p.x*1.8))*.021;
 // Cell-local capillary rings under rainfall or near a waterfall.
 float falloff=min(length(st-vec2(-35,-60)),length(st-vec2(35.5,-101)));
 float shower=max(1.-smoothstep(4.,16.,falloff),rain);
 if(shower>.02){
 vec2 dr=st*1.66;
 vec2 local=fract(dr)-.5;
 float age=fract(cells(dr)+tm*1.7);
 float ring=length(local)-age*.5;
 ripple+=shower*local*exp(-abs(ring)*21.)*sin(84.*ring)*(.71-age*.62);
 }
 float crest=0.;
 if(t<18.&&contacts[0].w>0.){
  for(int i=0;i<4;i++){
   vec4 hit=contacts[i];
   float age=tm-hit.z;
   if(age<0.||age>1.85||hit.w==0.)continue;
   vec2 delta=st-hit.xy;
   float d=length(delta);
   float front=d-.115-age*(1.38+.54*hit.w);
   float envelope=hit.w*exp(-age*1.67-abs(front)*(7.6+5.*step(0.,front)));
   ripple+=delta/max(.08,d)*sin(33.*front)*.31*envelope;
   crest+=envelope*smoothstep(.4,1.,cos(33.*front));
  }
 }
 ripple*=fade*.88+.12;
 #ifndef MIRROR
 if(tideOn>.5&&giOnly<.5&&inspect<.5)return canal(p,rd,t,depth,ripple,crest);
 #endif
 vec3 n=normalize(vec3(ripple.x,1.,ripple.y)),r=reflect(rd,n);
 float nl=max(0.,dot(n,sun)),nv=max(0.,-dot(rd,n));
 float fres=.075+.9*pow(1.-nv,4.72);
 float sh=shade(p,n)*aperture(p);
 float v=noise(st*.076+flow*.04);
 vec3 deep=mix(vec3(.006,.079,.085),vec3(.019,.192,.16),v);
 vec3 col=deep*(ambient*.83+solar*(.043+sh*nl*.38));
 if(giGain>0.){
  vec3 loc=(p+vec3(160.,2.,228.))/vec3(320.,192.,320.);
  vec3 reflected=cone(cityFlux,loc,normalize(r+vec3(0.,.35,0.)),1./vec3(textureSize(cityFlux,0)));
  vec3 added=deep*reflected*giGain*gridEdge(vec3(loc.x,.42,loc.z));
  if(giOnly>.5)return added*2.6;
  col+=added;
 }
 if(giOnly>.5)return vec3(0.);
 vec2 uvR=uv+vec2(ripple.x,ripple.y)*vec2(.15,.37)*sat(depth*.5);
 vec3 ref=hasMirror>.5?unpackColor(textureLod(mirrorTex,clamp(uvR,.002,.998),0.)):ambient*.7;
 col=mix(col,ref,fres);
 float gleam=max(dot(sun,r),.0);
 col+=solar*sh*(pow(gleam,540.)*1.34+pow(gleam,49.)*.095+2.7*pow(gleam,2850.));
 float foam=1.-smoothstep(.0,.38,depth*(.49+nv));
 foam=max(foam,1.-smoothstep(3.,8.,min(length(st-vec2(-38,-63)),length(st-vec2(38,-105)))));
 vec2 current=st+vec2(0.,-.63*tm);
 float film=fbm(current*vec2(.77,1.44)+ripple*1.88);
 foam+=.51*smoothstep(.48,.78,film)*(1.-smoothstep(1.,13.,falloff));
 foam+=min(.68,crest*.59);
 col+=foam*(.26+.74*noise(st*3.+flow))*(ambient+solar*sh*.32)*.63;
 float plankton=smoothstep(.816,.942,film)*.58*night;
 col+=vec3(.043,.77,.61)*plankton;
 return col;
}
void main(){
 vec3 r=ray(uv);vec3 rd=normalize(r);
 float dep=texture(depthTex,uv).r;float z=dist(dep);
 float len=length(r)*z;
 vec3 p=eye+r*z;vec3 col;
 bool air=dep>=1.;
 #ifndef MIRROR
 if(rd.y<0.&&p.y<0.){
 float t=eye.y/-rd.y;
 p=eye+rd*t;col=water(p,rd,t,len-t);len=t;air=false;
 }else
 #endif
 if(air)col=sky(rd);
 else{
 vec4 al=texture(albedo,uv),n=texture(normTex,uv);
 int token=int(al.a*255.+.5);
 col=surf(p,rd,normalize(n.xyz*2.-1.),al.rgb,token&31,n.w,z,float(token>>5)/7.);
 }
 if(proximity.w>.5){outC=packColor(air||p.y<=.001?vec3(proximity.w<1.5?1.:0.):col,1.);return;}
 if(inspect>.5){outC=packColor(air||p.y<=.001?vec3(.014,.022,.03):col,1.);return;}
 if(giOnly>.5){outC=packColor(air?vec3(.001):col,1.);return;}
 #ifdef MIRROR
 float fog=air?0.:1.-exp(-len*haze*dens(vec3(0.,max(0.,p.y*.66),0.)));
 col=mix(col,scatterColor(rd),fog);
 if(spark>.001&&!air)col+=incident(rd)*fog;
 #else
 // Depth-aware reconstruction keeps cable silhouettes from leaking into sky.
 vec2 fsize=vec2(textureSize(fogTex,0));
 vec2 q=uv*fsize-.5;
 vec2 f=fract(q);
 vec3 a=vec3(0.);
 float sum=0.;
 float code=log2(min(1240.,len)+1.)/11.;
 for(int i=0;i<4;i++){
 vec2 off=vec2(i&1,i>>1);
 vec4 s=texture(fogTex,(floor(q)+off+.5)/fsize);
 vec2 w=mix(1.-f,f,off);
 float k=max(.0002,w.x*w.y)*exp2(-179.*abs(s.b-code));
 a+=s.rga*k;
 sum+=k;
 }
 float exact=1.-exp(-max(0.,len)*haze*dens(eye+rd*len*.5));
 a=mix(vec3(exact,exact*.32,0.),a/max(1.e-7,sum),smoothstep(.00003,.002,sum));
 if(reliefOn>.5&&!air)a*=.69+.31*smoothstep(40.,132.,len);
 float fog=a.r,ins=a.g;
 if(air){
 float d=.10+.84*exp(-max(0.,rd.y)*9.);
 fog*=d;ins*=d;
 }
 vec3 scat=fogCol*(.064*fog+.69*ins)+solar*(.0005*fog+(.009+mie(rd)*.56)*ins);
 if(airOn>.5){
  float facing=sat(dot(rd,sun));
  float sunset=(1.-smoothstep(.4,.63,sun.y))*(1.-night)*(1.-rain);
  float lightShaft=.033+.108*pow(facing,7.)+.19*exp((facing-1.)*25.);
  float fogBank=a.z*(air?.38:1.);
  vec3 cool=vec3(.56,.86,1.14);
  vec3 inAir=fogCol*cool*(.153*fog+.51*ins)+solar*(.002*fog+(.026+mie(rd)*.54)*ins);
  inAir+=(ambient*vec3(.28,.38,.52)+solar*lightShaft*(1.+sunset*.61))*fogBank;
  inAir+=solar*(.014+.06*pow(facing,9.))*ins;
  inAir+=incident(rd)*(.83*fog+.67*fogBank);
  if(air){
   float highRay=smoothstep(.04,.38,rd.y);
   fog*=mix(.89,.5,highRay);
   inAir*=mix(.88,.48,highRay);
  }
  if(aero.x>0.&&fogOn>.5){
   float clearPath=afterRain*min(1.,aero.w)*(1.-smoothstep(27.,65.,eye.y));
   inAir*=1.-clearPath*.43;
   fog*=1.-clearPath*.24;
  }
  scat=inAir;
 }
 col=col*(1.-fog)+scat;
 // Low pockets of mist at the weirs. Integrate a short analytic lobe and advect the density.
 for(int f=0;f<3;f++){
 vec3 base=f==0?vec3(-35.,2.,-60.):f==1?vec3(34.,3.,-101.):vec3(20.,2.,-176.);
 vec3 rel=base-eye;
 float t=clamp(dot(rel,rd),0.,len);
 vec3 closest=eye+rd*t-base;
 float m=exp(-dot(closest*vec3(.7,1.,.7),closest)*.022);
 if(m>.002){
 float mask=noise(closest.xz*.28+vec2(-.13*tm,closest.y*.2-.16*tm));
 col=mix(col,ambient*1.28+solar*.025,(1.-.82*torrent.x)*m*(.17+.46*mask)*(1.-tideOn*.59)*smoothstep(0.,6.,len));
 }
 }
 if(airOn>.5&&eye.y>48.&&len>580.){
  // Let the highest streets, the canal plane and open sky converge together.
  float coast=(1.-smoothstep(.0,.167,abs(rd.y)))*smoothstep(48.,180.,eye.y)*smoothstep(580.,1250.,len);
  col=mix(col,mix(horizon,fogCol,.48)*mix(vec3(1.),vec3(.66,.69,.87),smoothstep(.5,1.,night))+incident(rd),coast);
 }
 if(rain>.05){
 vec2 flow=vec2(rd.x,rd.y)/max(.5,abs(rd.z));
 float rainstreak=0.;
 float squall=airOn>.5?.085+.047*sin(windClock*1.72)+.064*dot(cam[0].xz,vec2(1.,.1)):.134;
 for(int i=0;i<3;i++){
 float scale=1.+float(i)*.41;
 vec2 r0=vec2((uv.x+uv.y*squall)*res.x/res.y+cam[2].x*.3+sin(tm*.6)*.005,uv.y+cam[2].y*.6);
 vec2 p0=r0*vec2(161.,16.8)*scale+vec2(17.1*scale,tm*(13.1+scale*6.2));
 vec2 f=fract(p0);
 float h=cells(p0);
 rainstreak+=step(.958,h)*(1.-smoothstep(.032,.249,abs(f.x-.5)))*smoothstep(.0,.8,f.y)*(1.-smoothstep(.8,1.,f.y))*smoothstep(0.,5.*scale,len);
 }
 col+=rainstreak*vec3(.018,.026,.033)*rain*(1.+.36*airOn+spark);
 if(airOn>.5){
  float curtain=rainWall(eye+rd*min(len,128.))*smoothstep(17.,95.,len);
  col=mix(col,fogCol*vec3(.47,.69,.93)+incident(rd),.23*curtain);
  col+=spark*vec3(.008,.018,.034)*(.43+curtain);
 }
 }
 #endif
 #ifndef MIRROR
 if(cabin.y>0.&&fogOn>.5&&pbrOn>.5)col=aisleAir(rd,len,col);
 #endif
 if(afterRain>.5)col=bow(col,rd,len);
 outC=packColor(col,1.);
}`;
const taaFrag=lightCode+`
uniform sampler2D inputTex,oldTex;
uniform mat3 lastCam;
uniform vec3 lastEye;
uniform vec2 lastLens,lastJit,res;
uniform float blend;
vec3 readC(vec2 st){return unpackColor(texture(inputTex,st));}
// Five bilinear samples reconstruct the previous frame with a Catmull-Rom kernel.
vec3 historySample(vec2 st){
 #ifdef FAST
 return unpackColor(texture(oldTex,st));
 #else
 vec2 tex=st*res;
 vec2 m=floor(tex-.5)+.5;
 vec2 x=tex-m,x2=x*x;
 vec2 a=x*(-.5+x*(1.-.5*x));
 vec2 b=1.+x2*(-2.5+1.5*x);
 vec2 c=x*(.5+x*(2.-1.5*x));
 vec2 d=.5*x2*(x-1.);
 vec2 s=b+c;
 vec2 center=(m+c/s)/res,l=(m-1.)/res,r=(m+2.)/res;
 vec3 col=unpackColor(texture(oldTex,center))*s.x*s.y;
 col+=unpackColor(texture(oldTex,vec2(l.x,center.y)))*a.x*s.y;
 col+=unpackColor(texture(oldTex,vec2(r.x,center.y)))*d.x*s.y;
 col+=unpackColor(texture(oldTex,vec2(center.x,l.y)))*a.y*s.x;
 col+=unpackColor(texture(oldTex,vec2(center.x,r.y)))*d.y*s.x;
 return col/(s.x+s.y-s.x*s.y);
 #endif
}
void main(){
 float d=dist(texture(depthTex,uv).r);
 vec3 r=ray(uv);
 if(r.y<0.)d=min(d,eye.y/-r.y);
 vec3 a=(eye-lastEye+r*d)*lastCam;
 vec2 pos=.5+.5*(a.xy/(lastLens*a.z)+lastJit);
 vec3 c=readC(uv);
 float weight=blend;
 if(a.z<=0.||min(pos.x,pos.y)<0.||max(pos.x,pos.y)>1.)weight=0.;
 if(weight>0.){
 vec3 h=historySample(pos);
 vec2 s=1./res;
 vec3 c1=readC(uv+vec2(s.x,0)),c2=readC(uv-vec2(s.x,0)),c3=readC(uv+vec2(0,s.y)),c4=readC(uv-vec2(0,s.y));
 vec3 lo=min(c,min(min(c1,c2),min(c3,c4))),hi=max(c,max(max(c1,c2),max(c3,c4)));
 vec3 pad=(hi-lo)*.13+vec3(.007);
 h=clamp(h,lo-pad,hi+pad);
 float m=length((pos-uv)*res);
 weight*=1.-.25*smoothstep(1.,20.,m);
 c=mix(c,h,weight);
 }
 outC=packColor(c,1.);
}`;
const blurFrag=lightCode+`
uniform sampler2D inputTex;
uniform vec2 delta;
uniform float threshold;
vec3 bright(vec2 pos){
 vec3 c=unpackColor(texture(inputTex,pos));float l=max(max(c.r,c.g),c.b);
 return c*max(0.,l-threshold)/max(.0001,l);
}
void main(){
 vec3 v=.227*bright(uv)+.3162*(bright(uv+delta*1.385)+bright(uv-delta*1.385))+.07027*(bright(uv+delta*3.23)+bright(uv-delta*3.23));
 outC=packColor(v,1.);
}`;
const postFrag=lightCode+`
uniform sampler2D inputTex;
#ifndef NO_BLOOM
uniform sampler2D halo,halo2;
#endif
uniform float glow,expGain,wipe,inspect;
uniform sampler2D rawAlbedo,rawNormal;
uniform vec2 res;
vec3 curve(vec3 c){
 return (c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
}
void main(){
 vec3 col=unpackColor(texture(inputTex,uv));
 if(inspect>.5){outC=vec4(col,1.);return;}
 vec2 stepUV=1./res;
 vec3 avg=(unpackColor(texture(inputTex,uv+vec2(0,stepUV.y)))+unpackColor(texture(inputTex,uv-vec2(0,stepUV.y)))+unpackColor(texture(inputTex,uv+vec2(stepUV.x,0)))+unpackColor(texture(inputTex,uv-vec2(stepUV.x,0))))*.25;
 col=max(col*.83,col+.24*(col-avg));
 #ifndef NO_BLOOM
 vec3 bloom=unpackColor(texture(halo,uv))*.19+unpackColor(texture(halo2,uv))*.29;
 col+=glow*bloom;
 #endif
 vec2 st=uv-.5;
 col*=expGain*(1.045-.62*dot(st,st));
 vec3 f=curve(col);
 float lum=dot(f,vec3(.22,.7,.08));
 f=mix(vec3(lum),f,1.109);
 f*=mix(vec3(.79,1.012,1.049),vec3(1.03,.993,.934),smoothstep(.13,.79,lum));
 f+=vec3(-.001,.003,.007)*(1.-smoothstep(.015,.28,lum));
 f=mix(f,vec3(1.,.94,.82)*f,.24*smoothstep(.5,1.,lum)*(1.-night));
 f=pow(clamp(f,0.,1.),vec3(.45));
 f=f*(.957+.068*smoothstep(.1,.79,lum));
 f+=(randP(gl_FragCoord.xy)-.5)*.004;
 if(wipe>0.&&uv.x<wipe){
 float depth=texture(depthTex,uv).x;
 vec3 p=eye+ray(uv)*dist(depth);
 vec3 n=normalize(texture(rawNormal,uv).xyz*2.-1.);
 vec3 flatColor=texture(rawAlbedo,uv).rgb;
 // Inspect the voxel palette with a directional fill. The sky and the canal become solid swatches.
 f=flatColor*(.69+.24*n.y-.083*n.x+.039*n.z);
 if(depth>=1.)f=vec3(.62,.71,.75);
 if(p.y<0.)f=vec3(.146,.332,.344);
 }
 if(wipe>0.&&abs(uv.x-wipe)<1./res.x)f=vec3(1.,.76,.52);
 outC=vec4(f,1.);
}`;
