'use strict';
const engine=(()=>{
  const base=VideoArchive.create(...catalogue);
  const labels=new Map(base.docs.filter(d=>d.primary&&!d.restriction).map(d=>[d.guideId,d.label]));
  const classic=q=>base.search(q).map(d=>d.guideId);
  const worker=new Worker(URL.createObjectURL(new Blob([document.getElementById('worker').textContent],{type:'text/javascript'})));
  let count=0, pending=new Map(),progress=()=>{},error='';
  const total=Object.values(modelInfo.files).reduce((n,x)=>n+x.bytes,0);
  function call(op,params={}){
    return new Promise((ok,no)=>{
      if(error){no(Error(error));return}
      const seq=++count;pending.set(seq,{ok,no});
      worker.postMessage({seq,op,...params});
    });
  }
  worker.onmessage=({data:d})=>{
    if(d.progress!==undefined){progress(d.progress,d.network);return}
    const r=pending.get(d.seq);
    if(r){pending.delete(d.seq);if(d.error)r.no(Error(d.error));else r.ok(d.out)}
  };
  worker.onerror=e=>{
    error=e.message||'Браузер не поддерживает локальную модель';
    for(const r of pending.values())r.no(Error(error));
    pending.clear();
  };
  const inspect=()=>call('inspect',{meta:modelInfo,root:weightsRoot});
  const start=async(fn=()=>{})=>{progress=fn;const t=performance.now(),r=await call('start');return {...r,totalMs:Math.round(performance.now()-t)}};
  const infer=(q,check=false)=>call('infer',{q,check});
  const hybrid=(old,nn,threshold)=>{
    if(!old.length&&nn[0][1]<threshold)return [];
    let extra=nn[0][0];
    return Array.from(new Set([...old.slice(0,2),extra,...old,...nn.map(x=>x[0])]));
  };
  return {labels,classic,hybrid,inspect,start,infer,total,remove:()=>call('delete')};
})();