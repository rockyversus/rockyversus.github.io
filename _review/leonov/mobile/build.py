from pathlib import Path
import json,sys
p=Path(__file__).resolve().parent
root=p.parents[2]
def data(f):
    return json.loads((root/f).read_text())
def encode(t):
    return json.dumps(t,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
def contents(name):return (p/name).read_text()
def page(target,base,bench=False):
    if bench:
        shell='<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Измерения</title><body>[[scripts]]</body></html>'
    else:shell=contents('ui.html')
    js=(root/'leonov/archive.js').read_text()+'\nconst catalogue='+encode([data('leonov/'+name+'.json') for name in ['videos','guide','latent','speech']])+';\n'
    js+='const modelInfo='+encode(data('labdata/meta.json'))+',weightsRoot='+base+';\n'+contents('client.js')+'\n'
    if bench:
        js+='const benchData='+encode(dict(tests=data('leonov/_tests/archive-cases.json'),fresh=json.loads(contents('fresh.json')),reference=data('labdata/verify.json')))+';\n'+contents('bench.js')
    else:js+=contents('ui.js')
    full=shell.replace('[[scripts]]','<script id="worker" type="text/plain">'+contents('encoder.js')+'</script><script>'+js+'</script>')
    Path(target).write_text(full)
if __name__=='__main__':
    if 'ui' in sys.argv:page('phone.html',"new URL('./labdata/',location.href).href")
    else:page('bench.html',"new URL('/labdata/',location.href).href",True)
