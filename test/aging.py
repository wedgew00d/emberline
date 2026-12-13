"""Check aging masks in the actual GPU pipeline at a locked camera and clock."""
from chrome import *
from pathlib import Path
url=Path('index.html').resolve().as_uri()+'?test&q=0&aging=0&voxel'
with sync_playwright() as pw:
 b=launch(pw)
 for fallback in (False,True):
  page=b.new_page(viewport={"width":416,"height":234})
  errors=[]
  page.on("pageerror",lambda e:errors.append(str(e)))
  if fallback:
   page.add_init_script("""const proto=WebGL2RenderingContext.prototype,ext=proto.getExtension;
    proto.getExtension=function(name){return name==='EXT_color_buffer_float'?null:ext.call(this,name)};""")
  page.goto(url)
  assert page.evaluate("!demo.stats().aging && fp!=="+str(fallback).lower())
  def read(on,mask=0,gain=1):
   r=page.evaluate("""([aging,inspect,patinaGain])=>{
    Object.assign(opt,{aging,inspect,patinaGain,taa:false});frameNo=0;
    resetCanal();
    const data=show(28,1.2,1,1,.16),pixels=new Uint8Array(W*H*4);
    gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    if(!window.originalPixels)window.originalPixels=pixels;
    let changed=0,visible=0,strong=0,max=0,hash=2166136261;
    for(let i=0;i<pixels.length;i+=4){
     let d=0;
     for(let j=i;j<i+3;j++){
      d=Math.max(d,Math.abs(pixels[j]-originalPixels[j]));hash=Math.imul(hash^pixels[j],16777619)
     }
     max=Math.max(max,d);if(d>8)changed++;if(d>36)strong++;
     if(pixels[i]>90)visible++;
    }
    const samplers=Object.values(fastLit.uniforms).filter(([_,type])=>
      [gl.SAMPLER_2D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_3D,gl.SAMPLER_2D_SHADOW].includes(type)).length;
    return {gl:gl.getError(),err:data.err,calls:data.calls,count:data.count,submitted:data.submitted,
            max,changed,strong,hash,visible,samplers}
   }""",[on,mask,gain])
   print(fallback,on,mask,gain,r,flush=True)
   assert not errors and r['gl']==r['err']==0 and r['samplers']<=16
   return r
  old=read(False)
  weathered=read(True)
  assert weathered['changed']>9000 and weathered['strong']>600
  for key in ('count','submitted','calls'):
   assert old[key]==weathered[key]
  if not fallback:
   masks=[read(True,i) for i in (6,7,8)]
   assert len(set(m['hash'] for m in masks))==3
   assert min(m['visible'] for m in masks)>100
   mild=read(True,0,.25)
   assert mild['changed']<weathered['changed']
  recovered=read(False)
  assert recovered['max']<=1
  page.close()
 b.close()
