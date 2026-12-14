// A periodic 1.664 km x 288 m x 1.664 km air mass. Separate RNG so
// changing weather never moves a brick, tree, wave or bird in the city.
const deck={w:128,h:48,period:1664,base:330,thickness:288};
function airRandom(){
 let v=0x31f24aa7;
 return ()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296}
}
function cloudField(){
 const rng=airRandom(),{w,h}=deck,N=w*w*h,shape=new Float32Array(N),mist=new Float32Array(N);
 // Value noise at cell centres. Tile in three axes to reuse the small-scale
 // channels below the cloud deck for the rolling fog in the street canyon.
 function octave(m,n,a,b){
  const grid=new Float32Array(m*n*m);
  for(let k=0;k<grid.length;k++)grid[k]=rng()-.5;
  function axis(i,r,l){
   const f=(i+.5)/r*l,t=f-floor(f);
   return [floor(f),(floor(f)+1)%l,t*t*(3-2*t)]
  }
  const horiz=Array.from({length:w},(_,i)=>axis(i,w,m));
  const vert=Array.from({length:h},(_,i)=>axis(i,h,n));
  for(let z=0,k=0;z<w;z++){
   const [u,v,t]=horiz[z];
   for(let y=0;y<h;y++){
    const [j,l,r]=vert[y],a0=(n*u+j)*m,b0=(n*v+j)*m,a1=(n*u+l)*m,b1=(n*v+l)*m;
    for(let x=0;x<w;x++,k++){
     const s=horiz[x],i=s[0],o=s[1],q=s[2];
     const c0=mix(mix(grid[a0+i],grid[a0+o],q),mix(grid[a1+i],grid[a1+o],q),r);
     const c1=mix(mix(grid[b0+i],grid[b0+o],q),mix(grid[b1+i],grid[b1+o],q),r);
     const f=mix(c0,c1,t);
     shape[k]+=a*f;mist[k]+=b*f
    }
   }
  }
 }
 octave(4,1,.68,.04);octave(8,2,.45,.44);octave(16,4,.285,.32);
 octave(32,8,.19,.24);octave(64,16,.125,.17);octave(109,33,.074,.11);
 // Rounded cellular updrafts, blended into the fractal field. Periodic x,z.
 const nc=12,centres=[];
 for(let i=0;i<nc*nc;i++)centres.push([.12+rng()*.76,.12+rng()*.76,.24+rng()*.22,.64+rng()*.53]);
 let bytes=new Uint8Array(N*2);
 for(let z=0;z<w;z++)for(let x=0;x<w;x++){
  const a=(x+.5)*nc/w,b=(z+.5)*nc/w,puffs=[];
  for(let u=floor(a)-1;u<=floor(a)+1;u++)for(let v=floor(b)-1;v<=floor(b)+1;v++){
   let [dx,dz,cy,r]=centres[(v+nc)%nc*nc+(u+nc)%nc];
   puffs.push([(a-u-dx)**2+(b-v-dz)**2,cy,1/(r*r)])
  }
  for(let y=0;y<h;y++){
   const i=(z*h+y)*w+x,t=(y+.5)/h;
   let d=2;
   for(let j=0;j<9;j++){let c=puffs[j];d=Math.min(d,(c[0]+(t-c[1])**2*2.1)*c[2])}
   let fill=.50+shape[i]+.31*(.46-sqrt(d));
   bytes[2*i]=Math.round(255*clamp(fill));
   bytes[2*i+1]=Math.round(255*clamp(.5+1.37*mist[i]))
  }
 }
 return bytes
}

