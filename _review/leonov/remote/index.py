"""Build a fixed, 998-candidate Qwen catalogue solely for the comparison page.
No test question or answer is used when constructing the search index.
"""
import json,os,subprocess,time
from pathlib import Path
import torch,numpy as np
from transformers import AutoModel,AutoTokenizer
P=Path(__file__).resolve().parent
out=P/'fixture'
out.mkdir(exist_ok=True)
name='Qwen/Qwen3-Embedding-0.6B'
rev='97b0c614be4d77ee51c0cef4e5f07c00f9eb65b3'
start=time.monotonic()
torch.set_num_threads(min(os.cpu_count() or 2,4))
tok=AutoTokenizer.from_pretrained(name,revision=rev,padding_side='left')
net=AutoModel.from_pretrained(name,revision=rev,use_safetensors=True).eval()
print('INFO: model available after',round(time.monotonic()-start,1),'s',flush=True)
rows=json.loads(subprocess.check_output(['node',str(P.parent/'mobile/docs.cjs')]))
assert len(rows)==998
rows.sort(key=lambda row:len(row[1]))
def encode(strings):
    args=tok(strings,truncation=True,padding=True,max_length=96,return_tensors='pt')
    with torch.inference_mode():z=net(**args,use_cache=False).last_hidden_state[:,-1].float()
    return torch.nn.functional.normalize(z,dim=-1).numpy()
# Store two public reference phrases to check that an upstream endpoint returns compatible vectors.
ref=['Instruct: Given a riding question, retrieve the motorcycle lessons that address it.\nQuery: '+s for s in ['Фазер катится на нейтрали. Получится ли на нём развернуться?', 'Асфальт скользкий от дождя. Как в повороте сбросить скорость?']]
(out/'reference.json').write_text(json.dumps(encode(ref).round(7).tolist(),separators=(',',':')))
pieces=[]
for i in range(0,len(rows),24):
    pieces.append(encode([r[1] for r in rows[i:i+24]]))
    if i%192==0:print('INFO: prepared',min(i+24,len(rows)),'of',len(rows),flush=True)
m=np.concatenate(pieces)
assert m.shape==(998,1024) and np.isfinite(m).all()
packed=np.rint(127*m/np.abs(m).max(1,keepdims=True)).astype('int8')
(out/'vectors.i8').write_bytes(packed.tobytes())
(out/'catalog.json').write_text(json.dumps(dict(model=name,revision=rev,ids=[r[0] for r in rows],dim=1024),separators=(',',':')))
print('RESULT: index',m.shape,packed.nbytes,'bytes',round(time.monotonic()-start,1),'seconds')
