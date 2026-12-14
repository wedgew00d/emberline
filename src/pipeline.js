const $=s=>document.getElementById(s),canvas=$("scene");
let gl,G,fp,hdr,T,D;
function openGL(){
 gl=G=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,
  powerPreference:bootProfile.lite?'default':'high-performance',preserveDrawingBuffer:false});
 if(!G)throw Error('WebGL 2 を開始できません。別のタブを閉じ、ハードウェア アクセラレーションを確認してください。');
 fp=!!G.getExtension("EXT_color_buffer_float");hdr=fp?G.RGBA16F:G.RGBA8;
 T=G.TEXTURE_2D;D=G.DEPTH_COMPONENT24
}
const params=new URLSearchParams(location.search),manual=params.has('test'),mobile=matchMedia('(pointer:coarse)').matches;
const newGarden=!['v0130','v0120','original'].some(k=>params.has(k));
const drawData=[],opt={meadow:params.has("v0240")?0:7,bloomFill:1,litter:params.has('v0230')?0:7,carpet:1,crown:params.has('v0220')||params.has('v0210')?0:7,leafFill:1,arbor:newGarden&&!['v0140','v0150','v0160','v0170','v0180','v0190','v0200','v0210','voxel','blocks'].some(k=>params.has(k))?7:0,epiphytes:1,fringe:newGarden&&!['v0140','v0150','v0160','v0170','v0180','v0190','v0200','voxel','blocks'].some(k=>params.has(k))?7:0,wrack:1,falls:newGarden&&!['v0140','v0150','v0160','v0170','v0180','v0190','voxel','blocks'].some(k=>params.has(k))?7:0,discharge:1,aerial:newGarden&&!['v0140','v0150','v0160','v0170','v0180','voxel','blocks'].some(k=>params.has(k))?7:0,airGain:1,moisture:newGarden&&!['v0140','v0150','v0160','v0170','voxel','blocks'].some(k=>params.has(k))?7:0,wetGain:1,interior:newGarden&&!['v0140','v0150','v0160','voxel','blocks'].some(k=>params.has(k))?7:0,cabin:newGarden&&!params.has('v0140')&&!params.has('v0150')?7:0,windowGain:1,foliage:newGarden&&!params.has('v0140')?7:0,colonies:newGarden,leafLight:newGarden,micro:!params.has('v0120')&&!params.has('original')&&!params.has('smooth'),trained:!params.has('v0120')&&!params.has('original')&&!params.has('scatter'),lightDebug:0,local:!params.has('classic')&&!params.has('original'),crevice:true,spill:true,power:1,formed:!params.has('blocks')&&!params.has('original')&&!params.has('voxel'),organic:!params.has('voxel')&&!params.has('original'),aging:!params.has('original')&&params.get('aging')!=='0',patinaGain:1,ruins:!params.has('original'),grove:!params.has('bare'),fall:true,lichen:true,breeze:1,sky:!params.has('clearair'),cast:true,cover:0,veil:1,drift:1,shift:0,anchor:0,stormStart:0,thunder:params.has('thunder'),tide:!params.has('calm'),foam:true,caustics:true,refraction:true,waveGain:1,pbr:!params.has('flat'),inspect:0,dampness:0,gi:!params.has('nogi'),gain:1,indirect:false,dense:!params.has('legacy'),amb:1,volume:1,reflections:1,bloom:1,taa:1,exposure:1,light:0,quality:mobile?0:1,adaptive:true};
let botany,geo,shadow,lit,atmos,finish,combine,blur,display,noiseTex,giTex=[],staticVAO,dynVAO,dynBuf;
let meshShadows=false;
let target={},allocation=[],cascades=[],W=0,H=0,shadowKey="",rendered=0,history=0,previous=null,frameNo=0,globalTime=0;

