"""Export a Russian sentence encoder, verify the INT8 version and build a matching static index."""
from pathlib import Path
import sys,json,subprocess,shutil,hashlib,time,os
import torch,numpy as np
from transformers import AutoModel,AutoTokenizer
from huggingface_hub import snapshot_download
import onnxruntime as ort
from onnxruntime.quantization import quantize_dynamic, QuantType

torch.set_num_threads(3)
HERE=Path(__file__).parent
DEST=Path('labdata')
DEST.mkdir(exist_ok=True)
MODEL='sergeyzh/rubert-tiny-turbo'
local=Path(snapshot_download(MODEL,allow_patterns=['*.json','*.txt','*.safetensors','README.md','LICENSE*']))
tok=AutoTokenizer.from_pretrained(str(local),local_files_only=True)
model=AutoModel.from_pretrained(str(local),local_files_only=True,use_safetensors=True,attn_implementation='eager').eval()
cfg=json.loads((local/'1_Pooling/config.json').read_text())
norm=json.loads((local/'tokenizer.json').read_text())['normalizer']
print('INFO: revision',local.name, 'pool',cfg,'normalizer',norm,'vocab',len(tok),flush=True)
class Encoder(torch.nn.Module):
    def __init__(self):
        super().__init__()
        self.enc=model
    def forward(self,ids,mask):
        res=self.enc(input_ids=ids,attention_mask=mask,token_type_ids=torch.zeros_like(ids)).last_hidden_state
        if cfg.get('pooling_mode_mean_tokens'):
            res=(res*mask.unsqueeze(-1)).sum(1)/mask.sum(1,keepdim=True)
        else:
            assert cfg.get('pooling_mode_cls_token')
            res=res[:,0]
        return torch.nn.functional.normalize(res,dim=1)

net=Encoder().eval()
ex=tok(['На площадке трудно повернуть','Ищу урок'],padding=True,return_tensors='pt')
with torch.inference_mode():
    torch.onnx.export(net,(ex.input_ids,ex.attention_mask),'/tmp/full.onnx',opset_version=17,dynamo=False,
        input_names=['ids','mask'],output_names=['vec'],dynamic_axes={'ids':{0:'batch',1:'tokens'},'mask':{0:'batch',1:'tokens'},'vec':{0:'batch'}})
quantize_dynamic('/tmp/full.onnx',str(DEST/'ru.onnx'),op_types_to_quantize=['MatMul','Gather'],weight_type=QuantType.QInt8)
size=(DEST/'ru.onnx').stat().st_size
print('INFO: ONNX model bytes',size,flush=True)
assert size<50000000
voc=tok.get_vocab()
assert len(voc)==max(voc.values())+1
vocab='\n'.join(sorted(voc,key=voc.get))
(DEST/'vocab.txt').write_text(vocab)
rows=json.loads(subprocess.check_output(['node',str(HERE/'docs.cjs')]))
cfg0=ort.SessionOptions();cfg0.intra_op_num_threads=3
session=ort.InferenceSession(str(DEST/'ru.onnx'),sess_options=cfg0,providers=['CPUExecutionProvider'])
ids=[];vectors=[];sims=[]
rows.sort(key=lambda x:len(x[1]))
with torch.inference_mode():
    for start in range(0,len(rows),24):
        batch=rows[start:start+24]
        xx=tok([x[1] for x in batch],padding=True,truncation=True,max_length=96,return_tensors='pt')
        v=session.run(None,{'ids':xx.input_ids.numpy(),'mask':xx.attention_mask.numpy()})[0]
        orig=net(xx.input_ids,xx.attention_mask).numpy()
        sims.extend((orig*v).sum(-1).tolist())
        ids.extend([x[0] for x in batch])
        vectors.append(v)
v=np.concatenate(vectors)
packed=np.rint(127*v/np.max(np.abs(v),axis=1,keepdims=True)).astype('int8')
(DEST/'index.i8').write_bytes(packed.tobytes())
print('INFO: documents',len(ids),'cosine vs float mean/median/min',np.mean(sims),np.median(sims),min(sims))
tests=['Теряю равновесие, еду шагом.','Перекладки: GP8 и FZ6','Как сесть на мотоцикл?','Могу развернуться вдвоём?', 'На 2-й передаче я дёргаюсь', 'Self-steering', 'ИППОНБАСИ','Стойка на подножках']
samples=[]
for q in tests:
    x=tok([q],return_tensors='np')
    vec=session.run(None,{'ids':x.input_ids,'mask':x.attention_mask})[0][0]
    samples.append([q,x.input_ids[0].tolist(),vec.round(6).tolist()])
(DEST/'verify.json').write_text(json.dumps(samples,ensure_ascii=False))
dist=Path('node_modules/onnxruntime-web/dist')
for f in ['ort.wasm.min.js','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm']:
    shutil.copyfile(dist/f,DEST/f)
assets={p.name:{'bytes':p.stat().st_size,'hash':hashlib.sha256(p.read_bytes()).hexdigest()} for p in DEST.iterdir() if p.suffix in ['.onnx','.wasm','.js','.mjs','.i8'] or p.name=='vocab.txt'}
meta={'model':MODEL,'revision':local.name,'dim':int(v.shape[1]),'ids':ids,'files':assets,'normalizer':norm,'count':len(ids),'cosine':round(float(np.mean(sims)),5)}
(DEST/'meta.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':')))
print('RESULT: assets',assets,'TOTAL',sum(x['bytes'] for x in assets.values()))
shutil.copyfile(Path('node_modules/onnxruntime-web/README.md'),DEST/'runtime-source.md')
if (local/'LICENSE').exists():shutil.copyfile(local/'LICENSE',DEST/'model-license.txt')
