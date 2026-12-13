"""Render the release, exercise all water layers, then compare the F10 bypass."""
from pathlib import Path
import hashlib
from chrome import launch,sync_playwright

root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    b=launch(pw)
    p=b.new_page(viewport=dict(width=416,height=234))
    p.set_default_timeout(900000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.on("console",lambda m:print(m.text[:180],flush=True) if m.type=='error' else None)
    p.goto((root/'index.html').as_uri()+'?test&q=0')
    def frame(mode,time=2.47,sky=4,quality=0):
        state,err,data=p.evaluate("""([m,t,l,q])=>{
            if(opt.quality!==q){opt.quality=q;resize(W,H)}
            opt.falls=m;
            resetCanal();frameNo=0;
            const s=show(44,t,1,l,.5);
            return [demo.stats().falls,s.err,canvas.toDataURL()]
        }""",[mode,time,sky,quality])
        assert not errors and err==0,(errors,err)
        assert len(data)>45000
        assert state['mode']==mode
        assert (state['draws']>0)==bool(mode)
        assert (state['drops']>0)==bool(mode&2)
        key=hashlib.sha256(data.encode()).hexdigest()
        print(mode,time,sky,quality,state,key[:12],flush=True)
        return key
    legacy=frame(0)
    assert len(set([legacy]+[frame(m) for m in (1,3,5,7)]))==5
    assert legacy==frame(0)
    p.evaluate("Object.assign(opt,{discharge:.4,reflections:false})")
    a=frame(7)
    p.evaluate("opt.discharge=1.6")
    assert frame(7)!=a
    p.evaluate("Object.assign(opt,{discharge:1,reflections:true})")
    assert frame(7,2.51,2,2)!=frame(7,2.56,2,2)
    b.close()
