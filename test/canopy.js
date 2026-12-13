// Exercise the packed volume independently of city generation and WebGL.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['math','canopy'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n');
function check(){
 for(const L of [openBank,norm([-.68,.98,-.44]),norm([.118,.362,-1])]){
  const [a,b,c]=crownAxes(L);
  for(const v of [a,b,c])assert.ok(abs(Math.hypot(...v)-1)<1e-6);
  assert.ok(abs(dot(a,b))+abs(dot(a,c))+abs(dot(b,c))<1e-6);
  assert.ok(dot(c,L)<-.99999);
  assert.ok(dot(b,yaw(.39)[0])>.5)
 }
 function plot(x,y,z,edition,m=22,growth=true){
  const f=new Float32Array(9),s=new Int16Array(f.buffer),u=new Uint8Array(f.buffer);
  f.set(add([0,10,-48],apply(yaw(.39),[(x-63.5)/1.6,(y+.5)/1.6,(z-31.5)/1.6])));
  s[6]=1024;u[33]=m+128;
  return {edition,growth,parts:[{f,s,u,used:9}]}
 }
 const sample=[plot(32,25,32,1),plot(64,25,32,2),plot(95,33,22,0,23),
  plot(14,18,15,0,1),plot(14,18,15,0,3,false),plot(-21,11,12,0)];
 const tile=foliageVolume(sample);
 assert.equal(tile.length,512*1024*4);
 assert.deepEqual(tile,foliageVolume(sample));
 function get(x,y,z,k){
  return tile[((x+(y%4)*128)+512*(z+64*(y>>2)))*4+k]
 }
 for(const [x,y,z,editions] of [[32,25,32,[0]],[64,25,32,[1]],[95,33,22,[0,1]],[14,18,15,[]]]){
  for(let k=0;k<2;k++){
   assert.equal(get(x,y,z,k)>0,editions.includes(k));
   assert.equal(get(x,y-1,z,k+2)>0,editions.includes(k));
   assert.equal(get(x,y+1,z,k+2),0);
   assert.equal(get(x,y,z+1,k),0)
  }
 }
 console.log('Canopy projections, packed depth and both growth editions OK')
}
vm.runInNewContext(src+'\n('+check.toString()+')()',{assert,console})
