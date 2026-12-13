"""Lock view and clock. Read back vegetation, dynamic, PBR and restored frames."""
from pathlib import Path
from chrome import *

with sync_playwright() as pw:
    b=launch(pw)
    p=b.new_page(viewport=dict(width=480,height=270))
    p.set_default_timeout(300000)
    errors=[]
    p.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
    p.goto(Path('index.html').resolve().as_uri()+'?test&q=0&bare&original')
    assert not p.evaluate('opt.grove')
    read="""([grove,fall,lichen,breeze])=>{
        Object.assign(opt,{grove,fall,lichen,breeze});
        frameNo=0;
        const stats=show(22,1.32,1,0,.21);
        const pixels=new Uint8Array(W*H*4);
        gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        if(!window.bareReference)window.bareReference=pixels;
        if(grove&&!window.groveReference)window.groveReference=pixels;
        function changes(ref){
            let n=0,max=0;
            for(let i=0;i<pixels.length;i+=4){
                let diff=0;
                for(let k=i;k<i+3;k++)diff=Math.max(diff,Math.abs(ref[k]-pixels[k]));
                if(diff)n++;
                max=Math.max(diff,max);
            }
            return {n,max}
        }
        return {fluxKey,shadowKey,instances:stats.submitted,err:stats.err||gl.getError(),
                count:stats.count,old:changes(window.bareReference),full:changes(window.groveReference||pixels),dynamicN}
    }"""
    def grab(g=True,fall=True,moss=True,wind=1):
        r=p.evaluate(read,[g,fall,moss,wind])
        print(g,fall,moss,wind,r,flush=True)
        assert not errors and r['err']==0 and r['dynamicN']<2700
        assert r['count']==(2227764 if g else 2011998)
        assert r['fluxKey'].endswith('g')==g and r['shadowKey'].endswith('g')==g
        return r
    old=grab(False)
    full=grab()
    assert full['old']['n']>9000 and full['instances']>old['instances']
    assert full['dynamicN']==old['dynamicN']+475
    assert grab(fall=False)['full']['max']>3
    assert grab(moss=False)['full']['max']>2
    assert grab(wind=0)['full']['n']>400
    for before,back,key in [(old,grab(False),'old'),(full,grab(),'full')]:
        assert back['instances']==before['instances']
        assert back[key]['max']<=1 and back[key]['n']<=10
    b.close()
