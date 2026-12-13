"""Capture two fixed-camera WebGL studies of floor ripples and rain on glass with the demo's sound from the interior."""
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
COUNT = RATE * 6


def capture(page, dest):
    page.goto((ROOT / 'index.html').as_uri() + '?test&q=1')
    # The entire city, the mirror, and the camera stay fixed for each take.
    # Keep the HDR light buffer, depth, normals and the deck mip chain on
    # the GPU. Run the real droplet shader, resolve, bloom and grade each tick.
    page.evaluate("""()=>{
        Object.assign(opt,{light:4,taa:false,reflections:true,moisture:7});
        const draw=quad,base=fbo(W,H,[hdr],false,G.LINEAR);
        let queue=[];
        window.prepareTake=id=>{
          resetCanal();frameNo=0;history=0;queue=[];
          quad=(dest,program,args)=>{
            if(program===wetGlass.program){
              bind(target.hist[frameNo%2]);
              G.bindTexture(T,base.t[0]);
              G.copyTexSubImage2D(T,0,0,0,0,0,W,H);
              queue.push([dest,program,{...args,litScene:base.t[0]}])
            }else if(queue.length)queue.push([dest,program,args]);
            draw(dest,program,args)
          };
          try {shot(id,.5,1.27)} finally {quad=draw}
          if(queue.length<3||queue.at(-1)[1]!==display)throw Error('Missing water pass');
          const original=canvas.toDataURL();
          wetFrame(1.27);
          if(original!==canvas.toDataURL())throw Error('Static and cached water passes differ')
        };
        window.wetFrame=t=>{
          for(const [dst,s,args] of queue)draw(dst,s,s===wetGlass.program?{...args,tm:t}:args)
        }
    }""")
    for i in range(COUNT):
        if i % (COUNT // 2) == 0:
            page.evaluate('id=>prepareTake(id)', 40 + i // (COUNT // 2))
        png, err = page.evaluate("""sec=>{
          wetFrame(1.27+sec);
          return [canvas.toDataURL().split(',')[1],G.getError()]
        }""", (i % (COUNT // 2)) / RATE)
        if err:
            raise RuntimeError(f'WebGL {err} at frame {i}')
        (dest / f'wind-{i:03d}.png').write_bytes(base64.b64decode(png))
        print(f'Frame {i + 1}/{COUNT}', flush=True)


def soundtrack(page):
    # Use the demo's own spatial audio graph, with the clock advanced offline.
    pcm = page.evaluate("""async()=>{
      const ac=new OfflineAudioContext(2,44100*6,44100);
      const sound=soundSystem(ac);
      Object.assign(opt,{breeze:1.1,light:4,wind:true,freeze:false});
      sound.master.gain.setValueAtTime(.00001,0);
      sound.master.gain.linearRampToValueAtTime(.77,.21);
      for(let i=0;i<144;i++)sound.refresh(pose(i<72?40:41,.5,16/9)[0],1.27+i/24,i/24);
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
        page = browser.new_page(viewport={'width': 960, 'height': 540})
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
    if len(samples) != 44100 * 4 * 6:
        raise RuntimeError('Unexpected audio duration')
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run([
        'ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(RATE), '-i', str(folder/'wind-%03d.png'),
        '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', 'pipe:0', '-t', '6',
        '-c:v', 'libx264', '-threads', '3', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '160k', '-af', 'volume=10dB,afade=t=out:st=5.64:d=0.36',
        '-movflags', '+faststart', str(out)
    ], check=True, input=samples)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reuse', type=Path, help='Directory with all 108 captured wind-NNN.png files')
    parser.add_argument('--out', type=Path, default=ROOT/'output/Emberline-Rain-v0180.mp4')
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
