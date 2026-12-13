"""Render both density settings and check that switching back restores the image within one quantization step."""
from chrome import *
from pathlib import Path
with sync_playwright() as pw:
    b=launch(pw)
    p=b.new_page(viewport=dict(width=640,height=360))
    p.set_default_timeout(120000)
    p.goto(Path('index.html').resolve().as_uri()+'?test&q=0')
    shots=[]
    for enabled in [True,False,True]:
        result=p.evaluate("""flag=>{
          demo.opt.dense=flag;
          frameNo=0;
          const stats=demo.show(8,2.1,1,0,.3);
          const bytes=new Uint8Array(W*H*4);
          gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
          let hash=2166136261;
          for(let byte of bytes)hash=Math.imul(hash^byte,16777619);
          if(!window.refBytes)window.refBytes=bytes;
          let changes=0,largest=0,delta=0;
          for(let i=0;i<bytes.length;i+=4){
           let pixel=0;
           for(let k=i;k<i+3;k++)pixel=Math.max(pixel,Math.abs(bytes[k]-refBytes[k]));
           changes+=Number(pixel>0);delta+=pixel;largest=Math.max(largest,pixel)
          }
          return {...stats,hash,postError:gl.getError(),changes,largest,delta}
        }""",enabled)
        print(result,flush=True)
        assert result['err']==result['postError']==0
        assert result['count']==(2227764 if enabled else 177569)
        assert (result['drawnFine']>0)==enabled
        assert result['submitted']<result['count']
        shots.append(result)
    # One SwiftShader readback differed by 1/255 on one pixel. Require near-exact
    # restoration and identical draw submissions even when readback hashes differ.
    assert shots[1]['changes']>1000 and shots[0]['hash']!=shots[1]['hash']
    assert shots[0]['submitted']==shots[2]['submitted']
    assert shots[2]['largest']<=1 and shots[2]['changes']<=10
    b.close()
