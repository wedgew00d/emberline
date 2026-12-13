// Exercise both channels of the shared occupancy texture without a GPU.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['math','city','patina','detail','rail','habitat','growth','ruins','structures','proximity']
 .map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n');
function check(){
 const empty=tracePocket([]);
 assert.ok(!empty.some(Boolean));
 function tri(vertices){
  const data=new Uint8Array(28*3),v=new Float32Array(data.buffer);
  vertices.forEach((p,i)=>v.set(p.map((x,k)=>pocket.min[k]+x*pocket.step),7*i));
  return {center:[6,16,-45],radius:20,data,indices:[0,1,2]}
 }
 const planes=tracePocket([
  tri([[40,30,60.4],[70,30,60.4],[40,90,60.4]]),
  tri([[20.4,0,10],[20.4,90,10],[20.4,0,60]]),
  tri([[-10,40.4,120],[60,40.4,150],[10,40.4,130]])]);
 function at(x,y,z){return planes[(z*128+y)*256+x]}
 assert.equal(at(44,41,60),255);assert.equal(at(44,41,62),0);
 assert.equal(at(20,12,13),255);assert.equal(at(10,40,129),255);
 makeCity();plantCity();rebuildCity();
 const mesh=structuralGeometry(worksPlan);
 const rng=[seed,fineSeed],start=Date.now();
 let near=tracePocket(mesh.groups),total=near.reduce((a,x)=>a+(x>0),0);
 console.log({...pocketStats,total,ms:Date.now()-start});
 assert.ok(total>40000&&total<near.length*.44);
 assert.ok(pocketStats.triangles>7500&&pocketStats.solids>10);
 assert.deepEqual(rng,[seed,fineSeed]);
 const city=new Uint8Array(near.length).map((_,i)=>i%255);
 const packed=twoScales(city,near);
 for(let i=0;i<near.length;i++){
  assert.equal(packed[i*2],city[i]);assert.equal(packed[i*2+1],near[i])
 }
}
vm.runInThisContext('(function(assert){const common="";'+source+'\n('+check.toString()+')()})')(assert);
