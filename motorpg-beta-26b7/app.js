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
let fitting=null,fitView="preview",fitSearch=false,fitComparison=false,fitOrigin=null,fitChoices=[],fitChoiceOptions={},referenceOpen=false,fitMessage="",fitMessageError=false,fitBusy=false,closingHistory=null,fitReturnToPlans=false,fitRetryAction="";
const sessions=new Map(), revisions=new Map(), writes=new Map(), dirty=new Set(),conflicts=new Set(), unavailable=new Set(),unreadableRaw=new Map();
function showNotice(msg){const n=$("#notice");n.textContent=msg;n.classList.add("show");clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.classList.remove("show"),2800);}
function modal(html,cls=""){
 panel.className=cls;panel.innerHTML=html;
 if(!panel.open){history.pushState({...history.state,motorpgPanel:true},"",location.href);panel.showModal();}
 recolor(panel);
}
function closePanel(goBack=true){
 importNonce++;incoming=null;draft=undefined;fitting=null;fitOrigin=null;fitBusy=false;fitMessage="";fitReturnToPlans=false;fitRetryAction="";
 if(panel.open)panel.close();if(!guest&&garage)applyTheme(equipped("bike"));
 if(goBack&&history.state?.motorpgPanel){
   return new Promise(resolve=>{closingHistory=resolve;history.back();setTimeout(()=>{if(closingHistory===resolve){closingHistory=null;history.replaceState(null,"",location.href);resolve();}},350);});
 }
 if(history.state?.motorpgPanel)history.replaceState(null,"",location.href);
 return Promise.resolve();
}
panel.addEventListener("cancel",e=>{e.preventDefault();handle("close").catch(err=>showNotice(err.message));});
function statusText(){
 if(conflicts.has(mode))return "Другая вкладка уже сохранила изменения. Ваша версия доступна для скачивания.";
 if(unavailable.has(mode))return "Изменения только в этой вкладке. Скачайте копию гаража.";
 if(dirty.has(mode))return "Сохраняем…";
 return revisions.get(mode)>0?"Сохранено в этом браузере":mode==="demo"?"Пример для знакомства":"Гараж хранится в этом браузере";
}
function updateStatus(){const el=$("#saveState");if(el)el.textContent=statusText();if($("#saveBox"))$("#saveBox").classList.toggle("warn",conflicts.has(mode)||unavailable.has(mode));if($("#recover"))$("#recover").hidden=!conflicts.has(mode);}
function persist(){
 if(unreadableRaw.has(mode))return Promise.resolve(false);
 const key=mode,ref=garage,snapshot=validateGarage(garage);
 const ticket=(writes.get(key)||0)+1;writes.set(key,ticket);
 sessions.set(key,garage);dirty.add(key);updateStatus();
 saveTask=saveTask.then(async()=>{
   if(conflicts.has(key))return false;
   let success=false;
   try{
     const revision=await storageWrite(snapshot,revisions.get(key)||0,key);
     revisions.set(key,revision);ref.revision=revision;unavailable.delete(key);
     if(writes.get(key)===ticket)dirty.delete(key);
     success=true;
   }catch(err){(err.message==="conflict"?conflicts:unavailable).add(key);}
   if(mode===key)updateStatus();
   return success;
 });
 return saveTask;
}
function route(hash="",target=""){
 const url=new URL(location.href);url.hash=hash;url.search="";if(target)url.searchParams.set("garage",target);
 return url;
}
async function load(target){
 const n=++generation;await closePanel(false);guest=null;
 await saveTask;
 let value=sessions.get(target);
 if(!value){try{const stored=await storageRead(target);if(stored){try{value=validateGarage(stored);unreadableRaw.delete(target);}catch{unreadableRaw.set(target,structuredClone(stored));}}else unreadableRaw.delete(target);revisions.set(target,value?.revision||0);}
 catch{unavailable.add(target);}
 if(!value)value=target==="demo"?example():emptyGarage();if(!unreadableRaw.has(target))sessions.set(target,value);}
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
// A rerender can move the selected set outside a long, scrollable list.
function revealActiveSet(){
 const active=main.querySelector(".hy-sets .hy-active");
 if(!active)return;
 const list=active.parentElement,box=list.getBoundingClientRect(),item=active.getBoundingClientRect();
 if(item.top<box.top)list.scrollTop+=item.top-box.top;
 else if(item.bottom>box.bottom)list.scrollTop+=item.bottom-box.bottom;
}
function render(){
 if(guest){renderGuest();return;}
 if(unreadableRaw.has(mode)){
  navHeader();applyTheme(null);
  const raw=unreadableRaw.get(mode),newer=raw?.format==="motorpg-garage"&&![2,3].includes(raw.version);
  main.innerHTML='<section class="storage-blocked"><p class="hy-kicker">Личный гараж сохранён</p><h1>Нужна другая версия</h1><p>'+esc(newer?'Этот гараж сохранён в формате, который эта версия Оружейной пока не открывает.':'Не удалось прочитать сохранённый гараж.')+' Данные остаются в браузере. Скачайте исходный файл, чтобы сохранить все сведения.</p><div class="modal-actions">'+button("backup","Скачать исходный файл","primary")+button("retry-load","Проверить ещё раз","secondary")+button("demo","Посмотреть пример","plain")+'</div></section>';
  return;
 }
 const set=current(),bike=equipped("bike"),count=gear.filter(equipped).length;
 applyTheme(bike);navHeader();
 const setButtons=garage.sets.map(s=>button("set",esc(s.name),"hy-set "+(s.id===set.id?"hy-active":""),'data-id="'+s.id+'" aria-pressed="'+(s.id===set.id)+'"')).join("");
 const cards=gear.map(s=>{
   const i=equipped(s);
   return button("edit",'<span class="hy-illustration">'+slotArt(i)+'</span><span class="hy-item-text"><small>'+labels[s]+'</small><strong>'+esc(i?.name||"Добавить вещь")+'</strong>'+(i&&!modelFor(i)?'<em class="model-tag">Вне каталога</em>':hasPhoto(i)?'<em class="model-tag">Фото модели</em>':'')+'</span>',"hy-tile "+(activeSlot===s?"is-active":""),'data-slot="'+s+'" aria-label="'+labels[s]+'. '+esc(i?.name||"Добавить вещь")+'"');
 }).join("");
 main.innerHTML='<div class="hy-intro"><div><p class="hy-kicker"><i></i>'+ (mode==="demo"?"Пример гаража":"Мой гараж")+'</p><h1>Оружейная</h1></div><div class="hy-sets" aria-label="Комплекты">'+setButtons+button("copy","+","hy-copy",'aria-label="Создать комплект" title="Создать комплект"')+button("plans","Планирую"+(mode==="own"&&garage.plans.length?' ('+garage.plans.length+')':''),"hy-set plans-tab")+'</div></div>'+
 '<div class="hy-layout"><div class="hy-scene-block"><section class="hy-stage"><div class="hy-stage-info"><span>'+esc(set.name)+'</span><span class="hy-state">'+count+' из 5 надето</span></div><div class="hy-character">'+sceneArt(equipped)+'</div></section>'+button("edit",'<span><small>'+bikeCaption(bike)+'</small><strong>'+esc(bike?.name||"Выбрать мотоцикл")+'</strong></span><span class="hy-checker"></span>',"hy-bike-id",'data-slot="bike"')+'</div>'+
 '<section class="hy-rack"><div class="hy-rack-head"><h2>Экипировка</h2><span>Нажмите для примерки</span></div><div class="hy-board">'+cards+'</div></section></div>'+
 '<div class="art-legend"><span>'+(count||bike?"На персонаже показаны тип и цвет экипировки.":"Начните с названия мотоцикла или одной вещи.")+'</span>'+button("credits","Об изображениях")+'</div>'+fittingProposal()+controls();
 revealActiveSet();updateStatus();recolor(main);
}
function originState(){return {mode,guest:guest?structuredClone(guest):null,guestSet,url:location.href};}
async function restoreOrigin(origin){
 if(!origin)return;
 if(origin.guest){guest=origin.guest;guestSet=origin.guestSet;history.replaceState(null,"",origin.url);render();}
 else if(origin.mode&&origin.mode!==mode){await load(origin.mode);history.replaceState(null,"",origin.url);}
}
async function ensureOwn(){
 if(guest||mode!=="own"){await load("own");history.replaceState(null,"",route("","own"));}
 if(unreadableRaw.has("own"))throw Error("Сначала откройте гараж в совместимой версии. Исходный файл можно скачать.");
}
function candidateSummary(item){
 if(!item)return "Вещь не указана";
 const memberships=item.ownedId?Fitting.memberships(garage,item.ownedId):[];
 return (item.ownedId?(memberships.length?"У меня есть · "+memberships.join(", "):"У меня есть · запасная вещь"):"Только примеряю")+" · "+colors[item.color][0];
}
function syncDraft(preserveFields=false){
 const item=fitting?.changes[editSlot]||Fitting.scene(fitting,true)[editSlot];
 if(!item){draft=null;return;}
 const owned=item.ownedId?garage.items.find(i=>i.id===item.ownedId):null;
 const previous=preserveFields&&draft?.slot===item.slot&&draft?.name===item.name?{size:draft.size||"",note:draft.note||""}:{};
 draft={...newItem(item.slot,item.name),...item,...(owned?{id:owned.id,size:owned.size,note:owned.note}:{}),...previous};
}
function fittingTitle(session=fitting){return session.lookId==="sport"?"Образ «Спорт»":labels[editSlot]||"Примерочная";}
function fitPlanTitle(plan){return plan.base.setName+" · "+(plan.lookId==="sport"?"образ «Спорт»":Object.values(plan.changes).filter(Boolean).map(i=>i.name).join(", "));}
function fitIntent(plan){return (plan.goal==="boots-no-laces"?"Обувь без шнурков":"По внешнему виду")+(plan.constraint==="waterproof"?" · сохранить водозащиту":plan.constraint==="low"?" · сохранить низкий силуэт":"");}
let fitRebased=false;
async function beginFitting(opts={}){
 const origin=opts.origin||originState();
 await ensureOwn();
 fitting=opts.session||Fitting.createDraft(garage,garage.active,opts);
 fitReturnToPlans=!!opts.returnToPlans;
 fitOrigin=origin;fitView="preview";fitSearch=!!opts.search;fitComparison=!!(fitting.goal||fitting.ruleKey);referenceOpen=false;fitRebased=false;
 fitRetryAction="";
 editSlot=opts.slot||Object.keys(fitting.changes)[0]||"boots";activeSlot=editSlot;fitMessage=opts.message||"";fitMessageError=false;
 syncDraft();render();updateFitting();panel.scrollTop=0;panel.querySelector(".fit-close").focus({preventScroll:true});
}
async function openFit(slot){
 const origin=originState(),item=!guest?equipped(slot):null;
 await beginFitting({slot,candidate:item?(mode==="own"?item:{...cleanItem(item),visualOnly:true}):undefined,search:!item,origin});
}
function updateCandidates(){
 const el=$("#candidate-list"),input=$("#query");if(!el||!input||!fitting)return;
 const query=input.value.trim(),q=searchKey(query),position=el.scrollLeft;
 const mine=garage.items.filter(i=>i.slot===editSlot&&(!q||searchKey(i.name).includes(q))).sort((a,b)=>a.name.localeCompare(b.name,"ru")||a.color.localeCompare(b.color)||a.id.localeCompare(b.id));
 const catalogue=records.filter(m=>m.slot===editSlot&&(!q||searchKey(m.name).includes(q))).map(m=>newItem(editSlot,m.name)).filter(i=>!mine.some(x=>x.name===i.name&&x.color===i.color&&x.type===i.type));
 const choices=[...mine.map(i=>({item:i,mine:true})),...catalogue.map(i=>({item:i,mine:false}))];
 const buttons=choices.map(({item:i,mine:isMine},index)=>{
   const selected=draft&&draft.name===i.name&&draft.color===i.color&&(isMine?draft.id===i.id:!draft.ownedId);
   const memberships=isMine?Fitting.memberships(garage,i.id):[];
   const duplicates=isMine&&mine.filter(x=>x.name===i.name&&x.color===i.color).length>1;
   const subtitle=isMine?(memberships.join(", ")||"Запасная вещь")+(duplicates?" · Экземпляр "+(mine.filter(x=>x.name===i.name&&x.color===i.color).findIndex(x=>x.id===i.id)+1):""):hasPhoto(i)?"Фото модели":"Типовой образ";
   return button("candidate",'<span class="fit-img">'+slotArt(i)+'</span><strong>'+esc(i.name)+'</strong><small>'+esc(subtitle)+'</small><small>'+esc(colors[i.color][0])+'</small>',"fit-option "+(selected?"fit-selected":""),'data-name="'+esc(i.name)+'" '+(isMine?'data-owned="'+i.id+'"':'')+' aria-pressed="'+!!selected+'"');
 }).join("");
 const custom=query?button("candidate",esc(modelFor({slot:editSlot,name:query})?"Примерить "+query:choices.length?"Оставить как ввёл":"Примерить это название"),"secondary fit-custom-choice",'data-name="'+esc(query)+'" data-custom="true"'):"";
 el.innerHTML=buttons||'<p>Совпадений пока нет.</p>';el.scrollLeft=position;
 $("#custom-candidate").innerHTML=custom;recolor(el);
}
function fitComparisonHtml(){
 const result=Fitting.compare(fitting,editSlot),base=Fitting.scene(fitting,false)[editSlot],next=Fitting.scene(fitting,true)[editSlot];
 let text='<details id="fit-comparison" '+(fitComparison?'open':'')+'><summary>Сравнить с моей вещью</summary>';
 if(!base){text+='<p>В этом комплекте '+({helmet:"шлем пока не указан",jacket:"куртка пока не указана",gloves:"перчатки пока не указаны",pants:"штаны пока не указаны",boots:"обувь пока не указана"}[editSlot]||"вещь пока не указана")+'.</p>'+button("compare-reference",editSlot==="boots"?"Указать свою пару для сравнения":"Указать свою вещь для сравнения","plain");}
 if(referenceOpen)text+='<form id="reference-form"><label class="field">'+(editSlot==="boots"?"Название моей пары":"Название моей вещи")+'<input id="referenceName" maxlength="155" required autocomplete="off" value="'+esc(fitting.reference?.slot===editSlot?fitting.reference.name:"")+'"></label><div class="modal-actions">'+button("set-reference","Взять для сравнения","secondary")+button("skip-reference","Только примерить","plain")+'</div></form>';
 if(editSlot==="boots")text+='<label class="field">Что важно сохранить?<select id="fit-condition">'+options({none:"Без условия",waterproof:"Водозащиту",low:"Низкий силуэт"},fitting.constraint)+'</select></label>';
 if(result.facts.length)text+='<section class="comparison-facts"><h3>Подтверждено источником</h3>'+result.facts.map(f=>'<p><strong>'+esc(f.name)+'</strong><br>'+esc(f.text)+'<br><a target="_blank" rel="noopener noreferrer" href="'+esc(f.url)+'">TCX · '+esc(f.date)+'</a></p>').join("")+'</section>';
 else text+='<p>Для сравнения характеристик пока мало данных. Можно посмотреть образ.</p>';
 if(base&&!result.facts.some(f=>searchKey(f.name)===searchKey(base.name)))text+='<p class="comparison-no-data"><strong>'+esc(base.name)+'</strong> — Нет данных о характеристиках.</p>';
 if(result.assessment)text+='<section class="comparison-assessment"><h3>Оценка MOTORPG</h3><p>'+esc(result.assessment)+'</p></section>';
 if(result.constraintStatus)text+='<p class="condition-status"><strong>'+esc(result.constraintStatus)+'</strong></p>';
 if(result.sameSilhouette&&base&&next)text+='<p class="same-shape">Силуэт тот же. Сравните названия и доступные характеристики.</p>';
 text+='<p class="comparison-unknown">'+esc(result.unknown||"Посадку и индивидуальный комфорт по изображению определить нельзя.")+'</p></details>';
 return text;
}
function updateFitting(){
 if(!fitting)return;
 const left=Fitting.scene(fitting,false),right=Fitting.scene(fitting,true),shown=fitView==="base"?left:right;
 const base=left[editSlot],item=right[editSlot],changed=Fitting.baseChanged(garage,fitting),same=Fitting.sameEquipped(garage,fitting);
 const saved=!!fitting.planId&&!fitRebased;
 const leftLabel=saved?"На момент сохранения":fitting.reference?"Для сравнения":"Сейчас";
 const rightLabel=saved?"Вариант":"Примеряю";
 const basePrefix=fitting.reference?.slot===editSlot?"Указано для сравнения":saved?"На момент сохранения в «"+fitting.base.setName+"»":"Сейчас в «"+fitting.base.setName+"»";
 const changeSlots=Object.keys(fitting.changes);
 let html=heading(fittingTitle())+'<p class="fit-context">'+esc(fitting.goal==="boots-no-laces"?"Вы выбрали обувь без шнурков":fitting.lookId==="sport"?"Образ «Спорт» · примеряю":"Примерка в «"+fitting.base.setName+"»")+'</p>'+
 '<div class="fit-toggle" aria-label="Сравнение вариантов">'+button("fit-view",leftLabel,"secondary",'data-view="base" aria-pressed="'+(fitView==="base")+'"')+button("fit-view",rightLabel,"secondary",'data-view="preview" aria-pressed="'+(fitView==="preview")+'"')+'</div>'+
 '<div class="fit-preview">'+sceneArt(s=>shown[s])+'</div><div class="fit-labels"><div class="'+(fitView==="base"?'selected':'')+'"><small>'+esc(basePrefix)+'</small><strong>'+esc(base?.name||"Пока не указана")+'</strong></div><div class="'+(fitView==="preview"?'selected':'')+'"><small>'+rightLabel+'</small><strong>'+esc(item?.name||"Выберите вещь")+'</strong></div></div>';
 if(changeSlots.length>1)html+='<div class="fit-slot-tabs" aria-label="Вещи в образе">'+changeSlots.map(s=>button("fit-slot",labels[s],"secondary",'data-slot="'+s+'" aria-pressed="'+(s===editSlot)+'"')).join("")+'</div>';
 if(changed)html+='<div class="plan-changed"><p>'+esc(garage.sets.some(s=>s.id===fitting.base.setId)?'С тех пор комплект «'+fitting.base.setName+'» изменился':'Исходного комплекта «'+fitting.base.setName+'» больше нет')+'</p>'+button("rebase-plan",garage.sets.some(s=>s.id===fitting.base.setId)?"Примерить к нынешнему":"Выбрать комплект","secondary")+'</div>';
 if(fitting.catalogVersion!==Fitting.catalogVersion||fitting.ruleVersion!==Fitting.ruleVersion)html+='<p class="catalog-update">Сведения обновлены. Показаны действующие источники.</p>';
 if(item){html+='<div class="fit-item-card"><span class="fit-card-art">'+slotArt(item)+'</span><div><strong>'+esc(item.name)+'</strong><small>'+esc(hasPhoto(item)?"Фото модели":"Типовой образ")+'</small><small>'+esc(candidateSummary(item))+'</small></div></div>';
 if(!modelFor(item))html+='<p class="unknown-model">Модель вне каталога. Показываем типовой образ.</p>';}
 html+='<div class="fit-search-actions">'+button("fit-search",item?"Выбрать другую вещь":"Найти вещь","plain")+(editSlot!=="bike"&&!right.bike?button("fit-bike","Выбрать мотоцикл","plain"):"")+'</div>';
 if(fitSearch)html+='<label class="field">Название модели<input id="query" type="search" maxlength="155" autocomplete="off" placeholder="'+esc(records.find(m=>m.slot===editSlot)?.name||"Название вещи")+'"></label><div id="candidate-list" class="fit-options"></div><div id="custom-candidate"></div>';
 if(item){
  const swatches=Object.entries(colors).filter(([c])=>c!=="neutral").map(([k,[name,hex]])=>button("color",'<i style="--chip:'+(k==="auto"?"linear-gradient(45deg,#b4afa5 50%,#fff 50%)":k==="bw"?"linear-gradient(45deg,#232826 50%,#eee 50%)":hex)+'"></i>',"swatch",'data-color="'+k+'" aria-label="'+name+'" title="'+name+'" aria-pressed="'+(item.color===k)+'"')).join("");
  html+='<details class="fit-extra"><summary>Цвет и тип образа</summary><div class="fit-swatch" aria-label="Цвет образа">'+swatches+'</div><label class="field">Силуэт<select id="shape">'+options(editSlot==="bike"?bikeTypes:styles,item.type)+'</select></label><p>Цвет относится к примеряемому образу.</p></details>';
 }
 if(editSlot!=="bike")html+=fitComparisonHtml();
 if(item){
  html+='<details class="own-declaration"><summary>Эта вещь у меня есть</summary><p>Добавьте её в свой гараж, если она уже принадлежит вам.</p>';
  if(editSlot!=="bike")html+='<label class="field">Размер<input id="size" maxlength="55" value="'+esc(draft?.size||"")+'"></label>';
  html+='<label class="field">Личная заметка<input id="note" maxlength="480" value="'+esc(draft?.note||"")+'"></label>'+button("own-item",same?"Сохранить личные поля":editSlot==="bike"?"Это мой мотоцикл":"Это моя вещь","secondary")+'<p>Размер и заметка входят только в личную копию.</p></details>';
 }
 if(same)html+='<p class="same-equipped">Эта вещь уже в вашем комплекте.</p>';
 html+='<div id="fit-decision-status" class="fit-decision-status '+(fitMessageError?'alert':'')+'" role="status">'+esc(fitMessage)+'</div>';
 if(fitMessageError)html+='<div class="fit-recovery">'+button("backup","Скачать личную копию","secondary")+(Object.values(fitting.changes).some(Boolean)?button("backup-variant","Скачать эту примерку отдельно","secondary"):"")+(conflicts.has(mode)?button("reloadSaved","Скачать мой вариант и загрузить сохранённый","secondary"):button("retry-save","Повторить сохранение","plain"))+'</div>';
 const changedAny=changeSlots.some(s=>fitting.changes[s]);
 html+='<div class="fit-decisions">';
 if(changedAny&&!same)html+=button("save-plan",fitting.planId?"Обновить вариант":"Сохранить в «Планирую»","primary",fitBusy?'disabled':'');
 if(Fitting.canApplyOwned(garage,fitting)&&!same)html+=button("apply-owned",'Надеть в «'+fitting.base.setName+'»',"secondary",fitBusy?'disabled':'');
 html+=button("keep",rowsOf(garage,current()).length?"Оставить мой комплект":"Завершить примерку","secondary",fitBusy?'disabled':'')+button("close",fitting.planId?"Закрыть":"Отменить примерку","plain",fitBusy?'disabled':'')+'</div>';
 if(equipped(editSlot))html+='<details class="fit-remove"><summary>Убрать из текущего комплекта</summary>'+button("remove","Снять с комплекта","plain")+'<p>Вещь останется в вашем инвентаре.</p></details>';
 modal(html,"fit-sheet fitting-room");recolor(panel);applyTheme(shown.bike);if(fitSearch)updateCandidates();
}
async function openIdeas(){
 const origin=originState();await ensureOwn();fitOrigin=origin;
 modal(heading("Что примерить?")+'<p>Можно начать с вещи, задачи или понравившегося образа.</p><div class="idea-options">'+button("find","Найти вещь","secondary")+button("task-picker","Выбрать задачу","secondary")+button("look","Примерить образ «Спорт»","primary",'data-look="sport"')+'</div>');
}
function findSlot(){modal(heading("Найти вещь")+'<p>Выберите слот, затем введите название модели.</p><div class="idea-options">'+gear.map(s=>button("find-slot",labels[s],"secondary",'data-slot="'+s+'"')).join("")+'</div>');}
function chooseTask(){modal(heading("Выбрать задачу")+'<p>Первое проверенное сравнение — две пары обуви с разными застёжками.</p>'+button("task","Обувь без шнурков","primary",'data-goal="boots-no-laces"'));}
function chooseCandidates(candidates,opts={},all=false){
 fitChoices=candidates;fitChoiceOptions=opts;
 const entries=all?candidates:candidates.slice(0,3);
 const instance=i=>{const duplicates=candidates.filter(x=>x.name===i.name&&x.color===i.color&&x.type===i.type).sort((a,b)=>(a.ownedId||"").localeCompare(b.ownedId||""));return duplicates.length>1?'<small>Экземпляр '+(duplicates.findIndex(x=>x.ownedId===i.ownedId)+1)+'</small>':"";};
 modal(heading("Какую пару примерить?")+'<div class="fit-choice-list">'+entries.map((i,k)=>button("choose-fit",'<span class="fit-card-art">'+slotArt(i)+'</span><span><strong>'+esc(i.name)+'</strong><small>'+esc(candidateSummary(i))+'</small>'+instance(i)+'</span>',"secondary fit-choice",'data-index="'+k+'"')).join("")+'</div>'+(candidates.length>3&&!all?button("all-fit-choices","Все мои вещи","plain"):"")+(opts.visual?button("only-visual","Только образ","plain"):""));
}
async function startTask(origin=originState(),ruleKey=""){
 await ensureOwn();const result=Fitting.taskCandidates(garage,"boots-no-laces",garage.active);
 if(result.satisfied){await beginFitting({slot:"boots",candidate:equipped("boots"),goal:"boots-no-laces",origin,message:"У вашей пары уже есть застёжка без шнурков"});return;}
 if(!result.candidates.length){await beginFitting({slot:"boots",goal:"boots-no-laces",origin,search:true,message:"Для этой задачи пока нет проверенной пары. Можно примерить вещь по названию"});return;}
 const opts={slot:"boots",goal:"boots-no-laces",ruleKey,origin};
 if(result.candidates.length>1){chooseCandidates(result.candidates,opts);return;}
 await beginFitting({...opts,candidate:result.candidates[0]});
}
async function startModel(item,origin=originState()){
 await ensureOwn();const matches=Fitting.ownedMatches(garage,item);
 if(matches.length>1){chooseCandidates(matches,{slot:item.slot,origin,visual:item});return;}
 await beginFitting({slot:item.slot,candidate:matches[0]||item,origin});
}
async function showPlans(){
 await ensureOwn();fitting=null;fitOrigin=null;fitReturnToPlans=false;
 const plans=[...garage.plans].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
 modal(heading("Планирую")+'<p>Будущие варианты хранятся отдельно от ваших вещей.</p><div id="plans-list">'+(plans.length?plans.map(p=>'<article class="plan-card"><div class="plan-mini-scene">'+sceneArt(s=>Fitting.scene(Fitting.openPlan(garage,p.id),true)[s])+'</div><h3>'+esc(fitPlanTitle(p))+'</h3><p>'+esc(fitIntent(p))+'</p>'+button("open-plan","Открыть вариант","primary",'data-id="'+p.id+'"')+'</article>').join(""):'<div class="plans-empty"><p>Здесь будут варианты, к которым вы хотите вернуться.</p>'+button("ideas","Начать примерку","primary")+'</div>')+'</div>',"plans-dialog");
}
async function openPlan(id){await ensureOwn();await beginFitting({session:Fitting.openPlan(garage,id),origin:originState(),returnToPlans:true});}
async function saveCurrentPlan(){
 if(fitBusy||!fitting)return;
 fitBusy=true;fitMessage="Сохраняем вариант…";fitMessageError=false;updateFitting();
 const result=Fitting.savePlan(garage,fitting);garage=result.garage;fitting.planId=result.plan.id;
 const ok=await persist();fitBusy=false;render();
 if(!ok){fitRetryAction="save-plan";fitMessage=(conflicts.has(mode)?"Другая вкладка изменила гараж. ":"")+"Вариант пока только в этой вкладке";fitMessageError=true;updateFitting();return;}
 fitting=null;fitOrigin=null;
 modal(heading("Вариант сохранён в «Планирую»")+'<p>Ваш реальный комплект остался прежним.</p><div class="idea-options">'+button("open-plan","Открыть вариант","primary",'data-id="'+result.plan.id+'"')+button("plans","Все планы","secondary")+button("close","Вернуться в Оружейную","plain")+'</div>');
}
async function applyOwned(){
 if(fitBusy||!fitting)return;const name=Object.values(fitting.changes).find(Boolean)?.name,setName=fitting.base.setName;
 const before=structuredClone(garage);
 fitBusy=true;garage=Fitting.applyOwned(garage,fitting);const ok=await persist();fitBusy=false;render();
 if(!ok){
  garage=before;
  try{const recovery=Fitting.savePlan(garage,fitting);garage=recovery.garage;fitting.planId=recovery.plan.id;}catch{}
  sessions.set(mode,garage);render();fitRetryAction="apply-owned";fitMessage=(conflicts.has(mode)?"Другая вкладка изменила гараж. ":"")+"Замена не записана. Вариант пока только в этой вкладке";fitMessageError=true;updateFitting();return;
 }
 await closePanel();render();showNotice('В «'+setName+'» теперь '+name);
}
async function declareOwned(){
 if(fitBusy||!draft||!fitting)return;
 const next=structuredClone(garage),set=next.sets.find(s=>s.id===fitting.base.setId)||next.sets.find(s=>s.id===next.active);
 let existing=next.items.find(i=>i.id===draft.ownedId||i.id===draft.id);
 if(existing&&["slot","name","color","type"].every(k=>existing[k]===draft[k])){existing.size=draft.size||"";existing.note=draft.note||"";}
 else{
  existing=next.items.find(i=>["slot","name","color","type","size","note"].every(k=>(i[k]||"")===(draft[k]||"")));
  if(!existing){if(next.items.length>=320)throw Error("Достигнут предел в 320 вещей.");existing={...cleanItem({...draft,id:uid(),size:draft.size||"",note:draft.note||""},true)};next.items.push(existing);}
 }
 set.slots[editSlot]=existing.id;
 garage=validateGarage(next);fitBusy=true;const ok=await persist();fitBusy=false;render();
 if(!ok){fitRetryAction="own-item";fitMessage="Изменение пока только в этой вкладке";fitMessageError=true;updateFitting();return;}
 if(returnToFit){const back=returnToFit;returnToFit=null;const setId=garage.sets.some(s=>s.id===back.session.base.setId)?back.session.base.setId:garage.active;fitting=Fitting.rebase(back.session,garage,setId);fitOrigin=back.origin;editSlot=back.slot;fitReturnToPlans=back.returnToPlans;fitSearch=false;fitMessage="Мотоцикл сохранён в вашем гараже";syncDraft();updateFitting();return;}
 await closePanel();render();showNotice("Вещь добавлена в ваш комплект");
}
async function keepCurrent(){
 if(!fitting)return;
 if(fitting.planId){modal(heading("Убрать этот вариант из «Планирую»?")+'<p>Ваши вещи и текущий комплект сохранятся.</p><div class="idea-options">'+button("delete-plan-confirm","Убрать вариант","primary")+button("fit-back","Вернуться к примерке","secondary")+'</div>');return;}
 const setName=current().name,old=equipped(editSlot),key=fitting.ruleKey;
 if(key){garage=Fitting.dismiss(garage,fitting);const ok=await persist();if(!ok){fitRetryAction="keep";fitMessage="Комплект остался прежним. Решение скрыть предложение пока только в этой вкладке";fitMessageError=true;render();updateFitting();return;}}
 await closePanel();render();showNotice(old?'В «'+setName+'» остались '+old.name:"Примерка завершена");
}
function openRebase(){
 const set=garage.sets.find(s=>s.id===fitting.base.setId);
 if(set){fitting=Fitting.rebase(fitting,garage,set.id);fitRebased=true;fitView="preview";syncDraft();updateFitting();return;}
 modal(heading("Выбрать комплект")+'<p>Примерим выбранные вещи к одному из нынешних комплектов.</p><div class="idea-options">'+garage.sets.map(s=>button("rebase-set",esc(s.name),"secondary",'data-id="'+s.id+'"')).join("")+button("fit-back","Вернуться к примерке","plain")+'</div>');
}
function fittingProposal(){
 if(mode!=="own")return '<section class="fitting-invitation"><p>Посмотрите образ на своём райдере.</p>'+button("look","Примерить образ «Спорт»","secondary",'data-look="sport"')+'</section>';
 const suggestion=Fitting.recommendation(garage,garage.active);
 let result='<section class="fitting-invitation">';
 if(suggestion){result+='<div class="proposal"><p>'+esc(suggestion.title)+'</p><div class="modal-actions">'+button(suggestion.planId?"open-plan":"proposal",suggestion.planId?"Открыть вариант":suggestion.candidates[0]?.ownedId?"Примерить свою пару":"Примерить TCX S-TR1 WP","primary",suggestion.planId?'data-id="'+suggestion.planId+'"':'')+button("hide-proposal","Скрыть предложение","plain")+'</div></div>';}
 return result+button("ideas","Что примерить?","secondary")+'</section>';
}
function cards(rows){return '<div class="guest-items">'+rows.map(i=>'<article class="guest-item"><span class="guest-art">'+slotArt(i)+'</span><div><small>'+labels[i.slot]+'</small><strong>'+esc(i.name)+'</strong><small>'+esc(artLabel(i))+(i.color==="auto"?"":" · "+colors[i.color][0])+'</small>'+(guest&&i.slot!=="bike"?button("guest-try","Примерить на моём райдере","plain",'data-slot="'+i.slot+'" data-name="'+esc(i.name)+'" data-type="'+i.type+'" data-color="'+i.color+'"'):"")+'</div></article>').join("")+'</div>';}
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
 if(location.protocol==="file:"){ $("#linkout").innerHTML='<p>В автономной копии отправьте гостевой файл. Локальная ссылка не откроется на другом устройстве.</p>'+button("guestfile","Скачать карточку","primary");return;}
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
 revealActiveSet();recolor(main);
}
function oldDrafts(){
 const found=[];try{for(const key of Object.keys(localStorage).filter(k=>k.startsWith("moto.armory.draft.v1:"))){
   try{const raw=JSON.parse(localStorage.getItem(key));found.push(legacyGarage(raw.draft));}catch{}
 }}catch{}return found;
}
let previousDrafts=[];
function transfer(){
 previousDrafts=oldDrafts();incoming=null;
 modal(heading("Перенос и хранение")+'<p>Гараж хранится в этом профиле браузера. Скачайте файл для резервной копии или переноса на другой телефон.</p><div class="filebox"><b>Личная копия гаража</b><small>Все комплекты, планы, запасные вещи, размеры и заметки. Храните этот файл у себя.</small>'+button("backup","Скачать копию","secondary")+'</div><label class="upload">Открыть файл<input type="file" id="import" accept=".json,application/json"></label><div id="importPreview" aria-live="polite"></div>'+
 (previousDrafts.length?'<details><summary>Прежние черновики ('+previousDrafts.length+')</summary>'+previousDrafts.map((v,k)=>button("old",esc(v.sets[0].name),"secondary",'data-index="'+k+'"')).join("")+'</details>':''));
}
async function previewImport(data,fromLegacy=false){
 if(!fromLegacy&&data?.v===2){const snap=readSnapshot(data);await closePanel(false);generation++;guest=snap;guestSet=0;renderGuest();return;}
 const incomingGarage=fromLegacy?data:readGarage(data);
 if(mode!=="own"){await load("own");history.replaceState(null,"",route("","own"));transfer();}
 incoming=incomingGarage;
 const has=garage.items.length>0||garage.sets.length>1||garage.plans.length>0;
 $("#importPreview").innerHTML='<div class="filebox"><b>'+incoming.sets.map(s=>esc(s.name)).join(" · ")+'</b><small>'+incoming.items.length+' вещей, комплектов — '+incoming.sets.length+', планов — '+incoming.plans.length+'.'+(has?' Можно объединить гаражи или скачать прежнюю копию и заменить её.':' Готово к восстановлению.')+'</small>'+
 (has?button("merge","Добавить комплекты","primary"):"")+button("restore",has?"Скачать прежний и заменить":"Восстановить гараж",has?"secondary":"primary")+'</div>';
}
function credits(){
 modal(heading("Об изображениях")+'<p>Райдер собран из пяти слоёв второго эксперимента MOTORPG. Силуэты передают тип вещи, цветные маски сохраняют детали материала. Базовый костюм обозначает незаполненные слоты. Мотоциклы — типовые иллюстрации классов.</p>'+
 MODELS.filter(i=>i.photo).map(i=>'<p class="credit"><a href="'+i.url+'" target="_blank" rel="noopener noreferrer">'+esc(i.name)+'</a> — '+esc(i.author)+', <a href="'+i.licenseURL+'" target="_blank" rel="noopener noreferrer">'+esc(i.license)+'</a>. Фото уменьшено и переведено в WebP. Производная фотография распространяется по той же лицензии.</p>').join("")+
 '<label class="check"><input type="checkbox" id="photos" '+(photos?"checked":"")+'>Показывать доступные фотографии моделей</label>');
}
let returnToFit=null;
async function handle(act,el={dataset:{}}){
 if(fitBusy&&act!=="backup")return;
 if(act==="close"){
  if(fitBusy)return;
  if(returnToFit){const back=returnToFit;returnToFit=null;fitting=back.session;fitOrigin=back.origin;editSlot=back.slot;fitReturnToPlans=back.returnToPlans;fitSearch=false;syncDraft();updateFitting();return;}
  if(fitReturnToPlans&&fitting?.planId){await showPlans();return;}
  const origin=fitOrigin;await closePanel();await restoreOrigin(origin);return;
 }
 if(act==="credits"){credits();return;}
 if(act==="own"||act==="demo"){await load(act);history.replaceState(null,"",route("",act));scrollTo(0,0);return;}
 if(act==="retry-load"){sessions.delete(mode);await load(mode);return;}
 if(act==="backup"){download(unreadableRaw.has(mode)?"motorpg-original.json":"motorpg-garage.json",unreadableRaw.get(mode)||garage);showNotice("Личная копия подготовлена");return;}
 if(!guest&&unreadableRaw.has(mode)){showNotice("Исходные данные доступны для скачивания. Для изменений нужна совместимая версия.");return;}
 if(act==="guestset"){guestSet=Number(el.dataset.index);renderGuest();return;}
 if(act==="guest-try"){
  const candidate=cleanItem({slot:el.dataset.slot,name:el.dataset.name,type:el.dataset.type,color:el.dataset.color});
  await startModel(candidate);return;
 }
 if(act==="look"){await beginFitting({lookId:el.dataset.look||"sport",slot:"boots"});return;}
 if(act==="ideas"){await openIdeas();return;}
 if(act==="plans"){await showPlans();return;}
 if(act==="open-plan"){await openPlan(el.dataset.id);return;}
 if(guest)return;
 if(act==="find"){findSlot();return;}
 if(act==="find-slot"){await beginFitting({slot:el.dataset.slot,search:true,origin:fitOrigin||originState()});return;}
 if(act==="task-picker"){chooseTask();return;}
 if(act==="task"){await startTask(fitOrigin||originState());return;}
 if(act==="proposal"){
  const proposal=Fitting.recommendation(garage,garage.active);if(!proposal)return;
  if(proposal.planId){await openPlan(proposal.planId);return;}
  await startTask(originState(),proposal.key);return;
 }
 if(act==="hide-proposal"){
  const proposal=Fitting.recommendation(garage,garage.active);if(!proposal)return;
  garage=Fitting.dismiss(garage,proposal.key);const ok=await persist();render();showNotice(ok?"Предложение скрыто":"Предложение скрыто только в этой вкладке. Скачайте личную копию.");return;
 }
 if(act==="choose-fit"){
  const candidate=fitChoices[Number(el.dataset.index)];if(!candidate)return;
  await beginFitting({...fitChoiceOptions,candidate});return;
 }
 if(act==="all-fit-choices"){chooseCandidates(fitChoices,fitChoiceOptions,true);return;}
 if(act==="only-visual"){await beginFitting({...fitChoiceOptions,candidate:{...fitChoiceOptions.visual,visualOnly:true}});return;}
 if(act==="edit"){await openFit(el.dataset.slot);return;}
 if(act==="fit-view"){fitView=el.dataset.view==="base"?"base":"preview";updateFitting();return;}
 if(act==="fit-slot"){editSlot=el.dataset.slot;fitSearch=false;referenceOpen=false;syncDraft();updateFitting();return;}
 if(act==="fit-search"){fitSearch=!fitSearch;updateFitting();if(fitSearch)$("#query").focus({preventScroll:true});return;}
 if(act==="candidate"){
  const candidate=el.dataset.owned?garage.items.find(i=>i.id===el.dataset.owned):newItem(editSlot,el.dataset.name);
  if(!candidate)return;
  fitting=Fitting.selectCandidate(fitting,candidate,garage);fitSearch=false;fitView="preview";fitMessage="";fitMessageError=false;syncDraft();updateFitting();return;
 }
 if(act==="color"){
  if(!draft)return;draft.color=el.dataset.color;fitting=Fitting.selectCandidate(fitting,draft,garage);syncDraft(true);updateFitting();return;
 }
 if(act==="fit-bike"){
  returnToFit={session:structuredClone(fitting),origin:fitOrigin,slot:editSlot,returnToPlans:fitReturnToPlans};
  await beginFitting({slot:"bike",candidate:equipped("bike"),search:true,origin:fitOrigin});return;
 }
 if(act==="compare-reference"){referenceOpen=true;fitComparison=true;updateFitting();$("#referenceName").focus({preventScroll:true});return;}
 if(act==="set-reference"){
  const name=$("#referenceName")?.value.trim();if(!name)return;
  fitting.reference=Fitting.item(newItem(editSlot,name));referenceOpen=false;fitComparison=true;updateFitting();return;
 }
 if(act==="skip-reference"){referenceOpen=false;updateFitting();return;}
 if(act==="save-plan"){await saveCurrentPlan();return;}
 if(act==="backup-variant"){
  if(!fitting)return;const recovery=Fitting.savePlan({...garage,plans:[]},fitting);download("motorpg-pending-variant.json",recovery.garage);showNotice("Файл с этой примеркой подготовлен");return;
 }
 if(act==="apply-owned"){await applyOwned();return;}
 if(act==="own-item"||act==="apply"){await declareOwned();return;}
 if(act==="keep"){await keepCurrent();return;}
 if(act==="fit-back"){updateFitting();return;}
 if(act==="rebase-plan"){openRebase();return;}
 if(act==="rebase-set"){fitting=Fitting.rebase(fitting,garage,el.dataset.id);fitRebased=true;fitView="preview";syncDraft();updateFitting();return;}
 if(act==="delete-plan-confirm"){
  if(!fitting?.planId)return;const session=fitting,before=structuredClone(garage);fitBusy=true;
  garage=Fitting.removePlan(garage,session.planId);if(session.ruleKey)garage=Fitting.dismiss(garage,session);
  const ok=await persist();fitBusy=false;render();
  if(!ok){garage=before;sessions.set(mode,garage);render();fitRetryAction="delete-plan-confirm";fitMessage="Не удалось сохранить удаление. Вариант остаётся в «Планирую»";fitMessageError=true;updateFitting();return;}
  await showPlans();showNotice("Вариант убран из «Планирую»");return;
 }
 if(act==="remove"){
  if(!fitting)return;delete current().slots[editSlot];const ok=await persist();
  if(!ok){fitMessage="Изменение пока только в этой вкладке";fitMessageError=true;render();updateFitting();return;}
  await closePanel();render();showNotice("Вещь снята с комплекта и осталась в инвентаре");return;
 }
 if(act==="retry-save"){
  if(fitRetryAction){const retry=fitRetryAction;fitRetryAction="";await handle(retry);return;}
  fitBusy=true;const ok=await persist();fitBusy=false;fitMessage=ok?"Изменения сохранены в этом браузере":"Вариант пока только в этой вкладке";fitMessageError=!ok;updateFitting();render();return;
 }
 if(act==="copy"){
  if(garage.sets.length>=40){showNotice("Достигнут предел в 40 комплектов.");return;}
  modal(heading("Создать комплект")+'<p>Скопируем состав «'+esc(current().name)+'». Затем можно заменить отдельные вещи.</p><form id="newset"><label class="field">Название<input id="setname" maxlength="60" required autocomplete="off"></label><button class="primary">Создать комплект</button></form>');$("#setname").focus();return;
 }
 if(act==="set"){garage.active=el.dataset.id;activeSlot="";render();await persist();return;}
 if(act==="share"){guestScope="items";chosen=new Set();if(equipped("gloves"))chosen.add("gloves");else if(rowsOf(garage,current()).length)chosen.add(rowsOf(garage,current())[0].slot);share();return;}
 if(act==="link"){await makeLink();return;}
 if(act==="clipboard"){const field=$("#shareurl");try{await navigator.clipboard.writeText(field.value);showNotice("Ссылка скопирована");}catch{field.select();showNotice("Скопируйте ссылку из выделенного поля");}return;}
 if(act==="guestfile"){download("motorpg-guest.json",project(garage,guestScope,chosen));return;}
 if(act==="transfer"){transfer();return;}
 if(act==="old"){await previewImport(previousDrafts[Number(el.dataset.index)],true);return;}
 if(act==="recover"){modal(heading("Загрузить другую версию")+'<p>Скачаем ваш вариант, затем откроем последнее сохранение из другой вкладки.</p>'+button("reloadSaved","Скачать мой вариант и загрузить сохранённый","primary"));return;}
 if(act==="reloadSaved"){download("motorpg-unsaved.json",garage);sessions.delete(mode);conflicts.delete(mode);dirty.delete(mode);unavailable.delete(mode);await load(mode);return;}
 if((act==="restore"||act==="merge")&&incoming){
  const next=act==="merge"?mergeGarages(garage,incoming):structuredClone(incoming);
  if(act==="restore"&&(garage.items.length||garage.sets.length>1||garage.plans.length))download("motorpg-before-restore.json",garage);
  next.revision=revisions.get(mode)||0;garage=next;await closePanel();render();await persist();return;
 }
}
function reportActionError(err){
 fitBusy=false;
 if(fitting){fitMessage=err.message||"Не удалось выполнить действие.";fitMessageError=true;updateFitting();}
 else showNotice(err.message||"Не удалось выполнить действие.");
}
document.addEventListener("click",e=>{const el=e.target.closest("[data-act]");if(el&&!el.disabled)handle(el.dataset.act,el).catch(reportActionError);});
document.addEventListener("input",e=>{
 const el=e.target;if(el.id==="query"){updateCandidates();$("#candidate-list").scrollLeft=0;}
 if(el.id==="size"&&draft)draft.size=el.value;
 if(el.id==="note"&&draft)draft.note=el.value;
});
document.addEventListener("toggle",e=>{if(e.target.id==="fit-comparison")fitComparison=e.target.open;},true);
document.addEventListener("change",async e=>{
 try{
 const el=e.target;
 if(el.id==="shape"&&draft&&fitting){draft.type=el.value;fitting=Fitting.selectCandidate(fitting,draft,garage);syncDraft(true);updateFitting();}
 if(el.id==="fit-condition"&&fitting){fitting.constraint=el.value;fitComparison=true;updateFitting();}
 if(el.id==="photos"){photos=el.checked;render();}
 if(el.name==="scope"){guestScope=el.value;share();}
 if(el.dataset.share){el.checked?chosen.add(el.dataset.share):chosen.delete(el.dataset.share);share();}
 if(el.id==="import"&&el.files.length){
  const serial=++importNonce;incoming=null;$("#importPreview").textContent="Читаем файл…";
  try{const file=el.files[0];if(file.size>2000000)fail("Файл больше 2 МБ.");const data=JSON.parse(await file.text());if(serial===importNonce&&panel.open)await previewImport(data);}
  catch{if($("#importPreview"))$("#importPreview").textContent="Файл не поддерживается или повреждён. Текущий гараж сохранён.";}
 }
 }catch(err){reportActionError(err);}
});
document.addEventListener("submit",async e=>{
 if(e.target.id==="reference-form"){e.preventDefault();handle("set-reference").catch(reportActionError);return;}
 if(e.target.id!=="newset")return;e.preventDefault();const name=$("#setname").value.trim();if(!name)return;
 if(garage.sets.some(s=>s.name===name)){showNotice("Такой комплект уже есть.");return;}
 const s={id:uid(),name,slots:{...current().slots}};garage.sets.push(s);garage.active=s.id;await closePanel();render();persist();
});
async function boot(){
 const n=++generation;await closePanel(false);returnToFit=null;
 if(location.hash){let snap;try{snap=await openFragment(location.hash);}catch{snap={error:true};}
  if(n!==generation)return;guest=snap;guestSet=0;renderGuest();return;}
 const params=new URLSearchParams(location.search),entry=["try","task","look"].find(k=>params.has(k));
 if(entry){
  const value=params.get(entry);await load("own");history.replaceState(null,"",route("","own"));
  if(entry==="try"){const item=Fitting.resolveModel(value);if(item){await startModel(item);return;}}
  if(entry==="task"&&value==="boots-no-laces"){await startTask();return;}
  if(entry==="look"&&value==="sport"){await beginFitting({lookId:"sport",slot:"boots"});return;}
  modal(heading("Карточка недоступна")+'<p>Можно найти вещь по названию.</p>'+button("find","Найти вещь","primary"));return;
 }
 let target=params.get("garage");
 if(!["own","demo"].includes(target)){try{target=(await storageRead("own"))?"own":"demo";}catch{target="demo";}}
 if(n===generation)await load(target);
}
window.addEventListener("popstate",async()=>{
 if(closingHistory){const resolve=closingHistory;closingHistory=null;resolve();return;}
 if(fitBusy){history.pushState({...history.state,motorpgPanel:true},"",location.href);return;}
 if(panel.open&&returnToFit){const back=returnToFit;returnToFit=null;fitting=back.session;fitOrigin=back.origin;editSlot=back.slot;fitReturnToPlans=back.returnToPlans;fitSearch=false;history.pushState({...history.state,motorpgPanel:true},"",location.href);syncDraft();updateFitting();return;}
 if(panel.open){const origin=fitOrigin,toPlans=fitReturnToPlans&&fitting?.planId;await closePanel(false);returnToFit=null;if(toPlans){await showPlans();return;}await restoreOrigin(origin);return;}
 boot().catch(reportActionError);
});
window.addEventListener("hashchange",()=>boot().catch(reportActionError));boot().catch(reportActionError);
