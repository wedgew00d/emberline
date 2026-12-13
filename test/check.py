from chrome import *
from pathlib import Path
import base64
with sync_playwright() as pw:
 b=launch(pw)
 w=int(os.getenv("W",960)); h=int(os.getenv("H",round(w*9/16)))
 p=b.new_page(viewport={'width':w,'height':h})
 p.on("pageerror", lambda e:print("ERROR",e,e.stack,flush=True))
 p.on("console",lambda m:print(m.text[:400],flush=True))
 t=time.time()
 p.set_default_timeout(240000)
 p.goto(Path('output/Emberline-v0150.html').resolve().as_uri()+'?test&q='+os.getenv('Q','1'))
 print('start',time.time()-t,flush=True)
 p.evaluate('()=>{'+os.getenv('PRE','')+'}')
 for i in sys.argv[1:] or ['0']:
  t=time.time()
  code=i if not i.isdigit() else 'show('+i+','+os.getenv("T","0")+','+os.getenv("N","1")+','+os.getenv("L","0")+')'
  info,data=p.evaluate('()=>{let q='+code+';return [q,canvas.toDataURL().split(",")[1]]}')
  Path('test/'+os.getenv('TAG','s')+(i if i.isdigit() else 'x')+'.png').write_bytes(base64.b64decode(data))
  print(i,info,round(time.time()-t,3),flush=True)
 b.close()
