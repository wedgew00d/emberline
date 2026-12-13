// One world-fixed grid. Static channels encode bathymetry, shore distance
// and the two horizontal transport components (signed metres per second).
const basin={w:400,h:800,step:.4,x:-80,z:-216};
function survey(version=2){
 const {w,h,step,x:x0,z:z0}=basin,grid=new Uint8Array(w*h*4),shore=new Float32Array(w*h);
 shore.fill(250);
 for(const cell of bins.values()){
  if(version&&cell.edition&&cell.edition!==version)continue;
  if(cell.proxy||cell.min[1]>.12||cell.max[1]<-.15)continue;
  const a=cell.items;
  for(let k=0;k<a.length;k+=14){
   if(![CON,STEEL,ROAD,WINDOW].includes(a[k+13]))continue;
   let r=j=>(abs(a[k+3+j])+abs(a[k+6+j])+abs(a[k+9+j]))*.5;
   let x=a[k],y=a[k+1],z=a[k+2],rx=r(0),rz=r(2);
   if(abs(y)>r(1)+.09||rx<.12||rz<.12)continue;
   let minX=Math.max(0,floor((x-rx-x0)/step)),maxX=Math.min(w-1,floor((x+rx-x0)/step));
   let minZ=Math.max(0,floor((z-rz-z0)/step)),maxZ=Math.min(h-1,floor((z+rz-z0)/step));
   if(maxZ<minZ||maxX<minX)continue;
   let axes=[k+3,k+6,k+9].map(i=>[a[i],a[i+1],a[i+2],Math.hypot(a[i],a[i+1],a[i+2])]);
   for(let j=minZ;j<=maxZ;j++)for(let i=minX;i<=maxX;i++){
    const dx=x0+step*(i+.5)-x,dz=z0+step*(j+.5)-z;
    if(axes.every(([u,v,s,l])=>abs(dx*u-y*v+dz*s)<l*(l*.5+.07)))shore[j*w+i]=0
   }
  }
 }
 // Fine wetland mounds don't belong to the base bins.
 for(let [x,z,r] of [[-2.98,7.96,1.53],[3.53,5.3,1.76],[-13.61,5.88,1.72],[-14,-13,1.9],[13.96,-23,2.2],[-11,-67,2.76],[18,-77,2.86]]){
  const u=floor((x-x0)/step),v=floor((z-z0)/step);
  for(let j=-8;j<=8;j++)for(let i=-8;i<=8;i++)if((j*j+i*i)*step*step<r*r)shore[(v+j)*w+u+i]=0
 }
 // Two chamfer sweeps. No per-frame search for the nearest waterline.
 for(const s of [1,-1]){
  for(let k=0;k<w*h;k++){
   let i=s>0?k:w*h-1-k,j=i-s*w,n=shore[i];
   if(i%w===0||i%w===w-1)continue;
   if(j>=0&&j<w*h)n=Math.min(n,shore[j]+step,shore[j-1]+1.414*step,shore[j+1]+1.414*step);
   shore[i]=Math.min(n,shore[i-s]+step)
  }
 }
 let water=0;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let x=x0+(i+.5)*step,z=z0+(j+.5)*step,t=j*w+i,d=shore[t];
  let gx=shore[Math.min(w*h-1,t+1)]-shore[Math.max(0,t-1)],gz=shore[Math.min(w*h-1,t+w)]-shore[Math.max(0,t-w)];
  const len=Math.max(.001,Math.hypot(gx,gz));gx/=len;gz/=len;
  let vx=.218*sin(z*.089+x*.078)+.074*cos(x*.36),vz=.54+.087*sin(x*.179)+.17*cos(z*.12);
  let boil=0;
  for(let [a,b] of [[-36,-61],[36,-103],[19,-176]]){
   let dx=x-a,dz=z-b,jet=Math.exp(-.009*(dx*dx+dz*dz));
   vx+=dx*.23*jet;vz+=dz*.23*jet;boil+=jet
  }
  let side=clamp(1-d/5),toward=(gx*vx+gz*vz)*side;
  vx-=toward*gx;vz-=toward*gz;
  let waterway=clamp((-z+14)/56)*clamp((64+z)/8)+clamp((-z-68)/45);
  let depth=.45+waterway*1.84+.26*sin(z*.29)+.2*cos(x*.45+z*.14)+clamp((z-17)*.09)*2.1+boil*2;
  depth=Math.max(.33,depth);
  depth=mix(.17,depth,clamp(d*.24));
  if(d)water++;
  grid[t*4]=d?clamp(Math.round(depth*51),1,255):0;
  grid[t*4+1]=clamp(Math.round(d*25.5),0,255);
  grid[t*4+2]=128+clamp(Math.round(vx*74),-127,127);
  grid[t*4+3]=128+clamp(Math.round(vz*74),-127,127)
 }
 return {grid,water}
}
// Reflected boundary conditions for the height field. Advect foam with the
// measured current. RGBA8 stores relative elevation with a neutral value of 128.
const waveCode=spillField+eddyCode+`
precision highp float;
in vec2 uv;
uniform sampler2D stateTex,bedMap;
uniform float clockSec,storm,bankOn;
uniform vec4 events[4];
out vec4 outC;
float neighbor(vec2 q,float center){
 return texture(bedMap,q).r<.018?center:texture(stateTex,q).r;
}
void main(){
 vec2 d=1./vec2(textureSize(stateTex,0));
 vec4 map=texture(bedMap,uv);
 const float level=128./255.;
 if(map.r<.018){outC=vec4(level,level,0.,1.);return;}
 vec2 p=uv*vec2(160.,320.)-vec2(80.,216.);
 vec2 flow=(map.ba*255.-128.)/74.;
 if(bankOn>.5){vec3 e=bankFlow(p);flow=flow*(1.-.98*e.z)+e.xy;}
 vec3 prev=texture(stateTex,uv).rgb;
 float lap=neighbor(uv+d.xy*vec2(1,0),prev.r)+neighbor(uv-d.xy*vec2(1,0),prev.r)
          +neighbor(uv+d.xy*vec2(0,1),prev.r)+neighbor(uv-d.xy*vec2(0,1),prev.r)-4.*prev.r;
 float next=prev.r+(prev.r-prev.g)*.937+lap*.216-(prev.r-level)*.021;
 float foam=texture(stateTex,uv-flow/vec2(160.,320.)/30.).b*.973;
 float jets=min(length(p-vec2(-36.,-61.)),min(length(p-vec2(36.,-103.)),length(p-vec2(19.,-176.))));
 float splash=0.;
 if(torrent.z>.5){
  mat2 R;
  vec4 local=plungePool(p,R);
  if(local.w<3.6){
   float t=clockSec;
   float kick=pressure(local.x,t);
   float r=local.w-.48*kick;
   float core=exp(-1.65*r*r);
   splash=core*(.33+1.19*kick)*torrent.w;
   next+=core*(kick-.506)*.114*torrent.w;
  }
 }else if(jets<7.){
  splash=(1.-smoothstep(1.,6.6,jets))*(.58+.42*cos(jets*3.5-12.6*clockSec+2.*sin(p.x*1.35)));
  next+=.038*splash*sin(clockSec*15.7+p.x*2.1+p.y*1.6);
 }
 if(storm>.5){
  float seed=fract(52.982*fract(dot(floor(gl_FragCoord.xy)+floor(clockSec*30.)*.381,vec2(.06711,.00584))));
  if(seed>.9987)next-=.043;
 }
 for(int i=0;i<4;i++){
  vec4 e=events[i];float age=clockSec-e.z;
  if(age<0.||age>.052||e.w==0.)continue;
  float l=length(p-e.xy);
  float hit=max(0.,1.-l/(.58+.19*e.w))*e.w;
  next-=hit*.138;splash+=hit*2.3;
 }
 foam=max(foam,splash);
 foam+=max(0.,abs(prev.r-prev.g)-.025)*.48;
 outC=vec4(clamp(next,.008,.992),prev.r,min(1.,foam),1.);
}`;
let forceKey="",waterClock=-1,waterIndex=0,simulation,atlas,waveSolver,openPixels;
// Both shorelines are baked before CPU geometry is released. Do not carry
// a wave history through walls that only exist in the other edition.
const beds=[];
function chooseBed(){
 const map=beds[opt.dense&&opt.ruins?2:1];
 atlas=map.texture;openPixels=map.water
}
function prepareCanal(){
 const {w,h}=basin;
 for(const version of [1,2]){
  const {grid,water}=survey(version),texture=tex(w,h,G.RGBA8,G.LINEAR);
  G.bindTexture(T,texture);G.texSubImage2D(T,0,0,0,w,h,G.RGBA,G.UNSIGNED_BYTE,grid);
  beds[version]={texture,water};
  if(version===2)shoreScene.tracks=driftPaths(grid)
 }
 chooseBed();
 waveSolver=createProgram(screen,waveCode);
 simulation=[0,1].map(()=>fbo(w/2,h/2,[hdr],false,G.LINEAR,true));
 resetCanal()
}
function resetCanal(){
 for(let f of simulation){bind(f);G.clearBufferfv(G.COLOR,0,new Float32Array([128/255,128/255,0,1]))}
 waterIndex=0;waterClock=-1
}
function advanceCanal(t){
 const oldBed=atlas;chooseBed();
 const torrent=flowMask(),bankOn=marginMask()[1],key=(torrent[2]?torrent[3]:0)+4*bankOn;
 if(atlas!==oldBed||key!==forceKey){resetCanal();forceKey=key}
 if(!opt.tide||opt.inspect||opt.indirect)return;
 const tick=floor(t*30+.00001);
 if(tick===waterClock)return;
 if(waterClock<0||tick<waterClock||tick-waterClock>6){
  resetCanal();waterClock=tick-2
 }
 while(waterClock<tick){
  const dest=1-waterIndex;
  quad(simulation[dest],waveSolver,{torrent,bankOn,stateTex:simulation[waterIndex].t[0],bedMap:atlas,
    clockSec:++waterClock/30,storm:+(opt.light===3),'events[0]':waves});
  waterIndex=dest
 }
}

