"""Real rAF loop, then a separate non-float WebGL 2 fallback run."""
from chrome import *
from pathlib import Path
url=Path('output/Emberline-v0266.html').resolve().as_uri()
with sync_playwright() as pw:
 b=launch(pw)
 errors=[]
 for fallback in [False,True]:
  p=b.new_page(viewport={'width':640,'height':360})
  p.on("pageerror",lambda e: (errors.append(str(e)), print(e,flush=True)))
  p.on("console",lambda e:print(e.text[:280],flush=True))
  p.set_default_timeout(120000)
  if fallback:
   p.add_init_script("""let proto=WebGL2RenderingContext.prototype,ext=proto.getExtension;proto.getExtension=function(k){return k==='EXT_color_buffer_float'?null:ext.call(this,k)};""")
  assert p.goto(url+'?studio&view=7&q=0&light=3') is not None
  p.wait_for_function('window.demo?.stats().frameNo>=3')
  s=p.evaluate('demo.stats()')
  print('running',s,flush=True)
  assert s['glError']==0 and s['ready'] and s['progress']>0 and s['fp']!=fallback
  p.evaluate('()=>{progress=.99999;opt.freeze=false}')
  p.wait_for_function("demo.stats().index==7")
  p.evaluate("freeze()")
  a=p.evaluate("globalTime")
  p.wait_for_timeout(250)
  assert p.evaluate('globalTime')==a
  print('cut 07 -> 08, frozen',a,p.evaluate('demo.stats()'),flush=True)
  p.close()
 assert not errors,errors
 b.close()

