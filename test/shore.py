"""Render the comparison modes, both settings extremes and two frames in moonlight."""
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
    page.goto((root/'index.html').as_uri()+'?test&q=0&v0200')
    assert page.evaluate('fringeMode()===0 && fallsMode()===7')
    def frame(mode,amount=1,t=2.47,quality=0):
        stats,err,data=page.evaluate("""([m,amount,t,q])=>{
            if(opt.quality!==q){opt.quality=q;resize(W,H)}
            opt.fringe=m;opt.wrack=amount;
            resetCanal();frameNo=0;
            const result=show(48,t,1,q?2:4,.5);
            return [demo.stats().shore,result.err,canvas.toDataURL()];
        }""",[mode,amount,t,quality])
        assert not errors and not err,(errors,err)
        assert len(data)>28000 and stats['mode']==mode
        assert (stats['objects']>0)==bool(mode&4 and amount>0)
        assert (stats['triangles']>0)==bool(mode&1 or mode&4 and amount>0)
        key=hashlib.sha256(data.encode()).hexdigest()
        print(mode,amount,t,quality,stats,key[:10],flush=True)
        return key
    old=frame(0)
    assert len({old,frame(1),frame(2),frame(4),frame(7)})==5
    assert frame(0)==old
    assert frame(4,0)==old
    assert frame(7,0)!=frame(7,1.5)
    page.evaluate('opt.reflections=false')
    assert frame(7,1,2.47,2)!=frame(7,1,2.58,2)
    browser.close()
