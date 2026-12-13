"""List matching entries in the public Hugging Face app catalogue for the Qwen integration tests."""
import urllib.request as web,json,urllib.parse as up
seen=set()
for params in [dict(search='qwen3-embedding',limit=70),dict(search='qwen-embedding',limit=20),dict(models='Qwen/Qwen3-Embedding-0.6B',limit=80,sort='likes',direction=-1)]:
    with web.urlopen('https://huggingface.co/api/spaces?'+up.urlencode(params),timeout=25) as f:
        apps=json.load(f)
    print('INFO: public catalogue',len(apps))
    for app in apps:
        name=app['id']
        if name in seen:continue
        seen.add(name)
        if 'models' in params and not any(t in name.lower() for t in ['embed','qwen','vector','similar','search']):continue
        print('APP',name,app.get('sdk'),app.get('likes'))
