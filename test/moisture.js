// Check the tilted mirror and local ray intersection without requiring WebGL.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['math','canopy','cabin','interior','cameras','moisture'].map(
 n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
function check(){
 const close=(a,b)=>assert.ok(Math.hypot(...sub(a,b))<.000001);
 const local=(p,d)=>d.axes.map(a=>dot(sub(p,d.centre),a));
 const forward=(p,d)=>add(d.centre,apply(d.axes,p));
 const cam=(id,u,d=saloons[0])=>{
  const [p,q,f]=pose(id,u,16/9),h=Math.tan(f*PI/360);
  const eye=forward(local(p,saloons[0]),d);
  return {eye,b:basis(norm(sub(forward(local(q,saloons[0]),d),eye))),tan:[h*16/9,h]}
 };
 for(const [id,d] of saloons.entries()){
  for(let j=0;j<=50;j++){
   const c=cam(40,j/50,d),ref=reflectedCoach(c,d);
   const a=local(c.eye,d),b=local(ref.eye,d);
   close([a[0],2*1.18-a[1],a[2]],b);
   assert.ok(a[1]>1.55&&abs(a[2])<.35);
   for(const axis of ref.b)assert.ok(abs(dot(axis,axis)-1)<1e-6);
   // Every point on the tilted plane must land on the same pixel in both eyes.
   const q=forward([-3+j*.052,1.18,.27],d);
   const projected=v=>v.b.map(axis=>dot(sub(q,v.eye),axis));
   close(projected(c),projected(ref));
   assert.ok(abs(dot(q,d.axes[1])-ref.plane[3]+.0015)<1e-6);
   const layer=moistureOptions(c);
   assert.equal(wetGlass.car,id);
   assert.ok(layer.mirror&&layer.resolve&&layer.floor);
   const gl=cam(41,j/50,d),o=local(gl.eye,d),v=d.axes.map(a=>dot(gl.b[2],a));
   const hit=add(o,mul(v,(-1.61-o[2])/v[2]));
   assert.ok(hit[0]<-2.02&&hit[0]>-2.861&&hit[1]>2.193&&hit[1]<3.018);
   assert.equal(moistureOptions(gl).deck,d)
  }
 }
 const c=cam(40,.5);
 opt.quality=0;
 assert.ok(moistureOptions(c).resolve&&!wetGlass.mirrored);
 opt.quality=1;
 for(const m of [0,1,2,4,7]){
  opt.moisture=m;
  const l=moistureOptions(c);
  assert.deepEqual(l.drench.slice(0,3),[m&1,(m>>1)&1,(m>>2)&1]);
  assert.equal(!!l.mirror,!!(m&2))
 }
 const distant={eye:[40,68,0]};
 assert.ok(!moistureOptions(distant).resolve);
 assert.ok(moistureOptions({eye:[-2,15,0]}).resolve&&!wetGlass.mirrored);
 for(const key of ['inspect','indirect','lightDebug']){
  opt[key]=1;assert.ok(!moistureOptions(c).resolve);opt[key]=0
 }
 opt.wetGain=0;assert.ok(!moistureOptions(c).resolve);
 opt.pbr=false;assert.equal(wetMode(),0);
 console.log('3 saloons / 153 mirror projections, 153 glazing paths, masks and quality OK')
}
vm.runInNewContext('const common="",lightCode="";\n'+src+'\n('+check.toString()+')()',
 {assert,console,opt:{pbr:true,dense:true,wetGain:1,light:4,dampness:0,moisture:7,quality:1}});
