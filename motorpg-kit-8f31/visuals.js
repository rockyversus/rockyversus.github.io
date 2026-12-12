"use strict";
let photos=true;
const imageURL=key=>"./"+key+".webp";
const loadImage=src=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=src;});
const paints=new Map();
async function paint(key,color){
 const [img,mask]=await Promise.all([loadImage(imageURL(key)),loadImage("data:image/png;base64,"+MASKS[key])]);
 const canvas=document.createElement("canvas");canvas.width=img.width;canvas.height=img.height;
 const ctx=canvas.getContext("2d",{willReadFrequently:true});
 ctx.drawImage(mask,0,0);const coverage=ctx.getImageData(0,0,img.width,img.height).data;
 ctx.clearRect(0,0,img.width,img.height);ctx.drawImage(img,0,0);
 const pixels=ctx.getImageData(0,0,img.width,img.height),d=pixels.data;
 const rgb=colors[color][1].slice(1).match(/../g).map(v=>parseInt(v,16));
 for(let p=0;p<d.length;p+=4){
   const amount=coverage[p]/255;
   if(!amount||!d[p+3])continue;
   const light=(d[p]*.26+d[p+1]*.53+d[p+2]*.21)/255;
   const intensity=(key==="bike-cruiser"?1.25:1)*(.22+.89*Math.sqrt(light));
   const gleam=105*Math.pow(light,3);
   for(let c=0;c<3;c++)d[p+c]=d[p+c]*(1-amount)+amount*Math.min(255,rgb[c]*intensity+gleam);
 }
 ctx.putImageData(pixels,0,0);return canvas.toDataURL("image/webp",.92);
}
function recolor(root=document){
 for(const el of root.querySelectorAll("[data-paint]:not([data-started])")){
   el.dataset.started="1";
   const {paint:key,color}=el.dataset;
   if(!MASKS[key]||!own(colors,color)||color==="auto")continue;
   const cacheKey=key+":"+color;
   if(!paints.has(cacheKey)){
     if(paints.size>64)paints.delete(paints.keys().next().value);
     paints.set(cacheKey,paint(key,color));
   }
   paints.get(cacheKey).then(url=>{if(el.isConnected)el.setAttribute(el.tagName.toLowerCase()==="image"?"href":"src",url);}).catch(()=>{});
 }
}
function tint(key,i){return i&&i.color!=="auto"?' data-paint="'+key+'" data-color="'+i.color+'"':"";}
function bikeColor(i){
 if(!i)return "neutral";
 if(!["auto","neutral"].includes(i.color))return i.color;
 return brands[norm(i.name).split(" ")[0]]||"neutral";
}
const accents={neutral:"#3f5149",white:"#465364",bw:"#364352",black:"#343941",red:"#963932",orange:"#954819",green:"#446535",blue:"#35598b"};
function applyTheme(i){document.body.style.setProperty("--tone",accents[bikeColor(i)]);document.body.dataset.palette=bikeColor(i);}
function bikeCaption(i){return i?(i.type==="generic"?"Вне каталога · тип не указан":"Типовой образ · "+bikeTypes[i.type]+(i.color==="auto"?" · цвет не указан":"")):"Мотоцикл";}
function hasPhoto(i){return photos&&i&&i.name==="SHOEI XR-1100 Symmetry TC-5"&&i.slot==="helmet"&&i.color==="auto";}
function artLabel(i){return !i?"Свободный слот":i.slot==="bike"?bikeCaption(i):hasPhoto(i)?"Фото модели":spec(i)?"Типовой образ":"Вне каталога · типовой образ";}
function slotArt(i){
 if(!i)return '<span class="emptyplus" aria-hidden="true">+</span>';
 if(i.slot==="bike"){
   if(i.type==="generic")return genericBike();
   if(i.type==="cafe")return '<svg viewBox="515 326 969 600" role="img" aria-label="Типовой кафе-рейсер"><image href="'+imageURL("studio")+'" width="1536" height="1024"'+tint("studio",i)+'/></svg>';
   const key="bike-"+i.type;
   return '<img src="'+imageURL(key)+'" alt="Типовой мотоцикл"'+tint(key,i)+'>';
 }
 const key=hasPhoto(i)?modelFor(i).photo:"thumb-"+i.slot+"-"+i.type;
 return '<img src="'+imageURL(key)+'" alt="'+artLabel(i)+'"'+tint(key,i)+'>';
}
function genericBike(){
 return '<svg viewBox="0 0 180 105" role="img" aria-label="Условный знак мотоцикла"><g fill="none" stroke="#686e67" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><circle cx="36" cy="76" r="22"/><circle cx="144" cy="76" r="22"/><path d="M36 76l24-45 18 40h27l22-28 17 33M52 32l-5-13H31m30 24 30-11 29 10m-44 6 19 23M115 38h22"/></g></svg>';
}

