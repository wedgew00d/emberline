"""Capture a four-second tracking WebGL sequence with the demo's sound from the interior."""
import argparse
import base64
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'test'))
from chrome import launch, sync_playwright

RATE = 18
COUNT = RATE * 4


def capture(page, dest):
    page.goto((ROOT / 'index.html').as_uri() + '?test&q=1')
    page.evaluate("""()=>{
        opt.light=4;opt.reflections=false;opt.breeze=1.1;opt.taa=true;
        resetCanal();frameNo=0;history=0;
    }""")
    # Warm the temporal history at the first pose, then advance the simulation
    # in equal steps. Never interpolate between source images.
    for i in range(-2, COUNT):
        png, err = page.evaluate("""([i,hz])=>{
          shot(39,.04+.92*Math.max(0,i)/(hz*4-1),1.27+Math.max(0,i)/hz);
          return [canvas.toDataURL().split(',')[1],G.getError()]
        }""", [i, RATE])
        if err:
            raise RuntimeError(f'WebGL {err} at frame {i}')
        if i >= 0:
            (dest / f'wind-{i:03d}.png').write_bytes(base64.b64decode(png))
            print(f'Frame {i + 1}/{COUNT}', flush=True)


def soundtrack(page):
    # Use the demo's own spatial audio graph, with the clock advanced offline.
    pcm = page.evaluate("""async()=>{
      const ac=new OfflineAudioContext(2,44100*4,44100);
      const sound=soundSystem(ac);
      Object.assign(opt,{breeze:1.1,light:4,wind:true,freeze:false});
      sound.master.gain.setValueAtTime(.00001,0);
      sound.master.gain.linearRampToValueAtTime(.77,.21);
      for(let i=0;i<96;i++)sound.refresh(pose(39,.04+.92*i/95,16/9)[0],1.27+i/24,i/24);
      const audio=await ac.startRendering(),raw=new Int16Array(audio.length*2);
      for(let c=0;c<2;c++){
       const channel=audio.getChannelData(c);
       for(let i=0;i<audio.length;i++)raw[i*2+c]=32767*clamp(channel[i],-1,1);
      }
      let bytes=new Uint8Array(raw.buffer),str='';
      for(let j=0;j<bytes.length;j+=16384)str+=String.fromCharCode(...bytes.subarray(j,j+16384));
      return btoa(str)
    }""")
    return base64.b64decode(pcm)


def make_clip(folder, reuse, out):
    with sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport={'width': 640, 'height': 360})
        page.set_default_timeout(600000)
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
    if len(samples) != 44100 * 4 * 4:
        raise RuntimeError('Unexpected audio duration')
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run([
        'ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(RATE), '-i', str(folder/'wind-%03d.png'),
        '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', 'pipe:0', '-t', '4',
        '-c:v', 'libx264', '-threads', '3', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '160k', '-af', 'volume=10dB,afade=t=out:st=3.64:d=0.36',
        '-movflags', '+faststart', str(out)
    ], check=True, input=samples)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reuse', type=Path, help='Directory with all 72 captured wind-NNN.png files')
    parser.add_argument('--out', type=Path, default=ROOT/'output/Emberline-Wind-v0170.mp4')
    args = parser.parse_args()
    if args.reuse:
        for i in range(COUNT):
            if not (args.reuse/f'wind-{i:03d}.png').is_file():
                parser.error(f'Missing frame {i}')
        make_clip(args.reuse, True, args.out)
    else:
        with tempfile.TemporaryDirectory() as d:
            make_clip(Path(d), False, args.out)


if __name__ == '__main__':
    main()
