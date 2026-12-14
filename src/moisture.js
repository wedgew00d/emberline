// Only the small area around the nearest coach needs a second resolve.
// Pass flags are independent of the canal and of the user's cloud setting.
const wetGlass={skipResolve:false,mirrored:false,active:false,car:-1};
function wetMode(){return opt.pbr?opt.moisture:0}
function moistureOptions(c){
 const mode=wetMode();
 const level=clamp(([.24,.09,.55,1,.89][opt.light]+opt.dampness)*opt.wetGain,0,1.25);
 const drench=[mode&1,(mode>>1)&1,(mode>>2)&1,level];
 wetGlass.mirrored=wetGlass.active=false;wetGlass.car=-1;
 if(wetGlass.skipResolve||!(mode&6)||level<=.01||opt.inspect||opt.indirect||opt.lightDebug)return {drench};
 if(opt.dense)for(const [index,deck] of saloons.entries()){
  const d=sub(c.eye,deck.centre),[x,y,z]=deck.axes.map(a=>dot(d,a));
  if(abs(x)>9.56||abs(z)>4.5||y<1.22||y>4.12)continue;
  const h=deck.axes[1],ground=dot(c.b[2],h)-abs(dot(c.b[0],h))*c.tan[0]-abs(dot(c.b[1],h))*c.tan[1];
  const inside=abs(z)<1.535&&y<3.34&&x> -7.69;
  const floor=inside&&ground<-.01;
  if(!floor&&!drench[2])continue;
  wetGlass.car=index;wetGlass.active=true;
  // The light tier keeps the directionally reflected strips and omits the second camera.
  wetGlass.mirrored=floor&&!!drench[1]&&opt.quality>0;
  return {drench,deck,floor:+!!floor,mirror:wetGlass.mirrored,resolve:true}
 }
 // Restrict the screen-space trace to wet, near-ground exterior shots.
 wetGlass.active=!!(drench[1]&&level>.29&&opt.quality&&c.eye[1]<32);
 return {drench,resolve:wetGlass.active}
}
function reflectedCoach(c,deck){
 const normal=deck.axes[1],plane=dot(normal,deck.centre)+1.18;
 const reflect=v=>sub(v,mul(normal,2*dot(normal,v)));
 const eye=sub(c.eye,mul(normal,2*(dot(normal,c.eye)-plane)));
 return {...c,eye,b:c.b.map(reflect),deck,plane:[...normal,plane+.0015]}
}
function initMoisture(){
 wetGlass.clip=createProgram(boxesVert,boxesFrag,'#define DECK');
 wetGlass.program=createProgram(screen,rainGlass);
}
function resolveMoisture(layer,c,t,args,scene,dest){
 const {deck=saloons[0],floor=0,mirror=false}=layer;
 // Water already consumed its mirror. Reuse that storage for the tilted floor.
 const g=target.mirrorG,lit=target.mirror;
 if(mirror){
  const ref=reflectedCoach(c,deck);
  gpass(g,ref,true,t);
  quad(lit,mirrorLit,{...args,fitMask:fitMasks(ref),eye:ref.eye,cam:ref.b.flat(),depthTex:g.z,
   albedo:g.t[0],normTex:g.t[1],hasMirror:0,mirrorTex:noiseTex});
  G.bindTexture(T,lit.t[0]);G.generateMipmap(T);
 }
 quad(dest,wetGlass.program,{...args,wetView:[floor,+mirror,+!!layer.deck],
  coachOrigin:deck.centre,coachAxes:deck.axes.flat(),litScene:scene.t[0],
  deckMap:mirror?lit.t[0]:noiseTex});
}
const rainGlass=lightCode+`
uniform vec3 coachOrigin,wetView;
uniform mat3 coachAxes;
uniform vec4 drench;
uniform sampler2D litScene,deckMap,albedo,normTex;
uniform vec2 res;
vec3 sampleLit(vec2 tc){return unpackColor(textureLod(litScene,clamp(tc,.001,.999),0.));}
vec3 hashPane(vec2 i){return textureLod(noiseMap,(mod(i,512.)+.5)/512.,0.).rgb;}
// Wavefronts are in metres on the tread. The fall and the ring share a
// period; a smooth envelope hides the reset even when time runs backwards.
vec3 rainRings(vec2 q,float seed,float start,float rate,float pix){
 float a=fract(tm*rate+seed);
 float age=(a-start)*1.58;
 vec2 off=q+.0028*sin(q.yx*vec2(87.,71.));
 float r=length(off);
 float front=r-.236*age;
 float mask=smoothstep(.0,.06,age)*(1.-smoothstep(.78,1.21,age));
 mask*=smoothstep(-.127,-.045,front)*(1.-smoothstep(.0,.028,front));
 mask*=1.-smoothstep(.008,.033,pix);
 float ridge=sin(front*216.);
 return vec3(off/max(.013,r)*ridge,pow(max(0.,ridge),6.))*mask;
}
vec3 wetFloor(vec3 col,vec3 p,vec3 dir,float depth){
 vec2 st=p.xz;
 float size=depth*2.*lens.y/res.y,wet=drench.w;
 float lod=max(0.,log2(91.*size));
 vec3 rip=textureLod(noiseMap,st*vec2(5.2,19.)/512.,.0).rgb;
 vec3 fine=textureLod(noiseMap,st*vec2(38.,113.)/512.,lod).rgb;
 vec3 grain=textureLod(noiseMap,st*vec2(124.,243.)/512.,lod+.76).rgb;
 vec3 field=textureLod(noiseMap,(st*vec2(1.07,2.03)+.38*rip.rb)/512.,0.).rgb;
 float ridges=cos(194.779*st.y)*(1.-smoothstep(.006,.019,size));
 float strip=1.-smoothstep(.0,.47,abs(st.y));
 float bed=.46*field.g+.21*field.b+.15*rip.r+.12*fine.g+.06*grain.r+.025*ridges;
 // Runoff collects between ribs and near the open windows, with islands of dry rubber.
 float bias=bed+.33*wet+.072*strip-.771;
 float pool=smoothstep(-.051,.049,bias);
 float damp=smoothstep(-.247,-.041,bias);
 float meniscus=1.-smoothstep(.0,.018+size*.4,abs(bias-.011));
 float fresh=sat(1.17*wet);
 float contact=1.-smoothstep(.61,.97,abs(st.y));
 vec3 rings=vec3(0.);
 if(drench.z>.5&&size<.032){
  rings=rainRings(st-vec2(-4.956,-.408),.178,.048,.501,size)
       +rainRings(st-vec2(-5.23,.423),.29,.093,.347,size)
       +rainRings(st-vec2(-3.72,.169),.31,.027,.7,size)
       +rainRings(st-vec2(-1.6,-.38),.85,.05,.437,size)
       +rainRings(st-vec2(2.03,.46),.28,.032,.535,size);
  pool=max(pool,.74*length(rings.xy));
 }
 if(drench.y<.5){
  return col+vec3(.43,.285,.134)*rings.z*fresh*.81;
 }
 float opacity=(.089+.32*damp+.57*pool)*fresh*contact;
 vec2 slope=(.0035*(rip.rg-.5)+.0055*(fine.gb-.5)+.0015*(grain.rr-.5));
 slope+=vec2(.0024*ridges,.0016*sin(st.x*101.))+.024*rings.xy;
 float smoothness=.36*pool+.33*damp+.31*grain.g;
 vec2 spread=slope*(1.48-.85*pool)*min(1.,3.1/depth);
 vec2 stR=clamp(uv+spread,.001,.999);
 vec3 reflection;
 if(wetView.y>.5){
  float mip=.09+1.82*(1.-smoothness)+.24*lod;
  reflection=unpackColor(textureLod(deckMap,stR,mip));
  vec2 smear=vec2(.0008,.0074)*(.45+.64*fine.g);
  vec3 broad=unpackColor(textureLod(deckMap,stR+smear,mip+1.37));
  broad+=unpackColor(textureLod(deckMap,stR-smear,mip+1.37));
  reflection=reflection*.77+broad*.16;
 }else{
  // Mobile fallback: trace the reflected ray to the ceiling and window planes.
  vec3 r=reflect(dir,normalize(vec3(slope.y,1.,slope.x)));
  float t=(3.206-p.y)/max(.01,r.y);
  vec3 lamp=p+t*r;
  float i=floor((lamp.x+8.31)/1.64+.5);
  float hot=(i==3.||i==7.||i==10.)?1.:.062;
  float lobe=(1.-smoothstep(.08,.29,abs(lamp.x+8.31-i*1.64)))*(1.-smoothstep(.41,.85,abs(lamp.z)));
  vec3 w=p+r*(1.54-sign(r.z)*p.z)/max(.01,abs(r.z));
  float pane=smoothstep(2.16,2.37,w.y)*(1.-smoothstep(3.09,3.32,w.y))*(1.-night);
  reflection=vec3(.17,.25,.32)*pane+vec3(1.,.51,.13)*(hot*lobe*1.27+.017);
 }
 float grazing=pow(sat(1.+dir.y),4.);
 float weight=opacity*(.32+.64*grazing);
 float val=dot(reflection,vec3(.25,.62,.13));
 float shiny=smoothstep(.052,.42,val);
 col*=1.-opacity*.52;
 col+=reflection*weight*(.63+.78*shiny)*(.87+.38*fine.r+.16*ridges);
 col+=vec3(1.,.68,.32)*fresh*contact*(.017+val*.51)*(.47*meniscus+.16*ridges*ridges*pool);
 col+=vec3(.43,.285,.134)*rings.z*(.21+shiny*.86)*fresh;
 return max(col,vec3(0.));
}
// Projected beads on actual window planes. The signed distance is in bead radii;
// the XY channels give the local slope for magnification and the light on the rim.
vec4 bead(vec2 st,vec2 grid,float density,float pixel){
 vec2 id=floor(st*grid);
 vec3 h=hashPane(id);
 vec2 d=fract(st*grid)-(.19+.62*h.rg);
 float radius=mix(.048,.191,h.b*h.b);
 d.y*=.78+.21*h.g;
 d.x*=1.+.24*d.y/radius;
 float r=length(d)/radius;
 float edge=clamp(pixel*grid.x/radius,.022,.88);
 float a=(1.-smoothstep(1.-edge,1.+edge,r))*smoothstep(.0,.18,density-h.r*.52-h.g*.39);
 a*=1.-smoothstep(.83,2.,pixel*grid.x/radius);
 return vec4(d/radius*a,a,0.);
}
vec4 rivulet(vec2 st,float seed,float pixel){
 float stripe=floor(st.x*8.);
 vec3 h=hashPane(vec2(stripe,seed));
 float phase=fract(tm*(.105+.223*h.x)+h.y*13.);
 // Interrupted motion with a pinned contact line and a curved capillary trail.
 float u=phase+.063*sin(phase*12.56637+6.28*h.z);
 float y=3.14-1.093*u;
 float dx=(fract(st.x*8.)-.23-.54*h.z)/8.;
 dx-=sin(st.y*27.+h.x*13.)*.0046+sin(st.y*67.+h.y*31.)*.0017;
 float r=.0042+.0059*h.y;
 vec2 v=vec2(dx,st.y-y)/vec2(r,r*1.57);
 v.x*=1.+.13*clamp(v.y,-2.,2.);
 float aa=clamp(pixel/r,.028,.75);
 float a=1.-smoothstep(1.-aa,1.+aa,length(v));
 float line=(1.-smoothstep(.00069,.0026+pixel,abs(dx)))*smoothstep(.0,.033,st.y-y)
            *(1.-smoothstep(.056,.48,st.y-y))*(.81+.155*sin(st.y*136.+h.x*17.));
 float alive=smoothstep(.02,.09,phase)*(1.-smoothstep(.80,.996,phase));
 return vec4(v*a+vec2(clamp(dx*477.,-1.,1.)*line,0.),a+.66*line,line)*alive;
}
vec3 windowDrops(vec3 col,vec3 start,vec3 dir,float limit){
 if(abs(dir.z)<.09)return col;
 // One pane remains in each pair. The windows on the leaf-heavy side
 // have a different set of surviving panes. Mullions stay dry in this pass.
 float side=abs(start.z)>1.61?sign(start.z):sign(dir.z);
 float t=(side*1.61-start.z)/dir.z;
 if(t<.045||t>=limit-.002||t>8.)return col;
 vec2 st=start.xy+t*dir.xy;
 float a=abs(st.x);
 if(a<1.081||a>4.918||st.y<2.193||st.y>3.018)return col;
 bool inner=a<3.;
 float centre=inner?1.99:4.01;
 float keep=side<0.?1.:-1.;
 if((a-centre)*keep<.029||abs(a-3.)<.139)return col;
 float border=min(min(abs(a-centre)-.029,abs(a-3.)-.139),min(min(a-1.081,4.918-a),min(st.y-2.193,3.018-st.y)));
 float pixel=t*2.*lens.y/(res.y*max(.25,abs(dir.z)));
 float density=sat(drench.w*(.94+.14*rain));
 float daylight=(1.-night)*(1.-.42*rain);
 float coverage=(1.-smoothstep(3.6,8.,t))*smoothstep(.045,.59,density);
 if(coverage<=0.)return col;
 // The optical map stays on the pane when the viewer moves. Offset the
 // mobile drops along gravity on the rolled coach; leave pinned droplets fixed.
 vec2 q=vec2(st.x+side*8.3,st.y);
 vec4 large=bead(q,vec2(21.,17.),density,pixel);
 vec4 small=bead(q+25.121,vec2(49.,45.),density*.93,pixel);
 vec4 dust=bead(q-11.359,vec2(118.,109.),density*.81,pixel);
 vec4 flow=rivulet(vec2(q.x-.102*st.y*coachAxes[0].y/.101823,st.y),side*61.,pixel);
 vec4 b=mix(small,large,large.z);
 b=mix(dust*.74,b,b.z);
 b=mix(b,flow,sat(flow.z*1.71));
 vec2 n=b.xy;
 float edge=1.-smoothstep(.0,.048,border);
 float smear=noise(vec2(q.x*118.,q.y*2.1));
 float dirt=noise(q*372.);
 float veil=.026+.046*smoothstep(.62,.93,smear)+edge*(.06+.16*dirt);
 vec3 tint=vec3(.196,.242,.24)*(.48+.52*(1.-night));
 vec3 sheet=mix(col*vec3(.947,.976,.956),tint,veil);
 sheet+=vec3(.26,.153,.053)*edge*edge*(.35+.65*dirt)*(.19+daylight);
 if(b.z>.003){
  vec3 worldAxis=coachAxes*vec3(n,0.);
  vec2 axis=(worldAxis*cam).xy;
  vec2 shift=-axis*vec2(lens.y/lens.x,1.)*clamp(.048/t,.018,.094);
  vec2 tc=clamp(uv+shift,.001,.999);
  // Reject foreground leakage at a post, window edge or a nearby ivy leaf.
  float z=dist(textureLod(depthTex,tc,0.).r);
  if(z*length(ray(tc))<t-.001)tc=uv;
  vec3 under=sampleLit(tc);
  float lobe=smoothstep(.42,1.,dot(n,vec2(.32,.95)));
  float caustic=smoothstep(.29,.85,dot(n,vec2(-.29,-.96)));
  vec3 ref=mix(under*.51,col*.84,.16);
  ref*=1.-.54*smoothstep(.42,.83,length(n));
  ref+=vec3(1.,.8,.47)*(pow(lobe,2.)*1.64+.97*caustic+.13*b.w)*(.16+.84*daylight);
  sheet=mix(sheet,ref,sat(b.z+.24*b.w));
 }
 return mix(col,sheet,coverage);
}
// A bounded depth march fills only confident hits on upward exterior surfaces.
// Never replace the fallback sky with clamped off-screen colour.
vec3 traceWet(vec3 col,vec3 p,vec3 n,float depth){
 float farWeight=1.-smoothstep(15.,34.,depth);
 vec3 field=textureLod(noiseMap,p.xz*1.41/512.,0.).rgb;
 vec3 grain=textureLod(noiseMap,p.xz*17./512.,max(0.,log2(depth*.071))).rgb;
 float pool=smoothstep(.39,.61,.49*field.b+.31*field.g+.2*grain.r+.28*(drench.w-.78));
 if(pool<.025)return col;
 vec3 h=normalize(mix(n,vec3(0.,1.,0.),.63)+.028*(grain-.5));
 vec3 v=normalize(eye-p);
 vec3 r=reflect(-v,h);
 if(r.y<=.073)return col;
 float thick=.028+.0017*depth;
 vec3 a=p-eye+h*thick;
 float previous=.0;
 for(int j=0;j<15;j++){
  float t=.14+.073*float(j*(j+1));
  vec3 q=(a+t*r)*cam;
  if(q.z<=nearP)break;
  vec2 tc=.5+.5*(q.xy/(lens*q.z)+jit);
  float border=min(min(tc.x,tc.y),min(1.-tc.x,1.-tc.y));
  if(border<.004)break;
  float gap=q.z-dist(textureLod(depthTex,tc,0.).r);
  if(gap>.0){
   float fade=1.-smoothstep(.08,.29+t*.107,gap);
   if(fade<.01)break;
   for(int i=0;i<3;i++){
    float mid=.5*(previous+t);
    q=(a+mid*r)*cam;
    vec2 tap=.5+.5*(q.xy/(lens*q.z)+jit);
    if(q.z>dist(textureLod(depthTex,tap,0.).r)){tc=tap;t=mid;}
    else previous=mid;
   }
   float fresnel=.09+.47*pow(1.-sat(dot(v,h)),3.);
   float confidence=fade*farWeight*smoothstep(.003,.084,border)*(1.-smoothstep(8.,15.,t));
   vec3 reflected=(sampleLit(tc)*2.+sampleLit(tc+vec2(1.,1.6)/res)+sampleLit(tc-vec2(1.,1.6)/res))*.25;
   return mix(col,min(reflected,vec3(2.4)),confidence*fresnel*pool);
  }
  previous=t;
 }
 return col;
}
void main(){
 float depth=dist(texture(depthTex,uv).r);
 vec3 r=ray(uv),dir=normalize(r)*coachAxes;
 vec3 eyeLocal=(eye-coachOrigin)*coachAxes;
 vec3 col=sampleLit(uv);
 float limit=length(r)*depth;
 if(wetView.x>.5&&limit<21.&&dir.y<-.001){
  vec3 p=eyeLocal+limit*dir;
  if(abs(p.y-1.18)<.004&&abs(p.z)<1.45&&abs(p.x)<9.35&&
    (int(255.*texture(albedo,uv).a+.5)&31)==16&&
    dot(texture(normTex,uv).xyz*2.-1.,coachAxes[1])>.82)
   col=wetFloor(col,p,dir,depth);
 }
 if(wetView.z>.5){
  if(drench.z>.5)col=windowDrops(col,eyeLocal,dir,limit);
 }else if(depth<34.){
  int m=int(texture(albedo,uv).a*255.+.5)&31;
  vec3 n=texture(normTex,uv).xyz*2.-1.;
  vec3 p=eye+r*depth;
  if(p.y>.02&&n.y>.74&&(m==0||m==1||m==13||m==17||m==20||m==25))
   col=traceWet(col,p,normalize(n),depth);
 }
 outC=packColor(col,1.);
}
`;
