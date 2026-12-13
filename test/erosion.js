// Weathering should be reproducible, tileable, and preserve every lightning texel.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const pack=vm.runInThisContext(fs.readFileSync('src/erosion.js','utf8')+'\npackWeathering');
const w=512,h=1024,n=w*h;
function bake(salt){
 const out=new Uint8ClampedArray(4*n);
 for(let k=0;k<n;k++)out[4*k+3]=(k*17+salt)&255;
 pack(out,w,h);
 for(let k=0;k<n;k++)assert.equal(out[4*k+3],(k*17+salt)&255);
 return out
}
const first=bake(67),second=bake(48);
for(let c=0;c<3;c++){
 let seam=0,delta=0,total=0,squares=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4+c,a=first[i];
  assert.equal(a,second[i]);
  total+=a;squares+=a*a;
  const dx=Math.abs(a-first[i+(x?-4:4*(w-1))]);
  const dy=Math.abs(a-first[i+(y?-w*4:w*4*(h-1))]);
  if(!x)seam+=dx;if(!y)seam+=dy;
  delta+=dx+dy
 }
 const mean=total/n,sd=Math.sqrt(squares/n-mean*mean),ratio=seam/(w+h)/(delta/(n*2));
 console.log('Atlas channel',c,{mean,sd,ratio});
 assert.ok(sd>22&&sd<78);
 assert.ok(ratio>.35&&ratio<1.75);
 if(c===1)assert.ok(mean>2&&mean<18)
}
for(let m=0;m<=27;m++)for(let i=0;i<8;i++){
 const token=Math.round(Math.fround((m+32*i)/255)*255);
 assert.equal(token&31,m);assert.equal(token>>5,i)
}
