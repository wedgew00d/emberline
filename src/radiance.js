// Two fixed world-space radiance volumes, with a shared solar visibility sweep.
// All CPU data is camera independent. Only a change to the light or geometry rebakes it.
const fields=[];
let fluxKey='',fluxStats={};
function lightGrid(nx,ny,nz,s,origin,coarse=null){
 const size=nx*ny*nz,base=new Uint32Array(size),cover=new Uint8Array(size);
 // Once the city upload is submitted, its colour bytes can hold the
 // small grid's solar sweep. The last read of the city visibility array
 // occurs in solarSweep, before inject clears the small colour output.
 const direction=coarse?new Float32Array(coarse.rgba.buffer,0,size):new Float32Array(size);
 const rgba=coarse?new Uint8Array(coarse.direction.buffer,0,size*4):new Uint8Array(size*4);
 if(size>0x1000000)throw Error('Radiance grid address exceeds 24 bits');
 return {nx,ny,nz,s,origin,base,cover,direction,rgba,edits:Array.from({length:9},()=>[])}
}
function stampBlock(grid,a,off,edit){
 const {nx,ny,nz,s,origin:o,base,cover}=grid;
 let x=(a[off]-o[0])/s,y=(a[off+1]-o[1])/s,z=(a[off+2]-o[2])/s;
 const m=a[off+13],glows=m===LAMP||m===BEACON||m===BULB;
 if(m===SPRAY||m===CASCADE||m===SKYLINE)return;
 let X=a[off+3]/s,Y=a[off+4]/s,Z=a[off+5]/s;
 let A=a[off+6]/s,B=a[off+7]/s,C=a[off+8]/s;
 let D=a[off+9]/s,E=a[off+10]/s,F=a[off+11]/s;
 const sx=Math.sqrt(X*X+Y*Y+Z*Z),sy=Math.sqrt(A*A+B*B+C*C),sz=Math.sqrt(D*D+E*E+F*F);
 if(!glows&&Math.max(sx,sy,sz)<.34)return;
 const leaf=m===LEAF||m===MOSS||m===22;
 let alpha=glows?244:Math.min(1,1.7*sx)*Math.min(1,1.7*sy)*Math.min(1,1.7*sz)*(leaf?128:255);
 if(alpha<33)return;
 const ex=.5*(abs(X)+abs(A)+abs(D)),ey=.5*(abs(Y)+abs(B)+abs(E)),ez=.5*(abs(Z)+abs(C)+abs(F));
 const l=Math.max(0,floor(x-ex)),r=Math.min(nx,Math.ceil(x+ex)),u=Math.max(0,floor(y-ey)),v=Math.min(ny,Math.ceil(y+ey)),b=Math.max(0,floor(z-ez)),f=Math.min(nz,Math.ceil(z+ez));
 if(l>=r||u>=v||b>=f)return;
 const pack=(a[off+12]|(m<<24))>>>0;
 let bx=sx*(sx*.5+.42),by=sy*(sy*.5+.42),bz=sz*(sz*.5+.42);
 for(let k=b;k<f;k++)for(let j=u;j<v;j++){
  const p=k+.5-z,q=j+.5-y,line=(k*ny+j)*nx;
  for(let i=l;i<r;i++){
   const w=i+.5-x;
   if(!glows&&(abs(w*X+q*Y+p*Z)>bx||abs(w*A+q*B+p*C)>by||abs(w*D+q*E+p*F)>bz))continue;
   const t=line+i;
   if(edit){edit.push((t|(alpha<<24))>>>0,pack);continue}
   if((glows||alpha>cover[t])&&!(cover[t]===244&&base[t]>>>24===LAMP)){
    cover[t]=alpha;base[t]=pack
   }
  }
 }
}
function fillGrids(volumes){
 for(let grid of volumes){
  for(let b of bins.values()){
   if(b.lod>2&&grid.s>1&&!b.proxy)continue;
   for(let i=0;i<b.items.length;i+=14)stampBlock(grid,b.items,i,b.proxy?grid.edits[0]:b.edition?grid.edits[b.edition+2]:null)
  }
  let a=Array(14);
  for(let cell of craft.values()){
   if(cell.lod>0)continue;
   for(let page of cell.parts)for(let k=0;k<page.used;k+=9){
    for(let j=0;j<3;j++)a[j]=page.f[k+j];
    for(let j=0;j<9;j++)a[3+j]=page.s[k*2+6+j]/1024;
    let n=k*4+30;a[12]=page.u[n]*65536+page.u[n+1]*256+page.u[n+2];a[13]=page.u[n+3]-128;
    stampBlock(grid,a,0,grid.edits[cell.edition?cell.edition+(cell.growth?4:6):cell.growth?2:1])
   }
  }
  // One 24-bit cell address plus opacity, then material plus RGB.
  for(let i=0;i<grid.edits.length;i++)grid.edits[i]=new Uint32Array(grid.edits[i]);
  if(grid===volumes[0]){
   // Surface cells are the boundary between the air and the canal.
   for(let z=0;z<grid.nz;z++)for(let x=0;x<grid.nx;x++){
    let j=z*grid.nx*grid.ny+x;
    if(grid.cover[j]<90){grid.cover[j]=239;grid.base[j]=(21<<24)|0x36a298}
   }
  }
 }
}
function prepareLightFields(){
 const step=bootProfile.lite?2:1;
 const city=lightGrid(160/step,96/step,160/step,2*step,[-160,-2,-228]);
 fields.push(city,lightGrid(192/step,48/step,112/step,.5*step,[-32,5,-66],city));
 fillGrids(fields);
 for(let g of fields){
  g.tex=G.createTexture();let t=G.TEXTURE_3D;G.bindTexture(t,g.tex);
  G.texStorage3D(t,1+floor(Math.log2(Math.max(g.nx,g.ny,g.nz))),G.RGBA8,g.nx,g.ny,g.nz);
  for(let p of [G.TEXTURE_WRAP_S,G.TEXTURE_WRAP_T,G.TEXTURE_WRAP_R])G.texParameteri(t,p,G.CLAMP_TO_EDGE);
  G.texParameteri(t,G.TEXTURE_MIN_FILTER,G.LINEAR_MIPMAP_LINEAR);G.texParameteri(t,G.TEXTURE_MAG_FILTER,G.LINEAR)
 }
}
// Sweep on the major axis. Each slice receives the upstream transmittance,
// bilinearly interpolated at its projected position. Attenuate only after reading.
function solarSweep(g,sun,coarse){
 const {nx,ny,nz,direction:vis,cover}=g;
 const zMajor=abs(sun[2])>=sun[1],depth=zMajor?nz:ny,height=zMajor?ny:nz;
 const step=zMajor?nx*ny:-nx,pitch=zMajor?nx:nx*ny;
 const dx=sun[0]/Math.max(abs(sun[2]),sun[1]),dy=zMajor?sun[1]/abs(sun[2]):sun[2]/sun[1];
 const x0=floor(dx),y0=floor(dy),tx=dx-x0,ty=dy-y0;
 const alpha=.00376;
 for(let k=0;k<depth;k++){
  let start=zMajor?k*step:(ny-1-k)*nx;
  for(let j=0;j<height;j++){
   const row=start+j*pitch;
   for(let i=0;i<nx;i++){
    let ix=i+x0,jy=j+y0,t=row+i;
    if(k===0||ix<0||ix+1>=nx||jy<0||jy+1>=height){
     if(!coarse){vis[t]=1;continue}
     let a=floor((g.origin[0]+(i+.5)*g.s-coarse.origin[0])/coarse.s);
     let b=floor((g.origin[1]+((zMajor?j:ny-1-k)+.5)*g.s-coarse.origin[1])/coarse.s);
     let c=floor((g.origin[2]+((zMajor?k:j)+.5)*g.s-coarse.origin[2])/coarse.s);
     vis[t]=coarse.direction[(c*coarse.ny+b)*coarse.nx+a];
     continue
    }
    let n=t-step+x0+y0*pitch,m=n+pitch;
    const a=vis[n]*(1-cover[n]*alpha),b=vis[n+1]*(1-cover[n+1]*alpha);
    const c=vis[m]*(1-cover[m]*alpha),d=vis[m+1]*(1-cover[m+1]*alpha);
    vis[t]=(a+(b-a)*tx)*(1-ty)+(c+(d-c)*tx)*ty
   }
  }
 }
}
// Pack outgoing diffuse radiance premultiplied by optical coverage.
// One unit of texture brightness corresponds to four linear radiance units.
function inject(g,light,sun,dense,coarse,grove=false,ruins=false){
 const {nx,ny,nz,rgba,base,cover,direction:vis}=g,save=[];
 // Layers 3/4 hold static changes, 5/6 their plants and 7/8 their
 // fine geometry. Exclude fine-only casters when showing the coarse city.
 // Keep the two arrays in place during weather changes.
 const layers=dense?[1]:[0],alt=dense&&ruins?4:3;
 layers.push(alt);
 if(dense)layers.push(alt+4);
 if(dense&&grove)layers.push(2,alt+2);
 for(let layer of layers){
  const edits=g.edits[layer];
  for(let k=0;k<edits.length;k+=2){
  const i=edits[k]&0xffffff,color=edits[k+1],m=color>>>24,w=edits[k]>>>24;
  if(cover[i]===244||w<cover[i]&&m!==BULB&&m!==LAMP)continue;
  save.push(i|(cover[i]<<24),base[i]);base[i]=color;cover[i]=w
  }
 }
 solarSweep(g,sun,coarse);
 rgba.fill(0);
 let occupied=0,energy=0,lamps=0;
 const {solar,ambient,night}=light,yStep=nx,zStep=nx*ny;
 const xStep=sun[0]>0?1:-1;
 for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
  let sky=1;
  for(let y=ny-1;y>=0;y--){
   let i=z*zStep+y*yStep+x,w=cover[i];
   if(!w)continue;
   occupied++;
   const c=base[i],m=c>>>24;
   let r=(c>>16&255)/255,b=(c&255)/255,a=(c>>8&255)/255;
   const leaf=m===LEAF||m===MOSS||m===22;
   const wx=x+xStep>=nx||x+xStep<0?1:1-cover[i+xStep]/255;
   const wy=y+1===ny?1:1-cover[i+yStep]/255,wz=z===0?1:1-cover[i-zStep]/255;
   let facing=abs(sun[0])*wx+sun[1]*wy+abs(sun[2])*wz;
   let sunlit=vis[i]*Math.min(1,leaf?.36+facing*.69:facing)*.71;
   let fill=.24+.53*sky,albedo=m===WINDOW?.46:m===STEEL?.66:leaf?1.16:.93;
   sky*=1-w*.00384;
   r*=r*albedo*(solar[0]*sunlit+ambient[0]*fill);
   a*=a*albedo*(solar[1]*sunlit+ambient[1]*fill);
   b*=b*albedo*(solar[2]*sunlit+ambient[2]*fill);
   if(m===21){
    let s=vis[i]*sun[1];
    r=.053+solar[0]*s*.166;a=.186+solar[1]*s*.328;b=.207+solar[2]*s*.398;
    let kt=1-night*.78;r*=kt;a*=kt;b*=kt
   }else if(m===LAMP||m===BULB||m===BEACON){
    const scale=m===BULB?1.25+night*2.19:2.75+night*1.14;
    r+=scale;a+=(c>>8&255)*scale/357;b+=(c&255)*scale/641;lamps++
   }else if(m===CABIN){
    r+=.21+.56*night;a+=.071+.18*night;b+=.016+.033*night
   }
   let f=w*.25;
   rgba[4*i]=Math.min(255,r*f+.5);rgba[4*i+1]=Math.min(255,a*f+.5);
   rgba[4*i+2]=Math.min(255,b*f+.5);rgba[4*i+3]=w;energy+=r+a+b
  }
 }
 for(let k=save.length-2;k>=0;k-=2){
  let i=save[k]&0xffffff;base[i]=save[k+1];cover[i]=save[k]>>>24
 }
 return {occupied,energy,lamps}
}
function relight(light,sun,dense){
 const key=opt.light+'-'+dense+(dense&&opt.grove?'g':'')+(dense&&opt.ruins?'r':'');
 if(fluxKey===key)return;
 const start=performance.now(),stats=[];
 for(let g of fields){
  stats.push(inject(g,light,sun,dense,g===fields[1]?fields[0]:null,opt.grove,opt.ruins));
  let t=G.TEXTURE_3D;G.bindTexture(t,g.tex);
  G.texSubImage3D(t,0,0,0,0,g.nx,g.ny,g.nz,G.RGBA,G.UNSIGNED_BYTE,g.rgba);
  G.generateMipmap(t)
 }
 fluxStats={fields:stats,ms:performance.now()-start};fluxKey=key;history=0
}
