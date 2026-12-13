// Run with node. A seam should have the same statistics as its neighbours.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const source=['math','relief','runners'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n');
function check(){
 const original=seed;
 for(const metal of [false,true]){
  const w=512,h=1024,a=reliefTile(w,h,metal);
  assert.deepEqual(a,reliefTile(w,h,metal));
  assert.equal(a.byteLength,w*h*4);
  const delta=[0,0],seam=[0,0];
  let hot=0,cold=0;
  for(let i=2;i<a.length;i+=4){
   const x=(i>>2)%w,y=(i>>2)/w|0;
   const dx=abs(a[i]-a[i+(x?-4:4*(w-1))]);
   const dy=abs(a[i]-a[i+(y?-4*w:4*w*(h-1))]);
   delta[0]+=dx;delta[1]+=dy;
   if(!x)seam[0]+=dx;if(!y)seam[1]+=dy;
   if(a[i]>169)hot++;if(a[i]<109)cold++
  }
  for(let k of [0,1]){
   const ratio=seam[k]*(k?h:w)/delta[k];
   assert.ok(ratio>.48&&ratio<1.7);
  }
  assert.ok(hot>3000&&cold>3000);
  console.log({metal,hot,cold,delta})
 }
 for(const colonies of [false,true]){
  const data=runnerGeometry(colonies),{plants,groups}=data;
  assert.deepEqual(data,runnerGeometry(colonies));
  assert.equal(seed,original);
  let count=0,leaves=0,links=0;
  for(const g of groups){
   assert.equal(links,g.first);
   const nodes=[];
   for(const [first,n] of [[g.first,g.links],[g.start,g.count]]){
    for(let j=first;j<first+n;j++){
     const a=Array.from(plants.slice(j*13,j*13+13));
     assert.ok(a.every(Number.isFinite));
     const p=a.slice(0,3),v=a.slice(3,6),u=a.slice(6,9);
     assert.ok(Math.hypot(...cross(v,u))>.000001);
     assert.ok(Math.hypot(...sub(p,g.center))+Math.hypot(...v)<g.radius);
     if(a[12]<0){links++;nodes.push(add(p,v))}
     else{
      if(a[12]<2.5)assert.ok(nodes.some(q=>Math.hypot(...sub(p,q))<.00002),'leaf without a petiole');
      leaves++
     }
     count++
    }
   }
  }
  assert.equal(count*13,plants.length);
  assert.ok(leaves>1300);
  console.log({colonies,groups:groups.length,leaves,links,bytes:plants.byteLength})
 }
}
vm.runInNewContext(source+'\n('+check.toString()+')()',{common:'',gustCode:'',assert,console})
