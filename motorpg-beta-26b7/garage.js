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
 return {format:"motorpg-garage",version:2,id:uid(),revision:0,active:set.id,sets:[set],items:[]};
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
function validateGarage(raw){
 if(raw?.format!=="motorpg-garage"||raw.version!==2||!Array.isArray(raw.sets)||!raw.sets.length||raw.sets.length>40||!Array.isArray(raw.items)||raw.items.length>320)fail();
 const items=raw.items.map(i=>cleanItem(i,true)), byId=new Map(items.map(i=>[i.id,i]));
 const sets=raw.sets.map(s=>{
   const entries=Object.entries(obj(s.slots));
   for(const [slot,key] of entries)if(!slots.includes(slot)||byId.get(key)?.slot!==slot)fail();
   return {id:id(s.id),name:str(s.name,60),slots:Object.fromEntries(entries)};
 });
 const ids=new Set(sets.map(s=>s.id));
 if(byId.size!==items.length||ids.size!==sets.length||!ids.has(raw.active)||!Number.isSafeInteger(raw.revision)||raw.revision<0)fail();
 const g={format:raw.format,version:2,id:id(raw.id),revision:raw.revision,active:raw.active,sets,items};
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
   const tx=db.transaction("garages","readwrite"),store=tx.objectStore("garages");
   const get=store.get(mode);let conflict=false;
   get.onsuccess=()=>{
     if((get.result?.revision??0)!==expected){conflict=true;tx.abort();return;}
     store.put({...value,revision:expected+1},mode);
   };
   tx.oncomplete=()=>resolve(expected+1);
   tx.onabort=()=>reject(Error(conflict?"conflict":"storage"));
   tx.onerror=()=>reject(tx.error);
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
 return validateGarage(g);
}
function mergeGarages(base,other){
 const merged=structuredClone(base);
 if(other.legacy?.length&&other.legacy.every(hash=>base.legacy?.includes(hash)))return merged;
 const itemMap=new Map();
 for(const i of other.items){
   const existing=merged.items.find(x=>x.id===i.id);
   if(!existing){merged.items.push({...i});itemMap.set(i.id,i.id);}
   else if(JSON.stringify(cleanItem(existing,true))===JSON.stringify(cleanItem(i,true)))itemMap.set(i.id,i.id);
   else {
     const same=merged.items.find(candidate=>["slot","name","type","color","size","note"].every(k=>candidate[k]===i[k]));
     if(same)itemMap.set(i.id,same.id);
     else {const copy={...i,id:uid()};merged.items.push(copy);itemMap.set(i.id,copy.id);}
   }
 }
 for(const s of other.sets){
   const mapped=Object.fromEntries(Object.entries(s.slots).map(([k,v])=>[k,itemMap.get(v)]));
   if(merged.sets.some(x=>x.name===s.name&&slots.every(k=>x.slots[k]===mapped[k])))continue;
   merged.sets.push({...s,id:merged.sets.some(x=>x.id===s.id)?uid():s.id,slots:mapped});
 }
 if(other.legacy)merged.legacy=[...new Set([...(merged.legacy||[]),...other.legacy])];
 return validateGarage(merged);
}
function download(name,data){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
 const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
