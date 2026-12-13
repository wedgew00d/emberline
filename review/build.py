"""Create the offline structural comparison from fixed WebGL shots. No online services."""
from pathlib import Path
import argparse
import base64
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'output'
# (camera, seconds, sky, position). IDs below are zero-based.
SHOTS = [(22, 1.2, 0, .065), (28, 1.2, 1, .16), (34, 1.62, 1, .7),
         (35, 1.51, 0, .37), (29, 2.34, 1, .68), (32, 1.32, 1, .54)]
# Copy only the camera keys to v0.10.0. Keep the renderer of each release.
EXTRA = [["床版の裂け目",[-2.26536,14.6,-41.5683],[8.11377,15.88,-43.54036],49,[2.70081,14.96,-43.18135],[7.7939,15.54,-42.70959],48],["宙を渡る線",[-11.04473,11.47,-45.75013],[1.24163,10.8,-45.57592],56,[-6.58661,9.92,-44.70687],[3.73128,10.86,-44.53091],57]]


def capture(html, folder, version):
    sys.path.insert(0, str(ROOT / 'test'))
    from chrome import launch, sync_playwright
    with sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport=dict(width=1280, height=720))
        page.set_default_timeout(480000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(html.resolve().as_uri() + '?test&q=1')
        page.evaluate("cams=>{if(paths.length===34)paths.push(...cams)}", EXTRA)
        for i, pose in enumerate(SHOTS):
            report, data = page.evaluate("""([id,t,sky,u])=>{
              resetCanal();frameNo=0;
              const result=show(id,t,3,sky,u);
              return [result,canvas.toDataURL('image/webp',.97)]
            }""", pose)
            if errors or report['err'] or not data.startswith('data:image/webp;'):
                raise RuntimeError((errors, report))
            path = folder / f'{version}-{i}.webp'
            path.write_bytes(base64.b64decode(data.split(',', 1)[1]))
            print(path, report, flush=True)
        browser.close()


def uri(path):
    if not path:
        return None
    mime = {'.png': 'png', '.webp': 'webp', '.jpg': 'jpeg', '.jpeg': 'jpeg'}[path.suffix.lower()]
    return 'data:image/' + mime + ';base64,' + base64.b64encode(path.read_bytes()).decode()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--old', type=Path, default=OUTPUT / 'Emberline-v0100.html')
    parser.add_argument('--new', type=Path, default=ROOT / 'index.html')
    parser.add_argument('--folder', type=Path, default=OUTPUT / 'review')
    parser.add_argument('--reuse', action='store_true', help='Use the 12 existing WebP captures')
    parser.add_argument('--sunset', type=Path, help='Optional i2i reference for view 23')
    parser.add_argument('--viaduct', type=Path, help='Optional i2i reference for view 29')
    parser.add_argument('--section', type=Path, help='Optional i2i reference for view 35')
    parser.add_argument('--out', type=Path, default=OUTPUT / 'Emberline-Compare-v0110.html')
    args = parser.parse_args()
    args.folder.mkdir(exist_ok=True, parents=True)
    images = []
    for version, source in [('0100', args.old), ('0110', args.new)]:
        if not args.reuse:
            if not source.is_file():
                parser.error(f'{source} missing. Supply a standalone build with --old or --new.')
            capture(source, args.folder, version)
        images.append([uri(args.folder / f'{version}-{i}.webp') for i in range(len(SHOTS))])
    images.append([uri(args.sunset), uri(args.viaduct), uri(args.section)])
    template = Path(__file__).with_name('compare.html').read_text(encoding='utf8')
    args.out.parent.mkdir(exist_ok=True, parents=True)
    args.out.write_text(template.replace('/*DATA*/', json.dumps(images, separators=(',', ':'))),
                        encoding='utf8')
    print(args.out)


if __name__ == '__main__':
    main()
