from pathlib import Path
p=Path('src')
out=Path('output/Emberline-v010.html')
out.parent.mkdir(exist_ok=True)
out.write_text((p/'page.html').read_text(encoding='utf-8').replace("/*MAIN*/",'\n'.join((p/f'{n}.js').read_text(encoding='utf-8') for n in ('math','city','patina','shaders','pipeline','cameras','sound','view'))),encoding='utf-8')

