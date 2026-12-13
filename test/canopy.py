"""Check independent growth and leaf lighting controls, including a full A/B/A cycle."""
from chrome import launch, sync_playwright
from pathlib import Path

with sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(viewport={'width': 480, 'height': 270})
    page.set_default_timeout(540000)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(Path('index.html').resolve().as_uri() + '?test&q=0&v0130')
    assert page.evaluate('canopyMode() === 0')
    result = page.evaluate("""()=>{
      // Manual mode skips tour UI creation. The public comparison controls
      // also synchronize the panel when activated from the keyboard.
      makeControls();opt.taa=false;
      const images=[], reports=[];
      for(const mode of [0,1,2,3,0]){
        setCanopy(mode);
        resetCanal();frameNo=0;
        const report=show(36,1.86,1,1,.55);
        const rgb=new Uint8Array(W*H*4);
        G.readPixels(0,0,W,H,G.RGBA,G.UNSIGNED_BYTE,rgb);
        reports.push([report.err,G.getError(),report.count,report.submitted,canopyMode(),ivyPasses,canopyStats.passes,canopyStats.draws]);
        images.push(rgb);
      }
      function diff(a,b){
        let peak=0,visible=0;
        for(let i=0;i<images[a].length;i+=4){
          let d=0;
          for(let c=i;c<i+3;c++)d=Math.max(d,Math.abs(images[a][c]-images[b][c]));
          peak=Math.max(peak,d);
          if(d>4)visible++
        }
        return [peak,visible]
      }
      // Q0 only projects the open bank. The first pass at a new time or
      // with a changed plant batch must repaint it, a second still must reuse it.
      const passes=[];
      setCanopy(3);
      for(const [wind,t] of [[true,2.4],[true,2.4],[false,3.1],[false,4.2]]){
        opt.wind=wind;
        const shot=show(36,t,1,1,.55);
        const mask=new Uint8Array(512*1024*4);
        G.bindFramebuffer(G.FRAMEBUFFER,canopyPass.target);
        G.readPixels(0,0,512,1024,G.RGBA,G.UNSIGNED_BYTE,mask);
        G.bindFramebuffer(G.FRAMEBUFFER,null);
        let covered=0,hash=0;
        for(let k=2;k<mask.length;k+=4){
          if(mask[k])covered++;
          hash=Math.imul(hash^mask[k],16777619)
        }
        passes.push([canopyStats.passes,canopyStats.leaves,shot.err,G.getError(),covered,hash]);
      }
      const samplerTypes=[G.SAMPLER_2D,G.SAMPLER_3D,G.SAMPLER_2D_ARRAY,G.SAMPLER_2D_SHADOW];
      const samplers=[lightLit,fastLit].map(program=>Object.values(program.uniforms)
        .filter(([,type])=>samplerTypes.includes(type)).length);
      return {passes,reports,samplers,base:diff(0,4),growth:diff(0,1),light:diff(0,2),
              both:diff(0,3),plusLight:diff(1,3),plusGrowth:diff(2,3)}
    }""")
    print(result)
    assert not errors, errors
    assert [r[0] for r in result['passes']] == [1,0,1,0]
    assert all(r[1]>100 and r[2:4]==[0,0] and 1000 < r[4] < 512*1024 for r in result['passes'])
    a,b,c,d = [r[5] for r in result['passes']]
    assert a == b and a != c and c == d
    assert max(result['samplers']) <= 16
    assert result['base'][0] <= 1
    for key in ['growth', 'light', 'both', 'plusLight', 'plusGrowth']:
        assert result[key][1] > 100, key
    for mode, report in zip([0, 1, 2, 3, 0], result['reports']):
        assert report[:2] == [0, 0] and report[4] == mode
        assert report[6] == int(bool(mode & 2))
        assert (0 < report[7] <= 4) if mode & 2 else (report[7] == 0)
        assert report[2:4] == result['reports'][0][2:4]
    browser.close()
