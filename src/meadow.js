// One record per real plant, taken before meshing. Neither the palette nor
// local offspring consume samples from the city's procedural streams.
const meadow={roots:[],groups:[],stats:{},calls:0,visible:0};
function meadowMode(){return floorMode()?opt.meadow:0}
function registerPlant(base,tip,kind,tuft){
 const root=add(origin,apply(basisM,base)),delta=apply(basisM,sub(tip,base));
 meadow.roots.push({root,delta,kind,tuft})
}

// Each shape is shared across all sites. Units are metres at a 1 m stalk.
// Slots 1..7 in the high bits of material 26 distinguish the soft tissues.
// Fireflies, which have no use for sill height, retain slot zero.
function herbMesh(species,fine,mid=false){
 const raw=[],idx=[];
 const vertex=(p,n,u,v,m,tone=1)=>{
  raw.push(...p,...n,u,v,m,tone);return raw.length/10-1
 };
 function patch(rows,cols,sample){
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
   const k=sample(i/rows,j/cols*2-1);
   if(i&&j)idx.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)
  }
 }
 const spin=(a,r,y,s=0)=>[cos(a)*r-sin(a)*s,y,sin(a)*r+cos(a)*s];
 function twigLine(p,q,w,m=1){
  const axis=norm(sub(q,p)),[a,b]=basis(axis);
  patch(1,fine?4:3,(t,u)=>{
   const n=add(mul(a,cos(u*PI)),mul(b,sin(u*PI)));
   return vertex(add(mix3(p,q,t),mul(n,w*(1-.13*t))),n,u,t,m)
  })
 }
 function oval(center,r,h,m,tone=1,rows=4,cols=8){
  patch(rows,cols,(t,u)=>{
   const y=(t-.5)*PI,d=spin(u*PI,cos(y),sin(y));
   return vertex(add(center,[d[0]*r,d[1]*h,d[2]*r]),d,u,t,m,tone)
  })
 }
 function blade(a,offset,length,reach,w,bend,m=1){
  const curl=.83*sin(a*3.31);
  patch(mid?4:fine?7:3,fine?2:1,(t,u)=>{
   const angle=a+curl*t*.45,width=w*(.045+.955*Math.pow(1-t,.59))*(.57+.68*sin(t*PI));
   const lift=length*t*(1+bend*(1-t))+.34*width*abs(u);
   const p=spin(angle,reach*(.09*t+.91*t*t),offset+lift,width*u);
   const n=norm(spin(angle,-length*(1+bend*(1-2*t)),reach*(.09+1.82*t),-.18*u+.33*t*curl));
   return vertex(p,n,u,t,m,.78+.17*cos(a*2.94))
  })
 }
 if(species===0||species===5){
  // Fans at staggered heights and a lower, broader rosette.
  const low=species===5,N=low?6:fine?8:5;
  for(let j=0;j<N;j++){
   const a=j*2.399+1.3,r=.5+.5*cos(j*7.83+.66);
   blade(a,low?.01:j*.026,low?.135+.18*r:.24+.36*r,low?.18+.13*r:.16+.34*(1-r),
         low?.059:.011+.011*r,low?1.63:.6+(1-r)*2.17,low?7:1)
  }
 }else{
  twigLine([0,0,0],[0,1,0],species===1?.004:.0058);
  if(fine)for(let j=0;j<3;j++)blade(j*2.4,.22+j*.145,.19-j*.032,.145-j*.021,.018,.94);
  if(species===1){
   // A nodding panicle. Every lateral raceme meets the bent rachis.
   const axis=t=>[.225*t*t,1+.36*t-.155*t*t,.073*t];
   const N=fine?9:5;
   for(let j=0;j<N;j++){
    const t=j/N,p=axis(t),q=axis(t+1/N),a=j*2.4;
    twigLine(p,q,.0032,5);
    const end=add(p,spin(a,.081*(1-t*.68),.078-.04*t));
    if(fine)twigLine(p,end,.0015,5);
    for(let k=0;k<(mid?2:fine?3:1);k++){
     const b=mix3(p,end,fine?.18+.35*k:0);
     patch(3,1,(v,u)=>vertex(add(b,spin(a,.036*v,.054*v-.018*v*v,.010*sin(PI*v)*u)),
         spin(a,-.61,.79),u,v,5,.76+.21*cos(j*5.1)));
     if(fine&&!mid)twigLine(add(b,spin(a,.031,.033)),add(b,spin(a,.061,.074)),.0009,5)
    }
   }
  }else if(species===4){
   twigLine([0,1,0],[.042,1.029,0],.005);
   oval([.058,1.012,0],.026,.046,7)
  }else{
   const red=species===2,N=red?6:fine?17:12;
   const size=red?.127:.118;
   // Cup, folded lateral rims and an uneven free edge. Rays hang slightly
   // below the cushion of disk florets on white flowers.
   for(let j=0;j<N;j++){
    const a=TAU*j/N+.053*sin(j*33.4),rise=sin(j*9.19+.34);
    patch(mid?4:fine?6:3,mid?(red?5:2):fine?(red?10:4):2,(t,u)=>{
     const w=red?.077:.0187;
     const s=w*(.13+.87*Math.pow(Math.max(.001,sin(PI*t*(red?.798:.962))),.63));
     const reach=.011+size*t*(.82+.058*rise-(red?.165:.086)*u*u);
     const edge=sin(9*u+1.43*j)*.0034+sin(16*u-j)*.002;
     const h=red?t*(.066+.025*rise)+.024*sin(PI*t)+s*.23*u*u+edge*t:
        .011+.022*sin(PI*t*.97)+t*(.018*rise-.004)+.005*u*u*t;
     const slope=red?.65+.74*cos(PI*t)+.24*rise:.64*cos(3.04*t)-.04+.18*rise;
     return vertex(spin(a,reach,1+h,u*s),norm(spin(a,-slope,1,-.43*u+22*edge)),u,t,red?2:3,.91+.085*rise)
    })
   }
   const y=red?1.032:1.026;
   oval([0,y,0],red?.029:.032,.023,red?6:4,1,fine?6:3,fine?14:8);
   if(fine&&!mid){
    if(red)oval([0,1.055,0],.014,.011,4,.67);
    for(let j=0;j<(red?23:44);j++){
     const a=j*2.4,r=red?.03+.005*sin(5*j):.03*sqrt(j/44);
     const h=red?1.047+.009*sin(j):y+.021*sqrt(1-(r/.032)**2);
     if(red)twigLine(spin(a,.018,1.026),spin(a,r,h),.0015,6);
     oval(spin(a,r,h),.0043,.0049,4,.7+.31*cos(j*3.3),2,4)
    }
   }
  }
 }
 return {data:new Float32Array(raw),indices:new Uint16Array(idx)}
}

