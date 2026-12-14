"""Reject real WebGL draws at specific startup stages, without mocking getError()."""
from chrome import launch, sync_playwright
from launch import MONITOR, URL

FAULT = """{
 const proto=WebGL2RenderingContext.prototype, draw=proto.drawArrays;
 window.hits={};window.rejected=0;
 proto.drawArrays=function(mode,first,n){
  if(window.demo&&window.reject){
   const prog=this.getParameter(this.CURRENT_PROGRAM);
   for(const [name,pass] of Object.entries({wet:wetGlass.program,ray:aerial.ray,
     compose:aerial.compose,grains:aerial.grains,lighting:bootProfile.lite?fastLit:lightLit})){
    if(prog!==pass.p)continue;
    hits[name]=(hits[name]||0)+1;
    if(name===reject&&goodFrames===rejectAt){
     // A sampler cannot be set with a float. This produces a genuine
     // GL_INVALID_OPERATION, and leaves the destination untouched.
     rejected++;
     this.uniform1f(this.getUniformLocation(prog,'depthTex'),0);
     return
    }
   }
  }
  return draw.call(this,mode,first,n)
 }
}"""

def exercise(browser,name,label,profile='lite',frame=0):
    page=browser.new_page(viewport=dict(width=480,height=270))
    page.set_default_timeout(600000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script(MONITOR)
    page.add_init_script(FAULT)
    page.goto(URL+'?studio')
    page.evaluate('([name,frame])=>{window.reject=name;window.rejectAt=frame}',[name,frame])
    page.locator('#'+profile).click()
    page.wait_for_function('!!window.advance||failed',polling=250)
    print(profile,name,frame,page.evaluate("[stageName,rejected,hits,skippedFX,$('reason').textContent]"),flush=True)
    if name=='lighting':
        assert page.evaluate("""failed&&!ready&&pending()&&rejected===1&&!skippedFX.length&&
         $('reason').textContent.includes('0x502')&&$('reason').textContent.includes('主画面・照明')""")
    else:
        assert page.evaluate('ready&&!failed&&index===68&&goodFrames===1')
        page.evaluate('advance(performance.now())')
        page.evaluate('advance(performance.now())')
        result=page.evaluate("""()=>{
          bind(target.light);
          const px=fp?new Float32Array(16*16*4):new Uint8Array(16*16*4);
          G.readPixels(W>>1,H>>1,16,16,G.RGBA,fp?G.FLOAT:G.UNSIGNED_BYTE,px);
          bind(null);
          return {hits,rejected,skippedFX,energy:px.reduce((v,c,i)=>v+(i%4===3?0:c),0),
           gl:G.getError(),mode:aerial.mode,ready,failed,goodFrames,pending:pending(),
           note:$('fxNote').textContent,blending:G.isEnabled(G.BLEND)}
        }""")
        print(result,flush=True)
        assert result['hits'][name]==frame+1 and result['rejected']==1
        assert result['skippedFX']==[label] and '0x502' in result['note']
        assert result['energy']>0 and not result['gl'] and not result['blending']
        assert result['ready'] and result['goodFrames']==3 and not result['pending'] and not result['failed']
        assert result['mode']==dict(wet=7,ray=5,compose=4,grains=3)[name]
        page.keyboard.press('g')
        assert page.locator('#fxNote').is_visible()
    assert not errors,errors
    page.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        b=launch(pw)
        exercise(b,'grains','浮遊粒子')
        exercise(b,'compose','大気の合成')
        exercise(b,'ray','光芒と水煙')
        exercise(b,'wet','濡れの合成','standard')
        exercise(b,'grains','浮遊粒子',frame=1)
        exercise(b,'lighting',None)
        b.close()
