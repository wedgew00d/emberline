// Check camera-space and quality selection without creating a WebGL context.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['math','canopy','cabin','interior','cameras','aerial'].map(
 n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
function test(){
 const plan=(i,u=.5)=>{
  const [eye,to]=pose(i,u,16/9);
  return aerialPlan({eye,b:basis(norm(sub(to,eye)))})
 };
 const identity=[0,0,0,1];
 for(const [idx,obj] of saloons.entries()){
  const eye=add(obj.centre,apply(obj.axes,[-1,2.28,.2]));
  const result=aerialPlan({eye,b:obj.axes});
  assert.equal(result.airCar[0],idx);
  assert.equal(result.airCar[1],1);
  assert.equal(result.airCar[2],0);
  assert.deepEqual(result.coachAxes,obj.axes.flat())
 }
 for(let i=0;i<=50;i++){
  for(const id of [38,39,40,41]){
   const {airCar,moteBudget}=plan(id,i/50);
   assert.deepEqual(airCar,[0,1,0,1]);assert.deepEqual(moteBudget,[3000,0])
  }
  for(const id of [42,43]){
   const {airCar,moteBudget}=plan(id,i/50);
   assert.equal(airCar[0],-1);assert.ok(airCar[2]&2);
   assert.deepEqual(moteBudget,[970,950])
  }
 }
 for(const mode of [0,1,2,4,7]){
  opt.aerial=mode;
  const {aero,moteBudget}=plan(38);
  assert.deepEqual(aero,[mode&1,mode>>1&1,mode>>2&1,1]);
  assert.equal(moteBudget[0],mode&4?3000:0)
 }
 for(const [key,value] of Object.entries({sky:0,volume:0,lightDebug:1,inspect:1,indirect:true,airGain:0})){
  const original=opt[key];opt[key]=value;
  const {aero,moteBudget}=plan(42);
  assert.deepEqual(aero.slice(0,3),identity.slice(0,3));
  assert.deepEqual(moteBudget,[0,0]);
  opt[key]=original
 }
 const budgets=[0,1,2].map(q=>{opt.quality=q;return plan(38).moteBudget[0]});
 assert.deepEqual(budgets,[1200,3000,4900]);
 assert.equal(plan(7).moteBudget[1],0);
 opt.wind=false;assert.equal(plan(39).airDraft,0);
 console.log('Air: 306 eye positions, 3 cars, waterfall masks, 3 budgets, diagnostic and legacy bypass OK')
}
vm.runInNewContext('const common="",lightCode="";\n'+src+'\n('+test.toString()+')()',
 {assert,console,mistSources:[[-38,-63,29,11],[38,-105,38,9],[20,-178,22,14]],
 opt:{sky:true,dense:true,volume:true,airGain:1,aerial:7,quality:1,wind:true,breeze:1}});
