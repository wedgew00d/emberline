"""Compare shoots, density and backlight, test reset, slider limits and motion."""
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
    page.goto((root/'index.html').as_uri()+'?test&q=0&v0220')
    assert page.evaluate('fanMode()===0 && arborMode()===7')
    assert page.evaluate('skies.length===paths.length-16 && skies.every(s=>lights[s])')
    assert page.evaluate('fanShots.filter(([i])=>i>=57).every(([i,u,l])=>skies[i-16]===l)')
    def frame(mode,amount=1,t=2.47,quality=0):
        stats,err,data=page.evaluate("""([m,amount,t,q])=>{
            if(opt.quality!==q){opt.quality=q;resize(W,H)}
            opt.crown=m;opt.leafFill=amount;
            resetCanal();frameNo=0;
            const result=show(57,t,1,q?2:4,.5);
            return [demo.stats().fans,result.err,canvas.toDataURL()];
        }""",[mode,amount,t,quality])
        assert not errors and not err,(errors,err)
        assert len(data)>28000 and stats['mode']==mode
        assert (stats['calls']>0)==bool(mode)
        assert (stats['visible']>0)==bool(mode and amount)
        assert stats['visible']<=stats['leaves']
        assert stats['spurs']>0 and stats['groups']>0
        if not mode & 4:
            assert stats['projections']==0
        frame.maps=stats['projections']
        key=hashlib.sha256(data.encode()).hexdigest()
        print(mode,amount,t,quality,stats,key[:10],flush=True)
        return key
    old,twigs,dense,light,both=[frame(m) for m in (0,1,3,5,7)]
    assert len({old,twigs,dense,light,both})==5
    assert frame.maps==1
    assert frame(7)==both and frame.maps==0
    assert frame(0)==old
    bare=frame(7,0)
    assert bare!=dense and frame.maps==1
    assert frame(7,0)==bare and frame.maps==0
    assert frame(7,1.5)!=both
    page.evaluate('opt.reflections=false')
    assert frame(7,1,2.47,2)!=frame(7,1,2.58,2)
    browser.close()
