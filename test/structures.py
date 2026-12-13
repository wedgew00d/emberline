"""Exercise the mesh switch and both shadow passes with a frozen clock."""
from chrome import *
from pathlib import Path

with sync_playwright() as pw:
 b=launch(pw)
 p=b.new_page(viewport=dict(width=512,height=288))
 p.set_default_timeout(450000)
 errors=[]
 p.on("pageerror",lambda e:errors.append(str(e)))
 p.goto(Path('index.html').resolve().as_uri()+'?test&q=0&blocks')
 assert p.evaluate('!useWorks() && opt.organic')
 def frame(on):
  info=p.evaluate("""on=>{
   Object.assign(opt,{formed:on,taa:false});frameNo=0;resetCanal();
   const stats=show(34,1.62,1,1,.7);
   const a=new Uint8Array(W*H*4);
   G.readPixels(0,0,W,H,G.RGBA,G.UNSIGNED_BYTE,a);
   if(!window.beforeImage)window.beforeImage=a;
   if(on&&!window.afterImage)window.afterImage=a;
   let before=0,changed=0,after=0;
   for(let k=0;k<a.length;k+=4){
    let d=0;
    for(let i=k;i<k+3;i++){
     d=Math.max(d,Math.abs(a[i]-beforeImage[i]));
     if(on)after=Math.max(after,Math.abs(a[i]-afterImage[i]))
    }
    before=Math.max(before,d);if(d>12)changed++
   }
   return {...stats,mesh:demo.stats().works,changed,before,after,meshShadows,fluxKey,gl:G.getError()}
  }""",on)
  print(info,flush=True)
  assert not errors and info['err']==info['gl']==0
  assert info['mesh']['active']==info['meshShadows']==on
  assert (info['mesh']['draws']>0)==(info['mesh']['drawn']>0)==on
  assert info['after']<=1
  if on:assert info['changed']>6500
  else:assert info['before']<=1
  return info
 seq=[frame(x) for x in [False,True,False,True]]
 for k in ['submitted','count','fluxKey']:
  assert len({s[k] for s in seq})==1
 for s in seq:
  assert s['calls']==seq[0]['calls']+s['mesh']['draws']
 assert p.evaluate('''()=>{
  opt.ruins=false;const a=useWorks();
  opt.dense=false;opt.ruins=true;const b=useWorks();
  opt.dense=true;opt.organic=false;return !a&&!b&&useWorks()
 }''')
 b.close()
