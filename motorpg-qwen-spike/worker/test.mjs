import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import handler,{DailyQuota} from "./src/index.js";

const catalog=JSON.parse(await readFile(new URL("../boots.json",import.meta.url),"utf8"));
let aiCalls=0,catalogCalls=0;
const originalFetch=globalThis.fetch;
globalThis.fetch=async (url)=>{
  assert.equal(String(url),"https://rockyversus.github.io/motorpg-qwen-spike/boots.json");
  catalogCalls++;
  return Response.json(catalog);
};
function env(){
  const state=new Map();
  const quota=new DailyQuota({storage:{transaction:async f=>f({
    get:async k=>state.get(k),put:async(k,v)=>state.set(k,v)
  })}});
  return {PILOT_ENABLED:"true",AI:{
    run:async (model,opts)=>{
      assert.equal(model,"@cf/qwen/qwen3.8-27b");
      assert.ok(opts.messages.length===2);
      aiCalls++;
      return {choices:[{message:{content:'{"ids":["sulaite-b1","fake-model","sulaite-b1"]}'}}]};
    }
  },QUOTA:{
    idFromName:()=>1,
    get:()=>({fetch:(url,opts)=>quota.fetch(new Request(url,opts))})
  }};
}
function req(origin="https://rockyversus.github.io",data={slot:"boots",query:"китайская обувь на S"}){
  return new Request("https://motorpg-qwen-lookup.workers.dev/search",{
    method:"POST",headers:{"Origin":origin,"Content-Type":"application/json"},body:JSON.stringify(data)
  });
}
test("в десяти ответах нет вымышленных моделей, 11-й вызов блокируется",async()=>{
 const environment=env();aiCalls=0;
 for(let i=0;i<10;i++){
   const res=await handler.fetch(req(),environment);
   assert.equal(res.status,200);
   const payload=await res.json();
   assert.equal(payload.candidates.length,1);
   assert.equal(payload.candidates[0].name,"SULAITE B1");
 }
 const last=await handler.fetch(req(),environment);
 assert.equal(last.status,429);
 assert.equal((await last.json()).error,"daily_limit");
 assert.equal(aiCalls,10);
 assert.ok(catalogCalls>=10);
});
test("запрос с чужого сайта получает 403",async()=>{
 const res=await handler.fetch(req("https://malicious.test"),env());
 assert.equal(res.status,403);
});
test("модель выключена, если пилот не активирован",async()=>{
 const e=env();e.PILOT_ENABLED="false";
 const res=await handler.fetch(req(),e);
 assert.equal(res.status,503);
});
test("категория вне пилота не допускается",async()=>{
 const res=await handler.fetch(req("https://rockyversus.github.io",{slot:"helmet",query:"Arai Quantic"}),env());
 assert.equal(res.status,400);
});
test("Worker health не требует доступа к данным посетителя",async()=>{
 const res=await handler.fetch(new Request("https://motorpg-qwen-lookup.workers.dev/health"),env());
 assert.equal(res.status,200);
 const data=await res.json();
 assert.equal(data.enabled,true);
 assert.equal(data.scope,"catalog_only");
});
test("Cloudflare AI может вернуть response вместо choices",async()=>{
 const e=env();
 e.AI.run=async()=>({response:'{"ids":["scoyco-mt069","sulaite-b1"]}'});
 const res=await handler.fetch(req(),e);
 assert.equal(res.status,200);
 assert.deepEqual((await res.json()).candidates.map(x=>x.id),["scoyco-mt069","sulaite-b1"]);
});
test.after(()=>{globalThis.fetch=originalFetch});
