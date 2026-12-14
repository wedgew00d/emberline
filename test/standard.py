"""Exercise the v0.26.6 standard launch, in-place comparison and optional failure.
The first run uses the real scene. In the two fallback checks no geometry
is rasterized, but program linking, allocations and the render graph are real.
"""
from pathlib import Path
from chrome import launch, sync_playwright
from launch import MONITOR

URL=(Path(__file__).resolve().parents[1]/'output/Emberline-v0266.html').as_uri()

def check_flow_controls(page):
    shots=page.locator('#flowShots button')
    modes=page.locator('#flowModes button')
    assert shots.count()==6 and modes.count()==3
    for i,n in enumerate([3,45,44,43,46,47]):
        page.keyboard.press('g')
        shots.nth(i).click()
        assert page.evaluate("n=>index===n-1&&progress===.5&&opt.freeze&&!playing&&!walker&&opt.light===4&&(fallsMode()&1)===1",n)
    page.keyboard.press('g')
    shots.nth(1).click()
    assert page.evaluate('hasDistrict()&&opt.flowLook===2')
    page.evaluate('window.held=globalTime')
    for mode in (0,2):
        page.keyboard.press('F10')
        assert page.evaluate('mode=>opt.flowLook===mode&&globalTime===held&&index===44&&hasDistrict()',mode)
    page.keyboard.press('t')
    assert page.evaluate('!opt.freeze&&!playing')
    page.keyboard.press('t')
    page.keyboard.press('g')
    modes.nth(1).click()
    assert modes.nth(1).get_attribute('aria-pressed')=='true'
    for mode in (0,1):
        page.keyboard.press('F10')
        assert page.evaluate('mode=>opt.flowLook===mode&&opt.freeze',mode)
    modes.nth(2).click()
    page.locator('#flowPlay').click()
    assert page.evaluate('opt.flowLook===2&&!opt.freeze&&!playing&&index===44&&progress===.5')
    print('water comparison, 6 shots, lock and playback OK',flush=True)

def exercise(browser,mode):
    page=browser.new_page(viewport=dict(width=840,height=400))
    page.set_default_timeout(800000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.add_init_script(MONITOR)
    if mode!='normal':
        page.add_init_script("""{
          const gl=WebGL2RenderingContext.prototype;
          for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
            gl[k]=function(){}
          }
        }""")
    page.goto(URL)
    page.wait_for_function("document.getElementById('plate').naturalWidth>0")
    assert page.locator('#finishCheck').is_checked()
    assert page.evaluate('!G&&!district.geo&&!district.rock&&!requests')
    if mode=='off':
        page.locator('#finishCheck').uncheck()
    if mode=='fail':
        page.evaluate("""()=>{
           const create=createProgram;
           createProgram=(v,f,flags='')=>{
            if(f===simpleFrag&&flags.includes('WEATHERED'))throw Error('test lighting fault');
            return create(v,f,flags)
           }
        }""")
    page.locator('#standard').click()
    page.wait_for_function('!!window.advance||failed',polling=200)
    assert page.evaluate("""!failed&&ready&&goodFrames===1&&!district.ready&&!district.geo&&!district.rock&&
      !daylight&&allocation.length===1&&fineCount===2220943&&requests===1"""),page.locator('#reason').text_content()
    print(mode,'first image OK',flush=True)
    page.wait_for_function("""()=>{
      if(!warming&&!sunAttempted&&!failed)advance(performance.now());
      return (sunAttempted&&!warming)||failed
    }""",polling=150)
    assert page.evaluate("""!failed&&!pending()&&opt.gi&&daylight&&opt.directSun&&goodFrames===3&&
      !fp&&!target.mirrorG&&!target.halo&&!target.hist&&allocation.length===1&&cascades.length===2&&G.getError()===0""")
    if mode!='normal':
        assert page.locator('#flowModes button').last.is_disabled()
        assert page.evaluate("""!hasDistrict()&&!district.geo&&!district.light&&!district.rock&&$('districtTools').hidden""")
        assert ('test lighting fault' in page.locator('#fxNote').text_content())==(mode=='fail')
    else:
        assert page.evaluate("""hasDistrict()&&district.geo&&district.light&&district.rock&&
          !!district.light.uniforms.weatherMap&&!!district.geo.uniforms.aggregate"""),page.locator('#fxNote').text_content()
        page.keyboard.press('g')
        assert page.locator('#finishToggle').is_visible()
        page.locator('#districtShots button').first.click()
        assert page.evaluate("opt.freeze&&index===0&&opt.light===4&&!playing&&!walker")
        # Only the two programs change. The underlying camera, clock,
        # cascades, geometry and the main targets stay put.
        page.evaluate("window.pinned=[target.geom,cascades[0],directGrid.tex,globalTime]")
        def frame():
            return page.evaluate("""()=>{
             render(...view(),globalTime);
             const b=new Uint8Array(4*W*H);G.readPixels(0,0,W,H,G.RGBA,G.UNSIGNED_BYTE,b);
             let h=0;for(let x of b)h=Math.imul(h^x,16777619);
             return h
            }""")
        upgraded=frame()
        page.keyboard.press('b')
        assert not page.evaluate('hasDistrict()')
        original=frame()
        page.keyboard.press('g')
        page.locator('#finishToggle').click()
        assert page.evaluate('hasDistrict()')
        assert upgraded!=original and upgraded==frame()
        assert page.evaluate("""target.geom===pinned[0]&&cascades[0]===pinned[1]&&directGrid.tex===pinned[2]&&
          globalTime===pinned[3]&&allocation.length===1&&!G.getError()""")
        page.locator('#districtShots button').nth(1).click()
        assert page.evaluate('index===32&&opt.light===1&&opt.freeze&&!walker')
        page.keyboard.press('g')
        page.locator('#districtShots button').last.click()
        assert page.evaluate('walker?.id===0&&opt.light===4&&opt.freeze')
        page.keyboard.press('b')
        assert page.evaluate('!hasDistrict()&&!!walker')
        page.keyboard.press('b')
        page.keyboard.press('t')
        assert page.evaluate('hasDistrict()&&!opt.freeze&&!!walker')
        print(mode,'locked A/B and FPS controls OK',flush=True)
        check_flow_controls(page)
    assert not errors,errors
    print(mode,'OK',flush=True)
    page.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        b=launch(pw)
        for mode in ('normal','off','fail'):
            exercise(b,mode)
        b.close()
