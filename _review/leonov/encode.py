"""Embed public video captions once on CPU. The browser needs no model or keys."""
import base64
import hashlib
import json
import os
import sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
REV='97b0c614be4d77ee51c0cef4e5f07c00f9eb65b3'
MODEL='Qwen/Qwen3-Embedding-0.6B'
DIM=256

def load(filename):
    return json.loads(filename.read_text())

def prepare(folder):
    guide=load(ROOT/'leonov/guide.json')
    anchors=load(ROOT/'leonov/skills.json')
    speech=load(folder/'speech.json') if (folder/'speech.json').exists() else {}
    docs={}
    for post,day,title,keywords,ids,times in load(folder/'videos.json')['rows']:
        label,desc,paid=guide.get(str(post),next((guide[str(i)] for i in ids if str(i) in guide),['','',False]))
        s=' '.join(x for x in [desc,label,title,keywords] if x)
        if not s: s=' '.join(speech.get(str(post),[]))
        if s: docs[str(post)]=s
    for k,phrase in anchors.items():
        docs[k]='Instruct: Given a riding question, retrieve the motorcycle lessons that address it.\nQuery: '+phrase
    dest=folder/'latent.json'
    old=load(dest) if dest.exists() else {}
    cache=old.get('cache',{}) if old.get('model')==REV and old.get('dims')==DIM else {}
    sig={k:hashlib.sha256(s.encode()).hexdigest()[:16] for k,s in docs.items()}
    todo=[k for k in docs if k not in cache or cache[k][0]!=sig[k]]
    if '--check' in sys.argv:
        print(len(todo))
        return
    if todo:
        import torch
        from transformers import AutoModel,AutoTokenizer
        torch.set_num_threads(min(4,os.cpu_count() or 2))
        print('Embedding',len(todo),'public texts on CPU',flush=True)
        tokenizer=AutoTokenizer.from_pretrained(MODEL,revision=REV,padding_side='left')
        net=AutoModel.from_pretrained(MODEL,revision=REV,use_safetensors=True).eval()
        net=torch.ao.quantization.quantize_dynamic(net,{torch.nn.Linear},dtype=torch.qint8,inplace=True)
        todo.sort(key=lambda k:len(docs[k]))
        with torch.inference_mode():
            for start in range(0,len(todo),24):
                batch=todo[start:start+24]
                inputs=tokenizer([docs[k] for k in batch],padding=True,truncation=True,max_length=56,return_tensors='pt')
                vectors=net(**inputs,use_cache=False).last_hidden_state[:,-1,:DIM].float()
                vectors=(vectors/vectors.abs().amax(dim=1,keepdim=True).clamp_min(1e-7)*127).round().to(torch.int8)
                for k,v in zip(batch,vectors):
                    cache[k]=[sig[k],base64.b64encode(v.numpy().tobytes()).decode('ascii')]
                if start%120==0: print('Encoded',start+len(batch),flush=True)
    result={'model':REV,'dims':DIM,'cache':{k:cache[k] for k in docs}}
    tmp=dest.with_suffix('.tmp')
    tmp.write_text(json.dumps(result,separators=(',',':'))+'\n')
    tmp.replace(dest)

if __name__=='__main__':
    prepare(Path(sys.argv[1]))
