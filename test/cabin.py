"""Exercise the three interior controls, the daylight layer and its cache."""
from pathlib import Path
from chrome import launch, sync_playwright

with sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(viewport={'width': 384, 'height': 216})
    page.set_default_timeout(750000)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(Path('index.html').resolve().as_uri()+'?test&q=1&v0150')
    verify = page.evaluate("""()=>{
      makeControls();opt.reflections=false;opt.taa=false;
      const frames=[],report=[],projection=[];
      const before=cabinMode();
      for(const m of [0,1,2,4,7,0]){
        setCabin(m);
        resetCanal();frameNo=0;
        const stats=show(38,2.47,1,4,.5);
        const data=new Uint8Array(W*H*4);
        G.readPixels(0,0,W,H,G.RGBA,G.UNSIGNED_BYTE,data);
        frames.push(data);
        report.push([cabinMode(),stats.err,G.getError(),stats.count,stats.submitted]);
      }
      function difference(a,b){
        let max=0,changed=0,sum=0;
        for(let i=0;i<frames[a].length;i+=4){
          let d=0;
          for(let k=i;k<i+3;k++)d+=Math.abs(frames[a][k]-frames[b][k]);
          if(d>12)changed++;max=Math.max(max,d);sum+=d
        }
        return [max,changed,sum]
      }
      setCabin(7);
      const c={eye:pose(38,.5)[0],b:previous.b};
      const buffer=new Uint8Array(512*1024*4);
      for(const [time,light,q] of [[1,4,1],[1,4,1],[2,4,1],[2,2,1],[2,4,0]]){
        opt.light=light;opt.quality=q;
        const a=projectCanopy(c,time,norm(lights[light].sun));
        let hash=0,covered=0;
        if(a.windowCast){
          G.bindFramebuffer(G.FRAMEBUFFER,canopyPass.target);
          G.readPixels(0,0,512,1024,G.RGBA,G.UNSIGNED_BYTE,buffer);
          G.bindFramebuffer(G.FRAMEBUFFER,null);
          for(let i=2;i<buffer.length;i+=4){
            hash=Math.imul(hash^buffer[i],16777619);
            if(buffer[i])covered++;
          }
        }
        projection.push([a.windowCast,canopyStats.passes,canopyStats.draws,hash,covered,G.getError()])
      }
      const units=[G.SAMPLER_2D,G.SAMPLER_3D,G.SAMPLER_2D_ARRAY,G.SAMPLER_2D_SHADOW];
      const samplers=[lightLit,fastLit].map(program=>Object.values(program.uniforms).filter(([,t])=>units.includes(t)).length);
      const diff=frames.slice(1).map((v,i)=>difference(0,i+1));
      return {before,report,diff,projection,samplers}
    }""")
    print(verify, flush=True)
    assert not errors, errors
    assert verify['before'] == 0
    assert max(verify['samplers']) <= 16
    assert [r[0] for r in verify['report']] == [0,1,2,4,7,0]
    assert all(r[1:3] == [0,0] for r in verify['report'])
    assert len({tuple(r[3:]) for r in verify['report']}) == 1
    assert all(d[1]>100 for d in verify['diff'][:4])
    assert len({d[2] for d in verify['diff'][:4]}) == 4
    assert verify['diff'][-1][0] <= 3
    frames = verify['projection']
    assert [f[:2] for f in frames] == [[1,4],[1,0],[1,4],[0,3],[0,1]]
    assert all(f[2]<=20 and f[5]==0 for f in frames)
    assert frames[0][3] == frames[1][3] != frames[2][3]
    assert all(1000<f[4]<512*1024 for f in frames[:3])
    browser.close()
