// Run in node from project root. No browser or npm modules needed.
const fs=require('node:fs'),vm=require('node:vm');
const assert=require('node:assert/strict');
const src=['math','city','patina','cameras'].map(name=>fs.readFileSync('src/'+name+'.js','utf8')).join('\n');
const checks=`
makeCity();
assert.equal(count,177569);
assert.equal(towers,1141);
assert.equal(trees,362);
assert.equal(mistSources.length,3);
let sum=0,bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
for(let bin of bins.values()){
 assert.equal(bin.items.length%14,0);
 assert.ok(bin.items.every(Number.isFinite));
 sum+=bin.items.length/14;
 for(let j=0;j<3;j++){bounds[j]=Math.min(bounds[j],bin.min[j]);bounds[j+3]=Math.max(bounds[j+3],bin.max[j])}
 for(let i=0;i<bin.items.length;i+=14){
  for(let j=3;j<12;j+=3)assert.ok(Math.hypot(...bin.items.slice(i+j,i+j+3))>.001);
 }
}
assert.equal(count,sum);
console.log({count,towers,trees,cells:bins.size,bounds});
assert.equal(paths.length,8);
for(let i=0;i<paths.length;i++){
 let nearest=1e7,bad=0,mark=null;
 for(let j=0;j<=100;j++){
  let [p,q,f]=pose(i,j/100,16/9);
  let v=norm(sub(q,p));
  assert.ok(p.every(Number.isFinite)&&p[1]>.5);
  assert.ok(Math.hypot(...sub(p,q))>1&&f>25&&f<=95);
  let r=basis(v);
  assert.ok(abs(dot(r[0],r[1]))<1e-6&&abs(dot(r[1],v))<1e-6);
  for(let bin of bins.values()){
   if(p.some((x,k)=>x<bin.min[k]-4||x>bin.max[k]+4))continue;
   let arr=bin.items;
   for(let k=0;k<arr.length;k+=14){
    let x=p[0]-arr[k],y=p[1]-arr[k+1],z=p[2]-arr[k+2];
    if(x*x+y*y+z*z>40000)continue;
    let d=0;
    for(let u=k+3;u<k+12;u+=3){
     let L=arr[u]*arr[u]+arr[u+1]*arr[u+1]+arr[u+2]*arr[u+2];
     let dd=Math.max(0,abs(x*arr[u]+y*arr[u+1]+z*arr[u+2])-.5*L);d+=dd*dd/L;
    }
    if(d<nearest){nearest=d;mark=[j,arr.slice(k,k+3)]}
    if(d<.09)bad++
   }
  }
 }
 console.log(i+1,paths[i][0],{collisions:bad});
 if(bad)process.exitCode=1;
}
`;
vm.runInNewContext(src+'\n'+checks,{console,assert,process});
