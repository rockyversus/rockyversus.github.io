"""Check published Space cards for the documented API, model and current availability."""
import urllib.request as web,json,re
from concurrent.futures import ThreadPoolExecutor
apps=["fahmiaziz/api-embedding","Jasai/qwen3-embedding-api","xishaoji/Qwen3-embedding","MAB502/Qwen3-Embedding-0.6B-Inference","jadenhochh/Qwen3-Embedding-0.6B","Pradeep018/Qwen3-Embedding-0.6B","wolfofbackstreet/qwen3-embedding-server","gz987/Qwen3-Embedding-0.6B-Demo","larped/Qwen3-Embedding-0.6B-Demo","devocy/qwen3-embedding-0.6b-demo"]
def read(name):
    try:
        with web.urlopen('https://huggingface.co/api/spaces/'+name,timeout=15) as f:
            c=json.load(f)
        r=c.get('runtime',{}); base='https://huggingface.co/spaces/'+name+'/raw/main/'
        files=[s['rfilename'] for s in c.get('siblings',[]) if s['rfilename'].endswith(('.py','.md','Dockerfile'))]
        res=['CARD '+name+' '+str((c.get('host'),r.get('stage'),r.get('hardware',{}).get('current'),c.get('models',[])[:2],files[:7]))]
        if r.get('stage') not in ['RUNNING','SLEEPING']:return res
        with web.urlopen(base+'README.md',timeout=10) as f:
            doc=f.read(12000).decode('utf8','ignore')
        lines=[x.strip() for x in doc.splitlines() if re.search('0.6B|[Pp]ublic|[Uu]sage|/v1/|/embed|[Ee]ndpoint|license|gradio|[Ff]ree|POST|[Pp]aram|[Dd]emo|[Aa]ccess',x)]
        res+=['DOC '+name+' '+str(lines)[:850]]
        if not any('/embed' in line or '/v1/' in line for line in lines):
            path=next((p for p in ['app.py','main.py','Dockerfile'] if p in files),None)
            if path:
                with web.urlopen(base+path,timeout=10) as f:
                    src=f.read(30000).decode('utf8','ignore')
                lines=[x.strip()[:120] for x in src.splitlines() if re.search('0.6B|@app.post|/v1/|/embed|api_name=|.encode\\(|.tolist\\(|.Interface\\(|gr.Textbox|gr.JSON|.launch\\(',x) and not re.search('key|secret|token|password',x.lower())]
                res+=['INTERFACE '+name+' '+str(lines)[:720]]
        return res
    except Exception as e:return locals().get('res',[])+['DOC '+name+' '+str(e)[:100]]
with ThreadPoolExecutor(max_workers=3) as pool:
    for entry in pool.map(read,apps):
        for s in entry:print(s.replace('::',':'))
