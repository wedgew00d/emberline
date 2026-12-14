"""Record three meadow WebGL takes and the demo's procedural environmental audio."""
import argparse
import base64
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'test'))
from chrome import launch, sync_playwright

RATE = 10
TAKE = 12
COUNT = TAKE * 3


def capture(page, dest):
    page.goto((ROOT / 'index.html').as_uri() + '?test&q=0')
    page.evaluate("Object.assign(opt,{light:4,taa:true,reflections:true,meadow:7,litter:7,crown:7,arbor:7,fringe:7,falls:7,aerial:7})")
    for i in range(COUNT):
        shot, j = divmod(i, TAKE)
        png = page.evaluate("""([id,j,fps,n])=>{
          if(j===0){history=0;resetCanal();frameNo=0}
          const progress=.22+.56*j/(n-1);
          shot(id,progress,1.27+j/fps);
          if(G.getError()!==G.NO_ERROR)throw Error('WebGL capture');
          return canvas.toDataURL().split(',')[1]
        }""", [[67,69,70][shot],j,RATE,TAKE])
        (dest / f'flow-{i:03d}.png').write_bytes(base64.b64decode(png))
        print(f'Frame {i + 1}/{COUNT}', flush=True)


def soundtrack(page):
    # Use the demo's own spatial audio graph, with the clock advanced offline.
    pcm = page.evaluate("""async([rate,take,count])=>{
      const ac=new OfflineAudioContext(2,Math.round(44100*count/rate),44100);
      const sound=soundSystem(ac);
      Object.assign(opt,{breeze:1.1,light:4,wind:true,freeze:false});
      sound.master.gain.setValueAtTime(.00001,0);
      sound.master.gain.linearRampToValueAtTime(.77,.21);
      for(let i=0;i<count;i++)sound.refresh(pose([67,69,70][Math.floor(i/take)],.22+.56*(i%take)/(take-1),16/9)[0],1.27+(i%take)/rate,i/rate);
      const audio=await ac.startRendering(),raw=new Int16Array(audio.length*2);
      for(let c=0;c<2;c++){
       const channel=audio.getChannelData(c);
       for(let i=0;i<audio.length;i++)raw[i*2+c]=32767*clamp(channel[i],-1,1);
      }
      let bytes=new Uint8Array(raw.buffer),str='';
      for(let j=0;j<bytes.length;j+=16384)str+=String.fromCharCode(...bytes.subarray(j,j+16384));
      return btoa(str)
    }""", [RATE, TAKE, COUNT])
    return base64.b64decode(pcm)


def make_clip(folder, reuse, out):
    with sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport={'width': 576, 'height': 324})
        page.set_default_timeout(1600000)
        if not reuse:
            capture(page, folder)
        else:
            # In reuse mode the renderer isn't needed. Load the same JS definitions
            # with boot disabled and the same waterfall sources as in the city.
            src = (ROOT / 'index.html').read_text()
            boot = 'if(manual)init();else requestAnimationFrame(()=>requestAnimationFrame(init));'
            if boot not in src:
                raise RuntimeError('Review the bootstrap in src/view.js')
            data = src.replace(boot, 'mistSources.push([-38,-63,29,11],[38,-105,38,9],[20,-178,22,14]);')
            page.set_content(data)
        samples = soundtrack(page)
        browser.close()
    if len(samples) != round(44100 * COUNT / RATE) * 4:
        raise RuntimeError('Unexpected audio duration')
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run([
        'ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(RATE), '-i', str(folder/'flow-%03d.png'),
        '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', 'pipe:0', '-t', str(COUNT / RATE),
        '-c:v', 'libx264', '-threads', '3', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '160k', '-af', f'volume=10dB,afade=t=out:st={COUNT / RATE - .36}:d=0.36',
        '-movflags', '+faststart', str(out)
    ], check=True, input=samples)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reuse', type=Path, help='Directory with all 36 captured flow-NNN.png files')
    parser.add_argument('--out', type=Path, default=ROOT/'output/Emberline-Meadow-v0250.mp4')
    args = parser.parse_args()
    if args.reuse:
        for i in range(COUNT):
            if not (args.reuse/f'flow-{i:03d}.png').is_file():
                parser.error(f'Missing frame {i}')
        make_clip(args.reuse, True, args.out)
    else:
        with tempfile.TemporaryDirectory() as d:
            make_clip(Path(d), False, args.out)


if __name__ == '__main__':
    main()
