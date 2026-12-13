// Pure CPU checks against the real canal survey. No renderer or dependencies.
const fs=require('node:fs'),assert=require('node:assert/strict');
const modules=['math','city','patina','detail','rail','habitat','growth','ruins','spillway','shore','current','cameras'];
const code=modules.map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const opt={fringe:7,dense:true,tide:true,wrack:1,quality:1};
function test(){
 makeCity();plantCity();rebuildCity();
 let state=seed;
 const {grid}=survey(2),tracks=driftPaths(grid);
 assert.ok(tracks.length>1200);
 assert.deepEqual(driftPaths(grid),tracks);
 let steps=0,moving=0,wood=0;
 for(let obj of tracks){
  const {path,size}=obj;
  assert.ok(path.length>=40&&path.length<=250);
  const radius=obj.wood?.31+.5*size:.28;
  for(let j=0;j<path.length;j+=2){
   let x=path[j],z=path[j+1],k=driftCell(grid,x,z);
   assert.ok(k>=0&&grid[k]>0&&grid[k+1]>=radius*25.5,'wall '+obj.id+' at '+j);
   if(j>0)assert.ok(Math.hypot(x-path[j-2],z-path[j-1])<.3);
   steps++
  }
  const a=driftPose(obj,1.28),b=driftPose(obj,2.47);
  if(Math.hypot(a[0]-b[0],a[1]-b[1])>.05)moving++;
  if(obj.wood)wood++;
  assert.ok(driftPose(obj,-.01).every(Number.isFinite))
 }
 assert.ok(moving>tracks.length*.83&&wood>85);
 for(const m of [0,1,2,4,7]){
  opt.fringe=m;
  assert.deepEqual(marginMask(),[m&1,m>>1&1,m>>2&1,1])
 }
 opt.wrack=0;
 assert.equal(fringeMode(),7);assert.deepEqual(marginMask(),[1,1,0,0]);
 opt.fringe=4;
 assert.equal(fringeMode(),4);assert.deepEqual(marginMask(),[0,0,0,0]);
 opt.wrack=1;opt.fringe=7;
 for(let k of ['dense','tide','indirect','inspect','lightDebug']){
  const prev=opt[k];opt[k]=!prev;assert.equal(fringeMode(),0);opt[k]=prev
 }
 let cells=0,total=0;
 makeBanks((p,r,buf,marks)=>{
  assert.ok(p.every(Number.isFinite)&&r>0&&buf.length%12===0);
  for(let j=0;j<buf.length;j+=4){
   assert.ok(Number.isFinite(buf[j]+buf[j+1]+buf[j+2]));
   assert.ok(Math.hypot(buf[j]-p[0],buf[j+2]-p[2])<r)
  }
  for(let pt of marks)assert.ok(pt.every(Number.isFinite));
  total+=buf.byteLength;cells++
 });
 assert.ok(cells>35&&total<25*1024*1024);
 assert.equal(seed,state);
 shoreScene.tracks=tracks;
 const mesh=strandMesh();
 function sample(view,density){
  opt.wrack=density;
  let [eye,look]=pose(view,.5,16/9),marks=0;
  let n=flotsam(2.47,{eye,b:basis(norm(sub(look,eye)))},mesh,()=>marks++);
  const buf=mesh.flush();assert.equal(marks,n);
  assert.equal(buf.length%12,0);assert.equal(buf.length>0,n>0);
  return {buf,n}
 }
 const counts=[];
 for(let i=47;i<=51;i++){
  assert.equal(sample(i,0).n,0);
  let a=sample(i,1),b=sample(i,1.5);
  assert.ok(a.n>0&&b.n>=a.n);assert.deepEqual(sample(i,1),a);counts.push(a.n)
 }
 console.log({tracks:tracks.length,wood,moving,steps,cells,total,counts})
}
eval(code+'\n('+test.toString()+')()')
