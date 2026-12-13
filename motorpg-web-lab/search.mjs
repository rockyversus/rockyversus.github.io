import {key} from './names.mjs?v=2';
const gemini='https://motorpg-gemini-search-spike.rockyversus.workers.dev/';
const ordinary='https://motorpg-qwen-lookup.prius-842.workers.dev/web';

export async function availability(){
  try{
    const r=await fetch(gemini+'health',{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(5500)});
    const d=await r.json();
    return r.ok&&d.version===2?d.state:'off';
  }catch{return 'off'}
}
export const messages={
  parsed:'Gemini разобрал название.',
  verified:'Подсказка Gemini совпала с названием в источнике.',
  unverified:'Не нашли источник для подсказки Gemini. Показываем обычные результаты.',
  catalog:'По подсказке Gemini нашли название в проверенной подборке.',
  merchant:'По подсказке Gemini нашли совпадение в карточке магазина.',
  uncertain:'Gemini не выделил точную модель. Используем обычный поиск.',
  limit:'Лимит Gemini на сегодня исчерпан. Обычный поиск работает.',
  quota:'Лимит Google исчерпан. Продолжаем без Gemini.',
  region:'В этом регионе доступен обычный поиск без Gemini.',
  skipped:'Запрос не подходит для Gemini.',
  off:'Подключение к Gemini недоступно.',
  access:'Google отклонил обращение к API.',
  invalid_request:'Google отклонил формат запроса.',
  unavailable:'Нет ответа от Gemini. Продолжаем обычный поиск.'
};
const terms=t=>t.toLowerCase().match(/[a-z0-9]+/g)||[];
// A product code may appear without a brand in the maker's own page title.
// Match whole domain labels only, never the path, query string or a substring.
const makers=new Map([
  ['scoyco',['scoyco.com','scoyco.com.cn','scoyco-japan.com']],['motowolf',['motowolf.com.cn']],
  ['benkia',['benkia.net']],['duhan',['duhan-moto.com']],['tcx',['tcxboots.com']],
  ['alpinestars',['alpinestars.com']]
]);
export function inTitle(row,hint){
  if(!row?.sourceUrl||!row.title||!hint?.brand||!hint?.model||
    /^В тексте страницы|(?:\b(?:laces|spares?|parts?|gloves?|jackets?|soles?|socks?|helmets?|overshoes?|sliders?|buckles?|straps?|cover|pads?)\b)|шнурк|стельк|запчаст/i.test(row.title))return false;
  let u;
  try{u=new URL(row.sourceUrl);if(u.protocol!=='https:'||u.username||u.password||u.port)return false}catch{return false}
  const words=terms(row.title),brand=key(hint.brand),model=key(hint.model);
  const maker=makers.get(brand)?.some(d=>u.hostname===d||u.hostname.endsWith('.'+d));
  if((!words.includes(brand)&&!maker)||!model||!brand)return false;
  // A substring cannot distinguish MT038WP from MT038WP-2 or WP from GTX.
  for(let i=0;i<words.length;i++){
    let part='';
    for(let j=i;j<words.length&&part.length<model.length;j++){
      part+=words[j];
      if(part===model&&!/^(?:\d|v\d|wp$|gtx$|evo$|pro$|low$|high$|air$|mid$|flow$|airflow$|drystar$|gore$|plus$|stella$|women)/.test(words[j+1]||''))return true;
    }
  }
  return false;
}
const label=row=>row.brand+' '+row.model;
async function post(url,payload,signal,ms){
  try{
    const resp=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},
      credentials:'omit',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(ms)]),
      body:JSON.stringify(payload)});
    return await resp.json();
  }catch{return {error:'network',state:'unavailable'}}
}
// A comparison can retry an interrupted web lookup without a second Google call.
// Only the fixed benchmark keeps responses, only in this document's memory.
export function sourceStatus(data){
  const states=Object.values(data?.providers||{}).filter(t=>typeof t==='string');
  if(states.some(s=>s==='http_429'))return 'Parallel временно ограничил запросы (429).';
  if(states.some(s=>s==='http_403'||s==='http_401'))return 'Parallel отклонил запрос.';
  if(states.includes('timeout'))return 'Parallel не ответил вовремя.';
  if(states.includes('provider_error'))return 'Parallel сообщил об ошибке поиска.';
  if(states.includes('format'))return 'Parallel не вернул читаемых результатов.';
  if(data?.error==='web_limit')return 'Лимит веб-поиска исчерпан до 03:00 по Москве.';
  return 'Веб-поиск не ответил.';
}
export async function searchBoots(raw,normalized,consent,signal,backup,attempt){
  const web=q=>post(ordinary,{query:q,slot:'boots',rank:false},signal,12200);
  const prior=consent&&attempt?.query===raw&&attempt?.normalized===normalized?attempt.gem:null;
  const [base,gem]=await Promise.all([web(normalized),consent?
    prior||post(gemini+'search',{query:raw,slot:'boots',optIn:true},signal,8150):null]);
  if(attempt&&consent)Object.assign(attempt,{query:raw,normalized,gem});
  const regular=Array.isArray(base?.candidates)?base.candidates.slice(0,3):[];
  const result={...base,candidates:regular,regular,baseError:base?.error,provider:gem?.state,gemini:gem?.state};
  if(!consent||gem?.state!=='parsed'||!gem.hint||signal.aborted)return result;
  const hint=gem.hint;
  result.gemini='unverified';
  if(![hint.brand,hint.model].every(t=>typeof t==='string'&&/^[a-z0-9][a-z0-9 !&'()+-]{0,68}$/i.test(t)))return result;
  const name=label(hint),normalizedKey=key(normalized);
  const explicitId=normalized.match(/\b(?:[a-z]{1,10}-)?[a-z]{1,8}-?\d{1,6}[a-z]*(?:-\d+)?\b/i)?.[0];
  if(explicitId&&!key(name).includes(key(explicitId)))return result;
  if(/^\S+\s+\S+/.test(normalized)&&!/[^a-z0-9' .!-]/i.test(normalized)&&
    terms(normalized).some(t=>/^(?:wp|gtx|evo|low|pro|air|flow|drystar|v\d+)$/.test(t)&&!terms(name).includes(t)))return result;
  let source=regular.find(x=>inTitle(x,hint));
  // Score mode has no backup. Interactive mode can recognise an existing
  // product without spending a second web request or losing a valid match.
  if(!source&&backup&&!regular.length){
    const replacement=await backup(hint);
    if(replacement){
      result.candidates=[replacement];
      result.gemini=replacement.listing?'merchant':'catalog';
      return result;
    }
  }
  const latin=normalized.match(/[a-z0-9][a-z0-9.+-]*/ig)?.join(' ')||'';
  if(!source&&key(name)!==normalizedKey&&key(name)!==key(latin)&&base?.error!=='web_limit'){
    const extra=await web(name);
    source=extra?.candidates?.find(x=>inTitle(x,hint));
    result.examined=(result.examined||0)+(extra?.examined||0);
    if(extra?.error)result.extraError=extra.error;
  }
  if(!source)return result;
  const found={...source,brand:hint.brand,model:hint.model,corrected:true};
  const others=regular.filter(r=>r.sourceUrl!==found.sourceUrl&&key(label(r))!==key(name));
  const exact=others.findIndex(r=>key(label(r))===normalizedKey);
  others.splice(exact===0?1:0,0,found);
  result.candidates=others.slice(0,3);result.gemini='verified';delete result.error;
  return result;
}
