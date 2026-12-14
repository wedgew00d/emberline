// node test/meadow.js - check the generated buffers independently of WebGL.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['math','city','patina','detail','rail','habitat','growth','ruins','cameras','meadow'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const checks=`
makeCity();plantCity();rebuildCity();
assert.equal(meadowMark,0);
assert.equal(fineCount,2220943);
const mark=new Set();
for(const c of craft.values())for(const page of c.parts){
 const list=page.flora||[];
 for(let i=0;i<list.length;i+=2){
  const token=page.u[list[i]]-128;
  assert(token===REED||token===GRASS);mark.add(token+list[i+1])
 }
}
assert.deepEqual([...mark].sort(),[51,56,83,88]);
const seeds=[seed,fineSeed];
const field=growMeadow(meadow.roots),light=growMeadow(meadow.roots,true);
assert.deepEqual(field,growMeadow(meadow.roots));
assert.equal(field.stats.roots,7377);
assert(field.stats.bytes>light.stats.bytes);
assert.equal(field.stats.counts[1],light.stats.counts[1]);
for(const g of field.groups){
 assert(g.data.every(Number.isFinite));
 for(let k=0;k<g.data.length;k+=10){
  assert(g.data[k+3]>0);
  if(k)assert(g.data[k+9]>=g.data[k-1]);
  assert.equal(g.mask===4,g.data[k+9]>0)
 }
}
let bytes=0;
for(let kind=0;kind<6;kind++)for(const fine of [true,false]){
 const {data,indices}=herbMesh(kind,fine);
 assert(data.every(Number.isFinite)&&data.length%10===0);
 assert(indices.length%3===0&&indices.every(i=>i<data.length/10));
 bytes+=data.byteLength+indices.byteLength;
 if(kind===2||kind===3){
  let petals=0;
  for(let i=0;i<data.length;i+=10)if(data[i+8]>=2){
   // The entire corolla, including the pollen cushion, meets the stem tip.
   assert(data[i+1]>.94&&data[i+1]<1.16);
   if(data[i+8]===kind)petals++
  }
  assert(petals>30)
 }
}
assert.deepEqual(seeds,[seed,fineSeed]);
assert.equal(paths.length,72);
console.log('Meadow',field.stats,light.stats,'shared templates',bytes)
`;
vm.runInThisContext('(function(assert){'+src+'\n'+checks+'})')(assert);
