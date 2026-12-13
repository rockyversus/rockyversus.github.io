async function bench(warm=false){
  const {tests,fresh,reference}=benchData;
  const initial=await engine.inspect();
  const setup=await engine.start();
  console.log('SETUP '+JSON.stringify({initial,setup}));
  if(warm!==Boolean(initial.saved===engine.total))throw Error('wrong saved amount');
  if(warm&&setup.fetchedBytes!==0)throw Error('cache miss');
  const rows=[],times=[],durations=[];let firstMs;
  const set=warm?[...fresh]:[...tests,...fresh];
  for(const [i,[q,truth]] of set.entries()){
    const t=performance.now();
    const old=engine.classic(q);
    const {top,ms}=await engine.infer(q);
    const elapsed=performance.now()-t;
    if(!i)firstMs=+elapsed.toFixed(2);
    times.push(ms);durations.push(elapsed);
    if(!top.length||top.some(([id,c])=>!engine.labels.has(id)||!Number.isFinite(c)))throw Error('invalid ranking');
    rows.push({truth,old,top});
  }
  const negatives=rows.slice(0,tests.length).filter(r=>!r.truth.length);
  const cutoff=warm?0:Math.ceil((Math.max(...negatives.map(r=>r.top[0][1]))+.01)*1000)/1000;
  const details=rows.map(({truth,old,top})=>[old.slice(0,3),top.slice(0,3).map(r=>r[0]),engine.hybrid(old,top,cutoff).slice(0,3),top[0][1]]);
  let min=1;
  for(const [q,expected,ref] of reference){
    const {ids,vector}=await engine.infer(q,true);
    if(String(ids)!==String(expected))throw Error('unexpected tokenizer '+q+' '+JSON.stringify(ids));
    const cosine=vector.reduce((a,v,i)=>a+v*ref[i],0)/(Math.hypot(...vector)*Math.hypot(...ref));
    min=Math.min(min,cosine);
  }
  if(!(min>.985))throw Error('cosine '+min);
  function stats(x){x.sort((a,b)=>a-b);return [.5,.95,1].map(p=>+x[Math.ceil(x.length*p)-1].toFixed(2))}
  const measurement={warm,initial,setup,n:rows.length,firstMs,netMs:stats(times),endToEndMs:stats(durations),minCos:+min.toFixed(6),width:innerWidth,height:innerHeight,ua:navigator.userAgent,cutoff};
  return {measurement,details};
}