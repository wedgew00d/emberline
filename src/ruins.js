// EMBERLINE 0.8.0. Cuts are specified in each structure's own metre-space.
// Box subtraction keeps solid backs, floor edges and side reveals at all angles.
// The original cells are retained so A/B doesn't require a rebuild or a reload.
const quarries=[],fragments=[],stats80={cuts:0,blocks:0,bays:0,ribs:0};
function saw(origin,axes,voids,rail=false){
 const dot0=(i,x,y,z)=>axes[i][0]*x+axes[i][1]*y+axes[i][2]*z;
 // Each cut consumes the intersecting portion and emits up to six closed slabs.
 function subtract(p,b,next){
  let [l,u]=p;
  for(let i=0;i<3;i++)if(l[i]>=b[1][i]-.001||u[i]<=b[0][i]+.001){next.push(p);return}
  for(let i=0;i<3;i++){
   if(l[i]<b[0][i]-.015){
    let end=u.slice();end[i]=b[0][i];next.push([l.slice(),end]);l[i]=end[i]
   }
   if(u[i]>b[1][i]+.015){
    let start=l.slice();start[i]=b[1][i];next.push([start,u.slice()]);u[i]=start[i]
   }
  }
 }
 return {clip(x,y,z,w,h,d,col,m,b,fine){
  if(rail&&(m===LEAF||m===REED||m===MOSS))return false;
  x-=origin[0];y-=origin[1];z-=origin[2];
  let X=dot0(0,x,y,z),Y=dot0(1,x,y,z),Z=dot0(2,x,y,z);
  if(fine||Math.max(w,h,d)<1.2){
   for(let [l,u] of voids)if(X>l[0]+.0001&&X<u[0]-.0001&&Y>l[1]+.0001&&Y<u[1]-.0001&&Z>l[2]+.0001&&Z<u[2]-.0001)return true;
   return false
  }
  let q=[X,Y,Z],r=[0,0,0],align=true;
  for(let i=0;i<3;i++){
   let x=abs(dot(b[i],axes[0])),y=abs(dot(b[i],axes[1])),z=abs(dot(b[i],axes[2]));
   if(Math.max(x,y,z)<.99995){align=false;break}
   r[x>y&&x>z?0:y>z?1:2]=[w,h,d][i]*.5
  }
  if(!align)return voids.some(([l,u])=>q.every((v,i)=>v>l[i]+.0001&&v<u[i]-.0001));
  let p=[sub(q,r),add(q,r)],out=[p];
  for(let cut of voids){
   let next=[];
   for(let pair of out)subtract(pair,cut,next);
   out=next
  }
  if(out.length===1&&out[0]===p)return false;
  for(let [l,u] of out){
   let s=sub(u,l);
   if(Math.min(...s)>.012)fragments.push([add(origin,apply(axes,mix3(l,u,.5))),s,col,m,axes])
  }
  stats80.blocks++;return true
 }}
}
function planDeck(){
 // Remove the square end caps. Leave the rails under the first bogie.
 return saw(origin,basisM,[[[-17.25,12.18,-5.91],[-8.2,17.19,5.91]],[[4.4,12.18,-5.91],[13.25,17.15,5.91]]],true)
}
function planRuin(x,z,w,d,h){
 if(h<32)return null;
 let side=x<0?1:-1,W=w*.5,D=d*.5;
 let start=4*clamp(floor(h*.112),3,13),top=Math.min(h-4,start+12);
 let l=side<0?-W-3:W-10,u=side<0?-W+10:W+3;
 let axis=side<0?-W+2:W-2;
 const cuts=[
  [[l,start+.12,D-10],[u,top+2.8,D+3.1]],
  [[l-2,start+4.1,D-7],[u+2,top+6.8,D+3]],
  [[axis-6,start+4.1,-D-1.8],[axis+6,top-.61,-D+9]],
  [[-7,Math.max(8,start-16)+.14,D-6.3],[4,start-4.3,D+2.5]],
  [[-W-4,h-16,-D-5],[-W+8,h+40,D+5]]
 ];
 quarries.push({p:origin,m:basisM,cuts,W,D,h,start,top,side});
 stats80.cuts+=cuts.length;
 return saw(origin,basisM,cuts)
}
function splitOriginals(){
 for(let [key,b] of [...bins]){
  if(!b.retired)continue;
  let keep=[],old=[],mesh;
  for(let j=0;j<b.items.length;j+=14){
   const dst=b.retired.has(j)?old:keep;
   if(dst===keep&&b.mesh?.has(j))(mesh??=new Set()).add(keep.length);
   dst.push(...b.items.slice(j,j+14))
  }
  delete b.retired;delete b.mesh;
  bins.set(key+1e9,{...b,items:old,edition:1});b.items=keep;
  if(mesh)b.mesh=mesh;
  if(!keep.length)bins.delete(key)
 }
}
const slate=[0x726860,0xa89e8b,0x9f9382,0xb2a691,0x8a837a,0x665e59],
 scaleRust=[0x57382e,0x80432d,0xa3542f,0x613626,0x594b3e];