// The two original atlases have different poses. Keep the clothes in the
// 1536×1024 coordinates of the beta and align empty slots at the joints.
const startParts={
 helmet:[86,773,114,132], jacket:[302,127,260,238], gloves:[589,359,268,88],
 pants:[1201,337,190,155], boots:[888,633,237,118]
};
function sprite(box,x,y,w,h){
 return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${box.join(' ')}" preserveAspectRatio="none" overflow="hidden"><image href="${imageURL('starter-man')}" width="1728" height="1536"/></svg>`;
}
function starterIcon(s){
 const box=startParts[s];
 if(s==='gloves')return '<svg aria-hidden="true" viewBox="0 0 126 88">'+sprite([589,359,62,88],0,0,62,88)+sprite([791,359,66,88],60,0,66,88)+'</svg>';
 return `<svg aria-hidden="true" viewBox="0 0 ${box[2]} ${box[3]}">${sprite(box,0,0,box[2],box[3])}</svg>`;
}
function starter(s,read){
 const fullBoot=read('boots')&&read('boots').type!=='city';
 const gl=read('gloves');
 const jacket=read('jacket');
 switch(s){
 case 'helmet':return sprite(startParts.helmet,362,24,139,150);
 case 'jacket':return sprite(startParts.jacket,275,139,302,gl&&gl.type!=='city'?342:362);
 case 'gloves':return sprite(startParts.gloves,jacket?.type==='tour'?264:269,474,300,108);
 case 'pants':{
   const legs=fullBoot?210:287;
   return sprite([1201,337,190,155],307,438,233,184)+
     `<g transform="matrix(1 0 -0.165 1 -64 0)">${sprite([1202,484,88,160],469,609,100,legs)}</g>`+
     `<g transform="matrix(1 0 -0.263 1 96 0)">${sprite([1303,484,87,160],498,609,103,legs)}</g>`;
 }
 case 'boots':return sprite([888,633,92,118],220,876,110,107)+sprite([1037,633,88,118],381,876,112,107);
 }
}
function sceneArt(read,hero=false){
 const bike=read('bike'),cafe=bike?.type==='cafe';
 const parts=['pants','jacket','boots','gloves','helmet'].map(slot=>{
  const i=read(slot);
  if(!i)return `<g data-part="${slot}" data-key="starter">${starter(slot,read)}</g>`;
  const short=slot==='jacket'&&i.type!=='city'&&(read('gloves')?.type||'city')==='city';
  const key=slot+'-'+i.type+(short?'-short':'');
  const [x,y,w,h]=PATCHES[key];
  return `<image data-part="${slot}" data-key="${key}" x="${x}" y="${y}" width="${w}" height="${h}" href="${imageURL(key)}"${tint(key,i)}/>`;
 }).join('');
 const paper=`<svg width="1536" height="1024" viewBox="640 0 896 1024" preserveAspectRatio="none"><image width="1536" height="1024" href="${imageURL('room')}"/></svg>`;
 let bikeLayer='';
 if(bike){
   if(cafe)bikeLayer=`<svg x="568" width="968" height="1024" viewBox="568 0 968 1024" data-bike="cafe"><image width="1536" height="1024" href="${imageURL('studio')}"${tint('studio',bike)}/></svg>`;
   else if(bike.type==='generic')bikeLayer=`<svg x="650" y="465" width="700" height="410">${genericBike()}</svg>`;
   else{
    const key='bike-'+bike.type,h={road:565,sportbike:548,adv:655,cruiser:526}[bike.type];
    bikeLayer=`<ellipse cx="1000" cy="911" rx="439" ry="16" fill="#554d43" opacity=".2"/><image data-bike="${bike.type}" x="523" y="${919-h}" width="952" height="${h}" preserveAspectRatio="xMidYMax meet" href="${imageURL(key)}"${tint(key,bike)}/>`;
   }
 }
 const decor=cafe?'':`<g opacity="${hero?'.94':'.64'}"><path fill="${hero?'#d9f563':'#edeee3'}" d="M1067 -45H1427L1105 794H745Z M1471 -45H1538L1216 794H1149Z"/><path fill="#29392d" d="M1017 -45H1034L712 794H695Z"/></g>`;
 return `<svg class="atelier-scene" viewBox="${hero?'110 -34 1420 1100':'65 -14 1471 1050'}" role="img" aria-label="Райдер и мотоцикл, типовая иллюстрация">
 <g transform="translate(0 -48) scale(1 1.095)">${paper}</g>${decor}${bikeLayer}
 <ellipse cx="360" cy="960" rx="191" ry="19" fill="#493a28" opacity=".23"/>${parts}</svg>`;
}
