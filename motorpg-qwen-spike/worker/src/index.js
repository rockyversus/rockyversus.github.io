import { schoolSearch } from "./leonov.js";
import shopProfile from "./ucp.json" with {type:"json"};
import {photoSearch} from "./listings.js";
import { searchWeb } from "./web.js";
import { CATALOG } from "./catalog.js";
// MOTORPG — Qwen catalog ranking. Offline snapshot bundled with Worker.
const ORIGIN = "https://rockyversus.github.io";
const MODEL = "@cf/qwen/qwen3.8-27b";
const LIMIT = 10;
const DAILY = new Map([
  ["/claim", {prefix:"requests:", limit:LIMIT}],
  ["/web", {prefix:"web:", limit:40}],
  ["/photos", {prefix:"photos:", limit:120}],
  ["/school", {prefix:"school:", limit:50}]
]);
const AI_MAX_TOKENS = 512;

function reply(payload, status = 200, origin = "") {
  const headers = {"Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff", "Vary":"Origin"};
  if (origin === ORIGIN) headers["Access-Control-Allow-Origin"] = ORIGIN;
  return new Response(JSON.stringify(payload), {status, headers});
}
function isSafeUrl(url) {
  try { const u=new URL(url);return u.protocol==="https:"&&!(u.username||u.password); } catch {return false;}
}
function cleanItems(body) {
  const items = Array.isArray(body?.items) ? body.items : [];
  const found = new Set();
  return items.filter(v => {
    if (v?.slot!=="boots" || typeof v.id!=="string" || !/^[a-z0-9-]{2,72}$/.test(v.id) || found.has(v.id)) return false;
    if (typeof v.brand!=="string" || typeof v.model!=="string" || v.brand.length>60 || v.model.length>90) return false;
    const link=v.sources?.[0]?.url;
    if (!isSafeUrl(link)) return false;
    found.add(v.id);return true;
  }).slice(0,20);
}
async function loadCatalog() {
  const items=cleanItems(CATALOG);
  if(items.length<10)throw new Error("catalog_incomplete");
  return items;
}
function makePrompt(description, items) {
  const options = items.map(i => ({id:i.id,name:i.name,type:i.type,note:i.fact}));  
  return [
    {role:"system",content:"Ты помогаешь мотоциклисту вспомнить СВОЮ обувь. Это задача сопоставления с закрытым проверенным каталогом, а НЕ интернет-поиск. Ни одну новую модель создавать нельзя. Название может быть ошибочным. Не выдавай рейтинг защиты или сертификацию. Ответ ТОЛЬКО JSON {\"ids\":[\"id1\",\"id2\"]} — от 0 до 3 ID из списка, в порядке вероятности. Это подбор вариантов для просмотра фотографий, а не утверждение о точном совпадении. Даже если написание бренда ошибочно или известна только часть названия, выбери 1–3 наиболее похожих кандидата по звучанию, транслитерации, начальным буквам, номеру модели и назначению. Не требуй полной уверенности: пользователь сам сверит фотографии. Пустой список допустим лишь когда в описании нет никаких отличительных признаков. Не добавляй несуществующие ID и не придумывай характеристики."},
    {role:"user",content:"Описание: "+description+"\nКаталог: "+JSON.stringify(options)+"\nНайди наиболее подходящие реальные модели в этом списке. Не придумывай id."}
  ];
}
function parseIds(raw, allowed) {
  const content=raw?.choices?.[0]?.message?.content ?? raw?.response ?? raw?.result ?? "";
  const asText=typeof content==="string"?content:(typeof content==="object"?JSON.stringify(content):"");
  const scrub=asText.trim().replace(/^`{1,3}(?:json)?\s*/i,"").replace(/\s*`{1,3}$/,"");
  const start=scrub.indexOf("{"),end=scrub.lastIndexOf("}");
  if(start<0||end<=start || end-start>4000) return [];
  let obj;try{obj=JSON.parse(scrub.slice(start,end+1))}catch{return []}
  if(!Array.isArray(obj?.ids))return [];
  const known=new Set(allowed.map(i=>i.id)),used=new Set();
  return obj.ids.filter(id=>typeof id==="string"&&known.has(id)&&!used.has(id)&&(used.add(id),true)).slice(0,3);
}

export class DailyQuota {
  constructor(state){this.state=state}
  async fetch(request) {
    const path=new URL(request.url).pathname;
    // Internal only. Cloudflare counts invocations by object name, without
    // storing a second ledger or exposing a public statistics endpoint.
    if(path==="/event" && request.method==="POST")return new Response(null,{status:204});
    const budget=DAILY.get(path);
    if(!budget||request.method!=="POST")return new Response("Not found",{status:404});
    const day=new Date().toISOString().slice(0,10);
    const grant=await this.state.storage.transaction(async tx=>{
      const key=budget.prefix+day;
      const used=Number(await tx.get(key)||0);
      if(used>=budget.limit)return {allowed:false};
      await tx.put(key,used+1);
      return path==="/school" && used+1===budget.limit
        ? {allowed:true,full:true} : {allowed:true};
    });
    return Response.json(grant);
  }
}