// Preserve the exact old blocks for collision, GI and a reversible render.
// Retain only world-space anchors for the surface generator. No extra RNG here.
const worksPlan={rocks:[],bars:[],cables:[],bogies:[]};
function proxyBlocks(fn){
 const old=meshProxy;meshProxy=true;
 try{fn()}finally{meshProxy=old}
}
function sitePoint(p){return add(origin,apply(basisM,p))}
function rubble(x,y,z,w,h,d,c){
 worksPlan.rocks.push([sitePoint([x,y,z]),basisM,w,h,d,c]);
 proxyBlocks(()=>box(x,y,z,w,h,d,c))
}
function captureCable(a,b,sag,w,color,steps,main=false){
 worksPlan.cables.push([sitePoint(a),sitePoint(b),sag,w,color,main]);
 if(main)return;
 proxyBlocks(()=>{
  let prev=a;
  for(let i=1;i<=steps;i++){
   let f=i/steps,p=mix3(a,b,f);p[1]-=4*sag*f*(1-f);
   beam(prev,p,w,w,color);prev=p
  }
 })
}
function bent(a,b,r,c=iron,k=STEEL){beam(a,b,r,r,c,k)}
function strut(a,b,w,h,c=iron){
 let u=norm(sub(b,a)),s=norm(cross(u,abs(u[2])>.93?I[0]:I[2]));
 beam(a,b,w*.26,h,c,STEEL);
 for(let d of [-1,1]){
  let off=mul(s,d*w*.48);
  beam(add(a,off),add(b,off),w*.13,h*1.34,tint(c,1.14),STEEL)
 }
}
function tails(at,dir,n,L,scale=1){
 let [x,y,z]=at;
 for(let i=0;i<n;i++){
  let r=range(.018,.055)*scale,l=range(.28,1.17)*L,c=pick(scaleRust);
  let p=[x+range(-.31,.31)*scale,y+range(-.18,.14)*scale,z+range(-.33,.33)*scale];
  let k=add(p,mul(dir,l*.36));
  let q=add(k,[range(-.21,.18)*l,-l*range(.15,.61),range(-.22,.18)*l]);
  let tip=add(q,[range(-.16,.16)*l,-l*range(.15,.62),range(-.17,.22)*l]);
  worksPlan.bars.push([[p,k,q,tip].map(sitePoint),r,c]);
  proxyBlocks(()=>{
  layer(i===0?0:1,()=>{bent(p,k,r,c);bent(k,q,r,c);bent(q,tip,r*.88,c)});
  if(i%2===0)layer(2,()=>{for(let j=0;j<7;j++)box(...mix3(k,q,j/7),r*1.39,r*.52,r*1.39,tint(c,1.5),STEEL)});
  });
  stats80.ribs++
 }
}
// The slab was cast in courses. Each fractured face has one correlated
// profile for the top plane, two exposed strata, aggregate and bent steel.
function deckBreak(sign,z){
 return (sign<0?13:9)+.14+1.31*sin(z*.94+sign*.75)+.52*sin(2.33*z+.18)+.27*cos(z*5.32)
}
function spanEnd(sign){
 const L=sign<0?13:9,X=L+4.25;
 const edge=z=>deckBreak(sign,z);
 const steps=35,dz=10.36/steps;
 for(let i=0;i<steps;i++){
  let z=-5.18+(i+.5)*dz,e=edge(z);
  proxyBlocks(()=>{
  for(let j=0;j<4;j++){
   let offset=[.69,.2,.06,-.16][j],x=e+offset+range(-.34,.27),y=14.82+j*.465;
   let c=tint(pick(slate),[.64,.84,.79,1.13][j]);
   shell(()=>box(sign*(X+x)*.5,y+.23,z,X-x+.06,.477,dz+.004,c));
   for(let k=0;k<5;k++){
    let s=range(.085,.33);
    layer(k===0?0:1,()=>place([sign*x,y+rand()*.46,z+range(-.13,.13)],compose(yaw(range(-.45,.41)),roll(range(-.7,.69))),()=>{
     box(0,0,0,s*1.61,s,s*1.43,tint(c,range(.6,1.36)));
     layer(2,()=>{for(let a=0;a<6;a++){
      let u=s*range(.11,.38);
      box(-sign*.74*s,range(-.48,.48)*s,range(-.72,.72)*s,u,u*.87,u*1.34,pick(slate))
     }})
    }))
   }
  }
  });
  if(i%2===0)tails([sign*(e+.12),i%4?15.21:16.41,z],[-sign,.02,.08],int(2,4),range(1.27,3.37));
  if(i%4===0){
   let p=[sign*(e+.38),15.34,z],q=[sign*(e-.58),14.3,z-.22];
   layer(0,()=>bent(p,q,.084,pick(scaleRust)));
   cable(q,[sign*(edge(z+.83)+.16),15.37,z+.83],range(.49,1.51),.047,iron,9)
  }
 }
 for(let j=0;j<46;j++){
  let z=range(-4.98,5.02),x=edge(z)+range(.03,1.55),size=range(.21,.85);
  if(sign>0&&abs(z-.55)<1.94)continue;
  layer(0,()=>place([x*sign,16.72,z],compose(yaw(range(-.56,.56)),roll(range(-.71,.6))),()=>{
   rubble(0,0,0,size*1.73,size*.69,size,pick(slate));
   for(let j=0;j<7;j++){
    let u=range(.09,.45)*size;
    layer(2,()=>rubble(range(-.76,.76)*size,size*.33,range(-.5,.5)*size,u,u*.81,u,pick(slate)))
   }
  }))
 }
 for(let side of [-1,1]){
  let z=side*5.13,e=edge(z),a=[sign*(X+.17),16.4,z],b=[sign*(e+.94),16.25,z+.12*side],q=[sign*(e-.4),15.36,z+.57*side];
  layer(0,()=>{
   strut(a,b,.34,.49,0x8a4529);strut(b,q,.29,.43,0x864228);
   strut([sign*X,14.78,z],[sign*(e+.42),14.04,z],.32,.42);
   for(let k=0;k<8;k++){
    let f=k/8,p=mix3(a,b,f),s=range(.31,1.01);
    rubble(...add(p,[0,-.45,0]),s,range(.64,1.28),.27,pick(slate));
    if(k%2===0)tails(p,[-sign,0,.32*side],2,2.35)
   }
  });
  let mid=[sign*(e+.2),12.85,z+.4*side];
  layer(0,()=>strut([sign*(X+.76),14.94,z],mid,.39,.56,0x643523));
  tails(mid,[-sign,-.1,.1],4,1.56);
  for(let j=0;j<10;j++){
   let x=X+j*.85,p=[sign*x,14.96,z+side*.42];
   layer(1,()=>{bent(p,[sign*(x+.76),16.38,z+side*.42],.094,iron);bent([sign*(x+.76),14.96,z+side*.42],[sign*x,16.38,z+side*.42],.084,rust)})
  }
 }
 for(let z of [-2.21,-.82,1.1,2.56]){
  let x=edge(z),y=sign>0?16.73:17.06;
  layer(0,()=>{let t=[sign*(x-.52),y,z];
   strut([sign*(X+.38),y,z],t,.127,.156);
   strut(t,[sign*(x-1.74),y-range(.4,1.52),z+.16],.135,.162)
  })
 }
}
function stitchGap(){
 for(let j=0;j<4;j++){
  let z=3.84-j*1.22,a=[-14.7,15.06,z],b=[10.66,15.31,z+.6],sag=[4.68,8.5,6.1,7.25][j],last=a;
  captureCable(a,b,sag,.081+.019*j,0x2c2726,37,true);
  for(let i=1;i<=37;i++){
   let t=i/37,p=mix3(a,b,t);p[1]-=4*sag*t*(1-t);
   proxyBlocks(()=>layer(0,()=>bent(last,p,.081+.019*j,0x2c2726)));
   if(i%8===3)proxyBlocks(()=>layer(1,()=>box(...p,.23,.24,.22,pick(scaleRust),STEEL)));
   if(i===6+j*2||i===29-j)tails(p,[.21,0,.19],2,range(.42,2.17),.59);
   last=p
  }
 }
}
function rebuildCity(){
 const bank=fineSeed,random=seed;
 census.base=count;census.detailed=fineCount;census.living=growthCount;
 splitOriginals();edition=2;
 for(let [p,s,c,m,b] of fragments)put(...p,...s,c,m,b);
 extra(()=>{seed=1381097;
  place([0,0,-48],yaw(.39),()=>{spanEnd(-1);spanEnd(1);stitchGap()});
  cityScars();
  growing=true;goldenTree();growing=false
 });
 seed=random;fineSeed=bank;edition=0;
 for(let b of bins.values())if(b.edition)census.delta+=(b.edition===1?-1:1)*b.items.length/14;
 for(let b of craft.values())if(b.edition)census[b.growth?'treeDelta':'delta']+=(b.edition===1?-1:1)*b.n;
 fragments.length=0;quarries.length=0
}

