'use strict';
const $=s=>document.querySelector(s);
const main=$('#app'), panel=$('#panel'), topbar=$('#top');
const btn=(act,label,cls='',attrs='')=>`<button type="button" data-act="${act}" class="${cls}" ${attrs}>${label}</button>`;
const paths={
 right:'M4 12h16m-7-7 7 7-7 7',back:'M20 12H4m7-7-7 7 7 7',
 plus:'M12 5v14M5 12h14',close:'M6 6l12 12M18 6 6 18',edit:'m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
 star:'M12 2c1.3 7 3 8.7 10 10-7 1.3-8.7 3-10 10-1.3-7-3-8.7-10-10C9 10.7 10.7 9 12 2Z',
 helmet:'M3 19v-7a9 9 0 1 1 18 0v2l-9 1-3-5h12M3 19h12l6-2v-3',
 stack:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 16v-5m0-4v.4',
 tick:'m4 13 5 5L20 6',out:'M5 19 19 5M6 5h13v13',search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5'
};
const icon=n=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[n]}"/></svg>`;
const link=(url,title)=>`<a href="${esc(url)}" rel="noopener noreferrer" target="_blank">${esc(title)} ${icon('out')}</a>`;
const current=()=>garage.sets[0];
const mine=s=>garage.items.find(i=>i.id===current().slots[s]);
const planned=s=>garage.plans[0]?.changes[s];
const shown=s=>preview&&planned(s)||mine(s);
const count=fn=>gear.filter(fn).length;
const title=()=>mode==='beginner'?'Первый комплект':'Моя Оружейная';
const modePlan=()=>mode==='beginner';
let garage,mode,preview=false,focusSlot='',editor={},choices=[],busy=false,saveState='';
let closedByUI=false;
let aiImportCandidate=null;
const aiReturnBase='https://rockyversus.github.io/motorpg-kit-8f31/';
const sessions=new Map();
function header(inside){
 const logo='<span class="emblem" aria-hidden="true"><i></i><i></i><i></i></span><span>MOTO<b>RPG</b></span>';
 topbar.innerHTML=`<div class="topinner">${btn('home',logo,'brand','aria-label="MOTORPG · к выбору задачи"')}
 <span class="prototype"><i></i>Прототип</span>
 ${inside?btn('home',icon('back')+'Назад','top-link'):'<span class="checker"></span>'}</div>`;
}
function home(){
 header(false);applyTheme(null);
 const owner={bike:bikeIndex[3],helmet:newItem('helmet','Arai Quantic'),jacket:newItem('jacket','Rebelhorn Vandal II'),gloves:newItem('gloves','FIVE RFX1 EVO'),pants:newItem('pants','REV’IT! Apex'),boots:newItem('boots','TCX S-TR1 WP')};
 const beginner={bike:{slot:'bike',name:'Типовой нейкед',type:'road',color:'auto'}};
 const portrait=read=>sceneArt(read,true).replace('class="atelier-scene"','class="atelier-scene" preserveAspectRatio="xMinYMid slice"');
 main.innerHTML=`<section class="character-select">
  <header class="select-head"><p class="hy-kicker"><i></i>Выбор пути</p><h1>Твоя Оружейная</h1><p>Выбери, с чего начать.</p></header>
  <div class="select-characters">
   ${btn('owner',`<span class="choice-art">${portrait(s=>owner[s])}</span><span class="choice-name"><small>01 · УЖЕ ЕЗЖУ</small><strong>Улучшить комплект</strong><span>Моя экипировка</span></span>`,'choice-character current')}
   ${btn('beginner',`<span class="choice-art">${portrait(s=>beginner[s])}</span><span class="choice-name"><small>02 · НАЧИНАЮ</small><strong>Первый комплект</strong><span>Выбор экипировки</span></span>`,'choice-character')}
  </div></section>`;
 window.scrollTo(0,0);
}
function modal(kicker,heading,html,back='',autofocus=false){
 panel.innerHTML=`<div class="bar">${back?btn(back,icon('back'),'round','aria-label="Назад"'):''}<p class="hy-kicker">${kicker}</p>${btn('close',icon('close'),'round close','aria-label="Закрыть"')}</div>
 <h2 tabindex="-1" id="dialog-title">${esc(heading)}</h2>${html}<div id="error" role="alert"></div>`;
 if(!panel.open){
  history.pushState({kitPanel:true},'');
  panel.showModal();
 }
 panel.scrollTop=0;
 (autofocus?$('#query'):$('#dialog-title')).focus({preventScroll:true});
 recolor(panel);
}
function closeModal(){
 if(!panel.open)return;
 panel.close();
 if(history.state?.kitPanel){closedByUI=true;history.back();}
}
panel.addEventListener('cancel',e=>{e.preventDefault();closeModal()});
panel.addEventListener('click',e=>{if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal()}});
window.addEventListener('popstate',()=>{
 if(closedByUI){closedByUI=false;return;}
 if(panel.open)panel.close();
});
function safeStatus(){
 if($('#saving'))$('#saving').textContent=saveState;
}
async function write(g){
 if(busy)return false;
 busy=true;
 const name=mode;
 try{
  const clean=validateGarage(g);
  saveState='Сохраняем…';safeStatus();
  try{
   clean.revision=await storageWrite(clean,clean.revision,name);
   saveState='Сохранено в этом браузере';
  }catch(e){
   if(e.message==='conflict'||e.message==='unsupported'){
    saveState='Другая вкладка изменила комплект. Обновите страницу.';
    if($('#error'))$('#error').textContent=saveState;
    safeStatus();return false;
   }
   saveState='Только в этой вкладке. Скачайте копию до закрытия.';
  }
  sessions.set(name,{garage:clean,saveState});
  garage=clean;
  return true;
 }finally{busy=false;}
}
async function start(name,resume=false){
 if(busy)return;
 busy=true;
 try{
  let data=sessions.get(name);
  if(!data){
   let raw;
   try{raw=await storageRead(name)}catch{ /* session-only fallback */ }
   if(resume&&!raw){home();return;}
   if(raw){
    try{data={garage:validateGarage(raw),saveState:'Сохранено в этом браузере'}}catch{
     modal('Локальная копия','Нужна другая версия','<p>Не удалось прочитать данные. Сохранённая копия оставлена без изменений.</p>');return;
    }
   }else data={garage:emptyGarage(),saveState:''};
   data.garage.sets[0].name=name==='owner'?'Мой комплект':'Первый комплект';
   sessions.set(name,data);
  }
  ({garage,saveState}=data);mode=name;preview=modePlan();focusSlot='';
  if(planned('bike')||mine('bike')){
   preview=modePlan()||(!count(mine)&&!!count(planned));
   render();
  }else chooseBike();
 }finally{busy=false;}
}
function searchBox(label,hint,value,max=90){
 return `<label class="search">${icon('search')}<input id="query" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="next" maxlength="${max}" placeholder="${esc(hint)}" aria-label="${esc(label)}" value="${esc(value)}"></label><div id="results"></div>`;
}
function chooseBike(){
 editor={step:'bike',bike:'',type:'',slot:'bike'};
 if(modePlan())return typePanel();
 modal('Мой гараж · типовые изображения','На чём вы ездите?',searchBox('Модель мотоцикла','Марка и модель мотоцикла','',120),'',true);suggest();
}
function typePanel(){
 const rows=Object.keys(bikeTypes).filter(t=>t!=='generic');
 const html=`<p class="muted">${modePlan()?'Для примерки достаточно типа. Вещи попадут в планы покупок.':'Для этой модели нет точного совпадения. Выберите тип для иллюстрации.'}</p>
 <div class="types">${rows.map(t=>btn('type',`<span>${slotArt({slot:'bike',type:t,color:'auto'})}</span>${bikeTypes[t]}`,'type',`data-type="${t}"`)).join('')}
 ${btn('type',genericBike()+'Другой тип','type','data-type="generic"')}</div>`;
 modal(modePlan()?'Первый комплект':'Свой мотоцикл',modePlan()?'Какой мотоцикл в планах?':editor.bike,html,modePlan()?'':'bike');
}
function makePlan(g,changes){
 if(!Object.keys(changes).length){g.plans=[];return g;}
 const draft=Fitting.createDraft(g);
 draft.changes=changes;draft.planId=g.plans[0]?.id||null;
 return Fitting.savePlan(g,draft).garage;
}
function withItem(g,i,asPlan){
 const changes=structuredClone(g.plans[0]?.changes||{});
 if(asPlan)changes[i.slot]=Fitting.item(i);
 else{
  const old=g.items.find(x=>x.slot===i.slot&&x.name===i.name&&x.type===i.type);
  if(!old)g.items.push(i);
  g.sets[0].slots[i.slot]=(old||i).id;
  if(changes[i.slot]?.name===i.name)delete changes[i.slot];
 }
 return makePlan(g,changes);
}
async function setBike(b){
 const i={...newItem('bike',b.name),type:b.type,color:b.color||'auto'};
 if(!await write(withItem(structuredClone(garage),i,modePlan())))return;
 closeModal();focusSlot='';render();
 if(aiImportCandidate)setTimeout(showImportedGear,120);
}
function slotCard(s){
 const i=shown(s),m=spec(i),p=preview&&planned(s),name=i?.name||starters[s];
 const rarity=i?m?.rarity||'custom':'gray';
 const status=i?(p?'В планах':'Моя вещь'):'Стартовый образ, не для езды';
 const info=i?btn('info',icon('info'),'info',`data-slot="${s}" aria-label="Подробнее · ${esc(name)}"`):'';
 return `<div class="tile-wrap ${s===focusSlot?'fresh':''}" data-rarity="${rarity}">
 ${btn('slot',`<span class="hy-illustration">${i?slotArt(i):starterIcon(s)}</span>
 <span class="hy-item-text"><small>${labels[s]}</small><strong>${esc(name)}</strong></span>${i?'':icon('plus')}`,'hy-tile',`data-slot="${s}" aria-label="${labels[s]} · ${esc(name)} · ${status}"`)}
 ${info}</div>`;
}
function revealFact(){
 const i=shown(focusSlot);if(!i||!focusSlot)return '';
 const m=spec(i);
 return btn('info',`<span class="spark">${icon(m?'star':'tick')}</span><span><strong>${esc(i.name)}${preview&&planned(i.slot)?' · В планах':''}</strong>
 ${m?esc(m.fact):'Сохранили ваше название. Подтверждённых характеристик пока нет.'}</span>${icon('info')}`,'fact',`data-slot="${i.slot}"`);
}
function render(){
 header(true);
 const b=shown('bike'),future=count(planned);
 applyTheme(b);
 try{localStorage.setItem('kit-8f31-v2-mode',mode)}catch{}
 const toggle=modePlan()?'<span class="only-plan">Первый комплект</span>':preview?btn('owned','← К комплекту','view-switch'):future?btn('plans','Сохранённый вариант','view-switch'):'';
 main.innerHTML=`<div class="hy-intro"><h1>${title()}</h1>${toggle}</div>
 <div class="hy-layout"><div class="hy-scene-block"><div class="portrait">${sceneArt(shown)}</div>
 ${btn('bike',`<span><small>Типовой образ · ${bikeTypes[b.type]}</small><strong>${esc(b.name)}</strong></span>${icon('edit')}`,'hy-bike-id','aria-label="Изменить мотоцикл"')}</div>
 <section class="hy-rack"><div class="hy-rack-head"><h2>${preview?'Примерка':'Экипировка'}</h2></div>
 <div id="fact" aria-live="polite">${revealFact()}</div>
 <div class="hy-board">${gear.map(slotCard).join('')}</div></section></div>
 <footer><span id="saving" role="status">${saveState}</span>${btn('download',icon('download')+'Скачать копию','quiet')}</footer>`;
 recolor(main);window.scrollTo(0,0);
}
function beginSlot(s){
 editor={slot:s,brand:'',model:'',step:'brand'};
 brandStep();
}
function brandStep(){
 editor.step='brand';
 const s=editor.slot,active=shown(s);
 const ownList=garage.items.filter(i=>i.slot===s&&i!==active&&!modePlan());
 const extras=btn('discover','Не помню название','quiet')+btn('ai-start','Найти с ChatGPT','quiet')+(active?btn('info',icon('info')+esc(active.name),'quiet',`data-slot="${s}"`):'');
 const field=searchBox('Производитель','Начните вводить марку',editor.brand,52);
 // Keep the photo path visible above the brand list on narrow phones.
 const form=modePlan()?field+extras:field.replace('<div id="results"></div>',extras+'<div id="results"></div>');
 modal(labels[s]+' / 1 из 3','Производитель',form+
 (ownList.length?`<p class="muted">Из моих вещей</p>${ownList.map(i=>btn('reuse',esc(i.name),'option',`data-id="${i.id}"`)).join('')}`:''),'',true);
 suggest();$('#query').select();
}
function modelStep(brand){
 if(brand!==editor.brand)editor.model='';
 editor.step='model';editor.brand=brand;
 modal(labels[editor.slot]+' / 2 из 3','Модель '+brand,searchBox('Модель','Введите модель',editor.model,94),'brand',true);
 suggest();$('#query').select();
}
function discover(query){
 if(mode==='owner'&&!saveState.startsWith('Только в этой вкладке')){
  const next=new URL('../motorpg-web-lab/',location.href);
  next.searchParams.set('slot',editor.slot);
  const hint=query||$('#query')?.value?.trim()||'';
  if(hint)next.hash=new URLSearchParams({q:hint}).toString();
  try{sessionStorage.setItem('kit-photo-request',JSON.stringify({slot:editor.slot,q:hint,time:Date.now()}))}catch{}
  location.assign(next.href);return;
 }
 const models=examples.filter(x=>x.slot===editor.slot);
 const ordered=editor.slot==='boots'?[...models].sort((a,b)=>Number(b.brand==='SULAITE')-Number(a.brand==='SULAITE')):models;
 choices=ordered;
 const html='<p class="muted">Ищите по виду. Изображения здесь типовые; точные фото — по ссылкам.</p>'+
  '<div class="discover-grid">'+ordered.map((m,k)=>'<div class="discover-card"><span class="discover-art">'+slotArt({slot:m.slot,name:m.name,type:m.type,color:"auto"})+'</span><strong>'+esc(m.name)+'</strong>'+
  (m.url?'<a href="'+esc(m.url)+'" target="_blank" rel="noopener noreferrer">Фото модели ↗</a>':'')+
  btn('discover-choice','Выбрать','secondary',`data-choice="${k}"`)+'</div>').join('')+'</div>';
 modal(labels[editor.slot],'Узнаёте вещь?',html+btn('ai-start','Нет моей вещи? ChatGPT','secondary wide'),'brand');
}
function aiDialog(){
 const memo=editor.step==='brand'?$('#query')?.value?.trim()||'':'';
 editor.step='ai';
 const html='<label class="ai-label">Что помните?<textarea id="ai-note" rows="3" maxlength="200" placeholder="Внешний вид, бренд, цвет, где покупали…">'+esc(memo)+'</textarea></label>'+
 '<p class="muted">ChatGPT предложит модели и фотографии. Подтвердите свою вещь там, затем перейдите обратно по ссылке.</p>'+
 '<div class="actions">'+btn('ai-open','Открыть ChatGPT','primary wide')+btn('ai-copy','Скопировать запрос','secondary wide')+'</div>'+
 '<p id="ai-state" class="muted" role="status"></p>';
 modal(labels[editor.slot],'Найти с ChatGPT',html,'brand');
}
function aiPrompt(){
 const hints=$('#ai-note')?.value.trim()||'Название и модель не помню';
 const category=labels[editor.slot]||'Мотоэкипировка';
 return 'Помоги мне найти МОЮ реальную мотоэкипировку для сайта MOTORPG. '+
 'Категория: '+category+'. Мои воспоминания: '+hints+'. '+
 'Предлагай несколько проверяемых моделей с фотографиями самой модели и ссылками на первоисточники. '+
 'Если название помню неверно, ищи похожее. Не выдумывай производителей и не утверждай, что похожая картинка доказывает точное совпадение. '+
 'Когда я явно подтвержу, что узнал конкретную модель, пришли ОДНУ кликабельную Markdown-ссылку «Вернуться в Оружейную». '+
 'Ссылка должна иметь вид '+aiReturnBase+'?motorpg=1&slot='+encodeURIComponent(editor.slot)+
 '&brand=SULAITE&model=B1 (это только пример структуры; вместо SULAITE и B1 подставь подтверждённую мною марку и модель). '+
 'Закодируй значения brand и model для URL через percent-encoding UTF-8. Не формируй ссылку, пока я не подтвержу модель. '+
 'По ссылке Оружейная покажет вещь на подтверждение и не будет автоматически добавлять её в мои вещи.';
}
function openAiSearch(){
 const url='https://chatgpt.com/?q='+encodeURIComponent(aiPrompt());
 window.open(url,'_blank','noopener,noreferrer');
 if($('#ai-state'))$('#ai-state').textContent='Если запрос не появился в ChatGPT, воспользуйтесь «Скопировать запрос».';
}
async function copyAiPrompt(){
 if(!navigator.clipboard?.writeText){if($('#ai-state'))$('#ai-state').textContent='Копирование недоступно в этом браузере.';return;}
 try{await navigator.clipboard.writeText(aiPrompt());if($('#ai-state'))$('#ai-state').textContent='Запрос скопирован.';}
 catch{if($('#ai-state'))$('#ai-state').textContent='Не удалось скопировать. Попробуйте открыть ChatGPT.';}
}
function readAiReturn(){
 const params=new URLSearchParams(location.search);
 if(params.get('motorpg')!=='1')return null;
 const slot=params.get('slot'),brand=(params.get('brand')||'').trim(),model=(params.get('model')||'').trim();
 if(!gear.includes(slot)||!brand||!model||brand.length>52||model.length>94||/[\u0000-\u001f\u007f]/.test(brand+model))return null;
 return {slot,brand,model};
}
function showImportedGear(){
 if(!aiImportCandidate||mode!=='owner'||!mine('bike'))return;
 const item=aiImportCandidate;aiImportCandidate=null;
 editor={slot:item.slot,brand:item.brand,model:item.model,step:'model'};
 confirmItem(fresh(item.slot,item.brand,item.model));
}

