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
function hasPhoto(i){return photos&&i&&modelFor(i)?.photo&&i.color==="auto";}
function artLabel(i){return !i?"Свободный слот":i.slot==="bike"?bikeCaption(i):hasPhoto(i)?"Фото модели":modelFor(i)?"Типовой образ":"Вне каталога · типовой образ";}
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
function sceneArt(read){
 const bike=read("bike"), cafe=bike?.type==="cafe";
 const parts=["pants","jacket","boots","gloves","helmet"].map(slot=>{
   const i=read(slot),type=i?.type||"city";
   const short=slot==="jacket"&&type!=="city"&&(read("gloves")?.type||"city")==="city";
   const key=slot+"-"+type+(short?"-short":"");
   const [x,y,w,h]=PATCHES[key];
   return '<image data-part="'+slot+'" data-key="'+key+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" href="'+imageURL(key)+'"'+(i?tint(key,i):' class="base-layer"')+'/>';
 }).join("");
 let bikeLayer="";
 if(bike&&!cafe){
   if(bike.type==="generic")bikeLayer='<svg x="680" y="495" width="660" height="360">'+genericBike()+'</svg>';
   else{
     const key="bike-"+bike.type, h={road:565,sportbike:548,adv:655,cruiser:526}[bike.type];
     bikeLayer='<ellipse cx="1000" cy="915" rx="439" ry="15" fill="#554d43" opacity=".18"/><image data-bike="'+bike.type+'" x="523" y="'+(919-h)+'" width="933" height="'+h+'" preserveAspectRatio="xMidYMax meet" href="'+imageURL(key)+'"'+tint(key,bike)+'/>';
   }
 }
 // The studio plate has a rider-shaped cutout under the original pose.
 // With a centred, solo rider use the empty wall and floor from the right.
 const plate='<image width="1536" height="1024" href="'+imageURL(cafe?"studio":"room")+'"'+(cafe?tint("studio",bike):'')+'/>';
 const backdrop=bike?plate:'<svg width="1536" height="1024" viewBox="625 0 911 1024" preserveAspectRatio="none">'+plate+'</svg>';
 const view="0 0 1536 1024";
 return '<svg class="atelier-scene" viewBox="'+view+'" role="img" aria-label="Послойный образ райдера'+(bike?' и типовое изображение мотоцикла':'')+'">'+backdrop+bikeLayer+(bike?parts:'<g transform="translate(335 0)">'+parts+'</g>')+'</svg>';
}
