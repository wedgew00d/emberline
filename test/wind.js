// Every fork, petiole, and lamina must carry the same phase and path
// length at shared vertices, even when a branch splits in a gust.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=['math','runners'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
function check(){
 const initial=seed;
 const out=runnerGeometry(true,true),base=runnerGeometry(true);
 const {groups,plants,joints}=out;
 assert.deepEqual(out,runnerGeometry(true,true));
 assert.equal(seed,initial);
 assert.equal(groups.length,base.groups.length+1);
 assert.equal(plants.length/13,joints.length/4);
 assert.ok(joints.every(Number.isFinite));
 assert.ok(plants.every(Number.isFinite));
 const pos=i=>Array.from(plants.slice(i*13,i*13+3));
 const axis=i=>Array.from(plants.slice(i*13+3,i*13+6));
 function motion(i,end,time){
  const arc=joints[4*i+(end?2:1)],phase=joints[4*i];
  const u=time-.28*arc,slow=sin(2.07*u-.86*phase);
  const pulse=.5+.5*sin(.69*u-.47*phase+1.3);
  const a=(.51+.59*pulse*pulse)*(sin(1.48*u-phase)+.32*sin(2.34*u-1.32*phase)+.17*sin(3.73*u-phase*1.78));
  return mul([1.18*a+.21*slow,.11*a+.12*a*a,.49*slow+.35*a],(.038*arc+.041*arc*arc/(1+arc))*2)
 }
 let n=0,fold=0,leafCount=0,peak=0,rooted=0,linked=0;
 for(let g of groups){
  const parents=new Map();
  for(const [first,count] of [[g.first,g.links],[g.start,g.count]]){
   for(let i=first;i<first+count;i++){
    const kind=plants[i*13+12],a=pos(i),v=axis(i),b=add(a,v);
    const phase=joints[4*i],arc=joints[4*i+1],end=joints[4*i+2];
    assert.ok(Math.hypot(...sub(a,g.center))+Math.hypot(...v)<g.radius);
    assert.ok(arc>=0&&end>=arc);
    assert.ok(Math.hypot(...v)>.0001);
    if(arc>0){
     const key=phase+':'+arc;
     const j=parents.get(key);
     assert.ok(j!==undefined,'missing parent at '+key);
     assert.ok(Math.hypot(...sub(add(pos(j),axis(j)),a))<.00002);
     for(let t of [.1,1.11,2.47,11.35]){
      assert.deepEqual(motion(i,false,t),motion(j,true,t));
      peak=Math.max(peak,Math.hypot(...motion(i,false,t)))
     }
     linked++
    }else{
     assert.equal(Math.hypot(...motion(i,false,1)),0);rooted++
    }
    if(kind<0){
     if(end>0){
      assert.ok(abs(end-arc-Math.hypot(...v))<.000002);
      parents.set(phase+':'+end,i)
     }
    }else{
     if(kind<2.5){assert.ok(arc>0);fold++}
     leafCount++
    }
    n++
   }
  }
 }
 assert.equal(n,plants.length/13);
 assert.ok(peak>.12&&peak<1);
 assert.ok(linked>9000&&rooted>100&&fold>1500);
 console.log({n,leafCount,links:n-leafCount,fold,rooted,linked,peak,bytes:plants.byteLength+joints.byteLength})
}
vm.runInNewContext(code+'\n('+check.toString()+')()',{common:'',gustCode:'',console,assert})

