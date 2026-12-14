// Detail layers have their own random stream. Changing a prop must never move an old tree.
let furnishing=-1,meadowMark=0;
let flex=0,growing=false,growthCount=0,adding=false,carProxy=false,proxyCount=0,fineSeed=299713,fineCount=0,grade=-1;
const radii=[570,139,65,30,14];
const craft=new Map(),detailHistogram=[0,0,0,0,0],measure={cells:0,runs:0};
const CABIN=16,ENAMEL=17,BULB=18,REED=19,OXIDE=20;
function extra(fn){
 const original=seed;adding=true;seed=fineSeed;
 fn();
 fineSeed=seed;seed=original;adding=false
}
function layer(g,fn){let old=grade;grade=g;fn();grade=old}
// Each instance occupies 36 bytes. XYZ stays in world-space float. Axes include size.
// Keep short pages in sparse cells and concatenate by layer only at GPU upload.
function packDetail(x,y,z,w,h,d,c,m,axes){
 const scale=Math.max(w,h,d),g=grade<0?(scale>=2.1?1:scale>=.46?2:scale>=.125?3:4):grade;
 // Only omit fine urban decoration after all procedural decisions. Keep the
 // coach, the occupied platform, structure, collision and plant anchors intact.
 if(bootProfile.lite && g>=2 && !growing && !meshProxy && !carProxy && furnishing<0 &&
    !(abs(x)<23 && z>58 && z<74) && m!==REED && m!==24 &&
    (g>=3 || y>24 || abs(x)>32 || z< -85 || z>81))return;
 const l=[48,32,20,12,8][g],key=((floor(x/l)+1024)*2048+floor(z/l)+1024)*2048+floor(y/l)+g*1e10+(growing?1e11:0)+edition*3e11;
 let cell=craft.get(key);
 if(!cell){
  cell={lod:g,edition,growth:growing,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity],n:0,parts:[]};
  craft.set(key,cell)
 }
 let page=cell.tail;
 if(!page||page.used===page.f.length){
  let f=new Float32Array(page?2304:576);
  page={f,s:new Int16Array(f.buffer),u:new Uint8Array(f.buffer),used:0};
  cell.parts.push(page);cell.tail=page
 }
 let i=page.used,pageF=page.f;pageF[i]=x;pageF[i+1]=y;pageF[i+2]=z;
 let j=i*2+6,a=axes[0],b=axes[1],e=axes[2];
 for(let k=0;k<3;k++){
  let A=Math.round(a[k]*w*1024),B=Math.round(b[k]*h*1024),C=Math.round(e[k]*d*1024);
  if(Math.max(abs(A),abs(B),abs(C))>32767)throw Error("Oversized detail");
  page.s[j+k]=A;page.s[j+k+3]=B;page.s[j+k+6]=C;
  let r=(abs(A)+abs(B)+abs(C))/2048,p=pageF[i+k];
  cell.min[k]=Math.min(cell.min[k],p-r);cell.max[k]=Math.max(cell.max[k],p+r)
 }
 let t=i*4+30;page.u[t]=c>>16;page.u[t+1]=c>>8;page.u[t+2]=c;page.u[t+3]=m+128;page.u[t+4]=g?radii[g]:0;page.u[t+5]=flex;
 if(furnishing>=0)(page.fittings??=[]).push(t+3,furnishing);
 if(meadowMark)(page.flora??=[]).push(t+3,meadowMark);
 if(meshProxy)(page.mesh??=[]).push(t+3);
 page.used+=9;cell.n++;fineCount++;detailHistogram[g]++
}
const census={base:0,detailed:0,living:0,delta:0,treeDelta:0};
function worldCount(){
 const d=opt.dense,g=d&&opt.grove,r=d&&opt.ruins;
 return (census.base||count)+(d?(census.detailed||fineCount)-proxyCount:0)
  -(d&&!g?(census.living||growthCount):0)+(r?census.delta+(g?census.treeDelta:0):0)
}
// Merge equal adjacent horizontal cells before emitting relief, omitting empty spans.
function relief(cols,rows,s,field,emit){
 for(let j=0;j<rows;j++){
  let prev=0,start=0;
  for(let i=0;i<=cols;i++){
   let v=i===cols?0:field(i,j);
   if(v)measure.cells++;
   if(v===prev)continue;
   if(prev){emit((start+i-cols)*s*.5,(j+.5)*s,(i-start)*s,s,prev);measure.runs++}
   prev=v;start=i
  }
 }
}
function facade(x,z,lo,hi,wall,col,style,detail){
 const frame=pick([0x726d5f,0x635548,0x52605e,0x887869]),trim=tint(col,.81),blind=pick([bone,0x869486,0x8a6656]);
 for(let j=lo;j<hi;j++){
  let y=j*4,b=style===2||(j%5===0&&j>0),lost=chance(.21);
  if(!wall){
   // Recess the glazing by about half a metre. Surviving aluminium, spandrels, vents.
   layer(1,()=>{
    box(x,y+.46,z-.22,3.88,.63,.68,tint(col,range(.62,.86)));
    box(x,y+.83,z-.08,3.94,.115,.87,trim);
    box(x,y+2.11,z-.26,.145,2.46,.26,frame,STEEL);
    if(!lost)box(x,y+2.87,z-.23,3.8,.112,.155,frame,STEEL);
    if(chance(.37))box(x+pick([-.89,.89]),y+1.86,z-.59,1.61,1.93,.14,pick([0x3e5153,0x344546,0x37404b,0x1d2827]),GLASS);
   });
   layer(2,()=>{
    for(let side of [-1,1]){
     box(x+side*1.64,y+2.12,z-.23,.114,2.47,.2,frame,STEEL);
     if(!lost)box(x+side*.83,y+2.09,z-.31,.063,2.34,.112,frame,STEEL);
     if(detail&&chance(.29)){
      let n=int(2,11),u=x+side*.85;
      for(let k=0;k<n;k++)box(u,y+2.72-k*.137,z-.435,1.47,.077,.086,blind,STEEL);
     }
    }
    if(lost&&detail){
     let sign=pick([-1,1]);
     beam([x,y+2.86,z-.25],[x+sign*range(.7,1.66),y+range(1,2.5),z+range(.16,1)],.074,.08,rust);
     for(let k=0;k<5;k++)box(x+range(-1.55,1.55),y+.99,z-.23,.11,range(.18,.54),.06,0x607d7b,GLASS)
    }
   });
  }else{
   layer(1,()=>box(x,y+3.46,z+.4,3.94,.126,.27,trim));
   if(chance(.72))layer(2,()=>{
    for(let dx of [-1.3,-1.13]){
     box(x+dx,y+2,z+.51,.109,4.02,.143,iron,STEEL);
     for(let h of [.48,3.26])box(x+dx,y+h,z+.51,.17,.108,.23,rust,STEEL)
    }
   })
  }
  if(b&&detail)layer(2,()=>{
   for(let k=0;k<6;k++)box(x-1.85+k*.667,y+.4,z+1.12,.056,.67,.068,iron,STEEL);
   box(x,y+.4,z+1.1,4,.046,.056,rust,STEEL);
  });
  if(detail&&chance(.114))layer(2,()=>{
   let u=x+.72,d=z+(b?1.27:.66);
   box(u,y+.7,d-.39,1.41,1,.78,tint(bone,range(.54,.92)),STEEL);
   box(u-.14,y+.68,d,.87,.82,.07,dark,STEEL);
   for(let i=0;i<7;i++)box(u-.14,y+.37+.1*i,d+.048,.87,.046,.05,trim,STEEL);
   for(let dx of [-.52,.52])beam([u+dx,y-.58,z],[u+dx,y+.25,d],.081,.087,rust)
  })
 }
}
function fracture(x,y,z,c,levels){
 layer(2,()=>{
  for(let i=0;i<16;i++){
   let u=x+range(-1.8,1.8),r=range(.11,.76);
   box(u,y+range(-.22,.28),z-.16,r,range(.15,.97),r+.29,tint(c,range(.55,1)));
   if(i%3===0)beam([u,y-.21,z-.2],[u+range(-.62,.62),y+range(.9,3),z+range(-.53,.54)],.055,.06,rust)
  }
  if(levels>1)cable([x-1.93,y+3.8,z-.36],[x+1.9,y+3.45,z-.2],range(.88,3.6),.048,iron,9)
 })
}
