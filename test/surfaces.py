"""Read back real WebGL pixels for the canal solver and material passes."""
from chrome import *
from pathlib import Path

url=Path("output/Emberline-v0150.html").resolve().as_uri()+"?test&q=0"
with sync_playwright() as pw:
 b=launch(pw)
 for fallback in [False,True]:
  p=b.new_page(viewport=dict(width=448,height=252))
  errors=[]
  p.on("pageerror",lambda e:errors.append(str(e)))
  if fallback:
   p.add_init_script("""let proto=WebGL2RenderingContext.prototype,ext=proto.getExtension;proto.getExtension=function(k){return k==='EXT_color_buffer_float'?null:ext.call(this,k)};""")
  p.goto(url)
  result=p.evaluate("""()=>{
   function at(x=100,y=276){
    bind(simulation[waterIndex]);
    const data=fp?new Float32Array(4):new Uint8Array(4);
    G.readPixels(x,y,1,1,G.RGBA,fp?G.FLOAT:G.UNSIGNED_BYTE,data);
    return Array.from(data,n=>fp?n:n/255)
   }
   resetCanal();clearRipples();advanceCanal(.96667);const idle=at();
   waves.set([.4,5.2,1,1.5]);advanceCanal(1);const hit=at();
   advanceCanal(1);const repeat=at();const next=at(101);
   advanceCanal(1+1/30);const ring=at(101);const now=waterClock;
   opt.tide=false;advanceCanal(1.12);const skip=waterClock;
   opt.tide=true;clearRipples();advanceCanal(10);const clean=at();
   return {fp,idle,hit,repeat,next,ring,now,skip,clean,err:G.getError()}
  }""")
  print(result,flush=True)
  assert result['fp']!=fallback and result['err']==0 and not errors
  assert abs(result['idle'][0]-.502)<.01 and result['hit'][0]<.4
  assert result['hit'][2]>.5 and result['hit']==result['repeat']
  assert result['next'][0]-result['ring'][0]>.01
  assert result['now']==result['skip']==31 and result['clean']==result['idle']
  if not fallback:
   def render(i,pbr=True,tide=True,inspect=0):
    h,e,glerr,delta=p.evaluate("""([i,pbr,tide,inspect])=>{
      Object.assign(opt,{pbr,tide,inspect,taa:false});frameNo=0;
      const s=show(i,2.1,1,i===12?3:1,.07);
      let pixels=new Uint8Array(W*H*4);
      G.readPixels(0,0,W,H,G.RGBA,G.UNSIGNED_BYTE,pixels);
      let h=2166136261;
      for(const n of pixels)h=Math.imul(h^n,16777619);
      let max=0,changed=0;
      if(i===13){
        if(!window.waterReference)window.waterReference=pixels;
        for(let j=0;j<pixels.length;j++){
          const diff=Math.abs(waterReference[j]-pixels[j]);
          if(diff)changed++;
          max=Math.max(max,diff)
        }
      }
      return [h,s.err,G.getError(),[changed,max]]
    }""",[i,pbr,tide,inspect])
    assert not e and not glerr and not errors
    if i==13: return (h,delta)
    return h
   water=[render(13,tide=True),render(13,tide=False),render(13,tide=True)]
   print('water',water,flush=True)
   surfaces=[render(12,False)]+[render(12,inspect=n) for n in range(6)]
   print('material',surfaces,'water',water,flush=True)
   assert len(set(surfaces))==7
   assert water[1][1][0]>1000 and water[1][1][1]>4
   # A GPU may round a few channels differently by one 8-bit step.
   assert water[2][1][0]<=30 and water[2][1][1]<=1
  p.close()
 b.close()
