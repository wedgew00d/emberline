// CPU-only geometry, camera clearances, contacts and deterministic generation.
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const code=['math','city','patina','detail','rail','habitat','growth','ruins','spillway','shore','arbor','cameras']
 .map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const opt={arbor:7,organic:true,ruins:true,grove:true,dense:true};
function test(){
 makeCity();plantCity();rebuildCity();
 const random=[seed,fineSeed];
 const tag=()=>{let count=0;for(const b of craft.values())for(let p of b.parts)
  for(let i=0;i<p.used;i+=9)if(p.u[i*4+35]===254&&[9,25].includes(p.u[i*4+33]-128))count++;
  return count};
 const marked=tag();
 assert.ok(marked>500);
 for(const key of ['dense','grove','organic','ruins','indirect','lightDebug','inspect']){
  const x=opt[key];opt[key]=!x;assert.equal(arborMode(),0);opt[key]=x
 }
 assert.equal(arborMode(),7);
 const pixels=corkTile();assert.deepEqual(pixels,corkTile());assert.equal(pixels.length,1048576);
 const eyes=paths.slice(52).flatMap((_,i)=>Array.from({length:11},(_,j)=>pose(i+52,j/10,16/9)[0]));
 const bake=()=>{
  let h=crypto.createHash('sha256'),sizes=[0,0,0,0],tri=[0,0,0,0],batches=[0,0,0,0],nearest=1e9;
  const data=arborChunks(({layer,indices,v,pos,rad})=>{
   assert.ok(pos.every(Number.isFinite)&&rad>0&&v.length%7===0);
   assert.equal(indices.length%3,0);
   let near=eyes.filter(a=>Math.hypot(...sub(a,pos))<rad+1);
   for(let i=0;i<v.length;i+=7){
    assert.ok(Number.isFinite(v[i]+v[i+1]+v[i+2]+v[i+4]+v[i+5]));
    for(const p of near){
     let d=(v[i]-p[0])**2+(v[i+1]-p[1])**2+(v[i+2]-p[2])**2;
     nearest=Math.min(nearest,d)
    }
   }
   for(let i of indices)assert.ok(i*7<v.length);
   sizes[layer]+=v.byteLength+indices.byteLength;tri[layer]+=indices.length/3;batches[layer]++;
   h.update(v);h.update(indices)
  });
  const {contacts,...stats}=data;
  console.log({marked,...stats,batches,tri,sizes,contacts:contacts.length,nearest:Math.sqrt(nearest)});
  assert.ok(nearest>.09);
  assert.ok(contacts.length>40&&contacts.every(a=>a.every(Number.isFinite)));
  assert.ok(stats.streets>0&&tri.every(n=>n>2000)&&sizes.reduce((a,b)=>a+b)<40*1024*1024);
  return [h.digest('hex'),contacts]
 };
 const one=bake();assert.deepEqual(one,bake());assert.deepEqual([seed,fineSeed],random);
}
eval(code+'\n('+test.toString()+')()');