function tex(w,h,fmt,filter=G.NEAREST,isShadow=false,mips=false){
 let t=G.createTexture();G.bindTexture(T,t);
 G.texStorage2D(T,mips?1+floor(Math.log2(Math.max(w,h))):1,fmt,w,h);
 for(let v of [G.TEXTURE_WRAP_S,G.TEXTURE_WRAP_T])G.texParameteri(T,v,G.CLAMP_TO_EDGE);
 for(let v of [G.TEXTURE_MIN_FILTER,G.TEXTURE_MAG_FILTER])G.texParameteri(T,v,filter);
 if(mips)G.texParameteri(T,G.TEXTURE_MIN_FILTER,G.LINEAR_MIPMAP_LINEAR);
 if(isShadow){G.texParameteri(T,G.TEXTURE_COMPARE_MODE,G.COMPARE_REF_TO_TEXTURE);G.texParameteri(T,G.TEXTURE_COMPARE_FUNC,G.LEQUAL)}
 return t
}
function fbo(w,h,formats,depth=false,filter=G.NEAREST,permanent=false,mips=false){
 w=Math.max(1,w|0);h=Math.max(1,h|0);
 const f=G.createFramebuffer(),r={f,w,h,t:[]};G.bindFramebuffer(G.FRAMEBUFFER,f);
 formats.forEach((k,i)=>{let t=tex(w,h,k,filter,false,mips);G.framebufferTexture2D(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0+i,T,t,0);r.t.push(t)});
 if(depth){r.z=tex(w,h,D,permanent?G.LINEAR:G.NEAREST,permanent);G.framebufferTexture2D(G.FRAMEBUFFER,G.DEPTH_ATTACHMENT,T,r.z,0)}
 G.drawBuffers(formats.length?formats.map((_,i)=>G.COLOR_ATTACHMENT0+i):[G.NONE]);
 if(!formats.length)G.readBuffer(G.NONE);
 if(G.checkFramebufferStatus(G.FRAMEBUFFER)!=G.FRAMEBUFFER_COMPLETE)throw Error('GPU buffer '+w+' × '+h);
 if(!permanent)allocation.push(r);
 return r
}
function destroy(r){if(!r)return;G.deleteFramebuffer(r.f);for(let t of r.t)G.deleteTexture(t);if(r.z)G.deleteTexture(r.z)}
function bind(r){
 G.bindFramebuffer(G.FRAMEBUFFER,r?r.f:null);G.viewport(0,0,r?r.w:W,r?r.h:H)
}
function createProgram(v,f,def=''){
 let p=G.createProgram();
 for(let [type,s] of [[G.VERTEX_SHADER,v],[G.FRAGMENT_SHADER,f]]){
 let sh=G.createShader(type);
 G.shaderSource(sh,'#version 300 es\nprecision highp float;precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DShadow;\n'+(fp?'#define HDR\n':'')+def+'\n'+s);
 G.compileShader(sh);
 if(!G.getShaderParameter(sh,G.COMPILE_STATUS))throw Error(G.getShaderInfoLog(sh));
 G.attachShader(p,sh);G.deleteShader(sh)
 }
 G.linkProgram(p);if(!G.getProgramParameter(p,G.LINK_STATUS))throw Error(G.getProgramInfoLog(p));
 let uniforms={};for(let i=0;i<G.getProgramParameter(p,G.ACTIVE_UNIFORMS);i++){
 let u=G.getActiveUniform(p,i);uniforms[u.name]=[G.getUniformLocation(p,u.name),u.type]
 }
 return {p,uniforms}
}
function use(shader,args){
 G.useProgram(shader.p);let i=0;
 for(let k in shader.uniforms){
 let [loc,type]=shader.uniforms[k],val=k==='nearP'?(walker ? .069 : .29):args[k];
 if(val===undefined)throw Error("uniform "+k);
 switch(type){
 case G.SAMPLER_2D_ARRAY:case G.SAMPLER_2D:case G.SAMPLER_3D:case G.SAMPLER_2D_SHADOW:
 G.activeTexture(G.TEXTURE0+i);G.bindTexture(type==G.SAMPLER_2D_ARRAY?G.TEXTURE_2D_ARRAY:type==G.SAMPLER_3D?G.TEXTURE_3D:T,val);G.uniform1i(loc,i++);break;
 case G.FLOAT:G.uniform1f(loc,val);break;
 case G.FLOAT_VEC2:G.uniform2fv(loc,val);break;
 case G.FLOAT_VEC4:G.uniform4fv(loc,val);break;
 case G.FLOAT_VEC3:G.uniform3fv(loc,val);break;
 case G.FLOAT_VEC4:G.uniform4fv(loc,val);break;
 case G.FLOAT_MAT3:G.uniformMatrix3fv(loc,false,val);break;
 }
 }
}
function quad(r,s,a){bind(r);G.disable(G.DEPTH_TEST);G.bindVertexArray(null);use(s,a);G.drawArrays(G.TRIANGLES,0,3)}
function createTextureData(near){
 // Seamless random field, hardware bilinear interpolation and mip filtering.
 let ar=new Uint8Array(512*512*4);for(let i=0;i<ar.length;i++)ar[i]=rand()*256;
 noiseTex=G.createTexture();G.bindTexture(T,noiseTex);G.texImage2D(T,0,G.RGBA8,512,512,0,G.RGBA,G.UNSIGNED_BYTE,ar);G.generateMipmap(T);G.texParameteri(T,G.TEXTURE_MIN_FILTER,G.LINEAR_MIPMAP_LINEAR);G.texParameteri(T,G.TEXTURE_MAG_FILTER,G.LINEAR);
 // Rasterize the oriented scene to a conservative 2 m occupancy field.
 for(let version=1;version<=2;version++){
 let vox=new Uint8Array(256*128*256);
 for(let b of bins.values())if(!b.edition||b.edition===version)for(let i=0;i<b.items.length;i+=14){
 const a=b.items,x=(a[i]+256)*.5,y=a[i+1]*.5,z=(a[i+2]+336)*.5;
 if(x<0||z<0||x>256||z>256||y>128||a[i+13]==7)continue;
 let extent=j=>.25*(abs(a[i+j])+abs(a[i+j+3])+abs(a[i+j+6])),w=extent(3),h=extent(4),d=extent(5);
 let v=clamp(Math.min(w,h,d)*3)*255;
 if(v<50)continue;
 for(let k=clamp(floor(z-d),0,255);k<Math.min(z+d,256);k++)for(let j=clamp(floor(y-h),0,127);j<Math.min(y+h,128);j++){
 let offset=k*32768+j*256;
 for(let l=clamp(floor(x-w),0,255);l<Math.min(x+w,256);l++)vox[offset+l]=Math.max(vox[offset+l],v)
 }
 }
 giTex[version]=G.createTexture();let t=G.TEXTURE_3D;G.bindTexture(t,giTex[version]);G.texImage3D(t,0,version===2?G.RG8:G.R8,256,128,256,0,version===2?G.RG:G.RED,G.UNSIGNED_BYTE,version===2?twoScales(vox,near):vox);G.generateMipmap(t);
 for(let p of [G.TEXTURE_WRAP_S,G.TEXTURE_WRAP_T,G.TEXTURE_WRAP_R])G.texParameteri(t,p,G.CLAMP_TO_EDGE);
 G.texParameteri(t,G.TEXTURE_MIN_FILTER,G.LINEAR_MIPMAP_LINEAR);G.texParameteri(t,G.TEXTURE_MAG_FILTER,G.LINEAR)
 }
}
function vertexLayout(offset,detail=false){
 if(detail){
  const pos=offset*36;
  G.vertexAttribPointer(0,3,G.FLOAT,false,36,pos);
  for(let i=1;i<=3;i++)G.vertexAttribPointer(i,3,G.SHORT,false,36,pos+6+i*6);
  G.vertexAttribPointer(4,4,G.UNSIGNED_BYTE,true,36,pos+30);
  G.vertexAttribPointer(5,2,G.UNSIGNED_BYTE,false,36,pos+34);return
 }
 for(let j=0;j<5;j++){G.enableVertexAttribArray(j);G.vertexAttribPointer(j,j==4?4:3,j==4?G.UNSIGNED_BYTE:G.FLOAT,j==4,52,offset*52+j*12);G.vertexAttribDivisor(j,1)}
}
function vao(){
 let a=G.createVertexArray();G.bindVertexArray(a);let buf=G.createBuffer();G.bindBuffer(G.ARRAY_BUFFER,buf);
 let eb=G.createBuffer();G.bindBuffer(G.ELEMENT_ARRAY_BUFFER,eb);G.bufferData(G.ELEMENT_ARRAY_BUFFER,new Uint16Array([0,1,2,2,1,3,4,5,6,6,5,7,8,9,10,10,9,11]),G.STATIC_DRAW);
 vertexLayout(0);return [a,buf]
}
let staticBuf,detailBuf,detailVAO,submitted=0,drawnFine=0,calls=0;
const detailCells=[];
function uploadDetail(){
 [detailVAO,detailBuf]=vao();G.enableVertexAttribArray(5);G.vertexAttribDivisor(5,1);
 // Recycle a 1 MiB staging buffer. Pages hold at most 9216 bytes.
 G.bufferData(G.ARRAY_BUFFER,fineCount*36,G.STATIC_DRAW);
 let bytes=new Uint8Array(1<<20),offset=0,base=0;
 function flush(){
  if(offset)G.bufferSubData(G.ARRAY_BUFFER,base,bytes,0,offset);
  base+=offset;offset=0
 }
 for(let b of [...craft.values()].sort((a,b)=>a.lod-b.lod||a.edition-b.edition||a.growth-b.growth||a.min[2]-b.min[2]||a.min[0]-b.min[0])){
  let center=mix3(b.min,b.max,.5),rad=Math.hypot(...sub(b.max,center));
  detailCells.push({center,rad,n:b.n,start:(base+offset)/36,edition:b.edition,growth:b.growth,lod:b.lod});
  for(let page of b.parts){
   if(offset+page.used*4>bytes.length)flush();
   bytes.set(page.u.subarray(0,page.used*4),offset);
   // Tag only the GPU copy. Cabin voxels remain intact for GI and the legacy view.
   if(page.fittings)for(let k=0;k<page.fittings.length;k+=2)
    bytes[offset+page.fittings[k]]=128+32+page.fittings[k+1];
   if(page.flora)for(let j=0;j<page.flora.length;j+=2)
    bytes[offset+page.flora[j]]+=page.flora[j+1];
   if(page.mesh)for(let k of page.mesh)bytes[offset+k]|=64;
   offset+=page.used*4
  }
  b.parts.length=0;b.tail=null
 }
 flush();G.bindVertexArray(null);craft.clear();
 if(base!==fineCount*36)throw Error('Detail upload size')
}
function upload(){
 [staticVAO,staticBuf]=vao();
 let A=new Float32Array(count*13),U=new Uint32Array(A.buffer),o=0;
 let cells=[...bins.values()].sort((a,b)=>a.lod-b.lod||a.edition-b.edition||a.min[2]-b.min[2]||a.min[0]-b.min[0]);
 for(let b of cells){
 let center=mix3(b.min,b.max,.5),rad=Math.hypot(...sub(b.max,center));
 drawData.push({center,rad,n:b.items.length/14,start:o/13,lod:b.lod,edition:b.edition,proxy:b.proxy});
 let a=b.items;
 for(let i=0;i<a.length;i+=14){
 for(let j=0;j<12;j++)A[o++]=a[i+j];
 let c=a[i+12];U[o++]=((c&255)<<16)+(c&65280)+(c>>16)+((a[i+13]+(b.tree?.has(i)?40:b.mesh?.has(i)?64:0))<<24)
 }
 }
 G.bufferData(G.ARRAY_BUFFER,A,G.STATIC_DRAW);G.bindVertexArray(null);bins.clear();plantOrder.clear();
 [dynVAO,dynBuf]=vao();G.bindVertexArray(null)
}
function rangeFactor(c){
 return [.68,1,1.36][opt.quality]*clamp(.55/c.tan[1],.83,2.6)
}
function drawCity(c,isShadow=0,reflection=false){
 const gain=rangeFactor(c),v=[0,0,0];
 for(let fine=0;fine<=(opt.dense?1:0);fine++){
 G.bindVertexArray(fine?detailVAO:staticVAO);G.bindBuffer(G.ARRAY_BUFFER,fine?detailBuf:staticBuf);
 let start=-1,n=0;
 const flush=()=>{if(n){vertexLayout(start,fine);G.drawElementsInstanced(G.TRIANGLES,18,G.UNSIGNED_SHORT,0,n);rendered+=n;
 if(!reflection&&!isShadow){submitted+=n;calls++;if(fine)drawnFine+=n}
 n=0}};
 let p=c.eye,[r,u,f]=c.b,tx=c.tan[0],ty=c.tan[1],kx=Math.hypot(tx,1),ky=Math.hypot(ty,1);
 let distances=[[1610,264,91,28],[1960,386,145,61],[2140,642,273,116]][opt.quality];
 for(let a of (fine?detailCells:drawData)){
 if(a.edition&&a.edition!==(opt.dense&&opt.ruins?2:1))continue;
 if(a.growth&&!opt.grove)continue;
 if(!fine&&opt.dense&&a.proxy)continue;
 if(fine&&(reflection||isShadow)&&a.lod>(c.deck?2:0))break;
 v[0]=a.center[0]-p[0];v[1]=a.center[1]-p[1];v[2]=a.center[2]-p[2];
 let R=a.rad;
 if(c.deck){
  const range=fine?(a.lod?13:25):46;
  if(dot(v,v)>(range+R)**2||dot(a.center,c.deck.axes[1])+R<=c.plane[3])continue
 }
 if(fine&&a.lod>0&&dot(v,v)>(radii[a.lod]*gain+R)**2)continue;
 let Z=dot(v,f);
 if(reflection&&(a.lod===3||a.lod===2&&Z>95+R))continue;
 if(isShadow){
 if(abs(dot(v,r))>tx+R||abs(dot(v,u))>ty+R||a.lod>(isShadow==2?1:opt.quality===0?2:3))continue
 }else {
 if(Z+R<=0||abs(dot(v,r))>tx*Z+kx*R||abs(dot(v,u))>ty*Z+ky*R)continue;
 if(!fine&&Z-R>distances[a.lod]*(reflection&&a.lod?.69:1))continue
 }
 if(a.start!=start+n){flush();start=a.start}
 n+=a.n
 }
 flush();
 }
 G.bindVertexArray(null)
}
let dynamicN=0;
const flightBuffer=new Float32Array(13*2700);
function wildlife(t,c){
 let data=flightBuffer,B=new Uint32Array(data.buffer),idx=0;
 const dyn=(p,a,w,h,d,color,m)=>{for(let k of p)data[idx++]=k;for(let i=0;i<3;i++){let s=i==0?w:i==1?h:d;for(let v of a[i])data[idx++]=v*s}B[idx++]=(color<<16&16711680)+(color&65280)+(color>>>16)+(m<<24)};
 for(let group=0;group<3;group++)for(let i=0;i<(group==0?16:26);i++){
 let k=t*(group==0?.116:.077)+group+i*.012,angle=-k-.6;
 let p=[sin(k)*61+sin(i*51)*12+group*15,20+group*32+cos(k*2.1)*6+cos(i*42)*4,-91+cos(k)*44+i%4*1.7-group*92];
 let b=yaw(k+.6),flap=.24+sin(t*8+i*1.25)*(.36+.55*cos(t*.9+i));
 dyn(p,b,.14,.105,.57,0x231e17,1);
 for(let sign of [-1,1]){
 let a=compose(b,roll(sign*flap)),q=add(p,mul(a[0],.27*sign));dyn(q,a,.59,.062,.24,0x201a17,1);
 let top=compose(b,roll(sign*(flap-.51)));dyn(add(add(q,mul(a[0],.27*sign)),mul(top[0],.19*sign)),top,.43,.045,.137,0x221d17,1)
 }
 }
 for(let i=0;i<(opt.light===3?80:470);i++){
 let f=i*36.335;let p=[sin(f)*50+sin(f*4+t*.27)*3+6,11+10*cos(f*3.67-t*.23)+.45*sin(f+t*1.51),-5+cos(i*1.721)*72];
 let s=(.022+.027*(1+sin(3.57*i)))*clamp(Math.hypot(...sub(p,c.eye))/8);
 dyn(p,compose(yaw(t+f),roll(t*1.45+f)),s,s*.44,s*.72,opt.light===2?0x5df7c0:i%6?0xffbc46:0xe25113,15)
 }
 if(!fallsMode())for(let j=0;j<3;j++)for(let i=0;i<88;i++){
 let a=mistSources[j],k=i*32.256,u=(i*.713-t*.71+7000)%1,f=sin(k)*.46*a[3],rot=j==0?-.69:j==1?.92:.54;
 let d=1.11+sin(k*2.37)*.38+.58*(1.-u);
 let pos=[a[0]+f*cos(rot)-d*sin(rot),a[2]*(1.-(1.-u)**2),a[1]+f*sin(rot)+d*cos(rot)];
 dyn(pos,I,.087,.13+.88*(1.-u),.078,0xc2ece9,8)
 }
 if(opt.tide&&opt.foam)spray(t,dyn);
 fans.airCount=0;
 if(opt.grove&&opt.dense&&opt.fall)seedFlight(t,dyn,c.eye,fanMode()?shedFan:null);
 if(fans.airCount){
  G.bindBuffer(G.ARRAY_BUFFER,fans.airBuffer);
  G.bufferSubData(G.ARRAY_BUFFER,0,fans.air,0,13*fans.airCount)
 }
 G.bindBuffer(G.ARRAY_BUFFER,dynBuf);G.bufferData(G.ARRAY_BUFFER,data.subarray(0,idx),G.DYNAMIC_DRAW);dynamicN=idx/13
}
const lights=[
 {sun:[.118,.362,-1],solar:[4.55,2.23,.82],ambient:[.17,.263,.39],skyTop:[.049,.21,.38],horizon:[1.38,.91,.5],fogCol:[.192,.26,.329],haze:.00256,night:0,overcast:0,expGain:1.06},
 {sun:[-.68,.98,-.44],solar:[2.45,2.31,1.82],ambient:[.23,.35,.47],skyTop:[.052,.24,.53],horizon:[1.03,1.27,1.46],fogCol:[.24,.42,.55],haze:.00187,night:0,overcast:.14,expGain:1.03},
 {sun:[.116,.372,-1],solar:[.352,.463,.67],ambient:[.058,.107,.174],skyTop:[.004,.012,.034],horizon:[.065,.16,.276],fogCol:[.046,.108,.193],haze:.0037,night:1,overcast:.12,expGain:1.44},
 {sun:[-.29,.56,-1],solar:[.167,.205,.228],ambient:[.123,.206,.258],skyTop:[.026,.062,.104],horizon:[.251,.415,.496],fogCol:[.136,.257,.305],haze:.0087,night:.47,overcast:1.,expGain:1.43},
 {sun:[.118,.362,-1],solar:[3.75,2.96,1.67],ambient:[.21,.34,.51],skyTop:[.029,.142,.25],horizon:[.51,.626,.73],fogCol:[.148,.227,.302],haze:.0033,night:0,overcast:.51,expGain:1.085}
];
let mirrorLit,lightLit,fastAir,fastLit,fullAir,cheapTAA;
function* bootSteps(){
 yield '描画デバイス';openGL();
 yield '都市の骨組み';makeCity();
 yield '緑地と廃墟';plantCity();rebuildCity();
 yield '歩行空間';buildSolids();
 yield '光と水のシェーダー';
 geo=createProgram(boxesVert,boxesFrag);
 initMoisture();initAerial();initSpillway();
 shadow=createProgram(boxesVert,'void main(){}','#define SHADOW');
 yield '間接光';
 mirrorLit=createProgram(screen,shadeFrag+shadeEnd,'#define MIRROR');
 fastLit=createProgram(screen,shadeFrag+shadeEnd,'#define FAST');
 // Compact launches lock quality 0. Avoid compiling unused full-resolution variants.
 if(!bootProfile.lite)lightLit=createProgram(screen,shadeFrag+shadeEnd);
 yield '空気遠近';
 if(!bootProfile.lite)fullAir=createProgram(screen,airFrag);
 fastAir=createProgram(screen,airFrag,'#define FAST');
 if(!bootProfile.lite)combine=createProgram(screen,taaFrag);
 cheapTAA=createProgram(screen,taaFrag,"#define FAST");blur=createProgram(screen,blurFrag);display=createProgram(screen,postFrag);
 yield '草木と車内';botany=uploadBotany();prepareIvy();prepareInterior();
 yield '構造物と水路';createTextureData(prepareWorks());prepareCanal();
 yield '天候';yield* skySteps();
 yield '水際';initShore();
 yield '樹冠と光の伝播';prepareCanopy();prepareLightFields();
 // Last consumer of craft has run. Release pages before bark, roots and litter.
 yield '都市の細部';uploadDetail();
 yield '樹皮と林床';initArbor();
 yield '葉と枝先';initFans();
 yield '草花と群生';initMeadow();
 yield '街区の転送';upload();
 yield '描画サイズ'
}
function resize(w,h){
 w=Math.max(2,Math.round(w));h=Math.max(2,Math.round(h));
 for(let b of allocation)destroy(b);
 allocation=[];history=0;W=w;H=h;canvas.width=w;canvas.height=h;
 const s=[.365,.53,.7][opt.quality],k=[.25,.38,.5][opt.quality];
 const rgba=[G.RGBA8,G.RGBA8],main=[hdr];
 target={
 geom:fbo(w,h,rgba,true),mirrorG:fbo(w*s,h*s,rgba,true),
 mirror:fbo(w*s,h*s,main,false,G.LINEAR,false,true),light:fbo(w,h,main),
 fog:fbo(w*k,h*k,[hdr],false,G.LINEAR),
 softAir:fbo(w*k,h*k,[hdr],false,G.LINEAR),
 hist:[fbo(w,h,main,false,G.LINEAR),fbo(w,h,main,false,G.LINEAR)],
 halo:[4,4,12,12].map(d=>fbo(w/d,h/d,main,false,G.LINEAR))
 }
}
function bake(sunCam){
 let dims=bootProfile.lite?[1024,768]:[[1536,1536],[3072,3072],[4096,4096]][opt.quality];
 for(let i=0;i<2;i++){
 let size=Math.min(G.getParameter(G.MAX_TEXTURE_SIZE),dims[i]);
 if(cascades[i]?.w!==size){destroy(cascades[i]);cascades[i]=fbo(size,size,[],true,G.LINEAR,true)}
 let lens=i?487:123,c={eye:i?[0,74,-183]:[0,44,-62],tan:[lens,lens],b:sunCam};
 bind(cascades[i]);G.enable(G.DEPTH_TEST);G.clear(G.DEPTH_BUFFER_BIT);use(shadow,{newMeadow:meadowMode(),newFloor:floorRetirement(),newFan:+!!fanMode(),newWood:+!!arborMode(),newFalls:flowMask()[0],fitMask:fitMasks(c,true),formed:+useWorks(),cam:c.b.flat(),eye:c.eye,lens:c.tan});
 drawCity(c,i+1);drawWorks(c,i+1);drawInterior(c,true);drawArbor(c,i+1,false,0);if(!i)drawMeadow(c,0,false,true)
 }
}
function gpass(target,c,mirror,t){
 bind(target);G.enable(G.DEPTH_TEST);G.clear(G.DEPTH_BUFFER_BIT);
 use(c.deck?wetGlass.clip:geo,{newMeadow:meadowMode(),newFloor:floorRetirement(),newFan:+!!fanMode(),newWood:+!!arborMode(),newFalls:flowMask()[0],sole:c.plane,fitMask:fitMasks(c),windField:+leafFeature(4),colonies:+(opt.colonies&&nearFoliage()),replaceNear:+(opt.trained&&opt.grove&&opt.dense&&opt.organic),trained:+opt.trained,formed:+useWorks(),botany,organic:+opt.organic,breeze:opt.breeze*(opt.light===3&&opt.dense&&opt.grove?1.48:1),tideOn:+opt.tide,sprayTime:t,pbrOn:+opt.pbr,walkerEye:walker?[c.eye[0],abs(c.eye[1]),c.eye[2]]:[0,0,0],detailRange:rangeFactor(c),eye:c.eye,cam:c.b.flat(),lens:c.tan,jit:c.jit,mirror:+mirror,windTime:opt.wind?t:-1});drawCity(c,0,mirror);
 if(c.deck){drawInterior(c,false,true);return}
 G.bindVertexArray(dynVAO);G.drawElementsInstanced(G.TRIANGLES,18,G.UNSIGNED_SHORT,0,dynamicN);G.bindVertexArray(null);
 drawWorks(c,0,mirror);drawInterior(c,false,mirror);drawIvy(c,mirror,t);drawSpillway(c,mirror,t);drawShore(c,mirror);drawArbor(c,0,mirror,t);drawFans(c,t,mirror);drawMeadow(c,t,mirror)
}
const pattern=[[.5,.333],[.25,.667],[.75,.111],[.125,.444],[.625,.778],[.375,.222],[.875,.555],[.0625,.889],[.5625,.037],[.3125,.37],[.8125,.704],[.1875,.148],[.6875,.481],[.4375,.815],[.9375,.259],[.031,.593]];
function render(p,look,fov,t){
 let light=lights[opt.light],sun=norm(light.sun),sunCam=basis(mul(sun,-1));
 let key=(meadowMode()&3)+'-'+floorMode()+'-'+(+!!fanMode())+'-'+(!!arborMode())+'-'+flowMask()[0]+'-'+interiorMode()+'-'+(opt.light*10+opt.quality)+'-'+opt.dense+(opt.dense&&opt.grove?'g':'')+(opt.dense&&opt.ruins?'r':'');
 if(key!=shadowKey||meshShadows!==useWorks()){bake(sunCam);meshShadows=useWorks();shadowKey=key;history=0}
 if(opt.gi||opt.indirect)relight(light,sun,opt.dense);
 let l=Math.tan(fov*PI/360),a=W/H,lens=[l*a,l];
 const j=pattern[frameNo%pattern.length],jit=opt.taa&&history?[(j[0]-.49)*2/W,(j[1]-.49)*2/H]:[0,0];
 let c={eye:p,tan:lens,b:basis(norm(sub(look,p))),jit};
 if(walker){
  const tilt=-walker.lean*.014*walkPrefs.motion*.01*(1.-.8*walker.zoom);
  c.b=compose(c.b,roll(tilt));
 }
 submitted=drawnFine=calls=rendered=0;wildlife(t,c);
 let tar=target,g=tar.geom,mg=tar.mirrorG,fast=bootProfile.lite||opt.quality===0;
 advanceCanal(t);
 const power=opt.local?opt.power:0;
 const layer=moistureOptions(c);
 let args={...planShore(c,t),torrent:flowMask(),...aerialPlan(c),drench:layer.drench,fitMask:fitMasks(c),...projectCanopy(c,t,sun),...projectFans(t,sunCam),...carLightOptions(),microOn:+opt.micro,trained:+opt.trained,...light,cellMin:pocket.min,cellExtent:pocket.size.map(s=>s*pocket.step),
 proximity:[opt.amb&&opt.crevice?power:0,opt.spill&&(opt.gi||opt.indirect)?power*opt.gain:0,+useWorks(),opt.lightDebug],organic:+opt.organic,...airParams(t,sun),reliefOn:+(opt.ruins&&opt.dense),tideOn:+opt.tide,foamOn:+opt.foam,causticOn:+opt.caustics,refractOn:+opt.refraction,waveGain:opt.waveGain,
 lichen:+(opt.grove&&opt.dense&&opt.lichen),bedMap:atlas,stateTex:simulation[waterIndex].t[0],pbrOn:+opt.pbr,ageGain:opt.aging&&opt.pbr?opt.patinaGain:0,inspect:opt.inspect,dampness:opt.dampness+(opt.light===4?.54:0),'contacts[0]':waves,cityFlux:fields[0].tex,railFlux:fields[1].tex,giGain:opt.gi||opt.indirect?opt.gain:0,
 giOnly:+opt.indirect,density:+opt.dense,rain:opt.light===3?1:0,sun,sunCam:sunCam.flat(),eye:p,cam:c.b.flat(),lens,jit,phase:opt.taa?frameNo%64:0,tm:t,
 nearSh:cascades[0].z,farSh:cascades[1].z,shStep:cascades.map(s=>1/s.w),noiseMap:noiseTex,voxel:giTex[opt.ruins&&opt.dense?2:1],
 contactOn:+opt.contact,ambientOn:+opt.amb,hasMirror:+opt.reflections,mirrorTex:tar.mirror.t[0],fogOn:+opt.volume,depthTex:g.z,albedo:g.t[0],normTex:g.t[1],res:[W,H],fogTex:tar.fog.t[0]};
 if(opt.reflections){
 const flip=([x,y,z])=>[x,-y,z],ref={...c,eye:flip(c.eye),b:c.b.map(flip)};
 gpass(mg,ref,true,t);
 quad(tar.mirror,mirrorLit,{...args,fitMask:fitMasks(ref),eye:ref.eye,cam:ref.b.flat(),depthTex:mg.z,albedo:mg.t[0],normTex:mg.t[1]})
 if(opt.tide){G.bindTexture(T,tar.mirror.t[0]);G.generateMipmap(T)}
 }
 gpass(g,c,false,t);
 quad(tar.fog,fast?fastAir:fullAir,args);
 if(args.airOn&&opt.volume){
  quad(tar.softAir,cleanAir,{sourceAir:tar.fog.t[0]});
  args.fogTex=tar.softAir.t[0]
 }
 const last=previous||c,dst=tar.hist[frameNo%2],old=tar.hist[1-frameNo%2];
 // Alternate only between this frame's two full-size targets. TAA owns
 // the other history target until the last read of the previous image.
 const scatter=!!(aerial.mode&3),base=scatter?dst:tar.light;
 quad(layer.resolve?(scatter?tar.light:dst):base,fast?fastLit:lightLit,args);
 if(layer.resolve)resolveMoisture(layer,c,t,args,scatter?tar.light:dst,base);
 if(scatter)drawAerial(base,args);
 else drawGrains(base,args);
 let weight=opt.taa?Math.min(.895,history/(history+1)):0;
 if(walker&&previous)weight*=1.-.88*clamp((1-dot(c.b[2],previous.b[2]))*1120);
 quad(dst,fast?cheapTAA:combine,{...args,inputTex:tar.light.t[0],oldTex:old.t[0],lastEye:last.eye,lastCam:last.b.flat(),lastJit:last.jit,lastLens:last.tan,blend:weight});
 if(opt.bloom){
 let tex0=dst.t[0];for(let i=0;i<4;i++){
 let f=tar.halo[i];quad(f,blur,{inputTex:tex0,delta:i%2?[0,1/f.h]:[1/f.w,0],threshold:i?0:.53-light.night*.34});tex0=f.t[0]
 }
 }
 quad(null,display,{...args,inspect:opt.lightDebug?1:opt.inspect,wipe:opt.compare?opt.wipe:0,rawAlbedo:g.t[0],rawNormal:g.t[1],inputTex:dst.t[0],halo:tar.halo[1].t[0],halo2:tar.halo[3].t[0],glow:+opt.bloom,expGain:light.expGain*opt.exposure});
 previous=c;history++;frameNo++
}
