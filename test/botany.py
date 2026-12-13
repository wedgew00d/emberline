"""Hold camera, sky, clock and geometry constant when comparing foliage."""
from chrome import *
from pathlib import Path

with sync_playwright() as pw:
 b=launch(pw)
 p=b.new_page(viewport={"width":480,"height":270})
 errors=[]
 p.on("pageerror",lambda e:errors.append(str(e)))
 p.set_default_timeout(240000)
 p.goto(Path('index.html').resolve().as_uri()+'?test&q=0&voxel')
 assert p.evaluate("!demo.stats().organic")
 def shot(hybrid,wind=True):
    r=p.evaluate("""([organic,wind])=>{
      Object.assign(opt,{organic,wind,taa:false});
      frameNo=0;resetCanal();
      const report=show(28,1.2,1,1,.16),data=new Uint8Array(W*H*4);
      G.readPixels(0,0,W,H,G.RGBA,G.UNSIGNED_BYTE,data);
      if(!window.cubes)window.cubes=data;
      if(organic&&!window.leaves)window.leaves=data;
      function delta(ref){
       let pixels=0,peak=0,big=0;
       for(let i=0;i<data.length;i+=4){
        let d=0;
        for(let c=i;c<i+3;c++)d=Math.max(d,Math.abs(data[c]-ref[c]));
        if(d)pixels++;if(d>12)big++;peak=Math.max(peak,d)
       }
       return {pixels,peak,big}
      }
      return {...report,old:delta(cubes),leaves:delta(window.leaves||data),
              fluxKey,shadowKey,ivyVisible,ivyPasses,gl:G.getError()}
    }""",[hybrid,wind])
    print(hybrid,wind,r,flush=True)
    assert not errors and r["err"]==r["gl"]==0
    return r
 a=shot(False)
 b1=shot(True)
 c=shot(True,False)
 b2=shot(True)
 a2=shot(False)
 for field in ("submitted","count","fluxKey","shadowKey"):
    assert a[field]==b1[field]==a2[field]
 assert a['ivyVisible']==a2['ivyVisible']==a['ivyPasses']==a2['ivyPasses']==0
 assert b1['ivyVisible']==b2['ivyVisible']>0
 # At most two batches (stems and leaves) per visible group, 22 groups.
 assert 0<b1['ivyPasses']==b1['calls']-a['calls']<=44
 assert b1['old']['big']>2500
 assert c['leaves']['big']>100
 assert a2['old']['peak']<=1 and b2['leaves']['peak']<=1
 b.close()
