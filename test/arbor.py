"""Compare geometry, bark and epiphytes, test reset, slider limits and motion."""
from pathlib import Path
import hashlib
from chrome import launch,sync_playwright

root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=launch(pw)
    page=browser.new_page(viewport=dict(width=384,height=216))
    page.set_default_timeout(1800000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
    page.goto((root/'index.html').as_uri()+'?test&q=0&v0210')
    assert page.evaluate('arborMode()===0 && fringeMode()===7')
    def frame(mode,amount=1,t=2.47,quality=0):
        stats,err,data=page.evaluate("""([m,amount,t,q])=>{
            if(opt.quality!==q){opt.quality=q;resize(W,H)}
            opt.arbor=m;opt.epiphytes=amount;
            resetCanal();frameNo=0;
            const result=show(52,t,1,q?2:4,.5);
            return [demo.stats().tree,result.err,canvas.toDataURL()];
        }""",[mode,amount,t,quality])
        assert not errors and not err,(errors,err)
        assert len(data)>28000 and stats['mode']==mode
        assert (stats['draws']>0)==bool(mode)
        assert (stats['visible']>0)==bool(mode)
        assert stats['visible']<=stats['triangles']
        assert stats['guides']>0 and stats['contacts']>0
        key=hashlib.sha256(data.encode()).hexdigest()
        print(mode,amount,t,quality,stats,key[:10],flush=True)
        return key
    old,shape,bark,leaves,both=[frame(m) for m in (0,1,3,5,7)]
    assert len({old,shape,bark,leaves,both})==5
    assert frame(0)==old
    assert frame(7,0)==bark
    assert frame(7,1.5)!=both
    page.evaluate('opt.reflections=false')
    assert frame(7,1,2.47,2)!=frame(7,1,2.58,2)
    browser.close()
