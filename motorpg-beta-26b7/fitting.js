"use strict";
// Pure fitting operations. Only app.js chooses when to commit a returned garage.
const Fitting = (() => {
 const CATALOG_VERSION="2026-12-11", RULE_VERSION="boots-no-laces-1";
 const facts={
   "tcx-street-3-wp":{name:"TCX Street 3 WP",closure:"laces",closureText:"шнуровка",waterproof:true,
     url:"https://www.tcxboots.com/gb/en/street-3-wp---black-white-2017700063622.html",date:"2026-12-10"},
   "tcx-s-tr1-wp":{name:"TCX S-TR1 WP",closure:"zip",closureText:"боковая молния и липучка",waterproof:true,
     url:"https://www.tcxboots.com/gb/en/s-tr1-wp-mens-waterproof-motorcycle-boots---black-20179T7671W001.html",date:"2026-12-10"}
 };
 const modelId=raw=>raw?.slot==="boots"?Object.keys(facts).find(key=>searchKey(facts[key].name)===searchKey(raw.name))||"":"";
 const same=(a,b)=>!!a&&!!b&&a.slot===b.slot&&searchKey(a.name)===searchKey(b.name)&&a.type===b.type&&a.color===b.color;
 const copy=value=>structuredClone(value);
 function item(raw,ownedId){
   const value=cleanItem(raw),known=modelId(value);
   if(known)value.modelId=known;
   if(ownedId)value.ownedId=id(ownedId);
   else if(raw.ownedId)value.ownedId=id(raw.ownedId);
   return value;
 }
 function memberships(g,ownedId){return g.sets.filter(s=>Object.values(s.slots).includes(ownedId)).map(s=>s.name);}
 function ownedMatches(g,candidate){return g.items.filter(i=>same(i,candidate)).map(i=>item(i,i.id)).sort((a,b)=>a.ownedId.localeCompare(b.ownedId));}
 function resolvedItem(g,raw){
   const value=item(raw);delete value.ownedId;
   if(raw.visualOnly)return value;
   const explicit=raw.ownedId||raw.id;
   const existing=g?.items.find(i=>i.id===explicit&&same(i,value));
   if(existing){value.ownedId=existing.id;return value;}
   // A stale owned reference must not silently bind to a different physical pair.
   if(raw.ownedId)return value;
   if(g){const matches=ownedMatches(g,value);if(matches.length===1)value.ownedId=matches[0].ownedId;}
   return value;
 }
 function snapshot(g,setId=g.active){
   const set=g.sets.find(s=>s.id===setId);if(!set)fail("Исходного комплекта больше нет. Выберите комплект.");
   const rows={};for(const slot of slots){const i=g.items.find(v=>v.id===set.slots[slot]);if(i)rows[slot]=item(i,i.id);}
   return {setId:set.id,setName:set.name,items:rows};
 }
 function resolveModel(publicId){
   const record=facts[publicId];
   return record?item(newItem("boots",record.name)):null;
 }
 function look(lookId){
   if(lookId!=="sport")return null;
   return Object.fromEntries(gear.map(slot=>[slot,item(newItem(slot,MODELS.find(m=>m.slot===slot&&m.type==="sport").name))]));
 }
 function createDraft(g,setId=g.active,opts={}){
   const session={base:snapshot(g,setId),changes:{},goal:opts.goal||"",constraint:opts.constraint||"none",lookId:opts.lookId||"",reference:null,
     ruleKey:opts.ruleKey||"",planId:null,catalogVersion:CATALOG_VERSION,ruleVersion:RULE_VERSION};
   if(session.lookId){const values=look(session.lookId);if(!values)fail("Образ недоступен.");session.changes=values;}
   else if(opts.candidate){const candidate=resolvedItem(g,opts.candidate);session.changes[candidate.slot]=candidate;}
   else if(opts.slot){if(!slots.includes(opts.slot))fail();}
   if(!["","boots-no-laces"].includes(session.goal)||!["none","waterproof","low"].includes(session.constraint))fail();
   return session;
 }
 function selectCandidate(session,raw,g){
   const next=copy(session),candidate=resolvedItem(g,raw);next.changes[candidate.slot]=candidate;return next;
 }
 function scene(session,preview=true){
   const rows=copy(session.base.items);
   if(session.reference&&!rows[session.reference.slot])rows[session.reference.slot]=item(session.reference);
   if(preview)for(const [slot,value] of Object.entries(session.changes)){if(value===null)delete rows[slot];else rows[slot]=copy(value);}
   return rows;
 }
 function baseChanged(g,session){
   const set=g.sets.find(s=>s.id===session.base.setId);if(!set)return true;
   return JSON.stringify(snapshot(g,set.id))!==JSON.stringify(session.base);
 }
 function rebase(session,g,setId=g.active){
   const next=copy(session);next.base=snapshot(g,setId);next.catalogVersion=CATALOG_VERSION;next.ruleVersion=RULE_VERSION;
   if(next.reference&&next.base.items[next.reference.slot])next.reference=null;
   if(next.ruleKey){const current=g.items.find(i=>i.id===g.sets.find(s=>s.id===setId)?.slots.boots);next.ruleKey=current?dismissalKey(g,setId):"";}
   return next;
 }
 function planData(session,idValue,createdAt){
   return cleanPlan({id:idValue,createdAt,updatedAt:new Date().toISOString(),base:copy(session.base),changes:copy(session.changes),
     goal:session.goal||"",constraint:session.constraint||"none",lookId:session.lookId||"",reference:session.reference?item(session.reference):null,
     ruleKey:session.ruleKey||"",catalogVersion:session.catalogVersion||CATALOG_VERSION,ruleVersion:session.ruleVersion||RULE_VERSION});
 }
 function savePlan(g,session){
   const next=validateGarage(g),old=session.planId?next.plans.find(p=>p.id===session.planId):null;
   const now=new Date().toISOString(),plan=planData(session,old?.id||uid(),old?.createdAt||now);
   if(old){next.plans[next.plans.findIndex(p=>p.id===old.id)]=plan;return {garage:validateGarage(next),plan,created:false};}
   const samePlan=next.plans.find(p=>planSignature(p)===planSignature(plan));
   if(samePlan)return {garage:next,plan:samePlan,created:false};
   if(next.plans.length>=80)fail("В «Планирую» уже 80 вариантов. Уберите ненужный вариант перед сохранением.");
   next.plans.push(plan);return {garage:validateGarage(next),plan,created:true};
 }
 function openPlan(g,planId){
   const plan=g.plans.find(p=>p.id===planId);if(!plan)fail("Вариант больше не найден.");
   const session=copy(cleanPlan(plan));session.planId=session.id;delete session.id;delete session.createdAt;delete session.updatedAt;return session;
 }
 function sameEquipped(g,session){
   const changed=Object.entries(session.changes);if(changed.length!==1||!changed[0][1])return false;
   const [slot,candidate]=changed[0],base=session.base.items[slot];
   return !!candidate.ownedId&&candidate.ownedId===base?.ownedId&&same(candidate,base)&&!baseChanged(g,session);
 }
 function canApplyOwned(g,session){
   const changed=Object.entries(session.changes);
   if(changed.length!==1||session.lookId||baseChanged(g,session)||sameEquipped(g,session))return false;
   const [slot,candidate]=changed[0];
   if(!gear.includes(slot)||!candidate?.ownedId)return false;
   return g.items.some(i=>i.id===candidate.ownedId&&same(i,candidate));
 }
 function applyOwned(g,session){
   if(!canApplyOwned(g,session))fail("Сначала выберите нынешний комплект и точный вариант своей вещи.");
   const next=validateGarage(g),[slot,candidate]=Object.entries(session.changes)[0];
   const set=next.sets.find(s=>s.id===session.base.setId);set.slots[slot]=candidate.ownedId;next.active=set.id;
   if(session.planId)next.plans=next.plans.filter(p=>p.id!==session.planId);
   return validateGarage(next);
 }
 function removePlan(g,planId){const next=validateGarage(g);next.plans=next.plans.filter(p=>p.id!==planId);return next;}
 function dismissalKey(g,setId=g.active){
   const set=g.sets.find(s=>s.id===setId),i=g.items.find(i=>i.id===set?.slots.boots);
   return i?JSON.stringify([RULE_VERSION,set.id,"boots",i.id,i.name,i.type,i.color]):"";
 }
 function dismiss(g,sessionOrKey){
   const next=validateGarage(g),key=typeof sessionOrKey==="string"?sessionOrKey:sessionOrKey?.ruleKey;
   if(key&&!next.dismissed.includes(key)){next.dismissed.push(cleanDismissal(key));if(next.dismissed.length>200)next.dismissed.shift();}
   return next;
 }
 function factFor(value){return facts[modelId(value)]||null;}
 function taskCandidates(g,goal="boots-no-laces",setId=g.active){
   if(goal!=="boots-no-laces")return {satisfied:false,candidates:[]};
   const set=g.sets.find(s=>s.id===setId);if(!set)fail();
   const current=g.items.find(i=>i.id===set.slots.boots);
   if(factFor(current)?.closure==="zip")return {satisfied:true,candidates:[]};
   const ownCandidates=g.items.filter(i=>i.slot==="boots"&&i.id!==current?.id&&factFor(i)?.closure==="zip");
   ownCandidates.sort((a,b)=>{
     const rank=i=>g.sets.some(s=>s.id!==setId&&Object.values(s.slots).includes(i.id))?0:1;
     return rank(a)-rank(b)||a.name.localeCompare(b.name,"ru")||a.color.localeCompare(b.color,"ru")||a.id.localeCompare(b.id);
   });
   if(ownCandidates.length)return {satisfied:false,candidates:ownCandidates.map(i=>item(i,i.id))};
   return {satisfied:false,candidates:[resolveModel("tcx-s-tr1-wp")]};
 }
 function recommendation(g,setId=g.active){
   const set=g.sets.find(s=>s.id===setId);if(!set)return null;
   const current=g.items.find(i=>i.id===set.slots.boots);
   if(factFor(current)?.closure!=="laces")return null;
   const key=dismissalKey(g,setId);if(g.dismissed.includes(key))return null;
   const result=taskCandidates(g,"boots-no-laces",setId);if(!result.candidates.length)return null;
   const candidate=result.candidates[0],names=candidate.ownedId?memberships(g,candidate.ownedId).filter(n=>n!==set.name):[];
   const base=snapshot(g,setId);
   const saved=g.plans.find(p=>p.base.setId===set.id&&JSON.stringify(p.base)===JSON.stringify(base)&&p.changes.boots&&same(p.changes.boots,candidate));
   const title=saved?"Вы отложили "+candidate.name+" для «"+set.name+"»":candidate.ownedId?
     "Ваша пара "+candidate.name+" на молнии уже есть "+(names.length?"в комплекте «"+names.join("», «")+"»":"среди запасных вещей")+". Примерить её к комплекту «"+set.name+"»?":
     "У ваших "+current.name+" шнуровка. Хотите посмотреть, как с этим комплектом выглядят мотоботы на молнии?";
   return {key,goal:"boots-no-laces",slot:"boots",candidates:result.candidates,planId:saved?.id||null,title};
 }
 function comparison(base,candidate,constraint="none"){
   const a=factFor(base),b=factFor(candidate),entries=[];
   for(const f of [a,b])if(f&&!entries.some(e=>e.name===f.name))entries.push({name:f.name,text:f.name+" — "+f.closureText+". Производитель указывает водонепроницаемую мембрану T-DRY.",url:f.url,date:f.date});
   let assessment="",constraintStatus="";
   if(b&&a){
     if(b.closure==="zip"&&a.closure==="laces")assessment="Получаете застёжку без шнурков.";
     else if(b.closure===a.closure)assessment="По проверенным сведениям тип застёжки сохраняется.";
     else assessment="У примеряемой пары — "+b.closureText+".";
   }else if(b)assessment="У кандидата заявлены "+b.closureText+" и водонепроницаемая мембрана T-DRY.";
   if(constraint==="waterproof"){
     constraintStatus=a&&b?"Сохраняется":b?"У кандидата заявлено":"Нет данных";
     if(a&&b)assessment+=(assessment?" ":"")+"Сохраняете заявленную водозащиту.";
   }else if(constraint==="low"){
     constraintStatus=candidate?(candidate.type==="city"?"На иллюстрации — низкий силуэт":"На иллюстрации — высокое голенище"):"Нет данных";
     if(candidate)assessment+=(assessment?" ":"")+(candidate.type==="city"?"На райдере выбран низкий силуэт обуви.":"Если хотите сохранить низкий силуэт, посмотрите на голенище — на райдере оно высокое.")+" Выбранная иллюстрация не подтверждает высоту реальной модели.";
   }
   if(a&&b&&base.type!==candidate.type&&constraint!=="low")assessment+=" На райдере вместо "+(base.type==="city"?"низких мотокед":"высокого голенища")+" будет "+(candidate.type==="city"?"низкий силуэт обуви":"высокое голенище")+".";
   let unknown="Посадку, удобство ходьбы и ощущения в дождь по этим сведениям определить нельзя.";
   if(!a&&!b)unknown="Для сравнения характеристик пока мало данных. Можно посмотреть образ.";
   else if(!a)unknown="Как застёгивается ваша вещь и есть ли у неё водозащита, пока неизвестно. "+unknown;
   else if(!b)unknown="Для примеряемой вещи проверенных характеристик пока нет. "+unknown;
   return {facts:entries,assessment,unknown,constraintStatus,sameSilhouette:!!base&&!!candidate&&base.slot===candidate.slot&&base.type===candidate.type};
 }
 function compare(session,slot=Object.keys(session.changes)[0]){
   const base=scene(session,false)[slot],candidate=scene(session,true)[slot];
   return {...comparison(base,candidate,session.constraint),updated:session.catalogVersion!==CATALOG_VERSION||session.ruleVersion!==RULE_VERSION};
 }
 return {CATALOG_VERSION,RULE_VERSION,catalogVersion:CATALOG_VERSION,ruleVersion:RULE_VERSION,item,modelId,memberships,ownedMatches,snapshot,resolveModel,look,createDraft,selectCandidate,scene,baseChanged,rebase,
   savePlan,openPlan,sameEquipped,canApplyOwned,applyOwned,removePlan,dismissalKey,dismiss,taskCandidates,recommendation,comparison,compare};
})();
