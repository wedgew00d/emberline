"""Chromium keyboard, pointer lock, drag look and simultaneous touch input."""
from chrome import *
from pathlib import Path
url=Path("output/Emberline-v0265.html").resolve().as_uri()
def check(b,touch):
    p=b.new_page(viewport=dict(width=800,height=450),has_touch=touch,is_mobile=touch)
    p.set_default_timeout(220000)
    errors=[]
    p.on("pageerror",lambda e:(print(e,e.stack,flush=True),errors.append(e)))
    # Keep renderer enabled. Control the frame intervals independently of GPU speed.
    p.add_init_script("""const raf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=f=>{
        if(f.name==="loop"&&window.demo?.stats().frameNo>=1){window.stepFrame=f;return 0}
        return raf(f)
      }""")
    p.goto(url+"?studio&still&q=0"+("&fps=3" if touch else ""))
    p.wait_for_function("!!window.stepFrame || $('status').textContent.includes('ERROR')")
    assert not errors
    p.wait_for_timeout(1100)
    p.evaluate("()=>{awake();clearTimeout(hideTimer)}")
    if not touch:
        p.locator('#walk').click()
        p.wait_for_timeout(180)
        assert p.evaluate("walker.id===0&&!playing&&!free")
        print("pointer lock",p.evaluate("locked()"),flush=True)
        original=p.evaluate("walker.yaw")
        p.evaluate("()=>{window.moves=[];document.addEventListener('mousemove',e=>moves.push([e.movementX,e.movementY,locked(),walker?.yaw]))}")
        if p.evaluate("locked()"):
            p.mouse.move(330,210)
            p.mouse.move(352,199,steps=2)
            # In headless Chromium Playwright can generate a second, opposite
            # delta when the cursor is re-centred. Check every real input.
            p.wait_for_function("moves.some(m=>m[2]&&m[0]!==0)",timeout=12000)
            deltas=p.evaluate("moves")
            heading=original
            for dx,dy,lock,yaw in deltas:
                assert lock
                heading+=dx*.0017
                assert abs(heading-yaw)<1e-6,(heading,yaw)
            # One known relative delta also has to survive until the next tick.
            assert p.evaluate("""()=>{let y=walker.yaw;canvas.dispatchEvent(new MouseEvent(
                 'mousemove',{bubbles:true,movementX:18,movementY:-6}));
                 return Math.abs(walker.yaw-y-18*.0017)<1e-6}""")
            print("mouse input verified",len(deltas),flush=True)
        else:
            p.mouse.move(330,210)
            p.mouse.down()
            p.mouse.move(352,199,steps=2)
            p.mouse.up()
            assert p.evaluate("walker.yaw")!=original
        p.keyboard.press("3")
        p.keyboard.press("m")
        p.keyboard.down("w")
        p.keyboard.down("Shift")
        p.evaluate("()=>{for(let i=0;i<30;i++)walkTick(1/60)}")
        assert p.evaluate("demo.stats().runner.speed>8.9 && walker.z<10")
        p.keyboard.down("c")
        p.evaluate("walkTick(.1)")
        assert p.evaluate("walker.slide>0&&walker.crouched")
        p.keyboard.press("Space")
        p.evaluate("walkTick(.025)")
        assert p.evaluate("!walker.grounded&&walker.vy>0&&!playing")
        for k in ['c','Shift','w']: p.keyboard.up(k)
        p.mouse.down(button='right')
        p.evaluate("walkTick(.125)")
        assert p.evaluate("walker.zoom>.9")
        p.mouse.up(button='right')
        p.evaluate("()=>{for(let i=0;i<60;i++)walkTick(1/60)}")
        assert p.evaluate("walker.grounded&&walker.zoom<.01&&waves[3]>0")
        p.keyboard.press("r")
        assert p.evaluate("walker.z===13")
        p.keyboard.press("g")
        p.wait_for_function("!locked()")
        p.locator("#feel summary").click()
        for k in ['motion','sensitivity','angle','gain']:
            p.locator('#'+k).focus()
            p.keyboard.press('Home')
        assert p.evaluate("walkPrefs.motion===0&&walkPrefs.sensitivity===20&&walkPrefs.angle===80&&opt.gain===0")
        p.locator("#gain").focus()
        p.keyboard.press('End')
        p.keyboard.press('g')
        p.keyboard.press("j")
        assert p.evaluate("!opt.gi"),p.evaluate("[document.activeElement.id,opt.gi,$('panel').hidden]")
        p.keyboard.press("k")
        assert p.evaluate("opt.gi&&opt.indirect&&opt.gain===1.75")
        p.evaluate("()=>stepFrame(lastT+16)")
        p.screenshot(path="test/only.jpg",quality=92)
        p.keyboard.press("k")
        p.keyboard.press("4")
        assert p.evaluate("!opt.indirect&&walker.id===3")
        p.evaluate("()=>stepFrame(lastT+16)")
        p.keyboard.press("x")
        assert p.evaluate("!walker&&!free")
        # Simulate an embedded document where pointer locking isn't available.
        p.evaluate("()=>{canvas.requestPointerLock=undefined}")
        p.keyboard.press('x')
        original=p.evaluate("walker.yaw")
        p.mouse.move(240,160)
        p.mouse.down()
        p.mouse.move(315,130,steps=5)
        p.mouse.up()
        assert abs(p.evaluate("walker.yaw")-original-75*.0017*.2)<.00001
        p.keyboard.press('x')
    else:
        assert p.evaluate("walker.id===2&&mobile")
        p.screenshot(path='test/fps-touch.jpg',quality=93)
        pad=p.locator('#lower').bounding_box()
        jump=p.locator('#leap').bounding_box()
        s=p.context.new_cdp_session(p)
        def send(kind,pts):
            s.send("Input.dispatchTouchEvent",dict(type='touch'+kind,touchPoints=[dict(x=x,y=y,id=i+1) for i,(x,y) in enumerate(pts)]))
        send('Start',[(60,224),(490,205)])
        send('Move',[(60,155),(555,194)])
        send('Move',[(60,141),(588,187)])
        p.evaluate("()=>{for(let i=0;i<34;i++)walkTick(1/60)}")
        assert p.evaluate("touches.size===2 && walker.yaw>.1 && demo.stats().runner.speed>8.8")
        send('Start',[(60,141),(588,187),(pad['x']+14,pad['y']+14)])
        p.evaluate("walkTick(.065)")
        assert p.evaluate("walker.slide>0")
        send('End',[])
        p.locator('#leap').tap()
        p.evaluate("()=>stepFrame(lastT+16)")
        assert p.evaluate('walker.vy>0&&!keys.size&&!touches.size')
    print("touch" if touch else "desktop",p.evaluate("demo.stats()"),flush=True)
    assert not errors and p.evaluate("gl.getError()===0")
    p.close()
with sync_playwright() as pw:
    b=launch(pw)
    for touch in [False,True]:
        if len(sys.argv)==1 or str(int(touch)) in sys.argv[1:]:check(b,touch)
    b.close()
