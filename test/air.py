"""Read back the shadow atlas and verify weather in a fixed, reproducible shot."""
from chrome import *
from pathlib import Path
url=Path('output/Emberline-v0190.html').resolve().as_uri()+'?test&q=0'
with sync_playwright() as pw:
 b=launch(pw)
 p=b.new_page(viewport=dict(width=384,height=216))
 p.set_default_timeout(220000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url)
 meta=p.evaluate("""()=>{
  const mean=cover=>{
   opt.cover=cover;
   airParams(1,norm(lights[0].sun));bind(cloudAtlas);
   const n=cloudAtlas.w*cloudAtlas.h,bytes=new Uint8Array(n*4);
   G.readPixels(0,0,cloudAtlas.w,cloudAtlas.h,G.RGBA,G.UNSIGNED_BYTE,bytes);
   let sum=0;for(let i=0;i<bytes.length;i+=4)sum+=bytes[i];
   return sum/(255*n)
  };
  const trans=[mean(-.75),mean(0),mean(.75),mean(0)];
  let a=airParams(1,norm(lights[0].sun));
  let b=airParams(51,norm(lights[0].sun));
  let samples=Object.values(fastLit.uniforms).filter(([_,type])=>
    [G.SAMPLER_2D,G.SAMPLER_2D_ARRAY,G.SAMPLER_3D,G.SAMPLER_2D_SHADOW].includes(type)).length;
  return {trans,samples,limit:G.getParameter(G.MAX_TEXTURE_IMAGE_UNITS),distance:
   (a.cloudShift[0]-b.cloudShift[0])*deck.period,err:G.getError()}
 }""")
 print(meta,flush=True)
 lo,mid,hi,restore=meta['trans']
 assert not meta['err'] and lo>mid>hi and restore==mid
 assert abs(meta['distance']-435)<1e-4 and meta['samples']<=min(16,meta['limit'])
 def delta(settings):
  v=p.evaluate("""settings=>{
    frameNo=0;Object.assign(opt,{sky:true,cast:true,taa:false,veil:1,shift:0},settings);
    const r=show(19,2,1,2,.23);
    const data=new Uint8Array(W*H*4);
    G.readPixels(0,0,W,H,G.RGBA,G.UNSIGNED_BYTE,data);
    if(!window.airRef)window.airRef=data;
    let changes=0,max=0;
    for(let i=0;i<data.length;i++){
      const d=Math.abs(airRef[i]-data[i]);
      changes+=Number(d>3);max=Math.max(max,d)
    }
    return {changes,max,err:G.getError()||r.err}
  }""",settings)
  assert not v['err'] and not errors,errors
  print(settings,v,flush=True)
  return v
 delta({})
 assert delta({'sky':False})['changes']>500
 assert delta({'shift':15})['changes']>500
 assert delta({})['changes']<12
 b.close()
