// Live merchant listings only. Never fetch visitor-provided hosts or proxy image bytes.
import {clean,safeUrl} from './sources.js';
// Anonymous read-only pilot. The merchant cannot retrieve our hosted profile.
// Use Shopify's published tutorial profile for capability negotiation. No identities or access tokens.
const profile = 'https://shopify.dev/ucp/agent-profiles/examples/2026-08-25/valid-with-capabilities.json';
const globalStore='catalog.shopify.com';
const labels={boots:'boots',helmet:'helmet',gloves:'gloves',jacket:'jacket',pants:'pants'};
const maker={alpinestars:'www.alpinestars.com',duhan:'duhan-moto.com',revit:'revitsport.com'};
const stores={...maker,sulaite:'www.beansmotobooth.com',forma:'shop.rideadv.com',scoyco:'online.hatoya.co.jp'};
const categories={boots:/\b(footwear|sneakers?|shoes?|boots?|riding shoes?|botas?|bottes?|stiefel|bottines?|scarpe|baskets?|zapatillas?)\b|シューズ|ブーツ|мотообув|мотобот/i,
 gloves:/\b(glove[s]?|guantes?|gants?|handschuhe?|guanti)\b|перчат/i,
 helmet:/\b(helmet[s]?|casco[s]?|casque[s]?|helm[s]?|integralhelm)\b|шлем/i,
 jacket:/\b(jackets?|blouson[s]?|chaqueta[s]?|giacc[ah]|jacke[s]?)\b|куртк/i,
 pants:/\b(pants?|trousers|jeans|pantalon[ise]*|hosen?)\b|брюк|штаны/i};