// Ballistic particles are world-space blocks, shared by the main and mirror
// passes. The impact energy determines initial vertical and radial velocities.
function spray(t,dyn){
 function spit(x,z,a,speed,vertical,age,width){
  let y=age*(vertical-4.905*age);
  if(y<0)return;
  let r=age*speed;
  let d=width*clamp(y*6+.2);
  dyn([x+cos(a)*r,y+.04,z+sin(a)*r],yaw(a),d,d*(1.+.41*abs(vertical-9.81*age)),d,.5+sin(21.*a)>.31?0xd1ece6:0x79bcc5,SPRAY)
 }
 if(!fallsMode())for(let j=0;j<3;j++){
  let [x,z,h,w]=mistSources[j],a=[-.69,.92,.54][j];
  for(let k=0;k<194;k++){
   let b=sin(k*55.632)*.51*w,c=1.23+.37*cos(k*8.12),v=4.1+2.55*sin(k*75.1);
   let age=(k*.483+t*4.905/v)%1*(v/4.905);
   spit(x+b*cos(a)-c*sin(a),z+b*sin(a)+c*cos(a),a+1.57+sin(k*35.21)*1.84,2.41+1.84*cos(k*12.23),v,age,.043+.017*sin(k*36.))
  }
 }
 for(let k=0;k<16;k+=4){
  let age=t-waves[k+2],power=waves[k+3];
  if(age<0||age>1.5||!power)continue;
  for(let i=0;i<44;i++){
   const a=i*2.39996;
   spit(waves[k],waves[k+1],a,(1.76+.41*cos(47.*i))*power,(2.36+sin(i*5.71))*sqrt(power),
    age,.016*sqrt(power))
  }
 }
}
