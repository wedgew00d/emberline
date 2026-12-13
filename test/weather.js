// Deterministic weather, separate from the procedural scene and the water solver.
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
function verifyAir(){
 const before=seed;
 const data=cloudField();
 assert.equal(seed,before);
 assert.equal(data.length,deck.w*deck.w*deck.h*2);
 assert.deepEqual(data,cloudField());
 for(let c=0;c<2;c++){
  let bright=0,dark=0,step=0,seam=0,edges=0;
  for(let j=c;j<data.length;j+=2){
   if(data[j]>162)bright++;
   if(data[j]<100)dark++;
   if((j>>1)%deck.w===0){
    seam+=abs(data[j+2*(deck.w-1)]-data[j]);edges++
   }else step+=abs(data[j]-data[j-2])
  }
  assert.ok(Math.min(bright,dark)>data.length*.03);
  assert.ok(seam/edges < 1.6*step/(data.length*.5-edges));
 }
 assert.equal(stormPhase(3),0);
 assert.ok(stormPhase(3.31)>.8&&stormPhase(3.31)<1.1);
 assert.ok(abs(stormPhase(3.31)-stormPhase(20.31))<1.e-6);
 assert.equal(stormPhase(6),0);
 console.log({size:data.length,noise:crypto.createHash('sha256').update(data).digest('hex')});
}
const src=['math','weather'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
eval(src+'\n('+verifyAir.toString()+')()')
