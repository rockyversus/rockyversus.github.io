'use strict';
// Browser with a fresh profile, no credentials. All queries are fixed, public test phrases.
const {chromium}=require('playwright-core');
const {report,all,fresh}=require('./score.cjs');
const path=require('node:path');
const fs=require('node:fs');
const Q=require('./search.js');
(async()=>{
  const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true});
  try{
    const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    p.on('console',m=>{if(m.type()==='error')console.log('WARN:',m.text().slice(0,250))});
    const res=await p.goto('https://rockyversus.github.io/leonov/search.html',{waitUntil:'domcontentloaded'});
    if(!res.ok())throw Error('site HTTP '+res.status());
    await p.addScriptTag({content:fs.readFileSync(path.join(__dirname,'search.js'),'utf8')});
    await p.addScriptTag({content:fs.readFileSync(path.join(__dirname,'api.js'),'utf8')});
    async function request(list,endpoint){
      const {ms,vectors,bytes}=await p.evaluate(({ls,endpoint})=>QwenApi.run(ls,AbortSignal.timeout(95000),endpoint),{ls:list.map(r=>r[0]),endpoint});
      console.log('INFO: request',endpoint?'secondary':'primary',list.length,ms+'ms',bytes+' bytes');
      return vectors;
    }
    const vectors=new Map();
    const first=[fresh[8],fresh[13],fresh[0]];
    for(const q of first){
      const [v]=await request([q]);
      vectors.set(q[0],v);
    }
    const rest=all.filter(q=>!vectors.has(q[0]));
    for(let i=0;i<rest.length;i+=16){
      let batch=rest.slice(i,i+16),vs=await request(batch);
      batch.forEach(([q],j)=>vectors.set(q,vs[j]));
    }
    report(all,all.map(q=>vectors.get(q[0])));
    try {
      const [v]=await request([first[0]],'https://jasai-qwen3-embedding-api.hf.space/v1/embeddings');
      const u=vectors.get(first[0][0]);console.log('RESULT: inter-service cosine',v.reduce((s,k,i)=>s+k*u[i],0)/(Math.hypot(...v)*Math.hypot(...u)));
    }catch(e){console.log('WARN: second model',e.message.slice(0,150))}
  }finally{await b.close()}
})().catch(e=>{console.error('FAIL:',e);process.exitCode=1});
