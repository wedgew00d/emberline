"""Create the offline surface and foliage comparison from fixed WebGL shots. No online services."""
from pathlib import Path
import argparse
import base64
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'output'
# (camera, seconds, sky, position). IDs below are zero-based.
SHOTS = [(22, 1.2, 0, .065), (28, 1.2, 1, .16), (34, 1.62, 1, .7),
         (35, 1.51, 0, .37), (12, 1.86, 1, .82), (24, 1.2, 1, .66),
         (26, 1.2, 0, .54), (36, 1.86, 1, .55), (37, 1.62, 1, .46)]



NEW_VIEWS = '[["雨樋の若葉", [5.43263, 19.15, -41.0421], [7.52272, 19.11, -42.3129], 44, [6.68801, 19.28, -41.04504], [7.81324, 19.23, -42.20429], 47], ["砕石と鉄筋", [2.92997, 16.04, -41.59366], [7.27615, 15.96, -40.79247], 41, [3.5989, 16.25, -40.85378], [7.15767, 16.12, -40.63575], 42]]'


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
        # Add only the two camera paths missing in the reference build.
        page.evaluate("cuts=>{if(paths.length===36)paths.push(...cuts)}",
                      json.loads(NEW_VIEWS))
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
    parser.add_argument('--old', type=Path, default=OUTPUT / 'Emberline-v0120.html')
    parser.add_argument('--new', type=Path, default=ROOT / 'index.html')
    parser.add_argument('--folder', type=Path, default=OUTPUT / 'review')
    parser.add_argument('--reuse', action='store_true', help='Use the 18 existing WebP captures')
    parser.add_argument('--sunset', type=Path, help='Optional i2i reference for view 23')
    parser.add_argument('--viaduct', type=Path, help='Optional i2i reference for view 29')
    parser.add_argument('--section', type=Path, help='Optional i2i reference for view 35')
    parser.add_argument('--cables', type=Path, help='Optional i2i reference for view 36')
    parser.add_argument('--ivy', type=Path, help='Optional i2i reference for view 13')
    parser.add_argument('--out', type=Path, default=OUTPUT / 'Emberline-Compare-v0130.html')
    args = parser.parse_args()
    args.folder.mkdir(exist_ok=True, parents=True)
    images = []
    for version, source in [('0120', args.old), ('0130', args.new)]:
        if not args.reuse:
            if not source.is_file():
                parser.error(f'{source} missing. Supply a standalone build with --old or --new.')
            capture(source, args.folder, version)
        images.append([uri(args.folder / f'{version}-{i}.webp') for i in range(len(SHOTS))])
    images.append([uri(args.sunset), uri(args.viaduct), uri(args.section), uri(args.cables), uri(args.ivy)])
    template = Path(__file__).with_name('compare.html').read_text(encoding='utf8')
    args.out.parent.mkdir(exist_ok=True, parents=True)
    args.out.write_text(template.replace('/*DATA*/', json.dumps(images, separators=(',', ':'))),
                        encoding='utf8')
    print(args.out)


if __name__ == '__main__':
    main()
