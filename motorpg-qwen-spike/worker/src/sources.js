// Public search providers and live category pages. No product records or catalog imports.
const HEADERS = {'Content-Type':'application/json','Accept':'application/json'};
const LIMIT = 240000;
export function clean(t, max=140) {
  return String(t??'').replace(/<[^>]{0,250}>/gu,' ').replace(/&(?:amp|trade|nbsp|quot|#39);/gi,' ')
    .replace(/[™®©\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/gu,' ').trim().slice(0,max);
}
export function safeUrl(raw) {
  if(typeof raw!=='string'||raw.length>1200) return '';
  try {
    const u=new URL(raw);
    if(u.protocol!=='https:'||u.username||u.password||u.port||
      !/^(?:[a-z0-9-]+\.)+[a-z]{2,32}$/.test(u.hostname)||
      /\.(?:localhost|local|internal|test|invalid|onion)$/.test(u.hostname)||
      /\.(?:zip|msi|exe|apk|dmg|js|svg|bat|sh|ps1)$/i.test(u.pathname)) return '';
    u.hash='';
    for(const k of [...u.searchParams.keys()]) if(/^(?:utm_|fbclid|gclid|_pos|_sid|_ss)/i.test(k))u.searchParams.delete(k);
    return u.href;
  } catch {return ''}
}
export async function jsonCall(url, payload, mcp=false) {
  const res=await fetch(url,{method:'POST',headers:mcp?{...HEADERS,Accept:'application/json, text/event-stream'}:HEADERS,
    body:JSON.stringify(payload),redirect:'manual',signal:AbortSignal.timeout(9500)});
  if(!res.ok)throw Error('http_'+res.status);
  const rd=res.body.getReader(),decoder=new TextDecoder();
  let s='',total=0;
  for(;;){
    const {done,value}=await rd.read(); if(done)break;
    if((total+=value.length)>LIMIT){await rd.cancel();throw Error('oversize')}
    s+=decoder.decode(value,{stream:true});
  }
  s+=decoder.decode();
  if(mcp&&s.includes('data: ' )&&!s.trim().startsWith('{')){
    const line=s.split(/\r?\n/).find(v=>v.startsWith('data:')&&v.includes('"result"'));
    if(!line)throw Error('format');
    s=line.slice(5);
  }
  return JSON.parse(s);
}
export function parseParallel(msg) {
  if(msg?.error||msg?.result?.isError)throw Error('provider_error');
  const results=[];
  function collect(x,depth=0){
    if(!x||depth>5)return;
    if(Array.isArray(x))return x.slice(0,16).forEach(v=>collect(v,depth+1));
    if(typeof x==='object'){
      if(x.title&&x.url){
        const excerpts=Array.isArray(x.excerpts)?x.excerpts.join(' '):x.snippet||x.description||'';
        results.push({title:x.title,url:x.url,...(excerpts?{excerpt:excerpts.slice(0,6000)}:{})});
      }
      else for(const v of [x.results,x.items,x.data,x.text,x.content])collect(v,depth+1);
    }else if(typeof x==='string'){
      try{const data=JSON.parse(x);if(typeof data==='object')return collect(data,depth+1)}catch{}
      for(const chunk of x.split(/(?=^Title:\s*)/gmi)){
        const url=chunk.match(/^URL:\s*(https:\/\/[^\s]+)/im)?.[1],title=chunk.match(/^Title:\s*([^\r\n]+)/im)?.[1];
        if(url&&title)results.push({url,title,excerpt:chunk.replace(/^(?:URL|Title):.*$/gmi,'').slice(0,6000)});
      }
      for(const m of x.matchAll(/\[([^\]\n]{3,180})\]\((https:\/\/[^)\s]{8,800})\)/g))results.push({title:m[1],url:m[2]});
    }
  }
  collect(msg?.result?.structuredContent);
  if(!results.length)collect(msg?.result?.content);
  if(!results.length)throw Error('format');
  return results.slice(0,12);
}
// Domains only. These are selected by the explicit brand token, never a model hint.
const makers={scoyco:'scoyco.com.cn',benkia:'benkia.net',motowolf:'motowolf.com.cn',alpinestars:'alpinestars.com',tcx:'tcxboots.com'};
export function numericCode(q){
  return q.match(/\b(?:[a-z]{1,10}-)?[a-z]{1,8}-?\d{1,6}[a-z]*(?:-\d+)?\b/i)?.[0]||'';
}
async function parallel(query,extra=[]){
  const result=await jsonCall('https://mcp.parallel.ai/mcp',{jsonrpc:'2.0',id:1,method:'tools/call',
    params:{name:'web_search',arguments:{objective:'Find product pages for motorcycle boots or riding shoes with exact model names and photos. A rider might misspell a brand. Ignore tires. '+query,search_queries:[query,...extra]}}},true);
  return parseParallel(result);
}
export function externalQuery(q) {
  const latin=q.match(/[a-z0-9][a-z0-9.+-]*/gi)?.filter(s=>s.length>1||/\d/.test(s))||[];
  const terms=latin.length?latin.join(' '):q;
  return (terms+' motorcycle '+(/кед|sneaker/i.test(q)?'riding shoes':'boots')+(/китай/i.test(q)?' Chinese riding shoes':'')).slice(0,210);
}
export async function discover(q) {
  const query=externalQuery(q), stats={};
  async function run(label,fn) {
    try{
      const raw=await fn();
      const rows=raw.slice(0,35).map(x=>({url:safeUrl(x.url),title:clean(x.title),excerpt:(x.excerpt||'').slice(0,6000),via:label}))
        .filter(x=>x.url&&x.title.length>2&&!/rockyversus|github\\.com|chatgpt\\.com|motorpg/i.test(x.url));
      stats[label]=rows.length; return rows;
    }catch(e){
      stats[label]=/^(http_\d+|oversize|format|provider_error)$/.test(e.message)?e.message:e.name==='TimeoutError'?'timeout':e.name==='SyntaxError'?'format':e.name==='TypeError'?'transport':/network/i.test(e.message)?'network':/redirect/i.test(e.message)?'redirect':/limit/i.test(e.message)?'limit':/stream/i.test(e.message)?'stream':'unavailable';
      return [];
    }
  }
  const brand=q.match(/[a-z]{2,}/i)?.[0]||'',code=numericCode(q);
  const domain=Object.hasOwn(makers,brand.toLowerCase())?makers[brand.toLowerCase()]:'';
  const alternative=code&&brand.toLowerCase()!==code.toLowerCase()?[brand+' "'+code+'" riding shoes']:[];
  const jobs=[run('Parallel',()=>parallel(query,alternative))];
  if(/китай|chin[ae]|не помню|забыл|кажется|вроде/i.test(q)){
    const first=q.match(/[a-z]{3,}/i)?.[0]?.[0]?.toUpperCase()||q.match(/на ([a-z])\b/i)?.[1]?.toUpperCase();
    const extra='Chinese motorcycle riding shoes '+(first?'brands starting with '+first+' ':'')+'site:beansmotobooth.com/products/';
    jobs.push(run('Parallel · мотообувь',()=>parallel(extra)));
  }else if(domain&&code){
    jobs.push(run('Parallel · производитель',()=>parallel('site:'+domain+' "'+code+'" '+brand)));
  }
  const groups=await Promise.all(jobs);
  return {rows:groups.flat(),stats};
}