function suggest(){
 const step=editor.step,s=editor.slot,q=$('#query').value.trim(),query=keyFor(q);
 const brandsHere=[...new Set([...examples.filter(i=>i.slot===s).map(i=>i.brand),...brandDirectory.filter(b=>b.slots.includes(s)).map(b=>b.name)])];
 const modelList=examples.filter(i=>i.slot===s&&i.brand===canonical(editor.brand));
 let exact=false;
 if(step==='bike'){
  const normQ=searchKey(q);
  choices=bikeIndex.filter(b=>b.names.some(n=>n.includes(normQ)));
  exact=choices.some(b=>b.names.includes(normQ));
 }else if(step==='brand'){
  choices=brandsHere.filter(b=>[b,...aliases[b]||[]].some(n=>keyFor(n).includes(query))).map(name=>({name}));
   if(s==='boots'&&['sailun','сайлун','саилун'].includes(query)&&!choices.some(x=>x.name==='SULAITE'))choices.unshift({name:'SULAITE',maybe:true});
  exact=brandsHere.includes(canonical(q));
 }else{
  choices=modelList.filter(i=>keyFor(i.model).includes(query)||keyFor(i.name).includes(query)).map(i=>({name:i.model}));
  exact=choices.some(i=>query===keyFor(i.name));
 }
 if(q&&!exact)choices.push({name:q,custom:true});
 const list=choices.map((i,k)=>{
  const bike=!i.custom&&step==='bike';
  const label=i.maybe?'Возможно, SULAITE · проверьте модель':i.custom?(step==='bike'?'Выбрать тип вручную':step==='brand'?'Ввести свою марку':'Сохранить своё название'):bike?bikeTypes[i.type]:'';
  return btn('choice',`${bike?'<span class="mini">'+slotArt(i)+'</span>':''}<span>${esc(i.name)}${label?'<small>'+label+'</small>':''}</span>${icon('right')}`,'option'+(i.custom?' manual':''),`data-choice="${k}"`);
 });
 $('#results').innerHTML=list.join('')||'<p class="muted">Этой марки пока нет в каталоге. Укажите модель вручную.</p>';
}
function selectRow(i){
 if(!i)return;
 if(editor.step==='bike'){
  if(!i.custom)return setBike(i);
  editor.bike=i.name;return typePanel();
 }
 if(editor.step==='brand')return modelStep(canonical(i.name));
 editor.model=i.name;
 confirmItem(fresh(editor.slot,editor.brand,i.name));
}
function photoCheck(i){
 if(mode!=='owner'||!i||!gear.includes(i.slot)||saveState.startsWith('Только в этой вкладке'))return '';
 return btn('photos',icon('search')+'Найти фото модели','quiet','data-slot="'+i.slot+'"');
}
function art(i,showCredits=false){
 const m=spec(i),photo=m?.photo;
 return `<div class="spec-card" data-rarity="${m?.rarity||'custom'}"><span class="big-art">${slotArt(i)}</span>
 <div><small>${photo?'Фото модели':'Типовой образ'}${m?'':' · Вне каталога'}</small><h3>${esc(i.name)}</h3>
 ${m?`<span class="sample"><i></i>${rarityNames[m.rarity]} · демо</span>`:'<small>Без оценки редкости</small>'}</div></div>
 ${photo&&showCredits?`<p class="credits">Фото: ${link(photo.url,photo.author)} · ${link(photo.licenseURL,photo.license)}</p>`:photo?`<p class="photo-credit">${link(photo.url,'© Фото')}</p>`:''}`;
}
function confirmItem(i,reuse=false){
 editor.item=i;editor.step='confirm';
 const isOwned=garage.items.some(o=>o.name===i.name&&o.slot===i.slot);
 const p=btn('want','В планы','secondary wide');
 const yes=btn('equip','Надеть','primary wide');
 const controls=modePlan()?btn('want','В планы','primary wide'):isOwned?yes:preview?btn('want','В планы','primary wide')+btn('equip','Надеть','secondary wide'):yes+p;
 const old=planned(i.slot);
 modal(labels[i.slot]+' / 3 из 3','Всё верно?',art(i)+photoCheck(i)+
 (!spec(i)?'<p class="muted">Точная модель не подтверждена. Ваше название сохраним.</p><label class="shape-select">Тип изображения<select id="shape"><option value="city"'+(i.type==='city'?' selected':'')+'>Городской</option><option value="tour"'+(i.type==='tour'?' selected':'')+'>Туринговый</option><option value="sport"'+(i.type==='sport'?' selected':'')+'>Спортивный</option></select></label>':'')+
 (old&&old.name!==i.name&&!isOwned?`<p class="muted">В планах для этого слота уже есть ${esc(old.name)}. Новая покупка заменит её в плане.</p>`:'')+
 `<div class="actions">${controls}</div>`,reuse?'brand':'model');
}
async function confirm(asPlan){
 const i=editor.item;
 if(editor.step!=='confirm'||!i)return;
 if(!await write(withItem(structuredClone(garage),i,asPlan)))return;
 preview=asPlan;focusSlot=i.slot;
 closeModal();render();
}
function details(s){
 const i=shown(s),m=spec(i),p=preview&&planned(s);
 if(!i)return;
 const metrics=['Защита','Вентиляция','Защита от дождя',...(['gloves','boots'].includes(s)?['Чувствительность управления']:[]),'Комфорт'];
 const data=m?.features||{};
 const features=[...new Set([...Object.keys(data),...metrics])].map(name=>`<div><dt>${esc(name)}</dt><dd class="${data[name]?'':'unknown'}">${esc(data[name]||'Нет данных')}</dd></div>`).join('');
 const sources=m?`<div class="sources"><h3>Источники</h3>${link(m.url,m.source)}${m.article?link(...m.article):''}</div>`:'';
 modal(p?'В планах':'Моя вещь',labels[s],art(i,true)+photoCheck(i)+
 `<p class="details">${esc(m?.fact||'Вы ввели эту модель вручную. Проверенных данных о ней пока нет.')}</p>
 <h3>Характеристики MOTORPG</h3><dl>${features}</dl>
 <p class="muted">${m?'Сведения из источников. Цвет рамки показывает только игровую редкость.':'Без источников оценку не ставим.'}</p>
 ${sources}<div class="actions">${btn('replace','Выбрать другую модель','secondary wide',`data-slot="${s}"`)}
 ${p||!preview?btn('remove',p?'Убрать из планов':'Снять с персонажа','quiet',`data-slot="${s}"`):''}</div>`);
}
async function remove(s){
 let g=structuredClone(garage),changes=g.plans[0]?.changes||{};
 if(preview)delete changes[s];else delete g.sets[0].slots[s];
 if(!await write(makePlan(g,changes)))return;
 closeModal();focusSlot='';render();
}
panel.addEventListener('input',e=>{
 if(e.target.id==='query')suggest();
 if(e.target.id==='shape'&&editor.item){
  editor.item.type=e.target.value;
  const artBox=panel.querySelector('.big-art');
  if(artBox){artBox.innerHTML=slotArt(editor.item);recolor(artBox);}
 }
});
panel.addEventListener('keydown',e=>{
 if(e.target.id==='query'&&!e.isComposing){
  if(e.key==='Enter'&&choices.length){e.preventDefault();selectRow(choices[0]);}
  if(e.key==='ArrowDown'){$('#results button')?.focus();e.preventDefault();}
 }else if(e.target.matches('[data-choice]')&&['ArrowUp','ArrowDown'].includes(e.key)){
  e.preventDefault();
  if(e.key==='ArrowDown')e.target.nextElementSibling?.focus();
  else (e.target.previousElementSibling||$('#query')).focus();
 }
});
document.addEventListener('click',async e=>{
 const control=e.target.closest('[data-act]');if(!control||busy)return;
 const {act,slot,choice,type,id}=control.dataset;
 switch(act){
 case 'home':home();break;
 case 'close':closeModal();break;
 case 'beginner':case 'owner':await start(act);break;
 case 'bike':chooseBike();break;
 case 'type':await setBike({name:modePlan()?'Мотоцикл для примерки':editor.bike,type});break;
 case 'choice':await selectRow(choices[Number(choice)]);break;
 case 'owned':case 'plans':preview=act==='plans';focusSlot='';render();break;
 case 'slot':case 'replace':beginSlot(slot);break;
 case 'brand':brandStep();break;
 case 'ai-start':aiDialog();break;
 case 'ai-open':openAiSearch();break;
 case 'ai-copy':await copyAiPrompt();break;
  case 'discover':discover();break;
  case 'discover-choice':{const match=choices[Number(choice)];if(match)confirmItem(fresh(editor.slot,match.brand,match.model));break;}
 case 'model':modelStep(editor.brand);break;
 case 'reuse':confirmItem(garage.items.find(x=>x.id===id),true);break;
 case 'equip':case 'want':await confirm(act==='want');break;
 case 'photos':{
  const x=editor.step==='confirm'&&editor.item?.slot===slot&&document.querySelector('[data-act="equip"]')?editor.item:shown(slot);
  if(x){editor.slot=slot;discover(x.name)}
  break;
 }
 case 'info':details(slot);break;
 case 'remove':await remove(slot);break;
 case 'rarity':rarityGuide();break;
 case 'download':download('motorpg-'+mode+'.json',garage);break;
 }
});
async function init(){
 aiImportCandidate=readAiReturn();
 if(aiImportCandidate){
   history.replaceState(null,'',location.pathname+location.hash);
   await start('owner');
   showImportedGear();
   return;
 }
 if(history.state?.kitPanel)history.replaceState(null,'');
 let last;
 try{last=localStorage.getItem('kit-8f31-v2-mode')}catch{}
 if(['owner','beginner'].includes(last))await start(last,true);else home();
}
init();
