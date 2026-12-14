// Water common to the G-buffer, planar reflection and 30 Hz canal simulation.
// The third coordinate of the local frame points out of the opening.
const spillway={draws:0,triangles:0,drops:0};
function fallsMode(){
 return opt.tide&&opt.dense&&!opt.lightDebug&&!opt.inspect&&!opt.indirect?opt.falls:0
}
function flowMask(){
 const m=fallsMode();
 return [m&1,opt.foam?(m>>1)&1:0,(m>>2)&1,opt.discharge]
}
const spillField=`
uniform vec4 torrent;
vec4 sluice(int id){
 return id==0?vec4(-38.,-63.,29.,11.):id==1?vec4(38.,-105.,38.,9.):vec4(20.,-178.,22.,14.);
}
vec2 bankAxis(int id){
 return id==0?vec2(.771246,-.636537):id==1?vec2(.605820,.795602):vec2(.857709,.514136);
}
float plunge(float width){return 1.62+.036*width+.51*(torrent.w-1.);}
float pressure(float x,float time){
 return .51+.27*sin(x*2.67+time*4.53+.72*cos(3.42*x-time*2.11))+.22*cos(4.29*x-3.62*time);
}
// q.xy = lateral and downstream distances from the strike line.
// q.z = half span, q.w = distance to the closest point of the finite line.
vec4 plungePool(vec2 p,out mat2 frame){
 int id=p.x<0.?0:p.y< -142.?2:1;
 vec4 outlet=sluice(id);
 vec2 axis=bankAxis(id);
 frame=mat2(axis,vec2(-axis.y,axis.x));
 vec2 q=(p-outlet.xy)*frame;
 q.y-=plunge(outlet.w);
 float span=outlet.w*.422;
 return vec4(q,span,length(vec2(max(0.,abs(q.x)-span),q.y)));
}
`;
function spillBudget(distance,quality){
 const tier=Math.max(0,quality-(distance>56?1:0));
 const far=distance>106;
 return {sheet:far?[5,14,11]:[[6,30,16],[10,54,28],[14,72,37]][tier],
         bore:far?[32,9,1]:[[64,16,1],[124,29,1],[164,39,1]][tier],
         spray:distance>76?0:[1350,4700,8100][tier]}
}
function initSpillway(){
 spillway.mesh=createProgram(common+spillField+spillVS,spillField+spillFS);
 spillway.droplets=createProgram(common+spillField+spritzVS,spritzFS)
}
function drawSpillway(c,mirror,t){
 if(!mirror)Object.assign(spillway,{draws:0,triangles:0,drops:0});
 // IDs 7/8 also occur on ordinary voxel meshes. For the compact passes
 // reserve 28 (curtain & lip), 29 (roller), 30 (spray) exclusively for
 // procedural water. The studio renderer keeps its original 7/8 contract.
 const waterID=opt.flowLook?28:7;
 const filaments=+(opt.flowLook===2&&hasDistrict());
 const torrent=flowMask();
 if(!torrent[0])return;
 G.bindVertexArray(null);
 for(const [id,[x,z,h,w]] of mistSources.entries()){
  const d=sub([x,h*.5,z],c.eye),r=Math.hypot(.5*h,.62*w,7),distance=Math.hypot(...d);
  if(dot(d,c.b[2])< -r||c.tan.some((l,i)=>abs(dot(d,c.b[i]))>l*dot(d,c.b[2])+r*Math.hypot(1,l)))continue;
  const {sheet,bore,spray}=spillBudget(distance,opt.quality);
  const args={eye:c.eye,cam:c.b.flat(),lens:c.tan,jit:c.jit,clockSec:t,outletID:id,torrent,waterID,filaments,noiseMap:noiseTex};
  for(const part of torrent[1]?[0,1,2]:[0,2]){
   if(part===2&&dot(sub([x,h,z],c.eye),c.b[2])< -1.5*w)continue;
   const grid=part===2?[bore[0],bore[1],1]:part?bore:sheet,[u,v,n]=grid;
   use(spillway.mesh,{...args,grid,part});
   G.drawArraysInstanced(G.TRIANGLE_STRIP,0,2*(u+1),v*n);account(2*u*v*n);
   if(!mirror){spillway.draws++;spillway.triangles+=2*u*v*n}
  }
  if(torrent[1]&&spray&&!mirror){
   use(spillway.droplets,{...args,screenHeight:H});
   G.drawArrays(G.POINTS,0,spray);account(0);spillway.draws++;spillway.drops+=spray
  }
 }
}

