"""Four old/new wipes followed by three continuous WebGL camera takes."""
import argparse
import base64
from pathlib import Path
import subprocess
from wind import ROOT, sync_playwright, launch

VIEWS = [63, 64, 65, 66]
OUT = ROOT / 'output'


def sound():
    # Keep the sound graph running through the four cuts, including the tails.
    with sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page()
        src = (ROOT / 'index.html').read_text(encoding='utf8')
        boot = 'if(manual)init();else requestAnimationFrame(()=>requestAnimationFrame(init));'
        if boot not in src:
            raise RuntimeError('Check bootstrap in src/view.js')
        page.set_content(src.replace(boot, 'mistSources.push([-38,-63,29,11],[38,-105,38,9],[20,-178,22,14]);'))
        pcm = page.evaluate("""async views=>{
          const ac=new OfflineAudioContext(2,44100*20,44100),s=soundSystem(ac);
          Object.assign(opt,{light:4,wind:true,freeze:false});
          s.master.gain.setValueAtTime(.0001,0);
          s.master.gain.linearRampToValueAtTime(.72,.33);
          for(let k=0;k<200;k++){
           const j=k-164,view=j<0?views[Math.floor(k/41)]:[63,64,66][Math.floor(j/12)];
           const u=j<0?.5:.22+.56*(j%12)/11;
           s.refresh(pose(view-1,u,16/9)[0],j<0?k*.1:1.27+(j%12)*.1,k*.1)
          }
          const a=await ac.startRendering(),raw=new Int16Array(a.length*2);
          for(let c=0;c<2;c++){
           const ch=a.getChannelData(c);
           for(let i=0;i<ch.length;i++)raw[i*2+c]=32767*clamp(ch[i],-1,1)
          }
          const bytes=new Uint8Array(raw.buffer);let str='';
          for(let i=0;i<bytes.length;i+=16384)str+=String.fromCharCode(...bytes.subarray(i,i+16384));
          return btoa(str)
        }""", VIEWS)
        browser.close()
    return base64.b64decode(pcm)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--folder', type=Path, default=OUT / 'review')
    cli.add_argument('--clip', type=Path, default=OUT / 'Emberline-Floor-v0240.mp4')
    cli.add_argument('--out', type=Path, default=OUT / 'Emberline-v0240.mp4')
    args = cli.parse_args()
    inputs, filters = [], []
    # The labels travel with their respective sides of the wipe.
    for i, view in enumerate(VIEWS):
        for j, version in enumerate(('0230','0240')):
            inputs.extend(['-loop','1','-framerate','30','-t','4.1','-i',str(args.folder/f'{version}-{i}.webp')])
            text = f'VIEW  {view}    /    v0.{version[1:3]}.0'
            x = '32' if j == 0 else 'w-tw-32'
            filters.append(f'[{2*i+j}:v]format=yuv444p,setsar=1,'
                           f"drawtext=font=Sans:text='{text}':x={x}:y=29:fontsize=19:"
                           f'fontcolor=white:box=1:boxcolor=0x0b1518@0.76:boxborderw=11[v{i}{j}]')
        filters.append(f'[v{i}0][v{i}1]xfade=transition=wipeleft:duration=1.6:offset=0.8,'
                       f'trim=end_frame=123,setpts=PTS-STARTPTS,format=yuv420p[s{i}]')
    filters.append('[8:v]scale=1280:720:flags=lanczos,fps=30,setsar=1,format=yuv420p,setpts=PTS-STARTPTS[s4]')
    filters.append('[s0][s1][s2][s3][s4]concat=n=5:v=1:a=0[v]')
    subprocess.run(['ffmpeg','-loglevel','error','-y','-filter_complex_threads','2',*inputs,
                    '-i',str(args.clip),'-f','s16le','-ar','44100','-ac','2','-i','pipe:0',
                    '-filter_complex',';'.join(filters),'-map','[v]','-map','9:a',
                    '-c:v','libx264','-threads','3','-crf','15','-preset','fast','-pix_fmt','yuv420p',
                    '-c:a','aac','-b:a','160k','-af','volume=10dB,afade=t=out:st=19.5:d=0.5',
                    '-movflags','+faststart',str(args.out)],input=sound(),check=True)


if __name__ == '__main__':
    main()
