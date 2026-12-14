// Pure CPU invariants plus a strict mock of the GPU page store.
const fs=require('node:fs'),assert=require('node:assert/strict');
const code=['math','residency','budget','shore','meadow'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
function check(){
 const radii=[570,139,65,30,14],c=residency;
 const opt={lod:1,quality:1},target={mirrorG:{h:300}},H=600;
 const fitMirror=()=>{};let history=1,low=0,high=0,scale=1;
 function generate(n){
  const raw=new Uint8Array(n*36);
  const view=new DataView(raw.buffer);
  for(let i=0;i<n;i++){
   const p=i*36;
   for(let j=0;j<36;j++)raw[p+j]=floor(rand()*256);
   if(i%5===1)raw.copyWithin(p+12,p-24,p-6);
   else if(i%5===2)raw.fill(0,p+12,p+30);
   else if(i%5===3)for(let k=0;k<9;k++)view.setInt16(p+12+2*k,[0,1,-1,-128,127,-23,0,0,88][k],true);
   if(i%4===1)raw.copyWithin(p+30,p-6,p-2);
   raw[p+34]=65;if(i%3===1)raw[p+35]=0
  }
  const dst=new Uint8Array(raw.length).fill(1),packed=encodeDetail(raw,n);
  decodeDetail(packed,dst,n,65);assert.deepEqual(dst,raw);
  return {packed,count:n,lod:2,mask:127,cells:[{sourceCount:n}],stamp:-1,bytes:0,buffer:null}
 }
 for(let n of [1,3,27,255,3072])generate(n);
 const store=new Set(),G={
  createBuffer:()=>{const b={};store.add(b);return b},
  deleteBuffer:b=>assert(store.delete(b)),bindBuffer(){},bufferData(){},
  bufferSubData(slot,offset,src,start,len){assert.equal(len%36,0);assert(len<=src.length)}
 };
 const ids=[51,56,83,88,22,25,25,9,72,0,19,1,32,25,7];
 const bytes=new Uint8Array(ids.length*36);
 ids.forEach((v,i)=>{bytes[i*36+33]=128+v;bytes[i*36+35]=[0,0,0,0,0,253,254,254,0,252,252,251][i]||0});
 const p={...generate(ids.length),packed:encodeDetail(bytes,ids.length),cells:[{sourceCount:8},{sourceCount:7}]};
 requirePage(p,127);assert.equal(p.bytes,36*3);assert.equal(p.cells[1].start,0);
 requirePage(p,0);assert.equal(p.bytes,36*15);assert.equal(p.cells[1].start,8);
 const transfer=c.uploaded;
 for(let i=0;i<60;i++){c.epoch++;requirePage(p,0)}
 assert.equal(c.uploaded,transfer);
 const fresh=generate(3072);c.epoch++;requirePage(fresh,0);
 opt.quality=0;bootProfile.lite=true;
 const active=[];
 for(let i=0;i<90;i++){const p=generate(3072);active.push(p);requirePage(p,0)}
 trimPages();assert(c.bytes>pageTarget());assert(!p.buffer);assert(fresh.buffer);
 c.epoch++;requirePage(fresh,0);trimPages();assert(c.bytes<=pageTarget());assert(fresh.buffer);
 c.epoch=315;trimPages();assert.equal(store.size,0);assert.equal(c.bytes,0);
 requirePage(fresh,0);trimPages(true);assert.equal(c.bytes,0);assert.equal(store.size,0);
 const eye={tan:[1,1],eye:[0,0,0],b:I},g={};
 frameBudget(eye);
 const level=(d,m=false)=>screenLevel(g,eye,m,d,1,10,30);
 assert.equal(level(10),2);assert.equal(level(10.8),2);assert.equal(level(10.8,true),1);
 assert.equal(level(12),1);assert.equal(level(10.8),1);
 history=0;frameBudget(eye);assert.equal(level(32),0);
 assert.equal(level(29),1);assert.equal(level(32),1);
 assert.equal(adjustBudget(22),false);assert.equal(adjustBudget(22),true);
 assert.equal(adjustBudget(25),false);assert.equal(adjustBudget(25),true);
 assert.equal(budget.pressure,2);
 scale=.75;for(let i=0;i<8;i++)adjustBudget(60);assert.equal(budget.pressure,2);
 scale=1;adjustBudget(60);assert.equal(budget.pressure,1);
 for(let i=0;i<7;i++)adjustBudget(60);assert.equal(budget.pressure,0);
 opt.lod=2;for(let i=0;i<5;i++)assert(!adjustBudget(21));resetBudget();
 assert(waterInView(eye));assert(!waterInView({...eye,b:basis(norm([0,1,-.1]))}));
 assert(insideCell([.1,.1,.1],[3,3,3],eye,3));assert(!insideCell([.1,.1,.1],[13,3,3],eye,3));
 for(let j=0;j<500;j++){
  const h=I.map(()=>rand()*4),p=I.map(()=>rand()*80-40),cam={b:basis(norm(I.map(()=>rand()-.5))),tan:[.6,.4]};
  if(insideCell(h,p,cam,dot(p,cam.b[2])))continue;
  for(let i=0;i<8;i++){
   const v=p.map((x,k)=>x+(i&(1<<k)?h[k]:-h[k])),z=dot(v,cam.b[2]);
   assert(z<0||abs(dot(v,cam.b[0]))>.6*z||abs(dot(v,cam.b[1]))>.4*z)
  }
 }
 // Identical positions with different pigments must remain distinct.
 const a=new Uint32Array([1,2,3,4, 7,6,8,9, 1,2,3,4, 1,2,3,6, 7,6,8,9, 1,2,3,4]);
 const {vertices,ids:ix}=indexBank(a.slice());
 assert.equal(vertices.length,12);
 for(let i=0;i<ix.length;i++)assert.deepEqual(vertices.slice(ix[i]*4,ix[i]*4+4),a.slice(i*4,i*4+4));
 for(let k=0;k<6;k++){
  const mid=herbMesh(k,true,true);
  assert(mid.indices.every(i=>i*10<mid.data.length));
  assert(mid.data.every(Number.isFinite));assert(mid.indices.length<herbMesh(k,true).indices.length)
 }
 console.log('PASS / packed stream, proxy flags, residency, LOD, frustum, bank, herb meshes')
}
new Function("assert",code+"\n"+check.toString().slice(check.toString().indexOf("{")+1,-1))(assert)