// Loosely branched fans keep negative space even in silhouette. No alpha cards.
// Use a chord through adjacent samples to carry a continuous rib around bends.
function smoothBough(path,a,b,n=3){
 let pts=[];
 for(let i=0;i<path.length-1;i++){
  let p=path[i],q=path[i+1],u=mul(sub(q,path[i-1]||p),.49),v=mul(sub(path[i+2]||q,p),.47);
  for(let j=0;j<n;j++){
   let t=j/n;
   pts.push(add(mix3(p,q,t*t*(3-2*t)),mul(sub(mul(u,1-t),mul(v,t)),t*(1-t))))
  }
 }
 pts.push(path.at(-1));wood(pts,a,b);return pts
}
const ginkgo=[0x9b5110,0xb2660c,0xdb840d,0xf99f13,0xffbd2c,0xffd74e,0xffe991];
// Retain the old crown in the voxel field for GI and the comparison.
const fanGuides=[],archGuides=[];
function bareTwig(p,q,w,c){
 const prev=flex;flex=253;twig(p,q,w,c,BARK,1);flex=prev
}
function sprayLeaves(base,size,heading,light,guide){
 guide.size=size;guide.light=light;
 let steps=6;
 for(let i=0;i<steps;i++){
  let angle=heading+i*2.4,ext=size*range(.32,1.12);
  let p=add(base,[ext*cos(angle),size*range(-.11,.57),ext*sin(angle)]);
  let c=light+range(-1.1,1.33),d=size*range(.39,.69);
  bareTwig(base,p,.038*size,0x63402b);guide.tips.push(spot(p));
  let color=s=>tint(ginkgo[clamp(floor(c+s),0,6)],range(.8,1.07));
  for(let j=0;j<11;j++){
   let a=j*2.4+angle,l=sqrt(j/11)*d,h=range(-.46,.57);
   let pt=add(p,[l*cos(a),h*d,l*sin(a)]),w=d*range(.32,.82);
   layer(j===1||j===5?0:1,()=>place(pt,compose(yaw(a),roll(h*.89)),()=>{
    box(0,0,0,w*1.33,w*.52,w*.89,color(h*1.71),YELLOW);
    layer(2,()=>{for(let k=0;k<3;k++){
     let t=k*2.4,s=w*range(.22,.58);
     box(.72*w*cos(t),s*.61,.58*w*sin(t),s*1.16,s*.48,s,color(.69+1.5*h),YELLOW)
    }})
   }))
  }
 }
}
function goldenTree(){
 // Local to the rail. Trunk sweeps right against the trunk's lower bend.
 place([0,0,-48],yaw(.39),()=>{
  const A=[-24.6,16.34,3],B=[-24.73,21.1,3.1],C=[-25.62,25.71,3.9],D=[-21.69,30,3.2],E=[-22.8,34.3,3.45],F=[-25.51,38,3.8];
  smoothBough([A,B,C,D,E,F,[-25,42,3]],4.04,.85,4);
  smoothBough([[-26,16.2,2.79],[-25.37,21.56,4.49],[-26.61,25.34,4.31],[-23.74,29.84,4.81],E],2.69,.77);
  // Exposed fluted root bundles on the deck.
  for(let j=0;j<19;j++){
   let a=j*2.4,x=cos(a),z=sin(a),l=range(4.1,9),q=[Math.min(-16.9,-24.35+l*x),16.83,clamp(3+z*l,-4.94,5.57)];
   smoothBough([add(B,[x*1.13,rand()*1.6,z*1.16]),[-24.5+2.28*x,18+rand()*1.47,3+z*2],mix3([-24.9,17.5,3],q,.7),q],range(.54,1.54),.14,2)
  }
  let limbs=[
   [C,[-29,27,3],[-34,26.2,2],[-39.5,33.1,1],4],
   [C,[-27.83,29.1,7],[-31.2,29.8,10],[-35,36.3,9],4.09],
   [D,[-28,32,-2],[-34,32.51,-4],[-37,37.4,-6],4.59],
   [D,[-20,30.72,5.88],[-17,30.71,7],[-13.4,33.6,7],3.9],
   [D,[-18,32,-.81],[-15,35,0],[-8.81,37.56,1],3.97],
   [E,[-19.31,38.3,1],[-15,41.54,2.59],[-12.4,42.93,1],4.31],
   [E,[-22.6,37.5,8],[-20.3,38.61,11],[-19.8,42.3,14.1],4.56],
   [E,[-17.05,36,-2],[-16.29,39,-5],[-15,44.31,-6],5.32],
   [F,[-30,36.7,4],[-33.14,37,5],[-39,39,5.66],4.9],
   [F,[-28,41,7],[-31,42,11],[-32,44.3,12],4.57],
   [F,[-24.67,42,3],[-26,46,3.5],[-23.7,48.73,4],5.84],
   [F,[-28,41,1],[-30,44,-1],[-34,44,-2],5.47],
   [F,[-23,42,-3],[-20.1,45.38,-2],[-18.81,47.45,-1],3.92]
  ];
  for(let [p,a,b,q,r] of limbs){
   // The western boughs catch the unobstructed light above the weir.
   for(const pt of [a,b,q])pt[0]+=(pt[0]+23)*(pt[0]<-23?.39:.2);
   let main=smoothBough([p,a,b,q],1.21,.18);
   archGuides.push(main.map(spot));
   for(let j=0;j<6;j++){
    const u=main[4+j],f=(j+1)*2.4,rad=range(.61,1.13)*r;
    let mid=add(u,[rad*cos(f)*.54,range(.13,2.13),rad*sin(f)*.48]);
    let tip=add(mid,[cos(f)*rad*.51,range(.54,2.47),sin(f)*rad*.56]);
    let nodes=smoothBough([u,mid,tip],range(.19,.49),.058,2);
    for(let k=0;k<6;k++){
     let t=k*2.4+f,l=range(.87,2.62),start=nodes[2+k%3];
     let end=add(start,[cos(t)*l,range(.11,2.21),sin(t)*l]);
     bareTwig(start,end,.073,0x513329);
     const guide={a:spot(start),b:spot(end),tips:[]};fanGuides.push(guide);
     if(chance(.12))continue;
     sprayLeaves(end,range(.69,1.37),t,2.12+.058*(end[1]-24)+range(-.78,.76),guide)
    }
   }
  }
 })
}
function cityScars(){for(let b of quarries)place(b.p,b.m,()=>brokenFloor(b));riverside()}


