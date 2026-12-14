"""Read back a locked frame and verify cache use and the three GI modes."""
from chrome import *
from pathlib import Path
with sync_playwright() as pw:
    b=launch(pw)
    p=b.new_page(viewport=dict(width=640,height=360))
    p.set_default_timeout(150000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(e))
    p.goto(Path('output/Emberline-v0250.html').resolve().as_uri()+'?test&q=1&nogi&original')
    for mode in ['off','on','solo','reset']:
        data=p.evaluate("""mode=>{
          opt.gi=mode==='on'||mode==='solo';
          opt.indirect=mode==='solo';
          frameNo=0;
          const stats=show(8,2.1,1,0,.30);
          const bytes=new Uint8Array(W*H*4);
          gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
          if(mode==='off')window.baseline=bytes;
          if(mode==='on')window.cache=fluxStats;
          let max=0,difference=0,lit=0,total=0;
          for(let i=0;i<bytes.length;i+=4){
            let d=0;
            for(let k=i;k<i+3;k++){
              d=Math.max(d,Math.abs(bytes[k]-baseline[k]));
              total+=bytes[k];
            }
            max=Math.max(max,d);difference+=Number(d>4);lit+=Number(bytes[i]+bytes[i+1]+bytes[i+2]>60)
          }
          return {w:W,h:H,mean:total/(3*W*H),max,difference,lit,fluxKey,cache:fluxStats===window.cache,err:gl.getError()||stats.err}
        }""",mode)
        print(mode,data,flush=True)
        assert not errors and data['err']==0
        if mode=='off':
            assert not data['fluxKey']
        elif mode=='on':
            assert data['fluxKey']=='0-trueg' and data['difference']>9000
        elif mode=='solo':
            assert data['cache'] and data['lit']>5000 and data['difference']>50000
        else:
            assert data['cache'] and data['max']<=1
    b.close()
