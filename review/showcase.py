"""Four old/new wipes followed by three continuous WebGL camera takes."""
import argparse
import base64
from pathlib import Path
import subprocess
from wind import ROOT, sync_playwright, launch

VIEWS = [69, 23, 58, 8]
OUT = ROOT / 'output'


def sound(wipes_only=False):
    # Keep the sound graph running through the four cuts, including the tails.
    with sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page()
        src = (ROOT / 'index.html').read_text(encoding='utf8')
        boot = 'if(manual)init();else requestAnimationFrame(()=>requestAnimationFrame(init));'
        if boot not in src:
            raise RuntimeError('Check bootstrap in src/view.js')
        page.set_content(src.replace(boot, 'mistSources.push([-38,-63,29,11],[38,-105,38,9],[20,-178,22,14]);'))
        pcm = page.evaluate("""async ([views,wipes])=>{
          const ac=new OfflineAudioContext(2,44100*20,44100),s=soundSystem(ac);
          Object.assign(opt,{light:4,wind:true,freeze:false});
          s.master.gain.setValueAtTime(.0001,0);
          s.master.gain.linearRampToValueAtTime(.72,.33);
          for(let k=0;k<200;k++){
           const j=wipes?-1:k-164,view=j<0?views[Math.floor(k/(wipes?50:41))]:[68,70,71][Math.floor(j/12)];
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
        }""", [VIEWS,wipes_only])
        browser.close()
    return base64.b64decode(pcm)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--folder', type=Path, default=OUT / 'review')
    cli.add_argument('--clip', type=Path, default=OUT / 'Emberline-Meadow-v0260.mp4')
    cli.add_argument('--out', type=Path, default=OUT / 'Emberline-v0260.mp4')
    cli.add_argument('--wipes-only',action='store_true',help='Four 5-second comparisons at the original resolution')
    args = cli.parse_args()
    duration = 5 if args.wipes_only else 4.1
    inputs, filters = [], []
    # The labels travel with their respective sides of the wipe.
    for i, view in enumerate(VIEWS):
        for j, version in enumerate(('0250','0260')):
            inputs.extend(['-loop','1','-framerate','30','-t',str(duration),'-i',str(args.folder/f'{version}-{[1,4,5,7][i]}.webp')])
            text = f'VIEW  {view}    /    v0.{version[1:3]}.0'
            x = '32' if j == 0 else 'w-tw-32'
            filters.append(f'[{2*i+j}:v]format=yuv444p,setsar=1,'
                           f"drawtext=font=Sans:text='{text}':x={x}:y=29:fontsize=19:"
                           f'fontcolor=white:box=1:boxcolor=0x0b1518@0.76:boxborderw=11[v{i}{j}]')
        filters.append(f'[v{i}0][v{i}1]xfade=transition=wipeleft:duration=1.8:offset=0.9,'
                       f'trim=end_frame={round(30*duration)},setpts=PTS-STARTPTS,format=yuv420p[s{i}]')
    if args.wipes_only:
        filters.append('[s0][s1][s2][s3]concat=n=4:v=1:a=0[v]')
        audio_track = '8:a'
    else:
        inputs.extend(['-i',str(args.clip)])
        audio_track = '9:a'
        filters.append('[8:v]scale=1280:720:flags=lanczos,fps=30,setsar=1,format=yuv420p,setpts=PTS-STARTPTS[s4]')
        filters.append('[s0][s1][s2][s3][s4]concat=n=5:v=1:a=0[v]')
    subprocess.run(['ffmpeg','-loglevel','error','-y','-filter_complex_threads','2',*inputs,
                    '-f','s16le','-ar','44100','-ac','2','-i','pipe:0',
                    '-filter_complex',';'.join(filters),'-map','[v]','-map',audio_track,
                    '-c:v','libx264','-threads','3','-crf','15','-preset','fast','-pix_fmt','yuv420p',
                    '-c:a','aac','-b:a','160k','-af','volume=10dB,afade=t=out:st=19.5:d=0.5',
                    '-movflags','+faststart',str(args.out)],input=sound(args.wipes_only),check=True)


if __name__ == '__main__':
    main()
