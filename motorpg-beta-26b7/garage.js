"use strict";
const slots = ["bike","helmet","jacket","gloves","pants","boots"];
const gear = slots.slice(1);
const labels = {bike:"Мотоцикл",helmet:"Шлем",jacket:"Куртка",gloves:"Перчатки",pants:"Штаны",boots:"Обувь"};
const bikeTypes = {road:"Нейкед",sportbike:"Спортбайк",adv:"Турэндуро",cruiser:"Круизер",cafe:"Кафе-рейсер",generic:"Тип не указан"};
const styles = {city:"Город",sport:"Спорт",tour:"Туринг"};
const colors = {auto:["Исходный образ",""],neutral:["Без расцветки","#656965"],white:["Белый","#deded6"],bw:["Чёрно-белый","#c5c7bd"],black:["Чёрный","#302f30"],red:["Красный","#bf302f"],blue:["Синий","#305ca1"],green:["Зелёный","#578047"],orange:["Оранжевый","#c6602b"]};
const brands = {ktm:"orange",ducati:"red",kawasaki:"green",yamaha:"blue"};
const bikes = [
 ["Triumph Speed Triple 1050 R, 2016","road","white"],["Royal Enfield Continental GT 650","cafe"],
 ["KTM 790 Duke","road"],["Ducati Panigale V4","sportbike"],["Kawasaki Ninja 650","sportbike"],
 ["Yamaha MT-07","road"],["BMW R 1250 GS","adv"],["Harley-Davidson Iron 883","cruiser"]
];
const records = [...MODELS,{slot:"jacket",name:"REV’IT! Eclipse 2",type:"tour"},{slot:"gloves",name:"FIVE Stunt Evo 2",type:"city"},
 ...bikes.map(([name,type,color])=>({name,slot:"bike",type,color}))];
