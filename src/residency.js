// Cold detail is a lossless CPU stream. Keep positions as float32: half
// precision at city scale would cause the seams on the train to crawl.
// Flags 0..8 = nonzero axis lanes, 9 = signed bytes, 10 = repeat axes,
// 11 = repeat pigment, 12 = flex present. Cutoff is constant per LOD.
const RECORD=36,PAGE_RECORDS=3072;
const residency={
 pages:[],live:new Set(),epoch:0,bytes:0,peak:0,cold:0,uploaded:0,evicted:0,
 staging:new Uint8Array(PAGE_RECORDS*RECORD)
};
function encodeDetail(raw,count){
 const out=new Uint8Array(count*37);
 const src=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 let cursor=0;
 for(let i=0;i<count*RECORD;i+=RECORD){
  for(let k=i;k<i+12;k++)out[cursor++]=raw[k];
  const flag=cursor;cursor+=2;
  let bits=0,small=true,same=i>0;
  for(let j=0;j<9;j++){
   const k=i+12+j*2,v=src.getInt16(k,true);
   if(v)bits|=1<<j;
   if(v>127||v< -128)small=false;
   if(same&&src.getInt16(k-RECORD,true)!==v)same=false
  }
  if(same)bits=1024;
  else{
   if(small)bits|=512;
   for(let j=0;j<9;j++)if(bits&(1<<j)){
    const k=i+12+j*2;
    out[cursor++]=raw[k];
    if(!small)out[cursor++]=raw[k+1]
   }
  }
  if(i&&src.getUint32(i+30,true)===src.getUint32(i+30-RECORD,true))bits|=2048;
  else for(let j=i+30;j<i+34;j++)out[cursor++]=raw[j];
  if(raw[i+35]){bits|=4096;out[cursor++]=raw[i+35]}
  out[flag]=bits;out[flag+1]=bits>>8
 }
 return out.slice(0,cursor)
}
function decodeDetail(src,dst,count,cutoff){
 let k=0;
 for(let i=0;i<count*RECORD;i+=RECORD){
  for(let j=i;j<i+12;j++)dst[j]=src[k++];
  const bits=src[k++]|(src[k++]<<8);
  if(bits&1024){
   for(let j=i+12;j<i+30;j++)dst[j]=dst[j-RECORD]
  }else for(let j=0;j<9;j++){
   const offset=i+12+2*j;
   if(bits&(1<<j)){
    const b=src[k++];dst[offset]=b;
    dst[offset+1]=bits&512?(b>=128?255:0):src[k++]
   }else dst[offset]=dst[offset+1]=0
  }
  for(let j=i+30;j<i+34;j++)dst[j]=bits&2048?dst[j-RECORD]:src[k++];
  dst[i+34]=cutoff;dst[i+35]=bits&4096?src[k++]:0
 }
 if(k!==src.length)throw Error('Detail stream length')
}
// Match the early exits in boxesVert. Only globally superseded objects
// are removed here. Per-eye cabin clipping stays in the shader.
function proxyBit(id,flex){
 if(id===51||id===56)return 1;
 if(id===83||id===88)return 2;
 if(id===22||(id===25&&flex===253))return 4;
 if((id===25||id===9)&&flex===254)return 8;
 if(id>=64)return 16;
 if((id===0||id===19)&&flex===252)return 32;
 if(id===1&&flex===251)return 64;
 return 0
}
function hiddenDetail(){
 const m=floorRetirement();
 return (meadowMode()&3)|(fanMode()?4:0)|(arborMode()?8:0)|(useWorks()?16:0)|(m>=2?32:0)|(m?64:0)
}
function stageDetail(){
 const cache=residency,src=cache.staging;
 const batches=[...craft.values()].sort((a,b)=>a.lod-b.lod||a.edition-b.edition||a.growth-b.growth||a.min[2]-b.min[2]||a.min[0]-b.min[0]);
 let page,total=0;
 function seal(){
  if(!page)return;
  page.packed=encodeDetail(src,page.count);
  cache.cold+=page.packed.length;
  cache.pages.push(page);page=null
 }
 for(const b of batches){
  const center=mix3(b.min,b.max,.5),half=sub(b.max,center),rad=Math.hypot(...half);
  // Do not cut a cell just to fill the tail of a previous page.
  if(page&&(page.count+b.n>PAGE_RECORDS||page.lod!==b.lod||page.edition!==b.edition||page.growth!==b.growth))seal();
  let cell;
  for(const part of b.parts){
   const u=part.u;
   if(part.fittings)for(let k=0;k<part.fittings.length;k+=2)u[part.fittings[k]]=160+part.fittings[k+1];
   if(part.flora)for(let k=0;k<part.flora.length;k+=2)u[part.flora[k]]+=part.flora[k+1];
   if(part.mesh)for(const k of part.mesh)u[k]|=64;
   if(page&&page.count+part.used/9>PAGE_RECORDS){seal();cell=null}
   if(!page)page={count:0,lod:b.lod,edition:b.edition,growth:b.growth,cells:[],mask:0,buffer:null,bytes:0,stamp:-1};
   if(!cell){
    cell={page,center,half,rad,edition:b.edition,growth:b.growth,lod:b.lod,sourceCount:0,start:0,n:0};
    detailCells.push(cell);page.cells.push(cell)
   }
   for(let i=0;i<part.used*4;i+=RECORD)page.mask|=proxyBit(u[i+33]-128,u[i+35]);
   src.set(u.subarray(0,part.used*4),page.count*RECORD);
   const count=part.used/9;
   page.count+=count;cell.sourceCount+=count;total+=count
  }
  b.parts.length=0;b.tail=null
 }
 seal();craft.clear();
 if(total!==fineCount)throw Error('Detail record count')
}
function unpackPage(page,mask,dst){
 decodeDetail(page.packed,dst,page.count,page.lod?radii[page.lod]:0);
 let read=0,write=0;
 for(const cell of page.cells){
  cell.start=write;
  if(!mask)write+=cell.sourceCount;
  else for(let i=read;i<read+cell.sourceCount;i++){
   const k=i*RECORD;
   if(proxyBit(dst[k+33]-128,dst[k+35])&mask)continue;
   if(i!==write)dst.copyWithin(write*RECORD,k,k+RECORD);
   write++
  }
  cell.n=write-cell.start;
  read+=cell.sourceCount
 }
 return write*RECORD
}
function releasePage(p){
 const c=residency;
 if(p.buffer)G.deleteBuffer(p.buffer);
 c.bytes-=p.bytes;c.live.delete(p);c.evicted++;
 p.bytes=0;p.buffer=null;p.stamp=-1
}
function requirePage(p,mask){
 const c=residency;
 mask&=p.mask;
 if(p.stamp>=0&&p.key===mask){p.stamp=c.epoch;return}
 if(p.stamp>=0)releasePage(p);
 const n=unpackPage(p,mask,c.staging);
 p.stamp=c.epoch;p.key=mask;
 if(!n)return;
 p.buffer=G.createBuffer();G.bindBuffer(G.ARRAY_BUFFER,p.buffer);
 G.bufferData(G.ARRAY_BUFFER,n,G.STATIC_DRAW);
 G.bufferSubData(G.ARRAY_BUFFER,0,c.staging,0,n);
 p.bytes=n;c.bytes+=n;c.uploaded+=n;
 c.peak=Math.max(c.peak,c.bytes);c.live.add(p)
}
function pageTarget(){return (bootProfile.lite?8:opt.quality===2?32:18)*1048576}
function trimPages(force=false){
 const c=residency,limit=pageTarget(),over=c.bytes>limit;
 if(!force&&!over&&c.epoch%45)return;
 const old=[];
 // Active pages may exceed the soft target on a wide shot. Re-uploading
 // them on every frame would cost more than borrowing space for one view.
 for(const p of c.live){
  if(force||c.epoch-p.stamp>240)releasePage(p);
  else if(over&&p.stamp<c.epoch)old.push(p)
 }
 if(c.bytes>limit){
  old.sort((a,b)=>a.stamp-b.stamp);
  for(const p of old){if(c.bytes<=limit)break;releasePage(p)}
 }
}
