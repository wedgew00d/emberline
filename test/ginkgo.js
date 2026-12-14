// Crown geometry, per-bud thinning, legacy controls and reproducibility.
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const code=['math','city','patina','detail','rail','habitat','growth','ruins','spillway','shore','arbor','ginkgo','cameras']
 .map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const opt={arbor:7,crown:7,leafFill:1,organic:true,ruins:true,grove:true,dense:true,light:4,wind:true,breeze:1};
function test(){
 makeCity();plantCity();rebuildCity();
 const random=[seed,fineSeed];
 for(const key of ['dense','grove','organic','ruins','arbor','inspect','indirect','lightDebug']){
  const x=opt[key];opt[key]=!x;assert.equal(fanMode(),0);opt[key]=x
 }
 for(const [m,n] of [[1,.5],[3,1.5],[5,.5],[7,1.5],[0,0]]){
  opt.crown=m;opt.leafFill=2;assert.equal(fanLevel(),n)
 }
 opt.crown=7;opt.leafFill=-1;assert.equal(fanLevel(),0);
 opt.leafFill=1;
 for(const fine of [false,true]){
  const {v,idx}=fanTemplate(fine);
  assert.ok(v.every(Number.isFinite)&&idx.every(i=>i*4<v.length));
  assert.equal(idx.length,3*(fine?21:6))
 }
 const eyes=paths.slice(57).flatMap((_,i)=>Array.from({length:11},(_,j)=>pose(i+57,j/10,16/9)[0]));
 const bake=()=>{
  let h=crypto.createHash('sha256'),totals=[0,0,0,0],nearest=Infinity;
  const stats=makeFans(({v,indices,pos,rad,data})=>{
   assert.ok(pos.every(Number.isFinite)&&rad>0&&v.length%7===0);
   assert.ok(indices.every(i=>i*7<v.length)&&indices.length%3===0);
   assert.ok(data.every(Number.isFinite)&&data.length%13===0);
   const near=eyes.filter(p=>Math.hypot(...sub(p,pos))<rad+1);
   function check(a,i){
    const x=a[i],y=a[i+1],z=a[i+2];
    assert.ok(Number.isFinite(x+y+z));
    assert.ok(Math.hypot(x-pos[0],y-pos[1],z-pos[2])<rad);
    for(const p of near)nearest=Math.min(nearest,(x-p[0])**2+(y-p[1])**2+(z-p[2])**2)
   }
   for(let i=0;i<v.length;i+=7)check(v,i);
   const ranks=[];
   for(let i=0;i<data.length;i+=13){
    check(data,i);
    const a=data.subarray(i+3,i+6),b=data.subarray(i+6,i+9);
    assert.ok(Math.hypot(...a)>.05&&Math.hypot(...b)>.05&&Math.abs(dot(a,b))<.005*Math.hypot(...a)*Math.hypot(...b));
    assert.ok(data[i+9]>=0&&data[i+9]<=1&&data[i+10]>=0&&data[i+10]<=1);
    ranks.push(data[i+12])
   }
   assert.ok(ranks.every((v,i)=>v>=0&&v<1.5&&(!i||v>=ranks[i-1])));
   for(let i=0;i<4;i++){
    const n=fanCount(ranks,i*.5);
    assert.equal(n,ranks.filter(r=>r<i*.5).length);
    totals[i]+=n
   }
   h.update(v);h.update(indices);h.update(data)
  });
  assert.equal(totals[0],0);
  assert.equal(totals[3],stats.leaves);
  assert.ok(totals[1]>0&&totals[2]>totals[1]&&totals[2]<totals[3]);
  assert.ok(stats.spurs>stats.sprays&&stats.groups>1&&stats.bytes<16*1024*1024);
  console.log(stats,totals,Math.sqrt(nearest));
  assert.ok(nearest>.09);
  return h.digest('hex')
 };
 assert.equal(bake(),bake());
 fans.airCount=0;fans.air=new Float32Array(13*475);
 seedFlight(2.47,()=>{},eyes[0],shedFan);
 assert.ok(fans.airCount>0&&fans.airCount*13<=fans.air.length&&fans.air.every(Number.isFinite));
 assert.deepEqual([seed,fineSeed],random)
}
eval(code+'\n('+test.toString()+')()')
