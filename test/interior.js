// Exercise local topology and the mapping between the three voxel proxies,
// the shared indexed mesh and the rolled coordinate frame of the lead car.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['math','city','patina','detail','rail','ruins','canopy','cabin','interior','cameras']
 .map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
function check(){
 const before=seed;
 const a=saloonGeometry(),b=saloonGeometry();
 assert.equal(seed,before);
 assert.equal(a.stats.cushions,32);
 assert.equal(a.stats.tears,3);
 assert.equal(a.stats.posts,12);
 assert.equal(a.stats.panels,40);
 assert.ok(a.stats.handles>=32&&a.stats.handles<54);
 assert.equal(a.groups.length,3);
 let total=0;
 const tags=new Set();
 for(const [k,{data,indices,bit}] of a.groups.entries()){
  assert.equal(bit,1<<k);
  assert.deepEqual(data,b.groups[k].data);
  assert.deepEqual(indices,b.groups[k].indices);
  assert.equal(data.length%28,0);assert.equal(indices.length%3,0);
  const count=data.length/28,f=new Float32Array(data.buffer),sn=new Int8Array(data.buffer);
  const pos=i=>[f[7*i],f[7*i+1],f[7*i+2]];
  for(let i=0;i<count;i++){
   const j=i*28,[x,y,z]=pos(i);
   assert.ok(Math.abs(x)<9.6&&y>=1.17&&y<3.32&&abs(z)<1.56);
   assert.ok(Number.isFinite(f[i*7+5]+f[i*7+6]));
   assert.ok(abs(Math.hypot(...sn.subarray(j+12,j+15))/127-1)<.009);
   tags.add(data[j+19]);
   if(bit===1)assert.ok(abs(z)>.79&&y<2.27);
   if(bit===2&&y<2.48){
    assert.ok(abs(z)>.69);
    // Verify post clearances against the old and rounded seat envelopes.
    if(y>1.35)for(const u of [-4.65,-3,-1.35,1.35,3,4.65,7.44,8.52])
     assert.ok(abs(x-u)>.465)
   }
  }
  for(let i=0;i<indices.length;i+=3){
   const [j,k,l]=indices.subarray(i,i+3);
   assert.ok(Math.max(j,k,l)<count);
   const normal=cross(sub(pos(k),pos(j)),sub(pos(l),pos(j)));
   assert.ok(Math.hypot(...normal)>1e-10,'degenerate triangle '+bit+' '+i);
   total++
  }
 }
 assert.equal(total,a.stats.triangles);
 assert.equal([...tags].sort().join(','),'16,28,29,30,31');
 // Inspect real upload annotations without constructing unrelated districts.
 for(let id=0;id<3;id++){
  const {centre,axes}=saloons[id];
  for(const p of [[0,2.2,0],[4.65,1.4,-.825],[-7,3.167,.79]]){
   const wp=add(centre,apply(axes,p));
   let local=leadAxes.map(u=>dot(u,sub(wp,carCentre)));
   if(id)local=sub(apply(roll(.102),local),[id===1?19.76:39.6,.93,0]);
   assert.ok(Math.hypot(...sub(local,p))<.000001)
  }
  extra(()=>coach(id));assert.equal(furnishing,-1)
 }
 const tagsCount=[0,0,0,0,0,0];
 for(const c of craft.values())for(const p of c.parts){
  const pairs=p.fittings??[];
  for(let i=0;i<pairs.length;i+=2){
   const k=pairs[i],id=pairs[i+1];
   assert.ok(k<p.used*4&&k%36===33&&id>=0&&id<6);
   assert.equal(p.u[k],128+CABIN);tagsCount[id]++
  }
 }
 for(let i=0;i<6;i+=2){
  assert.equal(tagsCount[i],48);
  assert.ok(tagsCount[i+1]>150)
 }
 console.log(a.stats,'tagged voxels',tagsCount)
}
vm.runInNewContext('const common="";\n'+src+'\n('+check.toString()+')()',{console,assert});

