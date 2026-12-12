'use strict';
const $=id=>document.getElementById(id);
const SOURCE='boots.json';
const storage='motorpg-qwen-worker-url';
let items=[],worker='',enabled=false,busy=false;
const scenarios=[
 ['Сайлун, мотоботинки китайские на S','SULAITE B1'],
 ['Китайские мотокеды сулайте B1','SULAITE B1'],
 ['СКОЙКО Route 2 непромокаемые ботинки','SCOYCO MT038WP-2'],
 ['SCOYCO Route, туринговые мотоботы','SCOYCO MT038WP'],
 ['Монстр MT069, городская обувь','SCOYCO MT069'],
 ['WIND RIDER от SCOYCO','SCOYCO MT080WP'],
 ['Мотовольф ботинки SH 3','MOTOWOLF SH3'],
 ['Бенкия HDF SH 203','BENKIA HDF-SH203'],
 ['TCX городская непромокаемая обувь D3O','TCX Street 3 WP'],
 ['Альпинстарс SMX6 третья версия','Alpinestars SMX-6 V3']
];
function normalize(s){return String(s||'').toLowerCase().normalize('NFKC').replaceAll('ё','е').replace(/[^a-zа-я0-9]+/g,' ').trim()}
function levenshtein(a,b){if(!a||!b)return Math.max(a.length,b.length);const row=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){let p=row[0];row[0]=i;for(let j=1;j<=b.length;j++){const v=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,p+(a[i-1]===b[j-1]?0:1));p=v}}return row[b.length]}
function similarity(a,b){if(a===b)return 1;if(a.length>2&&b.includes(a))return .88;if(b.length>2&&a.includes(b))return .8;return Math.max(0,1-levenshtein(a,b)/Math.max(a.length,b.length))}
const ignored=new Set(['мото','мотоботинки','ботинки','китайские','вроде','как','есть','хочу','модель','забыл','помню','у','меня','или','на','и','от','пара','где','была','были','первые','моей','свои','я','для','по','мотообувь']);
function score(query,item){
 const wanted=normalize(query).split(' ').filter(x=>x.length>1&&!ignored.has(x));
 const words=normalize([item.brand,item.model,item.name,item.fact,item.type].join(' ')).split(' ').filter(x=>x.length>1);
 if(!wanted.length)return 0;
 const exactItem=normalize(item.name);
 let total=0;
 for(const token of wanted) {
   const s=Math.max(0,...words.map(w=>similarity(token,w)));
   total+=s>=.92?2.8:s>=.6?1.5*s:s>=.4?.5*s:0;
 }
 if(normalize(query).includes(exactItem))total+=4;
 return total;
}
function baseline(query){return items.map(item=>({item,score:score(query,item)})).sort((a,b)=>b.score-a.score||a.item.name.localeCompare(b.item.name,'ru')).slice(0,5).map(x=>x.item)}
function safeHttps(x){try{const u=new URL(String(x));return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}}
function addCard(target,item,n){
 const article=document.createElement('article');article.className='item';
 const h=document.createElement('h3');h.textContent=(n+1)+'. '+String(item.name||'').slice(0,160);article.append(h);
 if(item.fact){const p=document.createElement('p');p.textContent=item.fact;article.append(p)}
 const actions=document.createElement('div');actions.className='item-actions';
 const url=safeHttps(item.sources?.[0]?.url||item.sourceUrl);
 if(url){const a=document.createElement('a');a.textContent='Фото и источник';a.href=url;a.rel='noopener noreferrer';a.target='_blank';actions.append(a)}
 const btn=document.createElement('button');btn.type='button';btn.textContent='Это моя';
 btn.addEventListener('click',()=>{if(!confirm('Узнали свою вещь?'))return;
  const qs=new URLSearchParams({motorpg:'1',slot:'boots',brand:item.brand,model:item.model});
  location.assign('https://rockyversus.github.io/motorpg-kit-8f31/?'+qs.toString());
 });actions.append(btn);article.append(actions);target.append(article);
}
function display(id,models){const box=$(id);box.replaceChildren();if(!models.length){const p=document.createElement('p');p.className='hint';p.textContent='Совпадений нет.';box.append(p);return}
 models.forEach((v,i)=>addCard(box,v,i))}
