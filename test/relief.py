"""Check independent material and foliage controls, including a full A/B/A cycle."""
from chrome import launch, sync_playwright
from pathlib import Path

with sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(viewport={'width': 480, 'height': 270})
    page.set_default_timeout(540000)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(Path('index.html').resolve().as_uri() + '?test&q=0&v0120')
    assert page.evaluate('closeMode() === 0')
    result = page.evaluate("""()=>{
      // Manual mode skips tour UI creation. The public comparison controls
      // also synchronize the panel when activated from the keyboard.
      makeControls();opt.taa=false;
      const images=[], reports=[];
      for(const mode of [0,1,2,3,0]){
        setClose(mode);
        resetCanal();frameNo=0;
        const report=show(12,1.86,1,1,.82);
        const rgb=new Uint8Array(W*H*4);
        G.readPixels(0,0,W,H,G.RGBA,G.UNSIGNED_BYTE,rgb);
        reports.push([report.err,G.getError(),report.count,report.submitted,closeMode(),ivyPasses]);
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
      const samplerTypes=[G.SAMPLER_2D,G.SAMPLER_3D,G.SAMPLER_2D_ARRAY,G.SAMPLER_2D_SHADOW];
      const samplers=[lightLit,fastLit].map(program=>Object.values(program.uniforms)
        .filter(([,type])=>samplerTypes.includes(type)).length);
      return {reports,samplers,base:diff(0,4),surface:diff(0,1),plants:diff(0,2),
              both:diff(0,3),plusPlants:diff(1,3),plusSurface:diff(2,3)}
    }""")
    print(result)
    assert not errors, errors
    assert max(result['samplers']) <= 16
    assert result['base'][0] <= 1
    for key in ['surface', 'plants', 'both', 'plusPlants', 'plusSurface']:
        assert result[key][1] > 100, key
    for mode, report in zip([0, 1, 2, 3, 0], result['reports']):
        assert report[:2] == [0, 0] and report[4] == mode
        assert report[2:4] == result['reports'][0][2:4]
    browser.close()
