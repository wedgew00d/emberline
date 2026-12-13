"""Verify the lightweight resolve, legacy mode, atmospheric layers and sampler counts."""
from pathlib import Path
from chrome import launch, sync_playwright

with sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(viewport={'width': 384, 'height': 216})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(1500000)
    page.goto(Path('index.html').resolve().as_uri()+'?test&q=0&v0180')
    result = page.evaluate("""()=>{
      const initial=airMode(), report=[],frames=[];
      makeControls();opt.taa=false;opt.reflections=false;
      for(const mode of [0,1,2,4,7,0]){
        setAerial(mode);
        resetCanal();frameNo=0;
        const f=show(38,2.47,1,4,.5),m=demo.stats().aerial;
        const a=new Uint8Array(W*H*4);
        G.readPixels(0,0,W,H,G.RGBA,G.UNSIGNED_BYTE,a);
        frames.push(a);
        report.push([mode,m.mode,m.motes,f.count,f.submitted,f.err,G.getError()]);
      }
      const diff=frames.slice(1).map(a=>{
        let pixels=0,sum=0,max=0;
        for(let i=0;i<a.length;i+=4){
          let d=0;
          for(let j=i;j<i+3;j++)d+=Math.abs(a[j]-frames[0][j]);
          if(d>6)pixels++;
          max=Math.max(max,d);sum+=d;
        }
        return {pixels,sum,max}
      });
      const slots=[G.SAMPLER_2D,G.SAMPLER_3D,G.SAMPLER_2D_ARRAY,G.SAMPLER_2D_SHADOW];
      const samplers=[lightLit,fastLit,mirrorLit,wetGlass.program,aerial.ray,aerial.compose,aerial.grains].map(
        p=>Object.values(p.uniforms).filter(x=>slots.includes(x[1])).length);
      return {initial,report,diff,samplers}
    }""")
    print(result,flush=True)
    assert not errors, errors
    assert result['initial'] == 0 and max(result['samplers']) <= 16
    r = result['report']
    assert [v[1] for v in r] == [0,1,2,4,7,0]
    assert [v[2] for v in r] == [0,0,0,1200,1200,0]
    assert all(v[-2:] == [0, 0] for v in r)
    assert len(set(tuple(v[3:5]) for v in r)) == 1
    assert all(d['pixels'] > 5 for d in result['diff'][:4])
    assert len({d['sum'] for d in result['diff'][:4]}) == 4
    assert result['diff'][-1]['max'] <= 3
    browser.close()
