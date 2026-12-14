// Exercise the draw plan using the same cameras and quality paths as the renderer.
const fs=require('node:fs'),assert=require('node:assert/strict');
const code=['math','cameras','budget','spillway'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n');
const opt={tide:true,dense:true,quality:1,foam:true,falls:7,discharge:1};
const mistSources=[[-38,-63,29,11],[38,-105,38,9],[20,-178,22,14]];
const H=720,noiseTex=0,used=[],calls=[];
const G={bindVertexArray(){},drawArraysInstanced(...a){calls.push(a)},drawArrays(...a){calls.push(a)}};
const use=(program,args)=>used.push(args);
let district=false;
const hasDistrict=()=>district;
function suite(){
 for(const mode of [0,1,3,5,7]){
  opt.falls=mode;assert.deepEqual(flowMask(),[mode&1,mode>>1&1,mode>>2&1,1])
 }
 for(const key of ['dense','tide','inspect','lightDebug','indirect']){
  const old=opt[key];opt[key]=!old;
  assert.equal(fallsMode(),0);opt[key]=old
 }
 opt.foam=false;assert.deepEqual(flowMask(),[1,0,1,1]);opt.foam=true;
 const fire=(i,t,mirror=false)=>{
  const [eye,p,f]=pose(i,t,16/9),a=Math.tan(f*PI/360);
  const flip=([x,y,z])=>[x,-y,z],b=basis(norm(sub(p,eye)));
  used.length=calls.length=0;
  drawSpillway({eye:mirror?flip(eye):eye,b:mirror?b.map(flip):b,tan:[a*16/9,a],jit:[0,0]},mirror,1.82);
  assert.equal(calls.length,used.length);
  return used
 };
 for(const [mode,finish,waterID,filaments] of [[0,false,7,0],[0,true,7,0],[1,true,28,0],[2,false,28,0],[2,true,28,1]]){
  district=finish;opt.flowLook=mode;
  const plan=fire(44,.5);
  assert.ok(plan.length&&plan.every(a=>a.waterID===waterID&&a.filaments===filaments))
 }
 district=false;opt.flowLook=0;
 for(let i=43;i<47;i++)for(let t=0;t<=100;t++){
  const id=i===43?1:2;
  const list=fire(i,t/100).filter(a=>a.outletID===id);
  assert.ok(list.some(a=>a.part===0));
  assert.ok(list.some(a=>a.part===1));
  if(i===45)assert.ok(list.some(a=>a.part===2));
  assert.ok(spillway.drops>=4700);
  assert.ok(fire(i,t/100,true).some(a=>a.outletID===id&&a.part===0));
  assert.ok(!used.some(a=>a.screenHeight))
 }
 for(let level=0;level<=2;level++){
  opt.quality=level;fire(44,.5);
  assert.equal(spillway.drops,[1350,4700,8100][level]);
  assert.equal(spillBudget(125,level).spray,0)
 }
 opt.falls=1;assert.ok(fire(44,.5).every(a=>a.part!==1));assert.equal(spillway.drops,0);
 opt.falls=0;assert.equal(fire(44,.5).length,0);assert.equal(spillway.triangles,0);
 console.log('Spillway budgets, masks, 404 main and reflected views OK')
}
eval(code+'\n('+suite.toString()+')()');
