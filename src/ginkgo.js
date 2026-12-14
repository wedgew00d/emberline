// The old tree still seeds the radiance volume. The final two branching
// orders and all the fan leaves are grown from its actual knots.
const fans={groups:[],stats:{},visible:0,calls:0,projections:0,key:null};
function fanMode(){return arborMode()?opt.crown:0}
function fanLevel(){
 const m=fanMode();
 return !m?0:m&2?clamp(opt.leafFill,0,1.5):.5
}
function makeFans(emit){
 const rand=bankRng(730711),cells=new Map();
 const stats={spurs:0,leaves:0,sprays:0,bytes:0,wood:0};
 function group(p){
  const id=p.map(k=>floor(k/11)).join('/');
  if(!cells.has(id))cells.set(id,{wood:boleBatch(),leaves:[]});
  return cells.get(id)
 }
 // Build tapered stems through the real nodes that support the petioles.
 function stem(batch,path,width,w0,w1,colour,slim=false){
  const {vertex,quad}=batch,n=slim?3:5;
  (batch.spans??=[]).push([batch.size,6*n*(path.length-1),slim?2:width<.021?1:0]);
  let right=I[2],last;
  for(let i=0;i<path.length;i++){
   const p=path[i],t=i/(path.length-1);
   const dir=norm(sub(path[i+1]||p,path[i-1]||p));
   if(abs(dot(dir,right))>.985)right=I[0];
   const up=norm(cross(dir,right));right=norm(cross(up,dir));
   const ring=[];
   for(let j=0;j<n;j++){
    const a=TAU*j/n,v=add(mul(right,cos(a)),mul(up,sin(a)));
    ring.push(vertex(add(p,mul(v,width*(1-.78*t))),v,colour,1,t,j/n,mix(w0,w1,t)))
   }
   if(i)for(let j=0;j<n;j++)quad(last[j],last[(j+1)%n],ring[(j+1)%n],ring[j]);
   last=ring
  }
 }
 // Each instance carries an anchored petiole, two scaled leaf axes, and a
 // bud-specific phase. Rank is stratified within a whorl, not across trees.
 function bud(cell,p,dir,flex,size,tone,phase,count){
  const [side,up]=basis(dir),roll0=rand(-PI,PI);
  const tier=rand();
  for(let j=0;j<count;j++){
   const a=roll0+2.4*j+rand(-.28,.28);
   const radial=add(mul(side,cos(a)),mul(up,sin(a)));
   const axis=norm(add(add(radial,mul(dir,rand(.03,1.28))),[0,rand(-.78,.35),0]));
   const across=norm(cross(axis,abs(axis[1])>.91?side:I[1]));
   const tilt=rand(-.96,.96);
   const wing=add(mul(across,cos(tilt)),mul(cross(axis,across),sin(tilt)));
   const L=rand(.66,1.31)*size;
   const colour=clamp(tone+rand(-.23,.22)+.11*axis[1]);
   const rank=1.5*((j+tier)/count);
   cell.leaves.push([...p,...mul(axis,L),...mul(wing,L*rand(.77,1.28)),flex,colour,phase+rand(-2.,2.),rank]);
   stats.leaves++
  }
  stats.spurs++
 }
 function shoot(a,b,tips,size,tone,droop=false){
  const cell=group(b),twig=cell.wood;
  const axis=norm(sub(b,a)),[r,u]=basis(axis);
  const centre=add(mix3(a,b,.54),add(mul(r,rand(-.16,.16)),mul(u,rand(-.12,.16))));
  stem(twig,[a,centre,b],droop?.041:.049,0,.31,0x765037);
  if(!tips.length)return;
  const scale=rand(.88,1.18)*size;
  const lush=rand(.68,1.25),twigTone=clamp(.067+tone*.104+rand(-.18,.14),.10,.89);
  for(const tip of tips){
   const end=droop?tip:add(b,mul(sub(tip,b),1.35));
   const path=[b],dir=norm(sub(end,b)),[side,up]=basis(dir);
   const phase=rand(-PI,PI),spread=rand(.7,1.25),k=rand(.82,1.24);
   const n=clamp(Math.round(rand(4.4,6.4)*lush),3,8);
   const bow=add(mul(side,rand(-.16,.16)),mul(up,rand(-.14,.08)));
   // Unevenly spaced growth along a shoot. Short stalks meet at the node.
   for(let i=1;i<=n;i++){
    let s=i/n,at=s+.09*(1-s);
    let p=add(mix3(b,end,at),mul(bow,sin(at*PI)));
    p=add(p,mul(side,.04*sin(2.4*i+phase)*(1.-s)));
    path.push(p)
   }
   stem(twig,path,.019*k,.31,.91,0x955832,true);
   const offset=rand(-.18,.13);
   for(let i=1;i<=n;i++){
    const h=i/n,weight=mix(.31,.91,h),node=path[i];
    let a=phase+2.39996*i;
    const normal=add(mul(side,cos(a)),mul(up,sin(a)));
    let vec=norm(add(mul(dir,i===n?1.68:.48),normal));
    let p=node,flex=weight;
    if(i<n&&i%2===0){
     p=add(node,mul(vec,rand(.17,.48)*scale));
     flex=weight+.08;
     stem(twig,[node,p],.009,weight,flex,0xa1642a,true)
    }
    const L=clamp(.237*scale,.179,.334)*spread*(1.09-.21*h);
    bud(cell,p,vec,flex,L,twigTone+offset+.14*(h-.5),phase,Math.round(rand(4.1,7.6)*lush))
   }
   stats.sprays++
  }
 }
 for(let {a,b,tips,size,light} of fanGuides)shoot(a,b,tips,size||1,light||2);
 // Small downward extensions from the inner elbows break the continuous
 // edge seen against the sky. Preserve the train sightline below the tree.
 for(const main of archGuides){
  for(let i=0;i<6;i++){
   let knot=main[2+i],axis=norm(sub(main[3+i],main[1+i]));
   let side=norm(cross(axis,I[1])),sign=i%2?1:-1;
   let tip=add(knot,add(mul(side,sign*rand(.81,1.94)),add(mul(axis,rand(.1,.76)),[0,-rand(.29,1.1),0])));
   let ends=[];
   for(let j=0;j<(i===0?2:4);j++){
    let a=2.4*j+rand(-.31,.31);
    ends.push(add(tip,add(mul(side,.77*cos(a)),add(mul(axis,.85*sin(a)),[0,-rand(.22,1.09),0]))))
   }
   shoot(knot,tip,ends,rand(.73,1.06),rand(2.5,4.3),true)
  }
 }
 // Secondary forks hang just below the outer sprays. Vary both length
 // and density to keep distinct skylight windows between limbs.
 for(let i=0;i<fanGuides.length;i++){
  const {a,b,tips,size}=fanGuides[i];
  if(!tips.length||rand()>.60)continue;
  const dir=norm(sub(b,a)),[s,u]=basis(dir),angle=rand(0,TAU);
  const axis=add(mul(s,cos(angle)),mul(u,sin(angle)));
  let to=add(add(a,mul(axis,rand(.48,1.19))),mul(dir,rand(.43,1.25)));
  to[1]-=rand(.53,1.22);
  let ends=[];
  for(let j=0;j<4;j++){
   let t=angle+2.4*j;
   let v=add(mul(dir,cos(t)*.94),mul(axis,sin(t)*.93));
   ends.push(add(add(to,v),[0,rand(-.7,.56),0]))
  }
  shoot(a,to,ends,.88*size,rand(1.6,3.03),true)
 }
 // A long pendant spur over the weir. Its base is the nearest original
 // terminal, so it stays connected when the city seed is rebuilt.
 let root,dist=Infinity;
 for(const g of fanGuides)for(const k of g.tips){
  const b=add(g.b,mul(sub(k,g.b),1.35));
  const d=Math.hypot(...sub(b,[-35.57,28.84,-55.07]));
  if(d<dist){root=b;dist=d}
 }
 const branch=[root,[-36.55,28.067,-55.43],[-37.292,28.272,-55.42],[-37.825,28.262,-55.494],
  [-38.135,28.282,-55.595],[-38.363,28.367,-55.69],[-38.544,28.473,-55.834],[-38.724,28.509,-55.937],
  [-38.887,28.586,-56.078]];
 const w=group(root);
 stem(w.wood,branch,.041,.91,.99,0x894327);
 // Alternate leaf angle around the shoot. Long stems give the foreground
 // fans room to tilt independently against the waterfall.
 const X=norm([.74,0,.675]),Y=norm([-.23,.94,.25]),depth=norm(cross(X,Y));
 for(let [i,angle,L,fold,tone] of [[2,1,.32,.68,.41],[2,-1.6,.32,.74,.67],[3,.61,.41,-.53,.37],[3,1.54,.38,.52,.68],
   [3,-1.14,.34,.69,.54],[4,-2.02,.36,-.21,.74],[4,1.27,.27,-.31,.59],
   [5,1.95,.32,.56,.61],[5,-1.14,.38,.04,.47],[6,.92,.33,-.77,.46],
   [6,-1.55,.34,.37,.76],[7,-2.18,.37,.51,.65],[7,1.67,.38,-.17,.71],
   [8,2.66,.406,.19,.86],[8,-2.88,.445,-.47,.85]]){
  let dir=add(mul(X,cos(angle)),mul(Y,sin(angle)));
  let side=add(mul(X,-sin(angle)),mul(Y,cos(angle)));
  const tilt=rand(-.54,.44);
  dir=add(mul(dir,cos(tilt)),mul(depth,sin(tilt)));
  side=add(mul(side,cos(fold)),mul(cross(side,dir),sin(fold)));
  const flex=mix(.91,.99,i/(branch.length-1));
  const p=add(branch[i],mul(dir,rand(.024,.104)));
  stem(w.wood,[branch[i],p],.008,flex,flex,0x975728,true);
  w.leaves.push([...p,...mul(dir,L),...mul(side,L*.83),flex,tone,rand(-PI,PI),rand(.02,.98)]);
  stats.leaves++
 }
 for(const cell of cells.values()){
  const {v,indices,pos,rad}=cell.wood.flush();
  // Group the indices by thickness. Each LOD draws one prefix of the
  // same buffer and keeps all branch centres and leaf anchors unchanged.
  const order=v.length/7<65536?new Uint16Array(indices.length):new Uint32Array(indices.length);
  const ends=[];let cursor=0;
  for(let i=0;i<3;i++){
   for(const [start,count,k] of cell.wood.spans)if(i===k){
    order.set(indices.subarray(start,start+count),cursor);cursor+=count
   }
   ends.push(cursor)
  }
  if(cursor!==indices.length)throw Error('Branch index range');
  const data=new Float32Array(cell.leaves.sort((a,b)=>a[12]-b[12]).flat());
  stats.bytes+=data.byteLength+v.length/7*20+order.byteLength;
  stats.wood+=indices.length/3;
  emit({v,indices:order,ends,pos,rad:rad+1.,data})
 }
 return {...stats,groups:cells.size}
}
// The two resolutions share the same pivot, notch, leaf length and folded
// wings. The short petiole is modelled in the close mesh.
function fanTemplate(close,small=false){
 const v=[],idx=[],segments=close?20:small?4:6;
 function vertex(x,y,u,t){v.push(x,y,u,t);return v.length/4-1}
 const centre=vertex(0,close?.224:.0,0,0);
 for(let j=0;j<=segments;j++){
  const t=j/segments*2-1,a=t*.97;
  const l=.78*(t===0?.727:1.-.115*t*t-.033*(j%2)+.028*sin(t*16));
  const end=vertex(sin(a)*l,.224+l*cos(a),t,1);
  if(j)idx.push(centre,end-1,end)
 }
 if(close){
  const a=vertex(-.018,0,0,-1),b=vertex(.018,0,0,-1);
  idx.push(a,b,centre)
 }
 return {v:new Float32Array(v),idx:new Uint16Array(idx)}
}
const fanVert=`
layout(location=0) in vec3 pivot;
#ifdef WOOD
 layout(location=1) in vec4 stem;
 layout(location=2) in vec4 dye;
#else
 layout(location=1) in vec3 axis;
 layout(location=2) in vec3 side;
 layout(location=3) in vec3 info;
 layout(location=4) in vec4 blade;
#endif
uniform float breeze,clock;
#ifndef SUN
 out vec3 point,normV,pigment;
 out vec2 uv;
#endif
void main(){
 vec3 p=pivot;
 #ifdef WOOD
 float flex=stem.a;
 #else
 float flex=info.x;
 #endif
 float gust=sin(dot(p,vec3(.31,.12,.24))-clock*1.49)+.42*sin(dot(p,vec3(.72,.17,-.26))-clock*2.33);
 p+=vec3(.159,.041,.055)*gust*breeze*flex;
 #ifdef WOOD
  #ifndef SUN
  pigment=dye.rgb;
  normV=stem.rgb*2.-1.;uv=vec2(0.);
  #endif
 #else
 vec3 n=normalize(cross(side,axis));
 float h=info.z;
 float ripple=sin(blade.z*13.+h);
 float curl=sin(h)*.235+breeze*(.098*sin(clock*4.17+h+p.x*.65)+.109*gust);
 float wave=blade.w>0.?blade.x*blade.x*.32+.025*ripple:0.;
 float L=length(axis);
 p+=side*blade.x+axis*blade.y+n*L*(wave+curl*blade.y*blade.y);
 #ifndef SUN
 normV=n-normalize(side)*(.74*blade.x+.126*ripple)-normalize(axis)*curl*blade.y*2.;
 uv=blade.zw;
 float tint=clamp(info.y+.073*blade.z,.0,1.);
 pigment=mix(vec3(.461,.188,.052),vec3(.984,.534,.077),smoothstep(.03,.64,tint));
 pigment=mix(pigment,vec3(1.,.824,.312),smoothstep(.53,.986,tint));
 #endif
 #endif
 vec3 v=(p-eye)*cam;
 #ifdef SUN
 gl_Position=vec4(v.xy/lens,v.z/48.,1.);
 #else
 gl_Position=vec4(v.xy/lens+jit*v.z,v.z-2.*nearP,v.z);
 point=p;
 #endif
}`;
const fanFrag=`
in vec3 point,normV,pigment;
in vec2 uv;
uniform vec3 eye;
layout(location=0) out vec4 color;
layout(location=1) out vec4 normedge;
void main(){
 vec3 n=normalize(normV);
 if(dot(n,eye-point)<0.)n=-n;
 float thin=.0,tag=0.;
 vec3 al=pigment;
 #ifndef WOOD
 float t=uv.y;
 if(t<.0){al=vec3(.58,.316,.087);}
 else{
  float a=uv.x/max(.01,t);
  float px=max(fwidth(a),fwidth(t));
  float speck=fract(sin(dot(floor(vec2(a*47.,t*64.)),vec2(13.81,43.41)))*413.747);
  float fine=1.-smoothstep(.018,.068,px);
  float scallop=cos(35.*a+sin(9.*a))*cos(65.*a);
  if(t>.971+.029*scallop+(1.-fine)*.057)discard;
  float tear=smoothstep(.94,.99,speck)*fine;
  float vein=pow(.5+.5*cos(a*68.+sin(a*16.)*.78),6.)*(1.-smoothstep(.025,.178,px));
  float rib=.5+.5*cos(18.*a);
  float border=smoothstep(.903,.996,t);
  thin=clamp(.53+.35*t+.106*rib-.43*vein-.214*border,.12,1.);
  al*=.727+.231*t+.088*rib+.143*vein+fine*.12*(speck-.54)-.31*tear;
  al+=vec3(.053,.042,.018)*vein;
  al=mix(al,vec3(.61,.26,.056),border*.33);
  tag=1.+floor(6.*smoothstep(0.,1.,t));
 }
 #endif
 color=vec4(al,(22.+32.*tag)/255.);
 normedge=vec4(n*.5+.5,thin);
}`;
const fanCast=`
out vec4 depth;
void main(){
 float z=gl_FragCoord.z*255.;
 depth=vec4(floor(z)/255.,fract(z),1.,1.);
}`;
// Sun-space depth in layer 10 of the existing weather atlas. Blur the
// depth-test results instead of interpolating across sunlit gaps.
const fanLighting=`
uniform vec3 fanOrigin;
uniform vec2 fanState;
float leafDepth(ivec2 p,float z){
 vec2 rg=texelFetch(boltMap,ivec3(p,10),0).rg;
 float d=z-dot(rg,vec2(96.,96./255.));
 return smoothstep(.044,.16,d);
}
float fanSun(vec3 p){
 if(fanState.y<.5||p.y>56.)return 1.;
 vec3 q=(p-fanOrigin)*sunCam;
 vec2 pos=q.xy/vec2(61.,46.)+.5;
 float margin=min(min(pos.x,pos.y),min(1.-pos.x,1.-pos.y));
 if(margin<.004||q.z< -40.||q.z>47.9)return 1.;
 vec2 cell=pos*vec2(512.,1024.)-.5,f=fract(cell);
 ivec2 b=ivec2(floor(cell));
 float z=q.z+48.;
 float oc=mix(mix(leafDepth(b,z),leafDepth(b+ivec2(1,0),z),f.x),
              mix(leafDepth(b+ivec2(0,1),z),leafDepth(b+ivec2(1),z),f.x),f.y);
 return 1.-.85*oc*smoothstep(.004,.06,margin);
}
vec3 amberLight(vec3 p,vec3 n,vec3 al,vec3 rd,float z,float tip,float thin){
 vec3 base=al*al;
 float sh=shade(p,n)*aperture(p),nl=dot(n,sun);
 float direct=sh*fanSun(p);
 float sky=.57+.43*n.y;
 if(tip<.06)return base*(ambient*(.85+.65*sky)+solar*direct*(.09+.78*max(nl,0.))+.05);
 if(fanState.y<.5)return base*(ambient*(.86+.64*sky)+solar*direct*(.047+.74*max(nl,0.)));
 vec2 path=boughShade(p);
 float facing=sat(dot(rd,sun));
 float back=sat(.42-.58*nl);
 float edge=pow(1.-sat(dot(-rd,n)),3.);
 float ao=sat(1.-.68*path.y);
 float reach=mix(.16,1.,ao);
 float gap=direct*direct*(1.-.88*path.x);
 float hue=.72+.28*tip;
 vec3 upper=ambient*(.30+.54*sky)*(.12+.84*ao);
 vec3 diffuse=base*(upper+solar*gap*(.075+.635*max(nl,0.)));
 // Distinct direct and diffuse transmission terms. Even in the lower
 // crown, skylight is filtered amber by the surrounding layers.
 float scatter=.087+.51*back+.51*pow(facing,5.)+.134*edge;
 vec3 energy=vec3(1.,.657,.24)*solar*(gap*.71+reach*(.027+.062*sh))+
             ambient*vec3(.59,.40,.23)*(.38+sky*.4);
 vec3 glow=energy*mix(base,al,.41)*hue*scatter*(.36+.91*thin);
 float spec=pow(sat(dot(n,normalize(sun-rd))),32.);
 return diffuse+glow+solar*(.031+.054*rain)*spec*gap;
}`;
const fanOrigin=[-24,38,-54];
function initFans(){
 const f=fans;
 f.programs=(bootProfile.direct?['','#define WOOD']:['','#define WOOD','#define SUN','#define SUN\n#define WOOD']).map((flags,i)=>
  createProgram(common+fanVert,i<2?fanFrag:fanCast,flags));
 function buffer(data,slot=G.ARRAY_BUFFER){
  const b=G.createBuffer();G.bindBuffer(slot,b);G.bufferData(slot,data,G.STATIC_DRAW);return b
 }
 function vao(){
  const a=G.createVertexArray();G.bindVertexArray(a);return a
 }
 function attr(i,n,stride,offset,packed=false,div=0){
  G.enableVertexAttribArray(i);
  G.vertexAttribPointer(i,n,packed?G.UNSIGNED_BYTE:G.FLOAT,packed,stride,offset);
  G.vertexAttribDivisor(i,div)
 }
 // Reuse a single fan at each resolution. Density only changes the length
 // of a sorted prefix, never a per-frame vertex buffer allocation.
 const shapes=[0,1,2].map(k=>{
  const {v,idx}=fanTemplate(k===1,k===2);
  const vertices=buffer(v),index=buffer(idx,G.ELEMENT_ARRAY_BUFFER);
  G.bindBuffer(G.ELEMENT_ARRAY_BUFFER,null);
  return {vertices,index,count:idx.length}
 });
 function bladeVAO(blades,{vertices,index,count}){
  const leaf=vao();G.bindBuffer(G.ARRAY_BUFFER,blades);
  for(let i=0;i<4;i++)attr(i,3,52,12*i,false,1);
  G.bindBuffer(G.ARRAY_BUFFER,vertices);attr(4,4,16,0);
  G.bindBuffer(G.ELEMENT_ARRAY_BUFFER,index);
  return {leaf,count}
 }
 // The airborne pass only needs the current pose, never the shadow atlas.
 f.air=new Float32Array(13*475);
 f.airBuffer=G.createBuffer();G.bindBuffer(G.ARRAY_BUFFER,f.airBuffer);
 G.bufferData(G.ARRAY_BUFFER,f.air.byteLength,G.DYNAMIC_DRAW);
 f.flight=bladeVAO(f.airBuffer,shapes[1]);
 f.stats=makeFans(({pos,rad,v,indices,ends,data})=>{
  const words=new Uint32Array(v.buffer);
  for(let src=0,dst=0;src<words.length;src+=7,dst+=5){
   words.copyWithin(dst,src,src+4);words[dst+4]=words[src+6]
  }
  const wood=vao();buffer(words.subarray(0,v.length/7*5));buffer(indices,G.ELEMENT_ARRAY_BUFFER);
  attr(0,3,20,0);attr(1,4,20,12,true);attr(2,4,20,16,true);
  const blades=buffer(data),levels=shapes.map(shape=>bladeVAO(blades,shape));
  const ranks=Float32Array.from({length:data.length/13},(_,i)=>data[i*13+12]);
  f.groups.push({pos,rad,wood,ends,type:indices.BYTES_PER_ELEMENT===2?G.UNSIGNED_SHORT:G.UNSIGNED_INT,levels,ranks})
 });
 G.bindVertexArray(null);G.bindBuffer(G.ARRAY_BUFFER,null)
}
function shedFan(p,rot,s,phase){
 if(s<=.0001)return;
 const i=13*fans.airCount++;
 const a=fans.air;
 for(let j=0;j<3;j++){
  a[i+j]=p[j];a[i+3+j]=rot[0][j]*s*1.24;a[i+6+j]=rot[2][j]*s*1.02
 }
 a[i+9]=0;a[i+10]=.72+.21*sin(phase);a[i+11]=phase
}
function fanCount(ranks,level){
 let l=0,h=ranks.length;
 while(l<h){
  const j=(l+h)>>1;
  if(ranks[j]<level)l=j+1;else h=j
 }
 return l
}
function fanWind(){return opt.wind?opt.breeze*(opt.light===3?1.48:1):0}
function drawFans(c,t,mirror,cast=false){
 const f=fans,main=!cast&&!mirror;
 if(main)f.visible=f.calls=0;
 if(!fanMode())return;
 const [x,y,dir]=c.b,[tx,ty]=c.tan;
 const args={cam:c.b.flat(),eye:c.eye,jit:c.jit,lens:c.tan,breeze:fanWind(),clock:t};
 const level=fanLevel();
 for(let wood=1;wood>=0;wood--){
  use(f.programs[(cast?2:0)+wood],args);
  for(const g of f.groups){
   const d=sub(g.pos,c.eye),r=g.rad,z=dot(d,dir);
   if(!cast&&(z< -r||abs(dot(d,x))>tx*z+r*Math.hypot(1,tx)||abs(dot(d,y))>ty*z+r*Math.hypot(1,ty)))continue;
   if(wood){
    g.tier=cast||!opt.lod?2:screenLevel(g,c,mirror,Math.max(Math.hypot(...d)-r,z-r*.55),.16,4.5,15);
    const count=g.ends[g.tier];if(!count)continue;
    G.bindVertexArray(g.wood);G.drawElements(G.TRIANGLES,count,g.type,0);account(count/3);
   }else{
    const n=fanCount(g.ranks,level);if(!n)continue;
    const fine=!cast&&!mirror&&z<r+(opt.quality?9:4);
    const tier=g.tier===0?0:fine&&g.tier===2?2:1;
    if(main)budget.trees[tier]+=n;
    const shape=g.levels[[2,0,1][tier]];
    G.bindVertexArray(shape.leaf);G.drawElementsInstanced(G.TRIANGLES,shape.count,G.UNSIGNED_SHORT,0,n);account(shape.count*n/3);
    if(main)f.visible+=n
   }
   if(main)f.calls++
  }
 }
 if(!cast&&f.airCount){
  G.bindVertexArray(f.flight.leaf);
  G.drawElementsInstanced(G.TRIANGLES,f.flight.count,G.UNSIGNED_SHORT,0,f.airCount);account(f.flight.count*f.airCount/3);
  if(main)f.calls++
 }
 G.bindVertexArray(null)
}
function projectFans(t,b){
 const f=fans,m=fanMode(),through=!!(m&4)&&canopyStats.available;
 const args={fanState:[+!!m,+through],fanOrigin};
 f.projections=0;
 if(!through)return args;
 // Write a dedicated slice. A stopped camera can orbit the tree without
 // invalidating the projection, and reflected light uses the same frame.
 const key=[opt.light,fanLevel(),fanWind(),fanWind()?t:0].join('/');
 if(f.key===key)return args;
 G.bindFramebuffer(G.FRAMEBUFFER,canopyPass.target);
 G.framebufferTextureLayer(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,boltMap,0,10);
 G.viewport(0,0,512,1024);
 G.enable(G.DEPTH_TEST);G.clear(G.DEPTH_BUFFER_BIT);
 G.clearBufferfv(G.COLOR,0,new Float32Array([1,1,0,1]));
 drawFans({eye:fanOrigin,b,tan:[30.5,23],jit:[0,0]},t,false,true);
 G.bindFramebuffer(G.FRAMEBUFFER,null);
 f.key=key;f.projections=1;
 return args
}
