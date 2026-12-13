'use strict';
// Match against the comparison catalogue in the browser. Only the typed phrase and retrieval instruction leave the device.
const QwenSearch=(()=>{
  const model='Qwen/Qwen3-Embedding-0.6B';
  const prompt=q=>'Instruct: Given a riding question, retrieve the motorcycle lessons that address it.\nQuery: '+q;
  const vector=v=>Array.isArray(v)&&v.length===1024&&v.every(Number.isFinite)&&Math.hypot(...v)>1e-8;
  function index(catalog,bytes){
    const d=catalog.dim,ids=catalog.ids;
    if(catalog.model!==model||d!==1024||ids.length!==998||new Set(ids).size!==ids.length||bytes.byteLength!==ids.length*d)throw Error('Неполный каталог');
    const x=new Int8Array(bytes);
    const m=ids.map((id,i)=>Math.hypot(...x.subarray(i*d,(i+1)*d)));
    return function rank(q){
      if(!vector(q))throw Error('Сервис вернул ответ другого формата');
      const norm=Math.hypot(...q);
      return ids.map((id,i)=>{
        let dot=0;
        for(let a=0;a<d;a++)dot+=x[i*d+a]*q[a];
        return [id,dot/(norm*m[i])];
      }).sort((a,b)=>b[1]-a[1]).slice(0,10);
    }
  }
  function combine(old,top,limit){
    if(!old.length&&top[0][1]<limit)return [];
    return [...new Set([...old.slice(0,2),top[0][0],...old,...top.map(r=>r[0])])];
  }
  return {index,vector,prompt,model,combine};
})();
if(typeof module!=='undefined')module.exports=QwenSearch;
