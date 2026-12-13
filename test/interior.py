"""Smoke test the 3 layers, their old proxies, light cache and exact return."""
from pathlib import Path
from chrome import launch, sync_playwright

with sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(viewport={'width': 384, 'height': 216})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(750000)
    page.goto(Path('index.html').resolve().as_uri()+'?test&q=0&v0160')
    result = page.evaluate("""()=>{
      const initial=interiorMode(), frames=[], stats=[];
      makeControls();opt.taa=false;
      for(const mode of [0,1,2,4,7,0]){
        setFit(mode);
        resetCanal();frameNo=0;
        const f=show(39,2.47,1,4,.5);
        const a=new Uint8Array(W*H*4),m=demo.stats().interior;
        G.readPixels(0,0,W,H,G.RGBA,G.UNSIGNED_BYTE,a);
        stats.push([m.mode,m.draws,m.visible,f.count,f.submitted,f.err,G.getError()]);
        frames.push(a)
      }
      const diff=frames.slice(1).map(a=>{
        let pixels=0,sum=0,max=0;
        for(let i=0;i<a.length;i+=4){
          let d=0;
          for(let j=i;j<i+3;j++)d+=Math.abs(a[j]-frames[0][j]);
          if(d>9)pixels++;
          max=Math.max(max,d);sum+=d;
        }
        return {pixels,sum,max}
      });
      setFit(7);opt.dense=false;
      const sparse=interiorMode();
      opt.dense=true;
      return {initial,stats,diff,sparse,far:fitMasks({eye:[0,500,-40]})}
    }""")
    print(result, flush=True)
    assert not errors, errors
    assert result['initial'] == result['sparse'] == 0
    assert result['far'] == [0, 0, 0]
    stats = result['stats']
    assert [v[0] for v in stats] == [0, 1, 2, 4, 7, 0]
    assert stats[0][1:3] == stats[-1][1:3] == [0, 0]
    assert all(v[2] > 0 and v[1] > 0 for v in stats[1:5])
    assert sum(v[2] for v in stats[1:4]) == stats[4][2]
    assert len({tuple(v[3:5]) for v in stats}) == 1
    assert all(v[-2:] == [0, 0] for v in stats)
    assert all(v['pixels'] > 150 for v in result['diff'][:4])
    assert len({v['sum'] for v in result['diff'][:4]}) == 4
    assert result['diff'][-1]['max'] <= 3
    browser.close()