const parts=/\b(pads?|parts?|kits?|laces?|sliders?|straps?|buckles?|socks?|pinlock|replacement|visor[s]?|shields?|liners?|spares?|soles?|insole[s]?|covers?|insoles?|earpads?|goggles?|accessories|stickers?|balaclava|rubbers?|screws?|spoilers?|tear-offs?|chin curtain|base plate|mouthpiece|cheek|vent[s]?|visiere|visiera|visiere|ecran|necks?|shifter|clearance parts)\b/i;
const words=s=>clean(s,235).normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').match(/[a-z0-9]+/g)||[];
const norm=s=>words(s).join('');
const strictHost=(value,photo=false)=>{
  if(!safeUrl(value))return '';
  const u=new URL(value);
  if(photo){
    if(u.hostname!=='cdn.shopify.com'||!/\.(?:png|avif|webp|jpe?g)$/i.test(u.pathname))return '';
  }else if(!/\/products\/[^/]+\/?$/.test(u.pathname))return '';
  // Keep the merchant's complete URL including all attribution parameters.
  return u.href;
};
export function related(p,slot,brand,model,store){
  if(!Object.hasOwn(categories,slot))return false;
  const title=clean(p.title,220),b=norm(brand),m=norm(model),n=norm(title);
  if(!b||!m||!n||parts.test(title))return false;
  const context=title+' '+clean(p.product_type)+' '+clean(p.description?.plain||p.description?.html,350);
  if(Object.entries(categories).some(([s,re])=>s!==slot&&re.test(title))&&!categories[slot].test(title))return false;
  const sellerName=norm(p.variants?.[0]?.seller?.name);
  const brandOk=words(title).includes(b)||norm(p.vendor)===b||norm(p.brand?.name||p.brand)===b||
    (b==='revit'&&/\brev[’' -]?it\b/i.test(title))||
    (Object.hasOwn(maker,b)&&(maker[b]===store||sellerName===b))||
    (b.length>3&&words(p.handle).includes(b));
  if(!brandOk)return false;
  const tokens=words(title);
  let matched=false;
  for(let k=0;k<tokens.length;k++){
    let t='';
    for(let j=k;j<tokens.length&&t.length<m.length;j++){
      t+=tokens[j];
      if(t===m){
        if(/^(?:\d|wp$|pro$|evo$|air$|gtx$|low$|high$|v\d|drystar$|plus$|gore$|goretex$|vented$|waterproof$|mid$|flow$|airflow$|dry$|perforated$|ladies$|women$|woman$|stella$)/.test(tokens[j+1]||''))continue;
        matched=true;
      }
    }
  }
  if(!matched)return false;
  // A matching brand by itself cannot turn a helmet part or a hoodie into gear.
  const productUrl=p.url||p.variants?.[0]?.url;
  const handle=safeUrl(productUrl)?new URL(productUrl).pathname:'';
  if(parts.test(handle)&&!categories[slot].test(title))return false;
  if(Object.entries(categories).some(([s,re])=>s!==slot&&re.test(handle))&&!categories[slot].test(handle+' '+title))return false;
  if(categories[slot].test(context+' '+handle))return true;
  return m.length>=3&&!parts.test(context)&&/^(?:SCOYCO|DUHAN)$/i.test(brand)&&slot==='boots'&&/^(?:mt\d{3}|dx2570)/.test(m);
}
function listing(p,origin,slot,brand,model){
  if(!p||typeof p!=='object'||!related(p,slot,brand,model,origin))return;
  const offers=Array.isArray(p.variants)?p.variants:[];
  const offer=offers.find(x=>strictHost(x?.url)&&!parts.test(x?.title||''));
  const url=strictHost(origin===globalStore?offer?.url||p.url:p.url||offer?.url);
  if(!url)return;
  const imageKeys=new Set(),photos=[];
  for(const pic of [...(Array.isArray(p.media)?p.media:[]),...(Array.isArray(offer?.media)?offer.media:[])]){
    if(pic?.type!=='image')continue;
    const link=strictHost(pic.url,true);if(!link)continue;
    const key=new URL(link).pathname;
    if(imageKeys.has(key))continue;
    imageKeys.add(key);photos.push(link);if(photos.length>=4)break;
  }
  if(!photos.length)return;
  return {title:clean(p.title),seller:clean(offer?.seller?.name,85)||new URL(url).hostname.replace(/^www\./,''),url,photos};
}
function payloadOf(msg) {
  if(msg?.result?.structuredContent)return msg.result.structuredContent;
  for(const v of msg?.result?.content||[]){
    if(v.type==='text'&&typeof v.text==='string')try{return JSON.parse(v.text)}catch{}
  }
  return {};
}
export function decodeUcp(wire){
  let source=wire.trim();
  if(source.startsWith('event:')||source.startsWith('data:')||source.startsWith(':')){
    source=source.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trim()).find(s=>s[0]==='{'&&s.includes('"id"'))||'';
  }
  return JSON.parse(source);
}
async function ask(host,tool,catalog){
  const endpoint='https://'+host+'/api/ucp/mcp';
  const res=await fetch(endpoint,{method:'POST',headers:{Accept:'application/json, text/event-stream','Content-Type':'application/json'},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:tool,arguments:{meta:{'ucp-agent':{profile}},catalog}}}),
    signal:AbortSignal.timeout(7200),redirect:'manual'});
  if(!res.ok){
    // Classify protocol errors locally. Never forward the provider's body or a visitor query.
    if([400,422].includes(res.status)){
      const e=(await res.text()).slice(0,3500);
      throw Error('http_'+res.status+(/profile/i.test(e)?'_profile':'_request'));
    }
    await res.body?.cancel();throw Error('http_'+res.status)
  }
  const reader=res.body.getReader(),decoder=new TextDecoder();let total=0,t='';
  while(true){
    const {done,value}=await reader.read();if(done)break;
    if((total+=value.length)>1250000){await reader.cancel();throw Error('oversize')}
    t+=decoder.decode(value,{stream:true});
  }
  const msg=decodeUcp(t+decoder.decode()),data=payloadOf(msg);
  if(msg.error||msg.result?.isError||data.ucp?.status==='error'){
    const code=String(data.messages?.[0]?.code||msg.error?.code||'error');
    const reason=String(msg.error?.message||msg.result?.content?.[0]?.text||'');
    throw Error((/profile/i.test(reason)?'profile_':'ucp_')+(/^[\w-]{1,42}$/.test(code)?code:'error'));
  }
  return data;
}
async function lookup(host,slot,brand,model,stats){
  const channel=host===globalStore?'Shopify':host;
  try{
    const b=norm(brand),own=Object.hasOwn(maker,b)&&host===maker[b];
    const normalized=b==='revit'?'Revit':brand;
    const term=b==='revit'||b==='duhan'||b==='alpinestars'||b==='ls2'?(' '+labels[slot]):'';
    const query=own?(b==='revit'?model+term:model):normalized+' '+model+(host===globalStore?term:'');
    const data=await ask(host,'search_catalog',{query,pagination:{limit:host===globalStore?3:2}});
    const rows=data.products||data.catalog?.products;
    if(!Array.isArray(rows)){stats[channel]='no_products';return}
    const matched=rows.filter(p=>p&&related(p,slot,brand,model,host));
    const row=matched[0];
    let best=matched.map(p=>listing(p,host,slot,brand,model)).filter(Boolean).sort((a,b)=>b.photos.length-a.photos.length)[0];
    stats[channel]=rows.length+'/'+matched.length+'/'+(best?.photos.length||0);
    if(row&&(!best||best.photos.length<2)&&typeof row.id==='string'&&row.id.startsWith('gid://shopify/')){
      try{
        const detail=await ask(host,'get_product',{id:row.id});
        const one=detail.product||detail.catalog?.product;
        const item=one?.id===row.id&&listing(one,host,slot,brand,model);
        if(item&&item.photos.length>(best?.photos.length||0))best=item;
        stats[channel]+=' → '+(item?.photos?.length||0);
      }catch{stats[channel]+=' → —'}
    }
    return best;
  }catch(e){stats[channel]=/^(?:http_\d+(?:_[a-zA-Z0-9_-]{1,230})?|oversize|(?:ucp|profile)_[\w-]{1,42})$/.test(e.message)?e.message:e.name==='TimeoutError'?'timeout':e.name==='SyntaxError'?'format':'unavailable'}
}
export async function photoSearch(input,gate,respond){
  const brand=clean(input.brand,54),model=clean(input.model,92),slot=input.slot;
  const q=brand+' '+model;
  if(typeof input.brand!=='string'||typeof input.model!=='string'||typeof slot!=='string'||!Object.hasOwn(categories,slot)||
    !/^[a-z0-9]/i.test(brand)||!norm(model)||brand.length>52||model.length>90||q.length<4||
    !/^[a-z0-9.+’'&() /-]+$/i.test(q)||/www\.|https?|(?:\d[ -]?){9}|\.com\b|\.[a-z]{2,}\b/i.test(q))return respond({error:'invalid_model'},400);
  const claim=await gate.fetch('https://quota.internal/photos',{method:'POST'});
  if(!claim.ok)return respond({error:'quota_unavailable'},503);
  if(!(await claim.json()).allowed)return respond({error:'photo_limit'},429);
  const specific=Object.hasOwn(stores,norm(brand))?stores[norm(brand)]:null,stats={};
  let result=specific?await lookup(specific,slot,brand,model,stats):null;
  if(!result||result.photos.length<2){
    const item=await lookup(globalStore,slot,brand,model,stats);
    if(item&&item.photos.length>(result?.photos.length||0))result=item;
  }
  return respond({listing:result||null,stats});
}
