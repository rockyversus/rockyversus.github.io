"use strict";
const PRIVATE_NOTE="QA_PRIVATE_NOTE_DO_NOT_SHARE", PRIVATE_SIZE="QA_SIZE_43";
const GEAR=["helmet","jacket","gloves","pants","boots"];
const clone=value=>structuredClone(value), json=value=>JSON.stringify(value);
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==="object"?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function assert(value,message){if(!value)throw Error(message);}
function equal(a,b,message){assert(json(canonical(a))===json(canonical(b)),message+"\nExpected: "+json(b)+"\nActual: "+json(a));}
async function wait(test,message,timeout=6500){const start=Date.now();while(Date.now()-start<timeout){const value=await test();if(value)return value;await delay(35);}throw Error("Timed out: "+message);}
function fixture(){
  const item=(id,slot,name,type,color="auto")=>({id,slot,name,type,color,size:slot==="boots"?PRIVATE_SIZE:"",note:slot==="boots"?PRIVATE_NOTE:""});
  const slots={bike:"bike-white",helmet:"helmet-city",jacket:"jacket-city",gloves:"gloves-city",pants:"pants-city",boots:"boots-city"};
  return {format:"motorpg-garage",version:2,id:"qa-garage",revision:0,active:"set-city",items:[
    item("bike-white","bike","Triumph Speed Triple 1050 R 2016","road","white"),
    item("helmet-city","helmet","Arai Quantic","city","black"),
    item("jacket-city","jacket","LS2 Apex","sport","black"),
    item("gloves-city","gloves","FIVE RFX1","sport","bw"),
    item("pants-city","pants","LS2 MP156 Travel","tour","black"),
    item("boots-city","boots","TCX Street 3 WP","city"),
    item("boots-sport","boots","TCX S-TR1 WP","sport"),
    item("jacket-spare","jacket","REV’IT! Sand 4 H2O","tour")
  ],sets:[{id:"set-city",name:"Город",slots},{id:"set-sport",name:"Спорт",slots:{...slots,boots:"boots-sport"}}]};
}
const frames=document.querySelector("#frames"), results=[];
let runId="", frameCounter=0;
async function newFrame(query="?garage=own",width=390,height=844,scope=null){
  const frame=document.createElement("iframe");
  frame.name=scope||("motorpg-qa-"+runId+"-"+(++frameCounter));
  frame.style.width=width+"px";frame.style.height=height+"px";frame.title="MOTORPG QA "+frameCounter;
  frame.src="../qa-frame.html"+query;frames.append(frame);
  await wait(()=>frame.contentWindow?.motorpgQA?.ready(),"application boot");
  await frame.contentWindow.motorpgQA.idle();
  return frame;
}
const doc=f=>f.contentDocument, qa=f=>f.contentWindow.motorpgQA, state=f=>qa(f).state();
const one=(f,selector)=>doc(f).querySelector(selector);
const text=f=>doc(f).body.innerText;
const panelText=f=>one(f,"#panel").innerText;
async function visible(f,selector){
  const el=await wait(()=>one(f,selector),selector);
  const details=[];for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==="DETAILS"&&!p.open&&!p.querySelector(":scope > summary")?.contains(el))details.push(p);
  for(const d of details.reverse())d.querySelector("summary").click();
  el.scrollIntoView({block:"nearest"});
  assert(el.getClientRects().length>0,"Control is not rendered: "+selector);
  assert(!el.disabled,"Control is disabled: "+selector);return el;
}
async function click(f,selector){const el=await visible(f,selector);el.click();await delay(45);await qa(f).idle();await delay(30);}
const act=(f,name,suffix="")=>click(f,'[data-act="'+name+'"]'+suffix);
async function fill(f,selector,value,event="input"){const el=await visible(f,selector);el.value=value;el.dispatchEvent(new f.contentWindow.Event(event,{bubbles:true}));await delay(35);}
async function close(f){if(one(f,"#panel").open){await click(f,'#panel [data-act="close"]');await wait(()=>!one(f,"#panel").open,"dialog close");await delay(380);}}
async function reload(f,query="?garage=own"){
  f.src="../qa-frame.html"+query;await wait(()=>qa(f)?.ready()&&f.contentWindow.location.search.includes(query.slice(1).split("&")[0]),"reload").catch(()=>{});
  await delay(120);await wait(()=>qa(f)?.ready(),"reloaded app");await qa(f).idle();
}
async function stored(f){
  return new Promise((resolve,reject)=>{const r=indexedDB.open(qa(f).database,1);r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result;const q=db.transaction("garages").objectStore("garages").get("own");q.onsuccess=()=>{db.close();resolve(q.result||null);};q.onerror=()=>{db.close();reject(q.error);};};});
}
async function seedRawStorage(database,value){
  assert(database.startsWith("motorpg-qa-"),"Refusing non-test database");
  await new Promise((resolve,reject)=>{const r=indexedDB.open(database,1);r.onupgradeneeded=()=>r.result.createObjectStore("garages");r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction("garages","readwrite");tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};tx.objectStore("garages").put(value,"own");};});
}
async function importData(f,data,merge=false){
  await close(f);await act(f,"transfer");
  const transfer=new f.contentWindow.DataTransfer();
  transfer.items.add(new f.contentWindow.File([json(data)],"qa-garage.json",{type:"application/json"}));
  const input=one(f,"#import");input.files=transfer.files;input.dispatchEvent(new f.contentWindow.Event("change",{bubbles:true}));
  await act(f,merge?"merge":"restore");await wait(()=>!one(f,"#panel").open,"import completes");await qa(f).idle();
}
async function seeded(width=390,height=844){const f=await newFrame("?garage=own",width,height);await importData(f,fixture());return f;}
async function save(f,count=1){await act(f,"save-plan");await wait(async()=>((await stored(f))?.plans||[]).length===count,"saved plans "+count);return stored(f);}
async function openPlan(f,id=null){await close(f);await act(f,"plans");await click(f,'#plans-list [data-act="open-plan"]'+(id?'[data-id="'+id+'"]':""));}
async function choose(f,name){if(!one(f,"#query"))await act(f,"fit-search");await fill(f,"#query",name);await act(f,"candidate");}
async function download(f,selector){const count=qa(f).downloads.length;await click(f,selector);await wait(()=>qa(f).downloads[count]?.text!==null&&!!qa(f).downloads[count],"JSON download");return JSON.parse(qa(f).downloads[count].text);}
function cleanErrors(){for(const f of frames.querySelectorAll("iframe"))assert(!qa(f).errors.length,"Uncaught app error: "+qa(f).errors.join("; "));}
const cases={
  async direct_entry_plan(){
    const f=await newFrame("?try=tcx-s-tr1-wp");await wait(()=>one(f,'[data-act="save-plan"]'),"direct fitting");
    assert(state(f).mode==="own","Direct entry opened demo");assert(panelText(f).includes("Пока не указана"),"Empty base was not labelled");
    const first=await save(f);assert(first.items.length===0,"Planning created ownership");assert(first.sets.every(s=>!Object.keys(s.slots).length),"Planning equipped an item");
    const planId=first.plans[0].id;await reload(f);await openPlan(f,planId);assert(panelText(f).includes("На момент сохранения"),"Saved snapshot label absent");
    const again=await save(f);equal(again.plans.map(p=>p.id),[planId],"Reopening/update duplicated a plan");
    return "Прямой вход в пустой свой гараж; план сохранён после перезапуска без владения и дубля";
  },
  async own_pair_plan_apply(){
    const f=await seeded(), before=await stored(f);
    assert(before.version===3,"v2 not migrated to v3");equal(before.items,fixture().items,"v2 items changed during migration");equal(before.sets,fixture().sets,"v2 sets changed during migration");
    await act(f,"proposal");assert(panelText(f).includes("Спорт"),"Own-pair membership not explained");
    assert(one(f,'[data-act="apply-owned"]'),"Own pair cannot be equipped");const planned=await save(f);
    equal(planned.items,before.items,"Plan changed inventory");equal(planned.sets,before.sets,"Plan changed real sets");
    await openPlan(f);await act(f,"apply-owned");const after=await stored(f);
    equal(after.items,before.items,"Applying own pair duplicated or mutated inventory");assert(after.plans.length===0,"Applied plan was not removed");
    for(const set of after.sets)assert(set.slots.boots==="boots-sport","Shared pair reference lost in "+set.name);
    return "Личный файл v2 мигрировал; своя пара из «Спорта» надета в «Город» без нового экземпляра";
  },
  async snapshot_and_explicit_rebase(){
    const f=await seeded();await act(f,"proposal");const initial=await save(f), plan=initial.plans[0];
    await close(f);await act(f,"edit",'[data-slot="jacket"]');await choose(f,"REV’IT! Sand 4 H2O");await act(f,"apply-owned");
    equal((await stored(f)).plans[0],plan,"Changing real set rewrote a saved snapshot");
    await openPlan(f,plan.id);assert(panelText(f).includes("изменился"),"Changed base notice absent");
    await act(f,"fit-view",'[data-view="base"]');equal(state(f).fitting.base.items.jacket.name,"LS2 Apex","Saved base uses current jacket");
    await act(f,"rebase-plan");const rebased=await save(f);equal(rebased.plans.map(p=>p.id),[plan.id],"Rebase changed plan identity");
    equal(rebased.plans[0].base.items.jacket.name,"REV’IT! Sand 4 H2O","Explicit rebase did not use present set");
    return "Старый вид сохранён при изменении комплекта; явный перенос обновил основу того же плана";
  },
  async full_look_and_same_silhouette(){
    const f=await newFrame(), data=fixture();
    Object.assign(data.items.find(i=>i.slot==="helmet"),{name:"SHOEI XR-1100",type:"sport"});
    await importData(f,data);await act(f,"ideas");await act(f,"look",'[data-look="sport"]');
    assert(doc(f).querySelectorAll('[data-act="fit-slot"]').length===5,"Whole look lacks five slot selectors");
    equal(state(f).fitting.base.items.bike.name,fixture().items[0].name,"Look replaced own motorcycle");
    const before=await stored(f), after=await save(f);equal(after.items,before.items,"Whole look created ownership");equal(after.sets,before.sets,"Whole look changed real set");
    equal(Object.keys(after.plans[0].changes).sort(),GEAR.slice().sort(),"Whole look did not save five pieces");
    await close(f);await act(f,"edit",'[data-slot="helmet"]');await choose(f,"AGV X-Vent R");
    assert(panelText(f).includes("AGV X-Vent R"),"Helmet model not labelled");
    const comparison=one(f,"#fit-comparison");if(!comparison.open)await click(f,"#fit-comparison > summary");
    assert(panelText(f).includes("Силуэт тот же"),"Same silhouette not explained for two different helmet names");
    assert(panelText(f).includes("SHOEI XR-1100"),"Original helmet name disappeared in same-silhouette comparison");
    return "Образ меняет пять слотов, сохраняет свой мотоцикл и отдельное владение; карточка показывает выбранное название";
  },
  async unknown_reference_and_condition(){
    const f=await newFrame("?try=tcx-s-tr1-wp");await act(f,"compare-reference");
    const name='Мои серые ботинки <img src=x onerror=alert(1)>';
    await fill(f,"#referenceName",name);await act(f,"set-reference");await fill(f,"#fit-condition","waterproof","change");
    assert(panelText(f).includes("Для сравнения"),"Reference masquerades as owned");
    assert(panelText(f).includes("Нет данных"),"Unknown own pair is not explicitly labelled «Нет данных»");
    assert(panelText(f).includes("У кандидата заявлено"),"Candidate-only waterproof evidence lost");
    assert(!one(f,'img[src="x"]'),"Unknown name executed as HTML");const after=await save(f);
    equal(after.plans[0].reference.name,name,"Unknown reference lost");assert(after.items.length===0,"Comparison-only reference became owned");
    return "Неизвестная своя вещь хранится только для сравнения; неизвестные свойства и заявление TCX разделены";
  },
  async cancel_keep_and_hide(){
    const f=await seeded(), before=await stored(f);await act(f,"proposal");
    one(f,"#panel").dispatchEvent(new f.contentWindow.Event("cancel",{cancelable:true}));await wait(()=>!one(f,"#panel").open,"Escape closes fitting");await delay(400);
    await reload(f);assert(one(f,'[data-act="proposal"]'),"Escape suppressed recommendation");
    await act(f,"proposal");f.contentWindow.history.back();await wait(()=>!one(f,"#panel").open,"Back closes fitting");await delay(80);
    await act(f,"proposal");await act(f,"keep");await reload(f);assert(!one(f,'[data-act="proposal"]'),"Keep did not suppress recommendation");
    equal((await stored(f)).items,before.items,"Exit changed inventory");assert(!(await stored(f)).plans.length,"Exit created a plan");
    await act(f,"ideas");await act(f,"task-picker");await act(f,"task");assert(panelText(f).includes("TCX S-TR1 WP"),"Manual task blocked after dismissal");
    const f2=await seeded();await act(f2,"hide-proposal");await reload(f2);assert(!one(f2,'[data-act="proposal"]'),"Hide did not survive reload");
    return "Отмена/Escape/Назад сохраняют подсказку; оставить/скрыть гасят её, ручной вход остаётся";
  },
  async private_roundtrip_guest_whitelist(){
    const f=await seeded();await act(f,"edit",'[data-slot="boots"]');await choose(f,"QA будущие серые мотоботы");await save(f);await close(f);
    const personal=await download(f,'[data-act="backup"]');assert(json(personal).includes(PRIVATE_NOTE),"Private note lost in private export");assert(personal.plans.length===1,"Private export omitted plan");
    await act(f,"share");await fill(f,'input[name="scope"][value="all"]',"all","change");
    const guest=await download(f,'#panel [data-act="guestfile"]');
    for(const forbidden of [PRIVATE_NOTE,PRIVATE_SIZE,"QA будущие серые мотоботы",'"plans"','"dismissed"','"goal"','"constraint"','"baseSetId"','"ownedId"'])assert(!json(guest).includes(forbidden),"Guest leak: "+forbidden);
    const target=await newFrame();await importData(target,personal);let restored=await stored(target);
    for(const field of ["items","sets","plans"])equal(restored[field],personal[field],"Roundtrip changed "+field);
    await importData(target,personal,true);restored=await stored(target);assert(restored.plans.length===1&&restored.sets.length===2,"Reimport duplicated plans/sets");
    return "Личная JSON-копия переносит план/заметки; гостевая исключает их; повторный импорт идемпотентен";
  },
  async import_conflict_preserves_both(){
    const f=await seeded();await act(f,"proposal");const own=await save(f);const incoming=clone(own);
    incoming.items.find(i=>i.id==="boots-city").name="QA другая исходная обувь";
    incoming.sets[0].name="Город после внешнего редактирования";
    incoming.plans[0].base.setName=incoming.sets[0].name;
    incoming.plans[0].base.items.boots.name="QA другая исходная обувь";
    incoming.plans[0].changes.boots.color="red";
    await importData(f,incoming,true);const merged=await stored(f);
    assert(merged.plans.length===2,"Conflicting plan ID lost one variant");assert(new Set(merged.plans.map(p=>p.id)).size===2,"Conflicting IDs were not remapped");
    const variant=merged.plans.find(p=>p.changes.boots.color==="red");assert(variant,"Imported variant missing");
    const mapped=merged.sets.find(s=>s.id===variant.base.setId);assert(mapped&&mapped.name===incoming.sets[0].name,"Imported plan set reference points at wrong base");
    const boots=merged.items.find(i=>i.id===variant.base.items.boots.ownedId);assert(boots?.name==="QA другая исходная обувь","Imported owned reference points at wrong item");
    await importData(f,incoming,true);assert((await stored(f)).plans.length===2,"Repeated conflict import duplicated variants");
    return "Конфликтующие ID плана, комплекта и вещи сохранены с переназначением ссылок; повторный импорт без дубля";
  },
  async invalid_import_non_destructive(){
    const f=await seeded(), before=await stored(f);await act(f,"transfer");
    const transfer=new f.contentWindow.DataTransfer();transfer.items.add(new f.contentWindow.File([json({...fixture(),version:99})],"invalid.json",{type:"application/json"}));
    one(f,"#import").files=transfer.files;one(f,"#import").dispatchEvent(new f.contentWindow.Event("change",{bubbles:true}));
    await wait(()=>one(f,"#importPreview").innerText.includes("не поддерживается"),"invalid version rejected");equal(await stored(f),before,"Invalid file changed persisted garage");
    return "Неизвестная версия файла отклонена без изменения гаража";
  },
  async storage_failure_keeps_download(){
    const f=await newFrame("?try=tcx-s-tr1-wp");await wait(()=>one(f,'[data-act="save-plan"]'),"direct fitting");qa(f).failWrites();await act(f,"save-plan");
    assert(panelText(f).includes("только в этой вкладке"),"Storage failure falsely reports success");assert(!panelText(f).includes("Вариант сохранён"),"False successful-save headline");
    const copy=await download(f,'#panel [data-act="backup"]');assert(copy.plans.length===1,"Unsaved plan unavailable in private file");
    const durable=await stored(f);assert(!durable||!durable.plans.length,"Quota failure unexpectedly persisted");
    return "При отказе IndexedDB нет ложного успеха; несохранённый план можно скачать";
  },
  async two_tab_conflict_keeps_both(){
    const first=await seeded(), second=await newFrame("?try=tcx-s-tr1-wp",390,844,qa(first).database);
    await wait(()=>one(second,'[data-act="save-plan"]'),"second tab fitting");await act(first,"proposal");const committed=await save(first);
    await act(second,"color",'[data-color="red"]');await act(second,"save-plan");
    assert(text(second).includes("Другая вкладка"),"Concurrent revision conflict not reported");equal((await stored(second)).plans,committed.plans,"Stale tab overwrote newer persisted plan");
    const recovery=await download(second,'#panel [data-act="backup"]');assert(recovery.plans.some(p=>p.changes.boots?.color==="red"),"Conflicted local variant unavailable for download");
    return "Вторая вкладка не перезаписывает новое сохранение; её отдельный вариант доступен в копии";
  },
  async future_storage_format_preserved(){
    const scope="motorpg-qa-"+runId+"-future",raw={...fixture(),version:99,futureOnly:{marker:"QA_FUTURE_FIELDS_MUST_SURVIVE",extra:[1,2,3]}};
    await seedRawStorage(scope,raw);const f=await newFrame("?try=tcx-s-tr1-wp",390,844,scope);
    assert(text(f).toLowerCase().includes("нужна другая версия"),"Unknown persisted version was shown as empty garage");
    assert(!one(f,'[data-act="edit"]')&&!one(f,'[data-act="save-plan"]'),"Unknown persisted data remained editable");
    const exported=await download(f,'[data-act="backup"]');equal(exported,raw,"Recovery export dropped unknown fields or became empty");
    await act(f,"retry-load");equal(await stored(f),raw,"Retry or deep entry overwrote unknown persisted data");
    return "Неизвестный формат IndexedDB блокирует редактирование; исходный JSON со всеми полями скачивается и не перезаписывается";
  },
  async failed_apply_delete_keep_plan(){
    for(const operation of ["apply-owned","delete-plan-confirm"]){
      const f=await seeded();await act(f,"proposal");const before=await save(f);await openPlan(f,before.plans[0].id);qa(f).failWrites();
      if(operation==="delete-plan-confirm")await act(f,"keep");await act(f,operation);
      assert(panelText(f).includes(operation==="apply-owned"?"Замена не записана":"Не удалось сохранить удаление"),"Failed "+operation+" reported no failure");
      equal(await stored(f),before,"Failed "+operation+" changed persisted garage");
      const recovery=await download(f,'#panel [data-act="backup"]');
      equal(recovery.items,before.items,"Failed "+operation+" changed local ownership");equal(recovery.sets,before.sets,"Failed "+operation+" changed equipped references");
      equal(recovery.plans.map(p=>p.id),before.plans.map(p=>p.id),"Failed "+operation+" removed recoverable plan");
    }
    return "Отказ записи при надевании и удалении оставляет план и реальные вещи в базе и в скачиваемой копии";
  },
  async responsive_layout(){
    const checked=[];
    for(const [w,h] of [[360,844],[390,844],[1440,900]]){
      const f=await seeded(w,h);f.contentWindow.scrollTo(0,0);await delay(80);
      assert(doc(f).documentElement.scrollWidth<=f.contentWindow.innerWidth+1,"Main page horizontal overflow at "+w);
      for(const slot of GEAR){const rect=one(f,'[data-act="edit"][data-slot="'+slot+'"]').getBoundingClientRect();assert(rect.width>0&&rect.left>=-1&&rect.right<=w+1,"Slot outside horizontal viewport: "+slot+" / "+w);if(w<500)assert(rect.bottom<=h+1,"Slot below first screen: "+slot+" bottom="+Math.round(rect.bottom)+" / "+w);}
      await act(f,"proposal");const dialog=one(f,"#panel");assert(dialog.scrollWidth<=dialog.clientWidth+1,"Fitting horizontal overflow at "+w);
      for(const view of ["base","preview"])await act(f,"fit-view",'[data-view="'+view+'"]');
      checked.push(w+"×"+h);if(w!==390)f.remove();
    }
    frames.scrollIntoView({block:"start"});
    return "Без горизонтального выхода: "+checked.join(", ")+"; на мобильных пять слотов в первом экране";
  }
};
const select=document.querySelector("#case");for(const key of Object.keys(cases)){const option=document.createElement("option");option.value=key;option.textContent=key;select.append(option);}
function report(){document.querySelector("#report").textContent=JSON.stringify({kind:"real browser DOM acceptance",real_device:false,date:new Date().toISOString(),results,passed:results.filter(x=>x.status==="PASS").length,failed:results.filter(x=>x.status==="FAIL").length},null,2);}
async function run(names){
  document.querySelectorAll("button").forEach(b=>b.disabled=true);runId=Date.now().toString(36);results.length=0;document.querySelector("#results").textContent="";
  for(const name of names){
    frames.replaceChildren();document.querySelector("#run-status").textContent="Выполняется: "+name;const started=performance.now();let result;
    try{const detail=await cases[name]();cleanErrors();result={name,status:"PASS",detail};}
    catch(error){result={name,status:"FAIL",detail:String(error.message),stack:String(error.stack)};}
    result.duration_ms=Math.round(performance.now()-started);results.push(result);
    const tr=document.createElement("tr");tr.className=result.status;for(const value of [name,result.status,result.detail]){const td=document.createElement("td");td.textContent=value;tr.append(td);}document.querySelector("#results").append(tr);report();
  }
  document.querySelector("#run-status").textContent="Завершено: "+results.filter(x=>x.status==="PASS").length+" пройдено; "+results.filter(x=>x.status==="FAIL").length+" ошибок";
  document.querySelectorAll("button").forEach(b=>b.disabled=false);
}
document.querySelector("#run").onclick=()=>run(Object.keys(cases));
document.querySelector("#rerun").onclick=()=>run(results.filter(r=>r.status==="FAIL").map(r=>r.name));
document.querySelector("#selected").onclick=()=>run(select.value?[select.value]:Object.keys(cases));
if(new URLSearchParams(location.search).has("auto"))run(Object.keys(cases));
