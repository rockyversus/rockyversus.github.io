// MOTORPG AI search spike. Free-tier ONLY: no token or billing data in this file.
const ORIGIN = "https://rockyversus.github.io";
const MODEL = "gemini-2.5-flash";
const MAX_DAILY = 10;
const API = "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent";

function json(data, status=200, origin="") {
  const headers = {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Vary":"Origin"};
  if (origin === ORIGIN) {
    headers["Access-Control-Allow-Origin"] = ORIGIN;
    headers["Access-Control-Allow-Methods"] = "GET,POST,OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
  }
  return new Response(JSON.stringify(data),{status,headers});
}
function validSource(raw) {
  if (typeof raw !== "string" || raw.length > 700) return "";
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password) return "";
    return url.href;
  } catch { return ""; }
}
function unpackGemini(body) {
  const response = body?.candidates?.[0];
  const chunks = response?.groundingMetadata?.groundingChunks || [];
  const sources = chunks.map(c => ({title:String(c?.web?.title||"Источник").slice(0,140),url:validSource(c?.web?.uri)}))
    .filter(c => c.url).slice(0,8);
  const combined = response?.content?.parts?.map(p=>p?.text||"").join("\n")||"";
  const parsedText = combined.trim().replace(/^`{1,3}(?:json)?\s*/i,"").replace(/\s*`{1,3}$/,"");
  let parsed;
  try { parsed=JSON.parse(parsedText); } catch { return {candidates:[],sources,warning:"Ответ модели нельзя разобрать; проверьте источники."}; }
  if (!Array.isArray(parsed.candidates)) return {candidates:[],sources,warning:"Модель не вернула проверяемых вариантов."};
  const seen = new Set();
  const candidates = [];
  for (const c of parsed.candidates.slice(0,8)) {
    const brand=typeof c?.brand==="string"?c.brand.trim().slice(0,60):"";
    const model=typeof c?.model==="string"?c.model.trim().slice(0,90):"";
    const sourceUrl=validSource(c?.source_url);
    const uniq=(brand+" "+model).toLowerCase();
    if (!brand || !model || !sourceUrl || seen.has(uniq)) continue;
    seen.add(uniq);
    const matched=sources.some(s=>s.url===sourceUrl);
    candidates.push({brand,model,name:brand+" "+model,sourceUrl,
      sourceConfirmed:matched,
      note:typeof c?.note==="string"?c.note.trim().slice(0,180):""});
    if (candidates.length===5)break;
  }
  return {candidates:sources.length?candidates:[],sources,
    warning:sources.length?"Модель предлагает кандидатов; перед добавлением сравните фото у источника.":"Поиск не предоставил проверяемых ссылок. Попробуйте уточнить описание."};
}
function prompt(query) {
  return "Найди реальные модели МОТОЦИКЛЕТНОЙ ОБУВИ (только обувь, не шины). "+
    "Пользователь может неверно помнить название. Его описание: "+query+"\n"+
    "Используй Google Search, опирайся на каталоги производителей и страницы продавцов. "+
    "Не выдумывай модели, стандарты и фото. Предложи 3–5 возможных моделей. "+
    "Ответь только JSON без Markdown: "+
    '{"candidates":[{"brand":"производитель","model":"точная модель","source_url":"https://точная-страница-из-поиска","note":"короткий отличительный признак"}]}. '+
    "Если надёжных моделей нет — верни пустой список. "+
    "Если встречается Sailun, сначала проверь, не спутаны ли шины с SULAITE или SCOYCO.";
}
export class QuotaGate {
  constructor(ctx) { this.ctx=ctx; }
  async fetch(request) {
    if (new URL(request.url).pathname!=="/claim" || request.method!=="POST")
      return new Response("Not found",{status:404});
    const date = new Date().toISOString().slice(0,10);
    const allowed=await this.ctx.storage.transaction(async store=>{
      const key="queries:"+date;
      const used=Number(await store.get(key)||0);
      if (used>=MAX_DAILY)return false;
      await store.put(key,used+1);
      return true;
    });
    return new Response(JSON.stringify({allowed}),{headers:{"Content-Type":"application/json"}});
  }
}
export default {
  async fetch(request,env) {
    const origin=request.headers.get("Origin")||"";
    const url=new URL(request.url);
    if (request.method==="OPTIONS") {
      return origin===ORIGIN
        ?new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type","Access-Control-Max-Age":"600","Vary":"Origin"}})
        :new Response(null,{status:403});
    }
    if (url.pathname==="/health" && request.method==="GET")
      return json({ok:true,provider:"Gemini 2.5 Flash + Google Search",enabled:env.PILOT_ENABLED==="true"&&Boolean(env.GEMINI_API_KEY),limitPerDay:MAX_DAILY},200,origin);
    if (url.pathname!=="/search"||request.method!=="POST")return json({error:"not_found"},404,origin);
    if (origin!==ORIGIN)return json({error:"origin_forbidden"},403);
    if (env.PILOT_ENABLED!=="true"||!env.GEMINI_API_KEY||!env.QUOTA)
      return json({error:"not_configured"},503,origin);
    if (!(request.headers.get("Content-Type")||"").toLowerCase().startsWith("application/json"))
      return json({error:"json_required"},415,origin);
    const text=await request.text();
    if (text.length>2048)return json({error:"too_large"},413,origin);
    let data;
    try{data=JSON.parse(text)}catch{return json({error:"invalid_json"},400,origin)}
    const q=typeof data?.query==="string"?data.query.trim():"";
    if(data?.slot!=="boots"||q.length<4||q.length>180||/[\u0000-\u001f\u007f]/.test(q))
      return json({error:"invalid_query"},400,origin);
    const gate=env.QUOTA.get(env.QUOTA.idFromName("all-users-free-tier"));
    const grant=await gate.fetch("https://quota.internal/claim",{method:"POST"});
    if(!grant.ok||!(await grant.json()).allowed)return json({error:"daily_limit",limitPerDay:MAX_DAILY},429,origin);
    let response;
    try {
      response=await fetch(API,{
        method:"POST",
        headers:{"x-goog-api-key":env.GEMINI_API_KEY,"Content-Type":"application/json"},
        body:JSON.stringify({contents:[{role:"user",parts:[{text:prompt(q)}]}],
          tools:[{"google_search":{}}],
          generationConfig:{temperature:0.1,maxOutputTokens:1600}}),
        signal:AbortSignal.timeout(24000)
      });
    } catch{return json({error:"provider_timeout"},503,origin)}
    if(response.status===429)return json({error:"gemini_quota"},429,origin);
    if(!response.ok)return json({error:"provider_unavailable",providerStatus:response.status},502,origin);
    let body;
    try{body=await response.json()}catch{return json({error:"provider_json"},502,origin)}
    const result=unpackGemini(body);
    return json({mode:"online",category:"boots",...result},200,origin);
  }
};
