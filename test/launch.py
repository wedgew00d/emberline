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

def exercise(browser,lite):
    errors=[]
    page=browser.new_page(viewport=dict(width=390 if lite else 720,height=844 if lite else 405),
                          is_mobile=lite,has_touch=lite,device_scale_factor=2 if lite else 1)
    page.set_default_timeout(1200000)
    page.on("pageerror",lambda e:(print(e,flush=True),errors.append(str(e))))
    page.add_init_script(MONITOR)
    page.goto(URL)
    page.wait_for_function("document.querySelector('#plate').naturalWidth>0")
    assert page.evaluate('!requests && !alloc && fineCount===0 && launch.clientWidth>=launch.scrollWidth')
    page.locator('[data-view="68"]').click()
    page.locator('#lite' if lite else '#standard').click()
    print("launching", lite,flush=True)
    page.wait_for_function('!!window.advance || failed', polling=250)
    assert not page.evaluate('failed'),(page.locator('#notice').text_content(),errors)
    report=page.evaluate('({alloc,biggest,W,H,requests,fineCount,ready,index,stats:demo.stats().meadow})')
    print('lite' if lite else 'full',report,flush=True)
    assert report['requests']==1 and report['ready'] and report['index']==67
    assert report['stats']['visible']>0 and report['biggest']==1048576
    assert page.evaluate('skies.length===paths.length-16 && !demo.stats().glError')
    assert page.evaluate('pending()')
    if lite:
        assert page.evaluate('bootProfile.lite && opt.quality===0 && W*H<=480000 && fineCount<700000')
        assert report['alloc']<130000000
    else:
        assert page.evaluate('!bootProfile.lite && opt.quality===1 && fineCount===2220943')
    page.evaluate("()=>{awake();clearTimeout(hideTimer)}")
    page.wait_for_timeout(1050)
    if lite:
        page.locator('#settings').tap()
    else:
        page.keyboard.press('g')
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
    page.evaluate('advance(performance.now())')
    page.evaluate('advance(performance.now())')
    assert page.evaluate('!pending() && goodFrames===3 && !demo.stats().glError')
    if lite:
        page.evaluate("G.getExtension('WEBGL_lose_context').loseContext()")
        page.wait_for_function("failed && !launch.hidden")
        assert page.evaluate("pending() && $('standard').hidden && $('notice').textContent.includes('GPU')")
    assert not errors,errors
    print('Controls, third frame and recovery OK',flush=True)
    page.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=launch(pw)
        check_failures(browser)
        exercise(browser,True)
        exercise(browser,False)
        browser.close()