function growMeadow(roots,lite=false){
 const groups=new Map(),counts=[0,0,0,0,0,0];
 const frac=x=>x-floor(x);
 function put(kind,mask,x,y,z,h,dx,dz,scale,angle,tint,rank){
  const X=floor(x/3)*3+1.5,Y=floor(y/3)*3+1.5,Z=floor(z/3)*3+1.5;
  const key=[X,Y,Z,kind,mask].join('/');
  if(!groups.has(key))groups.set(key,{pos:[X,Y,Z],kind,mask,items:[]});
  groups.get(key).items.push([x,y,z,h,dx,dz,scale,angle,tint,rank]);counts[kind]++
 }
 for(const {root:[x,y,z],delta:[dx,h,dz],kind,tuft} of roots){
  if(h<.05)continue;
  let k=sin(x*61.38+z*15.757+y*.91)*1588.256;
  const r=()=>frac(k+=.7548776+sin(k*145.12)*35.675);
  const a=r()*TAU,hue=r(),size=(.74+.37*r())*clamp(.52+.53*h,.55,1.1);
  const patch=.5+.24*sin(3.4*x+sin(z*4))+.24*cos(4.4*z-x*.7);
  const stem=kind===1?1.03:1;
  const H=h*stem;
  if(kind)put(kind,kind===1?2:1,x,y,z,H,dx,dz,size,a,hue,0);
  // Continuous shade and height regions instead of a constant offspring count.
  if(!kind||tuft||r()<(lite?.39:.56))
   put(0,2,x,y,z,h*(tuft?.88:1),dx*.31,dz*.31,size,a+.8,hue,0);
  if(kind>=2&&r()<.26+patch*.36){
   const n=1+floor(patch*2.8);
   for(let j=0;j<n;j++){
    const side=a+j*2.4,s=cos(side),c=sin(side);
    const type=j===0?4:j===1?5:kind;
    const rank=.06+1.38*r()*(1.16-.45*patch);
    if(!lite||rank<.98)
     put(type,4,x+.039*s,y,z+.039*c,H*(.58+r()*.37),dx+.13*s,dz+.13*c,
         size*(type===4?1:.7),side,hue*.68+.32*r(),rank)
   }
  }else if(r()<.23+patch*.42){
   const rank=r()*1.45;
   if(!lite||rank<.98)put(5,4,x,y,z,h,0,0,size,a,hue,rank)
  }
 }
 // Instance data is sorted once. Density changes draw a prefix of each batch.
 let bytes=0;
 for(const g of groups.values()){
  g.items.sort((a,b)=>a[9]-b[9]);
  g.data=new Float32Array(g.items.flat());delete g.items;bytes+=g.data.byteLength
 }
 return {groups:Array.from(groups.values()),stats:{roots:roots.length,counts,bytes}}
}

