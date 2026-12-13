// Optical depth for the broad crowns on both piers. One 512 x 1024
// slice packs 64 horizontal sections, each 128 x 64 at 62.5 cm spacing.
// RG holds the two editions' leaf densities, BA the integrated skylight loss.
function foliageVolume(cells){
 const voxels=128*64*64,field=new Float32Array(voxels*2);
 const c=cos(.39),s=sin(.39);
 for(const cell of cells){
  if(!cell.growth)continue;
  for(const page of cell.parts)for(let i=0;i<page.used;i+=9){
   const m=page.u[i*4+33]-128;
   if(m!==3&&m!==22&&m!==23)continue;
   const x=page.f[i],y=page.f[i+1],z=page.f[i+2]+48;
   const a=(c*x+s*z)*1.6+63.5,b=(c*z-s*x)*1.6+31.5,h=(y-10)*1.6-.5;
   if(a<0||a>=127||b<0||b>=63||h<0||h>=63)continue;
   const j=i*2+6,t=page.s;
   const width2=(t[j]*t[j]+t[j+1]*t[j+1]+t[j+2]*t[j+2])/1048576;
   const weight=Math.min(1.5,width2*(m===23?1.8:.85));
   const X=floor(a),Z=floor(b),Y=floor(h);
   for(let k=0;k<8;k++){
    const dx=k&1,dz=k>>1&1,dy=k>>2;
    const id=2*(X+dx+128*(Z+dz+64*(Y+dy)));
    const w=weight*(1-abs(X+dx-a))*(1-abs(Z+dz-b))*(1-abs(Y+dy-h));
    if(cell.edition!==2)field[id]+=w;
    if(cell.edition!==1)field[id+1]+=w
   }
  }
 }
 const tile=new Uint8Array(4*voxels);
 for(let y=63;y>=0;y--)for(let z=0;z<64;z++)for(let x=0;x<128;x++){
  const addr=4*(x+(y%4)*128+512*(z+64*(y>>2)));
  const pos=2*(x+128*(z+64*y));
  for(let k=0;k<2;k++){
   const i=pos+k;
   tile[addr+k]=Math.round(255*field[i]/(.86+field[i]));
   const a=i+16384;
   const top=y===63?0:field[a];
   const sides=y===63||x===0||x===127||z===0||z===63?top:(field[a-2]+field[a+2]+field[a-256]+field[a+256])*.25;
   const sum=top*.43+sides*.39;
   tile[addr+k+2]=Math.round(255*sum/(1.7+sum));
   field[i]+=sum
  }
 }
 return tile
}


