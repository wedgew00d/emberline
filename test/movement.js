// Fixed-clock tests against the city and a small set of isolated obstacles.
const fs=require('node:fs'),assert=require('node:assert/strict');
const src=['math','city','patina','detail','rail','habitat','growth','ruins','stride'].map(name=>fs.readFileSync('src/'+name+'.js','utf8')).join('\n');
function checks(){
 makeCity();plantCity();rebuildCity();buildSolids();
 const o=[...fieldMap.values()].flat().find(x=>x.mat===25&&x.version===2);
 assert.ok(o&&span(o,o.x,o.z,.1));opt.grove=false;assert.ok(!span(o,o.x,o.z,.1));opt.grove=true;
 opt.ruins=false;assert.ok(!span(o,o.x,o.z,.1));opt.ruins=true;
 const run={x:0,y:1,fast:true},idle={x:0,y:0},speed=r=>Math.hypot(r.vx,r.vz);
 for(let i=0;i<starts.length;i++){
  const r=newRunner(i);
  assert.ok(clearAt(r.x,r.z,r.y,r.height));
  const a=r.y;
  for(let j=0;j<1200;j++){
   let y=r.y;
   runStep(r,run);
   assert.ok(r.y-y<=stepH+.003);
   assert.ok(clearAt(r.x,r.z,r.y,r.height));
   assert.ok(groundView(r).flat().every(Number.isFinite))
  }
  console.log(starts[i][0],a.toFixed(3),'->',r.y.toFixed(3))
 }
 const runs=[24,30,60,75,120,144,240].map(rate=>{
  const r=newRunner(2);
  for(let i=0;i<rate*2;i++)advanceRunner(r,{...run,jump:i===rate},1/rate);
  assert.ok(r.grounded && r.events.includes('jump') && r.events.includes('land'));
  return [r.x,r.y,r.z,r.vx,r.vz,r.travel]
 });
 for(const path of runs)assert.deepEqual(path,runs[0]);
 let r=newRunner(2);
 for(let i=0;i<21;i++)runStep(r,run);
 assert.ok(abs(speed(r)-8.95)<1e-6);
 for(let i=0;i<18;i++)runStep(r,idle);
 assert.ok(speed(r)<.001);
 for(let i=0;i<50;i++)runStep(r,run);
 runStep(r,{...run,low:true});
 assert.ok(r.crouched&&r.slide>0&&speed(r)>9);
 for(let i=0;i<12;i++)runStep(r,{...run,low:true});
 let start=r.y,dist=0,v0=speed(r);
 advanceRunner(r,{...idle,jump:true},stepTime);
 assert.ok(!r.grounded&&r.slide===0&&speed(r)>=v0-.01);
 for(let i=0;i<85;i++){
  dist=Math.max(dist,r.y-start);advanceRunner(r,{...idle,jump:i===69},stepTime);
 }
 assert.ok(dist>1.11&&dist<1.15);
 assert.equal(r.events.filter(x=>x==='jump').length,2);
 assert.ok(r.vy>0);
 let fov=groundView(r)[2];
 for(let i=0;i<120;i++)runStep(r,{...idle,focus:true});
 assert.ok(groundView(r)[2]<fov-10);
 fieldMap.clear();
 function reset(){return Object.assign(newRunner(2),{x:0,y:-.17,z:0,yaw:0})}
 // Horizontal contact stops only the inward component.
 addCollider(0,2,-2,I,[12,5,.2],CON);
 r=reset();
 for(let i=0;i<90;i++)runStep(r,{x:1,y:1});
 assert.ok(r.z>=-1.596&&r.z< -1.58&&r.x>1);
 fieldMap.clear();
 addCollider(0,0,-2,I,[5,.2,2],CON);
 r=reset();
 for(let i=0;i<25;i++)runStep(r,run);
 assert.ok(r.y===.1 && r.grounded);
 // Grace after leaving a ledge.
 fieldMap.clear();r=reset();r.y=1;
 for(let i=0;i<8;i++)runStep(r,idle);
 advanceRunner(r,{...idle,jump:true},stepTime);assert.ok(r.vy>0);
 // Low opening cannot expand the player, or accept a jump.
 r=reset();runStep(r,{...idle,low:true});
 addCollider(0,1.21,0,I,[5,.2,5],CON);
 advanceRunner(r,{...idle,jump:true},stepTime);assert.ok(r.crouched&&r.grounded);
 console.log('OK at 24–240 Hz. Slide, brake, air momentum, buffered jump, ledge grace, focus, walls, steps and low clearance.',dist)
}
const opt={dense:true,grove:true,ruins:true};
eval(src+'\n('+checks.toString()+')()');
