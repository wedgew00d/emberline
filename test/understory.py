"""Exercise the new floor inspector, density endpoints, A/B and touch layout."""
from pathlib import Path
from hashlib import sha256
from chrome import launch,sync_playwright

root=Path(__file__).resolve().parents[1]
url=(root/'index.html').as_uri()
errors=[]

def run(browser,mobile):
    page=browser.new_page(viewport=dict(width=390 if mobile else 640,height=844 if mobile else 360),
                          is_mobile=mobile,has_touch=mobile)
    page.set_default_timeout(1600000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
    page.add_init_script("""const nativeRAF=requestAnimationFrame.bind(window);
      window.requestAnimationFrame=f=>{
       if(f.name==='loop'&&window.demo?.stats().frameNo>=1){window.resumeShot=f;return 1}
       return nativeRAF(f)
      }""")
    page.goto(url+'?view=64&q=0&still'+('&v0230' if mobile else ''))
    page.wait_for_function('window.resumeShot!=null')
    page.wait_for_timeout(1200)
    assert page.evaluate('demo.stats().ready && !demo.stats().glError && skies.length===paths.length-16')
    assert page.evaluate('floorMode()')==(0 if mobile else 7)
    assert page.locator('#floorShots button').count()==8
    assert page.locator('#floorMode button').count()==6
    if mobile:
        page.evaluate('()=>{awake();clearTimeout(hideTimer)}')
        page.locator('#settings').tap()
        page.locator('#floorMode button').nth(4).tap()
        assert page.evaluate("floorMode()===7&&$('panel').scrollWidth<=$('panel').clientWidth+1")
        page.locator('#floorShots button').nth(0).tap()
        assert page.evaluate("index===62 && opt.freeze && $('panel').hidden")
        page.evaluate('resumeShot(performance.now())')
        assert page.evaluate('!demo.stats().glError && demo.stats().floor.visible>0')
    else:
        page.keyboard.press('g')
        page.locator('#floorShots button').nth(1).click()
        assert page.evaluate("index===63 && progress===.5 && opt.light===4 && opt.freeze && !playing")
        page.keyboard.press('F4')
        assert page.evaluate('!opt.freeze && !playing')
        page.keyboard.press('F4')
        assert page.evaluate('opt.freeze && !playing')
        page.keyboard.press('PageDown')
        assert page.evaluate("!floorMode() && fanMode()===7 && $('carpet').disabled")
        page.keyboard.press('PageDown')
        assert page.evaluate("floorMode()===7 && !$('carpet').disabled")
        page.keyboard.press('PageUp')
        assert page.evaluate("!fanMode() && !floorMode() && arborMode()===7")
        page.keyboard.press('PageDown')
        assert page.evaluate('floorMode()===7 && fanMode()===7')
        page.evaluate("resize(352,198)")
        def frame(id,m,value=100):
            stats,err,data=page.evaluate("""([id,m,v])=>{
              setFloor(m);$('carpet').value=v;$('carpet').dispatchEvent(new Event('input'));
              frameNo=0;resetCanal();const s=show(id,2.47,1,4,.5);
              return [demo.stats().floor,s.err,canvas.toDataURL()]
            }""",[id,m,value])
            assert not err and not errors and stats['mode']==m,(err,errors)
            assert len(data)>21000
            if not m:
                assert not stats['calls'] and not stats['visible']
            digest=sha256(data.encode()).hexdigest()
            print(id+1,m,value,stats['visible'],digest[:12],flush=True)
            return digest
        old,leaf,garden,both=[frame(63,m) for m in [0,1,4,7]]
        assert len({old,leaf,garden,both,frame(63,7,0),frame(63,7,150)})==6
        assert frame(63,0)==old
        assert len({frame(62,m) for m in [0,2,7]})==3
    assert not errors,errors
    page.close()
    print('touch' if mobile else 'desktop','ok',flush=True)

with sync_playwright() as pw:
    browser=launch(pw)
    run(browser,False)
    run(browser,True)
    browser.close()
