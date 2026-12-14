// The byte in a legacy instance stays available for A/B, radiance probes and
// collisions. The mesher never consumes the city random stream.
const timber={cells:[],contacts:[],stats:{},visible:0,draws:0};
function arborMode(){
 return opt.dense&&opt.grove&&opt.ruins&&opt.organic&&!opt.indirect&&!opt.lightDebug&&!opt.inspect?opt.arbor:0
}
// Indexed sweeps and botanical meshes use the same 28-byte vertex. The two
// UV channels follow the grain. Flex is zero on wood and at every petiole.
function boleBatch(){
 const raw=[],elements=[];
 const lo=[1e6,1e6,1e6],hi=[-1e6,-1e6,-1e6];
 function vertex(p,n,col,kind,u=0,v=0,weight=0){
  const i=raw.length/7;
  for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],p[j]);hi[j]=Math.max(hi[j],p[j])}
  const pack=x=>Math.round(clamp(x*.5+.5)*255);
  raw.push(...p,pack(n[0])|pack(n[1])<<8|pack(n[2])<<16|Math.round(255*clamp(weight))<<24,
    u,v,(col>>16)|col&65280|(col&255)<<16|kind<<24);
  return i
 }
 function tri(i,j,k){elements.push(i,j,k)}
 function quad(i,j,k,l){elements.push(i,j,k,i,k,l)}
 function flush(){
  if(!elements.length)return null;
  const v=new Float32Array(raw),u=new Uint32Array(v.buffer);
  for(let i=0;i<raw.length;i+=7){u[i+3]=raw[i+3];u[i+6]=raw[i+6]}
  return {v,indices:new Uint32Array(elements),pos:mix3(lo,hi,.5),rad:.5*Math.hypot(...sub(hi,lo))+.15}
 }
 return {vertex,tri,quad,flush,get size(){return elements.length}}
}
function grainCurve(pts,x){
 const n=pts.length-1,j=Math.min(n-1,floor(clamp(x)*n)),t=x*n-j;
 const a=pts[j],b=pts[j+1],u=sub(b,pts[j-1]||a),v=sub(pts[j+2]||b,a);
 return add(mix3(a,b,t*t*(3-2*t)),mul(sub(mul(u,1-t),mul(v,t)),.46*t*(1-t)))
}
// Parallel transport along each centreline prevents a texture flip at bends.
// The same radial profile locates the tree hollow, bark scales and plants.
function growAxis(mesh,pts,a,b,steps,sides,seed,profile='limb',contacts=null){
 const r=bankRng(seed),phase=r(0,TAU),offset=r(0,1);
 const trunk=profile==='bole',pier=profile==='wall',small=profile==='strand',city=profile==='street';
 const frames=[],rings=[],{vertex,quad,tri}=mesh;
 const flutes=trunk?9:pier?5:a>.4?6:3;
 const turns=Math.max(1,Math.round(TAU*a/1.85)),hue=tint(trunk?0x967058:pier?0x8a6646:city?0x745441:0x835f47,r(.88,1.13));
 let up=I[2],length=0;
 for(let j=0;j<=steps;j++){
  const t=j/steps,p=grainCurve(pts,t);
  const T=norm(sub(grainCurve(pts,Math.min(1,t+.009)),grainCurve(pts,Math.max(0,t-.009))));
  if(abs(dot(up,T))>.98)up=I[0];
  const V=norm(cross(T,up)),U=norm(cross(V,T));up=U;
  if(j){
   let prev=frames[j-1].p;
   length+=Math.hypot(...sub(p,prev));
   if(contacts&&p[1]<=0&&prev[1]>0){
    let o=mix3(prev,p,prev[1]/(prev[1]-p[1]));
    contacts.push([o[0],o[2],Math.atan2(T[2],T[0]),b*1.36+.02,b+.012,clamp(b*6,.21,.81)])
   }
  }
  const curve=pier?.82*t+.18*t*t:small?t:t**.84;
  let size=mix(a,b,curve)*(1+.051*sin(10*t+phase)+.023*sin(25*t+phase));
  if(!small)size*=1+(trunk?.18:city?.32:.16)*Math.exp(-t*12);
  if(pier)size*=1+.46*Math.exp(-(((p[1]-1.16)/1.07)**2));
  frames.push({p,T,U,V,size,length,t})
 }
 function section(j,angle){
  const {p,T,U,V,size,length:h,t}=frames[j];
  const sweep=angle+phase+.235*sin(t*6+phase)+.098*sin(t*12.74+phase)+t*.36;
  const ripple=sin(flutes*sweep)+.51*sin((flutes+3)*sweep+3.1*t)+.21*sin(19*sweep+.73*h);
  const furrow=1-Math.pow(.5+.5*sin(flutes*sweep-.34),.42);
  let radius=size*(1+(small?.044:.108)*ripple-(small?.02:.115)*furrow+.037*sin(angle*2+phase));
  let light=.93+.107*ripple-.16*furrow;
  let barkUV=angle/TAU*turns+.06*sin(.92*h+phase)+.10*t;
  if(trunk){
   // A deeply recessed wound in the lee of the fork. The ridges part and
   // rejoin around a raised lip; the inset is part of the closed surface.
   let dx=Math.atan2(sin(angle-.39),cos(angle-.39))+.052*sin(2.6*p[1]);
   let dy=(p[1]-24.09)/1.28;
   let d=Math.hypot(dx/.365,dy);
   let lip=Math.exp(-((d-1)**2)*13),inside=clamp((.96-d)*2.36);
   radius+=.211*lip-1.02*inside;
   light*=1-.82*inside+.13*lip;
   barkUV+=dx*.88*Math.exp(-d*d*.84)
  }
  const radial=add(mul(U,cos(angle)),mul(V,sin(angle)));
  const point=add(p,mul(radial,radius));
  return {point,radial,light,barkUV,h}
 }
 function anchor(f,theta){
  const j=clamp(Math.round(f*steps),0,steps),a=section(j,theta);
  return {...a,axis:frames[j].T,side:norm(cross(frames[j].T,a.radial)),radius:frames[j].size}
 }
 for(let j=0;j<=steps;j++){
  let ring=[];
  for(let i=0;i<sides;i++)ring.push(section(j,TAU*i/sides));
  rings.push(ring)
 }
 const base=[];
 for(let j=0;j<=steps;j++){
  let row=[];
  for(let i=0;i<=sides;i++){
   const k=i%sides,R=rings[j],g=R[k];
   let x=sub(R[(k+1)%sides].point,R[(k+sides-1)%sides].point);
   let y=sub(rings[Math.min(steps,j+1)][k].point,rings[Math.max(0,j-1)][k].point);
   const n=norm(add(norm(cross(x,y)),mul(g.radial,.24)));
   row.push(vertex(g.point,n,tint(hue,g.light),small?2:1,g.barkUV+(i===sides?turns:0),offset+g.h*.46));
   if(i&&j)quad(base[j-1][i-1],base[j-1][i],row[i],row[i-1])
  }
  base.push(row)
 }
 for(const j of [0,steps]){
  const k=vertex(frames[j].p,mul(frames[j].T,j?1:-1),tint(hue,.54),small?2:1);
  for(let i=0;i<sides;i++)tri(k,base[j][i+!!j],base[j][i+!j])
 }
 // Barycentric lookup on the very triangles we draw. A layer of loose,
 // raised bark can then bridge several rings without hovering over them.
 anchor.surface=(f,a)=>{
  let v=clamp(f,.001,.999)*steps,j=floor(v),u=(a/TAU-floor(a/TAU))*sides,i=floor(u);
  let x=u-i,y=v-j,k=(i+1)%sides;
  const A=rings[j][i],C=rings[j+1][k],B=x>y?rings[j][k]:rings[j+1][i];
  const pt=add(mul(A.point,1-Math.max(x,y)),add(mul(B.point,abs(x-y)),mul(C.point,Math.min(x,y))));
  return [pt,A.radial,A.light];
 };
 anchor.metres=length;
 return anchor
}
// Use the surviving beams after the structural edition has split. Only
// actual tree beams have these colours. The wooden ties stay on the track.
function collectStreetTrees(){
 const out=new Map();
 for(const b of bins.values())if(b.edition!==1)for(let i=0;i<b.items.length;i+=14){
  const a=b.items;
  if(a[i+13]!==TRUNK||a[i+12]!==0x443323&&a[i+12]!==0x513623)continue;
  const p=a.slice(i,i+3),y=a.slice(i+6,i+9),radius=Math.hypot(...a.slice(i+3,i+6))*.55;
  if(Math.hypot(p[0],p[2]+49)>158)continue;
  (b.tree??=new Set()).add(i);
  const key=floor(p[0]/32)+100*floor(p[2]/32);
  if(!out.has(key))out.set(key,[]);
  out.get(key).push({p,y,radius,main:a[i+12]===0x443323})
 }
 return out
}
function barkPlates(mesh,at,key,count,pier){
 const r=bankRng(291871+key),{vertex,quad}=mesh;
 for(let i=0;i<count;i++){
  const f=pier?r(.61,.941):r(.021,.922),a=r(-PI,PI);
  const site=at(f,a),rad=site.radius,L=clamp(rad*.49,.12,.43);
  const group=r(2.1,6.3),hue=tint(0x937650,r(.68,1.24));
  for(let j=0;j<group;j++){
   let size=L*r(.33,.97),y=f+r(-1,1)*L/at.metres,x=a+r(-.45,.45)*L/rad;
   let twist=r(-.26,.23)*size/rad,raise=size*r(.029,.081);
   let width=size*r(.12,.36)/rad,h=size/at.metres;
   const col=tint(hue,r(.78,1.25));
   let last;
   for(let u=0;u<=4;u++){
    let t=u/4,w=[.31,.76,1,.85,.58][u]*r(.78,1.16);
    let row=[];
    for(let d=-1;d<=1;d++){
     let [q,n,lit]=at.surface(y+(t-.5+r(-.092,.092))*h,x+twist*t+width*w*d*.5);
     const lift=raise*((1-t)*.87+(d===0?.31:-.23));
     let N=norm(add(n,add(mul(site.side,d*.28),mul(site.axis,(u===0?-.45:.12)))));
     let shade=(u===0?1.27:u===4?.51:d===0?1:.74)*lit;
     row.push(vertex(add(q,mul(n,lift)),N,tint(col,shade),6,x+d*.031,y*14+t*.13))
    }
    if(last)for(let k=0;k<2;k++)quad(last[k],last[k+1],row[k+1],row[k]);
    last=row
   }
  }
 }
}
// A periodic height tile. Bend the cell boundaries first, then differentiate
// the result. Mipmaps filter both the crevices and their normals at distance.
function corkTile(N=512){
 const rand=bankRng(221078),hash=new Float32Array(256*256);
 for(let i=0;i<hash.length;i++)hash[i]=rand();
 const height=new Float32Array(N*N),pixels=new Uint8Array(4*N*N);
 function value(u,v,w,h){
  const x=u*w,y=v*h,i=floor(x),j=floor(y),a=i&(w-1),b=(i+1)&(w-1),c=(j&(h-1))*256,d=((j+1)&(h-1))*256;
  let s=x-i,t=y-j;s=s*s*(3-2*s);t=t*t*(3-2*t);
  return mix(mix(hash[a+c],hash[b+c],s),mix(hash[a+d],hash[b+d],s),t)
 }
 function fissure(u,v,w,h){
  const x=u*w,y=v*h,i=floor(x),j=floor(y);
  let first=8,next=8,id=0;
  for(let k=j-1;k<=j+1;k++)for(let l=i-1;l<=i+1;l++){
   const q=(l&(w-1))+((k&(h-1))<<8);
   let a=x-l-.06-.88*hash[q],b=y-k-.06-.88*hash[q^49203],d=a*a+b*b;
   if(d<first){next=first;first=d;id=q}
   else if(d<next)next=d
  }
  let edge=sqrt(next)-sqrt(first);
  return (1-.57*Math.exp(-23*edge)-.24*Math.exp(-5*edge))*(.72+.41*hash[id^5271])
 }
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const k=i+j*N,x=i/N,y=j/N,grain=rand();
  let fine=value(x,y,128,128);
  let u=x+.076*value(x,y,4,4)+.026*value(x,y,16,8)+.008*value(x,y,32,32)+.005*fine+.0019*grain;
  let v=y+.085*value(x+.393,y,8,4)+.018*value(y,x,32,16)+.007*value(y,x,128,64)+.003*grain;
  let big=fissure(u,v,16,8),small=fissure(u+1/32,v,32,8);
  let channel=value(u,v,32,4),fibres=value(u,v,128,16);
  let h=.43*big+.27*small+.22*channel+.15*fibres+.079*grain+.08*fine-.197;
  height[k]=clamp(h);
  pixels[4*k+3]=255*(.51*value(x+.2,y,4,4)+.25*value(u,v,16,8)+.13*fine+.11*grain)
 }
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  let k=i+j*N;
  let dx=height[j*N+(i+1)%N]-height[j*N+(i+N-1)%N],dy=height[(j+1)%N*N+i]-height[(j+N-1)%N*N+i];
  pixels[4*k]=255*clamp(.5-1.54*dx);pixels[4*k+1]=255*clamp(.5-1.67*dy);pixels[4*k+2]=255*height[k]
 }
 return pixels
}

