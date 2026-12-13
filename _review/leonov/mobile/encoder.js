'use strict';
// Dedicated worker. Network access only by file name and before inference.
// Cache references are the model/index/runtime content digests, independent of catalogue dates.
let vocab, ortSession, vectors, meta, database, root, warmBytes=0, fetchedBytes=0, stored=true;
const decoder=new TextDecoder();
function dbOpen(){
  return new Promise((ok,no)=>{
    const request=indexedDB.open('leonov-semantic-turbo',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('objects');
    request.onsuccess=()=>ok(request.result);
    request.onerror=()=>no(request.error);
    request.onblocked=()=>no(new Error('blocked'));
  });
}
function db(name,action='get',data){
  return new Promise((ok,no)=>{
    const tx=database.transaction('objects',action==='get'?'readonly':'readwrite'),store=tx.objectStore('objects');
    const r=action==='put'?store.put(data,name):store[action](name);
    tx.oncomplete=()=>ok(r.result);
    tx.onabort=tx.onerror=()=>no(tx.error||new Error('storage'));
  });
}
async function checked(b,spec){
  if(!b||b.byteLength!==spec.bytes)return false;
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',b));
  return Array.from(hash,i=>i.toString(16).padStart(2,'0')).join('')===spec.hash;
}
function progress(){postMessage({progress:warmBytes+fetchedBytes,network:fetchedBytes})}
async function asset(name){
  const spec=meta.files[name];
  if(database){
    const saved=await db(spec.hash).catch(()=>null);
    if(await checked(saved,spec)){warmBytes+=saved.byteLength;progress();return saved}
  }
  const response=await fetch(root+name,{credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error(name+' · HTTP '+response.status);
  let b=new Uint8Array(spec.bytes);
  if(response.body?.getReader){
    const reader=response.body.getReader();
    let ptr=0,prev=0;
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      b.set(value,ptr);ptr+=value.length;fetchedBytes+=value.length;
      if(ptr-prev>250000){progress();prev=ptr}
    }
    if(ptr!==b.length)throw Error(name+' · файл загружен не полностью');
  }else{b=new Uint8Array(await response.arrayBuffer());fetchedBytes+=b.length}
  if(!await checked(b,spec))throw Error(name+' · проверьте соединение');
  progress();
  if(database)await db(spec.hash,'put',b).catch(()=>{stored=false});
  return b;
}
function tokenize(text){
  const tokens=[vocab.get('[CLS]')],unk=vocab.get('[UNK]');
  const words=text.normalize('NFC').replace(/[\t\r\n\p{Zs}]/gu,' ').replace(/[\p{Cc}\p{Cf}\uFFFD]/gu,'')
    .replace(/([!-/:-@\[-\x60{-~\p{P}\u4E00-\u9FFF])/gu,' $1 ').split(/\s+/u);
  for(const word of words){
    if(!word)continue;
    let start=0,pieces=[];
    if(word.length>100){tokens.push(unk);continue}
    while(start<word.length){
      let end=word.length,id;
      while(end>start){id=vocab.get((start?'##':'')+word.slice(start,end));if(id!==undefined)break;end--}
      if(id===undefined){pieces=[unk];break}
      pieces.push(id);start=end;
    }
    tokens.push(...pieces);
    if(tokens.length>=95)break;
  }
  return tokens.slice(0,95).concat(vocab.get('[SEP]'));
}
function fileURL(b,type='text/javascript'){return URL.createObjectURL(new Blob([b],{type}))}
async function start(){
  const js=await asset('ort.wasm.min.js'),mjs=await asset('ort-wasm-simd-threaded.mjs');
  const dict=await asset('vocab.txt');
  vocab=new Map(decoder.decode(dict).split('\n').map((w,i)=>[w,i]));
  const rows=await asset('index.i8');
  vectors=new Float32Array(rows.length);
  const signed=new Int8Array(rows.buffer,rows.byteOffset,rows.length);
  for(let i=0;i<signed.length;i+=meta.dim){
    const mag=Math.hypot(...signed.subarray(i,i+meta.dim));
    for(let k=i;k<i+meta.dim;k++)vectors[k]=signed[k]/mag;
  }
  const wasm=await asset('ort-wasm-simd-threaded.wasm'), model=await asset('ru.onnx');
  const ready=performance.now();
  const u=fileURL(js),moduleUrl=fileURL(mjs),binaryUrl=fileURL(wasm,'application/wasm');
  importScripts(u);
  const engine=self.ort;
  engine.env.wasm.numThreads=1;
  engine.env.wasm.proxy=false;
  engine.env.wasm.wasmPaths={mjs:moduleUrl,wasm:binaryUrl,'ort-wasm-simd-threaded.mjs':moduleUrl,'ort-wasm-simd-threaded.wasm':binaryUrl};
  engine.env.wasm.wasmBinary=wasm;
  ortSession=await engine.InferenceSession.create(model,{executionProviders:['wasm']});
  for(const x of [u,moduleUrl,binaryUrl])URL.revokeObjectURL(x);
  return {fetchedBytes,warmBytes,stored,initMs:Math.round(performance.now()-ready)};
}
async function infer(q,check){
  const t=performance.now(),ids=tokenize(q),n=ids.length;
  const tensor=a=>new self.ort.Tensor('int64',a,[1,n]);
  const output=await ortSession.run({ids:tensor(BigInt64Array.from(ids,BigInt)),mask:tensor(new BigInt64Array(n).fill(1n))});
  const vec=output.vec.data;
  const top=meta.ids.map((id,i)=>{
    let s=0;for(let k=0,offset=i*meta.dim;k<meta.dim;k++)s+=vec[k]*vectors[offset+k];
    return [id,+s.toFixed(5)];
  }).sort((a,b)=>b[1]-a[1]).slice(0,10);
  return {top,ms:performance.now()-t,...(check?{ids,vector:Array.from(vec)}:{})};
}
self.onmessage=async({data})=>{
  const {seq,op}=data;
  try{
    let out;
    if(op==='inspect'){
      meta=data.meta;root=data.root;
      database=await dbOpen().catch(()=>null);stored=!!database;
      const keys=database?await db(null,'getAllKeys').catch(()=>[]):[];
      out={saved:Object.values(meta.files).filter(a=>keys.includes(a.hash)).reduce((n,a)=>n+a.bytes,0)};
    }else if(op==='start')out=await start();
    else if(op==='infer')out=await infer(data.q,data.check);
    else if(op==='delete'){if(database)await db(null,'clear');out=true}
    else throw Error('unknown operation');
    postMessage({seq,out});
  }catch(e){postMessage({seq,error:String(e.message||e)})}
};
