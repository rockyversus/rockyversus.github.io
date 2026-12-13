"""Only artificial, already-public test questions. No tokens, actual visitors or private material."""
import json,urllib.request as web,urllib.error,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
p=Path(__file__).resolve().parent
q=json.loads((p.parent/'mobile/fresh.json').read_text())[8][0]
prompt='Instruct: Given a riding question, retrieve the motorcycle lessons that address it.\nQuery: '
model='Qwen/Qwen3-Embedding-0.6B'
origin='https://rockyversus.github.io'
def inspect(entry):
    name,path=entry
    try:
        with web.urlopen('https://huggingface.co/spaces/'+name+'/raw/main/'+path,timeout=15) as resp:
            doc=resp.read(26000).decode()
        content=[l.strip()[:180] for l in doc.splitlines() if any(t in l.lower() for t in ['auth',' API','rate limit','no key','api_key','api key','usage','free','demo','curl','maximum','batch','production','public','input','cors','request','hf.space','embedding','512','token required'])]
        print('GUIDE',name,str(content)[:1850].replace('::',':'))
    except Exception as e:print('GUIDE',name,str(e)[:120])
def trial(host):
    url='https://'+host+'.hf.space/v1/embeddings'
    req=web.Request(url,headers={'Origin':origin,'Access-Control-Request-Headers':'content-type','Access-Control-Request-Method':'POST'},method='OPTIONS')
    start=time.monotonic()
    try:
        with web.urlopen(req,timeout=70) as s:
            print('INFO:',host,'preflight',s.status,s.headers.get('access-control-allow-origin'),round(time.monotonic()-start,2),flush=True)
    except Exception as e:print('INFO:',host,'preflight',str(e)[:140])
    start=time.monotonic()
    try:
        req=web.Request(url,headers={'Origin':origin,'Content-Type':'application/json'},data=json.dumps(dict(model=model,input=[prompt+q])).encode())
        with web.urlopen(req,timeout=90) as s:
            data=s.read(180000)
            if data.startswith(b'{'):
                obj=json.loads(data)
                print('RESULT:',host,'POST',s.status,'cors',s.headers.get('access-control-allow-origin'),'model',obj.get('model'),'dim',len(obj.get('data',[{}])[0].get('embedding',[])),round(time.monotonic()-start,3),flush=True)
            else:print('WARN:',host,s.status,s.headers.get('content-type'),len(data))
    except urllib.error.HTTPError as e:print('WARN:',host,e.code,e.read(180).decode(errors='ignore').replace('::',':'))
    except Exception as e:print('WARN:',host,str(e)[:120])
with ThreadPoolExecutor(max_workers=4) as ex:
    list(ex.map(inspect,[('devocy/qwen3-embedding-0.6b-demo','README.md'),('fahmiaziz/api-embedding','API_DOCS.md'),('Jasai/qwen3-embedding-api','README.md'),('xishaoji/Qwen3-embedding','README.md')]))
    list(ex.map(trial,['devocy-qwen3-embedding-0-6b-demo','jasai-qwen3-embedding-api','xishaoji-qwen3-embedding']))
