// 水没線 / 根の橋. World coordinates are metres. The new layer has its own
// cells, random stream, GI edits and wind weights, so bare restores v0.6.
const YELLOW=22,FLORAL=23,GRASS=24,BARK=25;
const bloomPoints=[],leafPoints=[],springs=[];
const ochre=[0xd47515,0xf69416,0xffad1e,0xffc130,0xffd347,0xffe375],
 jade=[0x204532,0x295633,0x43722d,0x679337,0x8aac42,0xb1c448],
 walnut=[0x46322c,0x654735,0x764c32,0x91674c,0x584034,0x614e39];
function spot(p){return add(origin,apply(basisM,p))}
function twig(p,q,r,c,m,g=1){layer(g,()=>beam(p,q,r,r*.91,c,m))}
function wobble(p,w){return [p[0]+range(-w,w),p[1]+range(-w*.45,w*.45),p[2]+range(-w,w)]}
// Bundle of tapered, twisted bark ribs. LOD0 contains solid heartwood.
const woodGuides=[];
function wood(path,r,R,root=false){
 // Preserve the voxel representation for GI probes, old editions and A/B.
 // Only the wood calls mark flex. Grass and tassels own it in other batches.
 const savedFlex=flex;
 if(edition!==1){
  woodGuides.push({pts:path.map(spot),r,R,pier:root});
  flex=254
 }
 let N=path.length-1,ribs=r>1.1?12:r>.33?6:r>.14?3:0;
 let angle=rand()*PI,base=pick(walnut),prev=[],prevN;
 let shades=Array.from({length:ribs},()=>tint(pick(walnut),range(.8,1.13)));
 for(let j=0;j<=N;j++){
  let p=path[j],d=mix(r,R,j/N);
  let normal=norm(sub(path[Math.min(N,j+1)],path[Math.max(0,j-1)]));
  let b=norm(cross(normal,prevN||I[2])),a=norm(cross(b,normal));prevN=a;
  if(j)twig(path[j-1],p,d+(r-R)*.54/N,base,BARK,r>.36?0:1);
  for(let k=0;k<ribs;k++){
   let t=angle+k*TAU/ribs+j*.22,off=mul(add(mul(a,cos(t)),mul(b,sin(t))),d*(.5+.065*sin(k+j)));
   let tip=add(p,off);
   if(j){
    let w=d*(ribs>7?.276:.39);
    twig(prev[k],tip,w,shades[k],BARK,d>.72?1:2);
    if(off[1]>-.25*d&&chance(root?.65:.34)){
     let from=mix3(prev[k],tip,rand()*.49),to=mix3(from,tip,range(.22,.94));
     let delta=mul(norm(off),w*.49);
     twig(add(from,delta),add(to,delta),w*range(.38,.84),pick(jade.slice(0,4)),MOSS,d>.61?1:2)
    }
   }
   prev[k]=tip
  }
 }
 flex=savedFlex;
}
// Scalloped crown: light follows the outer shell. Broken edges use smaller
// plates; all clusters retain the same silhouette in the water and CSM.
function leafCrown(p,r,gold=false,hero=false){
 let palette=gold?ochre:jade,m=gold?YELLOW:LEAF,N=hero?32:10;
 let col=(v)=>tint(palette[clamp(floor(v),0,5)],range(.81,1.08));
 let wide=range(.76,1.14);
 for(let i=0;i<N;i++){
  let theta=i*2.39996,dist=Math.sqrt(i/N),x=p[0]+dist*r*cos(theta)*wide,z=p[2]+dist*r*sin(theta)*.84;
  let y=p[1]+r*(.35-dist*dist*.32+range(-.17,.13));
  let s=r*range(.18,.39)*(hero?1:1.44),v=2.26+range(-1,1)-dist*.76;
  layer(i%3!==1||!hero?0:1,()=>box(x,y,z,s*1.7,s*.88,s*1.54,col(v),m));
  for(let k=0;k<(hero?15:4);k++){
   let t=rand()*TAU,b=range(.12,1),h=(1-b*b)*.61+range(-.39,.32);
   let X=x+s*b*cos(t),Y=y+s*h,Z=z+s*b*sin(t)*.92;
   let u=s*range(.27,.61),tone=v+1.13+h*2.17+range(-.84,.88);
   layer(hero?1:2,()=>box(X,Y,Z,u*1.18,u*range(.41,.74),u,col(tone),m));
   if(!hero)continue;
   for(let l=0;l<6;l++){
    let a=l*2.4+t,f=range(-.47,.58),size=range(.18,.48)*u;
    let cen=[X+cos(a)*u*.63,Y+u*f,Z+sin(a)*u*.56];
    layer(l<2?1:2,()=>box(...cen,size*1.49,size*.57,size,col(tone+f*1.92),m))
   }
  }
 }
 if(gold)leafPoints.push(spot(p));
}
// Pendulous racemes. The spare byte on each detail instance holds the
// distance from its support so the stem and florets sway together.
function tassel(p,L,flowers){
 let q=p,tip=range(-.18,.31),phase=rand()*TAU,n=Math.ceil(L/(flowers?.131:.185));
 let c=pick([0xb293cd,0x9681bb,0x9073a9,0xaca6dc,0xd4abd2]);
 let u=flowers?.132:.157;
 if(flowers&&chance(.25))bloomPoints.push(spot(p));
 for(let j=1;j<=n;j++){
  let t=j/n,w=u*(1.25-.86*t)*range(.84,1.21);
  let next=[p[0]+t*tip+.059*sin(6*t+phase),p[1]-L*t,p[2]+.062*sin(5*t)];
  flex=Math.min(255,Math.round(t*L*37));
  twig(q,next,.023,0x59602e,FLORAL,2);
  let col=flowers?tint(c,.76+.49*t+range(-.09,.12)):pick(jade);
  layer(j%2?1:2,()=>box(...next,w*1.9,w*1.41,w*1.7,col,FLORAL));
  for(let k=0;k<3;k++){
   let a=j*2.41+k*2.09,v=range(.78,1.33)*w;
   layer(2,()=>box(next[0]+cos(a)*w,next[1]+range(-w,w)*.77,next[2]+sin(a)*w,v,v*.9,v,flowers&&chance(t*.49)?0xffddff:tint(col,range(.77,1.27)),FLORAL))
  }
  q=next
 }
 flex=0
}
function curtain(x,y,z,W,L,flowers=true){
 let n=Math.ceil(W/.25);
 for(let j=0;j<n;j++){
  let a=j/n,s=sin(a*PI),X=x+W*(a-.5),Y=y+.16*sin(a*12),Z=z+range(-.17,.21);
  layer(1,()=>box(X,Y,Z,.56,range(.31,.68),.66,pick(jade.slice(1,5)),LEAF));
  let l=L*(.29+.73*s)*range(.38,1.17);
  if(chance(.79))tassel([X,Y,Z+.23],l,flowers&&chance(.74));
  if(chance(.43))tassel([X+.07,Y+.12,Z],l*.58,false)
 }
}
function oldTree(){
 const heel=[-24,16.39,3.41],joint=[-25,24.7,3.6],fork=[-22,32.1,2],peak=[-25,37.3,3.1];
 wood([heel,[-23.3,19.5,3.38],[-24.6,22.7,3.76],joint,[-23.7,27.6,3.21],[-23,30.5,1.9],fork],3.88,1.87);
 wood([[-24.3,17,3.77],[-25.29,21.5,4.3],joint,[-26.3,28.3,4.62],[-27,31.47,5.2],peak],2.2,.84);
 // Endpoints deliberately leave the sun and the red cab in the gap.
 let limbs=[
 [joint,[-29,27,3],[-34,27.3,2],[-39,30,2],4.4],
 [joint,[-28,27.4,6],[-32,29.6,9],[-34,33.4,11],5.1],
 [joint,[-21,25.6,5],[-17,25.53,6],[-13,28.2,6],4.1],
 [fork,[-18,32.15,3],[-15,34.5,4],[-10.9,35.3,2],4.95],
 [fork,[-19,34,1],[-19.5,39,1.3],[-15,41.7,2.4],5.4],
 [fork,[-21,36.3,-2],[-23,40,-5],[-21,44,-6],6.6],
 [fork,[-22,36,5],[-19,37.2,9],[-17,39.4,11],4.7],
 [peak,[-30,37.1,4],[-34,39,1.5],[-39,40.2,1],5.2],
 [peak,[-27,39,7],[-30,41,10],[-31,43,12],5.7],
 [peak,[-24,41.1,3],[-25,44,3.33],[-23,48,3.61],6.93],
 [peak,[-28,40,1],[-30,44,-1],[-34,45,-2],5.1]];
 for(let [p,a,b,q,r] of limbs){
  wood([p,a,b,q],1.38,.34);leafCrown(q,r,true,true);
  for(let j=0;j<4;j++){
   let u=j%2?a:b,mid=wobble(mix3(u,q,.55),2.8),tip=add(mid,[range(-2.4,2.4),range(1,3.7),range(-2.3,2.3)]);
   wood([u,mid,tip],.39,.13);
   leafCrown(tip,r*range(.32,.71),true,j===0)
  }
 }
 for(let i=0;i<28;i++){
  let p=pick(limbs)[2],q=wobble(p,1.35);q[1]+=1;
  twig(p,q,.19,0x574330,BARK);
  tassel(q,range(2.2,6.47),false)
 }
 curtain(-17.3,25.9,6.34,5.8,4.56,false);
 for(let i=0;i<11;i++){
  let a=i*2.4,u=cos(a),v=sin(a);
  let q=[heel[0]+u*range(4,8),16.7,clamp(heel[2]+v*5,-4.73,5.43)];
  wood([[-24+u,20.73,3.41+v*.86],[-23.6+u*2.38,17.8,3.6+v*1.8],q],1.29,.21,true)
 }
}
function pier(x,hero){
 place([x,0,0],I,()=>{
  for(let side of [-1,1]){
   for(let k=0;k<(hero?5:3);k++){
    let a=range(.77,3.3),b=range(1.66,3.36),d=range(1.85,3.57);
    let root=[[hero?-2:2*side,18,3.6],[a*side,16.91,5.35],[b*side,15.38,5.99],[(b-.41)*side,12.1,5.6],[d*side,9.5,5.45],[(1.93+.33*k)*side,6.5,5.42],[b*side,3.48,6.1],[b*side,2.71,6.51],[(3.22+.24*k)*side,1.14,6.61+.126*k],[(3.8+.34*k)*side,-.24,range(6.51,7.61)]];
    let r=(hero?1.2:.71)/(1+.58*k);
    wood(root,r,.13,true);
    for(let j=0;j<7;j++){
     let pt=pick(root.slice(1,-1)),u=wobble(pt,.58);
     u[1]-=1.02;
     wood([pt,u,[u[0]+range(-.8,.8),u[1]-range(.6,2.8),u[2]-.64]],r*.24,.046,true)
    }
   }
  }
  curtain(-.2,16.91,5.81,8.65,hero?5.8:4.5);
  curtain(-4.63,14.48,5.38,2.78,5.12);
  curtain(3.3,14.53,5.38,3.34,3.87);
  curtain(0,3.55,6.28,4.84,2.59,false);
  springs.push(spot([0,4,7.8]),spot([0,13,7.2]))
 })
}
function plantCity(){
 let bank=fineSeed,start=fineCount;
 fineSeed=734952;growing=true;
 extra(()=>{
  place([0,0,-48],yaw(.39),()=>{
   edition=1;oldTree();edition=0;pier(-22,true);pier(19,false)
  });
  overhangs();meadows()
 });
 growing=false;growthCount=fineCount-start;fineSeed=bank
}

