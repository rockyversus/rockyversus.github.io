"use strict";
const $=selector=>document.querySelector(selector);
const main=$("#app"),panel=$("#panel"),header=$("#top");
const button=(act,text,cls="",attrs="")=>'<button type="button" data-act="'+act+'" class="'+cls+'" '+attrs+'>'+text+'</button>';
const byItem=(g,set,s)=>g.items.find(i=>i.id===set.slots[s]);
const current=()=>garage.sets.find(s=>s.id===garage.active);
const equipped=s=>byItem(garage,current(),s);
const heading=title=>'<div class="fit-heading"><h2 id="dialog-title">'+esc(title)+'</h2>'+button("close","×","fit-close",'aria-label="Закрыть"')+'</div>';
const options=(map,value)=>Object.entries(map).map(([k,v])=>'<option value="'+esc(k)+'" '+(k===value?"selected":"")+'>'+esc(v)+'</option>').join("");
let garage,mode,guest=null,guestSet=0,draft,editSlot,activeSlot="",incoming,guestScope="items",chosen=new Set(),generation=0,saveTask=Promise.resolve(),noticeTimer,importNonce=0;
const sessions=new Map(), revisions=new Map(), writes=new Map(), dirty=new Set(),conflicts=new Set(), unavailable=new Set();
function showNotice(msg){const n=$("#notice");n.textContent=msg;n.classList.add("show");clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.classList.remove("show"),2800);}
function modal(html,cls=""){panel.className=cls;panel.innerHTML=html;if(!panel.open)panel.showModal();recolor(panel);}
function closePanel(){importNonce++;incoming=null;draft=undefined;if(panel.open)panel.close();if(!guest&&garage)applyTheme(equipped("bike"));}
panel.addEventListener("cancel",()=>{draft=undefined;incoming=null;importNonce++;if(!guest&&garage)applyTheme(equipped("bike"));});
function statusText(){
 if(conflicts.has(mode))return "Другая вкладка уже сохранила изменения. Ваша версия доступна для скачивания.";
 if(unavailable.has(mode))return "Изменения только в этой вкладке. Скачайте копию гаража.";
 if(dirty.has(mode))return "Сохраняем…";
 return revisions.get(mode)>0?"Сохранено в этом браузере":mode==="demo"?"Пример для знакомства":"Гараж хранится в этом браузере";
}
function updateStatus(){const el=$("#saveState");if(el)el.textContent=statusText();if($("#saveBox"))$("#saveBox").classList.toggle("warn",conflicts.has(mode)||unavailable.has(mode));if($("#recover"))$("#recover").hidden=!conflicts.has(mode);}
function persist(){
 const key=mode,ref=garage,snapshot=validateGarage(garage);
 const ticket=(writes.get(key)||0)+1;writes.set(key,ticket);
 sessions.set(key,garage);dirty.add(key);updateStatus();
 saveTask=saveTask.then(async()=>{
   if(conflicts.has(key))return;
   try{
     const revision=await storageWrite(snapshot,revisions.get(key)||0,key);
     revisions.set(key,revision);ref.revision=revision;unavailable.delete(key);
     if(writes.get(key)===ticket)dirty.delete(key);
   }catch(err){(err.message==="conflict"?conflicts:unavailable).add(key);}
   if(mode===key)updateStatus();
 });
 return saveTask;
}
function route(hash="",target=""){
 const url=new URL(location.href);url.hash=hash;url.search="";if(target)url.searchParams.set("garage",target);
 return url;
}
async function load(target){
 const n=++generation;closePanel();guest=null;
 await saveTask;
 let value=sessions.get(target);
 if(!value){try{const stored=await storageRead(target);if(stored)value=validateGarage(stored);revisions.set(target,value?.revision||0);}
 catch{unavailable.add(target);}
 if(!value)value=target==="demo"?example():emptyGarage();sessions.set(target,value);}
 if(n!==generation)return;
 garage=value;mode=target;activeSlot="";render();
}
function navHeader(){
 const logo='<span class="emblem" aria-hidden="true"><i></i><i></i><i></i></span><span>MOTO<b>RPG</b></span>';
 const action=guest||mode==="demo"?"own":"demo",label=guest?"Своя Оружейная":mode==="demo"?(revisions.get("own")?"Моя Оружейная":"Создать свою Оружейную"):"Посмотреть пример";
 header.innerHTML='<div class="topinner"><span class="brand">'+logo+'</span>'+button(action,label,"hy-nav "+(action==="own"?"create":""))+'</div>';
}
function controls(){
 return '<div class="utilities"><div id="saveBox" class="save"><i></i><span id="saveState" role="status"></span></div><div class="tools">'+button("share","Поделиться","primary",garage.items.length?"":"disabled")+button("backup","Скачать копию","secondary")+button("transfer","Перенос и хранение","plain")+'</div></div><button id="recover" data-act="recover" class="plain" hidden>Загрузить сохранённую версию</button>';
}
function render(){
 if(guest){renderGuest();return;}
 const set=current(),bike=equipped("bike"),count=gear.filter(equipped).length;
 applyTheme(bike);navHeader();
 const setButtons=garage.sets.map(s=>button("set",esc(s.name),"hy-set "+(s.id===set.id?"hy-active":""),'data-id="'+s.id+'" aria-pressed="'+(s.id===set.id)+'"')).join("");
 const cards=gear.map(s=>{
   const i=equipped(s);
   return button("edit",'<span class="hy-illustration">'+slotArt(i)+'</span><span class="hy-item-text"><small>'+labels[s]+'</small><strong>'+esc(i?.name||"Добавить вещь")+'</strong>'+(i&&!modelFor(i)?'<em class="model-tag">Вне каталога</em>':hasPhoto(i)?'<em class="model-tag">Фото модели</em>':'')+'</span>',"hy-tile "+(activeSlot===s?"is-active":""),'data-slot="'+s+'" aria-label="'+labels[s]+'. '+esc(i?.name||"Добавить вещь")+'"');
 }).join("");
 main.innerHTML='<div class="hy-intro"><div><p class="hy-kicker"><i></i>'+ (mode==="demo"?"Пример гаража":"Мой гараж")+'</p><h1>Оружейная</h1></div><div class="hy-sets" aria-label="Комплекты">'+setButtons+button("copy","+","hy-copy",'aria-label="Создать комплект" title="Создать комплект"')+'</div></div>'+
 '<div class="hy-layout"><div class="hy-scene-block"><section class="hy-stage"><div class="hy-stage-info"><span>'+esc(set.name)+'</span><span class="hy-state">'+count+' из 5 надето</span></div><div class="hy-character">'+sceneArt(equipped)+'</div></section>'+button("edit",'<span><small>'+bikeCaption(bike)+'</small><strong>'+esc(bike?.name||"Выбрать мотоцикл")+'</strong></span><span class="hy-checker"></span>',"hy-bike-id",'data-slot="bike"')+'</div>'+
 '<section class="hy-rack"><div class="hy-rack-head"><h2>Экипировка</h2><span>Нажмите для примерки</span></div><div class="hy-board">'+cards+'</div></section></div>'+
 '<div class="art-legend"><span>'+(count||bike?"На персонаже показаны тип и цвет экипировки.":"Начните с названия мотоцикла или одной вещи.")+'</span>'+button("credits","Об изображениях")+'</div>'+controls();
 updateStatus();recolor(main);
}
function openFit(slot){
 editSlot=slot;activeSlot=slot;draft=equipped(slot)?structuredClone(equipped(slot)):null;
 render();
 modal(heading(labels[slot])+'<div class="fit-preview"></div><label class="field">Название модели<input id="query" type="search" maxlength="155" autocomplete="off" placeholder="'+esc(records.find(m=>m.slot===slot).name)+'"></label><div id="candidate-list" class="fit-options"></div><div id="fit-settings"></div><div class="fit-actions">'+button("close","Отменить","secondary")+button("apply","Применить","primary")+'</div>',"fit-sheet");
 updateCandidates();updateFitting();panel.scrollTop=0;panel.querySelector(".fit-close").focus({preventScroll:true});
}
function candidates(){
 const query=$("#query").value.trim(),q=searchKey(query);
 const names=[...new Set([equipped(editSlot)?.name,...garage.items.filter(i=>i.slot===editSlot).map(i=>i.name),...records.filter(m=>m.slot===editSlot).map(m=>m.name)].filter(Boolean))];
 const matches=names.filter(name=>!q||searchKey(name).includes(q));
 if(query&&!matches.some(n=>searchKey(n)===q))matches.unshift(query);
 return matches;
}
function updateCandidates(){
 const el=$("#candidate-list"),pos=el.scrollLeft;
 el.innerHTML=candidates().map(name=>{
   const i=draft?.name===name?draft:garage.items.find(i=>i.slot===editSlot&&i.name===name)||newItem(editSlot,name);
   return button("candidate",'<span class="fit-img">'+slotArt(i)+'</span><strong>'+esc(name)+'</strong><small>'+(!modelFor(i)?"Своя модель":hasPhoto(i)?"Фото модели":"Каталог")+'</small>',"fit-option "+(draft?.name===name?"fit-selected":""),'data-name="'+esc(name)+'" aria-pressed="'+(draft?.name===name)+'"');
 }).join("");
 el.scrollLeft=pos;recolor(el);
}
function updateFitting(){
 const read=s=>s===editSlot?draft:equipped(s);
 $(".fit-preview").innerHTML=sceneArt(read);recolor($(".fit-preview"));applyTheme(read("bike"));
 const old=equipped(editSlot);let settings="";
 if(draft){
   const available=editSlot==="bike"?bikeTypes:styles;
   const colorButtons=Object.entries(colors).filter(([c])=>c!=="neutral").map(([k,[name,hex]])=>button("color",'<i style="--chip:'+(k==="auto"?"linear-gradient(45deg,#b4afa5 50%,#fff 50%)":k==="bw"?"linear-gradient(45deg,#232826 50%,#eee 50%)":hex)+'"></i>',"swatch",'data-color="'+k+'" aria-label="'+name+'" title="'+name+'" aria-pressed="'+(draft.color===k)+'"')).join("");
   settings='<div class="fit-swatch" aria-label="Цвет образа">'+colorButtons+'</div><div class="swatch-name">'+esc(draft.name)+' · '+colors[draft.color][0]+'</div><details class="fit-extra" '+(!modelFor(draft)&&draft.type==="generic"?'open':'')+'><summary>Тип образа и личные поля</summary><div class="fit-meta"><label class="field">Силуэт<select id="shape">'+options(available,draft.type)+'</select></label>'+
     (editSlot!=="bike"?'<label class="field">Размер<input id="size" maxlength="55" value="'+esc(draft.size)+'"></label>':'')+'</div><label class="field">Личная заметка<input id="note" maxlength="480" value="'+esc(draft.note)+'"></label><p>Размер и заметка входят только в личную копию.</p></details>';
 }else settings='<p>Выберите модель или впишите своё название.</p>';
 if(old)settings+=button("remove","Снять с комплекта","plain");
 $("#fit-settings").innerHTML=settings;
 panel.querySelector('[data-act="apply"]').disabled=!draft&&!old;
}
function applyDraft(){
 if(draft){
   const old=equipped(editSlot);
   const same=garage.items.find(i=>i.slot===draft.slot&&i.name===draft.name&&i.color===draft.color&&i.type===draft.type&&i.size===draft.size&&i.note===draft.note);
   if(same)current().slots[editSlot]=same.id;
   else if(old&&old.id===draft.id&&old.color===draft.color&&old.type===draft.type){Object.assign(old,draft);}
   else{
     if(garage.items.length>=320){showNotice("Достигнут предел в 320 вещей.");return;}
     const i={...draft,id:uid()};garage.items.push(i);current().slots[editSlot]=i.id;
   }
 }else delete current().slots[editSlot];
 closePanel();render();persist();
}
function cards(rows){return '<div class="guest-items">'+rows.map(i=>'<article class="guest-item"><span class="guest-art">'+slotArt(i)+'</span><div><small>'+labels[i.slot]+'</small><strong>'+esc(i.name)+'</strong><small>'+esc(artLabel(i))+(i.color==="auto"?"":" · "+colors[i.color][0])+'</small></div></article>').join("")+'</div>';}
function share(){
 const snap=project(garage,guestScope,chosen),rows=snap.sets.flatMap(s=>s.items);
 const modes=[["items","Выбранные вещи"],["set","Текущий комплект"],["all","Вся Оружейная"]];
 const radios=modes.map(([v,label])=>'<label class="check"><input type="radio" name="scope" value="'+v+'" '+(v===guestScope?"checked":"")+'>'+label+'</label>').join("");
 const checkboxes=slots.filter(equipped).map(s=>'<label class="check"><input type="checkbox" data-share="'+s+'" '+(chosen.has(s)?"checked":"")+'>'+labels[s]+'</label>').join("");
 modal(heading("Поделиться Оружейной")+'<fieldset><legend>Что увидит получатель</legend>'+radios+'</fieldset>'+(guestScope==="items"?'<div class="choices">'+(checkboxes||"В этом комплекте пока нет вещей.")+'</div>':'')+
 '<div class="summary">'+snap.sets.map(s=>'<h3>'+esc(s.name)+'</h3>'+cards(s.items)).join("")+(snap.spares.length?'<h3>Запасные вещи</h3>'+cards(snap.spares):'')+'</div><p>У получателя останется копия на момент отправки. Её можно переслать. Отозвать ссылку нельзя. Личные поля в неё не входят.</p>'+
 '<div class="modal-actions">'+button("link","Получить ссылку","primary",rows.length||snap.spares.length?"":"disabled")+button("guestfile","Скачать карточку","secondary",rows.length||snap.spares.length?"":"disabled")+'</div><div id="linkout"></div>');
}
async function makeLink(){
 const snapshot=project(garage,guestScope,chosen);let encoded="v2="+encode(snapshot);
 if(encoded.length>1200&&typeof CompressionStream!=="undefined"){
   const bin=new Uint8Array(await new Response(new Blob([JSON.stringify(snapshot)]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
   let s="";for(let i=0;i<bin.length;i+=4096)s+=String.fromCharCode(...bin.subarray(i,i+4096));
   encoded="v2z="+btoa(s).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
 }
 const link=route(encoded).href;
 if(!$("#linkout"))return;
 $("#linkout").innerHTML='<label class="field">Гостевая ссылка<input id="shareurl" readonly value="'+esc(link)+'"></label><div class="modal-actions">'+button("clipboard","Скопировать","secondary")+'<a class="secondary" target="_blank" rel="noopener noreferrer" href="'+esc(link)+'">Открыть как гость</a></div>'+(link.length>6000?'<p>Длинная ссылка может сократиться при пересылке. Можно отправить гостевой файл.</p>':'');
 $("#shareurl").select();
}
async function openFragment(hash){
 if(hash.startsWith("#v1."))return project(legacyGarage(hash),"all",new Set());
 if(hash.startsWith("#v2="))return readSnapshot(decode(hash.slice(4),750000));
 if(!/^#v2z=[\w-]{1,250000}$/.test(hash))fail();
 const bytes=Uint8Array.from(atob(hash.slice(5).replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0));
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
 const chunks=[];let count=0;
 for(;;){const {value,done}=await stream.read();if(done)break;count+=value.length;if(count>512000){await stream.cancel();fail();}chunks.push(value);}
 return readSnapshot(JSON.parse(await new Blob(chunks).text()));
}
function renderGuest(){
 const set=guest.sets?.[guestSet],rows=set?.items||[],read=s=>rows.find(i=>i.slot===s);
 applyTheme(read("bike"));navHeader();
 const tabs=(guest.sets||[]).map((s,k)=>button("guestset",esc(s.name),"hy-set "+(k===guestSet?"hy-active":""),'data-index="'+k+'"')).join("");
 main.innerHTML='<section class="guest-page"><p class="hy-kicker">Гостевая Оружейная</p><h1>'+esc(set?.name||"Ссылка не открылась")+'</h1>'+
 (guest.error?'<p>Снимок повреждён или имеет неизвестный формат. Попросите новую ссылку или гостевой файл.</p>':
 (guest.sets.length>1?'<div class="hy-sets">'+tabs+'</div>':'')+
 (guest.portrait&&rows.length?'<div class="scene">'+sceneArt(read)+'</div>':'')+cards(rows)+(guest.spares.length?'<h3>Запасные вещи</h3>'+cards(guest.spares):'')+'<p>Снимок на момент отправки. Вещи показаны типовыми иллюстрациями, фотографии моделей подписаны.</p>'+button("credits","Об изображениях","plain"))+'</section>';
 recolor(main);
}
function oldDrafts(){
 const found=[];try{for(const key of Object.keys(localStorage).filter(k=>k.startsWith("moto.armory.draft.v1:"))){
   try{const raw=JSON.parse(localStorage.getItem(key));found.push(legacyGarage(raw.draft));}catch{}
 }}catch{}return found;
}
let previousDrafts=[];
function transfer(){
 previousDrafts=oldDrafts();incoming=null;
 modal(heading("Перенос и хранение")+'<p>Гараж хранится в этом профиле браузера. Скачайте файл для резервной копии или переноса на другой телефон.</p><div class="filebox"><b>Личная копия гаража</b><small>Все комплекты, запасные вещи, размеры и заметки. Храните этот файл у себя.</small>'+button("backup","Скачать копию","secondary")+'</div><label class="upload">Открыть файл<input type="file" id="import" accept=".json,application/json"></label><div id="importPreview" aria-live="polite"></div>'+
 (previousDrafts.length?'<details><summary>Прежние черновики ('+previousDrafts.length+')</summary>'+previousDrafts.map((v,k)=>button("old",esc(v.sets[0].name),"secondary",'data-index="'+k+'"')).join("")+'</details>':''));
}
async function previewImport(data,fromLegacy=false){
 if(!fromLegacy&&data?.v===2){const snap=readSnapshot(data);closePanel();generation++;guest=snap;guestSet=0;renderGuest();return;}
 const incomingGarage=fromLegacy?data:readGarage(data);
 if(mode!=="own"){await load("own");history.replaceState(null,"",route("","own"));transfer();}
 incoming=incomingGarage;
 const has=garage.items.length>0||garage.sets.length>1;
 $("#importPreview").innerHTML='<div class="filebox"><b>'+incoming.sets.map(s=>esc(s.name)).join(" · ")+'</b><small>'+incoming.items.length+' вещей, комплектов — '+incoming.sets.length+'.'+(has?' Можно объединить гаражи или скачать прежнюю копию и заменить её.':' Готово к восстановлению.')+'</small>'+
 (has?button("merge","Добавить комплекты","primary"):"")+button("restore",has?"Скачать прежний и заменить":"Восстановить гараж",has?"secondary":"primary")+'</div>';
}
function credits(){
 modal(heading("Об изображениях")+'<p>Райдер собран из пяти слоёв второго эксперимента MOTORPG. Силуэты передают тип вещи, цветные маски сохраняют детали материала. Базовый костюм обозначает незаполненные слоты. Мотоциклы — типовые иллюстрации классов.</p>'+
 MODELS.filter(i=>i.photo).map(i=>'<p class="credit"><a href="'+i.url+'" target="_blank" rel="noopener noreferrer">'+esc(i.name)+'</a> — '+esc(i.author)+', <a href="'+i.licenseURL+'" target="_blank" rel="noopener noreferrer">'+esc(i.license)+'</a>. Фото уменьшено и переведено в WebP. Производная фотография распространяется по той же лицензии.</p>').join("")+
 '<label class="check"><input type="checkbox" id="photos" '+(photos?"checked":"")+'>Показывать доступные фотографии моделей</label>');
}
async function handle(act,el){
 if(act==="close"){closePanel();return;}
 if(act==="credits"){credits();return;}
 if(act==="own"||act==="demo"){history.replaceState(null,"",route("",act));await load(act);scrollTo(0,0);return;}
 if(act==="guestset"){guestSet=Number(el.dataset.index);renderGuest();return;}
 if(guest)return;
 if(act==="edit"){openFit(el.dataset.slot);return;}
 if(act==="candidate"){const name=el.dataset.name;draft=structuredClone(garage.items.find(i=>i.slot===editSlot&&i.name===name)||newItem(editSlot,name));updateCandidates();updateFitting();return;}
 if(act==="color"){draft.color=el.dataset.color;updateFitting();updateCandidates();return;}
 if(act==="remove"){draft=null;updateFitting();updateCandidates();return;}
 if(act==="apply"){applyDraft();return;}
 if(act==="copy"){
   if(garage.sets.length>=40){showNotice("Достигнут предел в 40 комплектов.");return;}
   modal(heading("Создать комплект")+'<p>Скопируем состав «'+esc(current().name)+'». Затем можно заменить отдельные вещи.</p><form id="newset"><label class="field">Название<input id="setname" maxlength="60" required autocomplete="off"></label><button class="primary">Создать комплект</button></form>');$("#setname").focus();return;
 }
 if(act==="set"){garage.active=el.dataset.id;activeSlot="";render();await persist();return;}
 if(act==="backup"){download("motorpg-garage.json",garage);showNotice("Личная копия подготовлена");return;}
 if(act==="share"){guestScope="items";chosen=new Set();if(equipped("gloves"))chosen.add("gloves");else if(rowsOf(garage,current()).length)chosen.add(rowsOf(garage,current())[0].slot);share();return;}
 if(act==="link"){await makeLink();return;}
 if(act==="clipboard"){const field=$("#shareurl");try{await navigator.clipboard.writeText(field.value);showNotice("Ссылка скопирована");}catch{field.select();showNotice("Скопируйте ссылку из выделенного поля");}return;}
 if(act==="guestfile"){download("motorpg-guest.json",project(garage,guestScope,chosen));return;}
 if(act==="transfer"){transfer();return;}
 if(act==="old"){await previewImport(previousDrafts[Number(el.dataset.index)],true);return;}
 if(act==="recover"){modal(heading("Загрузить другую версию")+'<p>Скачаем ваш вариант, затем откроем последнее сохранение из другой вкладки.</p>'+button("reloadSaved","Скачать мой вариант и загрузить","primary"));return;}
 if(act==="reloadSaved"){download("motorpg-unsaved.json",garage);sessions.delete(mode);conflicts.delete(mode);dirty.delete(mode);unavailable.delete(mode);await load(mode);return;}
 if((act==="restore"||act==="merge")&&incoming){
   const next=act==="merge"?mergeGarages(garage,incoming):structuredClone(incoming);
   if(act==="restore"&&(garage.items.length||garage.sets.length>1))download("motorpg-before-restore.json",garage);
   next.revision=revisions.get(mode)||0;garage=next;closePanel();render();await persist();return;
 }
}
document.addEventListener("click",e=>{const el=e.target.closest("[data-act]");if(el)handle(el.dataset.act,el).catch(err=>showNotice(err.message||"Не удалось выполнить действие."));});
document.addEventListener("input",e=>{
 const el=e.target;if(el.id==="query"){updateCandidates();$("#candidate-list").scrollLeft=0;}
 if(el.id==="size"&&draft)draft.size=el.value;
 if(el.id==="note"&&draft)draft.note=el.value;
});
document.addEventListener("change",async e=>{
 const el=e.target;
 if(el.id==="shape"&&draft){draft.type=el.value;updateFitting();updateCandidates();}
 if(el.id==="photos"){photos=el.checked;render();}
 if(el.name==="scope"){guestScope=el.value;share();}
 if(el.dataset.share){el.checked?chosen.add(el.dataset.share):chosen.delete(el.dataset.share);share();}
 if(el.id==="import"&&el.files.length){
   const serial=++importNonce;incoming=null;$("#importPreview").textContent="Читаем файл…";
   try{const file=el.files[0];if(file.size>2000000)fail("Файл больше 2 МБ.");const data=JSON.parse(await file.text());if(serial===importNonce&&panel.open)await previewImport(data);}
   catch{if($("#importPreview"))$("#importPreview").textContent="Файл не поддерживается или повреждён. Текущий гараж сохранён.";}
 }
});
document.addEventListener("submit",e=>{
 if(e.target.id!=="newset")return;e.preventDefault();const name=$("#setname").value.trim();if(!name)return;
 if(garage.sets.some(s=>s.name===name)){showNotice("Такой комплект уже есть.");return;}
 const s={id:uid(),name,slots:{...current().slots}};garage.sets.push(s);garage.active=s.id;closePanel();render();persist();
});
async function boot(){
 const n=++generation;
 closePanel();
 if(location.hash){let snap;try{snap=await openFragment(location.hash);}catch{snap={error:true};}
   if(n!==generation)return;guest=snap;guestSet=0;renderGuest();return;}
 let target=new URLSearchParams(location.search).get("garage");
 if(!["own","demo"].includes(target)){try{target=(await storageRead("own"))?"own":"demo";}catch{target="demo";}}
 if(n===generation)await load(target);
}
window.addEventListener("hashchange",boot);boot();
