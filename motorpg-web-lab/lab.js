import {availability,searchBoots,messages,sourceStatus} from './search.mjs?v=5';
import {key as canon,normalizeName} from './names.mjs?v=2';
import {imageLinks,productName} from './images.mjs';
const $=id=>document.getElementById(id);
const base='https://motorpg-qwen-lookup.prius-842.workers.dev/';
const bySlot={boots:'05',helmet:'01',jacket:'02',gloves:'03',pants:'04'};
const titleOf=x=>x.brand+' '+x.model;
const el=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e};
function btn(text,click,cls=''){
  const b=el('button',text,cls);b.type='button';b.addEventListener('click',click);return b;
}
function ext(url,text,cls=''){
  const u=new URL(url);
  if(u.protocol!=='https:'||u.username||u.password)throw Error('url');
  const a=el('a',text,cls);a.href=u.href;a.rel='noopener noreferrer nofollow';a.target='_blank';return a;
}
function findImages(name,slot,allModels=false){
  const group=el('div','','image-search');
  group.append(el('span',allModels?'Искать фото по марке '+name:'Искать фото'));
  for(const {engine,query,url} of imageLinks(name,slot)){
    const a=ext(url,engine+' ↗','btn');
    a.title=query;
    a.setAttribute('aria-label',engine+' Картинки · '+query);
    group.append(a);
  }
  return group;
}
const extras=[
 ['helmet','Arai','Quantic','https://whyarai.co.uk/motorbike-range/quantic/'],['helmet','Arai','Tour-X5'],['helmet','SHOEI','XR-1100 Symmetry TC-5','https://sharp.dft.gov.uk/helmets/shoei-xr-1100/'],
 ['gloves','FIVE','RFX1'],['gloves','FIVE','RFX1 EVO'],['gloves','FIVE','RSX'],['gloves','Alpinestars','SP-8 V3','https://www.alpinestars.com/products/sp-8-v3'],
 ['jacket','Alpinestars','T-GP Plus R V4','https://gb.alpinestars.com/collections/moto-jackets/products/t-gp-plus-r-v4-jacket-black-white'],['jacket','REV’IT!','Eclipse 2','https://revitsport.com/products/en-motorcycle-jacket-eclipse-2-sand'],['jacket','LS2','Apex','https://ls2helmets.com/apparel/jackets/apex'],
 ['pants','LS2','MP156 Travel'],['pants','REV’IT!','Sand 4 H2O','https://revitsport.com/products/en-motorcycle-pants-Sand-4-H2O-Black'],['pants','REV’IT!','Philly 3 LF']
].map(([slot,brand,model,sourceUrl])=>({slot,brand,model,sourceUrl}));
const rows=[];
let active,runId=0,showSamples=false;
const featured={boots:['SULAITE B1','SCOYCO MT038WP','TCX Street 3 WP'],gloves:['FIVE RFX1','Alpinestars SP-8 V3'],helmet:['Arai Quantic','Arai Tour-X5'],pants:['REV’IT! Philly 3 LF','REV’IT! Sand 4 H2O'],jacket:['REV’IT! Eclipse 2','Alpinestars T-GP Plus R V4']};
async function read(url){try{const r=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(3200)});if(r.ok)return await r.json()}catch{}return null}
const ready=read('../motorpg-kit-8f31/data/boots.v1.json').then(catalog=>{
  for(const item of catalog?.items||[])rows.push({slot:'boots',brand:item.brand,model:item.model,sourceUrl:item.sources[0].url});
  rows.push(...extras);suggestions();
});
function items(){return rows.filter(x=>x.slot===$('slot').value)}
const spoken={boots:'ти си икс стрит три вп',helmet:'арай квантик',gloves:'файв эр эф икс один',jacket:'ревит эклипс два',pants:'эл эс два мп156 тревел'};
let status='';
function showOption(){
  const boots=$('slot').value==='boots';
  $('optional').hidden=!boots||status!=='ready';
  $('availability').hidden=!boots||!status||status==='ready'||!new URLSearchParams(location.search).has('gemini');
  $('availability').textContent=messages[status]||messages.off;
  if($('optional').hidden)$('gemini').checked=false;
}
function suggestions(){
  showOption();
  $('spoken').textContent='«'+spoken[$('slot').value]+'»';
  $('num').textContent=bySlot[$('slot').value];
  const list=items();
  $('models').replaceChildren();$('examples').replaceChildren();$('directory').open=false;
  $('directory').hidden=!list.length;
  $('directory').querySelector('summary').textContent='Все модели в подборке · '+list.length;
  function run(text){$('query').value=text;$('directory').open=false;$('search').requestSubmit()}
  for(const x of list)$('models').append(btn(titleOf(x),()=>run(titleOf(x)),'pick'));
  const options=$('slot').value==='boots'?['Кажется, Sailun','SULAITE B1','SCOYCO MT038WP','TCX Street 3 WP']:featured[$('slot').value];
  for(const s of options)$('examples').append(btn(s,()=>run(s),'pick'));
}
function local(q){
  const query=canon(q);if(!query)return [];
  const list=items(),exact=list.filter(v=>[titleOf(v),v.model].some(t=>canon(t)===query));
  if(exact.length)return exact;
  const direct=list.filter(v=>canon(v.brand)===query||canon(v.model).startsWith(query)&&query.length>=3&&!/\d/.test(query));
  return direct.slice(0,3);
}
function manual(x={}){
  $('brand').value=x.brand||'';$('model').value=x.model||'';
  $('sourceName').textContent=x.title||'Сохраните своё название, даже если фотографий нет.';
  $('choice').showModal();
}
function transfer(x){
  const params=new URLSearchParams({motorpg:'1',slot:$('slot').value,brand:x.brand,model:x.model});
  location.assign('../motorpg-kit-8f31/?'+params);
}
function choose(x){if($('lightbox').open)$('lightbox').close();if(x.brand&&x.model)transfer(x);else manual(x)}
function action(x){return btn('Это моя вещь',()=>choose(x),'primary select')}
const photoOK=s=>{try{const u=new URL(s);return u.origin==='https://cdn.shopify.com'&&!u.username&&!u.password}catch{return false}};
function source(item){
  const a=ext(item.url,item.seller+' ↗','seller');
  a.setAttribute('aria-label','Открыть товар в магазине '+item.seller);return a;
}
// Compare small thumbnails in browser memory only. A missing CORS header must not hide a product.
function previewURL(src,width){
  const url=new URL(src);url.searchParams.set('width',String(width));return url.href;
}
async function tiny(src){
  try{
    const img=new Image();img.referrerPolicy='no-referrer';img.crossOrigin='anonymous';img.src=previewURL(src,134);
    await img.decode();
    const canvas=document.createElement('canvas');canvas.height=canvas.width=32;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,32,32);
    const scale=32/Math.max(img.naturalWidth,img.naturalHeight);
    const w=scale*img.naturalWidth,h=scale*img.naturalHeight;
    ctx.drawImage(img,(32-w)/2,(32-h)/2,w,h);
    return ctx.getImageData(0,0,32,32).data;
  }catch{return null}
}
function sameView(a,b){
  if(!a||!b)return false;
  let delta=0,changed=0;
  for(let i=0;i<a.length;i+=4){
    const difference=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
    delta+=difference;if(difference>26)changed++;
    if(delta>2600||changed>13)return false;
  }
  return true;
}
async function distinctMedia(urls){
  if(urls.length<2)return urls;
  let timeout;
  const tinyImages=await Promise.race([Promise.all(urls.map(tiny)),new Promise(done=>timeout=setTimeout(()=>done(null),1500))]);
  clearTimeout(timeout);
  if(!tinyImages)return urls;
  return urls.filter((_,i)=>!tinyImages.slice(0,i).some(other=>sameView(tinyImages[i],other)));
}
function viewer(row,item,pics,initial=0,big=false){
  const root=el('div','','viewer'),frame=el('div','','frame'),strip=el('div','','thumbs');
  const name=titleOf(row),image=el('img'),count=el('span','','counter');
  image.alt=name; image.referrerPolicy='no-referrer';image.draggable=false;
  const opener=big?el('div','','photo'):btn('',openLarge,'photo');
  if(!big)opener.setAttribute('aria-label','Увеличить фото '+name);
  opener.append(image);frame.append(opener,count);
  let index=initial;
  function render(to){
    index=(to+pics.length)%pics.length;if(big)$('lightbox').dataset.view=pics[index];image.src=previewURL(pics[index],big?1500:850);
    image.alt=name+' · фото '+(index+1);count.textContent=(index+1)+' / '+pics.length;
    [...strip.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===index)));
  }
  image.onerror=()=>{if(image.src!==pics[index]){image.src=pics[index];return}
    if(pics.length>1){pics.splice(index,1);thumbnails();render(0);if(pics.length===1)frame.querySelectorAll('.arrow').forEach(a=>a.remove());return}
    root.replaceChildren(ext(item.url,'Посмотреть фото у продавца ↗','more'));
    if(!big&&!$('cards').querySelector('.photo'))$('state').textContent='Фото не загрузились. Откройте карточку продавца.';
  };
  function openLarge(){
    const modal=$('lightbox');$('zoomName').textContent=name;
    $('zoomTarget').replaceChildren(viewer(row,item,[...pics],index,true));
    $('zoomActions').replaceChildren(source(item),action(row));
    modal.onclose=()=>{const seen=modal.dataset.view;if(seen&&pics.includes(seen))render(pics.indexOf(seen));delete modal.dataset.view};
    modal.showModal();
  }
  function thumbnails(){
    strip.replaceChildren();strip.hidden=pics.length<2;
    pics.forEach((s,k)=>{
      const b=btn('',()=>render(k));b.setAttribute('aria-label','Фото '+(k+1));
      const t=el('img');t.alt='';t.referrerPolicy='no-referrer';t.src=previewURL(s,134);
      t.onerror=()=>{if(t.src!==s)t.src=s;else b.replaceChildren(el('span',String(k+1)))};
      b.append(t);strip.append(b);
    });
  }
  const step=d=>render(index+d);
  if(pics.length>1){
    for(const d of [-1,1]){
      const b=btn(d<0?'‹':'›',()=>step(d),'arrow '+(d<0?'prev':'next'));
      b.setAttribute('aria-label',d<0?'Предыдущее фото':'Следующее фото');frame.append(b);
    }
    let x=0,y=0;
    frame.addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});
    frame.addEventListener('touchend',e=>{const t=e.changedTouches[0],dx=t.clientX-x;if(Math.abs(dx)>43&&Math.abs(dx)>Math.abs(t.clientY-y)*1.4)step(dx<0?1:-1)},{passive:true});
  }
  if(!big){const z=btn('⤢',openLarge,'expand');z.setAttribute('aria-label','На весь экран');frame.append(z)}
  thumbnails();root.append(frame,strip);render(index);return root;
}
$('exit').onclick=()=>$('lightbox').close();
$('lightbox').addEventListener('close',()=>{$('zoomTarget').replaceChildren();$('zoomActions').replaceChildren()});
document.addEventListener('keydown',e=>{
 if(!['ArrowRight','ArrowLeft'].includes(e.key)||!$('lightbox').open)return;
 $('zoomTarget').querySelector(e.key==='ArrowLeft'?'.prev':'.next')?.click();
});
$('manual').onclick=()=>manual();
$('cancel').onclick=()=>$('choice').close();
$('confirm').onsubmit=e=>{
  e.preventDefault();const brand=$('brand').value.trim(),model=$('model').value.trim();
  if(!brand||!model||/[<>\x00-\x1f\x7f]/.test(brand+model)){$('sourceName').textContent='Проверьте марку и модель.';return}
  transfer({brand,model});
};
async function service(path,payload,signal){
  try{
    const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',signal,body:JSON.stringify(payload)});
    return await r.json();
  }catch{return {error:'network'}}
}
function log(s){$('trace').append(el('p',s))}
function merchantQuery(row,slot,signal){
  return service('photos',{brand:row.brand.replace(/!/g,''),model:row.model,slot},signal);
}
// Only use exact catalog identities or a strict match from the photo service.
// Unverified free text from Gemini is never a visible or transferable item.
async function backupFor(hint,signal){
  const known=items().find(x=>canon(x.brand)===canon(hint.brand)&&canon(x.model)===canon(hint.model));
  if(known)return {...known,corrected:true};
  const res=await merchantQuery(hint,'boots',signal);
  const listing=res.listing;
  if(!listing?.photos?.some(photoOK)||!listing.url?.startsWith('https://'))return null;
  return {...hint,listing,stats:res.stats,sourceUrl:listing.url,corrected:true};
}
async function card(row,slot,id,signal,brandSearch){
  const name=row.brand&&row.model?titleOf(row):row.title;
  const node=el('article'),text=el('div','','copy'),head=el('h3',name),preview=el('div','','preview');
  const note=el('p','Ищем фотографии у продавцов…','wait');
  preview.append(note);text.append(head);node.append(preview,text);$('cards').append(node);
  if(row.corrected&&row.sourceUrl)text.append(ext(row.sourceUrl,'Источник названия ↗','more'));
  const answer=row.listing?row:row.brand&&row.model?await merchantQuery(row,slot,signal):{};
  if(id!==runId)return;
  if(answer.stats)log(name+' · '+Object.entries(answer.stats).map(([k,v])=>k+' — '+v).join(' · '));
  const item=answer.listing,available=(item?.photos||[]).filter(photoOK);
  const urls=await distinctMedia(available);
  if(id!==runId)return;
  if(urls.length<available.length)log(name+' · повторяющихся кадров скрыто — '+(available.length-urls.length)+'.');
  const controls=el('div','','links');
  if(urls.length){
    preview.replaceChildren(viewer(row,item,urls));
    text.append(el('p',item.title,'shop-title'),source(item));node.classList.add('has-pics');
    controls.append(action(row));
  }else{
    preview.remove();node.classList.add('without');
    const note=answer.error==='photo_limit'?'На сегодня лимит поиска фото исчерпан. Обновление в 03:00 по Москве.':
      answer.error==='network'?'Сервис фотографий не ответил.':'Фотографии точной модели не получены.';
    text.append(el('p',note));
    if(row.sourceUrl&&!row.corrected)text.append(ext(row.sourceUrl,'Посмотреть у источника ↗','more'));
    if(row.sourceUrl&&row.brand&&row.model){
      const direct=await read('./verified-photos.json');
      if(id!==runId)return;
      const entry=direct?.sources?.find(x=>x.page.split('?')[0]===row.sourceUrl.split('?')[0]);
      if(entry){const links=el('div','','shots');links.append(el('span','У продавца'));entry.links.filter(photoOK).forEach((u,i)=>links.append(ext(u,(i+1)+' ↗')));text.append(links);log('Для этого товара есть прямые ссылки, проверенные вручную.')}
    }
    if(!row.typed)controls.append(action(row));else controls.append(btn('Ввести вручную',()=>manual(row)));
    if(!brandSearch)text.append(findImages(name,slot));
  }
  if(row.brand&&row.model&&(!row.typed||urls.length))controls.append(btn('Уточнить название',()=>manual(row),'plain'));
  text.append(controls);return Boolean(urls.length);
}
function clear(){
  active?.abort();runId++;$('results').hidden=true;$('find').disabled=false;$('cards').replaceChildren();
}
$('edit').onclick=()=>{$('query').focus();$('query').select()};
$('query').oninput=clear;
$('gemini').onchange=clear;
$('slot').onchange=()=>{clear();$('query').value='';suggestions()};
$('search').onsubmit=async e=>{
  e.preventDefault();clear();
  const raw=$('query').value.trim(),q=normalizeName(productName(raw)||raw),slot=$('slot').value,id=runId,samples=showSamples;
  showSamples=false;
  const ctrl=active=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),35000);
  $('results').hidden=false;$('trace').replaceChildren();$('audit').open=false;
  $('heading').textContent='Ищем варианты…';$('find').disabled=true;
  const state=$('state');state.textContent='Подбираем модели по названию.';let list=[];
  try{
    if((!raw&&!samples)||/https?:|www\.|@|(?:\d[ .()+-]*){7}|[a-z0-9_-]{24}|(?:телефон|адрес|паспорт|почта|улица|зовут|логин|пароль)/i.test(raw)){state.textContent='Укажите только название или описание без личных данных.';return}
    await ready;if(id!==runId)return;
    if(raw!==q)log('По вариантам написания — '+q+'.');
    list=samples?featured[slot].map(n=>items().find(x=>titleOf(x)===n)).filter(Boolean):local(q);
    let reason=samples?'Для начала — несколько моделей из подборки.':'';
    if(list.length){
      log('Названия из проверенной подборки Оружейной. Фотографии запрашиваются отдельно.');
      if($('gemini').checked)log('Нашли в подборке. Запрос в Gemini не отправлялся.');
    }
    else if(slot==='boots'&&q.length>=4){
      const consent=status==='ready'&&$('gemini').checked;
      if(consent)state.textContent='Проверяем название с Gemini и ищем источники…';
      const data=await searchBoots(raw,q,consent,ctrl.signal,hint=>id===runId?backupFor(hint,ctrl.signal):null);
      if(id!==runId)return;
      list=data.candidates||[];
      const exact=list.find(x=>x.brand&&x.model&&canon(titleOf(x))===canon(q));
      if(exact)list=[exact];
      log('Веб-поиск Parallel. Проверено записей — '+(data.examined||0)+'.');
      if(consent){
        reason=messages[data.gemini]||messages.unavailable;
        log(reason);
      }
      if(data.error){
        const why=sourceStatus(data);
        log(why);if(!list.length)reason=why;
      }
      if(!list.length&&/sailun|сайлун|саилун/i.test(q)){
        list=items().filter(x=>['SULAITE B1','SCOYCO MT069'].includes(titleOf(x)));
        reason+=' Возможные варианты из подборки на букву S.';
      }
    }
    if(!list.length){
      const parts=/^[a-z0-9.+’'!&() -]+$/i.test(q)?q.split(/\s+/):[];
      if(parts.length>=2&&/^[A-Za-z0-9]/.test(parts[0]))list=[{brand:parts[0],model:parts.slice(1).join(' '),typed:true}];
    }
    // Do not narrow a brand-only query to the first suggestion from the catalog.
    const brandSearch=!samples&&list.find(x=>x.brand&&canon(x.brand)===canon(q))?.brand;
    if(brandSearch)$('cards').append(findImages(brandSearch,slot,true));
    if(!list.length){
      if(/^[a-z][a-z0-9.’'!&+-]{1,39}$/i.test(q))$('cards').append(findImages(q,slot));
      state.textContent=(reason+' Укажите марку и модель или выберите вариант из подборки.').trim();return
    }
    if(q!==raw&&!list.some(x=>x.corrected))reason=('Ищем «'+q+'». '+reason).trim();
    $('heading').textContent='Сверьте модель';state.textContent=reason||'Проверяем фотографии…';
    log('Для каждого источника указаны количество товаров, совпадений и снимков. Отдельный запрос к карточке отмечен стрелкой.');
    // Limit concurrent catalog traffic. Always render the first item before the next group.
    const queue=list.slice(0,3);
    const work=queue.slice(0,2).map(x=>card(x,slot,id,ctrl.signal,brandSearch));
    if(!samples)$('results').scrollIntoView({block:'start'});
    if(queue.length===3){
      await Promise.race(work);
      if(id!==runId)return;
      work.push(card(queue[2],slot,id,ctrl.signal,brandSearch));
    }
    const ok=await Promise.all(work);
    if(id!==runId)return;
    const count=ok.filter(Boolean).length;
    if(count)for(const x of [...$('cards').querySelectorAll('article.without')])$('cards').append(x);
    state.textContent=(reason+' '+(count?'Нажмите на фото, чтобы рассмотреть крупнее.':'Можно сверить вещь у источника или ввести своё название.')).trim();
  }catch{if(id===runId)state.textContent='Не удалось получить фото. Попробуйте уточнить название.'}
  finally{clearTimeout(timeout);if(id===runId){$('find').disabled=false;if(!list.length)$('heading').textContent='Уточните запрос'}}
};
const entry=new URLSearchParams(location.search);
if(Object.hasOwn(bySlot,entry.get('slot'))){
 $('slot').value=entry.get('slot');
 $('query').value=(new URLSearchParams(location.hash.slice(1)).get('q')||'').slice(0,135);
 if(location.hash)history.replaceState(null,'',location.pathname+location.search);
}
else $('query').value='Кажется, Sailun';
$('gemini').checked=false;
availability().then(value=>{status=value;showOption()});
try{
 const saved=JSON.parse(sessionStorage.getItem('kit-photo-request')||'null');
 sessionStorage.removeItem('kit-photo-request');
 if(saved&&entry.get('slot')===saved.slot&&saved.q===$('query').value&&Date.now()-saved.time<30000){
  showSamples=!saved.q;
  const form=$('search');
  form.noValidate=true;form.requestSubmit();form.noValidate=false;
 }
}catch{}