// The slab dimensions are from ruin(): roof lids, exposed floors and balconies.
// Inherit all three local axes so a tilted building never sheds a planter.
function overhangs(){
 for(let cell of bins.values())for(let a=cell.items,i=0;i<a.length;i+=14){
  if(a[i+13]!==CON||a[i+7]<.48||a[i+7]>1.19||a[i+1]<15||Math.abs(a[i])<32||Math.hypot(a[i],a[i+2])>335)continue;
  let w=Math.hypot(...a.slice(i+3,i+6)),h=Math.hypot(...a.slice(i+6,i+9)),d=Math.hypot(...a.slice(i+9,i+12));
  let roof=abs(h-.65)<.005&&abs(d-4.65)<.01&&abs(w-4)<.01;
  let apron=abs(h-1.18)<.005&&abs(d-3.29)<.01;
  if(!(roof||apron||abs(h-.54)<.005&&abs(w-4)<.01&&d>3.6))continue;
  if(!chance(apron?.69:roof?.42:.48))continue;
  let far=Math.hypot(a[i],a[i+2])>150;
  edition=cell.retired?.has(i)?1:0;
  place(a.slice(i,i+3),[norm(a.slice(i+3,i+6)),norm(a.slice(i+6,i+9)),norm(a.slice(i+9,i+12))],()=>{
   let x=range(-.18,.18)*w,y=h*.5,z=d*.5,H=range(4,11)*(roof?1:.59);
   if(chance(.62)){
    let base=[x,y-.36,z-1],mid=[x+.58,H*.57,z+.11],p=[x+range(-2,2),H,z+.33];
    twig(base,mid,H*.12,0x48382a,BARK,0);
    twig(mid,p,H*.077,0x47322a,BARK,0);
    leafCrown(p,H*.49,false);
    if(!far){
     let limb=add(mid,[range(-3,3),H*.17,1.35]);
     twig(mid,limb,H*.066,0x57402c,BARK,0);
     leafCrown(limb,H*.29)
    }
   }
   let L=range(5,20),color=pick(jade.slice(0,4));
   layer(0,()=>box(x,y+.17,z-.51,w*.81,.87,2,color,LEAF));
   for(let j=0;j<5;j++){
    let u=x+w*(j-2)*.17,l=L*range(.14,.97),count=Math.ceil(l*.78);
    for(let k=0;k<count;k++){
     let t=k/count,a=1.25-t,depth=z+.43+.25*sin(t*4.1);
     let X=u+.25*sin(j+8*t),Y=y+.27-1.27*k;
     layer(j%2?1:0,()=>box(X,Y,depth,a*1.21,1.51,a,tint(color,range(.8,1.19)),MOSS));
     if(!far)layer(1,()=>box(X+.28,Y+.26,depth+.47,a*range(.49,1.17),a*.88,a*.82,pick(jade),LEAF))
    }
   }
  });edition=0
 }
}
// Stems and plumes store the same root height. At a shared vertex the
// animated position depends on that height and the world-space gust only.
function marshStem(x,y,z,h,kind){
 const base=[x,y,z],rot=rand()*TAU,tip=[x+h*range(-.17,.23),y+h,z+h*range(-.17,.18)],th=.009+h*.009;
 const stem=pick([0x60763a,0x74943d,0x8b9a39,0x456638]);
 function stalk(p,q,w,c,k=3){
  flex=clamp(Math.round(((p[1]+q[1])*.5-y)*80),0,255);
  twig(p,q,w,c,GRASS,k)
 }
 if(typeof registerPlant==='function')registerPlant(base,tip,kind,false);
 meadowMark=kind>=2?32:64;
 stalk(base,tip,th,stem,2);
 meadowMark=64;
 for(let j=0;j<4;j++){
  let k=j*2.39+rot,f=range(.11,.46),p=mix3(base,tip,f),e=range(.099,.24)*h;
  let u=add(p,[cos(k)*e,range(.19,.44)*h,sin(k)*e]);
  let c=tint(stem,j%2?1.23:.81);
  stalk(p,u,th*2,c);
  stalk(u,add(u,[cos(k)*e*.79,range(-.14,.22)*h,sin(k)*e*.79]),th,c,4)
 }
 if(kind===1){
  let p=tip;
  for(let j=0;j<6;j++){
   let q=add(p,[.022*j*h,.072*h,.009*h]);
   stalk(p,q,th*(2.93-.33*j),tint(0xffedba,range(.69,1.13)),2);
   stalk(p,add(p,[.063*h,.104*h,cos(j*4)*.05*h]),th*1.29,0xffdc95);
   p=q
  }
 }else if(kind===2||kind===3){
  meadowMark=32;
  let c=kind===2?pick([0xff6918,0xff5117,0xffb821]):pick([0xfff7df,0xfff9d9,0xffd1ba]);
  let r=range(.054,.084);
  for(let j=0;j<7;j++){
   let a=j*.898+rot;
   stalk(tip,add(tip,[cos(a)*r*1.59,(.42+.33*cos(j*2.1))*r,sin(a)*r*1.59]),r*.82,c,2)
  }
  stalk(tip,add(tip,[0,.046,0]),.073,0xffad27,2)
 }
 flex=0;meadowMark=0
}
function meadows(){
 for(let i=0;i<1650;i++){
  let side=chance(.56)?-1:1,u=range(0,6.2),x=side<0?5-u:9.27+u,z=range(60.25,66.54);
  let b=clamp(u*.53+.19),f=sin(x*2.2)+cos(z*2.63)+sin(z-x*1.31);
  if(f<-.97&&chance(.71))continue;
  marshStem(x,11.205,z,b*range(.51,1.29),f>1.47?2:f<-.35?3:chance(.55)?1:0)
 }
 for(let [x,z,h,r] of [[-2.98,7.96,.45,1.87],[3.53,5.3,.64,2.23],[-13.61,5.88,.79,2.28],[-14,-13,.6,2.54],[13.96,-23,.4,2.81],[-11,-67,.58,3.23],[18,-77,.55,3.56]]){
  springs.push([x,h+.64,z]);
  for(let j=0;j<278;j++){
   let a=2.4*j,l=Math.sqrt(rand())*1.06,X=x+l*r*cos(a),Z=z+l*r*.79*sin(a);
   if(x===-2.98&&X>-1.34||x===3.53&&X<1.72)continue;
   let y=Math.max(-.12,h*(1-l*l)-.161);
   let kind=l>.77?1:sin(a*3)>0?3:2;
   marshStem(X,y,Z,range(.45,1.25)*(l>.77?1.14:.83),chance(.62)?kind:0)
  }
 }
 for(let x of [-24,-20,16,22])for(let j=0;j<100;j++){
  let side=x<0?-22:19;
  let X=clamp(x+range(-1.14,1.14),side-3.61,side+3.61);
  place([0,0,-48],yaw(.39),()=>marshStem(X,3.4,range(5.46,6.16),range(.39,1.21),pick([1,2,3])))
 }
 springs.push([4,12.32,62.3],[10.5,12,62.41])
}
// Particles use stable world-space emitters; changing camera never reseeds them.
function seedFlight(t,dyn,eye,leaf){
 let night=opt.light===2,rain=opt.light===3,gain=opt.wind?opt.breeze:0;
 for(let i=0;i<(night?321:475);i++){
  let f=i*1.61321,k=t*(.071+.022*cos(f))*(night?1:rain?1.62:1),phase=k+i*.7145;
  let u=phase-floor(phase),m=sin(PI*u),a=sin(f*3.2);
  let petal=i%3===0,source=night?springs:petal?bloomPoints:leafPoints,p=source[(i*41)%source.length];
  if(night){
   let q=add(p,[sin(f*17)*3.6+.56*sin(t*.62+f),.51+sin(t*.75+f*28)*.67+a*.31,cos(f*37)*2.54+.42*cos(f-t*.89)]);
   let s=.042*m*(.71+.41*sin(t*3.41+f))*clamp((Math.hypot(...sub(q,eye))-.36)/2.2);
   dyn(q,I,s,s,s,0xcaff75,26)
  }else{
   let h=petal?Math.min(15.1,p[1]-.09):p[1]-.19;
   let q=add(p,[(petal?2.46:4.78)*a+gain*(u*(petal?3:17)+m*sin(f+t*2.23)),.27*sin(f+t*1.65)*m-h*u,(petal?.62:4)*cos(f*12)+gain*(u*6+sin(f+t*.73)*1.13)]);
   let s=(petal?.075:.179)*(.87+.26*a)*clamp(m*3)*clamp((Math.hypot(...sub(q,eye))-.28)/3.3);
   const rot=compose(yaw(f+t*2.38),roll(t*3.75+f));
   if(!petal&&leaf)leaf(q,rot,s,f);
   else dyn(q,rot,s,s*.24,s*.69,petal?0xffceee:i%4?0xffc039:0xe26d0c,15)
  }
 }
}
