'use strict';
const $ = id => document.getElementById(id);
const cases = [
"китайские мотоботинки на S, название вроде Sailun, модель забыл",
"SULAITE B1 мотокеды",
"SCOYCO MT038WP туристические мотоботы",
"SCOYCO MT038WP-2 водостойкие мотоботинки",
"SCOYCO MT080WP",
"SCOYCO MT069 городская мотообувь",
"MOTOWOLF SH3 мотообувь",
"BENKIA HDF-SH203",
"TCX Street 3 WP",
"Alpinestars SMX-6 V3"
];
const storageKey='motorpg-gemini-pilot-endpoint';
let endpoint='';
try{endpoint=localStorage.getItem(storageKey)||''}catch{}
$('endpoint').value=endpoint;
$('cases').replaceChildren(...cases.map((q,i)=>{
  const btn=document.createElement('button');btn.type='button';btn.textContent=(i+1)+'. '+q;
  btn.addEventListener('click',()=>{$('query').value=q;$('query').focus()});return btn;
}));
const state=(s)=>{$('state').textContent=s};
function safeHttps(value){
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}
 catch{return ''}
}
async function check(){
  $('search').disabled=true;
  if(!endpoint){state('Сначала подключите тестовый Worker.');return}
  try {
    const r=await fetch(endpoint+'health',{mode:'cors'});
    const x=await r.json();
    if(!r.ok||!x.enabled){state('Worker доступен, но онлайн-поиск пока не активирован.');return}
    $('search').disabled=false;state('Онлайн-поиск готов. Лимит: 10 обращений к Gemini в сутки на весь пилот.');
  }catch{state('Worker недоступен. Проверьте адрес и настройки.')}
}
$('save-endpoint').addEventListener('click',async()=>{
 const u=safeHttps($('endpoint').value.trim());
 if(!u){state('Укажите действительный HTTPS-адрес Worker.');return}
 endpoint=u.endsWith('/')?u:u+'/';
 try{localStorage.setItem(storageKey,endpoint)}catch{}
 await check();
});
$('search-form').addEventListener('submit',async e=>{
 e.preventDefault();if($('search').disabled)return;
 const q=$('query').value.trim();if(q.length<4||q.length>180){state('Введите описание от 4 до 180 символов.');return}
 $('search').disabled=true;state('Ищем модели…');$('results-panel').hidden=true;
 try{
  const r=await fetch(endpoint+'search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slot:'boots',query:q})});
  const data=await r.json();
  if(!r.ok){
   const known={daily_limit:'Лимит на сегодня исчерпан.',gemini_quota:'Исчерпана бесплатная квота Gemini.',not_configured:'Сервис ещё не включён.',provider_timeout:'Сервис не ответил.',provider_unavailable:'Провайдер сейчас недоступен.'};
   state(known[data.error]||'Поиск недоступен.');return
  }
  const items=Array.isArray(data.candidates)?data.candidates:[];
  render(items);
  state(items.length?'Проверьте совпадение модели по фотографии на сайте источника.':'Подходящих моделей не найдено. Попробуйте другое описание.');
 }catch{state('Ошибка соединения.')}
 finally{$('search').disabled=false}
});
function render(items){
 const target=$('results');target.replaceChildren();$('results-panel').hidden=false;
 for(const item of items.slice(0,5)){
  const name=String(item.name||'').slice(0,160);
  const url=safeHttps(item.sourceUrl||'');
  const el=document.createElement('article');el.className='card';
  const h=document.createElement('h3');h.textContent=name;el.append(h);
  if(item.note){const p=document.createElement('p');p.textContent=String(item.note).slice(0,180);el.append(p)}
  if(url){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Фото и источник';el.append(a)}
  const hint=document.createElement('small');hint.textContent=item.sourceConfirmed?'Ссылка встречается среди источников поиска.':'Источник требует проверки.';el.append(hint);
  const brand=String(item.brand||'').slice(0,60),model=String(item.model||'').slice(0,90);
  if(brand&&model&&url){
   const b=document.createElement('button');b.type='button';b.textContent='Это моя';
   b.addEventListener('click',()=>{
    const p=new URLSearchParams({motorpg:'1',slot:'boots',brand,model});
    location.href='https://rockyversus.github.io/motorpg-kit-8f31/?'+p.toString();
   });el.append(b);
  }
  target.append(el);
 }
}
check();
