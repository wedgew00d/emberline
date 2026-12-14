"""Playwright integration tests for deferred startup, failure paths and meadow controls."""
from pathlib import Path
from chrome import launch, sync_playwright

URL = (Path(__file__).resolve().parents[1]/'index.html').as_uri()
MONITOR = """
window.alloc=window.biggest=window.requests=0;
const proto=WebGL2RenderingContext.prototype, base=proto.bufferData, partial=proto.bufferSubData;
proto.bufferData=function(slot,value,...rest){
 window.alloc+=typeof value==='number'?value:value.byteLength;
 return base.call(this,slot,value,...rest)
};
proto.bufferSubData=function(slot,offset,src,...rest){
 window.biggest=Math.max(window.biggest,src.byteLength);
 return partial.call(this,slot,offset,src,...rest)
};
const ctx=HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext=function(type,...rest){
 if(type==='webgl2')window.requests++;
 return ctx.call(this,type,...rest)
};
const raf=requestAnimationFrame.bind(window);
window.requestAnimationFrame=f=>{
 if(f.name==='loop' && window.demo && goodFrames>=1){window.advance=f;return 1}
 return raf(f)
}
"""

def check_failures(browser):
    page=browser.new_page()
    page.add_init_script(MONITOR)
    page.goto(URL)
    page.wait_for_function("document.querySelector('#plate').naturalWidth>0")
    assert page.evaluate('!requests && !alloc && fineCount===0 && !window.demo')
    page.evaluate('pending(true)')
    page.goto(URL+'?view=68&q=1')
    page.wait_for_function("document.querySelector('#notice').textContent.includes('前回')")
    assert page.evaluate('!requests && !alloc')
    page.evaluate("canvas.getContext=()=>null")
    page.locator('#lite').click()
    page.wait_for_function('failed')
    assert page.evaluate("!launch.hidden && pending() && !fineCount && $('notice').textContent.includes('WebGL')")
    page.evaluate('pending(false)')
    page.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}})")
    page.goto(URL)
    page.wait_for_function("document.querySelector('#plate').naturalWidth>0")
    page.evaluate('WebGL2RenderingContext.prototype.getError=function(){return this.OUT_OF_MEMORY}')
    page.locator('#standard').click()
    page.wait_for_function('failed')
    assert page.evaluate("!launch.hidden && !fineCount && $('notice').textContent.includes('GPU')")
    print('Deferred context, interrupted startup, WebGL unavailable, storage denied, GPU OOM OK',flush=True)
    page.close()

