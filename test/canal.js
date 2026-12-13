// No third party dependencies. Use the actual generated city, not a flat mask.
const fs=require("node:fs"),assert=require("node:assert/strict");
const src=['math','city','patina','detail','rail','habitat','growth','ruins','spillway','shore','current'].map(n=>fs.readFileSync("src/"+n+".js","utf8")).join('\n');
function tests(){
 makeCity();const old=survey();let s0=seed;
 plantCity();rebuildCity();assert.deepEqual(survey(1).grid,old.grid);
 const {w,h,x,z,step}=basin, {grid,water}=survey();
 assert.equal(grid.length,4*w*h);
 assert.notEqual(water,old.water);
 console.log('surface cells',old.water,water);
 assert.deepEqual(survey(0).grid,grid);
 assert.ok(water>120000&&water<w*h-9000);
 assert.equal(seed,s0);
 const at=(u,v)=>{
  let i=4*(Math.floor((v-z)/step)*w+Math.floor((u-x)/step));
  return {depth:grid[i]/51,distance:grid[i+1]/25.5,dx:(grid[i+2]-128)/74,dz:(grid[i+3]-128)/74}
 };
 assert.equal(at(0,65).depth,0);
 assert.equal(at(-2.98,7.96).depth,0);
 assert.ok(at(0,-33).depth>at(0,5).depth);
 assert.ok(at(0,5).dz>0);
 const wall=at(0,59.8),lane=at(0,5);
 assert.ok(wall.distance<.6&&lane.distance>1.2);
 const x1=apply(yaw(.39),[19,0,0]);
 assert.equal(at(x1[0],x1[2]-48).depth,0);
 const right=at(-31,-61),left=at(-41,-61);
 assert.ok(right.dx>left.dx);
 assert.deepEqual(survey().grid,grid);
 console.log({water,wall,lane,deep:at(0,-33),left,right});
}
eval(src+'\n('+tests.toString()+')()')