// Two local orthographic views share the weather array's sampler. Slices 4
// and 5 hold linear depth at level zero; the other mip chains stay immutable.
const crownOrigin=add([0,0,-48],apply(yaw(.39),[13.57,18.26,3.48]));
const openBank=norm([.55,.88,.82]);
function crownAxes(direction){
 const f=mul(direction,-1),axis=yaw(.39)[0];
 const u=norm(cross(f,axis));
 return [u,cross(u,f),f]
}
const screenOrigin=add([0,0,-48],apply(yaw(.39),[9.94,19.04,2.25]));
const screenLight=norm([.116,.82,.84]);
const canopyCode=`
uniform mat3 screenLeaves;
uniform vec3 screenOrigin;
uniform float dapple;
uniform mat3 sunLeaves,bankLeaves;
uniform vec3 crownOrigin,openBank;
uniform float leafLight,leafRange,sunCast;
// Leaf IDs occupy the unused edge channel on shoot pixels. A matching
// tag rejects grazing self-shadow on folded blades, not adjacent leaves.
float receiverID;
vec4 sectionAt(vec2 p,float y){
 vec2 tile=vec2(mod(y,4.),floor(y*.25));
 return textureLod(boltMap,vec3((p+tile*vec2(128.,64.))/vec2(512.,1024.),6.),0.);
}
vec2 foliageAt(vec3 q){
 float y=floor(q.y);
 vec4 d=mix(sectionAt(q.xz,y),sectionAt(q.xz,y+1.),fract(q.y));
 return reliefOn>.5?d.ga:d.rb;
}
vec3 railSpace(vec3 d){
 return vec3(dot(d.xz,vec2(.924909,.380188)),d.y,dot(d.xz,vec2(-.380188,.924909)));
}
vec2 boughShade(vec3 p){
 vec3 q=railSpace(p+vec3(0.,0.,48.))*1.6+vec3(64.,-16.5,32.);
 vec3 border=min(q-vec3(1.,0.,1.),vec3(127.,62.,63.)-q);
 float mask=smoothstep(3.,6.,min(border.x,min(border.y,border.z)));
 if(mask<=0.)return vec2(0.);
 vec2 d=foliageAt(q);
 vec3 L=railSpace(sun);
 float lightPath=foliageAt(q+L*1.13).x;
 #if !defined(FAST) && !defined(MIRROR)
 lightPath+=.61*foliageAt(q+L*2.89).x;
 #endif
 return mask*vec2(sat(lightPath),sat(d.y+.19*d.x));
}


float leafSample(ivec3 at,float z,float width){
 vec4 data=texelFetch(boltMap,at,0);
 if(abs(data.a-receiverID)<.002)return 0.;
 float d=z-dot(data.rg,vec2(24.,24./255.));
 return data.b*smoothstep(.008,.045,d)*(1.-smoothstep(width*.47,width,d));
}
float veilAt(vec3 v,int layer){
 vec2 ndc=v.xy/(layer==7?vec2(1.78,3.56):vec2(4.4,8.8));
 float w=1.-smoothstep(.82,.985,max(max(abs(ndc.x),abs(ndc.y)),abs(v.z)/11.));
 if(w<=.0)return 0.;
 vec2 xy=(ndc+1.)*vec2(256.,512.)-.5;
 ivec3 a=ivec3(floor(xy),layer);
 vec2 f=fract(xy);
 float z=v.z+12.,span=layer==4?6.:2.75;
 // Interpolate occlusion after the depth test to avoid edge leaks.
 float s=mix(mix(leafSample(a,z,span),leafSample(a+ivec3(1,0,0),z,span),f.x),
             mix(leafSample(a+ivec3(0,1,0),z,span),leafSample(a+ivec3(1,1,0),z,span),f.x),f.y);
 #if !defined(FAST) && !defined(MIRROR)
 // A compact core with widening penumbra as the receiver separates.
 float gap=z-dot(texelFetch(boltMap,a,0).rg,vec2(24.,24./255.));
 int r=layer==7&&gap>.43?2:1;
 a=ivec3(floor(xy+.5),layer);
 float penumbra=leafSample(a+ivec3(r,1,0),z,span)+leafSample(a+ivec3(-r,-1,0),z,span)
       +leafSample(a+ivec3(-1,r,0),z,span)+leafSample(a+ivec3(1,-r,0),z,span);
 s=mix(s,.25*penumbra,layer==4?.32:layer==7?.28+.25*smoothstep(.1,.96,gap):.46);
 #endif
 return w*s;
}
// Project a narrow patch of sky light through the overhanging sprays.
vec2 sunFleck(vec3 p){
 if(dapple<=0.||leafRange<=.0)return vec2(0.);
 vec3 v=(p-screenOrigin)*screenLeaves;
 float fade=1.-smoothstep(.67,.915,max(abs(v.x)/1.78,abs(v.y)/3.56));
 fade*=1.-smoothstep(1.42,3.43,abs(v.z));
 if(fade<=.0)return vec2(0.);
 #ifdef FAST
 float block=veilAt((p-crownOrigin)*bankLeaves,5);
 #else
 float block=dapple>.75?veilAt(v,7):veilAt((p-crownOrigin)*bankLeaves,5);
 #endif
 return vec2(fade*leafRange,block);
}
vec2 crownCover(vec3 p){
 vec3 d=p-crownOrigin;
 if(leafRange<=0.||dot(d,d)>196.)return vec2(0.);
 float shadow=0.;
 if(sunCast>.5)shadow=veilAt(d*sunLeaves,4);
 return vec2(shadow,veilAt(d*bankLeaves,5))*leafRange;
}
`;
let canopyPass;
const canopyStats={available:false,passes:0,draws:0,leaves:0};
function prepareCanopy(){
 const shader=createProgram(shootVert,cuticleCode+`
 in vec2 uv;
 flat in vec4 pigment;
 flat in float bladeID;
 out vec4 depth;
 void main(){
  if(filigree>.5&&pigment.w>=0.&&pigment.w<1.){
   float px=max(fwidth(uv.x),fwidth(uv.y));
   if(marginAt(uv,pigment.w,px)<0.||biteAt(uv,pigment.w)<0.&&px<.044)discard;
  }
  float d=gl_FragCoord.z*255.;
  depth=vec4(floor(d)/255.,fract(d),pigment.w>2.5?.52:.98,bladeID/255.);
 }
 `,'#define CANOPY_CAST');
 const buffer=G.createRenderbuffer(),target=G.createFramebuffer();
 G.bindFramebuffer(G.FRAMEBUFFER,target);
 G.bindRenderbuffer(G.RENDERBUFFER,buffer);
 G.renderbufferStorage(G.RENDERBUFFER,G.DEPTH_COMPONENT24,512,1024);
 G.framebufferRenderbuffer(G.FRAMEBUFFER,G.DEPTH_ATTACHMENT,G.RENDERBUFFER,buffer);
 G.framebufferTextureLayer(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,boltMap,0,4);
 canopyStats.available=G.checkFramebufferStatus(G.FRAMEBUFFER)===G.FRAMEBUFFER_COMPLETE;
 G.bindRenderbuffer(G.RENDERBUFFER,null);G.bindFramebuffer(G.FRAMEBUFFER,null);
 canopyPass={shader,target,key:'',empty:new Float32Array([1,1,0,1])}
}
function nearFoliage(){return opt.trained&&opt.grove&&opt.dense&&opt.organic}
function leafFeature(mask){
 return !!(opt.foliage&mask)&&opt.colonies&&opt.leafLight&&nearFoliage()
}
function shootOptions(){
 return {filigree:+leafFeature(1),windField:+leafFeature(4)}
}
function projectCanopy(c,t,sun){
 const leafLight=+(opt.leafLight&&nearFoliage());
 const sunLeaves=crownAxes(sun).flat(),bankLeaves=crownAxes(openBank).flat();
 const screenLeaves=crownAxes(screenLight).flat();
 const args={windowCast:0,screenOrigin,screenLeaves,dapple:0,leafLight,sunCast:+(opt.quality!==0),leafRange:0,sunLeaves,bankLeaves,crownOrigin,openBank};
 canopyStats.passes=canopyStats.draws=0;canopyStats.leaves=0;
 const v=sub(crownOrigin,c.eye),d=Math.hypot(...v),fast=opt.quality===0;
 if(!leafLight||!canopyStats.available||dot(v,c.b[2])< -13)return args;
 const range=fast?36:56;
 args.leafRange=clamp((range-d)/12);
 if(!args.leafRange)return args;
 const project=leafFeature(2);
 args.dapple=project?(fast?.5:1):0;
 // Slice 8 looks obliquely through the first carriage. Light through the
 // openings still works on the low preset, using the bank shadow at the sill.
 const aperture=!!(opt.cabin&2)&&!fast&&d<25&&opt.light!==2&&opt.light!==3;
 args.windowCast=aperture?1:0;
 const {shader,target,empty}=canopyPass;
 const windTime=opt.wind?t:-1,breeze=opt.breeze*(opt.light===3?1.48:1);
 const key=[windTime,breeze,opt.light,fast,opt.colonies,opt.foliage,aperture,opt.cabin&2].join('/');
 if(canopyPass.key===key){canopyStats.leaves=canopyPass.count;return args}
 canopyPass.key=key;
 const model=ivyModel(),{vao,buffer,full,reduced,groups}=model;
 G.bindFramebuffer(G.FRAMEBUFFER,target);G.viewport(0,0,512,1024);G.enable(G.DEPTH_TEST);
 G.bindVertexArray(vao);G.bindBuffer(G.ARRAY_BUFFER,buffer);
 // Contiguous runs allow frustum rejection without one call per shoot.
 const ranges=[];
 for(let g of groups){
  if(Math.hypot(...sub(g.center,crownOrigin))>11+g.radius)continue;
  const end=ranges[ranges.length-1];
  if(end&&end.start+end.count===g.start)end.count+=g.count;
  else ranges.push({start:g.start,count:g.count})
 }
 canopyStats.leaves=canopyPass.count=ranges.reduce((n,g)=>n+g.count,0);
 const layers=fast?[5]:project?[4,5,7]:[4,5];
 if(aperture)layers.push(8);
 for(let layer of layers){
  const close=layer===7;
  G.framebufferTextureLayer(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,boltMap,0,layer);
  G.clearBufferfv(G.COLOR,0,empty);G.clear(G.DEPTH_BUFFER_BIT);
  use(shader,{...shootOptions(),eye:layer===8?carGlass:close?screenOrigin:crownOrigin,
    cam:layer===8?carScreen:close?screenLeaves:layer===4?sunLeaves:bankLeaves,lens:layer===8?carLens:close?[1.78,3.56]:[4.4,8.8],
    windTime,breeze,gain:1,mirror:0});
  if(layer===8){
   // The first three groups grow along the train. Include the outer sprays.
   const last=leafFeature(1)?groups[groups.length-1]:null;
   for(const group of [groups[0],groups[1],groups[2],last]){
    if(!group)continue;
    ivyBatch(model,group.start,group.count,full);
    ivyBatch(model,group.first,group.links,24);
    canopyStats.draws+=2
   }
   canopyStats.passes++;continue
  }
  if(close){
   for(const g of groups){
    // Only the train lip and its arbour can be upstream of this window.
    if(g!==groups[0]&&!(leafFeature(1)&&g===groups[groups.length-1]))continue;
    ivyBatch(model,g.start,g.count,full);
    ivyBatch(model,g.first,g.links,24);
    canopyStats.draws+=2;
   }
   canopyStats.passes++;continue
  }
  for(let {start,count} of ranges){
   ivyBatch(model,start,count,reduced,full*2);canopyStats.draws++
  }
  canopyStats.passes++
 }
 G.bindVertexArray(null);G.bindFramebuffer(G.FRAMEBUFFER,null);
 return args
}
