const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['math','vines'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n');
vm.runInNewContext(src+`
 const original=seed,first=ivyGeometry(),again=ivyGeometry();
 assert.equal(seed,original);
 assert.deepStrictEqual(first,again);
 let count=0,leaves=0;
 for(let group of first.groups){
  assert.equal(count,group.start);
  count+=group.count;
  for(let i=group.start*13;i<count*13;i+=13){
   let a=first.plants.slice(i,i+13);
   assert.ok(a.every(Number.isFinite));
   let v=sub(Array.from(a.slice(0,3)),group.center);
   assert.ok(Math.hypot(...v)<group.radius);
   let width=a.slice(6,9),long=a.slice(3,6);
   assert.ok(Math.hypot(...cross(long,width))>.00001);
   assert.ok(a.slice(9,12).every(n=>n>=0&&n<=1));
   if(a[12]>0)leaves++
  }
 }
 assert.equal(count*13,first.plants.length);
 assert.ok(leaves>1200);
 console.log({leaves,segments:count-leaves,groups:first.groups.length,bytes:first.plants.byteLength})
`,{assert,console,common:''});
