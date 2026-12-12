'use strict';
const $=id=>document.getElementById(id);
const service='https://motorpg-qwen-lookup.prius-842.workers.dev/web';
const states={ranked:'Qwen выбрал варианты по названиям из источников.',off:'Поиск без Qwen.',
  daily_limit:'На сегодня лимит Qwen исчерпан. Показаны результаты веб-поиска.',
  no_verified_pick:'Qwen не подтвердил название. Проверьте результаты поиска вручную.',
  unavailable:'Qwen временно недоступен. Показаны результаты веб-поиска.',skipped:'Qwen не вызывался.'};
const errors={private_input:'Уберите ссылки, телефон и почту. Достаточно описания обуви.',invalid_query:'Введите от 4 до 180 символов в одной строке.',
  web_limit:'Поисковый лимит на сегодня исчерпан. Он обновится в 03:00 по Москве.',
  sources_offline:'Поисковые сервисы не вернули доступных данных. Попробуйте позднее.',
  not_found:'Новая версия сервиса ещё загружается. Повторите поиск через минуту.',
  not_configured:'Поиск временно выключен.'};
const el=(tag,text='',cls='')=>{const a=document.createElement(tag);a.textContent=text;if(cls)a.className=cls;return a};
function link(url,text,cls=''){
  const u=new URL(url);
  if(u.protocol!=='https:'||u.username||u.password)throw Error('link');
  const a=el('a',text,cls);a.href=u.href;a.rel='noopener noreferrer nofollow';a.target='_blank';return a;
}
// The search is over before these optional, hand-checked outbound links are read.
// This file cannot add, delete or rank any candidate.
async function attachPhotos(rows){
  if(!rows.some(row=>!row.photos?.length))return;
  try{
    const res=await fetch('./verified-photos.json',{credentials:'omit',signal:AbortSignal.timeout(1650)});
    if(!res.ok)return;
    const list=(await res.json()).sources;
    for(const row of rows){
      if(row.photos?.length)continue;
      const url=new URL(row.sourceUrl);
      const entry=list.find(v=>v.page===url.origin+url.pathname);
      if(entry){row.photos=entry.links.slice(0,4);row.checked=true}
    }
  }catch{}
}
function card(v,i){
  const a=el('article'),top=el('div','','top'),host=new URL(v.sourceUrl).hostname.replace(/^www\./,'');
  top.append(el('span','0'+(i+1)+' / '+host,'number'),el('span',v.ai?'QWEN':'ВЕБ','tag'));
  const name=v.brand&&v.model?v.brand+' '+v.model:v.title;
  a.append(top,el('h3',name));
  if(name!==v.title)a.append(el('p',v.title));
  if(v.photos?.length){
    const strip=el('div','','shots');strip.append(el('span','Фото продавца'));
    v.photos.forEach((url,j)=>{const a=link(url,(j+1)+' ↗');a.setAttribute('aria-label','Открыть фото '+(j+1)+' у источника');strip.append(a)});
    a.append(strip);
  }
  if(!v.photos?.length){
    const pics=link('https://yandex.ru/images/search?'+new URLSearchParams({text:name+' motorcycle boots'}),'Искать фото модели ↗','more');
    a.append(pics);
  }
  const action=el('div','','links'),choose=el('button','Это моя','primary');
  choose.type='button';
  choose.addEventListener('click',()=>{
    $('brand').value=v.brand||'';$('model').value=v.model||'';$('sourceName').textContent=v.title;$('choice').showModal();
  });
  action.append(link(v.sourceUrl,v.photos?.length?'К источнику ↗':'Открыть сайт ↗','btn'),choose);a.append(action);
  $('cards').append(a);
}
function status(text,err=false){$('state').setAttribute('role',err?'alert':'status');$('state').textContent=text}
function audit(data){
  if(!data.providers)return;
  $('audit').hidden=false;
  const stat=Object.entries(data.providers).map(([name,val])=>name+' — '+val).join(' · ');
  $('trace').replaceChildren(el('p',stat),el('p','Проверено заголовков — '+data.examined+'. Прошли отбор — '+data.matched+'.'),
    el('p','Каталог Оружейной не участвовал. При нечётком описании дополнительно ищем по разделу мотообуви Bean’s Moto Booth.'),el('p',states[data.ai]||''),el('p',data.photoLookup===undefined?'':Number.isInteger(data.photoLookup)?'Фото от магазина — '+data.photoLookup:'Магазин не передал фото.'));
}
let pending=false;
$('search').addEventListener('submit',async e=>{
  e.preventDefault();if(pending)return;
  const query=$('query').value.trim().replace(/\s+/g,' ');
  if(query.length<4){$('query').focus();return}
  pending=true;
  $('cards').replaceChildren();$('results').hidden=false;$('audit').hidden=true;
  $('heading').textContent='Ищем варианты…';status('Проверяем внешние источники.');
  $('find').disabled=true;$('query').readOnly=true;$('rank').disabled=true;
  const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),35000);
  try{
    const res=await fetch(service,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},signal:ctrl.signal,
      body:JSON.stringify({query,slot:'boots',rank:$('rank').checked})});
    const data=await res.json();
    audit(data);
    if(!res.ok||data.error){
      $('heading').textContent='Поиск не завершён';status(errors[data.error]||'Сервис не ответил. Попробуйте ещё раз.',true);return;
    }
    if(!data.candidates?.length){
      $('heading').textContent='Убедительных совпадений нет';
      status('Уточните надпись или часть модели. Можно написать марку латиницей.');return;
    }
    $('heading').textContent='Возможные совпадения';
    status(states[data.ai]||'Сверьте модель по фотографии на сайте источника.');
    await attachPhotos(data.candidates);
    if(data.candidates.some(c=>c.checked))$('trace').append(el('p','Прямые ссылки на фото проверены вручную и добавлены после поиска.'));
    data.candidates.forEach(card);
  }catch{
    $('heading').textContent='Не удалось получить результаты';
    status('Проверьте соединение и повторите поиск.',true);
  }finally{
    clearTimeout(timeout);$('find').disabled=false;$('query').readOnly=false;$('rank').disabled=false;pending=false;
    if($('results').getBoundingClientRect().top>innerHeight*.53)$('results').scrollIntoView({block:'start'});
  }
});
$('query').addEventListener('input',()=>{if(!pending)$('results').hidden=true});
$('cancel').addEventListener('click',()=>$('choice').close());
$('confirm').addEventListener('submit',e=>{
  e.preventDefault();
  const brand=$('brand').value.trim(),model=$('model').value.trim();
  if(!brand||!model||/[<>\x00-\x1f\x7f]/.test(brand+model)){$('sourceName').textContent='Проверьте марку и модель.';return}
  const p=new URLSearchParams({motorpg:'1',slot:'boots',brand,model});
  $('choice').close();location.assign('../motorpg-kit-8f31/?'+p.toString());
});