const meadowVert=`
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 desc;
layout(location=3) in vec4 root;
layout(location=4) in vec4 lean;
layout(location=5) in float tintSeed;
uniform float clock,breeze;
out vec3 point,normV;
out vec4 uv;
out vec2 variety;
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 vec3 q=pos,n=normal;
 float h=clamp(pos.y,0.,1.);
 float angle=lean.w;
 // Stalk end, calyx, corolla and anthers all share one moving pivot.
 float wind=sin(clock*1.86+dot(root.xz,vec2(.97,1.27)))+.44*sin(clock*3.42+angle);
 vec2 drift=vec2(.059,.023)*wind*root.w*breeze;
 vec2 arc=lean.xy+drift;
 if(pos.y>.92&&desc.z>1.5){
  q.y-=1.;
  float tilt=.72*sin(angle*3.91)+.13*wind*breeze;
  float open=.89+.26*cos(3.7*angle);
  q.y*=open;n.y/=open;
  q.xy=spin(tilt)*q.xy;n.xy=spin(tilt)*n.xy;
  q*=lean.z;q.y+=root.w;h=1.;
 }else{
  q.xz*=lean.z;q.y*=root.w;
  n.y*=lean.z/root.w;
 }
 q.xz=spin(angle)*q.xz+arc*h;
 n.xz=spin(angle)*n.xz;
 point=q+root.xyz;normV=n;uv=desc;variety=vec2(tintSeed,h);
 vec3 v=(point-eye)*cam;
 #ifdef SHADOW
 gl_Position=vec4(v.xy/lens,v.z/1160.,1.);
 #else
 gl_Position=vec4(v.xy/lens+jit*v.z,v.z-2.*nearP,v.z);
 #endif
}`;
const meadowFrag=`
in vec3 point,normV;
in vec4 uv;
in vec2 variety;
uniform vec3 eye;
layout(location=0) out vec4 color;
layout(location=1) out vec4 normedge;
void main(){
 vec3 n=normalize(normV);
 if(dot(n,eye-point)<0.)n=-n;
 float u=uv.x,t=uv.y,id=uv.z,seed=variety.x;
 float fine=1.-smoothstep(.035,.22,fwidth(u)+fwidth(t));
 float shaft=.5+.5*cos(51.*u+5.*sin(2.*u+t));
 float rib=1.-smoothstep(.02,.16,abs(u));
 float lightness=.24+.76*smoothstep(.04,.85,variety.y);
 vec3 al;
 float transmit=.6;
 if(id<1.5||id>6.5){
  al=mix(vec3(.146,.32,.212),vec3(.432,.536,.167),seed);
  float veins=.044*shaft+.14*rib+.137*smoothstep(.78,1.,abs(u));
  al*=mix(.59,1.05,t)*(.47+.53*lightness)+veins*fine;
  transmit=lightness*(.62-.28*rib);
 }else if(id<3.5){
  float fold=.5+.5*cos(13.*u+sin(4.*t+seed));
  float vein=pow(shaft,5.)*fine;
  float rim=smoothstep(.8,.982,t);
  float base=1.-smoothstep(.14,.43,t-.092*fold+.091*u*u);
  if(id<2.5){
   al=mix(vec3(.784,.084,.055),vec3(.976,.332,.061),seed);
   al=mix(al,vec3(.985,.525,.063),smoothstep(.88,.96,seed));
   al=mix(al,vec3(.166,.041,.042),base);
   al.g+=.064*fold+.086*rim+.077*vein;
  }else al=mix(vec3(.898,.86,.754),vec3(.873,.456,.061),base);
  al*=.82+.12*fold+.081*vein+.064*rim;
  transmit=.34+.33*t+.24*fold-.16*vein;
 }else if(id<4.5){al=vec3(.96,.55,.052);transmit=.24;}
 else if(id<5.5){al=vec3(.75,.573,.285);transmit=.92;}
 else{al=vec3(.149,.072,.087);transmit=.01;}
 color=vec4(al*uv.w,(26.+32.*id)/255.);
 normedge=vec4(n*.5+.5,transmit);
}`;
const meadowLighting=`
vec3 meadowLight(vec3 p,vec3 n,vec3 al,vec3 rd,float slot,float thin){
 float kind=floor(7.*slot+.5);
 bool leaf=kind==1.||kind==7.;
 float occ=shade(p,n)*aperture(p)*fanSun(p);
 float nl=dot(n,sun),back=sat(.31-.69*nl);
 float rim=pow(1.-sat(dot(n,-rd)),3.);
 float glow=pow(sat(dot(sun,rd)),5.);
 float wrap=.11+.56*max(nl,0.);
 vec3 base=al*al;
 vec3 fill=ambient*(.91+.24*n.y)+vec3(.086,.076,.051);
 if(!leaf)fill+=vec3(.13,.085,.079)+ambient*.37;
 float tr=thin*(.106+.41*back+.26*glow+.17*rim);
 if(kind==2.)tr+=thin*(.19+.66*glow);
 if(kind==5.)tr*=.64;
 vec3 warm=leaf?vec3(.96,.94,.42):vec3(1.,.89,.76);
 vec3 response=base*wrap+warm*mix(base,al,.18)*tr;
 vec3 direct=solar*occ*response;
 float gloss=pow(sat(dot(n,normalize(sun-rd))),38.);
 float wax=leaf?.082+.12*rain:.009;
 return base*fill+direct/(1.+direct*(leaf?.49:kind==2.?.44:.84))+solar*gloss*wax*occ;
}`;