const cloudFunctions=`
uniform highp sampler3D weatherTex;
uniform vec4 layer; // base, thickness, horizontal repeat, moisture bias
float cloudMass(vec3 u){
 float h=u.y;
 if(h<=0.||h>=1.)return 0.;
 float edge=.35*(1.-smoothstep(.0,.19,h))+.37*smoothstep(.35,1.,h);
 float d=textureLod(weatherTex,u,0.).r+layer.w-edge;
 return smoothstep(.435,.752,d)*smoothstep(0.,.078,h)*(1.-smoothstep(.76,1.,h));
}
`;
// Sunward integral stored in cloud-local space. The atlas only needs to
// change when the sun or moisture changes, even when the wind is moving.
const castSky=cloudFunctions+`
in vec2 uv;out vec4 outC;
uniform vec3 sun;
void main(){
 vec3 v=vec3(sun.x/sun.y*layer.y/layer.z,1.,sun.z/sun.y*layer.y/layer.z);
 float sum=0.;
 for(int i=0;i<32;i++){
  sum+=cloudMass(vec3(uv.x,0.,uv.y)+v*((float(i)+.5)/32.));
 }
 outC=vec4(exp(-sum*layer.y*.0165/(32.*sun.y)),0.,0.,1.);
}
`;
let cleanAir,weatherTex,cloudAtlas,cloudKey='',castProgram,boltMap;
function* skySteps(){
 const {w,h}=deck,t=G.TEXTURE_3D;
 weatherTex=G.createTexture();G.bindTexture(t,weatherTex);
 G.texImage3D(t,0,G.RG8,w,h,w,0,G.RG,G.UNSIGNED_BYTE,cloudField());
 G.texParameteri(t,G.TEXTURE_MIN_FILTER,G.LINEAR);G.texParameteri(t,G.TEXTURE_MAG_FILTER,G.LINEAR);
 castProgram=createProgram(screen,castSky);cleanAir=createProgram(screen,diffuseMist);
 cloudAtlas=fbo(384,384,[G.R8],false,G.LINEAR,true,true);
 G.bindTexture(T,cloudAtlas.t[0]);G.generateMipmap(T);
 for(let k of [G.TEXTURE_WRAP_S,G.TEXTURE_WRAP_T])G.texParameteri(T,k,G.REPEAT);
 yield '壁面の風化';
 boltMap=yield* makeDischarge()
}
function airParams(t,sun){
 const {period,base,thickness}=deck;
 const active=opt.sky&&!opt.indirect&&!opt.inspect;
 const layer=[base,thickness,period,[.005,-.029,.015,.195,.036][opt.light]+opt.cover*.24];
 const key=opt.light+'-'+opt.cover;
 if(active&&key!==cloudKey){
  quad(cloudAtlas,castProgram,{weatherTex,sun,layer});
  G.bindTexture(T,cloudAtlas.t[0]);G.generateMipmap(T);cloudKey=key
 }
 let u=t*opt.drift+opt.anchor+opt.shift;
 const origin=[[.9141,.6328],[.32,.18],[.420,.844],[.5,.54],[.915,.638]][opt.light];
 return {afterRain:+(active&&opt.light===4),weatherTex,cloudShade:cloudAtlas.t[0],boltMap,layer,airOn:+active,windClock:u,veil:opt.veil,
   cloudShift:[origin[0]-u*8.7/period,origin[1]+u*2.1/period],sunMask:+opt.cast,
   spark:active&&opt.light===3&&opt.thunder?stormPhase(t-opt.stormStart):0}
}
function stormPhase(t){
 const age=(t+13.8)%17;
 if(age>1.8)return 0;
 return (1-Math.exp(-age*19))*Math.exp(-age*3.8)*1.71
}
// A distant, tapering path on the storm front. No fullscreen flash.
function* makeDischarge(){
 let c=document.createElement('canvas');c.width=512;c.height=1024;
 const ctx=c.getContext('2d'),r=airRandom();
 ctx.lineCap='round';ctx.lineJoin='round';
 function fork(x,y,k,n,w,gen){
  const pts=[[x,y]];
  for(let j=0;j<n;j++){
   x+=k+21*(r()-.5);y+=3.9+r()*5;
   pts.push([x,y]);
   if(gen<2&&j>6&&r()<.046)fork(x,y,(r()<.5?-1:1)*(r()*5+2),floor((n-j)*(.19+.35*r())),w*.47,gen+1)
  }
  for(let [size,alpha] of [[8,.045],[3,.19],[1,.87]]){
   ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
   for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);
   ctx.strokeStyle='rgba(237,249,255,'+alpha+')';ctx.lineWidth=w*size;ctx.stroke()
  }
 }
 fork(244,-2,.41,175,2.58,0);
 const tex0=G.createTexture(),target=G.TEXTURE_2D_ARRAY;
 G.bindTexture(target,tex0);
 // Lightning samples only alpha. Bake the wall atlas into the same allocation.
 const rgba=ctx.getImageData(0,0,c.width,c.height).data;
 const step=bootProfile.lite?2:1,w=c.width/step,h=c.height/step;
 const patina=step===1?rgba:new Uint8Array(w*h*4);
 packWeathering(patina,w,h);
 // Keep atlas addresses, volume layout and the full-resolution lightning alpha.
 function unpack(src,first){
  if(step===1)return new Uint8Array(src.buffer);
  const out=first?new Uint8Array(rgba.buffer):new Uint8Array(c.width*c.height*4);
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
   const dst=4*(y*c.width+x),k=4*((y>>1)*w+(x>>1));
   out[dst]=src[k];out[dst+1]=src[k+1];out[dst+2]=src[k+2];
   if(!first)out[dst+3]=src[k+3]
  }
  return out
 }
 // Additional slices use the existing sampler slot, with independent mip chains.
 G.texStorage3D(target,11,G.RGBA8,c.width,c.height,11); // 9 water contact, 10 sun through the ginkgo
 G.texSubImage3D(target,0,0,0,6,c.width,c.height,1,G.RGBA,G.UNSIGNED_BYTE,foliageVolume(craft.values()));
 for(let i=0;i<4;i++){
  yield ['雨と葉陰','石の起伏','金属の起伏','車窓の映り込み'][i];
  const data=i===3?canopyTile(c.width,c.height):unpack(i?reliefTile(w,h,i===2):patina,!i);
  G.texSubImage3D(target,0,0,0,i,c.width,c.height,1,G.RGBA,G.UNSIGNED_BYTE,data)
 }
 G.generateMipmap(target);G.texParameteri(target,G.TEXTURE_MIN_FILTER,G.LINEAR_MIPMAP_LINEAR);
 return tex0
}

