// Validate both sides of the representation swap before spending GPU time.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['math','city','patina','detail','rail','habitat','growth','ruins','cameras','structures']
 .map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n');
function check(){
 makeCity();plantCity();rebuildCity();
 let proxies=0;
 for(const bin of bins.values()){
  if(bin.mesh)for(const i of bin.mesh){
   assert.ok(i%14===0 && i+13<bin.items.length && bin.items[i+13]<=1);
   proxies++
  }
 }
 for(const cell of craft.values())for(const page of cell.parts){
  if(page.mesh)for(const i of page.mesh){
   assert.ok(i%36===33 && i<page.used*4 && [128,129].includes(page.u[i]));
   proxies++
  }
 }
 const start=[seed,fineSeed],mesh=structuralGeometry(worksPlan);
 console.log({proxies,groups:mesh.groups.length,...mesh.stats});
 assert.deepEqual([seed,fineSeed],start);
 assert.equal(mesh.stats.cores,2);assert.equal(mesh.stats.strands,24);
 assert.equal(mesh.stats.bars,stats80.ribs);
 assert.equal(mesh.stats.coils,48);assert.equal(mesh.stats.wheels,24);
 assert.ok(proxies>10000);
 const hash=m=>{
  let digest=crypto.createHash('sha256');
  for(let {data,indices} of m.groups){digest.update(data);digest.update(indices)}
  return digest.digest('hex')
 };
 for(const {data,indices,center,radius,lod} of mesh.groups){
  let n=data.length/28,coords=new Float32Array(data.buffer);
  assert.ok(n>2&&indices.length%3===0&&lod>=0&&lod<=2);
  for(let i=0;i<n;i++){
   let x=coords[7*i],y=coords[7*i+1],z=coords[7*i+2];
   assert.ok(Math.hypot(x-center[0],y-center[1],z-center[2])<=radius+.0001);
   assert.ok([0,1,27].includes(data[28*i+19]));
   assert.ok(Number.isFinite(coords[7*i+5]+coords[7*i+6]))
  }
  for(let j=0;j<indices.length;j+=3){
   const a=indices[j],b=indices[j+1],c=indices[j+2];
   assert.ok(a<n&&b<n&&c<n&&a!==b&&b!==c&&a!==c);
   assert.equal(data[28*a+19],data[28*b+19]);
   assert.equal(data[28*a+19],data[28*c+19])
  }
 }
 // For all tour views check that no vertex inside the entire frustum was
 // culled. Draw order, step alignment and the two-range bound are invariant.
 const groups=mesh.groups.map(g=>({...g,parts:workBounds(g.data,g.indices)}));
 for(let j=0;j<paths.length;j++){
  let [eye,aim,fov]=pose(j,.5,16/9);
  let y=Math.tan(fov*PI/360);
  let planes=workFrustum({eye,b:basis(norm(sub(aim,eye))),tan:[y*16/9,y]});
  let omitted=0;
  for(let {indices,data,parts} of groups){
   const ranges=visibleRanges(parts,planes);
   assert.ok([0,2,4].includes(ranges.length));
   const v=new Float32Array(data.buffer);
   for(let i=0;i<ranges.length;i++)assert.ok(ranges[i]%3===0&&ranges[i]<=indices.length&&(!i||ranges[i]>ranges[i-1]));
   for(let p of parts){
    if((p.start>=ranges[0]&&p.end<=ranges[1])||(p.start>=ranges[2]&&p.end<=ranges[3]))continue;
    omitted+=p.end-p.start;
    const plane=planes.find(t=>p.x*t[0]+p.y*t[1]+p.z*t[2]+p.dx*t[4]+p.dy*t[5]+p.dz*t[6]<t[3]);
    assert.ok(plane);
    for(let i=p.start;i<p.end;i++){
     let k=indices[i]*7;
     assert.ok(v[k]*plane[0]+v[k+1]*plane[1]+v[k+2]*plane[2]<=plane[3]+1e-6)
    }
   }
  }
  assert.ok(omitted>0)
 }
 // Test the new swept solids as well as their voxel counterparts. Bound
 // candidate triangles against the whole camera segment before sampling.
 for(let shot of [34,35,36,37,38,39]){
  const start=paths[shot][1],end=paths[shot][4],clear=.4;
  const lo=start.map((a,i)=>Math.min(a,end[i])-clear),hi=start.map((a,i)=>Math.max(a,end[i])+clear);
  const eyes=Array.from({length:101},(_,i)=>mix3(start,end,i/100));
  let nearest=clear;
  for(const {indices,data,center,radius} of mesh.groups){
   if(center.some((x,i)=>x+radius<lo[i]||x-radius>hi[i]))continue;
   const v=new Float32Array(data.buffer);
   for(let j=0;j<indices.length;j+=3){
    let a=indices[j]*7,b=indices[j+1]*7,c=indices[j+2]*7;
    let outside=false;
    for(let k=0;k<3;k++){
     if(Math.min(v[a+k],v[b+k],v[c+k])>hi[k]||Math.max(v[a+k],v[b+k],v[c+k])<lo[k]){
      outside=true;break
     }
    }
    if(outside)continue;
    const points=[a,b,c].map(o=>[v[o],v[o+1],v[o+2]]);
    const edges=points.map((p,i)=>sub(points[(i+1)%3],p));
    const normal=norm(cross(edges[0],edges[1]));
    for(const eye of eyes){
     let inside=true;
     for(let i=0;i<3;i++){
      const d=sub(eye,points[i]),e=edges[i];
      if(dot(cross(e,d),normal)<0)inside=false;
      const t=clamp(dot(d,e)/Math.max(1e-16,dot(e,e)));
      nearest=Math.min(nearest,Math.hypot(...sub(d,mul(e,t))))
     }
     if(inside)nearest=Math.min(nearest,abs(dot(sub(eye,points[0]),normal)))
    }
   }
  }
  console.log('View',shot+1,'clearance at least',nearest);
  assert.ok(nearest>.3)
 }
 assert.equal(hash(mesh),hash(structuralGeometry(worksPlan)));
 console.log('Deterministic mesh',hash(mesh))
}
vm.runInThisContext('(function(assert,crypto){const common="";'+source+'\n('+check.toString()+')()})')(assert,require('node:crypto'));