function prepareMeadowShadow(){
 meadow.shadow=createProgram(common+meadowVert,'void main(){}','#define SHADOW')
}
function initMeadow(){
 const m=meadow;
 m.shader=createProgram(common+meadowVert,meadowFrag);
 if(!bootProfile.lite&&!bootProfile.direct)prepareMeadowShadow();
 Object.assign(m,growMeadow(m.roots,bootProfile.lite));m.roots.length=0;
 function upload(slot,a){
  let b=G.createBuffer();G.bindBuffer(slot,b);G.bufferData(slot,a,G.STATIC_DRAW);return b
 }
 const models=new Map();
 G.bindVertexArray(null);
 for(const g of m.groups){
  const buf=upload(G.ARRAY_BUFFER,g.data);
  g.n=g.data.length/10;
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v);
  g.ranks=g.mask===4?new Float32Array(g.n):null;
  let size=0;
  const roots=[Infinity,Infinity,Infinity],ends=roots.map(v=>-v);
  for(let j=0;j<g.n;j++){
   const i=j*10,a=g.data;
   if(g.ranks)g.ranks[j]=a[i+9];
   const h=a[i+3],s=a[i+6];
   size=Math.max(size,s);
   for(let axis=0;axis<3;axis++){
    const root=a[i+axis],tip=root+a[i+[4,3,5][axis]];
    roots[axis]=Math.min(roots[axis],root,tip);ends[axis]=Math.max(ends[axis],root,tip);
    const pad=.55*s+(axis===1?.42:.28)*h+.1;
    lo[axis]=Math.min(lo[axis],root-pad,tip-pad);hi[axis]=Math.max(hi[axis],root+pad,tip+pad)
   }
  }
  g.anchor=mix3(roots,ends,.5);g.span=sub(ends,g.anchor);
  g.center=mix3(lo,hi,.5);g.half=sub(hi,g.center);g.width=size*.24;
  delete g.data;
  g.levels=[0,1,2].map(level=>{
   const key=g.kind*3+level;
   const vao=G.createVertexArray();G.bindVertexArray(vao);
   if(!models.has(key)){
    const {data,indices}=herbMesh(g.kind,level>0,level===1);
    m.stats.bytes+=data.byteLength+indices.byteLength;
    models.set(key,[upload(G.ARRAY_BUFFER,data),upload(G.ELEMENT_ARRAY_BUFFER,indices),indices.length])
   }
   const [v,e,count]=models.get(key);
   G.bindBuffer(G.ELEMENT_ARRAY_BUFFER,e);
   for(const [loc,n,offset] of [[0,3,0],[1,3,12],[2,4,24],[3,4,0],[4,4,16],[5,1,32]]){
    G.bindBuffer(G.ARRAY_BUFFER,loc<3?v:buf);
    G.enableVertexAttribArray(loc);G.vertexAttribPointer(loc,n,G.FLOAT,false,40,offset);
    if(loc>=3)G.vertexAttribDivisor(loc,1)
   }
   return {vao,count}
  })
  G.bindVertexArray(null)
 }
}
function drawMeadow(c,t,mirror,shadowPass=false){
 const m=meadow,mask=meadowMode(),main=!shadowPass&&!mirror;
 if(main)m.visible=m.calls=0;
 if(!mask||(shadowPass&&bootProfile.lite))return;
 const [x,y,dir]=c.b,[tx,ty]=c.tan;
 use(shadowPass?m.shadow:m.shader,{eye:c.eye,cam:c.b.flat(),lens:c.tan,jit:c.jit,clock:t,breeze:shadowPass?0:fanWind()});
 for(const g of m.groups){
  if(!(mask&g.mask))continue;
  const d=sub(g.pos,c.eye),z=dot(d,dir),r=4.6,dist=Math.hypot(...d);
  if(shadowPass){
   if(g.mask===4||g.kind===0||dist>153)continue
  }else if(z< -r||abs(dot(d,x))>tx*z+r*(1+tx)||abs(dot(d,y))>ty*z+r*(1+ty)||
       dist>(mirror?29:bootProfile.lite?34:62))continue;
  const fine=main&&dist<(bootProfile.lite?5.6:8.3);
  let level=fine?2:0;
  if(!shadowPass){
   const v=sub(g.center,c.eye);
   if(!insideCell(g.half,v,c,dot(v,dir)))continue;
   if(fine&&opt.lod){
    const d=Math.sqrt(rangeSquared(sub(g.anchor,c.eye),g.span));
    level=d<1.65?2:screenLevel(g,c,false,d+.6,g.width,17,84)
   }
  }
  let n=g.n;
  if(g.mask===4)while(n&&g.ranks[n-1]>opt.bloomFill)n--;
  if(!n)continue;
  if(main)budget.levels[level]+=n;
  const shape=g.levels[level];
  G.bindVertexArray(shape.vao);G.drawElementsInstanced(G.TRIANGLES,shape.count,G.UNSIGNED_SHORT,0,n);account(shape.count*n/3);
  if(main){m.visible+=n;m.calls++}
 }
 G.bindVertexArray(null)
}