const airLibrary=cloudFunctions+`
uniform sampler2D cloudShade;
uniform highp sampler2DArray boltMap;
vec4 patinaAt(vec2 p,float lod){return textureLod(boltMap,vec3(p,0.),lod);}
uniform float airOn,windClock,veil,sunMask,spark,afterRain;
uniform vec2 cloudShift;
vec3 deckUVW(vec3 p){
 return vec3(p.x/layer.z+cloudShift.x,(p.y-layer.x)/layer.y,p.z/layer.z+cloudShift.y);
}
// Project along the actual solar direction. Wind moves the occluder in the
// same coordinate system used to sample the sky, water and both camera passes.
float aperture(vec3 p){
 if(airOn<.5||sunMask<.5)return 1.;
 vec2 st=(p.xz+(layer.x-p.y)*sun.xz/sun.y)/layer.z;
 float k=textureLod(cloudShade,st+cloudShift,.82).r;
 return mix(.29+.71*sqrt(k),1.,smoothstep(layer.x,layer.x+.72*layer.y,p.y));
}
float banks(vec3 p){
 vec3 r=p*vec3(.00155,.0082,.00175)+vec3(-.0038,.0007,.0014)*windClock;
 float m=textureLod(weatherTex,r,0.).g;
 float d=textureLod(weatherTex,r*2.14+vec3(0.,0.,.007*windClock),0.).g;
 float y=max(0.,p.y);
 float cap=abs(y-76.+(m-.5)*57.);
 float ribbon=exp(-cap*.071)*smoothstep(.31,.58,m*.7+d*.3);
 float sill=exp(-abs(y-4.2-5.*d)*.223)*smoothstep(.34,.63,m*.59+d*.41);
 float high=exp(-abs(y-151.+32.*d)*.049)*smoothstep(.37,.68,d);
 return (.31+1.15*m)*(.38*high+1.83*ribbon+1.95*sill);
}
float rainWall(vec3 p){
 vec2 v=p.xz+vec2(.27,-.082)*p.y-vec2(5.7,1.4)*windClock;
 return smoothstep(.41,.82,noise(v*.013)*.64+noise(v*.05)*.36);
}
// The rain curtain scatters towards the eye around the antisolar axis.
// Wavelength bands overlap and reverse order in the fainter second bow.
vec3 bow(vec3 col,vec3 rd,float path){
 if(afterRain<.5||dot(rd,-sun)<.48||path<26.)return col;
 float angle=degrees(acos(clamp(dot(rd,-sun),-1.,1.)));
 vec3 locus=(vec3(angle)-vec3(42.28,41.42,40.64))*1.19;
 vec3 farBand=(vec3(angle)-vec3(50.58,51.98,53.35))*.74;
 float side=1.-smoothstep(41.,42.2,angle);
 float dark=smoothstep(41.5,43.6,angle)*(1.-smoothstep(48.,53.,angle));
 vec3 q=eye+rd*min(265.,path);
 float v=smoothstep(54.,201.,path)*(.47+.53*rainWall(q));
 v*=.57+.43*aperture(q);
 vec3 band=exp(-locus*locus)*vec3(.314,.253,.35)+.137*exp(-farBand*farBand)*vec3(.26,.27,.35);
 return col*(1.-.18*dark*v)+v*(band+side*vec3(.026,.042,.058));
}
vec3 incident(vec3 rd){
 vec3 h=vec3(64.,221.,-575.)-eye;
 float s=sat(dot(normalize(h),rd));
 return spark*vec3(.22,.34,.6)*(.017+.26*pow(s,12.)+.89*pow(s,89.));
}
vec3 lightning(vec3 rd){
 if(spark<.001||rd.z>-.005)return vec3(0.);
 float t=(-575.-eye.z)/rd.z;
 vec3 p=eye+rd*t;
 vec2 u=vec2(.5+(p.x-64.)/224.,(448.-p.y)/448.);
 float f=0.;
 if(t>0.&&all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)))){
  f=patinaAt(u,1.19).a*smoothstep(.0,.14,u.y)*smoothstep(.0,.2,1.-u.y);
 }
 return incident(rd)+f*vec3(3.3,4.25,6.)*spark;
}
// Integrate the view ray inside the actual bounded cloud layer. The second
// and third density taps are displaced towards the sun for self-shadowing.
vec3 skydome(vec3 rd){
 float mu=sat(dot(rd,sun)),e=1.-mu;
 float d=max(.0,rd.y),day=1.-night;
 float dusk=(1.-smoothstep(.4,.58,sun.y))*day*(1.-rain)*(1.-afterRain);
 vec3 high=skyTop*mix(vec3(.69,.91,1.26),vec3(.46,.63,1.08),dusk);
 vec3 base=mix(horizon,high,1.-exp(-d*4.6));
 if(night>.5){
  high*=vec3(.24,.26,.36);
  base=mix(horizon*vec3(.56,.6,.87),high,1.-exp(-d*5.14));
 }
 if(afterRain>.5){
  float storm=.95*smoothstep(.05,.76,dot(-sun,rd));
  base=mix(base,vec3(.083,.144,.22),storm);
 }
 vec3 amber=mix(vec3(.95,.44,.22),vec3(.27,.33,.41),rain);
 base+=dusk*amber*(.35+.31*mu)*exp(-abs(d-.17)*6.);
 base+=solar*(.041*exp(-6.4*e)+.00073/(.006+e));
 vec2 hp=rd.xz/(.055+d);
 float ice=fbm(hp*vec2(1.62,11.9)+vec2(-.021,.009)*windClock);
 base+=smoothstep(.47,.815,ice)*smoothstep(.03,.45,d)*(.21*ambient+.045*solar);
 vec3 stars=vec3(0.);
 if(night>.5){
  // One stable point per angular cell, with a soft footprint at low resolution.
  vec2 grid=rd.xz/(1.+d)*98.;
  vec4 rnd=textureLod(noiseMap,(floor(grid)+.5)/512.,0.);
  vec2 local=fract(grid)-.67*rnd.rg-.165;
  float pt=exp(-dot(local,local)*108.)*smoothstep(.897,.999,rnd.b);
  stars=mix(vec3(.51,.69,1.06),vec3(.93,.85,.66),rnd.a)*pt*smoothstep(.055,.22,d);
 }
 float disk=1.-smoothstep(.000129,.00018,e);
 if(night>.5){
  // Lunar highlands use angular coordinates so their lit face stays put.
  vec2 moon=(rd.xy-sun.xy)*26.;
  float relief=.48+.4*fbm(moon*4.7+11.)+.12*noise(moon*16.8);
  disk=(1.-smoothstep(.00067,.000757,e))*relief;
 }
 vec3 sunCore=solar*(1.-rain)*(disk*(5.4-3.52*night)+.25*exp(-234.*e)+.54*exp(-1550.*e));
 if(rd.y<=.025)return base+lightning(rd);
 float enter=max(0.,(layer.x-eye.y)/rd.y);
 float leave=min(4930.,(layer.x+layer.y-eye.y)/rd.y);
 if(leave<=enter)return base+sunCore+lightning(rd);
 #ifdef MIRROR
 const int C=10;
 #elif defined(FAST)
 const int C=19;
 #else
 const int C=32;
 #endif
 float ds=(leave-enter)/float(C);
 vec3 delta=sun/vec3(layer.z,layer.y,layer.z);
 float transmission=1.,limb=0.;
 vec3 sum=vec3(0.);
 float front=exp(-e*12.),glare=exp(-e*82.);
 // Spatially decorrelate bands without putting a dot grid in the night sky.
 float offset=.5+(.16+.22*night)*(randP(gl_FragCoord.xy+phase*3.11)-.5);
 offset+=.32*(noise(hp*38.)-.5);
 vec3 glow=ambient*vec3(.35,.475,.74)+solar*.013;
 if(night>.5)glow*=.48;
 for(int i=0;i<C;i++){
  float t=enter+ds*(float(i)+offset);
  vec3 pos=eye+rd*t;
  vec3 st=deckUVW(pos);
  float density=cloudMass(st);
  if(density>.002){
   float detail=textureLod(weatherTex,st*4.47+vec3(-.002*windClock,.0037*windClock,0.),0.).g;
   float tuft=textureLod(weatherTex,st*10.78+vec3(0.,.01*windClock,0.),0.).g;
   density=sat(density+(.68*(detail-.56)+.26*(tuft-.54))*smoothstep(0.,.16,density));
   float a=1.-exp(-density*ds*.0165);
   float lit=cloudMass(st+delta*39.);
   float farSide=cloudMass(st+delta*131.);
   float self=exp(-1.62*lit-1.97*farSide-.36*density);
   float facing=sat(.41+1.1*(density-lit));
   float powder=1.-exp(-density*4.2);
   float edge=(1.-density)*self;
   vec3 direct=solar*(.051+(.16+.071*facing)*powder+.18*front+.24*glare);
   vec3 col=glow*(.42+1.24*st.y+.31*detail)+direct*(.056+.944*self);
   col+=solar*(.035+.49*front+.44*glare)*edge;
   col+=ambient*(.084+.115*facing);
   float approach=1.-exp(-t*(.000142+rain*.00047));
   if(afterRain>.5)col*=1.-.54*smoothstep(.2,.7,dot(-sun,rd));
   col=mix(col,base,approach*.72);
   sum+=a*transmission*col;
   limb+=a*transmission*edge;
   transmission*=1.-a;
   if(transmission<.012)break;
  }
 }
 vec3 c=sum+base*transmission+solar*limb*.076;
 c+=sunCore*pow(transmission,1.35)+stars*transmission;
 return mix(base,c,smoothstep(.055,.169,rd.y))+lightning(rd);
}
`;


// Filter at fog resolution. s.b is log distance in both HDR and 8-bit paths.
// Crossing the waterline or a cable is far more costly than a spatial offset.
const diffuseMist=`
in vec2 uv;out vec4 outC;
uniform sampler2D sourceAir;
void main(){
 vec2 dx=1./vec2(textureSize(sourceAir,0));
 vec4 center=texture(sourceAir,uv);
 vec3 sum=vec3(0.);float weight=0.;
 for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
  vec2 v=vec2(i,j);
  vec4 s=texture(sourceAir,uv+v*dx);
  float w=exp2(-.58*dot(v,v)-128.*abs(center.b-s.b));
  sum+=w*s.rga;weight+=w;
 }
 vec3 a=sum/weight;
 outC=vec4(a.xy,center.b,a.z);
}
`;

