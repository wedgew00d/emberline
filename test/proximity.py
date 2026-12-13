"""Exercise local-light separation, reversible fallback and the two diagnostic views."""
from pathlib import Path
from chrome import *

with sync_playwright() as pw:
 b=launch(pw)
 p=b.new_page(viewport=dict(width=512,height=288))
 p.set_default_timeout(600000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(Path('index.html').resolve().as_uri()+'?test&q=0&classic')
 assert p.evaluate("!opt.local && useWorks() && opt.amb && opt.gi")
 def draw(mode,debug=0):
  data=p.evaluate("""([mode,debug])=>{
   Object.assign(opt,{local:!!mode,crevice:!!(mode&1),spill:!!(mode&2),lightDebug:debug,taa:false});
   frameNo=0;resetCanal();
   const frame=show(34,1.62,1,1,.7),a=new Uint8Array(W*H*4);
   G.readPixels(0,0,W,H,G.RGBA,G.UNSIGNED_BYTE,a);
   if(!window.classicFrame)window.classicFrame=a;
   const baseline=window.classicFrame;
   let sum=0,max=0,down=0,up=0,mask=0,tinted=0;
   for(let i=0;i<a.length;i+=4){
    const t=a[i]+a[i+1]+a[i+2];
    const diff=t-baseline[i]-baseline[i+1]-baseline[i+2];
    sum+=t;
    down+=diff<-12;up+=diff>12;
    max=Math.max(max,Math.abs(diff));
    if(debug===1&&a[i]<175)mask++;
    if(debug===2&&Math.abs(a[i]-a[i+2])>10)tinted++
   }
   const samplerCount=Object.values(lightLit.uniforms).filter(v=>[G.SAMPLER_2D,G.SAMPLER_2D_ARRAY,G.SAMPLER_3D,G.SAMPLER_2D_SHADOW].includes(v[1])).length;
   return {mode,debug,mean:sum/(3*W*H),down,up,max,mask,tinted,fluxKey,shadowKey,
    err:frame.err,gl:G.getError(),calls:frame.calls,tris:works.triangles,samplerCount}
  }""",[mode,debug])
  print(data,flush=True)
  assert not errors and data['err']==data['gl']==0 and data['samplerCount']<=16
  return data
 frames=[draw(m) for m in (0,1,2,3,0)]
 for k in ('fluxKey','shadowKey','calls','tris'):
  assert len(set(f[k] for f in frames))==1
 assert frames[1]['down']>2000 and frames[2]['up']>2000
 assert frames[3]['down']>800 and frames[3]['up']>800
 assert frames[-1]['max']<=3
 assert draw(3,1)['mask']>1500
 assert draw(3,2)['tinted']>1500
 b.close()
