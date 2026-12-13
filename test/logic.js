// Run in node from project root. No browser or npm modules needed.
const fs=require('node:fs'),vm=require('node:vm');
const assert=require('node:assert/strict');
const src=['math','city','patina','detail','rail','habitat','growth','ruins','cameras'].map(name=>fs.readFileSync('src/'+name+'.js','utf8')).join('\n');
const checks=`
makeCity();
assert.equal(count,177569);
assert.equal(towers,1141);
assert.equal(trees,362);
assert.equal(mistSources.length,3);
const baseline=[];
let sum=0,bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
for(let bin of bins.values()){
 assert.equal(bin.items.length%14,0);
 assert.ok(bin.items.every(Number.isFinite));
 sum+=bin.items.length/14;
 for(let j=0;j<3;j++){bounds[j]=Math.min(bounds[j],bin.min[j]);bounds[j+3]=Math.max(bounds[j+3],bin.max[j])}
 for(let i=0;i<bin.items.length;i+=14){
  baseline.push(Buffer.from(new Float32Array(bin.items.slice(i,i+14)).buffer));
  for(let j=3;j<12;j+=3)assert.ok(Math.hypot(...bin.items.slice(i+j,i+j+3))>.001);
 }
}
assert.equal(count,sum);
// Compare the complete static v0.1.0 scene, independently of cell ordering.
const digest=crypto.createHash('sha256').update(Buffer.concat(baseline.sort(Buffer.compare))).digest('hex');
assert.equal(digest,'80f5d855ec2ab8642662ee06ad9ae4cf7c61d80a2ac2155ab212ca7ba816f556');
baseline.length=0;
console.log({count,towers,trees,cells:bins.size,bounds});
assert.equal(paths.length,52);
assert.equal(seed,13351254);
assert.equal(proxyCount,478);
assert.equal(fineCount,1834907);
assert.equal(detailHistogram.reduce((a,b)=>a+b),fineCount);
let opt={dense:true};
assert.equal(worldCount(),2011998);
opt.dense=false;assert.equal(worldCount(),177569);
assert.ok(measure.cells>measure.runs);
const oldFine=fineSeed;
plantCity();assert.equal(seed,13351254);assert.equal(fineSeed,oldFine);
opt.dense=true;assert.equal(worldCount(),2011998);
opt.grove=true;console.log({growthCount,total:worldCount()});
assert.equal(worldCount(),2011998+growthCount);
assert.equal(growthCount,215766);
assert.equal([...craft.values()].reduce((n,c)=>n+(c.growth?c.n:0),0),growthCount);
assert.ok(flex===0&&!growing&&grade===-1);
for(let pins of [springs,leafPoints,bloomPoints])assert.ok(pins.length&&pins.flat().every(Number.isFinite));
const motes=(t,l)=>{
 let n=0,digest=0;
 Object.assign(opt,{light:l,wind:true,breeze:1});
 seedFlight(t,(p,a,w,h,d,c,m)=>{
  assert.ok([w,h,d,...p,...a.flat()].every(Number.isFinite)&&Math.min(w,h,d)>=0);
  assert.equal(m,l===2?26:15);
  digest+=dot(p,[1,2,3])+w;++n;
 },[0,0,0]);
 assert.equal(n,l===2?321:475);
 return digest
};
const check=motes(2.2,0);
assert.notEqual(check,motes(2.9,0));
assert.notEqual(check,motes(2.2,2));
assert.equal(check,motes(2.2,0));
assert.equal(seed,13351254);
rebuildCity();
assert.equal(seed,13351254);assert.equal(fineSeed,oldFine);
assert.equal(worldCount(),2227764);
assert.ok(edition===0&&grade===-1&&!growing&&cutSet===null);
opt.ruins=true;
console.log({stats80,census,active:worldCount()});
assert.equal(worldCount(),2151514);
assert.equal(stats80.cuts,90);assert.equal(stats80.bays,54);
assert.ok(stats80.blocks>4000);
for(const dense of [false,true])for(const grove of [false,true])for(const ruins of [false,true]){
 Object.assign(opt,{dense,grove,ruins});
 let present=b=>!b.edition||b.edition===(dense&&ruins?2:1),n=0;
 for(const cell of bins.values())if(present(cell)&&!(dense&&cell.proxy))n+=cell.items.length/14;
 if(dense)for(const cell of craft.values())if(present(cell)&&(!cell.growth||grove))n+=cell.n;
 assert.equal(n,worldCount());
}
let packed=0;
const jointPlates=[],members=[];
for(const cell of craft.values()){
 let before=packed;
 for(let a of cell.parts){
  assert.equal(a.used%9,0);
  for(let i=0;i<a.used;i+=9){
   if(!Number.isFinite(a.f[i]+a.f[i+1]+a.f[i+2]))throw Error("position");
   const id=a.u[i*4+33]-128;
   if(id<0||id>25)throw Error("palette");
   if(cell.edition===2&&id===STEEL&&cell.lod<=1){
    const c=a.u[i*4+30]*65536+a.u[i*4+31]*256+a.u[i*4+32];
    const axes=[6,9,12].map(j=>Array.from(a.s.subarray(2*i+j,2*i+j+3),v=>v/1024));
    const pos=Array.from(a.f.subarray(i,i+3)),size=axes.map(v=>Math.hypot(...v));
    if(c===0x784026&&abs(size[0]-.69)<.003)jointPlates.push({pos,axes});
    if(size[1]>4&&size[2]>.6)members.push({pos,size,axes:axes.map(norm)});
   }
   for(let k=2*i+6;k<i*2+15;k+=3){
    if(!(a.s[k]||a.s[k+1]||a.s[k+2]))throw Error("zero size")
   }
   packed++
  }
 }
 assert.equal(packed-before,cell.n)
}
assert.equal(packed,fineCount);
// Sample the face of each splice plate, including the two flanges of I-beams.
assert.equal(jointPlates.length,58);
for(const {pos,axes} of jointPlates){
 let contact=false;
 for(const member of members){
  const d=sub(pos,member.pos);
  if(Math.hypot(...d)>member.size[1]*.5+1)continue;
  for(let i=-6;i<=6&&!contact;i++)for(let j=-6;j<=6;j++){
   const v=add(d,add(mul(axes[0],i/12),mul(axes[1],j/12)));
   if(member.axes.every((ax,k)=>abs(dot(ax,v))<=member.size[k]*.5+(k===2?.061:.002))){contact=true;break}
  }
  if(contact)break
 }
 assert.ok(contact,'Detached plate '+pos)
}
console.log('Connected pier joints',jointPlates.length);
console.log({fineCount,proxyCount,detailHistogram,measure});
const detail=[...craft.values()];
const staticCells=[...bins.values()];
for(let i=0;i<paths.length;i++){
 let nearest=1e7,bad=0,mark=null;
 let ends=[pose(i,0,16/9)[0],pose(i,1,16/9)[0]];
 let near=bin=>!bin.min.some((x,k)=>x>Math.max(ends[0][k],ends[1][k])+1||bin.max[k]<Math.min(ends[0][k],ends[1][k])-1);
 let extraCells=detail.filter(near),baseCells=staticCells.filter(near);
 for(let j=0;j<=100;j++){
  let [p,q,f]=pose(i,j/100,16/9);
  let v=norm(sub(q,p));
  assert.ok(p.every(Number.isFinite)&&p[1]>.5);
  assert.ok(Math.hypot(...sub(p,q))>1&&f>25&&f<=95);
  let r=basis(v);
  assert.ok(abs(dot(r[0],r[1]))<1e-6&&abs(dot(r[1],v))<1e-6);
  for(let cell of extraCells){
   if(p.some((x,k)=>x<cell.min[k]-.42||x>cell.max[k]+.42))continue;
   for(let page of cell.parts)for(let k=0;k<page.used;k+=9){
    let x=p[0]-page.f[k],y=p[1]-page.f[k+1],z=p[2]-page.f[k+2],v=page.s,d=0;
    if(x*x+y*y+z*z>576)continue;
    for(let t=k*2+6;t<k*2+15;t+=3){
     let a=v[t]/1024,b=v[t+1]/1024,c=v[t+2]/1024,L=a*a+b*b+c*c;
     let u=Math.max(0,abs(x*a+y*b+z*c)-.5*L);
     d+=u*u/L;
     if(d>.09)break
    }
    if(d<.09){if(!bad)console.log('hit',i+1,j,Array.from(page.f.slice(k,k+3)),cell.edition);bad++;mark=[j,page.f.slice(k,k+3)]}
   }
  }
  for(let bin of baseCells){
   // Distant car proxies fill the interior and are never drawn on the four inside paths.
   if(i>=38&&i<42&&bin.proxy)continue;
   if(p.some((x,k)=>x<bin.min[k]-4||x>bin.max[k]+4))continue;
   let arr=bin.items;
   for(let k=0;k<arr.length;k+=14){
    let x=p[0]-arr[k],y=p[1]-arr[k+1],z=p[2]-arr[k+2];
    if(x*x+y*y+z*z>40000)continue;
    let d=0;
    for(let u=k+3;u<k+12;u+=3){
     let L=arr[u]*arr[u]+arr[u+1]*arr[u+1]+arr[u+2]*arr[u+2];
     let dd=Math.max(0,abs(x*arr[u]+y*arr[u+1]+z*arr[u+2])-.5*L);d+=dd*dd/L;
    }
    if(d<nearest){nearest=d;mark=[j,arr.slice(k,k+3)]}
    if(d<.09)bad++
   }
  }
 }
 console.log(i+1,paths[i][0],{collisions:bad});
 if(bad){console.log(mark);process.exitCode=1}
}
`;
vm.runInThisContext('(function(assert,crypto){'+src+'\n'+checks+'})')(assert,require('node:crypto'));
