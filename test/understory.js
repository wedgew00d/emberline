// Run from the project root. No WebGL context required.
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const code=['math','city','patina','detail','rail','habitat','growth','ruins','spillway','shore','arbor','ginkgo','cameras','stride','understory']
 .map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const opt={litter:7,crown:7,arbor:7,organic:true,ruins:true,grove:true,dense:true,carpet:1,wrack:1};
function test(){
 makeCity();plantCity();rebuildCity();buildSolids();
 let clips=0;
 for(const b of craft.values())if(b.min[2]<=60&&b.max[2]>=60)for(const page of b.parts)
  for(let i=0;i<page.used;i+=9)if(page.u[4*i+35]===251&&page.u[4*i+33]===129)clips++;
 assert.equal(clips,2);
 for(const [mode,k] of [[7,2],[4,1],[2,1],[1,2],[0,0]]){
  opt.litter=mode;assert.equal(floorRetirement(),k)
 }
 opt.litter=7;
 const before=[seed,fineSeed];
 const eyes=paths.slice(47).flatMap((_,i)=>Array.from({length:41},(_,j)=>pose(i+47,j/40,16/9)[0]));
 const bake=()=>{
  const hash=crypto.createHash('sha256');
  let near=Infinity,blades=0;
  const stats=makeUnderstory(({pos,rad,bed,v,indices,ends})=>{
   const cams=eyes.filter(p=>Math.hypot(...sub(p,pos))<rad+.5);
   assert.ok(pos.every(Number.isFinite)&&rad>0&&v.length%7===0);
   for(let i=0;i<v.length;i+=7){
    assert.ok(Number.isFinite(v[i]+v[i+1]+v[i+2]+v[i+4]+v[i+5]));
    for(const p of cams)near=Math.min(near,Math.hypot(p[0]-v[i],p[1]-v[i+1],p[2]-v[i+2]))
   }
   for(const i of indices)assert.ok(i*7<v.length);
   if(ends){
    assert.ok(bed&1);assert.equal(ends[0],0);
    for(let k=1;k<ends.length;k++)assert.ok([33,51].includes(ends[k]-ends[k-1]));
    assert.equal(ends.at(-1),indices.length);blades+=ends.length-1
   }
   hash.update(v);hash.update(indices)
  });
  const {contacts,...details}=stats;
  console.log(details,contacts.length,near);
  assert.ok(near>.3 && blades===stats.leaves && blades>5000);
  assert.ok(contacts.length>40 && contacts.flat().every(Number.isFinite));
  assert.ok(stats.bytes<24*1024*1024 && stats.trunks===2 && stats.moss>800 && stats.caps>80);
  return [hash.digest('hex'),contacts]
 };
 assert.deepEqual(bake(),bake());
 for(const path of snags){
  const [x,y,z]=path[1],colliders=fieldMap.get(cellKey(x,z)).filter(o=>o.version===3);
  assert.ok(colliders.some(o=>span(o,x,z,.21)));
  opt.litter=1;assert.ok(colliders.every(o=>!span(o,x,z,.21)));opt.litter=7
 }
 function stream(t){
  let data=[];
  const n=caughtLeaves(t,{eye:snags[0][0]},{tri:(...p)=>data.push(...p.flat())},(...p)=>data.push(...p));
  assert.ok(data.every(Number.isFinite));assert.ok(n>10);
  return data
 }
 assert.deepEqual(stream(1),stream(1));assert.notDeepEqual(stream(1),stream(1.4));
 for(const k of ['crown','arbor','grove','dense']){
  const old=opt[k];opt[k]=0;assert.equal(floorMode(),0);opt[k]=old
 }
 assert.deepEqual(before,[seed,fineSeed])
}
eval(code+'\n('+test.toString()+')()')