const treeVert=`
layout(location=0) in vec3 aPoint;
layout(location=1) in vec4 aNormal;
layout(location=2) in vec2 aUV;
layout(location=3) in vec4 aPigment;
#ifndef SHADOW
uniform float breeze,clock;
out vec3 point,normalV,paint;
out vec2 barkUV;
flat out float kind;
#endif
void main(){
 vec3 p=aPoint;
 #ifdef SHADOW
 vec3 v=(p-eye)*cam;
 gl_Position=vec4(v.xy/lens,v.z/1160.,1.);
 #else
 float gust=sin(clock*1.41+dot(p,vec3(.26,.14,.28)))+.38*sin(clock*3.48+p.x*1.48-p.z*1.05);
 p+=aNormal.w*breeze*vec3(.043,.014,.021)*gust;
 vec3 v=(p-eye)*cam;
 gl_Position=vec4(v.xy/lens+jit*v.z,v.z-2.*nearP,v.z);
 point=p;normalV=aNormal.xyz*2.-1.;paint=aPigment.xyz;barkUV=aUV;
 kind=floor(aPigment.a*255.+.5);
 #endif
}`;
const treeFrag=`
in vec3 point,normalV,paint;
in vec2 barkUV;
flat in float kind;
uniform float mirror,grainOn,colony,floorDetail;
uniform sampler2D cork;
uniform vec3 eye;
layout(location=0) out vec4 color;
layout(location=1) out vec4 normedge;
void main(){
 if(mirror>.5&&point.y<0.)discard;
 vec3 n=normalize(normalV);
 vec3 al=paint;
 float pore=.52;
 if(kind<=2.&&grainOn>.5){
  vec3 dp=dFdx(point),dq=dFdy(point);
  vec2 dx=dFdx(barkUV),dy=dFdy(barkUV);
  float dir=sign(dx.x*dy.y-dx.y*dy.x);
  vec3 a=dp*dy.y-dq*dx.y,b=dq*dx.x-dp*dy.x;
  vec3 tangent=dir*a/max(length(a),1.e-8),axis=dir*b/max(length(b),1.e-8);
  vec4 c=texture(cork,barkUV,-.36);
  vec2 detail=barkUV*vec2(3.,4.)+vec2(.37,.024);
  vec4 f=texture(cork,detail,-.54);
  vec4 fine=texture(cork,barkUV*vec2(8.,11.)+.37,-.74);
  vec2 s=(c.rg-.5)*1.16+(f.rg-.5)*1.01+(fine.rg-.5)*.8;
  n=normalize(n+tangent*s.x+axis*s.y);
  pore=clamp(.72*c.b+.28*f.b,0.,1.);
  float relief=.83+1.56*(c.b-.56)+1.49*(f.b-.55)+1.38*(fine.b-.54);
  float split=smoothstep(.24,.54,c.b)*smoothstep(.25,.51,f.b);
  al=mix(al*.45,al*(.69+.54*c.a),split);
  al*=clamp(relief,.32,1.56)*vec3(.88,.9,.92);
  float calyx=.43*c.a+.31*f.a+.26*fine.a;
  vec3 muted=vec3(.64,.614,.545)*(.39+.89*pore);
  al=mix(al,muted,.45*smoothstep(.51,.73,calyx));
  if(colony>.0){
   vec2 soil=vec2(.23*point.x+.17*point.z,.23*point.y);
   float shade=texture(cork,soil+vec2(.13,.51)).a;
   float lawn=.58*shade+.32*c.a+.14*f.a+.08*fine.a+.087*n.y+.106*(.57-pore);
   float moss=smoothstep(.562,.641,lawn+(colony-1.)*.14)*min(1.,colony*3.);
   float fleck=smoothstep(.609,.649,calyx+.35*(fine.b-.53));
   al=mix(al,vec3(.42,.485,.165)*(.16+.61*pore+.86*(fine.a-.34)+.69*(f.b-.45)),moss);
   al=mix(al,vec3(.59,.619,.47)*(.55+.7*f.b),fleck*.65*min(1.,colony*3.));
   pore=mix(pore,.26,moss);
  }
  al*=.81+.19*smoothstep(.03,.72,point.y);
 }else if(kind==7.){
  // Signed distance to the rib, either polar or linear.
  vec2 uv=barkUV;
  bool fan=uv.x<2.;
  if(!fan)uv.x-=4.;
  float u=abs(uv.x),v=uv.y;
  // Angular ridges converge at the petiole. Taper their contrast with
  // pixel footprint so tiny fans keep a stable silhouette in motion.
  float rib=floorDetail>.5?u/max(.14,v):u;
  float vein=fan?rib*14.+.3*sin(5.*v+rib*2.):(v-.29*u)*8.;
  float line=1.-smoothstep(.02,.14+fwidth(vein),abs(fract(vein+.5)-.5));
  vec4 freckles=texture(cork,uv*vec2(.24,.72)+point.xz*.65,-.3);
  float bruise=smoothstep(.58,.71,freckles.a+.11*freckles.b);
  al*=mix(vec3(.87,.83,.74),vec3(1.09,1.08,.97),v);
  al*=mix(vec3(1.),vec3(.52,.29,.18),bruise*.81);
  al*=.9+.22*freckles.b+.17*line*(1.-smoothstep(.28,1.4,fwidth(vein)));
  al*=1.+.21*(1.-smoothstep(.01,.078,u));
  if(floorDetail>.5){
   vec4 pits=texture(cork,point.xz*5.9+vec2(.17,.94));
   al*=.96+.51*(pits.a-.41)+.51*(pits.b-.52);
   al*=mix(vec3(1.),vec3(.63,.38,.19),smoothstep(.64,.79,freckles.a+.37*pits.a));
   float tip=fan?smoothstep(.78,1.02,v+.12*u):smoothstep(.75,1.,u);
   al*=1.+.11*tip;
   n=normalize(n+.24*vec3(pits.r-.5,0.,pits.g-.5));
  }
  pore=freckles.b;
  if(dot(n,eye-point)<0.)n=-n;
  n=normalize(n+vec3(freckles.r-.5,0.,freckles.g-.5)*.38);
 }else if(kind==8.){
  vec4 q=texture(cork,barkUV*.44+point.xz*.18);
  float r=length(barkUV+vec2(.074,-.045)),a=atan(barkUV.y,barkUV.x+.0001);
  float ring=(r+.047*(q.a-.4)+.013*sin(5.*a+r*6.))*19.;
  float crack=abs(fract(a*1.75070437+.023*sin(13.*r)+.09*q.a)-.5);
  float split=(1.-smoothstep(.004,.033,crack))*smoothstep(.22+.21*sin(9.*a),.6,r);
  al*=clamp(.94+.9*(q.b-.5)-.34*pow(.5+.5*cos(6.283*ring),5.)*(1.-smoothstep(.28,.7,fwidth(ring)))-split*.79,.11,1.32);
  n=normalize(n+.38*vec3(q.r-.5,q.g-.5,.0));pore=q.b;
 }else if(kind==9.||kind==12.){
  vec2 uv=point.xz+vec2(.28,.34)*point.y;
  vec4 a=texture(cork,uv*.83),b=texture(cork,uv.yx*4.34);
  al*=clamp(.88+1.31*(a.b-.5)+1.58*(b.b-.5)+.83*(a.a-.48),.33,1.46);
  n=normalize(n+vec3(a.r+b.g-1.,.12,a.g+b.r-1.)*.76);
  if(floorDetail>.5){
   vec4 grit=texture(cork,uv*2.93+vec2(.57,.13),-.65);
   float lobe=.41*a.a+.58*b.a+.35*grit.b;
   al*=clamp(.92+1.84*(grit.b-.49)+.81*(lobe-.55),.42,1.39);
   if(kind==12.){
    al*=vec3(.82,.89,.93);
    al=mix(al,al*vec3(.59,.62,.74),smoothstep(.48,.57,1.-lobe));
   }
  }
 }else if(kind==10.){
  float gill=pow(.5+.5*cos(barkUV.x*138.23),3.);
  al*=.93+.15*gill+.19*smoothstep(.62,.8,barkUV.y);
  if(floorDetail>.5){
   vec4 stain=texture(cork,barkUV*vec2(.8,.45));
   float brim=1.-smoothstep(.001,.069,abs(barkUV.y-.5));
   al*=.88+.36*stain.a;
   al+=vec3(.17,.13,.06)*brim;
   al+=vec3(.245,.22,.17)*pow(max(0.,dot(n,normalize(normalize(eye-point)+vec3(-.65,.88,-.35)))),38.);
  }
  if(dot(n,eye-point)<0.)n=-n;
 }else if(kind==11.&&floorDetail>.5){
  // Waxy clover with a pale chevron, side veins and dew along its crease.
  vec2 uv=barkUV;
  float x=abs(uv.x),t=uv.y;
  float band=abs(t-.53-.35*x);
  vec4 cells=texture(cork,uv*.13+point.xz*.72,-.32);
  float rib=pow(max(0.,cos((t-x*.56)*48.)),6.);
  al*=.58+.34*t+.28*cells.a+.066*rib;
  al+=vec3(.104,.12,.046)*(1.-smoothstep(.015,.11,band));
  al+=vec3(.11,.142,.03)*(1.-smoothstep(.006,.038,x));
  n=normalize(n+.36*vec3(cells.r-.5,0.,cells.g-.5));
  if(dot(n,eye-point)<0.)n=-n;
 }else if(kind==6.){
  vec4 fleck=texture(cork,barkUV);
  al*=clamp(.67+1.57*(fleck.b-.46),.3,1.33);
  pore=fleck.b;
  n=normalize(n+vec3(fleck.r-.5,.01,fleck.g-.5)*.48);
 }else if(kind==3.){
  vec4 q=texture(cork,barkUV);
  al*=.58+.92*q.b;
  n=normalize(n+vec3(q.r-.5,.14,q.g-.5));
 }else if(kind>=4.){
  if(dot(n,eye-point)<0.)n=-n;
  if(kind==4.||kind==11.){
   float mid=abs(barkUV.x);
   al*=.73+.33*barkUV.y+.26*(1.-smoothstep(.02,.095,mid));
   al+=vec3(.047,.062,.016)*pow(max(0.,cos(41.*barkUV.y-6.*mid)),12.);
  }
 }
 float tag=kind==8.?1.:(kind==9.||kind==12.)?3.:kind==10.?5.:kind==11.?4.:kind;
 color=vec4(al,(21.+tag*32.)/255.);
 normedge=vec4(n*.5+.5,pore);
}`;
// Code 21 with zero high bits still belongs to the shoreline pass.
const treeLighting=`
vec3 treeLight(vec3 p,vec3 n,vec3 al,vec3 rd,float z,float tag,float pore){
 float species=floor(tag*7.+.5);
 float nv=sat(dot(n,-rd)),nl=sat(dot(n,sun)),rim=pow(1.-nv,3.);
 float vis=shade(p,n)*aperture(p)*fanSun(p);
 float sky=sat(.57+n.y*.43);
 float ao=1.;
 #ifndef MIRROR
 if(ambientOn>.5&&z<90.)ao=ssao(p-eye,n,z);
 #endif
 float warm=1.-night;
 vec3 indirect=giGain>.0?bounceLight(p,n,ao,vis,25):vec3(0.);
 vec3 diffuse=ambient*vec3(1.34,1.04,.9)*(.58+.64*sky)*ao+indirect;
 diffuse+=solar*vis*(.054+.86*nl);
 diffuse+=vec3(.108,.074,.039)*ao*warm;
 float wet=max(rain*.92,1.-smoothstep(.1,1.02,p.y));
 vec3 light=al*al*diffuse;
 if(species<=2.||species==6.){
  float edge=smoothstep(.35,.78,pore);
  vec3 halfV=normalize(sun-rd);
  float spec=pow(sat(dot(n,halfV)),mix(16.,79.,wet));
  light*=.84-.34*wet;
  float ambientRidge=pow(sat(dot(n,normalize(vec3(-.46,.85,.18)-rd))),6.);
  light+=vec3(.057,.062,.069)*edge*ao*ambientRidge*warm;
  light+=vec3(.071,.075,.085)*pow(1.-nv,4.)*warm*edge*ao;
  light+=(.013+.066*wet)*edge*vis*spec*solar;
  light+=ambient*(.012+.097*wet)*rim*edge*ao;
  light+=vec3(.185,.114,.057)*rim*edge*warm*sat(dot(rd,sun)+.34);
 }else if(species==7.){
  float gloss=pow(sat(dot(n,normalize(sun-rd))),mix(24.,84.,wet));
  float transmit=pow(sat(dot(rd,sun)),3.)*sat(.32-dot(n,sun));
  light*=(.78-.16*wet)*(.58+.42*ao);
  light+=al*al*(ambient*.34*ao+vec3(.16,.088,.023)*warm*ao+solar*vis*transmit*.49);
  light+=solar*vis*gloss*(.019+.095*wet)*pore+ambient*rim*ao*(.062+.15*wet);
 }else if(species==4.){
  float back=pow(sat(dot(sun,rd)),3.);
  light+=al*al*(ambient*.38+solar*vec3(.96,.88,.34)*(.16+.34*vis)*back+.032);
  light+=.041*vis*solar*pow(sat(dot(n,normalize(sun-rd))),26.);
 }else if(species==5.)light+=al*al*vec3(.21,.125,.036)*warm;
 return light;
}`;
// A frond is a bowed rachis with paired leaflets. The centre fold catches
// the sky; joint weights match on stems and leaves under the wind field.
function colonize(mesh,seed){
 const r=bankRng(seed),{vertex,tri,quad}=mesh;
 const up=I[1],vtx=(p,n,c,u,v,w)=>vertex(p,n,c,4,u,v,w);
 function rod(a,b,width,green,w=0,k=0){
  const axis=norm(sub(b,a)),x=norm(cross(axis,abs(axis[1])>.9?I[0]:up)),y=cross(axis,x);
  let last;
  for(let i=0;i<=3;i++){
   const n=add(mul(x,cos(TAU*i/3)),mul(y,sin(TAU*i/3)));
   const pair=[vtx(add(a,mul(n,width)),n,green,-1,0,w),vtx(add(b,mul(n,width*.78)),n,green,1,0,k)];
   if(i)quad(last[0],last[1],pair[1],pair[0]);
   last=pair
  }
 }
 function leaf(p,along,across,color,w,heart=false){
  const t=norm(along),n=norm(cross(t,across)),s=norm(across);
  let mid=vtx(p,n,color,0,0,w),l=mid,right=mid;
  let widths=heart?[1,.85,.58,.26]:[.91,.68];
  for(let i=0;i<widths.length;i++){
   let f=(i+1)/(widths.length+1),d=widths[i];
   const apex=add(add(p,mul(along,f)),mul(n,Math.hypot(...along)*sin(f*PI)*.085));
   let side=add(add(apex,mul(n,-Math.hypot(...across)*d*.23)),mul(along,i===0&&heart?-.24:-.054));
   let a=vtx(sub(side,mul(across,d)),norm(sub(n,mul(s,.42))),color,-d,f,w+f*.074);
   let b=vtx(add(side,mul(across,d)),norm(add(n,mul(s,.38))),color,d,f,w+f*.074);
   let c=vtx(apex,n,tint(color,1.11),0,f,w+f*.074);
   if(i){quad(l,a,c,mid);quad(mid,c,b,right)}else{tri(mid,a,c);tri(mid,c,b)}
   l=a;right=b;mid=c
  }
  let tip=vtx(add(p,along),n,tint(color,1.09),0,1,w+.095);
  tri(l,tip,mid);tri(mid,tip,right)
 }
 function fern(site,size,count){
  const p=sub(site.point,mul(site.radial,.028)),out=norm([site.radial[0],0,site.radial[2]]),side=cross(up,out);
  for(let i=0;i<count;i++){
   let a=(i/(count-1)-.5)*2.67+r(-.23,.23),d=add(mul(out,cos(a)),mul(side,sin(a)));
   let h=r(.61,1.11),L=size*r(.62,1.24),lean=r(.48,1.02),bend=r(.21,.69);
   const at=f=>add(p,add(mul(d,L*f*lean),mul(up,L*(h*f-bend*f*f*1.76))));
   let countTips=L>.58?12:8,s=cross(up,d);
   let col=tint(r()<.4?0x819736:0x7a9e3d,r(.71,1.08));
   for(let j=0;j<countTips;j++){
    let f=j/countTips,g=(j+1)/countTips,q=at(f),e=at(g);
    rod(q,e,L*(.008-.004*f),0x9a9439,f*f*.57,g*g*.57);
    if(!j)continue;
    let broad=sin(f**.85*PI)**.7*L*.193;
    for(let k of [-1,1]){
     let v=add(mul(s,k*broad*r(.79,1.13)),add(mul(sub(e,q),.88),mul(up,r(-.25,.39)*broad)));
     leaf(q,v,mul(norm(sub(e,q)),k*broad*.21),tint(col,r(.76,1.11)*(.65+.6*f)),f*f*.57)
    }
   }
  }
 }
 function creeper(site,L){
  const down=[0,-1,0],side=norm(cross(down,site.radial)),seed=r(0,6);
  const at=t=>add(add(site.point,mul(down,t*L)),add(mul(site.radial,.089*sin(t*3.07)+.04*t),mul(side,.06*sin(t*8+seed)*t)));
  let n=Math.ceil(L/.084),len=r(.106,.207);
  for(let j=0;j<n;j++){
   let f=j/n,g=(j+1)/n,q=at(f),v=t=>t*t*.65;
   rod(q,at(g),.008*(1-.66*f),0x786322,v(f),v(g));
   if(j===0||r()<.2)continue;
   let k=j%2?1:-1;
   let dir=add(add(mul(side,k*r(.28,.91)),mul(down,r(.41,1.04))),mul(site.radial,r(.12,.52)));
   let size=len*r(.65,1.29)*(1-.52*f);
   leaf(q,mul(norm(dir),size),mul(norm(cross(dir,site.radial)),size*.46),
    tint(r()<.32?0x70862e:0x498034,r(.69,1.08)),v(f),true)
  }
 }
 // Thin brackets with an ivory margin and a pale rippled underside.
 function brackets(site,size){
  const out=norm([site.radial[0],0,site.radial[2]]),s=cross(up,out);
  const h=r(2.3,4.65);
  for(let k=0;k<h;k++){
   let a=size*r(.55,1.09),p=add(add(site.point,mul(up,k*size*.47)),mul(s,r(-.68,.67)*size));
   p=sub(p,mul(out,.047));
   let prev;
   for(let j=0;j<=14;j++){
    const t=j/14,u=(t-.5)*2.91,d=add(mul(out,cos(u)),mul(s,sin(u))),l=a*r(.92,1.08);
    const at=(v,y)=>add(add(p,mul(d,l*v)),mul(up,l*(y+v*(.067*sin(u*6)+.06))));
    const row=[[0,.17,0x733e1f],[.51,.17,0xa45b26],[.73,.11,0xc68234],[.91,.046,0x944821],[1,.01,0xffdb86],[1,-.036,0xffe195],[.53,-.11,0xb7895b],[0,-.21,0x6b4127]].map(([v,y,c],i)=>
     vertex(at(v,y),norm(add(mul(up,i<4?1:i>5?-1:0),mul(d,i>=4&&i<6?1:.23))),tint(c,r(.89,1.08)),5,v,t));
    if(j)for(let i=1;i<row.length;i++)quad(prev[i-1],prev[i],row[i],row[i-1]);
    prev=row
   }
  }
 }
 function cushions(site,L){
  const {point:p,radial:n,axis:a,side:b}=site;
  for(let j=0;j<16;j++){
   const q=add(add(p,mul(a,r(-.64,.65)*L)),mul(b,r(-.117,.117)*L));
   const size=r(.035,.113)*L;
   const col=tint(0x829238,r(.4,.99));
   let top=vertex(add(q,mul(n,size*.38)),n,col,3,.5,.5);
   let old;
   for(let i=0;i<=6;i++){
    let d=add(mul(a,sin(i*TAU/6)),mul(b,cos(i*TAU/6)));
    let v=vertex(add(add(q,mul(d,size)),mul(n,-.023)),norm(add(n,d)),tint(col,.51),3,.5+.5*sin(i*TAU/6),.5+.5*cos(i*TAU/6));
    if(i)tri(top,old,v);old=v
   }
  }
 }
 return {fern,creeper,brackets,cushions}
}

