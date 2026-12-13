"""Create the offline wet materials, reflection and droplet comparison from fixed WebGL shots. No online services."""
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
         (26, 1.2, 0, .54), (36, 1.86, 1, .55), (36, 2.47, 4, .55),
         (38, 2.47, 4, .5), (39, 2.47, 4, .5), (38, 2.47, 2, .78),
         (40, 2.47, 4, .5), (41, 2.47, 4, .5), (34, 2.47, 4, .7)]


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
        if version == '0170':
            # Register only the two new paths with the old renderer.
            js = (ROOT / 'src/cameras.js').read_text(encoding='utf8')
            views = json.loads(js.split('const wetViews=')[1].split(';')[0])
            page.evaluate('v=>{if(paths.length===40)paths.push(...v)}', views)
        cuts = [(f'{version}-{i}', pose, 7) for i, pose in enumerate(SHOTS)]
        if version == '0180':
            cuts += [(f'mode-{mode}', SHOTS[12], mode) for mode in (1, 2, 4)]
        for name, pose, mode in cuts:
            if mode != 7:
                page.evaluate('m=>opt.moisture=m', mode)
            report, data = page.evaluate("""([id,t,sky,u])=>{
              resetCanal();frameNo=0;
              const result=show(id,t,3,sky,u);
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
    parser.add_argument('--old', type=Path, default=OUTPUT / 'Emberline-v0170.html')
    parser.add_argument('--new', type=Path, default=ROOT / 'index.html')
    parser.add_argument('--folder', type=Path, default=OUTPUT / 'review')
    parser.add_argument('--reuse', action='store_true', help='Use the 33 existing WebP captures')
    parser.add_argument('--sunset', type=Path, help='Optional i2i reference for view 23')
    parser.add_argument('--viaduct', type=Path, help='Optional i2i reference for view 29')
    parser.add_argument('--section', type=Path, help='Optional i2i reference for view 35')
    parser.add_argument('--cables', type=Path, help='Optional i2i reference for view 36')
    parser.add_argument('--ivy', type=Path, help='Optional i2i reference for view 13')
    parser.add_argument('--leaves', type=Path, help='Optional i2i reference for view 37')
    parser.add_argument('--rain', type=Path, help='Optional i2i goal for view 37 after rain')
    parser.add_argument('--cabin', type=Path, help='Optional i2i reference from inside the train')
    parser.add_argument('--seat', type=Path, help='Optional i2i reference for view 40')
    parser.add_argument('--aisle', type=Path, help='Optional i2i reference for view 41')
    parser.add_argument('--glass', type=Path, help='Optional i2i reference for view 42')
    parser.add_argument('--film', type=Path, help='Optional MP4 from review/wind.py')
    parser.add_argument('--out', type=Path, default=OUTPUT / 'Emberline-Compare-v0180.html')
    args = parser.parse_args()
    args.folder.mkdir(exist_ok=True, parents=True)
    images = []
    for version, source in [('0170', args.old), ('0180', args.new)]:
        if not args.reuse:
            if not source.is_file():
                parser.error(f'{source} missing. Supply a standalone build with --old or --new.')
            capture(source, args.folder, version)
        images.append([uri(args.folder / f'{version}-{i}.webp') for i in range(len(SHOTS))])
    images.append([uri(args.sunset), uri(args.viaduct), uri(args.section), uri(args.cables), uri(args.ivy), None, None, uri(args.leaves), uri(args.rain), uri(args.cabin), uri(args.seat), None,
                   uri(args.aisle), uri(args.glass), None])
    images.append([uri(args.folder / f'mode-{mode}.webp') for mode in (1, 2, 4)])
    template = Path(__file__).with_name('compare.html').read_text(encoding='utf8')
    film = 'data:video/mp4;base64,' + base64.b64encode(args.film.read_bytes()).decode() if args.film else ''
    template = template.replace('/*FILM*/', json.dumps(film))
    args.out.parent.mkdir(exist_ok=True, parents=True)
    args.out.write_text(template.replace('/*DATA*/', json.dumps(images, separators=(',', ':'))),
                        encoding='utf8')
    print(args.out)


if __name__ == '__main__':
    main()
