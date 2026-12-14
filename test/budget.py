"""Count WebGL 2 submissions and live buffer stores in the 72-camera survey.
Run from the repository root after build.py. The instrumented draws are
counted instead of rasterized, so this is deliberately not a timing test.
"""
from pathlib import Path
import argparse
import json
from chrome import launch, sync_playwright

cli=argparse.ArgumentParser(description=__doc__)
cli.add_argument('--source',type=Path,default=Path('index.html'))
cli.add_argument('--out',type=Path,default=Path('output/budget.json'))
cli.add_argument('--lite',action='store_true')
cli.add_argument('--lod',type=int,choices=(0,1,2),default=1)
args=cli.parse_args()
monitor="""
{
 let api=WebGL2RenderingContext.prototype;
 let key='startup',totals={};
 let stores=new Map(),slots={},bytes=0,largest=0;
 window.meter={
  get totals(){return totals},
  reset(k){totals={};key=k},switch(k){key=k},
  mem(){return {live:bytes,peak:largest,objects:stores.size}}
 };
 for(let n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
  api[n]=function(...a){
   const record=totals[key]??=[0,0,0];
   record[0]++;
   const count=a[n.includes('Elements')?1:2],instances=n.includes('Instanced')?a.at(-1):1;
   if(a[0]===this.TRIANGLES)record[1]+=count*instances/3;
   else if(a[0]===this.TRIANGLE_STRIP)record[1]+=Math.max(0,count-2)*instances;
   else if(a[0]!==this.POINTS)throw Error('Unexpected primitive');
   record[2]+=instances
  }
 }
 const bind=api.bindBuffer,upload=api.bufferData,del=api.deleteBuffer;
 api.bindBuffer=function(slot,b){slots[slot]=b;return bind.call(this,slot,b)};
 api.bufferData=function(slot,v,...args){
  const b=slots[slot],size=typeof v==='number'?v:v.byteLength;
  bytes+=size-(stores.get(b)||0);stores.set(b,size);largest=Math.max(largest,bytes);
  return upload.call(this,slot,v,...args)
 };
 api.deleteBuffer=function(b){bytes-=stores.get(b)||0;stores.delete(b);return del.call(this,b)}
}
"""
sweep="""()=>{
 const methods=['drawCity','drawWorks','drawInterior','drawIvy','drawSpillway','drawShore','drawArbor','drawFans','drawMeadow'];
 for(const n of methods){let f=window[n];window[n]=(...args)=>{meter.switch(n);let out=f(...args);meter.switch('other');return out}};
 let rows=[];
 const mem=meter.mem();
 for(let i=0;i<paths.length;i++){
  resetCanal();frameNo=history=0;opt.light=4;
  const t=2.47,[p,look,fov]=pose(i,.5),l=Math.tan(fov*Math.PI/360);
  const c={eye:p,tan:[l*W/H,l],b:basis(norm(sub(look,p))),jit:[0,0]};
  const flip=([x,y,z])=>[x,-y,z];
  const ref={...c,eye:flip(p),b:c.b.map(flip)};
  if(typeof frameBudget==='function')frameBudget(c,t);
  planShore(c,t);wildlife(t,c);
  meter.reset('other');
  if(typeof waterInView!=='function'||waterInView(c))gpass(target.mirrorG,ref,true,t);
  const mirror=meter.totals;
  meter.reset('other');gpass(target.geom,c,false,t);const main=meter.totals;
  if(typeof geometry!=='undefined'){
   for(const [stats,raw] of [[geometry.main,main],[geometry.water,mirror]]){
    const sum=k=>Object.values(raw).reduce((s,x)=>s+x[k],0);
    if(stats.calls!==sum(0)||stats.triangles!==sum(1))throw Error('HUD mismatch at '+(i+1))
   }
  }
  if(typeof trimPages==='function')trimPages();
  rows.push({id:i+1,title:paths[i][0],main,mirror});
  if(typeof memoryStats==='function'&&i===68){
   const before=memoryStats().uploaded;
   frameBudget(c);meter.reset('repeat');
   gpass(target.mirrorG,ref,true,t);gpass(target.geom,c,false,t);trimPages();
   if(memoryStats().uploaded!==before)throw Error('Warm camera uploaded twice')
  }
 }
 meter.reset('other');bake(basis(mul(norm(lights[4].sun),-1)));
 const result={rows,mem,cache:typeof memoryStats==="function"?memoryStats():null,after:meter.mem(),shadow:meter.totals};
 if(result.cache){
  trimPages(true);
  if(residency.live.size||residency.bytes)throw Error('Cache did not empty');
  if(meter.mem().live!==result.after.live-result.cache.resident)throw Error('Stores did not balance');
  const n=allocation.length;
  for(const m of [2,0,1,2,1]){
   opt.lod=m;fitMirror();
   if(allocation.length!==n||!G.isTexture(target.mirrorG.z))throw Error('Mirror allocation')
  }
  const run=()=>{
   const [p,look,fov]=pose(68,.5),l=Math.tan(fov*Math.PI/360);
   const c={eye:p,tan:[l*W/H,l],b:basis(norm(sub(look,p))),jit:[0,0]};
   frameBudget(c);meter.reset('repeat');gpass(target.geom,c,false,2.47);trimPages();
   return JSON.stringify(meter.totals)
  };
  const cold=run();opt.meadow=0;run();opt.meadow=7;
  if(run()!==cold)throw Error('Lost data on restore');
 }
 return {...result,err:G.getError()}
}"""
with sync_playwright() as pw:
 b=launch(pw);p=b.new_page(viewport=dict(width=1280,height=720));p.set_default_timeout(600000)
 p.on('pageerror',lambda e:print(e,e.stack,flush=True))
 p.add_init_script(monitor)
 p.goto(args.source.resolve().as_uri()+f'?test&q=1&lod={args.lod}'+('&safe&studio' if args.lite else ''))
 data=p.evaluate(sweep)
 assert data['err']==0 and len(data['rows'])==72
 b.close()
for name in ('main','mirror'):
 passes=[row[name].values() for row in data['rows']]
 means=[round(sum(sum(a[k] for a in r) for r in passes)/len(passes),1) for k in range(2)]
 print(name,'calls, triangles',*means)
print('buffers before first frame, peak bytes',data['mem']['live'],data['after']['peak'])
args.out.parent.mkdir(exist_ok=True,parents=True)
args.out.write_text(json.dumps(data,ensure_ascii=False,indent=1))
