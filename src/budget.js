// Keep the two eyes independent. Pixel thresholds refer to the height of
// the current render target, including photo capture and the water pass.
const budget={pressure:0,slow:0,fast:0,reset:1,last:null,ratio:1,levels:[0,0,0],trees:[0,0,0]};
// Count the G-buffer passes at their call sites. Shadow baking, point
// splats and full-screen effects must never inflate the triangle readout.
const geometry={main:{},water:{},coach:{}};
let recording=null;
function account(triangles){
 if(recording){recording.calls++;recording.triangles+=triangles}
}
function resetBudget(){
 budget.slow=budget.fast=budget.pressure=0;budget.last=null;low=high=0
}
function frameBudget(c){
 ++residency.epoch;fitMirror();
 const b=budget,prev=b.last;
 if(!prev||!history||dot(c.b[2],prev.b[2])<.88||Math.hypot(...sub(c.eye,prev.eye))>3)b.reset++;
 b.last=c;
 for(const pass of [geometry.main,geometry.water,geometry.coach])pass.calls=pass.triangles=0;
 b.ratio=opt.lod===2?1.85:opt.lod===1?[1,1.28,1.6][b.pressure]:1;
 b.levels.fill(0);b.trees.fill(0)
}
// An upgrade needs a larger footprint than a downgrade. The last chosen
// level belongs to a particular group / pass, and expires on a camera cut.
function screenLevel(group,c,mirror,distance,size,mid,near){
 const key=mirror?'reflectionLOD':'eyeLOD';
 const epoch=mirror?'reflectionCut':'eyeCut';
 const prev=group[epoch]===budget.reset?group[key]:-1;
 const focal=(mirror?target.mirrorG.h:H)/Math.max(.001,2*c.tan[1]);
 const px=focal*size/(Math.max(.1,distance)*budget.ratio);
 const level=px>=near*(prev===2?.87:1)?2:px>=mid*(prev>=1?.87:1)?1:0;
 group[key]=level;group[epoch]=budget.reset;return level
}
// report() samples ~0.8 s windows. Try geometry first, then resolution.
// Restoring resolution takes precedence over restoring tiny shapes.
function adjustBudget(rate){
 const b=budget;
 if(opt.lod!==1)return false;
 b.slow=rate<37?b.slow+1:0;b.fast=rate>54?b.fast+1:0;
 if(b.slow>=2&&b.pressure<2){b.pressure++;b.slow=0;return true}
 if(b.fast>=7&&b.pressure>0&&scale>=1){b.pressure--;b.fast=0;return true}
 return false
}
function memoryStats(){
 const a=residency;
 return {main:{...geometry.main},water:{...geometry.water},coach:{...geometry.coach},cold:a.cold,resident:a.bytes,maximum:a.peak,target:pageTarget(),pages:a.live.size,
  total:a.pages.length,uploaded:a.uploaded,evicted:a.evicted,lod:opt.lod,pressure:budget.pressure,
  plants:budget.levels.slice(),leaves:budget.trees.slice()}
}
function planeSpan(h,z,x,t){
 return h[0]*abs(t*z[0]+x[0])+h[1]*abs(t*z[1]+x[1])+h[2]*abs(t*z[2]+x[2])
}
function insideCell(h,v,c,Z){
 const [x,y,z]=c.b,[tx,ty]=c.tan;
 // Leave a guard band for TAA, swaying foliage and the slight plant offsets.
 const sx=dot(v,x),sy=dot(v,y),w=tx*Z+1.5,t=ty*Z+1.5;
 return w+sx>=-planeSpan(h,z,x,tx)&&w-sx>=-planeSpan(h,z,x,-tx)&&
        t+sy>=-planeSpan(h,z,y,ty)&&t-sy>=-planeSpan(h,z,y,-ty)
}
function rangeSquared(v,h){
 const x=Math.max(0,abs(v[0])-h[0]),y=Math.max(0,abs(v[1])-h[1]),z=Math.max(0,abs(v[2])-h[2]);
 return x*x+y*y+z*z
}
function waterInView(c){
 return c.b[2][1]-abs(c.b[0][1])*c.tan[0]-abs(c.b[1][1])*c.tan[1]<.01
}
