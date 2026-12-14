"""Check the water material and the actual composite, including the reflection.

Uses the same fixed camera and no temporal interpolation in each mode. The
old RGB-as-colour error is visible even when gl.getError() returns zero.
"""
from pathlib import Path
from chrome import launch, sync_playwright

URL=(Path(__file__).resolve().parents[1]/'index.html').as_uri()
FRAME="""([mode,id,seconds])=>{
 opt.flowLook=mode;
 const cam=pose(id-1,.5);
 render(...cam,seconds);
 const pixels=()=>{const a=new Uint8Array(W*H*4);G.readPixels(0,0,W,H,G.RGBA,G.UNSIGNED_BYTE,a);return a};
 const rgb=pixels();
 bind(target.geom);G.readBuffer(G.COLOR_ATTACHMENT0);
 const packed=pixels();bind(null);
 let counts=[0,0,0],hash=0,wrong=0,lit=0,reflection=0,refWrong=0;
 for(let i=0;i<packed.length;i+=4){
   let r=rgb[i],g=rgb[i+1],b=rgb[i+2],k=packed[i+3];
   let fault=(b>g+34&&b>r+50)||(g>r+60&&g>b+32);
   hash=Math.imul((hash^r^g<<8^b<<16),16777619);
   if(mode?k>=28&&k<=30:k===7||k===8){
     counts[mode?k-28:k-7]++;
     if(fault)wrong++;
     if(Math.min(r,g,b)>126)lit++;
   }
   // The reflected curtain is visible in this part of shot 45.
   const u=(i/4%W)/W,v=Math.floor(i/4/W)/H;
   if(id===45&&v<.11&&u>.42&&u<.64){reflection++;if(fault)refWrong++}
 }
 return {hash,counts,lit,wrong,reflection,refWrong,err:G.getError(),lost:G.isContextLost(),
   buffers:allocation.length,draws:geometry.main.calls,tri:geometry.main.triangles,
   spray:spillway.drops,flow:spillway.draws,clock:seconds}
}"""

def exercise(browser, profile, query):
    page=browser.new_page(viewport=dict(width=672,height=320))
    page.set_default_timeout(720000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(URL+'?test&direct&light=4&q=1'+query)
    assert page.evaluate('!!window.demo && bootProfile.direct && !fp && !target.mirrorG')
    assert page.evaluate('hasDistrict()')==(profile=='standard')
    def take(mode,shot=45,t=6.5):
        row=page.evaluate(FRAME,[mode,shot,t])
        assert not errors and not row['lost'] and row['err']==0 and row['buffers']==1,(row,errors)
        assert row['counts'][0]>100 and row['flow']>0,row
        return row
    old=take(0)
    corrected=take(1)
    assert old['wrong']>100 and corrected['wrong']<old['wrong']*.1,(old,corrected)
    assert corrected['refWrong']<=old['refWrong'],(old,corrected)
    assert corrected['lit']>50 and corrected['counts'][1]>10 and corrected['counts'][2]>0,corrected
    assert all(old[k]==corrected[k] for k in ('tri','draws','flow','spray')),(old,corrected)
    print(profile, '45 old / corrected',old,corrected,flush=True)
    if profile=='standard':
        new=take(2)
        assert all(old[k]==new[k] for k in ('tri','draws','flow','spray')),(old,new)
        assert new['wrong']<old['wrong']*.1 and new['refWrong']<=old['refWrong'],new
        assert new['hash']!=corrected['hash'] and new['hash']!=take(2,t=6.75)['hash']
        assert new['hash']==take(2)['hash']
        train=take(2,3)
        assert train['wrong']<sum(train['counts'])*.05,train
        print('restored 45 and train 03',new,train,flush=True)
    page.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        b=launch(pw)
        for profile,query in [('standard',''),('lite','&safe'),('compat','&compat')]:
            exercise(b,profile,query)
        b.close()
