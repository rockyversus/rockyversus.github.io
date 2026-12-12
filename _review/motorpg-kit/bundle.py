"""Bundle the existing beta layers without processing or redrawing the images."""
import base64,hashlib,json,re,sys
from pathlib import Path

root=Path(sys.argv[1])
target=Path(sys.argv[2])
def b64(binary):
    return base64.b64encode(binary).decode('ascii')
def asset(file,mime):
    return 'data:'+mime+';base64,'+b64(file.read_bytes())
def css(m):
    content=(root/m.group(1)).read_text(encoding='utf8')
    for f in root.glob('*.woff'):
        content=content.replace('./'+f.name,asset(f,'font/woff'))
    return '<style>'+content+'</style>'
hashes=[]
def script(m):
    js=(root/m.group(1)).read_text(encoding='utf8')
    if m.group(1)=='visuals.js':
        data={f.stem:asset(f,'image/webp') for f in sorted(root.glob('*.webp'))}
        find='const imageURL=key=>"./"+key+".webp";'
        assert find in js
        js=js.replace(find,'const files='+json.dumps(data)+';\nconst imageURL=key=>files[key];')
    assert '</script' not in js.lower()
    hashes.append("'sha256-"+b64(hashlib.sha256(js.encode()).digest())+"'")
    return '<script>'+js+'</script>'
html=(root/'index.html').read_text(encoding='utf8')
html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',css,html)
scripts=''.join(script(m) for m in re.finditer(r'<script defer src="([^"]+)"></script>',html))
html=re.sub(r'<script defer src="[^"]+"></script>','',html)
html=html.replace("script-src 'self'","script-src "+' '.join(hashes)).replace("font-src 'self'","font-src data:")
licenses=''.join('\n<!--\n'+f.read_text(encoding='utf8').replace('--','—')+'\n-->' for f in sorted(root.glob('*LICENSE.txt')))
target.write_text(html.replace('</body>',licenses+scripts+'</body>'),encoding='utf8')

