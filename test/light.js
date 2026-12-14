// Check projection, injection, night emissives and switching geometry in-place.
const fs=require('node:fs'),assert=require('node:assert/strict');
const digest=a=>require('node:crypto').createHash('sha256').update(a).digest('hex');
const src=['math','city','patina','detail','rail','habitat','growth','ruins','radiance'].map(name=>fs.readFileSync('src/'+name+'.js','utf8')).join('\n');
const main=fs.readFileSync('src/pipeline.js','utf8');
function test(){
 makeCity();plantCity();rebuildCity();
 let grids=[lightGrid(160,96,160,2,[-160,-2,-228]),lightGrid(192,48,112,.5,[-32,5,-66])];
 fillGrids(grids);
 const data=[];
 for(const [id,dense] of [[0,true],[1,true],[2,true],[3,true],[0,false],[0,true],[4,true],[0,true],[0,true],[0,true],[0,true]]){
  const row=[];
  for(let j=0;j<2;j++){
   const g=grids[j],before=digest(g.cover),base=digest(g.base);
   let s=inject(g,lights[id],norm(lights[id].sun),dense,grids[j-1],data.length===7||data.length===9,data.length===9);
   assert.equal(digest(g.cover),before);assert.equal(digest(g.base),base);
   assert.ok(s.occupied>10000&&s.energy>100&&s.lamps>0);
   assert.ok(g.direction.every(v=>v>=0&&v<=1));
   row.push({...s,hash:digest(g.rgba)})
  }
  data.push(row)
 }
 // Test the actual shared storage path against two independent arrays.
 const city=grids[0],fine=grids[1];
 const shared=lightGrid(fine.nx,fine.ny,fine.nz,fine.s,fine.origin,city);
 Object.assign(shared,{base:fine.base,cover:fine.cover,edits:fine.edits});
 for(let id of [0,4,2,0]){
  const sun=norm(lights[id].sun),row=data[id===4?6:id];
  inject(city,lights[id],sun,true);assert.equal(digest(city.rgba),row[0].hash);
  inject(shared,lights[id],sun,true,city);assert.equal(digest(shared.rgba),row[1].hash)
 }
 assert.deepEqual(data[0],data[5]);
 assert.deepEqual(data[0],data[8]);
 assert.deepEqual(data[0],data[10]);
 for(let j of [0,1])assert.notEqual(data[7][j].hash,data[9][j].hash);
 for(let j of [0,1])assert.notEqual(data[7][j].hash,data[0][j].hash);
 assert.notEqual(data[0][1].hash,data[4][1].hash);
 for(let j=0;j<2;j++){
  assert.ok(data[1][j].energy>data[2][j].energy);
  assert.equal(new Set(data.slice(0,4).map(row=>row[j].hash)).size,4);
 }
 // One opaque cell should occlude the cell below, but not its neighbours.
 const g=lightGrid(5,5,5,1,[0,0,0]);g.cover[62]=255;
 solarSweep(g,[0,1,0]);assert.ok(g.direction[57]<.05&&g.direction[58]===1&&g.direction[62]===1);
 solarSweep(g,[0,0,-1]);assert.ok(g.direction[87]<.05&&g.direction[88]===1&&g.direction[62]===1);
 assert.notEqual(data[6][0].hash,data[0][0].hash);
 console.log('5 light profiles and 2 density levels, restored exactly.',data[0])
}
eval(src+'\n'+main.slice(main.indexOf('const lights='),main.indexOf('let mirrorLit'))+'\n('+test.toString()+')()');