const norm = value => value.toLowerCase().replaceAll("ё","е").normalize("NFKC").replace(/[’'!.,\s–-]+/gu," ").trim();
const searchKey = value => norm(value).replace(/(?:ревит|рев ит)/gu,"rev it").replace(/файв/gu,"five").replace(/триумф/gu,"triumph").replace(/араи|арай/gu,"arai").replace(/ямаха/gu,"yamaha").replace(/дука́?ти/gu,"ducati").replace(/кавасаки/gu,"kawasaki").replaceAll(" ","");
const modelFor = i => i && records.find(m=>m.slot===i.slot && searchKey(m.name)===searchKey(i.name));
const uid = () => crypto.randomUUID();
const own = (obj,key) => Object.hasOwn(obj,key);
const esc = value => String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function newItem(slot,name) {
 const m=modelFor({slot,name});
 const defaultColor = {"FIVE RFX1":"bw","Held Sambia":"black","LS2 Apex":"black","Arai Quantic":"black","LS2 MP156 Travel":"black"}[name];
 return {id:uid(),slot,name,type:m?.type||(slot==="bike"?"generic":"city"),color:m?.color||defaultColor||(m?"auto":"neutral"),size:"",note:""};
}
function emptyGarage(){
 const set={id:uid(),name:"Город",slots:{}};
 return {format:"motorpg-garage",version:3,id:uid(),revision:0,active:set.id,sets:[set],items:[],plans:[],dismissed:[]};
}
function example(){
 const g=emptyGarage();
 const city=[bikes[0][0],"Arai Quantic","LS2 Apex","FIVE RFX1","LS2 MP156 Travel","TCX Street 3 WP"];
 const variants=[["Город",city],["Лето",city.map(x=>x==="FIVE RFX1"?"Held Sambia":x)],["Спорт",[bikes[3][0],...gear.map(s=>MODELS.find(m=>m.slot===s&&m.type==="sport").name)]],["Туринг",[bikes[6][0],...gear.map(s=>MODELS.find(m=>m.slot===s&&m.type==="tour").name)]]];
 for(const [index,[name,names]] of variants.entries()){
   const set=index?{id:uid(),name,slots:{}}:g.sets[0];
   if(index)g.sets.push(set);
   slots.forEach((slot,k)=>{
     let i=g.items.find(i=>i.slot===slot&&i.name===names[k]);
     if(!i){i=newItem(slot,names[k]);g.items.push(i);}
     set.slots[slot]=i.id;
   });
 }
 return g;
}
function fail(message="Неподдерживаемый или повреждённый файл."){throw Error(message);}
function str(v,max,empty=false){if(typeof v!=="string"||v.length>max||(!empty&&!v.trim()))fail();return v;}
function obj(v){if(!v||typeof v!=="object"||Array.isArray(v))fail();return v;}
function id(v){if(!/^[a-zA-Z0-9_-]{1,80}$/.test(str(v,80)))fail();return v;}
function cleanItem(raw,privateFields=false){
 obj(raw);
 const slot=raw.slot;
 if(!slots.includes(slot))fail();
 const name=str(raw.name,155), defaults=newItem(slot,name);
 const type=raw.type??defaults.type, color=raw.color??defaults.color;
 if(!own(slot==="bike"?bikeTypes:styles,type)||!own(colors,color))fail();
 const item={slot,name,type,color};
 if(privateFields)Object.assign(item,{id:id(raw.id),size:str(raw.size??"",55,true),note:str(raw.note??"",480,true)});
 return item;
}
function cleanFitItem(raw){
 const value=cleanItem(raw);
 if(raw.modelId!==undefined)value.modelId=id(raw.modelId);
 if(raw.ownedId!==undefined)value.ownedId=id(raw.ownedId);
 return value;
}
function cleanFitRows(raw,nullable=false){
 const entries=Object.entries(obj(raw));
 if(entries.length>6)fail();
 return Object.fromEntries(entries.sort(([a],[b])=>slots.indexOf(a)-slots.indexOf(b)).map(([slot,value])=>{
   if(!slots.includes(slot))fail();
   if(value===null&&nullable)return [slot,null];
   const item=cleanFitItem(value);if(item.slot!==slot)fail();return [slot,item];
 }));
}
function cleanPlan(raw){
 obj(raw);const base=obj(raw.base),changes=cleanFitRows(raw.changes,true);
 if(!Object.keys(changes).length)fail();
 const date=value=>{str(value,40);if(!/^\d{4}-\d{2}-\d{2}T/.test(value)||!Number.isFinite(Date.parse(value)))fail();return value;};
 if(!["","boots-no-laces"].includes(raw.goal)||!["none","waterproof","low"].includes(raw.constraint)||!["","sport"].includes(raw.lookId))fail();
 const reference=raw.reference===null||raw.reference===undefined?null:cleanFitItem(raw.reference);
 if(reference)delete reference.ownedId;
 return {id:id(raw.id),createdAt:date(raw.createdAt),updatedAt:date(raw.updatedAt),
   base:{setId:base.setId===null?null:id(base.setId),setName:str(base.setName,60),items:cleanFitRows(base.items)},
   changes,goal:raw.goal,constraint:raw.constraint,lookId:raw.lookId,reference,
   ruleKey:raw.ruleKey?cleanDismissal(raw.ruleKey):"",catalogVersion:str(raw.catalogVersion,80),ruleVersion:str(raw.ruleVersion,80)};
}
function cleanDismissal(value){
 str(value,700);let key;try{key=JSON.parse(value);}catch{fail();}
 if(!Array.isArray(key)||key.length!==7||!gear.includes(key[2])||!own(styles,key[5])||!own(colors,key[6]))fail();
 str(key[0],80);id(key[1]);id(key[3]);str(key[4],155);
 return JSON.stringify(key);
}
function planSignature(plan){
 const rows=value=>slots.filter(s=>own(value,s)).map(s=>[s,value[s]===null?null:Object.fromEntries(["slot","name","type","color","modelId","ownedId"].filter(k=>value[s][k]!==undefined).map(k=>[k,value[s][k]]))]);
 return JSON.stringify([plan.base.setId,plan.base.setName,rows(plan.base.items),rows(plan.changes),plan.goal,plan.constraint,plan.lookId,plan.reference]);
}
function validateGarage(raw){
 if(raw?.format!=="motorpg-garage"||![2,3].includes(raw.version)||!Array.isArray(raw.sets)||!raw.sets.length||raw.sets.length>40||!Array.isArray(raw.items)||raw.items.length>320)fail();
 const items=raw.items.map(i=>cleanItem(i,true)), byId=new Map(items.map(i=>[i.id,i]));
 const sets=raw.sets.map(s=>{
   const entries=Object.entries(obj(s.slots));
   for(const [slot,key] of entries)if(!slots.includes(slot)||byId.get(key)?.slot!==slot)fail();
   return {id:id(s.id),name:str(s.name,60),slots:Object.fromEntries(entries)};
 });
 const ids=new Set(sets.map(s=>s.id));
 if(byId.size!==items.length||ids.size!==sets.length||!ids.has(raw.active)||!Number.isSafeInteger(raw.revision)||raw.revision<0)fail();
 const plans=raw.version===2?[]:raw.plans??[],dismissed=raw.version===2?[]:raw.dismissed??[];
 if(!Array.isArray(plans)||plans.length>80||!Array.isArray(dismissed)||dismissed.length>200)fail();
 const cleanPlans=plans.map(cleanPlan),cleanDismissals=[...new Set(dismissed.map(cleanDismissal))];
 if(new Set(cleanPlans.map(p=>p.id)).size!==cleanPlans.length)fail();
 const g={format:raw.format,version:3,id:id(raw.id),revision:raw.revision,active:raw.active,sets,items,plans:cleanPlans,dismissed:cleanDismissals};
 if(raw.legacy){if(!Array.isArray(raw.legacy)||raw.legacy.length>40)fail();g.legacy=raw.legacy.map(x=>str(x,16000));}
 return g;
}
const labColor = c=>({"Чёрные":"black","Белый":"white","Чёрно-белые":"bw"}[c]||"auto");
function readGarage(raw){
 if(raw?.format==="moto-armory"&&raw.version===1)return legacyGarage(raw.draft);
 if(raw?.format==="motorpg-lab-garage"&&raw.version===1){
   if(!Array.isArray(raw.items))fail();
   return validateGarage({...raw,format:"motorpg-garage",version:2,id:raw.sets?.[0]?.id,revision:0,items:raw.items.map(i=>({...i,color:labColor(i.color)}))});
 }
 return validateGarage(raw);
}
let dbPromise;
function openDB(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
   const request=indexedDB.open("motorpg-armory-beta",1);
   request.onupgradeneeded=()=>request.result.createObjectStore("garages");
   request.onerror=()=>reject(request.error);
   request.onblocked=()=>reject(Error("Закройте вторую вкладку Оружейной."));
   request.onsuccess=()=>resolve(request.result);
 }).catch(err=>{dbPromise=null;throw err;});
 return dbPromise;
}
async function storageWrite(value,expected,mode){
 const db=await openDB();
 return new Promise((resolve,reject)=>{
   let tx,writeError;
   const abort=error=>{
     writeError=error;
     try{tx?.abort();}catch{}
     reject(error);
   };
   try{
     tx=db.transaction("garages","readwrite");
     tx.oncomplete=()=>resolve(expected+1);
     tx.onabort=()=>reject(writeError||tx.error||Error("storage"));
     tx.onerror=()=>reject(tx.error||Error("storage"));
     const store=tx.objectStore("garages"),get=store.get(mode);
     get.onsuccess=()=>{
       try{
         if(get.result?.format==="motorpg-garage"&&![2,3].includes(get.result.version)){abort(Error("unsupported"));return;}
         if((get.result?.revision??0)!==expected){abort(Error("conflict"));return;}
         store.put({...value,revision:expected+1},mode);
       }catch(error){abort(error);}
     };
   }catch(error){abort(error);}
 });
}
async function storageRead(mode){
 const db=await openDB();
 return new Promise((resolve,reject)=>{
   const req=db.transaction("garages").objectStore("garages").get(mode);
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
}
function encode(value){
 const bytes=new TextEncoder().encode(JSON.stringify(value));let binary="";
 for(let i=0;i<bytes.length;i+=4096)binary+=String.fromCharCode(...bytes.subarray(i,i+4096));
 return btoa(binary).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
}
function decode(value,max=250000){
 if(typeof value!=="string"||value.length>max||!/^[\w-]+$/.test(value))fail();
 const bytes=Uint8Array.from(atob(value.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0));
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
}
function rowsOf(g,set){return slots.map(s=>g.items.find(i=>i.id===set.slots[s])).filter(Boolean);}
function project(g,scope,selected){
 const active=g.sets.find(s=>s.id===g.active);
 if(scope==="items")return {v:2,portrait:false,sets:[{name:"Выбранные вещи",items:rowsOf(g,active).filter(i=>selected.has(i.slot)).map(i=>cleanItem(i))}],spares:[]};
 const sets=scope==="all"?g.sets:[active];
 const used=new Set(sets.flatMap(s=>Object.values(s.slots)));
 return {v:2,portrait:true,sets:sets.map(s=>({name:s.name,items:rowsOf(g,s).map(i=>cleanItem(i))})),spares:scope==="all"?g.items.filter(i=>!used.has(i.id)).map(i=>cleanItem(i)):[]};
}
function readSnapshot(raw){
 if(raw?.v!==2)fail();
 if(Array.isArray(raw.items)&&!raw.sets)raw={v:2,sets:[{name:"Выбранные вещи",items:raw.items.map(i=>({...i,color:labColor(i.color)}))}],spares:[]};
 if(!Array.isArray(raw.sets)||!raw.sets.length||raw.sets.length>40||!Array.isArray(raw.spares)||raw.spares.length>320)fail();
 const sets=raw.sets.map(s=>{
   if(!Array.isArray(s.items)||s.items.length>6)fail();
   const items=s.items.map(i=>cleanItem(i));
   if(new Set(items.map(i=>i.slot)).size!==items.length)fail();
   return {name:str(s.name,60),items};
 });
 return {v:2,portrait:raw.portrait===true,sets,spares:raw.spares.map(i=>cleanItem(i))};
}
const LEGACY={quantic:["helmet","Arai Quantic"],apex:["jacket","LS2 Apex"],eclipse:["jacket","REV’IT! Eclipse 2"],stunt:["gloves","FIVE Stunt Evo 2"],sambia:["gloves","Held Sambia"],rfx1:["gloves","FIVE RFX1"],street:["boots","TCX Street 3 WP"],travel:["pants","LS2 MP156 Travel"]};
function legacyGarage(hash){
 str(hash,16000);if(!/^#v1\.[\w-]+(?:\.[wj][\w-]+){0,5}$/.test(hash))fail();
 const data=decode(hash.slice(4).split(".")[0],16000);
 if(!Array.isArray(data)||data.length<3||data.length>5||typeof data[0]!=="string")fail();
 const [,bike,rows]=data;if(!Array.isArray(rows)||![4,5].includes(rows.length))fail();
 const g=emptyGarage(),set=g.sets[0];set.name=data[0].trim().slice(0,60)||"Прежний комплект";g.legacy=[hash];
 function put(slot,name,color,type){const i=newItem(slot,str(name,155));i.color=own(colors,color)?color:"neutral";if(type)i.type=type;g.items.push(i);set.slots[slot]=i.id;}
 if(bike!==null){if(!Array.isArray(bike)||!["road","sport","adventure"].includes(bike[1]))fail();if(bike[3]!=="example")put("bike",bike[0],bike[2],{road:"road",sport:"sportbike",adventure:"adv"}[bike[1]]);}
 const order=["helmet","jacket","gloves","boots","pants"];
 rows.forEach((r,k)=>{if(r===null)return;if(!Array.isArray(r))fail();const slot=order[k],rec=LEGACY[r[0]];
   if(r[0]!=="custom"&&rec?.[0]!==slot)fail();put(slot,r[0]==="custom"?r[2]:rec[1],r[1]);});
 const value=validateGarage(g);Object.defineProperty(value,"legacyImport",{value:true});return value;
}
function mergeGarages(base,other){
 const fromLegacy=other.legacyImport===true;
 base=validateGarage(base);other=validateGarage(other);
 const merged=structuredClone(base);
 if(fromLegacy&&other.legacy?.length&&other.legacy.every(hash=>base.legacy?.includes(hash)))return merged;
 const sameItem=(a,b)=>["slot","name","type","color","size","note"].every(k=>a[k]===b[k]);
 const importedItemId=i=>{
   // Stable conflict IDs preserve physical instances on repeat imports. Matching
   // only a model/colour would accidentally merge two different owned pairs.
   const text=JSON.stringify([other.id,i.id,cleanItem(i,true)]);let a=2166136261,b=2246822519;
   for(let k=0;k<text.length;k++){a=Math.imul(a^text.charCodeAt(k),16777619);b=Math.imul(b^text.charCodeAt(k),3266489917);}
   return "import_"+i.id.slice(0,36)+"_"+(a>>>0).toString(36)+"_"+(b>>>0).toString(36);
 };
 const itemMap=new Map();
 for(const i of other.items){
   const existing=merged.items.find(x=>x.id===i.id);
   if(!existing){merged.items.push({...i});itemMap.set(i.id,i.id);}
   else if(JSON.stringify(cleanItem(existing,true))===JSON.stringify(cleanItem(i,true)))itemMap.set(i.id,i.id);
   else {
     const root=importedItemId(i);let key=root,index=0,match=merged.items.find(candidate=>candidate.id===key);
     while(match&&!sameItem(match,i)){key=root+"_"+(++index);match=merged.items.find(candidate=>candidate.id===key);}
     if(!match)merged.items.push({...i,id:key});
     itemMap.set(i.id,key);
   }
 }
 const setMap=new Map();
 for(const s of other.sets){
   const mapped=Object.fromEntries(Object.entries(s.slots).map(([k,v])=>[k,itemMap.get(v)]));
   const existing=merged.sets.find(x=>x.name===s.name&&slots.every(k=>x.slots[k]===mapped[k]));
   if(existing){setMap.set(s.id,existing.id);continue;}
   const copy={...s,id:merged.sets.some(x=>x.id===s.id)?uid():s.id,slots:mapped};
   merged.sets.push(copy);setMap.set(s.id,copy.id);
 }
 const remapItem=source=>{
   if(source===null)return null;
   const item={...source};
   if(item.ownedId){if(itemMap.has(item.ownedId))item.ownedId=itemMap.get(item.ownedId);else delete item.ownedId;}
   return item;
 };
 const remapKey=value=>{
   if(!value)return "";
   const key=JSON.parse(cleanDismissal(value));
   if(!setMap.has(key[1])||!itemMap.has(key[3]))return "";
   key[1]=setMap.get(key[1]);key[3]=itemMap.get(key[3]);return JSON.stringify(key);
 };
 for(const original of other.plans){
   const p=structuredClone(original);
   p.base.setId=setMap.get(p.base.setId)??null;
   p.base.items=Object.fromEntries(Object.entries(p.base.items).map(([s,i])=>[s,remapItem(i)]));
   p.changes=Object.fromEntries(Object.entries(p.changes).map(([s,i])=>[s,remapItem(i)]));
   p.ruleKey=remapKey(p.ruleKey);
   if(merged.plans.some(x=>planSignature(x)===planSignature(p)))continue;
   if(merged.plans.some(x=>x.id===p.id))p.id=uid();
   merged.plans.push(p);
 }
 merged.dismissed=[...new Set([...merged.dismissed,...other.dismissed.map(remapKey).filter(Boolean)])];
 if(other.legacy)merged.legacy=[...new Set([...(merged.legacy||[]),...other.legacy])];
 return validateGarage(merged);
}
function download(name,data){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
 const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