function status(s){$('status').textContent=s}
async function load(){try{
 const r=await fetch(SOURCE,{cache:'no-store'});if(!r.ok)throw Error('http');
 const json=await r.json();items=(json.items||[]).filter(v=>v.slot==='boots'&&v.brand&&v.model&&v.sources?.[0]?.url);
 if(items.length<10)throw Error('catalog');
 $('offline').disabled=false;
 status('Каталог готов: '+items.length+' моделей. Qwen пока не подключён.');
 doBaseline();
 }catch{status('Каталог временно недоступен.');$('offline').disabled=true}}
function doBaseline(){if(!items.length)return;display('offline-results',baseline($('query').value.trim()))}
async function connect(){
 enabled=false;$('online').disabled=true;
 if(!worker){$('online-results').textContent='Qwen не подключён.';return}
 try{
 const r=await fetch(worker+'health');
 const h=await r.json();
 if(!r.ok||!h.enabled){status('Worker найден, но пилот ещё выключен.');return}
 if(h.scope!=='catalog_only'){status('Этот Worker использует другую схему поиска.');return}
 enabled=true;$('online').disabled=false;status('Qwen подключён. Не более 10 запросов в сутки на весь эксперимент.');
 }catch{status('Cloudflare Worker не ответил.')}
}
async function doQwen(){
 if(!enabled||busy)return;
 const q=$('query').value.trim();if(q.length<4||q.length>180){status('Описание: 4–180 символов.');return}
 busy=true;$('online').disabled=true;status('Qwen сопоставляет описание с каталогом…');
 try{
  const r=await fetch(worker+'search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slot:'boots',query:q})});
  const data=await r.json();
  if(!r.ok){
   const known={daily_limit:'10 попыток сегодня использованы.',ai_quota:'Бесплатная квота Workers AI исчерпана.',not_configured:'Пилот ещё не включён.',ai_unavailable:'Qwen временно недоступен.',inference_truncated:'Qwen не завершил ответ, попробуйте уточнить описание.',catalog_unavailable:'Каталог не загрузился.'};
   status(known[data.error]||'Поиск не выполнен.');return
  }
  const lookup=new Map(items.map(item=>[item.id,item]));
  const matches=(Array.isArray(data.candidates)?data.candidates:[]).map(c=>lookup.get(c.id)).filter(Boolean);
  display('online-results',matches);
  status(matches.length?'Сравните с каталогом, проверьте фото и выберите свою вещь.':'Qwen не предложил кандидатов. Попробуйте уточнить описание.');
 }catch{status('Сбой соединения с Worker.')}
 finally{busy=false;$('online').disabled=!enabled}
}
$('offline').addEventListener('click',doBaseline);
$('online').addEventListener('click',doQwen);
$('query').addEventListener('input',()=>{if(items.length)doBaseline()});
$('examples').replaceChildren(...scenarios.map(([q],i)=>{
 const btn=document.createElement('button');btn.type='button';btn.textContent=(i+1)+'. '+q;
 btn.addEventListener('click',()=>{$('query').value=q;doBaseline();$('query').focus()});return btn;
}));
try{worker=localStorage.getItem(storage)||'https://motorpg-qwen-lookup.prius-842.workers.dev/'}catch{worker='https://motorpg-qwen-lookup.prius-842.workers.dev/'}
$('endpoint').value=worker;
$('connect').addEventListener('click',()=>{const u=safeHttps($('endpoint').value.trim());
 if(!u){status('Нужен HTTPS-адрес Worker.');return}
 worker=u.endsWith('/')?u:u+'/';try{localStorage.setItem(storage,worker)}catch{}
 connect()
});
load().then(connect);
