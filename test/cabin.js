// The shader uses the same car, glass slots and shadow-projection axes
// as the generator. No GPU is required for these registration tests.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['math','rail','canopy','runners','cabin','cameras'].map(
 n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
function check(){
 const local=w=>leadAxes.map(a=>dot(a,sub(w,carCentre)));
 const world=p=>add(carCentre,apply(leadAxes,p));
 const near=(p,q,tol=.000001)=>assert.ok(Math.hypot(...sub(p,q))<tol,p+' / '+q);
 near(local(carGlass),[.98,2.76,1.78]);
 near(local(pose(38,.5,16/9)[0]),[-6.67,2.49,-.31]);
 for(const i of [38,39]){
  for(let j=0;j<=100;j++){
   const [x,h,z]=local(pose(i,j/100,16/9)[0]);
   assert.ok(abs(x)<7.41&&abs(z)<.48&&h>1.68&&h<2.8)
  }
 }
 // Projecting the seat and the intersection of the ray with the window
 // must sample the same texel, even though the train has rolled.
 const raster=p=>[0,1].map(i=>dot(sub(world(p),carGlass),carScreen.slice(3*i,3*i+3))/carLens[i]);
 for(const x of [-4.65,-3,-1.35,1.35,3,4.65]){
  const p=[x,1.655,-1.12];
  const sill=add(p,mul(bankRay,1.64-p[2]));
  near(raster(p),raster(sill));
  assert.ok(raster(sill).every(n=>abs(n)<1));
  assert.ok(sill[1]>2.19&&sill[1]<3.28)
 }
 // Reconstruct the bits from actual glass boxes, including the negative
 // side rotation. Exercise both missing panes and pieces of surviving glass.
 let all=0,commonPanes=255;
 for(let t=0;t<30;t++){
  transoms[0]=0;
  let expected=0;
  for(const side of [-1,1]){
   globalThis.box=(x,y,z,w,h,d,col,m)=>{
    if(m!==GLASS||y<3.1)return;
    const centre=[-1.99,-4.01,1.99,4.01].indexOf(side*x);
    assert.notEqual(centre,-1);
    expected|=1<<(centre+(side<0?4:0))
   };
   coachSide(0,side)
  }
  assert.equal(transoms[0],expected);
  all|=expected;commonPanes&=expected
 }
 assert.equal(all,255);assert.equal(commonPanes,0);
 const a=runnerGeometry(true,true),b=runnerGeometry(true,true,true);
 const extra=b.groups.at(-1);
 assert.equal(extra.original.links,a.groups.at(-1).links);
 assert.equal(extra.original.count,a.groups.at(-1).count);
 assert.ok(extra.count>extra.original.count);
 for(let i=0;i<a.groups.length;i++){
  const g=a.groups[i],h=b.groups[i];
  for(let [key,size] of [['first',g.links],['start',g.count]]){
   for(const [array,stride] of [['plants',13],['joints',4]]){
    assert.deepEqual(a[array].subarray(g[key]*stride,(g[key]+size)*stride),
                     b[array].subarray(h[key]*stride,(h[key]+size)*stride))
   }
  }
 }
 console.log('Cabin projection, 2 camera tracks, 8 glass slots and baseline identity OK',
  {extraLeaves:extra.count-extra.original.count,extraLinks:extra.links-extra.original.links})
}
vm.runInNewContext(src+'\n('+check.toString()+')()',
 {assert,console,common:'',gustCode:'',box(){},digits(){},layer(){},ENAMEL:17,STEEL:1,PAINT:10,GLASS:4,dark:0});
