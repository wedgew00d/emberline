"""Fixed view and time. Verify structural A/B, shadows, GI and a reversible readback."""
from chrome import *
from pathlib import Path
with sync_playwright() as pw:
    b=launch(pw)
    p=b.new_page(viewport=dict(width=512,height=288))
    p.set_default_timeout(300000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(Path('index.html').resolve().as_uri()+'?test&q=0')
    frames=[]
    for on in [True,False,True]:
        data=p.evaluate("""on=>{
          opt.ruins=on;frameNo=0;resetCanal();
          const s=show(22,1.2,1,0,.065),a=new Uint8Array(W*H*4);
          gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a);
          if(!window.source)window.source=a;
          let changed=0,max=0,large=0;
          for(let i=0;i<a.length;i+=4){
           const d=Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-source[i+k])));
           if(d)changed++;if(d>12)large++;max=Math.max(d,max)
          }
          return {...s,openPixels,changed,large,max,fluxKey,shadowKey,gl:gl.getError()}
        }""",on)
        print(data,flush=True)
        assert not errors and data["err"]==data["gl"]==0
        assert data["count"]==(2151514 if on else 2227764)
        assert data["fluxKey"]==data["shadowKey"]==("0-truegr" if on else "0-trueg")
        frames.append(data)
    assert frames[0]["openPixels"]==frames[2]["openPixels"]!=frames[1]["openPixels"]
    assert frames[1]["large"]>5000
    assert frames[0]["submitted"]==frames[2]["submitted"]!=frames[1]["submitted"]
    assert frames[2]["max"]<=1 and frames[2]["changed"]<=10
    b.close()
