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
async function jsonCall(url, payload, mcp=false) {
  const res=await fetch(url,{method:'POST',headers:mcp?{...HEADERS,Accept:'application/json, text/event-stream'}:HEADERS,
    body:JSON.stringify(payload),redirect:'manual',signal:AbortSignal.timeout(6200)});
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
async function keiro(query){
  const data=await jsonCall('https://api.keirolabs.cloud/api/v2/search/lite',{query,count:8});
  return Array.isArray(data.results)?data.results:[];
}
async function tavily(query){
  const data=await jsonCall('https://api.tavily.com/search',{query,max_results:8,search_depth:'basic',include_answer:false,
    include_raw_content:false,include_images:false,safe_search:true});
  return Array.isArray(data.results)?data.results:[];
}
export function parseExa(msg) {
  if(msg?.error||msg?.result?.isError)throw Error('provider_error');
  const items=msg?.result?.structuredContent?.results;
  if(Array.isArray(items))return items;
  const rows=[];
  for(const part of (msg?.result?.content||[]).slice(0,12)){
    const t=String(part?.text||'').slice(0,50000);
    for(const chunk of t.split(/(?=^Title:\s*)/gmi)){
      const url=chunk.match(/^URL:\s*(https:\/\/[^\s]+)/im)?.[1],title=chunk.match(/^Title:\s*([^\r\n]+)/im)?.[1];
      if(url&&title)rows.push({url,title});
    }
    if(!rows.length)for(const m of t.matchAll(/\[([^\]\n]{3,180})\]\((https:\/\/[^)\s]{8,800})\)/g))rows.push({title:m[1],url:m[2]});
  }
  return rows.slice(0,10);
}
async function exa(query){
  return parseExa(await jsonCall('https://mcp.exa.ai/mcp',{jsonrpc:'2.0',id:1,method:'tools/call',
    params:{name:'web_search_exa',arguments:{query,numResults:8}}},true));
}
const sections={
  booth:'https://www.beansmotobooth.com/collections/motorcycle-boots',
  touring:'https://scoyco.com.cn/en/product/index/10',
  street:'https://scoyco.com.cn/en/product/index/8'
};
export function sectionItem(key,href,title) {
  const root=new URL(sections[key]);
  let u;try{u=new URL(href,root)}catch{return null}
  const store=key==='booth';
  if(u.hostname.replace(/^www\./,'')!==root.hostname.replace(/^www\./,'')||!safeUrl(u.href))return null;
  if(store?!/^(?:\/collections\/motorcycle-boots)?\/products\/[^/]+\/?$/.test(u.pathname):!/^\/en\/product\/\d+\/?$/.test(u.pathname))return null;
  let label=clean(title,128);
  if(!label||!/boot|shoe|sneaker|footwear|\bMT\d+/i.test(label)||/covers?|overshoes?|accessories|protectors|shift pad|bag |jackets?|gloves?|helmet/i.test(label))return null;
  if(!store)label='SCOYCO '+label.replace(/([A-Z0-9])(?=MT\d+)/g,'$1 ').replace(/\s+(Men.s |Women.s |Motorcycle ).*/i,'');
  u.search='';u.hash='';return {url:u.href,title:label};
}
// Fetch only fixed HTTPS pages. Search-result URLs are never arbitrary Worker fetch targets.
async function category(key){
  const root=sections[key];
  const res=await fetch(root,{redirect:'manual',headers:{Accept:'text/html'},signal:AbortSignal.timeout(5500),
    cf:{cacheTtl:900,cacheEverything:true}});
  if(!res.ok||!res.headers.get('content-type')?.includes('text/html')){await res.body?.cancel();throw Error('http_'+res.status)}
  const results=new Map(), selector=key==='booth'?'a[href*="/products/"]':'a[href*="/product/"]';
  let current=null;
  const add=()=>{
    if(!current||results.size>=40)return;
    const row=sectionItem(key,current.href,current.text)||sectionItem(key,current.href,current.title);
    if(row&&!results.has(row.url))results.set(row.url,row);
    current=null;
  };
  const rewriter=new HTMLRewriter().on(selector,{
    element(el){current={href:el.getAttribute('href'),title:el.getAttribute('title'),text:''};el.onEndTag(add)},
    text(t){if(current&&current.text.length<256)current.text+=t.text}
  });
  await rewriter.transform(res).body.pipeTo(new WritableStream({write(){}}));
  return Array.from(results.values());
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
      const rows=raw.slice(0,35).map(x=>({url:safeUrl(x.url),title:clean(x.title),via:label}))
        .filter(x=>x.url&&x.title.length>3);
      stats[label]=rows.length; return rows;
    }catch(e){
      stats[label]=/^(http_\d+|oversize|format|provider_error)$/.test(e.message)?e.message:e.name==='TimeoutError'?'timeout':e.name==='SyntaxError'?'format':e.name==='TypeError'?'transport':/network/i.test(e.message)?'network':/redirect/i.test(e.message)?'redirect':/limit/i.test(e.message)?'limit':/stream/i.test(e.message)?'stream':'unavailable';
      return [];
    }
  }
  const general=async(text,suffix='')=>{
    const a=await run('Tavily'+suffix,()=>tavily(text));
    if(a.length)return a;
    const b=await run('Exa'+suffix,()=>exa(text));
    if(b.length)return b;
    return run('Keiro'+suffix,()=>keiro(text));
  };
  const jobs=[general(query)];
  if(/китай|chin[ae]|не помню|забыл|кажется|вроде/i.test(q)){
    const first=q.match(/[a-z]{3,}/i)?.[0]?.[0]?.toUpperCase();
    const extra='Chinese motorcycle riding shoes '+(first?'brands starting with '+first+' ':'')+'site:beansmotobooth.com/products/';
    jobs.push(general(extra,' · мотообувь'));
  }
  const groups=await Promise.all(jobs);
  return {rows:groups.flat(),stats};
}
