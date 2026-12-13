"""Assemble a small test page. The six public resources used here contain no model weights."""
import json
from pathlib import Path
P=Path(__file__).resolve().parent
R=P.parents[2]
def safe(x):
    return json.dumps(x,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
def load(path):return json.loads(path.read_text())
def build(output=None):
    output=Path(output or 'leonov-qwen-test.html')
    template=(P/'test.html').read_text()
    files=[R/'leonov/archive.js',P/'search.js',P/'api.js']
    script='\n'.join(f.read_text() for f in files)
    classic=[load(R/f'leonov/{name}.json') for name in ('videos','guide','latent','speech')]
    idx=load(P/'fixture/catalog.json')
    js=script+'\nconst snapshot='+safe(classic)+',catalogue='+safe(idx)+';\n'+(P/'ui.js').read_text()
    assert '</script' not in js.lower()
    output.write_text(template.replace('[[app]]',js))
    print('INFO: page',output.stat().st_size,'bytes')
if __name__=='__main__':build()
