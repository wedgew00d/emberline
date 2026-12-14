// Separate seeds, bounds and draw ranges for litter (1), deadwood (2) and
// the small plants around them (4). None of these change the city RNG.
const understory={stats:{},contacts:[],visible:0,calls:0};
function floorMode(){return fanMode()?opt.litter:0}
// 1 hides the orphaned railing clips, 2 also hides the old litter blocks.
function floorRetirement(){const m=floorMode();return m&1?2:m?1:0}
const snags=[
 [[-18.26,.133,-42.64],[-18.61,.15,-44.12],[-18.83,.085,-45.16],[-19.31,.05,-46.81],[-19.84,-.2,-48.33]],
 [[12.02,.13,-32.43],[12.14,.1,-33.18],[11.95,.16,-33.97],[11.65,.015,-34.93],[11.39,-.18,-35.89]]
];
// In the first ring the grain runs out into irregular shards. Keep the
// polar coordinates continuous across the seam for the heartwood shader.
function brokenWood(mesh,at,n,r){
 const {tri,quad,vertex}=mesh,base=at(0,0),R=base.radius;
 const normal=mul(base.axis,-1);
 const ring=Array.from({length:n},(_,i)=>at(0,i*TAU/n).point);
 // Recover the real axis, independent of the two fluted radii.
 const mid=ring.reduce((p,q)=>add(p,mul(q,1/n)),[0,0,0]);
 const root=vertex(add(mid,mul(normal,R*.052)),normal,0x724224,8,0,0);
 let prev;
 for(let i=0;i<=n;i++){
  const a=TAU*i/n,d=sub(ring[i%n],mid),dir=norm(d),split=.52+.37*sin(a*5)+.2*sin(a*13);
  const h=R*(.081+r(.06,.36)*split),row=[];
  for(const [u,k,c] of [[.38,.036,0xb47639],[.69,.069,0xd47f39],[.89,h/R,0xde9853],[.98,h/R*.88,0x674324],[1,0,0x423225]]){
   let p=add(add(mid,mul(d,u)),mul(normal,k*R));
   row.push(vertex(p,norm(add(normal,mul(dir,u>.95?1.2:-.2))),tint(c,r(.81,1.06)),8,u*cos(a),u*sin(a)))
  }
  if(prev){
   tri(root,prev[0],row[0]);
   for(let j=1;j<row.length;j++)quad(prev[j-1],prev[j],row[j],row[j-1])
  }
  prev=row
 }
 for(let i=0;i<n*1.5;i++){
  const k=floor(r(0,n)),d=sub(ring[k],mid),side=norm(cross(normal,d)),u=r(.48,1);
  const foot=add(mid,mul(d,u)),tip=add(add(foot,mul(normal,r(.17,1.34)*R*(.66+.46*sin(k*5*TAU/n)))),mul(d,r(-.05,.31)));
  const w=R*r(.025,.137),c=tint(u>.86?0x79522f:0xc87c37,r(.6,1.16));
  const p=vertex(tip,normal,tint(c,1.24),8,.45,.54);
  let prev;
  for(let j=0;j<=4;j++){
   const dir=add(mul(side,cos(j*PI/2)),mul(norm(d),sin(j*PI/2)*.48));
   let v=vertex(add(foot,mul(dir,w)),norm(dir),tint(c,j===1?.52:.79),8,.14*j,.61);
   if(j)tri(prev,v,p);prev=v
  }
 }
}
// A folded fan has two lobes, a slit and a narrow stem. The curled
// elliptical alternative shares the packed UVs (offset by four).
function litterBlade(mesh,r,p,a,L,c,fan,fold,flex){
 const {vertex,tri,quad}=mesh,D=[cos(a),0,sin(a)],S=[-sin(a),0,cos(a)];
 const roll=r(-.6,.6)*fold,width=fan?r(.58,.89):r(.22,.36);
 function v(x,z,y,u,t,w,col=c){
  const n=norm(add(add(I[1],mul(S,-roll-x*fold*1.7)),mul(D,(.57-t)*fold)));
  const q=add(p,add(mul(D,L*z),mul(S,L*x)));
  q[1]+=L*(y+roll*x);
  return vertex(q,n,col,7,u+(fan?0:4),t,w*flex)
 }
 const b=v(0,0,.019,0,0,0,tint(c,.72));
 tri(b,v(-.023,.103,.019,-.03,.1,0),v(0,-.44,.014,0,-.4,0,tint(c,.57)));
 if(fan){
  let prev;
  for(let j=-5;j<=5;j++){
   const u=j/5,h=abs(u),a=u*1.04,t=(j===0?r(.62,.78):r(.91,1.04))*(1-.2*h*h);
   const x=width*sin(a)*t,z=cos(a)*t,y=.023+fold*(.63*x*x+.19*z+(j%2?.078:0));
   const tip=v(x,z,y,u,t,1,tint(c,r(.93,1.14)));
   if(j>-5)tri(b,prev,tip);
   prev=tip
  }
 }else{
  let row=[b,b,b];
  for(let j=1;j<=4;j++){
   const t=j*.2,x=width*sin(t*PI)**.7,y=fold*t*t*.41+.022;
   const next=[-1,0,1].map(s=>v(x*s,t,y+abs(s)*fold*r(.046,.18),s,t,t,tint(c,s?.93:1.07)));
   for(let k=0;k<2;k++)if(j===1)tri(b,next[k],next[k+1]);else quad(row[k],next[k],next[k+1],row[k+1]);
   row=next
  }
  let end=v(0,1,.022+fold*.57,0,1,1);
  tri(row[0],end,row[1]);tri(row[1],end,row[2])
 }
}
// Contact-sized moss cushions, sporophytes, trefoils, and gilled caps.
// All dimensions supplied in metres, including on the submerged trunks.
function smallGarden(mesh,r,stats,tufts){
 const {vertex,tri,quad}=mesh,up=I[1];
 function stalk(a,b,w,col){
  const [u,v]=basis(norm(sub(b,a)));
  for(const d of [u,v]){
   const side=mul(d,w),n=norm(cross(sub(b,a),d));
   quad(vertex(sub(a,side),n,tint(col,.48),5),vertex(add(a,side),n,tint(col,.62),5),
        vertex(add(b,side),n,col,5),vertex(sub(b,side),n,col,5))
  }
 }
 function mushroom(p,H){
  stats.caps++;
  const w=H*r(.22,.43),h=add(p,[r(-.2,.2)*H,H,r(-.18,.18)*H]),mid=add(mix3(p,h,.52),[.04*H,0,-.08*H]);
  stalk(p,mid,H*.06,0xd8ab73);stalk(mid,h,H*.049,0xffdc93);
  const tinting=r(.68,1.09),curve=r(.58,1.13),phase=r(0,TAU);
  let prev;
  for(let j=0;j<=12;j++){
   const a=j*TAU/12,d=[cos(a),0,sin(a)],dy=.08*sin(3*a+phase)+.11*cos(a);
   const row=[[0,.81,0xde9644],[.63,.62,0xc46824],[1,.001,0xb96018],[.97,-.096,0xffcd68],[.07,.044,0xe3ac5e]].map(([k,y,c],i)=>
    vertex(add(h,add(mul(d,w*k),mul(up,w*(curve*y+k*dy)))),norm(add(mul(d,k),mul(up,[1,.73,.34,-1,-1][i]))),tint(c,tinting),10,j/12,i*.25));
   if(j)for(let k=1;k<5;k++)quad(prev[k-1],row[k-1],row[k],prev[k]);
   prev=row
  }
 }
 function colony(p,H,n){
  for(let i=0;i<n;i++){
   const a=r(0,TAU),s=i?H*r(.43,1.29):0;
   mushroom(add(p,[cos(a)*s,-.013,sin(a)*s]),i?H*r(.42,.81):H)
  }
 }
 function trefoil(p,H){
  const h=add(p,[r(-.4,.4)*H,H,r(-.3,.3)*H]),angle=r(0,TAU);
  stalk(p,h,H*.019,0x98a941);
  for(let j=0;j<3;j++){
   const a=angle+j*TAU/3,L=H*r(.39,.63),d=[cos(a),r(-.23,.53),sin(a)],s=cross(up,d);
   const c=tint(0x91ac37,r(.63,1.08));
   const at=(x,t)=>vertex(add(h,mul(add(add(mul(d,t),mul(s,x)),mul(up,abs(x)*.35+.27*t*(1-t))),L)),
    norm(add(up,mul(s,-x))),c,11,x,t);
   let root=at(0,0),last;
   for(let [x,t] of [[-.52,.59],[-.36,.96],[-.16,1],[0,.89],[.16,1],[.36,.96],[.52,.59]]){
    let v=at(x,t);if(last)tri(root,last,v);last=v
   }
  }
  stats.trefoils++
 }
 function moss(p,L,dense){
  stats.moss++;
  const h=L*r(.31,.61),col=tint(0x7d9227,r(.48,1.13));
  const site=(a,t)=>add(p,[cos(a)*L*t,h*(1-t*t),sin(a)*L*t*.74]);
  const top=vertex(site(0,0),up,col,12);
  let prev;
  for(let j=0;j<=9;j++){
   const a=TAU*j/9,n=norm([cos(a),.73,sin(a)]);
   const row=[.69,1.13].map((t,k)=>vertex(site(a,t),n,tint(col,k?.23:r(.66,1.03)),12));
   if(j){tri(top,prev[0],row[0]);quad(prev[0],prev[1],row[1],row[0])}
   prev=row
  }
  // Thin irregular fans break the rim of a cushion at grazing angles.
  // Own random stream and near-only batch for standard and high quality.
  if(tufts&&!bootProfile.lite){
   const rnd=bankRng(52591+stats.moss),N=dense?22:5;
   for(let j=0;j<N;j++){
    const a=rnd(0,TAU),t=rnd(.38,.96),start=site(a,t);
    const d=[cos(a),0,sin(a)],s=cross(up,d),size=L*rnd(.11,.39);
    const b=add(start,[0,-.096*L,0]),side=mul(s,L*.062);
    const tip=add(start,add(mul(up,size),mul(d,t*size)));
    const normal=norm(add(up,mul(d,rnd(.21,1.17))));
    const base=tint(col,rnd(.34,.83));
    tufts.tri(tufts.vertex(sub(b,side),normal,base,9),tufts.vertex(add(b,side),normal,base,9),
     tufts.vertex(tip,normal,tint(col,rnd(.85,1.56)),9));
    stats.filaments++
   }
  }
  if(!dense)return;
  for(let j=0;j<31;j++){
   const a=r(0,TAU),t=sqrt(r())*.97,b=site(a,t),h=L*r(.12,.35);
   const d=[cos(a),0,sin(a)],s=mul(cross(d,up),L*.046),n=norm(add(up,d));
   const tip=add(b,add(mul(up,h),mul(d,t*h)));
   tri(vertex(sub(b,s),n,tint(col,.57),9),vertex(add(b,s),n,col,9),vertex(tip,n,tint(col,r(1,1.76)),9));
   if(j%11===0)stalk(b,add(tip,[.002,h,.002]),.0012,0xd3a334)
  }
 }
 return {colony,moss,trefoil}
}
function makeUnderstory(emit){
 const contacts=[],stats={trunks:0,leaves:0,caps:0,trefoils:0,moss:0,filaments:0,bytes:0,triangles:0,cells:0};
 function send(mesh,bed,ends,near=false){
  const batch=mesh.flush();if(!batch)return;
  stats.cells++;stats.bytes+=batch.v.byteLength+batch.indices.byteLength;
  stats.triangles+=batch.indices.length/3;
  emit({...batch,layer:4,bed,ends,near})
 }
 for(const [id,pts] of snags.entries()){
  const wood=boleBatch(),tufts=boleBatch(),r=bankRng(3190+id),garden=smallGarden(wood,r,stats,tufts),plants=colonize(wood,605+id);
  const R=id?.261:.382;
  const at=growAxis(wood,pts,R,.19,68,44,381+id);
  brokenWood(wood,at,44,r);barkPlates(wood,at,571+id,96,false);stats.trunks++;
  for(let j=0;j<31;j++){
   const f=j/30,q=grainCurve(pts,f),T=at(f,0).axis,w=at(f,0).radius;
   if(j>0&&abs(q[1])<w)contacts.push([q[0],q[2],Math.atan2(T[2],T[0]),.146,sqrt(w*w-q[1]*q[1])*.94,.69])
  }
  // Follow the transported frame around bends rather than assuming the
  // original horizontal basis still points up.
  function crest(f,offset){
   const angle=Math.atan2(at(f,PI/2).radial[1],at(f,0).radial[1])+offset;
   const s=at(f,angle);s.point=at.surface(f,angle)[0];return s
  }
  for(let k=0;k<4;k++){
   const s=crest([.14,.329,.432,.72][k],[1.37,-1.23,.43,-.89][k]),d=s.radial;
   const p=sub(s.point,mul(d,.067)),q=add(s.point,add(mul(d,[.125,.241,.384,.121][k]),mul(s.axis,[-.24,.12,-.21,-.087][k])));
   const end=add(q,add(mul(d,.084),mul(s.axis,-.09)));
   const fork=growAxis(wood,[end,q,p],k===2?.048:.026,.11,9,10,43+k);
   if(k===2)brokenWood(wood,fork,10,r);
   if(k===2)growAxis(wood,[q,add(end,[.104,.156,-.07])],.04,.011,5,6,619);
   if(k===1||k===3)plants.brackets(crest(.12+.087*k,1.19),.082)
  }
  for(let j=0;j<165;j++){
   const f=r(.014,.81),s=crest(f,.43*sin(19*f)+r(-.79,.76));
   if(s.point[1]<.058)continue;
   garden.moss(sub(s.point,[0,.012,0]),r(.043,.137),j%3===0);
   if(j%10===0)garden.trefoil(s.point,r(.064,.146))
  }
  for(const f of [.105,.46,.59])garden.colony(crest(f,-.31).point,r(.073,.137),5);
  for(const f of [.182,.348,.62,.7])plants.fern(crest(f,.52),r(.24,.48),4);
  // Dry pockets gather leaves right at the crown of each log.
  const trapped=boleBatch(),ends=[0];
  for(let j=0;j<51;j++){
   let s=crest(r(.046,.66),r(-.65,.65));
   let p=add(s.point,mul(s.radial,.012));
   litterBlade(trapped,r,p,r(0,TAU),r(.061,.132),tint(0xef9916,r(.51,1.2)),true,r(.16,.62),0);
   ends.push(trapped.size)
  }
  stats.leaves+=ends.length-1;send(trapped,3,new Uint32Array(ends));
  send(wood,2);send(tufts,2,null,true)
 }
 // Concrete breakage on the railway varies in height. Read the surviving
 // oriented slabs, not the megatree's collision proxy or retired debris.
 const ledges=[];
 for(const b of bins.values()){
  if(b.edition===1||b.min[1]>17||b.max[1]<17||b.min[0]>-11||b.max[0]<-35)continue;
  const a=b.items;
  for(let i=0;i<a.length;i+=14){
   if(a[i+13]!==CON||a[i+1]!==17||abs(a[i+7])<.2)continue;
   const [x,y,z]=apply(yaw(-.39),[a[i],a[i+1],a[i+2]+48]);
   if(x>=-34&&x<=-16&&abs(z)<5)ledges.push([x,z,abs(a[i+7])*.5+17,Math.hypot(a[i+3],a[i+5])*.5,Math.hypot(a[i+9],a[i+11])*.5])
  }
 }
 function support(x,z,rail){
  if(!rail){
   const i=Math.round(x/.72),j=Math.round((z-60.637)/.72);
   if(!platformTiles.has(i*32+j))return 11.155;
   return j===2?11.2475:11.212
  }
  let h=16.685;
  if(abs(x-Math.round(x))<.175&&(abs(z+1.5)<1.39||abs(z-1.83)<1.39))h=16.93;
  if([-2.21,-.82,1.1,2.56].some(k=>abs(k-z)<.12))h=17.137;
  for(const [u,v,y,w,d] of ledges)if(abs(x-u)<w&&abs(z-v)<d)h=Math.max(y,h);
  return h
 }
 // Local humus lenses. The ridge comes from the same function that
 // seats the leaves. The low skirts intersect the deck on broken tiles.
 function bed(id,x,z,w,d,h,rail=false){
  const r=bankRng(393814+id),soil=boleBatch(),flora=boleBatch(),leaves=boleBatch(),tufts=boleBatch(),garden=smallGarden(flora,r,stats,tufts);
  const base=rail?16.685:11.212,phase=r(0,TAU),ends=[0];
  const pos=(x,y,z)=>rail?railPoint(x,y,z):[x,y,z];
  function rise(u,v){
   const edge=1-u*u-v*v+.14*sin(11*u+phase)*cos(8*v+phase)+.08*sin(17*v-u*13);
   return Math.max(0,edge)*h*(.88+.15*sin(6*u+phase)*sin(7*v)+.09*cos(16*v+u*10))
  }
  function seat(u,v){
   const X=x+w*u,Z=z+d*v,y=support(X,Z,rail);
   return pos(X,Math.max(y,rise(u,v)>0?base+rise(u,v):y),Z)
  }
  let prev;
  for(let j=0;j<=22;j++){
   const row=[];
   for(let i=0;i<=14;i++){
    const u=i/7-1,v=j/11-1,a=rise(u,v);
    const p=pos(x+w*u,base+(a?a:rail?-.02:-.067),z+d*v);
    const col=tint(rail?0x4d361c:0x56341c,r(.48,1.11));
    row.push(soil.vertex(p,norm([u*.24,1,v*.21]),col,9));
    if(i&&j&&(a||rise(u-.14,v-.09)||rise(u-.14,v)||rise(u,v-.09)))soil.quad(prev[i-1],prev[i],row[i],row[i-1])
   }
   prev=row
  }
  send(soil,5);
  const N=Math.ceil(w*d*(rail?243:460));
  for(let i=0;i<N;i++){
   const a=r(0,TAU),rad=sqrt(r())*(r()<.23?1.29:1.02),u=cos(a)*rad,v=sin(a)*rad;
   const p=seat(u,v),old=r()<.57,loose=!old&&rad<.94,fan=r()<.63;
   const L=r(.071,.169)*(fan?.87:1.26),color=old?[0x79441c,0x9e5221,0xb75419,0x884221]:[0xd56b15,0xe99814,0xffbd19,0xffce30,0xf7971c];
   p[1]+=old?.002:r(.003,.016);
   litterBlade(leaves,r,p,a+r(-2.3,2.3),L,tint(color[floor(r(0,color.length))],r(.65,1.01)),fan,
    r(.08,loose?.94:.42),loose&&r()<.22?r(.12,.47):0);
   ends.push(leaves.size)
  }
  stats.leaves+=N;send(leaves,1,new Uint32Array(ends));
  function patch(u,v,L,fruit){
   const p=seat(u,v);
   for(let j=0;j<20;j++){
    const a=r(0,TAU),t=sqrt(r())*L;
    let q=seat(u+cos(a)*t/w,v+sin(a)*t/d);
    garden.moss(q,r(.037,.096),j<6);
    if(j%4===0)garden.trefoil(q,r(.066,.178))
   }
   if(fruit)garden.colony(p,L*.7,6)
  }
  for(let j=0;j<(rail?7:4);j++)patch(r(-.73,.73),r(-.75,.75),r(.13,.255),j%3===0);
  if(id===2){patch(.03,.08,.285,true);patch(-.41,-.09,.181,false);patch(-.47,.46,.295,true);patch(-.67,.34,.149,true)}
  if(id===80){patch(.36,-.54,.185,true);patch(-.18,-.07,.169,true)}
  for(let j=0;j<56;j++){
   const a=r(0,TAU),t=r(.87,1.14);
   garden.moss(seat(t*cos(a),t*sin(a)),r(.018,.065),j%7===0)
  }
  for(let j=0;j<7;j++){
   let u=r(-.86,.86),v=r(-.83,.83),q=seat(u,v),len=r(.3,.71),a=r(0,TAU),dir=[cos(a),0,sin(a)];
   q[1]+=.011;
   const over=t=>seat(u+dir[0]*len*t/w,v+dir[2]*len*t/d);
   const mid=over(.44),end=over(1);
   mid[1]+=.035;end[1]+=.003;
   growAxis(flora,[q,mid,end],.015,.005,5,5,id+j,'strand');
   growAxis(flora,[mid,add(mid,mul(yaw(a+.64)[0],len*.36))],.008,.002,2,4,j,'strand')
  }
  send(flora,4);send(tufts,4,null,true)
 }
 for(const [i,p] of [
  [6.33,64.34,.85,1.68,.131],[6.11,62.42,1.15,1.49,.164],[9.88,63.71,1.03,1.56,.128],
  [9.22,61.39,1.32,.88,.112],[6.71,66.63,.72,1.06,.078],[10.34,66.59,.81,1.63,.114],
  [4.08,64.39,1.38,.84,.105],[2.02,62.18,.83,1.59,.146],[12.24,62.96,.96,1.07,.098],
  [7.46,61.12,.81,.55,.059],[8.98,64.96,.37,.61,.067],[7.12,63.25,.46,.68,.072]
 ].entries())bed(i,...p);
 for(const [i,p] of [
  [-19.56,1.65,2.72,1.45,.54],[-21.27,-.93,2.88,1.48,.5],[-18.73,-1.1,2.02,1.36,.372],
  [-23.6,3.29,2.9,1.35,.53],[-24.92,-2.26,2.51,1.58,.46],[-27.4,1.17,2.46,1.65,.383],
  [-21.34,3.85,1.87,.83,.494],[-28.7,-2.15,2.16,1.57,.434],[-25.82,3.86,1.74,.91,.37]
 ].entries())bed(i+80,...p,true);
 const r=bankRng(792),sprinkle=boleBatch(),ends=[0];
 for(let i=0;i<245;i++){
  let x=r(5.1,11.2),z=r(60.79,67.91);
  if(i%3===0)x=(Math.round(x/.72)-.5)*.72+r(-.064,.064);
  const p=[x,support(x,z,false)+.002,z];
  litterBlade(sprinkle,r,p,r(0,TAU),r(.067,.152),tint(i%3?0xffb21e:0xbb5e1b,r(.63,1.08)),true,r(.12,.43),0);
  ends.push(sprinkle.size)
 }
 stats.leaves+=ends.length-1;send(sprinkle,1,new Uint32Array(ends));
 return {...stats,contacts}
}
// Short eddies along each side of the trunk. Analytic phase lets the
// water pass, reflected view and paused comparison share one position.
function caughtLeaves(t,c,mesh,stamp){
 let count=0;
 for(const [id,path] of snags.entries()){
  if(Math.hypot(...sub(c.eye,path[1]))>19)continue;
  const r=bankRng(90012+id);
  for(let i=0;i<104;i++){
   let phase=r(0,TAU),f=clamp([.025,.203,.268,.586,.63][i%5]+r(-.076,.061)+sin(t*.79+phase)*.024);
   const p=grainCurve(path,f),v=norm(sub(grainCurve(path,f+.005),p));
   const w=(i%3?-1:1)*(mix(id?.3:.425,.22,f)+r(-.074,.28)+.064*cos(phase+t*1.22));
   const x=p[0]-w*v[2],z=p[2]+w*v[0],a=phase+.35*sin(t+phase),L=r(.047,.109);
   const y=.008+.006*sin(2.1*t-x*.76-z*1.4),col=tint(i%3?0xf8b524:0xcc5c15,r(.64,1.15));
   if(i>=opt.carpet*46||i>=opt.wrack*70)continue;
   const foot=[x,y,z];let last;
   for(let j=-4;j<=4;j++){
    const u=j*.26,k=L*(j?1:.69),tip=[x+k*cos(a+u),y+L*(.07+.044*cos(11*u+t*2)),z+k*sin(a+u)];
    if(last)mesh.tri(foot,last,tip,tint(col,1+.12*sin(j*7.8)),165);
    last=tip
   }
   stamp(x,z,a,L*.52,L*.44,.23);count++
  }
 }
 return count
}
