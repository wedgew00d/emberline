import base64
from pathlib import Path

source = Path('src')
scripts = ('math', 'city', 'patina', 'detail', 'rail', 'habitat', 'growth', 'ruins', 'radiance', 'erosion', 'relief', 'spillway', 'shore', 'arbor', 'understory', 'material', 'current', 'canal', 'weather', 'botany', 'proximity', 'canopy', 'ginkgo', 'meadow', 'cabin', 'standard', 'shaders', 'runners', 'vines', 'structures', 'interior', 'moisture', 'aerial',
           'residency', 'budget', 'compat', 'pipeline', 'cameras', 'sound', 'stride', 'pilot', 'view')
template = (source / 'page.html').read_text(encoding='utf-8')
program = '\n'.join((source / f'{name}.js').read_text(encoding='utf-8') for name in scripts)
assert template.count('/*MAIN*/') == 1
for i in (0,1,3):
    image = (source / 'cover' / f'{i}.webp').read_bytes()
    template = template.replace(f'PLATE_{i}', 'data:image/webp;base64,' + base64.b64encode(image).decode())
standalone = template.replace('/*MAIN*/', program).encode('utf-8')
out = Path('output/Emberline-v0265.html')
out.parent.mkdir(exist_ok=True)
out.write_bytes(standalone)
Path('index.html').write_bytes(standalone)
