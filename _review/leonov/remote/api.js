'use strict';
const QwenApi=(()=>{
  const url='https://devocy-qwen3-embedding-0-6b-demo.hf.space/v1/embeddings';
  async function run(questions,signal,endpoint=url){
    const payload=JSON.stringify({model:QwenSearch.model,input:questions.map(QwenSearch.prompt)});
    const start=performance.now();
    const response=await fetch(endpoint,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:payload,signal,redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'});
    if(!response.ok)throw Error('HTTP '+response.status);
    if(Number(response.headers.get('content-length'))>100000*questions.length)throw Error('Response size');
    const data=await response.json();
    if(data.model!==QwenSearch.model||!Array.isArray(data.data)||data.data.length!==questions.length)throw Error('Model mismatch');
    const vectors=data.data.slice().sort((a,b)=>a.index-b.index).map((r,i)=>{
      if(r.index!==i||!QwenSearch.vector(r.embedding))throw Error('Unexpected embedding shape');
      return r.embedding;
    });
    return {vectors,ms:Math.round(performance.now()-start),bytes:new TextEncoder().encode(payload).length};
  }
  return {url,run};
})();