function makeForest(emit){
 const seed=bankRng(223891),contacts=[],joints=new Map();
 let order=0,streets=0,patches=0;
 function send(batch,layer=0,threshold=0){
  const data=batch.flush();if(data)emit({...data,layer,threshold})
 }
 function fibres(mesh,start,out,w,L,ground){
  const side=norm(cross(I[1],out)),span=seed(-.36,.36),points=[start];
  for(let i=1;i<=5;i++){
   let f=i/5,d=f*span+.041*sin(i*1.74);
   let v=add(add(start,mul(side,d)),mul(out,L*.21*sin(f*2.8)));
   v[1]=mix(start[1],ground?-.13:start[1]-L,f);
   points.push(v)
  }
  growAxis(mesh,points,w,ground?w*.34:.003,9,5,order++,'strand',ground?contacts:null)
 }
 for(let list of collectStreetTrees().values()){
  const body=boleBatch();
  for(let {p,y,radius,main} of list){
   const foot=sub(p,mul(y,.50)),head=add(p,mul(y,.5));
   const mid=add(p,[radius*seed(-.42,.42),0,radius*seed(-.31,.33)]);
   growAxis(body,[foot,mid,head],radius*(main?1.16:1),radius*(main?.66:.27),main?5:3,main?9:6,order++,'street');
   if(main)streets++
  }
  send(body)
 }
 for(let {pts,r,R,pier} of woodGuides){
  const main=r>3.8,second=r>2.5,wall=pier&&pts.length===10;
  const foot=!pier&&pts[pts.length-1][1]<17.2;
  const S=main?146:second?84:wall?61:foot?30:r>1?37:10;
  const N=main?92:second?58:wall?23:foot?20:r>1?19:r>.16?9:6;
  const body=boleBatch(),trace=boleBatch(),scales=boleBatch(),patch=boleBatch(),extra=boleBatch();
  const R0=r*(pier?.71:foot?.64:.633),R1=R*(wall?.87:.62);
  const index=order++,phase=seed(0,TAU);
  if(wall){
   // Rake the lower roots out over the cap and lay them back into the
   // footing. Their end positions are also the surface contact positions.
   const path=pts.map(p=>p.slice()),forward=yaw(.39)[2],right=yaw(.39)[0];
   for(let i=1;i<9;i++){
    const d=i<6?.19:i===6?.1:.16;
    path[i]=add(path[i],add(mul(forward,d),mul(right,.19*sin(phase+i*3.4))))
   }
   path[8]=add(path[8],mul(right,.162*sin(phase*2)));
   path.splice(9,0,add(mix3(path[8],path[9],.48),add(mul(right,seed(-.19,.19)),mul(forward,seed(.07,.24)))));
   // The upper joint at the footing sits behind the concrete lip. Move
   // spurs on the lip to the first exposed knot and remember its new axis.
   for(let j=6;j<=8;j++)joints.set(pts[j].join('/'),path[Math.max(7,j)]);
   pts=path
  }else if(pier&&pts.length===3){
   const knot=joints.get(pts[0].join('/'));
   if(knot){
    // Track the shifted parent. Let the spur descend in front of the
    // masonry before disappearing into the seam at its original tip.
    const [,mid,tip]=pts,out=yaw(.39)[2],side=yaw(.39)[0];
    const bow=add(mid,mul(out,Math.max(.08,dot(out,sub(knot,mid))+.14)));
    bow[1]=mix(knot[1],tip[1],.47);
    const curl=.118*sin(phase*3.);
    const neck=add(mix3(knot,bow,.44),mul(side,curl));
    const tail=add(mix3(bow,tip,.44),mul(side,-curl));
    pts=[knot,neck,bow,tail,tip]
   }
  }
  const at=growAxis(body,pts,R0,R1,S,N,index+1801,main?'bole':wall?'wall':r<.16?'strand':'limb',pier?contacts:null);
  const garden=colonize(patch,index+3921),little=colonize(extra,index+8327);
  // Secondary structural ribs emerge and disappear within the parent wood.
  if(!bootProfile.lite&&(main||second||wall||foot||r>1)){
   const turns=main?15:second?7:wall?4:foot?2:3;
   for(let j=0;j<turns;j++){
    let angle=phase+j*TAU/turns;
    let path=[],start=wall?.43+seed(0,.23):seed(.01,.58),end=wall?.97:Math.min(.986,start+seed(.24,.53));
    let rad=at(start,angle).radius;
    for(let k=0;k<=12;k++){
     let f=k/12,u=mix(start,end,f),a=angle+.24*sin(f*5+index)+.18*f;
     let site=at(u,a),push=(-.14+.117*sin(f*PI))*rad;
     path.push(add(site.point,mul(site.radial,push)))
    }
    growAxis(body,path,rad*seed(.094,.173),rad*.024,main?29:15,main?10:6,order++,'limb')
   }
  }
  if(wall){
   const outward=yaw(.39)[2];
   for(let j=0;j<5;j++){
    const phi=seed(-1.36,1.36),f=seed(.704,.864);
    const {point,radial,radius}=at(f,PI+phi);
    let p=add(point,mul(radial,-.07));
    const side=mul(yaw(.39)[0],seed(-.83,.84)),dir=mul(outward,seed(.07,.72));
    let q=add(add(pts.at(-1),side),dir);
    let c=add(add(mix3(p,q,.41),mul(side,.28)),mul(dir,.39));
    let tip=add(mix3(c,q,.39),mul(side,-.29));
    let base=clamp(radius*.41,.041,.147);
    growAxis(body,[p,c,tip,q],base,base*.34,16,9,order++,'limb',contacts);
    if(j<3)fibres(trace,c,outward,.024,.76,true)
   }
   for(let j=0;j<13;j++){
    let site=at(seed(.61,.93),seed(-1.53,1.53));
    let start=add(site.point,mul(site.radial,-.034));
    fibres(trace,start,outward,seed(.007,.021),seed(.17,1.23),j<2)
   }
  }
  if(main||second||foot||wall||r>1){
   const n=main?38:wall?6:second?15:foot?3:5;
   for(let i=0;i<n;i++){
    let a=phase+i*2.398,site=at(wall?seed(.52,.873):seed(.12,.88),a);
    const k=clamp(site.radius,.27,1.04);
    const gardenHere=i%3===1?little:garden;
    gardenHere.cushions(site,k*.89);
    if(site.radial[1]>.17&&i%3===0)gardenHere.fern(site,k*.86,4);
    else if(i%2===0)gardenHere.creeper(site,seed(.58,1.91));
    if(i%7===1&&site.radius>.39&&abs(site.radial[1])<.79)gardenHere.brackets(site,k*.231);
    patches++
   }
  }
  if(main){
   // Around the hollow and the front, sun-facing ridges.
   for(let [t,a,L] of [[.218,.135,1.04],[.31,-.61,.86],[.382,.79,.92],[.505,.17,1.37],[.19,2.21,.84],[.36,-1.3,1.24],[.474,-.71,1.32]]){
    let site=at(t,a);
    garden.fern(site,L,7);garden.cushions(site,L);garden.creeper(site,L*1.47)
   }
   for(let [t,a,l] of [[.266,-.51,.32],[.179,.64,.28],[.477,.16,.37],[.19,-1.3,.38]])garden.brackets(at(t,a),l)
  }
  if(wall){
   for(let f of [.706,.783]){
    let site=at(f,seed(-.6,.6));
    garden.fern(site,seed(.31,.69),5);garden.creeper(site,seed(.49,1.14))
   }
   if(r>.56)garden.brackets(at(.81,.41),.142)
  }
  if(!bootProfile.lite&&(main||second||wall||foot||r>1)){
   barkPlates(scales,at,index,main?232:second?112:wall?51:foot?12:26,wall);
  }
  send(body);send(trace,1);send(scales,3);
  send(patch,2,.05+.88*(index*.618034%1));send(extra,2,1.01+.48*(index*.33721%1))
 }
 return {streets,contacts,patches,guides:woodGuides.length}
}
// Merge nearby twigs and bark chips. Large pieces retain their own bounds,
// and each epiphyte group keeps its exact density threshold. Copy packed
// normals and colours as words to preserve all bits across float NaNs.
function arborChunks(emit){
 const buckets=new Map();
 const stats=makeForest(cell=>{
  const {layer,pos,rad}=cell;
  if(layer===2||rad>10){emit(cell);return}
  const key=[layer,...pos.map(v=>floor(v/12))].join('/');
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key).push(cell)
 });
 for(const group of buckets.values()){
  if(group.length===1){emit(group[0]);continue}
  const pos=group.reduce((s,g)=>add(s,mul(g.pos,1/group.length)),[0,0,0]);
  const rad=Math.max(...group.map(g=>Math.hypot(...sub(g.pos,pos))+g.rad));
  const words=new Uint32Array(group.reduce((n,g)=>n+g.v.length,0));
  const indices=new Uint32Array(group.reduce((n,g)=>n+g.indices.length,0));
  let i=0,j=0;
  for(const g of group){
   words.set(new Uint32Array(g.v.buffer),i);
   for(const idx of g.indices)indices[j++]=idx+i/7;
   i+=g.v.length
  }
  emit({v:new Float32Array(words.buffer),indices,pos,rad,layer:group[0].layer,threshold:0})
 }
 return stats
}
function initArbor(){
 const b=timber;
 b.shader=createProgram(common+treeVert,treeFrag);
 b.shadow=createProgram(common+treeVert,'void main(){}','#define SHADOW');
 b.tile=G.createTexture();G.bindTexture(T,b.tile);
 const N=512;
 G.texImage2D(T,0,G.RGBA8,N,N,0,G.RGBA,G.UNSIGNED_BYTE,corkTile(N));
 G.generateMipmap(T);
 G.texParameteri(T,G.TEXTURE_MIN_FILTER,G.LINEAR_MIPMAP_LINEAR);
 let bytes=0,triangles=0;
 function upload({v,indices,pos,rad,layer,threshold,bed,ends,near}){
  if(bootProfile.lite&&(near||(!bed&&layer===2&&threshold>.63)))return;
  if(v.length/7<65536)indices=new Uint16Array(indices);
  const vao=G.createVertexArray();G.bindVertexArray(vao);
  G.bindBuffer(G.ARRAY_BUFFER,G.createBuffer());G.bufferData(G.ARRAY_BUFFER,v,G.STATIC_DRAW);
  G.bindBuffer(G.ELEMENT_ARRAY_BUFFER,G.createBuffer());G.bufferData(G.ELEMENT_ARRAY_BUFFER,indices,G.STATIC_DRAW);
  for(let i=0;i<4;i++)G.enableVertexAttribArray(i);
  G.vertexAttribPointer(0,3,G.FLOAT,false,28,0);
  G.vertexAttribPointer(1,4,G.UNSIGNED_BYTE,true,28,12);
  G.vertexAttribPointer(2,2,G.FLOAT,false,28,16);
  G.vertexAttribPointer(3,4,G.UNSIGNED_BYTE,true,28,24);
  G.bindVertexArray(null);
  b.cells.push({vao,type:indices.BYTES_PER_ELEMENT===2?G.UNSIGNED_SHORT:G.UNSIGNED_INT,pos,rad,layer,threshold,bed,ends,near,count:indices.length});
  bytes+=v.byteLength+indices.byteLength;triangles+=indices.length/3
 }
 const details=arborChunks(upload);
 b.contacts=details.contacts;b.stats={...details,contacts:b.contacts.length,bytes,triangles};
 const {contacts,...stats}=makeUnderstory(upload);
 understory.contacts=contacts;understory.stats={...stats,contacts:contacts.length}
}
function drawArbor(c,shadow,mirror,t){
 const b=timber,m=arborMode(),main=!mirror&&!shadow;
 const floorMask=floorMode();
 if(main)b.draws=b.visible=understory.visible=understory.calls=0;
 if(!m)return;
 let colony=(m&4)&&opt.lichen?opt.epiphytes:0;
 use(shadow?b.shadow:b.shader,{eye:c.eye,cam:c.b.flat(),lens:c.tan,jit:c.jit,mirror:+mirror,
   breeze:opt.wind?opt.breeze*(opt.light===3?1.48:1):0,clock:t,cork:b.tile,floorDetail:+!!opt.quality,grainOn:+!!(m&2),colony});
 const [x,y,f]=c.b,[tx,ty]=c.tan;
 for(const cell of b.cells){
  const {pos,rad:r,layer,threshold,bed,ends,near}=cell;
  if(bed===3?(floorMask&3)!==3:bed&&!(floorMask&bed))continue;
  if(near&&(!opt.quality||shadow||mirror))continue;
  let count=cell.count;
  if(layer===3&&(!(m&2)||!opt.quality&&mirror))continue;
  if(layer===2&&(colony<threshold||(!opt.quality&&threshold>1)))continue;
  const d=sub(pos,c.eye);
  if(near&&dot(d,d)>(8+r)*(8+r))continue;
  if(shadow){
   if((layer&&bed!==2)||abs(dot(d,x))>tx+r||abs(dot(d,y))>ty+r)continue
  }else{
   const z=dot(d,f);
   if(z< -r||abs(dot(d,x))>tx*z+r*Math.hypot(1,tx)||abs(dot(d,y))>ty*z+r*Math.hypot(1,ty))continue;
   if(layer&&z>r+(mirror?22:opt.quality?47:26))continue;
   if(opt.lod&&layer&&!bed&&layer!==1&&
    !screenLevel(cell,c,mirror,Math.hypot(...d)-r,.05,layer===2?.8:1.4,8))continue
  }
  if(bed){
   if(ends){
    const fill=clamp(opt.carpet/1.5)*(opt.quality?1:.76);
    count=ends[Math.round((ends.length-1)*fill)];
    if(!count)continue
   }
   if(bed!==2&&(mirror&&!opt.quality||dot(d,f)>r+(opt.quality?24:13)))continue;
   if(main){understory.calls++;understory.visible+=count/3}
  }
  G.bindVertexArray(cell.vao);G.drawElements(G.TRIANGLES,count,cell.type,0);account(count/3);
  if(main&&!bed){b.draws++;b.visible+=count/3}
 }
 G.bindVertexArray(null)
}