// The only event labels are constants in schoolSearch. A failed meter
// must never retry a search, take another slot or break the student's response.
function schoolEvent(env,ctx,event) {
  if(!ctx?.waitUntil)return;
  const record=async()=>{
    const meter=env.QUOTA.get(env.QUOTA.idFromName("leonov-qwen-"+event));
    const res=await meter.fetch("https://quota.internal/event",{method:"POST"});
    if(!res.ok)throw Error("meter");
  };
  try {
    ctx.waitUntil(record().catch(()=>console.warn("School meter unavailable")));
  } catch { /* Analytics are best-effort. */ }
}
export default {
  async fetch(request,env,ctx) {
    const origin=request.headers.get("Origin")||"";
    const path=new URL(request.url).pathname;
    if(request.method==="OPTIONS")return origin===ORIGIN
      ?new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Methods":"POST,GET,OPTIONS","Access-Control-Allow-Headers":"Content-Type","Access-Control-Max-Age":"600","Vary":"Origin"}})
      :new Response(null,{status:403});
    if(path==="/.well-known/ucp"&&["GET","HEAD"].includes(request.method))
      return new Response(request.method==="HEAD"?null:JSON.stringify(shopProfile),{headers:{"Content-Type":"application/json","Cache-Control":"public, max-age=900"}});
    if(path==="/health"&&request.method==="GET")
      return reply({ok:true,provider:"Cloudflare Workers AI",model:MODEL,enabled:env.PILOT_ENABLED==="true"&&!!env.AI&&!!env.QUOTA,limitPerDay:LIMIT,scope:"catalog_only",school:{path:"/leonov",limitPerDay:DAILY.get("/school").limit},web:{path:"/web",version:10,limitPerDay:40,ai:false},photos:{path:"/photos",limitPerDay:120}},200,origin);
    if((path!=="/leonov"&&path!=="/search"&&path!=="/web"&&path!=="/photos")||request.method!=="POST")return reply({error:"not_found"},404,origin);
    if(origin!==ORIGIN)return reply({error:"origin_forbidden"},403);
    if(env.PILOT_ENABLED!=="true"||((path==="/search"||path==="/leonov")&&!env.AI)||!env.QUOTA)return reply({error:"not_configured"},503,origin);
    if(!(request.headers.get("Content-Type")||"").toLowerCase().startsWith("application/json"))
      return reply({error:"json_required"},415,origin);
    const body=await request.text();if(body.length>2048)return reply({error:"too_large"},413,origin);
    let params;try{params=JSON.parse(body)}catch{return reply({error:"invalid_json"},400,origin)}
    if(path==="/leonov") return schoolSearch(params,env,MODEL,(payload,status=200)=>{
      if(status>=500)schoolEvent(env,ctx,"error");
      return reply(payload,status,origin);
    },event=>schoolEvent(env,ctx,event));
    if(path==="/photos"){
      try{
        const gate=env.QUOTA.get(env.QUOTA.idFromName("all-clients"));
        return await photoSearch(params||{},gate,(payload,status=200)=>reply(payload,status,origin));
      }catch{return reply({error:"photos_unavailable"},503,origin)}
    }
    const q=typeof params?.query==="string"?params.query.trim():"";
    if(params?.slot!=="boots"||q.length<4||q.length>180||/[\u0000-\u001f\u007f]/.test(q))
      return reply({error:"invalid_query"},400,origin);
    if(path==="/web"){
      try{
        const gate=env.QUOTA.get(env.QUOTA.idFromName("all-clients"));
        return await searchWeb(q,env.WEB_RANK==="enabled"&&params.rank===true,env,MODEL,gate,(payload,status=200)=>reply(payload,status,origin));
      }catch{return reply({error:"web_unavailable"},503,origin)}
    }
    let items;
    try{items=await loadCatalog()}catch{return reply({error:"catalog_unavailable"},503,origin)}
    const gate=env.QUOTA.get(env.QUOTA.idFromName("all-clients"));
    let grant;
    try{grant=await gate.fetch("https://quota.internal/claim",{method:"POST"})}catch{return reply({error:"quota_unavailable"},503,origin)}
    if(!grant.ok||!(await grant.json()).allowed)return reply({error:"daily_limit",limitPerDay:LIMIT},429,origin);
    let ai;
    try{
      ai=await env.AI.run(MODEL,{
        messages:makePrompt(q,items),
        temperature:0,
        reasoning_effort:"low",
        chat_template_kwargs:{enable_thinking:false},
        response_format:{type:"json_object"},
        max_completion_tokens:AI_MAX_TOKENS,
        stream:false
      });
    }catch(error){
      const message=String(error?.message||"");
      return reply({error:/quota|neurons|429/i.test(message)?"ai_quota":"ai_unavailable"},503,origin);
    }
    const ids=parseIds(ai,items);
    // Diagnostic metadata only: no user text, model output or reasoning is exposed.
    const rawAnswer=ai?.choices?.[0]?.message?.content ?? ai?.response ?? ai?.result ?? "";
    const answerText=typeof rawAnswer==="string"?rawAnswer:JSON.stringify(rawAnswer||"");
    const diagnostic={
      finishReason:String(ai?.choices?.[0]?.finish_reason||"unknown").slice(0,30),
      outputChars:answerText.length,
      jsonDetected:/"ids"\s*:/.test(answerText),
      emptyArrayDetected:/"ids"\s*:\s*\[\s*\]/.test(answerText),
      parsedIds:ids.length
    };
    if(diagnostic.finishReason==="length"&&!diagnostic.outputChars)return reply({error:"inference_truncated",diagnostic},503,origin);
    const byId=new Map(items.map(item=>[item.id,item]));
    const candidates=ids.map(id=>{
      const item=byId.get(id);
      return {id:item.id,brand:item.brand,model:item.model,name:item.name,sourceUrl:item.sources[0].url,sourceTitle:item.sources[0].title,sourceKind:item.sources[0].kind};
    });
    return reply({mode:"qwen_catalog",category:"boots",candidates,diagnostic,note:"Варианты из каталога, не подтверждение владения или характеристик."},200,origin);
  }
};