const spillVS=`
uniform sampler2D noiseMap;
uniform float clockSec,outletID,part,filaments;
uniform vec3 grid;
out vec3 location,uvFlow;
out vec4 stream;
float prn(float x){return fract(33.33*fract(x*.1031)*(fract(x*.11369)+17.3));}
vec2 grain(vec2 p){return textureLod(noiseMap,(p+.5)/512.,0.).rg-.5;}
void main(){
 int id=int(outletID),row=gl_InstanceID%int(grid.y);
 vec4 o=sluice(id);
 vec2 ax=bankAxis(id),front=vec2(-ax.y,ax.x);
 float i=float(gl_InstanceID/int(grid.y));
 float u=float(gl_VertexID/2)/grid.x,v=float(row+(gl_VertexID&1))/grid.y;
 float time=clockSec,clockRate=.72;
 float x,y,z;
 // Resolve the curled lip when looking down into the intake. At street
 // level it is hidden by the falling sheet. Fade the extra overlap by height.
 float overhead=smoothstep(o.z-6.,o.z-.5,eye.y);
 if(part>1.5){
  // A continuous deep intake feeds the crest. The last quarter follows
  // the roll of the water over the rim, tangential to the vertical wall.
  x=(u-.5)*o.w*1.13;
  float arc=smoothstep(.61,1.-.18*overhead,v)*1.570796;
  float curl=overhead*smoothstep(.8,1.,v);
  float distanceIn=min(v/.62,1.);
  z=-o.w*1.25*(1.-distanceIn)-.51+1.19*sin(arc);
  vec2 chop=grain(vec2(x*1.25,(z-time*2.25)*2.44));
  float slope=.15*sin(x*2.75+chop.x+time*.87);
  y=o.z+.17+1.29*cos(arc)+.118*chop.y+slope*(.23+.5*arc);
  y-=smoothstep(.96,1.,distanceIn)*.067;
  // Tuck the upstream and two outside boundaries inside the concrete.
  float poolEdge=max(1.-smoothstep(.11,.47,distanceIn),smoothstep(.47,.56,abs(x)/o.w)*(1.-smoothstep(.63,.86,distanceIn)));
  y-=2.21*poolEdge;
  z+=arc*(.06*chop.x+.05*sin(x*4.4));
  z+=overhead*.23*sin(arc)-curl*curl*(.79+.19*chop.x);
  y-=curl*(2.24+.67*chop.x+1.34*slope);
  uvFlow=vec3(x,z+1.07*arc+3.01*curl-2.4*time,z);
  stream=vec4(arc/1.570796,distanceIn,x/o.w,curl);
 }else if(part<.5){
  // A low continuous sheet behind several independently curling curtains.
  // Parameterise by flight time so the texture stretches as speed increases.
  float seed=i*17.22+outletID*42.13;
  float g=prn(seed+4.),b=prn(seed+77.),c=prn(seed+12.);
  float layer=i<8.?0.:i<16.?1.:2.;
  float lane=layer<1.?i/8.:layer<2.?(i-8.)/8.:(i-16.)/max(1.,grid.z-16.);
  float a=u*2.-1.,radius=o.w*(layer<1.?.080:layer<2.?.060:.019)*(.7+.63*g);
  float mid=(lane-.5+(layer<2.?.0625:.024))*.957*o.w+(b-.5)*(layer<1.?.45:1.1);
  float f=v;
  float flight=sqrt((o.z+1.04)/4.905)*f;
  float release=clockRate*time-flight;
  float s=release*(.95+.10*g)+seed;
  float drift=.39*sin(s*3.17)+.26*sin(s*6.14+b*27.)+.10*sin(17.23*s);
  float r=radius*(.87+.21*torrent.w)*(1.+f*(.48*drift-.18+.16*layer));
  x=mid+a*r+f*((c-.5)*.83+drift*(.42+.18*layer));
  float fold=sin(x*4.7+.83*sin(x*7.)+2.*s);
  vec2 swirl=grain(vec2(x*1.4,s*4.));
  float bulge=(1.-a*a)*radius;
  float lip=smoothstep(0.,.32,f);
  float lipWave=grain(vec2(x*2.1,lip*3.3-time*4.)).x;
  z=.09+f*(plunge(o.w)-.72+layer*.46+(g-.56)*.9+drift*.42);
  z+=.32*bulge+(.24*fold+.48*swirl.y)*(.27+.73*f);
  y=o.z+.57+.19*bulge-4.905*flight*flight+.17*swirl.x+.07*lipWave+.22*(1.-lip*lip);
  float join=overhead*(1.-smoothstep(.0,.37,f));
  y-=.59*join;
  z=mix(z,.15+.11*swirl.y+.05*bulge,join);
  x+=.34*swirl.x*f;
  if(filaments>.5){
   float fan=smoothstep(.08,.78,f)*(1.-smoothstep(.74,1.,f));
   // Adjacent ribbons share long swells, while the smaller front jets
   // flare out independently. Anchor the top edge to the existing lip.
   float sweep=sin(3.18*release+.75*mid)+.43*sin(7.3*release+mid);
   x+=fan*(.22*sweep+.21*swirl.y+.16*drift);
   z+=fan*(.42*layer+.25*sweep+.24*cos(x*2.7+s));
  }
  // Tilt the turbulence across the face and interrupt individual ribbons.
  uvFlow=vec3(x+.25*drift,release*12.8+19.*g+2.4*(1.-lip),z);
  stream=vec4(a,layer,f,fold*.3+.35+.28*g);
 }else{
  // The turbulent hydraulic jump has a high leading crest and a broken
  // secondary roller. Sink its edges into the canal plane.
  x=(u-.5)*o.w*1.23;
  // Leave a low, irregular roller under the outermost curtain as it
  // fans out. Without this the last sheet can end over flat water.
  float margin=1.-smoothstep(.39+.071*filaments,.597+.018*filaments,abs(x)/o.w);
  float pulse=pressure(x,time);
  float s=v*5.96-1.78;
  vec2 rough=grain(vec2(3.5*x,3.2*s-4.72*time));
  vec2 swirl=grain(vec2(1.12*x,1.24*s-1.75*time)+rough*.52);
  float j=s-.48-.38*pulse-.24*sin(3.1*x)-.45*swirl.y;
  float crest=exp(-j*j*1.98),outer=exp(-pow(abs(j-1.34-.34*swirl.x),2.)*3.45);
  float bump=crest*(.42+.82*pulse)+outer*(.19+.28*pressure(x,time-.45));
  float boil=max(0.,(bump+.28)*(.93+.55*swirl.x+.46*rough.x));
  y=margin*boil*(.61+.39*torrent.w)*(1.-smoothstep(2.57,3.65,s))-.19;
  y+=filaments*margin*(.14+.09*swirl.x)*(1.-smoothstep(.6,2.24,s));
  x+=margin*(.39*swirl.y+.14*rough.y);
  z=plunge(o.w)+s+.24*crest+.25*swirl.x;
  uvFlow=vec3(x,s-2.23*time,y);
  stream=vec4(j,crest,outer,pulse);
 }
 vec2 ground=o.xy+x*ax+z*front;
 location=vec3(ground.x,y,ground.y);
 vec3 camP=(location-eye)*cam;
 gl_Position=vec4(camP.xy/lens+jit*camP.z,camP.z-2.*nearP,camP.z);
}
`;

