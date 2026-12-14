"""Lose the WebGL context after the controls exist, then restart in compatibility mode."""
from chrome import launch, sync_playwright
from launch import MONITOR, URL, check_failures

def retry(browser,exhaust=False):
    page=browser.new_page(viewport=dict(width=1820,height=886))
    page.set_default_timeout(600000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    # Exercise a GPU process which is still down after the first navigation.
    page.add_init_script(MONITOR+("window.exhaust=true;" if exhaust else "window.exhaust=false;")+"""{
      const old=HTMLCanvasElement.prototype.getContext;
      window.attempts=0;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        if(location.search.includes('recovered=1')&&type==='webgl2'&&++attempts<=(exhaust?99:2)){
          this.dispatchEvent(new WebGLContextEvent('webglcontextcreationerror',{statusMessage:'reset pending'}));
          return null
        }
        return old.call(this,type,...args)
      };
      const gl=WebGL2RenderingContext.prototype,wait=gl.fenceSync;
      gl.fenceSync=function(...args){
        if(!location.search && window.demo && stageName==='主画面・街区'){
          this.getExtension('WEBGL_lose_context').loseContext()
        }
        return wait.apply(this,args)
      }
    }""")
    page.goto(URL)
    page.wait_for_function("document.getElementById('plate').naturalWidth>0")
    assert page.locator('#edition').count()==1
    page.locator('[data-view="71"]').click()
    if exhaust:
        page.add_init_script("Object.defineProperty(window,'sessionStorage',{get(){throw Error('denied')}})")
    page.locator('#standard').click()
    page.wait_for_function('failed && !launch.hidden')
    print('context loss',page.locator('#reason').text_content(),flush=True)
    assert page.evaluate("""!ready&&pending()&&$('reason').textContent.includes('主画面・街区')&&
     $('notice').textContent.includes('GPU')&&$('studyName').childElementCount===0&&
     $('edition').children.length===2&&!$('compat').hidden""")
    page.wait_for_url('**/*recovered=1*')
    page.wait_for_function('!!window.advance || failed',polling=250)
    if exhaust:
        assert page.evaluate("""failed&&attempts===5&&requests===0&&!fineCount&&launch.hidden===false&&
          $('diagnosis').open&&$('reason').textContent.includes('標準　主画面・街区')&&
          $('reason').textContent.includes('互換　描画デバイス')&&$('reason').textContent.includes('reset pending')&&
          $('reason').textContent.includes('0 × 0')&&!$('lite').hidden"""),page.locator('#reason').text_content()
        print('retry exhausted',page.locator('#reason').text_content(),flush=True)
        page.wait_for_timeout(1200)
        assert page.evaluate('failed&&attempts===5')
        assert not errors,errors
        page.close()
        return
    assert page.evaluate("attempts===3&&contextTries===3&&firstFailure.includes('標準　主画面・街区')")
    assert page.evaluate("""!failed&&goodFrames===1&&ready&&bootProfile.compat&&bootProfile.lite&&
      index===70&&params.has('recovered')&&W*H<=180000&&allocation.length===1&&cascades.length===0&&
      fields.length===0&&!target.mirrorG&&!fp&&requests===1&&!G.getError()"""),page.locator('#reason').text_content()
    page.evaluate('advance(performance.now())')
    page.evaluate('advance(performance.now())')
    assert page.evaluate('goodFrames===3&&!pending()&&flight.length<=2')
    page.keyboard.press('x')
    assert page.evaluate('!!walker')
    page.keyboard.press('x')
    assert not page.evaluate('!!walker')
    page.keyboard.press('g')
    assert page.locator('#compatInfo').is_visible()
    assert page.locator('#fxNote').is_visible()
    note=page.locator('#fxNote').text_content()
    assert '互換' in note and '標準　主画面・街区' in note and '3 回目' in note
    # Losing the context again must leave the menu usable, never loop.
    page.evaluate("G.getExtension('WEBGL_lose_context').loseContext()")
    page.wait_for_function('failed&&!launch.hidden')
    page.wait_for_timeout(1250)
    assert page.evaluate("failed&&bootProfile.compat&&!launch.hidden&&$('compat').textContent==='起動画面へ'")
    assert not errors,errors
    print('compatibility recovery, 3 frames, FPS controls and panel OK',flush=True)
    page.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        b=launch(pw)
        check_failures(b)
        retry(b)
        retry(b,exhaust=True)
        b.close()
