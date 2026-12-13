"""Fixed-time WebGL checks of the independent v0.15 effects and caster cache."""
from pathlib import Path
from chrome import launch, sync_playwright

with sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(viewport={'width': 416, 'height': 234})
    page.set_default_timeout(750000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(Path('index.html').resolve().as_uri() + '?test&q=1&v0140')
    assert page.evaluate('windMode()===0')
    result = page.evaluate("""()=>{
      makeControls();
      opt.taa=false;opt.reflections=false;
      const reports=[],images=[];
      function mask(){
        let bytes=new Uint8Array(512*1024*4),n=0,hash=2166136261;
        G.bindFramebuffer(G.FRAMEBUFFER,canopyPass.target);
        G.readPixels(0,0,512,1024,G.RGBA,G.UNSIGNED_BYTE,bytes);
        G.bindFramebuffer(G.FRAMEBUFFER,null);
        for(let j=2;j<bytes.length;j+=4){
          if(bytes[j])n++;
          hash=Math.imul(hash^bytes[j],16777619)
        }
        return [n,hash]
      }
      for(const m of [0,1,2,4,7,0]){
        setWind(m);
        resetCanal();frameNo=0;
        const r=show(36,2.47,1,4,.55);
        const frame=new Uint8Array(W*H*4);
        G.readPixels(0,0,W,H,G.RGBA,G.UNSIGNED_BYTE,frame);
        images.push(frame);
        reports.push([windMode(),r.err,G.getError(),canopyStats.passes,canopyStats.draws,r.submitted])
      }
      function diff(a,b){
        let pixels=0,max=0;
        for(let i=0;i<images[a].length;i+=4){
          let d=0;
          for(let c=0;c<3;c++)d=Math.max(d,Math.abs(images[a][i+c]-images[b][i+c]));
          max=Math.max(d,max);
          pixels+=+(d>4)
        }
        return [max,pixels]
      }
      // Repeat the same view without shading the entire scene again. Hash
      // actual caster coverage at constant and advancing times.
      setWind(7);
      const check=[];
      const c={eye:pose(36,.55)[0],b:previous.b};
      for(const [t,wind,breeze] of [[1,true,1],[1,true,1],[1.7,true,1],[1.7,false,1],[3,false,1],[3,true,0]]){
        opt.breeze=breeze;opt.wind=wind;
        projectCanopy(c,t,norm(lights[4].sun));
        check.push([canopyStats.passes,...mask(),G.getError()])
      }
      const units=[G.SAMPLER_2D,G.SAMPLER_3D,G.SAMPLER_2D_ARRAY,G.SAMPLER_2D_SHADOW];
      const samplers=[lightLit,fastLit].map(program=>Object.values(program.uniforms)
        .filter(([,type])=>units.includes(type)).length);
      return {reports,diff:[1,2,3,4,5].map(i=>diff(i,0)),check,samplers}
    }""")
    print(result, flush=True)
    assert not errors, errors
    assert max(result['samplers']) <= 16
    assert all(row[1:3] == [0, 0] for row in result['reports'])
    assert len({row[-1] for row in result['reports']}) == 1
    for mode, row in zip([0, 1, 2, 4, 7, 0], result['reports']):
        assert row[0] == mode and row[3] == (3 if mode & 2 else 2)
        assert row[4] <= 12
    assert all(d[1] > 100 for d in result['diff'][:4])
    assert result['diff'][-1][0] <= 1
    assert [row[0] for row in result['check']] == [3, 0, 3, 3, 0, 3]
    assert all(1000 < n < 512 * 1024 and err == 0 for _, n, _, err in result['check'])
    a, b, c, d, e, f = [row[2] for row in result['check']]
    assert a == b and a != c and c != d and d == e == f
    browser.close()