const spillFS=`
in vec3 location,uvFlow;
in vec4 stream;
uniform vec3 eye;
uniform float part,clockSec,outletID,waterID,filaments;
uniform sampler2D noiseMap;
layout(location=0) out vec4 color;
layout(location=1) out vec4 normedge;
vec4 field(vec2 p){return texture(noiseMap,(p+.5)/512.,-.85);}
// One sheet-space eddy field bridges the headwater and separate jets.
// Both meshes evaluate the same foam lines where the two surfaces overlap.
void rollOver(){
 float h=sluice(int(outletID)).z;
 float d=h-location.y;
 float k=smoothstep(h-6.,h-.5,eye.y)*smoothstep(-1.06,-.04,d)*(1.-smoothstep(1.95,4.8,d));
 if(k<=0.)return;
 vec2 ax=bankAxis(int(outletID));
 vec2 front=vec2(-ax.y,ax.x);
 float u=dot(location.xz,ax);
 float seconds=sqrt(max(.001,(d+1.23)/4.905));
 vec2 a=vec2(u*1.77,(seconds-clockSec*.72)*5.9);
 vec3 r=field(a*.62).rgb-.5;
 vec2 warp=a+vec2(.81,.48)*r.rg;
 vec3 s=field(warp*2.56).rgb-.5;
 vec2 fine=warp*vec2(6.4,4.6)+s.rg*1.24;
 vec3 t=field(fine).rgb-.5;
 vec3 glint=field(fine*3.9+t.rg*1.5).rgb-.5;
 float line=1.-smoothstep(.0,.059,abs(.36*s.g+.23*t.g+.12*glint.y+.67*r.r));
 float patches=.54*r.g+.34*s.x+.24*t.z+.24*glint.x;
 float torn=smoothstep(-.034,.32,patches)*(1.-.68*smoothstep(1.4,4.,d));
 float foam=clamp(.065+.27*line+.54*torn+.24*t.x+.19*glint.x,0.,1.);
 vec3 n=normalize(vec3(front.x,.12,front.y)+vec3(r.x+s.z,.48*s.y,t.z)*.8);
 color.rgb=mix(color.rgb,vec3(.21+.52*foam+.14*line+.24*glint.x,foam,.66-.39*foam),k);
 normedge.xyz=mix(normedge.xyz,n*.5+.5,k*.86);
 if(k>.46)normedge.w=1.;
}
void main(){
 vec3 view=normalize(eye-location);
 vec3 n=normalize(cross(dFdx(location),dFdy(location)));
 n=dot(n,view)<0.?-n:n;
 if(location.y<0.)discard;
 vec2 p=uvFlow.xy;
 float bubble,silk,deep;
 if(part>1.5){
  vec2 flow=uvFlow.xy;
  vec2 swirl=field(flow*.95).rg-.5;
  vec3 bend=field(flow*vec2(2.,4.)+swirl*1.9).rgb-.5;
  vec3 small=field(flow*vec2(8.,15.)+bend.xy+swirl*3.7).rgb-.5;
  vec3 grain=field(flow*vec2(20.,42.)+swirl*6.+small.xy*1.7).rgb-.5;
  float thread=abs(swirl.g+.31*bend.x+.12*small.y+.061*grain.x);
  float lace=(1.-smoothstep(.005,.034,thread))*smoothstep(-.25,.21,swirl.r+small.g*.38);
  float crest=smoothstep(.41,.94,stream.x);
  float crossFlow=field(vec2(flow.x*1.54,.32*flow.y)).g;
  float breakage=crest*smoothstep(.26,.94,crossFlow+.26*small.y+.25*bend.z);
  float grainy=.44*small.z+.27*grain.z;
  if(stream.w>.0){
   float seam=stream.w+.29*small.x+.22*grain.g;
   if(seam>.81+.34*crossFlow)discard;
   float bubbles=smoothstep(.19,.73,crossFlow+grainy+.35*bend.x);
   breakage+=stream.w*(.52*bubbles+.27);
   lace+=stream.w*(1.-smoothstep(.002,.09,abs(.31*grain.x+.55*small.g+.38*bend.x)));
  }
  float rim=smoothstep(.36,.52,abs(stream.z));
  n=normalize(n+vec3(.27*bend.x+.21*small.x,.155*small.y,.07*grain.x+.165*bend.y));
  color=vec4(clamp(.23+grainy+.36*breakage+.42*lace,0.,1.),clamp(.18*rim+.59*lace+breakage*(.53+grainy),0.,1.),.8-.29*stream.x,waterID/255.);
  normedge=vec4(n*.5+.5,.43);
  rollOver();
  return;
 }
 if(part<.5){
  // Independent thick and thin streams, torn open at their edges. Each
  // successive octave inherits direction from the preceding larger one.
  float side=abs(stream.x),layer=stream.y;
  p*=vec2(1.71,.72);
  vec3 large=field(p*.75).rgb-.5;
  vec2 fold=p+large.rg*.98+vec2(.4*uvFlow.z,.46*stream.x);
  vec3 lump=field(fold*2.3).rgb-.5;
  vec2 strands=(fold+.315*lump.rg)*vec2(4.5,2.6);
  vec3 curl=field(strands).rgb-.5;
  vec4 thread=field((strands+curl.gb*.42)*vec2(3.26,2.37));
  vec4 dust=field(strands*vec2(9.84,8.3)+thread.xy);
  // Break specular bands with short, high-frequency streamlets.
  vec2 flow=vec2(uvFlow.x+.12*uvFlow.z,uvFlow.y+.39*uvFlow.x);
  vec2 ripple=field(flow*vec2(5.3,3.7)+lump.rg).rg-.5;
  vec2 eddy=field(flow*vec2(14.6,9.4)+ripple*1.4+curl.rg).bg-.5;
  vec2 micro=field(flow*vec2(43.,21.)+eddy*1.76).gr-.5;
  float fracture=.42*ripple.r+.38*eddy.g+.27*micro.g;
  float split=.51*large.x+.32*lump.x+.21*curl.x+.13*(thread.x-.5);
  float edge=.74-.42*side*side-.20*layer+split+.035*dust.g+.61*fracture;
  if(edge<.182)discard;
  float rim=1.-smoothstep(.18,.255,edge);
  float ridge=abs(.42*lump.y+.25*curl.g+.18*(thread.g-.5)+.43*eddy.x+.24*micro.g);
  float lace=1.-smoothstep(.0,.063,ridge);
  float mass=.12*stream.w+.74*fracture+.16*micro.r+.57*large.g+.49*lump.b+.35*curl.b+.33*thread.b+.12*dust.b;
  silk=clamp(.035+.56*mass+.035*layer+.20*rim+.09*side+.39*lace+.14*eddy.x,0.,1.);
  float boil=1.-smoothstep(.0,2.55,location.y);
  bubble=smoothstep(.28,.95,mass+.055*layer+.105*side+.19*rim+.18*boil);
  float turning=1.-smoothstep(.04,.38,stream.z);
  bubble*=1.-.65*turning;
  silk*=1.-.21*turning;
  deep=clamp(.93-.44*side-.2*layer-.52*mass+.22*lump.g,0.,1.);
  if(filaments>.5){
   // The stream coordinates already stretch with gravitational acceleration.
   // Comb the coarse flow into narrower strands, retaining dark inner water.
   vec2 uv=uvFlow.xy;
   uv.x+=.18*large.y+.139*lump.x+.055*curl.y;
   vec3 a=field(uv*vec2(5.4,.63)+vec2(.52*large.g,.15*fold.x)).rgb-.5;
   vec2 wisps=uv*vec2(20.,1.73)+vec2(1.74*a.r+.56*lump.g,.46*a.g);
   vec3 b=field(wisps).rgb-.5;
   vec3 c=field(wisps*vec2(2.92,2.35)+.93*b.rb).rgb-.5;
   float hairs=abs(.63*a.b+.38*b.r+.27*c.b+.12*micro.r);
   float lines=1.-smoothstep(.005,.079,hairs);
   float bundle=smoothstep(-.24,.29,.74*large.b+.76*a.b+.38*b.g+.21*c.r+.25*side-.114);
   float air=clamp(.4*bubble+.43*bundle+.19*rim+.22*a.g+.21*b.b+.18*c.x,.0,1.);
   float curlLight=lines*(.18+.35*air)+.055*rim;
   // Break the curtains into broad heavy folds that carry finer ribbons.
   float lift=.69+.41*smoothstep(-.3,.31,large.r+.6*lump.g+.19*uvFlow.z-.19);
   air*=lift;
   silk=clamp(.51*silk-.16*lace+.30*bundle+curlLight+.21*c.g+.13*b.r,.0,1.);
   bubble=clamp(.84*air+curlLight+.12*lace*air+.23*boil,.0,1.)*(1.-.68*turning);
   // A thin, nearly detached veil transmits more of the darker water.
   float sheen=1.-.26*rim-.16*smoothstep(.75,1.,side);
   silk*=sheen;
   bubble*=sheen;
   deep=clamp(.73*deep+.23-.23*bundle+.14*a.b,.0,1.);
   // Break up the last metre instead of cutting a hard edge at y=0.
   float foot=1.-smoothstep(.0,1.3,location.y+.36*a.g+.43*lump.y);
   // Keep continuous contact with the surface at the thin side jets.
   deep=mix(deep,.32+.2*b.b,foot);
   bubble=mix(bubble,.79+.41*micro.g+.23*b.r,foot);
   silk=mix(silk,.59+.51*c.g,foot);
  }
  n=normalize(n+vec3(curl.x,.39*curl.z,curl.y)*.87);
 }else{
  vec2 bend=field(p*2.22).rg-.5;
  vec3 surf=field(5.32*p+1.44*bend).rgb-.5;
  vec3 foam=field(p*14.+2.34*bend+surf.rg*1.37).rgb-.5;
  vec3 grain=field(p*58.+foam.gb*3.).rgb;
  float lace=1.-smoothstep(.0,.075,abs(.37*surf.g+.5*foam.r+.28*(grain.r-.5)));
  float hot=stream.y+.57*stream.z;
  float boil=clamp(.055+.32*hot+.27*max(n.y,0.)+.67*bend.r+.59*surf.g+.39*foam.r+.17*grain.g,0.,1.);
  if(filaments>.5){
   // Thin the roller into irregular whitecaps where it meets the canal.
   boil*=.44+.56*smoothstep(.0,.5,location.y+.23*bend.r+.16*foam.b);
   boil+=.23*lace+.18*(grain.b-.5);
   if(location.y<.18&&(location.y+.19*bend.x+.18*foam.x+.23*surf.y)<.06)discard;
  }
  deep=1.-boil;
  bubble=smoothstep(.26,.88,boil);
  silk=.19+.29*boil+.21*grain.x+.25*lace;
  n=normalize(n+vec3(foam.x,.28*foam.z,foam.y)*.81);
 }
 color=vec4(silk,bubble,deep,(waterID+step(.5,part))/255.);
 normedge=vec4(n*.5+.5,1.);
 if(part<.5)rollOver();
}
`;