// Exposed offices: lit spalled lips, floors slipping into voids, dark rooms behind.
// Real floor plates and surviving piers participate in first person collision.
function shell(fn){const a=adding;adding=false;fn();adding=a}
function brokenFloor({cuts,W,D,h,roof}){
 const near=Math.hypot(origin[0],origin[2])<155;
 for(let i of [0,2,3,4]){
  let [l,r]=cuts[i],x0=Math.max(-W,l[0]),x1=Math.min(W,r[0]),w=x1-x0;
  let back=i===2,z=back?-D:D,sign=back?-1:1;
  // Some stepped roofs end many storeys below the nominal parapet.
  // Keep every repair on an existing floor across its entire width.
  const cap=4*Math.min(...roof.slice(floor((x0+W)/4),Math.ceil((x1+W)/4)));
  let y0=Math.round(l[1]/4)*4,y1=Math.min(cap-1,h-1,r[1]);if(y1<=y0)continue;
  place([(x0+x1)*.5,y0,z],yaw(back?PI:0),()=>{
   let height=y1-y0;
   for(let y=0;y<height;y+=4){
    let e=range(-2,.18),length=w*range(.49,1);
    let px=pick([1,-1])*.5*(w-length);
    let tilt=y>1&&chance(.34)?range(-.22,.21):0;
    shell(()=>place([px,y-.2,e],roll(tilt),()=>{
     box(0,0,-4,length,.48,8.24,pick(slate));
     box(0,-.36,-1.3,length,.32,.36,iron,STEEL);
     for(let a=-length/2;a<length/2;a+=.53){
      rubble(a,0,range(-.14,.13),.59,range(.15,.56),range(.18,.72),pick(slate))
     }
    }));
    if(near){
     tails([px,y-.12,e],[0,-.12,.74],3,range(1,3));
     layer(1,()=>{
      for(let j=0;j<9;j++){
       let s=range(.21,.91);
       rubble(px+range(-.43,.43)*length,y+s*.23,e-range(.1,2.1),s,s*.73,s*1.12,pick(slate))
      }
     });
     if(chance(.45))cable([-w*.54,y+3,0],[w*.54,y+2.93,-.28],range(.9,4.2),.074,iron,12)
    }
   }
   for(let x=-w*.46;x<w*.52;x+=4)layer(0,()=>{
    let p=range(-4.3,-1.74);
    box(x,height*.5,p,.55,height+.55,.63,pick(slate));
    if(chance(.35))beam([x,0,p],[x+range(-2,2),height,p-.5],.28,.35,iron)
   })
  })
 }
}
// Ragged slab edge with a veneer that separates from the aggregate.
function lip(x,y,z,w,c,broken){
 for(let k=0;k<12;k++){
  let p=x+w*((k+.5)/12-.5),s=w/12;
  let d=broken?range(-.21,.46):.1;
  layer(0,()=>rubble(p,y-.11,z+d*.5,s+.003,.51+range(-.16,.14),.65+d,tint(c,range(.67,1.08))));
  layer(1,()=>{
   for(let j=0;j<5;j++){
    let t=range(.077,.24);
    rubble(p+range(-.19,.19),y+range(-.37,.16),z+.31+d,t,t*.74,t,pick(slate))
   }
  })
 }
}
function fringe(x,y,z,l){
 const c=pick([0x234e38,0x4b7437,0x6d8830,0x47612c,0x475525]);
 for(let k=0;k<10;k++){
  let p=[x+range(-1.18,1.18),y+range(-.14,.41),z+range(-.24,.4)];
  let s=l*range(.21,1),a=rand()*TAU;
  for(let j=0;j<s;j+=.43){
   let q=[p[0]+.19*sin(j*.83+a),p[1]-j,p[2]+.083*cos(j+a)],w=range(.19,.55)*(1-j/s*.65);
   layer(k%3?1:0,()=>box(...q,w,.67,w*.76,tint(c,range(.83,1.2)),MOSS));
   layer(1,()=>box(q[0]+.2,q[1],q[2]+w*.56,w*.72,w*.91,w*.77,tint(c,range(1,1.71)),LEAF))
  }
 }
}
function annex(levels,right){
 // The upper floors are sheared in connected groups. Recessed surviving
 // rooms, partially stripped floors and total losses have distinct outlines.
 const pitch=4.34,w=5.38,start=-w*(levels.length-1)*.5;
 for(let i=0;i<levels.length;i++){
  let x=start+i*w,n=levels[i],c=pick([0xa39278,0x918778,0x7e827e,0xb4ad9c]),top=n*pitch;
  shell(()=>{
   box(x,top*.5-2,-9,w+.03,top+2,5.9,0x464547,CON);
   box(x-w*.5+.25,top*.5,-4,.47,top,7.9,tint(c,.74));
   box(x-w*.5,top*.5,-8,.8,top,6,0x666257)
  });
  for(let j=0;j<n;j++){
   let y=j*pitch;
   const wound=Math.hypot((i-3.3)*.83,(j-10.87)*.79)<2.1+sin(i*3+j*2)*.72||i>4&&j>n-3;
   const ripped=wound||j===n-1||chance(.18),peel=ripped&&j>3&&chance(.29);
   let z=wound?range(-2.8,-.46):range(-.04,.14);
   let trim=tint(c,range(.73,1.08));
   shell(()=>{
    box(x,y-.25,z-3.59,w+.017,.58,7.23,trim);
    box(x-w*.5,y+1.93,wound?z-.36:-.4,.54,4.45,.64,trim);
    if(!ripped){
     box(x,y+.44,-.14,w,.79,.48,trim);
     if(chance(.77))box(x,y+2.23,-.77,w-.74,2.75,.24,pick([0x2c424b,0x42535b,0x4c575d]),WINDOW)
    }
   });
   if(ripped||j%3===0)lip(x,y,z,w,trim,ripped);
   if(wound)stats80.bays++;
   if(ripped){
    for(let k=0;k<3;k++){
     let u=x+range(-2.24,2.24);
     layer(0,()=>bent([u,y+.05,z-.18],[u+range(-.31,.32),y+range(.46,2.06),z+.18],.082,rust))
    }
    tails([x+range(-1,1),y,z],[0,.01,.56],int(3,6),range(1.2,3.1));
    if(peel){
     let sign=pick([-1,1]),a=[x-sign*1.6,y,z+.11],b=[x+sign*1.83,y-range(1.5,3.7),z+1.97];
     layer(0,()=>{beam(a,b,.58,1.32,tint(trim,.9),CON);strut(a,add(b,[0,-.46,.16]),.21,.43,iron)});
     tails(b,[sign,-.3,0],4,1.71)
    }
   }
   layer(0,()=>{
    if(j%3===0||ripped)box(x,y+3.56,-2.26,w,.39,.31,0x464139,STEEL);
    if(!ripped||chance(.33)){
     let d=(!ripped?.23:z)-.11;
     for(let k=-2;k<=2;k++){
      if(ripped&&chance(.51))continue;
      let q=x+k*.91;
      box(q,y+2.16,d,.102,3.81,.147,iron,STEEL);
      if(!ripped&&chance(.38))box(q+.45,y+2.45,d-.12,.81,2.71,.049,0x48555a,GLASS)
     }
     box(x,y+3.02,d,w,.135,.19,0x62594d,STEEL)
    }
   });
   if(ripped)layer(1,()=>{
    for(let k=0;k<16;k++){
     let s=range(.11,.72);
     place([x+range(-2.45,2.45),y+.17,z-range(.16,2.7)],yaw(rand()*3),()=>rubble(0,0,0,s*1.25,s*.58,s,pick(slate)))
    }
    cable([x-2.61,y+3.84,-.32],[x+2.61,y+3.73,-.44],range(1,3.8),.041,iron,12)
   });
   if((j===n-1||chance(.17)||j===6)&&j>2){
    layer(0,()=>{for(let k=0;k<10;k++){
     let s=range(.43,1.27);
     box(x+range(-2.4,2.4),y+range(.14,.63),z+range(-.37,.28),s,s*.74,s,pick(jade),LEAF)
    }});
    if(j===6||chance(.84))fringe(x+range(-1.12,1.12),y+.27,z+.54,range(2.27,10.61))
   }
   if(j%4===1&&!ripped){
    layer(0,()=>box(x,y+.5,.49,w+.18,.11,.38,0x553929,STEEL));
    for(let k=0;k<6;k++)layer(1,()=>box(x-2+k*.82,y+.3,.47,.09,1.46,.114,iron,STEEL))
   }
  }
  layer(0,()=>{
   for(let j=0;j<9;j++){
    let h=range(.64,4.98);
    box(x+range(-2.44,2.44),top-4.56+h*.5,range(-6,-1),.18,h,.21,iron,STEEL)
   }
  });
  if(i===1||i===5){
   for(let k=0;k<3;k++){
    let end=top-range(3.2,10.2),u=x-2.56+k*.38;
    layer(0,()=>{
     for(let y=8;y<end;y+=14)box(u,y+7,.85,.19,14,.28,k?pick(scaleRust):iron,STEEL);
     for(let y=9;y<end;y+=3.63)box(u,y,.85,.29,.17,.35,0xba8553,STEEL)
    })
   }
  }
 }
}
// Use the girder line for every joint so no plate can outlive its support.
function pierPlates(a,b,facing,offset,n){
 layer(1,()=>{
  for(let j=0;j<n;j++){
   let p=mix3(a,b,(j+.5)/n),front=p[2]+offset*facing;
   box(p[0],p[1],front,.69,.721,.117,0x784026,STEEL);
   for(let dx of [-.23,.23])for(let dy of [-.212,.212])
    box(p[0]+dx,p[1]+dy,front+facing*.073,.079,.084,.072,alum,STEEL);
   if(facing<0)box(p[0],p[1],front-.069,.11,.11,.068,0xbaa185,STEEL)
  }
 })
}
function riverside(){
 place([-51.5,0,-44.5],compose(yaw(-1.44),roll(.048)),()=>annex([20,20,19,18,19,16,16,14],false));
 place([51.4,0,-55.8],compose(yaw(1.41),roll(-.028)),()=>annex([14,15,16,18,17,20,21,21],true));
 place([0,0,-48],yaw(.39),()=>{
  // Reinstate the rear support behind the original rear joint pattern.
  for(let x of [-86,-54,-22,19,51,83])for(let d of [-1,1]){
   let gap=x===-22&&d===1||x===19&&d===-1;
   let a=[x+2*d,7.7,-4.27],b=gap?[x+8*d,14.8,-4.27]:[x+13*d,15.8,-4.27];
   layer(0,()=>beam(a,b,.67,.66,rust,STEEL));
   pierPlates(a,b,-1,.36,4)
  }
  for(let s of [-1,1]){
   let x=s<0?-22:19,end=s<0?-14.2:10.7;
   layer(0,()=>{
    let p=[x-s*2.3,7.1,5.43],q=[end,14.29,5.25];
    strut(p,q,.71,.79,0x803e26);
    pierPlates(p,q,1,.51,5);
    strut(add(p,[0,1.45,0]),add(q,[s*1.62,0,0]),.32,.52,0x4f352e);
    for(let k=0;k<11;k++){
     let v=mix3(p,q,k/11);
     box(...add(v,[0,.14,.42]),.22,.2,.11,0xbe7f46,STEEL)
    }
    for(let i=0;i<7;i++){
     let a=s<0?-17.2:13.4;
     rubble(a+i*s*.9,16.48,5.54,.88,range(.34,.72),.51,pick(slate))
    }
    for(let i=0;i<7;i++){
     let u=s*((s<0?13.35:9.84)+i*.6);
     place([u,15.96+range(-.39,.27),5.11],compose(yaw(range(-.26,.32)),roll(range(-.7,.55))),()=>{
      const stone=pick([0xad9a81,0x978775,0xc8bba5,0x82776c]);
      rubble(0,0,0,range(.6,1.38),range(.71,1.81),range(.98,1.54),stone);
      for(let a=0;a<11;a++){
       const w=range(.12,.52);
       rubble(range(-.43,.44),range(-.64,.65),range(.4,.71),w,w*.8,w,tint(stone,range(.62,1.22)))
      }
      if(i%3===1)tails([0,-.44,.41],[-s*.65,-.54,.3],3,1.78)
     })
    }
   })
  }
 })
}
