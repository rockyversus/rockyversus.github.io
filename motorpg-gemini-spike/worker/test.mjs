import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
import worker, {QuotaGate} from "./src/index.js";

const suite=JSON.parse(await readFile(new URL("../queries.json",import.meta.url),"utf8"));
const originalFetch=globalThis.fetch;
const reference="https://example.org/catalog/sulaite-b1";
let upstreamCalls=0;
globalThis.fetch=async (url,opts)=>{
  assert.match(String(url),/gemini-2.5-flash:generateContent/);
  assert.equal(opts.headers["x-goog-api-key"],"local-mock-value");
  upstreamCalls++;
  return Response.json({candidates:[{
    content:{parts:[{text:JSON.stringify({candidates:[
      {brand:"SULAITE",model:"B1",source_url:reference,note:"Высокие мотоботинки"}
    ]})}]},
    groundingMetadata:{groundingChunks:[{web:{uri:reference,title:"Тестовый каталог"}}]}
  }]});
};
function service(){
 const db=new Map();
 const gate=new QuotaGate({storage:{transaction:async fn=>fn({
   get:async k=>db.get(k),put:async(k,v)=>{db.set(k,v)}
 })}});
 const quota={idFromName:()=>({}),get:()=>({fetch:(url,options)=>gate.fetch(new Request(url,options))})};
 return {PILOT_ENABLED:"true",GEMINI_API_KEY:"local-mock-value",QUOTA:quota};
}
function request(q,origin="https://rockyversus.github.io",slot="boots"){
 return new Request("https://example.workers.dev/search",{
   method:"POST",
   headers:{"Origin":origin,"Content-Type":"application/json"},
   body:JSON.stringify({query:q,slot})
 });
}
test("обрабатываются 10 запросов, 11-й блокируется глобальной квотой",async()=>{
 const env=service();
 upstreamCalls=0;
 for(const row of suite.queries){
   const r=await worker.fetch(request(row.q),env);
   assert.equal(r.status,200,row.q);
   const data=await r.json();
   assert.equal(data.candidates[0].name,"SULAITE B1");
   assert.equal(data.candidates[0].sourceConfirmed,true);
 }
 const r=await worker.fetch(request("ещё одна попытка"),env);
 assert.equal(r.status,429);
 assert.equal((await r.json()).error,"daily_limit");
 assert.equal(upstreamCalls,10);
});
test("чужой Origin запрещён",async()=>{
 const r=await worker.fetch(request("ботинки на S","https://elsewhere.example"),service());
 assert.equal(r.status,403);
});
test("нет ключа — нет вызова API",async()=>{
 const env=service();delete env.GEMINI_API_KEY;
 const r=await worker.fetch(request("мотоботинки на S"),env);
 assert.equal(r.status,503);
});
test("не допускаются другие категории",async()=>{
 const r=await worker.fetch(request("Arai Quantic","https://rockyversus.github.io","helmet"),service());
 assert.equal(r.status,400);
});
test("состояние отключено по умолчанию",async()=>{
 const env=service();env.PILOT_ENABLED="false";
 assert.equal((await worker.fetch(request("SULAITE B1"),env)).status,503);
});
test("проверка здоровья не раскрывает секретный ключ",async()=>{
 const r=await worker.fetch(new Request("https://example.workers.dev/health"),service());
 const j=await r.json();
 assert.equal(j.enabled,true);assert.equal(JSON.stringify(j).includes("local-mock-value"),false);
});
test.after(()=>{globalThis.fetch=originalFetch});
