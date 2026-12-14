"""Create the offline twigs, foliage density and transmitted light comparison from fixed WebGL shots. No online services."""
from pathlib import Path
import argparse
import base64
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'output'
# (camera, seconds, sky, position). IDs below are zero-based.
SHOTS = [(57, 2.47, 4, 0.5), (58, 2.47, 4, 0.5), (59, 2.47, 4, 0.5), (53, 2.47, 4, 0.5),
         (60, 2.47, 4, 0.5), (25, 2.47, 4, 0.5), (61, 2.47, 0, 0.5), (22, 2.47, 4, 0.5)]


def capture(html, folder, version):
    sys.path.insert(0, str(ROOT / 'test'))
    from chrome import launch, sync_playwright
    with sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport=dict(width=1280, height=720))
        page.set_default_timeout(1450000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(html.resolve().as_uri() + '?test&q=1')
        if version == '0220':
            # Register only the five new paths with the old renderer.
            js = (ROOT / 'src/cameras.js').read_text(encoding='utf8')
            views = json.loads(js.split('const fanViews=')[1].split(';')[0])
            page.evaluate('v=>{if(paths.length===57)paths.push(...v)}', views)
        cuts = [(f'{version}-{i}', pose, 7) for i, pose in enumerate(SHOTS)]
        if version == '0230':
            cuts += [(f'mode-{mode}', SHOTS[0], mode) for mode in (1, 3, 5)]
        for name, pose, mode in cuts:
            if mode != 7:
                page.evaluate('m=>opt.crown=m', mode)
            report, data = page.evaluate("""([id,t,sky,u])=>{
              resetCanal();frameNo=0;
              const result=show(id,t,2,sky,u);
              return [result,canvas.toDataURL('image/webp',.97)]
            }""", pose)
            if errors or report['err'] or not data.startswith('data:image/webp;'):
                raise RuntimeError((errors, report))
            path = folder / f'{name}.webp'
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
    parser.add_argument('--old', type=Path, default=OUTPUT / 'Emberline-v0220.html')
    parser.add_argument('--new', type=Path, default=ROOT / 'index.html')
    parser.add_argument('--folder', type=Path, default=OUTPUT / 'review')
    parser.add_argument('--reuse', action='store_true', help='Use the 19 existing WebP captures')
    parser.add_argument('--vault', type=Path, help='Optional i2i reference for view 58')
    parser.add_argument('--fork', type=Path, help='Optional i2i reference for view 54')
    parser.add_argument('--leaves', type=Path, help='Optional i2i reference for view 59')
    parser.add_argument('--spire', type=Path, help='Optional i2i reference for view 60')
    parser.add_argument('--film', type=Path, help='Optional MP4 from review/wind.py')
    parser.add_argument('--out', type=Path, default=OUTPUT / 'Emberline-Compare-v0230.html')
    args = parser.parse_args()
    args.folder.mkdir(exist_ok=True, parents=True)
    images = []
    for version, source in [('0220', args.old), ('0230', args.new)]:
        if not args.reuse:
            if not source.is_file():
                parser.error(f'{source} missing. Supply a standalone build with --old or --new.')
            capture(source, args.folder, version)
        images.append([uri(args.folder / f'{version}-{i}.webp') for i in range(len(SHOTS))])
    images.append([uri(args.vault), uri(args.leaves), uri(args.spire), uri(args.fork), None, None, None, None])
    images.append([uri(args.folder / f'mode-{mode}.webp') for mode in (1, 3, 5)])
    template = Path(__file__).with_name('compare.html').read_text(encoding='utf8')
    film = 'data:video/mp4;base64,' + base64.b64encode(args.film.read_bytes()).decode() if args.film else ''
    template = template.replace('/*FILM*/', json.dumps(film))
    args.out.parent.mkdir(exist_ok=True, parents=True)
    args.out.write_text(template.replace('/*DATA*/', json.dumps(images, separators=(',', ':'))),
                        encoding='utf8')
    print(args.out)


if __name__ == '__main__':
    main()
