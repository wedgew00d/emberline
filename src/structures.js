// Rebuild the broken faces from their original anchors. Each batch uses one
// indexed draw. There is no per-frame tessellation and no change to the city RNG.
function structuralGeometry(plan){
 let state=0x37cc6145;
 const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
 const r=(a,b)=>a+(b-a)*rand(),pick=a=>a[floor(rand()*a.length)];
 const rail=p=>add([0,0,-48],apply(yaw(.39),p));
 const cells=new Map(),stats={rocks:0,bars:0,cables:0,coils:0,wheels:0,cores:0,strands:0,vertices:0,triangles:0,bytes:0};
 function batch(p,lod){
  const id=lod+'_'+[p[0],p[1]-36,p[2]+48].map(v=>Math.round(v/62)).join('_');
  if(!cells.has(id)){
   let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
   let bytes=new Uint8Array(28*256),f=new Float32Array(bytes.buffer),n=0,idx=new Uint32Array(1400),k=0;
   function vertex(p,normal,c,material,u=0,v=0,style=0){
    if(n*28===bytes.length){
     const a=new Uint8Array(bytes.length*2);a.set(bytes);bytes=a;f=new Float32Array(bytes.buffer)
    }
    const j=n*28;
    for(let t=0;t<3;t++){
     const x=p[t];min[t]=Math.min(min[t],x);max[t]=Math.max(max[t],x);
     f[n*7+t]=x;bytes[j+12+t]=Math.round(normal[t]*127)
    }
    bytes[j+15]=style;
    bytes[j+16]=c>>16;bytes[j+17]=c>>8;bytes[j+18]=c;bytes[j+19]=material;
    f[n*7+5]=u;f[n*7+6]=v;
    return n++
   }
   function tri(a,b,c){
    if(k+3>idx.length){const t=new Uint32Array(idx.length*2);t.set(idx);idx=t}
    idx[k++]=a;idx[k++]=b;idx[k++]=c
   }
   function quad(a,b,c,d){tri(a,b,c);tri(c,b,d)}
   function finish(){
    let center=mix3(min,max,.5);
    return {lod,center,radius:Math.hypot(...sub(max,center)),data:bytes.subarray(0,n*28),indices:idx.subarray(0,k)}
   }
   cells.set(id,{vertex,tri,quad,finish})
  }
  return cells.get(id)
 }
 // Asymmetric clipped rings, with a sloping break on top rather than
 // identical 45-degree corners. Only the two caps are triangulated fans.
 function chip(p,basis,w,h,d,color,detail=false){
  const m=Math.max(w,h,d);
  const small=m<.252&&abs(p[0])>26;
  const {vertex,tri,quad}=batch(p,small||m<.16?2:m<.43?1:0);
  const a=mul(basis[0],w*.5),b=mul(basis[1],h*.5),c=mul(basis[2],d*.5);
  // Tiny chips on office floors use a triangular bipyramid.
  if(small){
   const top=vertex(add(p,b),I[1],color,0),base=vertex(sub(p,b),I[1],tint(color,.63),0);
   const phase=r(0,TAU);
   for(let i=0;i<3;i++){
    let t=phase+i*TAU/3;
    vertex(add(p,add(mul(a,cos(t)),mul(c,sin(t)))),I[1],tint(color,r(.69,1.05)),0)
   }
   for(let i=0;i<3;i++)quad(top,top+2+i,top+2+(i+1)%3,base);
   stats.rocks++;return
  }
  const facets=detail?7:m<.28?5:8,phase=r(-.22,.22),slope=r(-.3,.3);
  const sides=[],cuts=detail?3:2;
  for(let i=0;i<facets;i++){
   let t=(i+.5)*TAU/facets+phase+r(-.083,.083),x=cos(t),z=sin(t);
   let bias=r(.86,1.06)/(Math.max(abs(x),abs(z))**.73);
   sides.push([x*bias,z*bias])
  }
  for(let j=0;j<cuts;j++){
   for(let i=0;i<facets;i++){
    let [x,z]=sides[i],s=j===cuts-1?r(.56,.96):j===0?r(.78,1.):r(.96,1.09);
    const y=j===0?r(-1.08,-.71):j===cuts-1?r(.63,1.09)+slope*x:r(.02,.33);
    let q=[0,1,2].map(k=>p[k]+s*(a[k]*x+c[k]*z)+y*b[k]);
    let id=vertex(q,I[1],tint(color,(j===0?.73:j===cuts-1?1.07:.91)*r(.82,1.1)),0,0,y);
    if(j&&i===facets-1){
     let l=id+1-facets;
     for(let k=0;k<facets;k++)quad(l+k-facets,l+k,l+(k+1)%facets-facets,l+(k+1)%facets)
    }
    if(i>1&&(j===0||j===cuts-1))tri(id-i,id-1,id)
   }
  }
  stats.rocks++;
  if(detail&&abs(p[0])<25&&m>.74){
   for(let j=0;j<16;j++){
    let t=r(0,TAU),s=r(.043,.156);
    let q=add(p,add(mul(b,r(-.61,.56)),add(mul(a,.89*cos(t)),mul(c,.89*sin(t)))));
    chip(q,compose(basis,roll(t)),s*1.5,s*r(.44,.9),s,tint(color,r(.74,1.42)))
   }
  }
 }
 for(const [p,b,w,h,d,c] of plan.rocks)chip(p,b,w,h,d,c,Math.max(w,h,d)>.46);
 // A shared surface runs from the soffit to the upper deck. Missing cover
 // exposes a darker aggregate core and steps back along two casting seams.
 function slab(sign){
  const X=(sign<0?13:9)+4.29,N=66,H=14;
  const {vertex,quad}=batch(rail([sign*X,16,0]),0);
  let prev;
  for(let i=0;i<=N;i++){
   const z=-5.18+10.36*i/N,edge=deckBreak(sign,z);
   const spine=.093*sin(4.1*z)+.106*cos(2.16*z),row=[];
   const top=16.67+.103*sin(z*2.49)+r(-.071,.065);
   const bottom=14.84+.059*sin(z*3.46)+r(-.058,.076);
   const stones=[];
   for(let j=0;j<=H;j++){
    const t=j/H,notch=j===3||j===11;
    let x=edge+.64-.91*t+spine+.11*cos(.84*j+z*3.1)+r(-.151,.16)+(notch?.154:0);
    let y=mix(bottom,top,t)+(j===0||j===H?0:r(-.046,.046));
    let q=[sign*x,y,z+(i&&i!==N?r(-.047,.047):0)];
    const shade=(notch?.55:j<3?.74:j>11?1.07:.9)*r(.85,1.1);
    const col=tint(0xb5a995,shade);
    row.push([vertex(rail(q),I[1],col,0,z,t),vertex(rail([sign*X,y,z]),I[1],tint(0x908470,shade),0,z,t)]);
    if(i&&i!==N&&j&&j!==H&&rand()<(notch?.25:.63)){
     let w=r(.067,.24)*(rand()<.16?1.87:1);
     let p=rail(add(q,[sign*.04,r(-.05,.05),r(-.04,.04)]));
     const m=compose(yaw(.39+r(-.63,.6)),roll(r(-.74,.74)));
     stones.push([p,m,w*1.39,w*r(.62,1.19),w*r(.79,1.51),tint(pick(slate),r(.78,1.35))])
    }
    if(j&&(i===0||i===N))quad(...row[j-1],...row[j]);
    if(i){
     if(j===0||j===H)quad(...prev[j],...row[j]);
     if(j)for(let side=0;side<2;side++)quad(prev[j-1][side],row[j-1][side],prev[j][side],row[j][side])
    }
   }
   prev=row;for(let a of stones)chip(...a)
  }
  stats.cores++
 }
 slab(-1);slab(1);
 // Carry a stable orthogonal frame through bends. UV.x stores physical
 // length for the raised ribs. UV.y unwraps around the full circumference.
 function sweep(path,radius,col,sides,style=1,lod=0,cap=true,twist=0){
  const {vertex,quad,tri}=batch(path[path.length>>1],lod);
  // The material ID shares an interpolated color attribute. All three
  // vertices of a triangle must carry the same ID, including the end caps.
  const material=style===1?1:27;
  let across,prev,length=0;
  for(let i=0;i<path.length;i++){
   const p=path[i],tangent=norm(sub(path[i+1]||p,path[i-1]||p));
   if(!i)across=norm(cross(tangent,abs(tangent[1])<.92?I[1]:I[0]));
   let up=norm(cross(tangent,across));across=cross(up,tangent);
   if(i)length+=Math.hypot(...sub(p,path[i-1]));
   let rad=typeof radius==='function'?radius(i/(path.length-1)):radius;
   let start;
   for(let j=0;j<=sides;j++){
    const angle=TAU*j/sides+twist*length;
    let dir=add(mul(across,cos(angle)),mul(up,sin(angle)));
    const id=vertex(add(p,mul(dir,rad)),dir,col,material,length,j/sides,style);
    if(j===0)start=id;
    if(j&&i)quad(prev+j-1,prev+j,id-1,id)
   }
   if(cap&&(i===0||i===path.length-1)){
    const n=mul(tangent,i===0?-1:1);
    // Use the final vertex for flat kind 4 (a planar cut through the rod).
    let core=vertex(p,n,tint(col,1.13),material,0,0,4);
    for(let j=0;j<sides;j++)tri(start+j+1,start+j,core)
   }
   prev=start
  }
 }
 function sample(n,fn){return Array.from({length:n+1},(_,i)=>fn(i/n))}
 function arc(points,detail){
  let path=[points[0]];
  for(let j=1;j<points.length-1;j++){
   let b=points[j],a=mix3(b,points[j-1],.28),c=mix3(b,points[j+1],.27);
   path.push(...sample(detail,t=>mix3(mix3(a,b,t),mix3(b,c,t),t)))
  }
  path.push(points.at(-1));return path
 }
 for(let [pins,w,c] of plan.bars){
  const central=abs(pins[0][0])<25&&abs(pins[0][2]+48)<14;
  let bend=arc(pins,central?4:1);
  sweep(bend,t=>w*(.66-.105*t),tint(c,1.05),central?9:5,2,central?0:1);
  if(central&&w>.032&&pins[0][2]>-44&&stats.bars%3===1){
   const tip=pins.at(-1),v=norm(sub(tip,pins.at(-2)));
   for(let j=0;j<6;j++){
    let length=r(.22,.55),a=j*2.4,offset=[cos(a),0,sin(a)];
    sweep(sample(7,t=>add(tip,add(mul(v,length*t),add([.012*sin(8*t+a),-.21*t*t,0],mul(offset,.012+t*t*.097))))),
     t=>.0068-.002*t,j%2?0xb87842:0x674034,4,3,2)
   }
  }
  stats.bars++
 }
 function hang(a,b,sag,t){let p=mix3(a,b,t);p[1]-=4*sag*t*(1-t);return p}
 for(const [a,b,sag,w,c,main] of plan.cables){
  let at=t=>hang(a,b,sag,t);
  const n=main?109:Math.hypot(...sub(a,b))>14?42:abs(a[0])<25?18:10;
  sweep(sample(n,at),main?w*.47:w*.61,c,main?12:6,3,0);
  stats.cables++;
  if(!main)continue;
  // Six independent lays wound around a load-bearing core. Keep collars
  // tied to the same sag function as the centreline and the old anchors.
  const right=norm(cross(sub(b,a),I[1]));
  function spiral(t,k,cut){
   const along=norm(sub(at(t+.0001),at(t-.0001))),up=cross(right,along);
   let phase=t*TAU*23+k*TAU/6;
   let offset=add(mul(right,cos(phase)),mul(up,sin(phase)));
   return add(at(t),mul(offset,w*(.496+cut)))
  }
  for(let k=0;k<6;k++){
   sweep(sample(230,t=>spiral(t,k,0)),w*.176,k%2?0x493b32:0x574136,5,3,1);
   stats.strands++
  }
  for(let i=3;i<37;i+=8){
   let f=i/37;
   sweep([at(f-.005),at(f+.005)],w*1.07,0x7b4631,10);
   for(let s of [-1,1]){
    let u=f+s*.0043;
    sweep([at(u-.001),at(u+.001)],w*1.22,0xa46d45,12,1,1)
   }
   for(let k=0;k<4;k++){
    let a=r(-.32,.28),fall=r(.3,.94);
    const root=spiral(f,k,0);
    sweep(sample(14,t=>add(root,[t*(.43+a)+sin(8*t)*.023,t*(.31*k-.35)-fall*t*t*1.48,a*t+.09*sin(t*5)])),t=>w*(.084-.045*t),k===1?0x975431:0x544139,4,3,2)
   }
  }
 }

 // Sleeves, spring seats, hub flanges and fasteners share one lathe sweep.
 for(let [p,b] of plan.bogies){
  const pos=(x,y,z)=>add(p,apply(b,[x,y,z]));
  const disk=(x,y,z,r,d,tone,n=24,lod=0)=>sweep([pos(x,y,z-d/2),pos(x,y,z+d/2)],r,tone,n,n<=8?4:1,lod);
  function beamBox(x,y,z,w,h,d,tone){
   const {vertex,quad}=batch(p,0);
   for(let i=0;i<3;i++)for(let s of [-1,1]){
    let ids=[];
    for(let j=0;j<4;j++){
     const k=[0,0,0];k[i]=s;k[(i+1)%3]=(j&1)*2-1;k[(i+2)%3]=(j&2)-1;
     ids.push(vertex(pos(x+k[0]*w*.5,y+k[1]*h*.5,z+k[2]*d*.5),mul(b[i],s),tone,1,k[(i+1)%3],k[(i+2)%3],5))
    }
    quad(...ids)
   }
  }
  const detailed=p[0]<18;
  beamBox(0,.289,0,3.3,.39,1.92,0x323233);
  for(let s of [-1,1]){
   beamBox(0,.43,1.334*s,3.27,.212,.139,0x48403a);
   beamBox(0,.532,1.35*s,3.31,.048,.24,0x766555);
   beamBox(0,.106,1.328*s,2.25,.094,.224,0x685343);
   for(let sign of [-1,1]){
    const x=sign*1.049,y=.297,n=detailed?36:16;
    disk(x,y,1.094*s,.457,.234,0x2c2a27,n);
    disk(x,y,1.201*s,.468,.051,0x887566,n);
    disk(x,y,1.236*s,.408,.046,0x3d3430,n);
    disk(x,y,1.268*s,.259,.097,0x262623,n);
    disk(x,y,1.34*s,.19,.155,0x827468,n);
    beamBox(x,y,s*1.416,.351,.34,.203,0x4d423b);
    disk(x,y,s*1.532,.124,.069,0x99887a,16);
    disk(x,y,s*1.582,.092,.073,0x66554a,6);
    disk(x,y,s*1.62,.072,.013,0x96806b,6,1);
    for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2)disk(x+i*.127,y+j*.116,s*1.532,.023,.042,0xa78363,6,1);
    stats.wheels++;
    for(let k of [-1,1]){
     let cx=x+k*.376,cz=s*1.41;
     for(let base of [.085,.557]){
      const neck=base===.085?1:-1;
      sweep([pos(cx,base,cz),pos(cx,base+neck*.046,cz)],.184,0x584639,16);
      sweep([pos(cx,base,cz),pos(cx,base-neck*.014,cz)],.194,0x938471,16,1,1)
     }
     sweep([pos(cx,.1,cz),pos(cx,.55,cz)],.063,0x302f2e,10);
     sweep(sample(detailed?112:58,t=>pos(cx+.125*cos(t*TAU*5.53),.134+.378*t,cz+.125*sin(t*TAU*5.53))),
      .029,0x756151,detailed?8:5,1);
     stats.coils++
    }
    if(s===1)disk(x,y,0,.097,2.4,0x694f3a,14)
   }
  }
 }
 let groups=[...cells.values()].map(m=>m.finish());
 for(let g of groups){
  stats.vertices+=g.data.byteLength/28;stats.triangles+=g.indices.length/3;
  stats.bytes+=g.data.byteLength+g.indices.byteLength
 }
 return {groups,stats}
}