// Bursts share a launch site and clock. The separated tips keep a trajectory
// even when the root of the jet has been swallowed by the following crest.
const spritzVS=`
uniform float clockSec,outletID,screenHeight;
out float brightness;
vec3 spraySeed(float k){
 vec3 p=fract(k*vec3(.1031,.103,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.xxy+p.yzz)*p.zyx);
}
void main(){
 float k=float(gl_VertexID),group=floor(k/19.)+outletID*143.;
 vec3 a=spraySeed(group+61.6),b=spraySeed(group+443.43);
 vec3 h=spraySeed(k+142.8);
 int id=int(outletID);
 vec4 o=sluice(id);
 vec2 axis=bankAxis(id),outward=vec2(-axis.y,axis.x);
 float x=(a.x-.5)*o.w;
 float life=.59+.56*b.r;
 float u=fract(clockSec/life+a.y+.23*h.y);
 float gain=.52+.48*torrent.w;
 float energy=pressure(x,clockSec-u*life);
 float vertical=(1.21+2.49*energy+1.52*b.y)*gain;
 float age=u*(vertical+sqrt(vertical*vertical+9.81))/9.81;
 float t=age*(1.+.26*(h.z-.5));
 float y=.52+t*(vertical-4.905*t);
 float z=plunge(o.w)+t*(1.22+1.97*a.z+h.x)+.34*h.x;
 vec2 p=o.xy+axis*(x+t*(b.g*3.9-1.95+h.y-.5)) + outward*z;
 vec3 q=(vec3(p.x,y,p.y)-eye)*cam;
 gl_Position=vec4(q.xy/lens+jit*q.z,q.z-2.*nearP,q.z);
 float px=(.002+.008*h.z)*screenHeight/max(.03,q.z*lens.y);
 gl_PointSize=clamp(.72+px,1.,5.4);
 brightness=min(.87,1.93*px)*(.43+.57*h.x)*smoothstep(.02,.42,y);
}
`;
const spritzFS=`
in float brightness;
uniform float waterID;
layout(location=0) out vec4 color;
layout(location=1) out vec4 normedge;
void main(){
 vec2 uv=2.*gl_PointCoord-1.;
 if(dot(uv,uv)>.92||brightness<.19)discard;
 color=vec4(.29+.61*brightness,brightness,.24,(waterID>7.?30.:8.)/255.);
 normedge=vec4(.5,1.,.5,1.);
}
`;
const torrentLight=`
vec3 cascadeLight(vec3 p,vec3 n,vec3 al,vec3 rd,int kind,float lane){
 float day=1.-night;
 float sunlit=shade(p,n)*aperture(p);
 float sky=.5+.5*n.y;
 float rim=pow(max(0.,1.-abs(dot(n,rd))),3.);
 float foam=al.y,silk=al.x,thickness=al.z;
 float lift=.47+.53*sky;
 float bank=kind==7&&lane<.65?1.:0.;
 float facing=dot(n,normalize(vec3(-.52,.44,.86)));
 lift*=.91+.17*facing;
 vec3 skylight=ambient*vec3(1.44,1.09,.84);
 vec3 backlight=solar*(.025+.075*sunlit);
 vec3 refracted=mix(vec3(.051,.383,.343),vec3(.009,.094,.086),thickness);
 vec3 water=refracted*(skylight+backlight)*lift;
 vec3 white=skylight*(1.22+sky*.43)+solar*(.028+.098*sunlit+.036*max(0.,dot(n,sun)));
 float bubbles=clamp(.77*foam+.32*silk*silk+.13*rim,0.,1.);
 vec3 col=mix(water,white,bubbles)*(.45+.87*silk);
 float glint=smoothstep(.41,.93,silk)*(.32+.68*max(0.,dot(n,vec3(-.67,.52,.51))));
 col+=glint*solar*vec3(.074,.051,.034)*(.53+.47*sunlit);
 col+=pow(silk,5.)*vec3(.34,.41,.42)*(.32+.68*day);
 col+=sunlit*solar*pow(max(0.,dot(reflect(rd,n),sun)),63.)*.48;
 if(bank>.5){
  vec3 r=reflect(rd,n);
  float fres=pow(max(0.,1.-abs(dot(n,rd))),4.);
  float ripple=smoothstep(.09,.52,r.y)*(.21+.79*fres);
  col=col*.68+skylight*(.47*fres+.34*ripple)*(.44+silk);
  col+=solar*pow(max(0.,dot(r,normalize(vec3(-.15,.3,-1.)))),51.)*.19;
 }
 return col;
}
`;
