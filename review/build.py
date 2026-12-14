"""Create the offline LOD and rendering cost comparison from fixed WebGL shots. No online services."""
from pathlib import Path
import argparse
import base64
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'output'
# (camera, seconds, sky, position). IDs below are zero-based.
SHOTS = [(i, 2.47, 4, .5) for i in [67, 68, 69, 70, 22, 57, 37, 7]]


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
        cuts = [(f'{version}-{i}', pose, 7) for i, pose in enumerate(SHOTS)]
        if version == '0260':
            # Three additional captures at the performance preset.
            cuts += [(f'mode-{mode}', SHOTS[shot], mode) for mode, shot in [(1, 1), (2, 5), (4, 4)]]
        for name, pose, mode in cuts:
            if mode != 7:
                page.evaluate('opt.lod=2')
            report, data = page.evaluate("""([id,t,sky,u])=>{
              resetCanal();frameNo=0;
              const result=show(id,t,1,sky,u);
              return [result,canvas.toDataURL('image/webp',.97)]
            }""", pose)
            if errors or report['err'] or not data.startswith('data:image/webp;'):
                raise RuntimeError((errors, report))
            path = folder / f'{name}.webp'
            path.write_bytes(base64.b64decode(data.split(',', 1)[1]))
            print(path, report['err'], flush=True)
        browser.close()


def uri(path):
    if not path:
        return None
    mime = {'.png': 'png', '.webp': 'webp', '.jpg': 'jpeg', '.jpeg': 'jpeg'}[path.suffix.lower()]
    return 'data:image/' + mime + ';base64,' + base64.b64encode(path.read_bytes()).decode()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--old', type=Path, default=OUTPUT / 'Emberline-v0250.html')
    parser.add_argument('--new', type=Path, default=ROOT / 'index.html')
    parser.add_argument('--folder', type=Path, default=OUTPUT / 'review')
    parser.add_argument('--reuse', action='store_true', help='Use the 19 existing WebP captures')
    parser.add_argument('--poppy', type=Path, help='Optional i2i reference for view 68')
    parser.add_argument('--island', type=Path, help='Optional i2i reference for view 71')
    parser.add_argument('--terrace', type=Path, help='Optional i2i reference for view 69')
    parser.add_argument('--silk', type=Path, help='Optional i2i reference for view 70')
    parser.add_argument('--film', type=Path, help='Optional MP4 from review/wind.py')
    parser.add_argument('--out', type=Path, default=OUTPUT / 'Emberline-Compare-v0260.html')
    parser.add_argument('--budget', type=Path, help='Folder containing 0250, 0260 and 0260-fast JSON surveys')
    args = parser.parse_args()
    args.folder.mkdir(exist_ok=True, parents=True)
    images = []
    for version, source in [('0250', args.old), ('0260', args.new)]:
        if not args.reuse:
            if not source.is_file():
                parser.error(f'{source} missing. Supply a standalone build with --old or --new.')
            capture(source, args.folder, version)
        images.append([uri(args.folder / f'{version}-{i}.webp') for i in range(len(SHOTS))])
    images.append([uri(args.poppy), uri(args.terrace), uri(args.silk), uri(args.island), None, None, None, None])
    images.append([uri(args.folder / f'mode-{mode}.webp') for mode in (1, 2, 4)])
    template = Path(__file__).with_name('compare.html').read_text(encoding='utf8')
    counts = []
    if args.budget:
        surveys = [json.loads((args.budget / (stem+'.json')).read_text())['rows']
                   for stem in ('0250','0260','0260-fast')]
        for i, *_ in SHOTS:
            counts.append([round(sum(v[1] for v in rows[i]['main'].values()) / 10000, 1)
                           for rows in surveys])
    template = template.replace('/*COUNTS*/', json.dumps(counts))
    film = 'data:video/mp4;base64,' + base64.b64encode(args.film.read_bytes()).decode() if args.film else ''
    template = template.replace('/*FILM*/', json.dumps(film))
    args.out.parent.mkdir(exist_ok=True, parents=True)
    args.out.write_text(template.replace('/*DATA*/', json.dumps(images, separators=(',', ':'))),
                        encoding='utf8')
    print(args.out)


if __name__ == '__main__':
    main()