const workVert=common+`
layout(location=0) in vec3 point;
layout(location=1) in vec4 axis;
layout(location=2) in vec4 tint;
layout(location=3) in vec2 param;
out vec3 wp,norm;
out vec4 paint;
out vec2 curve;
flat out int kind;
void main(){
 wp=point;
 vec3 v=(wp-eye)*cam;
 #ifdef SHADOW
 gl_Position=vec4(v.xy/lens,v.z/1160.,1.);
 #else
 gl_Position=vec4(v.xy/lens+jit*v.z,v.z-2.*nearP,v.z);
 norm=axis.xyz;paint=tint;curve=param;kind=int(axis.w*127.+.5);
 #endif
}
`;
const workFrag=`
in vec3 wp,norm;
in vec4 paint;
in vec2 curve;
flat in int kind;
uniform vec3 eye;
uniform sampler2D weather;
layout(location=0) out vec4 color;
layout(location=1) out vec4 normedge;
void main(){
 vec3 N=normalize(norm);
 vec3 face=normalize(cross(dFdx(wp),dFdy(wp)));
 if(dot(face,eye-wp)<0.)face=-face;
 if(dot(N,eye-wp)<0.)N=-N;
 vec3 base=paint.rgb;
 float edge=.0,catchment=.0;
 vec2 st=vec2(wp.x+.734*wp.z,wp.y-.426*wp.z+.268*wp.x);
 float texel=max(length(dFdx(st)),length(dFdy(st)));
 float lod=max(0.,log2(max(.01,texel*137.)));
 vec3 pore=textureLod(weather,st*.27,lod).rgb;
 if(kind==0){
  N=face;
  float exposed=smoothstep(.16,.82,pore.r);
  float micro=textureLod(weather,st*.86,lod+1.3).b;
  float pit=smoothstep(.73,.89,pore.g*.55+micro*.45);
  float deposit=smoothstep(.58,.92,pore.b*.64+.36*micro);
  base*=.84+.25*exposed+.2*micro-.39*pit+.21*deposit;
  base*=vec3(1.106,1.074,1.15);
  N=normalize(face+(pore-.5)*(.26+.15*pit));
  edge=.23+.48*deposit;catchment=.26*(1.-abs(N.y));
 }else{
  float scale=kind==2?16.8:27.;
  float phase=curve.x*scale+curve.y*(kind==2?1.:5.);
  float width=fwidth(phase);
  if(kind==2||kind==3){
   float rib=sin(6.283185*phase);
   float clarity=1.-smoothstep(.21,.74,width);
   vec3 tangent=normalize(dFdx(wp)*dFdy(curve.y)-dFdy(wp)*dFdx(curve.y)+vec3(.00000001));
   tangent*=dot(tangent,dFdx(wp))*dFdx(curve.x)<0.?-1.:1.;
   N=normalize(N+tangent*(kind==2?.47:.28)*rib*clarity);
   float ridge=smoothstep(.38,.88,cos(6.283185*phase));
   base*=1.+clarity*(kind==2?.64:.33)*(ridge-.17);
   edge=.24+ridge*.56*clarity;
   if(kind==2)base*=vec3(1.29,1.2,1.08);
  }else if(kind==4)N=face;
  if(kind==5){
   float d=1.-max(abs(curve.x),abs(curve.y));
   edge=1.-smoothstep(0.,.08,d);
   base*=.84+.28*edge;
  }
  float scab=smoothstep(.42,.74,pore.b*.42+pore.r*.58);
  base=mix(base,vec3(.58,.292,.13)*(.64+.54*pore.g),scab*(kind==3?.14:.46));
  N=normalize(N+.11*(pore-.5));
 }
 color=vec4(base,paint.a+32.*floor(.5+catchment*7.)/255.);
 normedge=vec4(.5+.5*N,edge);
}
`;
const works={groups:[],stats:{},triangles:0,calls:0};
function useWorks(){return opt.formed&&opt.dense&&opt.ruins}
// Nearby beams and a distant facade can share the same large batch. Keep
// triangle order and all LOD distances for comparisons. Coalesce the visible
// blocks into at most two indexed draws by cutting out the largest void.
function workBounds(data,indices){
 const xyz=new Float32Array(data.buffer,data.byteOffset,data.byteLength/4);
 const parts=[],stride=3*512;
 for(let start=0;start<indices.length;start+=stride){
  const end=Math.min(indices.length,start+stride);
  let a=Infinity,b=Infinity,c=Infinity,d=-Infinity,e=-Infinity,f=-Infinity;
  for(let j=start;j<end;j++){
   let k=indices[j]*7,x=xyz[k],y=xyz[k+1],z=xyz[k+2];
   a=Math.min(a,x);b=Math.min(b,y);c=Math.min(c,z);
   d=Math.max(d,x);e=Math.max(e,y);f=Math.max(f,z)
  }
  parts.push({start,end,x:(a+d)*.5,y:(b+e)*.5,z:(c+f)*.5,dx:(d-a)*.5,dy:(e-b)*.5,dz:(f-c)*.5})
 }
 return parts
}
function workFrustum(c){
 const [x,y,z]=c.b,a=c.tan[0]*1.012,b=c.tan[1]*1.012;
 const planes=[z,add(mul(z,a),x),sub(mul(z,a),x),add(mul(z,b),y),sub(mul(z,b),y)];
 return planes.map(n=>[...n,dot(n,c.eye)-.003,...n.map(abs)])
}
function visibleRanges(parts,planes){
 let first=-1,last=-1,gap=3072,stop=0,resume=0;
 outer:for(const b of parts){
  for(const v of planes){
   const far=b.x*v[0]+b.y*v[1]+b.z*v[2]+b.dx*v[4]+b.dy*v[5]+b.dz*v[6];
   if(far<v[3])continue outer
  }
  if(first===-1)first=b.start;
  else if(b.start-last>gap){gap=b.start-last;stop=last;resume=b.start}
  last=b.end
 }
 if(first<0)return [];
 return resume?[first,stop,resume,last]:[first,last]
}
function meshVAO(data,indices){
  const small=data.byteLength/28<65536;
  if(small)indices=new Uint16Array(indices);
  const vao=G.createVertexArray();G.bindVertexArray(vao);
  G.bindBuffer(G.ARRAY_BUFFER,G.createBuffer());G.bufferData(G.ARRAY_BUFFER,data,G.STATIC_DRAW);
  G.bindBuffer(G.ELEMENT_ARRAY_BUFFER,G.createBuffer());G.bufferData(G.ELEMENT_ARRAY_BUFFER,indices,G.STATIC_DRAW);
  for(let i=0;i<4;i++)G.enableVertexAttribArray(i);
  G.vertexAttribPointer(0,3,G.FLOAT,false,28,0);
  G.vertexAttribPointer(1,4,G.BYTE,true,28,12);
  G.vertexAttribPointer(2,4,G.UNSIGNED_BYTE,true,28,16);
  G.vertexAttribPointer(3,2,G.FLOAT,false,28,20);
  return {vao,type:small?G.UNSIGNED_SHORT:G.UNSIGNED_INT,step:indices.BYTES_PER_ELEMENT}
}
function prepareWorks(){
 const {groups,stats}=structuralGeometry(worksPlan);works.stats=stats;
 works.main=createProgram(workVert,workFrag);
 works.shadow=createProgram(workVert,'void main(){}','#define SHADOW');
 for(let {data,indices,center,radius,lod} of groups){
  works.groups.push({...meshVAO(data,indices),n:indices.length,center,radius,lod,parts:workBounds(data,indices)})
 }
 G.bindVertexArray(null);
 for(let a of Object.values(worksPlan))a.length=0;
 if(!bootProfile.direct)return tracePocket(groups)
}
function drawWorks(c,shadow,reflection=false){
 const screen=!shadow&&!reflection;
 if(screen)works.calls=works.triangles=0;
 if(!useWorks())return;
 const [x,y,z]=c.b,[tx,ty]=c.tan,range=shadow?1:rangeFactor(c);
 use(shadow?works.shadow:works.main,{eye:c.eye,cam:c.b.flat(),lens:c.tan,jit:c.jit,weather:noiseTex});
 const planes=shadow?null:workFrustum(c);
 for(let {vao,type,step,n,center,radius,lod,parts} of works.groups){
  const v=sub(center,c.eye),d=dot(v,z);
  if(shadow){
   if(lod>1||shadow>1&&lod||abs(dot(v,x))>tx+radius||abs(dot(v,y))>ty+radius)continue
  }else{
   if(d+radius<=0||abs(dot(v,x))>tx*d+radius*Math.hypot(1,tx)||abs(dot(v,y))>ty*d+radius*Math.hypot(1,ty))continue;
   if(lod&&Math.hypot(...v)>radius+range*(lod===1?109:38)*(reflection?.65:1))continue
  }
  const ranges=shadow?[0,n]:visibleRanges(parts,planes);
  if(!ranges.length)continue;
  G.bindVertexArray(vao);
  for(let j=0;j<ranges.length;j+=2){
   const size=ranges[j+1]-ranges[j];
   G.drawElements(G.TRIANGLES,size,type,ranges[j]*step);account(size/3);
   if(screen){calls++;works.calls++;works.triangles+=size/3}
  }
 }
 G.bindVertexArray(null)
}