def exercise(browser,lite,studio=False):
    errors=[]
    page=browser.new_page(viewport=dict(width=390 if lite else 720,height=844 if lite else 405),
                          is_mobile=lite,has_touch=lite,device_scale_factor=2 if lite else 1)
    page.set_default_timeout(1200000)
    page.on("pageerror",lambda e:(print(e,flush=True),errors.append(str(e))))
    page.add_init_script(MONITOR)
    page.goto(URL+('?studio' if studio else ''))
    page.wait_for_function("document.querySelector('#plate').naturalWidth>0")
    assert page.evaluate('!requests && !alloc && fineCount===0 && launch.clientWidth>=launch.scrollWidth')
    page.locator('[data-view="68"]').click()
    page.locator('#lite' if lite else '#standard').click()
    print("launching", lite,studio,flush=True)
    page.wait_for_function('!!window.advance || failed', polling=250)
    assert not page.evaluate('failed'),(page.locator('#notice').text_content(),errors)
    report=page.evaluate('({alloc,biggest,W,H,requests,fineCount,ready,index,stats:demo.stats().meadow})')
    print('lite' if lite else 'full',report,flush=True)
    assert report['requests']==1 and report['ready'] and report['index']==67
    assert report['stats']['visible']>0 and 0<report['biggest']<=110592
    assert page.evaluate('skies.length===paths.length-16 && !demo.stats().glError')
    assert page.evaluate('pending()')
    assert page.evaluate('!opt.taa&&!opt.bloom&&!target.hist&&!target.halo&&!blur&&!combine&&!cheapTAA')
    if lite:
        assert page.evaluate('bootProfile.direct&&!bootProfile.compat&&!fp&&!target.mirror&&allocation.length===1')
        assert page.evaluate('bootProfile.lite && opt.quality===0 && W*H<=480000 && fineCount<700000')
        assert report['alloc']<130000000
    else:
        assert page.evaluate('!bootProfile.lite && opt.quality===1 && fineCount===2220943')
    if not studio:
        assert page.evaluate('bootProfile.direct && !fp && !daylight && !cascades.length && W*H<=180000 && allocation.length===1')
        assert page.evaluate('!target.mirrorG && !fields.length && !lightLit && !fullAir && !fastLit && !finish')
        assert page.evaluate('G.getContextAttributes().powerPreference==="default" && contextTries===1')
        assert page.evaluate('!meadow.shadow && cityQuality()===0 && (!directGrid || !directGrid.tex)')
    else:
        assert page.evaluate('!bootProfile.direct && fields.length===2 && !!target.mirrorG')
    page.evaluate("()=>{awake();clearTimeout(hideTimer)}")
    page.wait_for_timeout(1050)
    if lite:
        page.locator('#settings').tap()
    else:
        page.keyboard.press('g')
    assert page.locator('#lodShots button').count()==6
    assert page.evaluate('demo.stats().memory.lod===1 && residency.bytes>0')
    page.locator('#lodModes button').last.click()
    assert page.evaluate('opt.lod===2')
    page.keyboard.press('F6')
    assert page.evaluate('opt.lod===0')
    page.locator('#lodModes button').nth(1).click()
    assert page.evaluate("opt.lod===1 && $('lodStats').textContent.includes('MiB')")
    page.locator('#lodShots button').first.click()
    assert page.evaluate("index===68 && opt.freeze && !playing")
    if lite:
        page.locator('#settings').tap()
    else:
        page.keyboard.press('g')
    page.screenshot(path='output/lod-'+('mobile' if lite else 'desktop')+'.png')
    assert page.locator('#meadowShots button').count()==8
    assert page.locator('#meadowMode button').count()==6
    page.locator('#meadowMode button').nth(3).click()
    assert page.evaluate("meadowMode()===4 && !$('bloomFill').disabled")
    page.locator('#bloomFill').fill('0')
    assert page.evaluate('opt.bloomFill===0')
    page.locator('#bloomFill').fill('150')
    page.locator('#meadowMode button').nth(4).click()
    page.locator('#meadowShots button').nth(3).click()
    assert page.evaluate("index===70 && progress===.5 && opt.freeze && !playing && opt.bloomFill===1.5")
    page.keyboard.press('Insert')
    assert page.evaluate("!meadowMode() && floorMode()===7 && $('bloomFill').disabled")
    page.keyboard.press('Insert')
    assert page.evaluate("meadowMode()===7")
    page.keyboard.press('F4')
    assert page.evaluate('!opt.freeze && !playing')
    page.evaluate("""()=>{
     dispatchEvent(new Event('pagehide'));
     if(residency.bytes)throw Error('Retained pages');
     setLod(2);advance(performance.now());
     if(!residency.bytes)throw Error('Unable to repopulate');
     const small=target.mirror?.w;
     setLod(1);advance(performance.now());
     if(bootProfile.direct){
      if(target.mirror||target.hist||target.halo||fp)throw Error('Unexpected light targets')
     }else if(target.mirror.w<=small)throw Error('Mirror scale');
    }""")
    assert page.evaluate('!pending() && goodFrames===3 && !demo.stats().glError')
    assert page.evaluate('demo.stats().memory.main.triangles>0 && demo.stats().memory.main.calls>0')
    page.evaluate("""()=>{
     // Exercise slow and recovery windows without timing the software GPU.
     const saved=frameNo;frameNo=40;ms=samples=0;resetBudget();
     const feed=(rate,n)=>{for(let i=0;i<n;i++){ms=1-1/rate;samples=rate-1;report(1/rate)}};
     feed(24,4);
     if(budget.pressure!==2||scale!==1)throw Error('Geometry first');
     feed(60,14);
     if(budget.pressure!==0||scale!==1)throw Error('Recovery');
     frameNo=saved
    }""")
    if not studio:
        page.evaluate("advance(performance.now())")
        page.wait_for_function("()=>{if(!sunAttempted&&!failed)advance(performance.now()); return sunAttempted&&!warming||failed}",polling=250)
        assert page.evaluate("""!failed&&opt.directSun&&!!daylight&&cascades.length===2&&
            allocation.length===1&&!target.hist&&!target.halo&&!target.mirror&&!fp&&!G.getError()""")
        page.keyboard.press('g')
        if lite:
            assert page.evaluate("!directGrid&&!opt.gi&&cascades[0].w===1024&&profileName()==='軽量'")
            assert not page.locator('#bounceToggle').is_visible()
        else:
            assert page.evaluate("""!!directGrid?.tex&&!!meadow.shadow&&cityQuality()===1&&opt.gi&&directGrid.stats.energy>0&&
                directGrid.stats.occupied>0&&!!daylight.uniforms.indirectMap&&
                cascades[0].w===1536&&cascades[1].w===1024&&profileName()==='標準'""")
            page.locator('#bounceToggle').click()
            assert not page.evaluate('opt.gi')
            page.keyboard.press('j')
            assert page.evaluate('opt.gi')
            changed=page.evaluate("""()=>{
             // Read the same camera twice, varying only the bounce term.
             const grab=gi=>{
              opt.gi=gi;
              render(...view(),globalTime);
              const px=new Uint8Array(W*H*4);
              G.readPixels(0,0,W,H,G.RGBA,G.UNSIGNED_BYTE,px);
              return px
             };
             const a=grab(false),b=grab(true);
             let pixels=0;
             for(let i=0;i<a.length;i+=4){
              if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])pixels++
             }
             return pixels
            }""")
            print('Pixels affected by GI',changed,flush=True)
            assert changed>100
            page.evaluate("""()=>{
             const old=directGrid.key,tex=directGrid.tex;
             setLight((opt.light+1)%5);render(...view(),globalTime);
             if(old===directGrid.key||tex!==directGrid.tex||G.getError())throw Error('Rebake')
            }""")
        page.locator('#sunToggle').click(timeout=30000)
        assert page.evaluate('!opt.directSun')
    else:
        page.keyboard.press('g')
        page.evaluate("""()=>{
          if(target.hist||target.halo)throw Error('Early effects');
          buttons.bloom.click();render(...view(),globalTime);
          if(!target.halo||target.hist||G.getError())throw Error('Bloom');
          buttons.bloom.click();buttons.taa.click();render(...view(),globalTime);
          if(!target.hist||target.halo||opt.bloom||G.getError())throw Error('TAA');
          buttons.bloom.click();render(...view(),globalTime);
          if(!opt.taa||!opt.bloom||G.getError())throw Error('Both');
          buttons.bloom.click();buttons.taa.click();render(...view(),globalTime);
          if(target.hist||target.halo||allocation.length!==7||G.getError())throw Error('Release')
        }""")
    assert not errors,errors
    print('Controls, third frame and recovery OK',flush=True)
    page.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=launch(pw)
        check_failures(browser)
        exercise(browser,True)
        exercise(browser,False)
        exercise(browser,False,studio=True)
        browser.close()
