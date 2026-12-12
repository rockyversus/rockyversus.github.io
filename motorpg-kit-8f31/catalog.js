'use strict';
// Editorial examples only. Color is an explicit UI sample, never inferred from price or certification.
const examples=[
 ['helmet','Arai','Quantic','city','blue',
  'Объёмный логотип Arai на лбу работает как воздухозаборник. Под ним два канала.',
  {'Вентиляция':'Семь впускных и шесть выпускных отверстий'},
  'https://whyarai.co.uk/motorbike-range/quantic/','Arai UK · Quantic',['https://www.bennetts.co.uk/bikesocial/reviews/products/helmets/arai-quantic','Обзор Bennetts BikeSocial · опыт автора']],
 ['helmet','Arai','Tour-X5','tour','violet',
  'Сбоку на скорлупе предусмотрена плоская площадка для крепления гарнитуры.',
  {'Вентиляция':'Воздухозаборник в лобовом логотипе','Конструкция':'Система визора VAS-A'}],
 ['helmet','SHOEI','XR-1100 Symmetry TC-5','sport','green',
  'Symmetry TC-5 обозначает рисунок и расцветку. Сама модель называется XR-1100.',
  {'Конструкция':'Закрытый шлем из стеклопластика','Застёжка':'Два D-образных кольца'},
  'https://sharp.dft.gov.uk/helmets/shoei-xr-1100/','SHARP · конструкция XR-1100'],
 ['jacket','LS2','Apex','sport','green',
  'Рукава Apex уже скроены с изгибом под согнутые в локтях руки.',
  {'Защита от дождя':'Несъёмная водонепроницаемая мембрана','Утепление':'Несъёмная флисовая подкладка'},
  'https://ls2helmets.com/apparel/jackets/apex'],
 ['jacket','Alpinestars','T-GP Plus R V4','sport','blue',
  'В съёмной подкладке на груди больше утеплителя, чем в рукавах.',
  {'Защита':'Вставки Nucleon Flex Plus на плечах и локтях','Крой':'Изогнутые рукава, эластичные вставки'},
  'https://gb.alpinestars.com/collections/moto-jackets/products/t-gp-plus-r-v4-jacket-black-white'],
 ['jacket','REV’IT!','Eclipse 2','tour','white',
  'Сетка есть даже с внутренней стороны рукавов, где руки прижимаются к корпусу.',
  {'Вентиляция':'Сетчатые вставки спереди, сзади и на рукавах','Защита':'Вставки SEESMART'},
  'https://revitsport.com/products/en-motorcycle-jacket-eclipse-2-sand'],
 ['gloves','FIVE','RFX1','sport','violet',
  'Ремешок на запястье спрятан под кожаным клапаном, чтобы он меньше цеплялся при скольжении.',
  {'Конструкция':'Длинная манжета и двойная фиксация','Защита':'Карбоновая накладка на манжете'},
  'https://asia.bike/wp-content/uploads/2024/07/FIVE_MOTO_CATALOGUE_2024_06_FULL_EN_compressed.pdf#page=13','Каталог FIVE · RFX1',
  ['https://rockyversus.github.io/moto/five-rfx1/','Две поездки в RFX1 · личный опыт']],
 ['gloves','FIVE','RFX1 EVO','sport','blue',
  'Мизинец и безымянный палец соединены эластичной вставкой в форме гармошки.',
  {'Защита':'Сотовый слайдер на ладони','Вентиляция':'Каналы на указательном и среднем пальцах'}],
 ['gloves','FIVE','RSX','city','green',
  'Управлять сенсорным экраном можно и указательным, и большим пальцем.',
  {'Защита':'Слайдер на ладони и цельная накладка на костяшках'}],
 ['gloves','Alpinestars','SP-8 V3','sport','blue',
  'На пальцах SP-8 V3 часть швов вынесена наружу, а часть оставлена внутри.',
  {'Вентиляция':'Перфорация манжеты и боковин пальцев','Конструкция':'Изогнутый крой пальцев, совместимость с сенсорным экраном'},
  'https://www.alpinestars.com/products/sp-8-v3'],
 ['pants','LS2','MP156 Travel','tour','white',
  'У открытых вентиляционных молний на бёдрах есть фиксаторы на кнопках.',
  {'Вентиляция':'Молнии на бёдрах','Карманы':'Два больших водонепроницаемых боковых кармана'},
  'https://ls2helmets.com/uploads/LS2-CATALOGUE-APPAREL-2024-2025.pdf#page=57','Каталог LS2 · Travel'],
 ['pants','REV’IT!','Philly 3 LF','city','green',
  'У наколенников есть два положения по высоте. Так можно подогнать джинсы под длину ног.',
  {'Защита':'Вставки SEESMART на коленях и бёдрах','Крой':'Свободные мотоджинсы'}],
 ['pants','REV’IT!','Sand 4 H2O','tour','blue',
  'Подкладки от дождя и холода снимаются по отдельности.',
  {'Защита':'SEEFLEX на коленях, SEESMART на бёдрах','Вентиляция':'Молнии VCS на бёдрах','Защита от дождя':'Съёмная мембрана hydratex'},
  'https://revitsport.com/products/en-motorcycle-pants-Sand-4-H2O-Black'],
 ['boots','TCX','Street 3 WP','city','green',
  'В подошве спрятана Z-образная вставка. Она позволяет подошве сгибаться вдоль стопы и добавляет жёсткости поперёк.',
  {'Защита':'Вставки D3O у лодыжек','Стандарт':'EN 13634, уровни не указаны в карточке','Защита от дождя':'Мембрана T-Dry','Застёжка':'Шнуровка с резинкой для концов шнурков'}],
 ['boots','TCX','S-TR1 WP','sport','violet',
  'Слайдер на носке можно заменить отдельно от ботинка.',
  {'Защита':'Шарнир TCS и усиление голени','Стандарт':'EN 13634, уровни не указаны в карточке','Защита от дождя':'Мембрана T-Dry','Застёжка':'Боковая молния и липучка'}]
].map(([slot,brand,model,type,rarity,fact,features,url,source,article])=>{
 const name=brand+' '+model;
 const base=MODELS.find(m=>m.name===name&&m.slot===slot);
 return {slot,brand,model,type,name,rarity,fact,features,url:url||base?.url,source:source||'Карточка '+brand,article,photo:base?.photo?base:null};
});
const rarityNames={gray:'Стартовая',white:'Обычная',green:'Необычная',blue:'Редкая',violet:'Эпическая'};
const starters={helmet:'Шлем «Сток»',jacket:'Майка',gloves:'Рабочие ХБ',pants:'Шорты с рыбками',boots:'Сланцы Adibas'};
const aliases={
 'Alpinestars':['альпинстарс','альпинстарз','алпинстарс','альпайнстарс','alpinestar'], 'SHOEI':['шои','шой','шоеи'],
 'Arai':['араи','арай'], 'FIVE':['файв','файв гловс','five gloves'], 'REV’IT!':['ревит','рев ит'], 'TCX':['тсх','тисиэкс'], 'LS2':['лс2','элэс2']
};
const keyFor=v=>v.toLowerCase().normalize('NFKC').replace(/ё/g,'е').replace(/[\s.,’'!_\u2010-\u2015-]+/gu,'');
const canonical=v=>Object.keys(aliases).find(b=>[b,...aliases[b]].some(n=>keyFor(n)===keyFor(v)))||v;
const bikeIndex=bikes.map(([name,type,color],idx)=>({
 name,type,color:color||'auto',slot:'bike',
 names:[name,...[
 ['Triumph Speed Triple 1050 R 2016','Triumph Speed Triple R 1050 2016','Спид Трипл 1050 R 2016'],
 ['Continental GT 650'],['790 Duke','КТМ 790 Дюк'],['Panigale V4'],['Ninja 650','Ниндзя 650'],
 ['MT07','Ямаха МТ 07'],['R1250GS','БМВ R1250GS','БМВ Р1250ГС'],['Iron 883','Харли Дэвидсон Айрон 883']
 ][idx]].map(searchKey)
}));
const spec=i=>i&&examples.find(m=>i.slot===m.slot&&m.name===i.name);
const fresh=(s,brand,model)=>{
 const brandName=canonical(brand);
 const known=examples.find(m=>m.slot===s&&m.brand===brandName&&keyFor(m.model)===keyFor(model));
 const item=newItem(s,known?.name||brandName+' '+model);
 item.color=known?(known.name==='FIVE RFX1'?'bw':known.name==='LS2 Apex'?'black':'auto'):'neutral';
 item.type=known?.type||'city';
 return item;
};

/* Separate real brand directory from verified model cards. */
const brandDirectory=[
 {name:"SULAITE",slots:["boots","gloves","jacket"]},
 {name:"SCOYCO",slots:["boots","gloves","helmet","jacket","pants"]},
 {name:"BENKIA",slots:["boots","gloves","jacket","pants"]},
 {name:"MOTOWOLF",slots:["boots","gloves","jacket","pants"]},
 {name:"DUHAN",slots:["boots","gloves","jacket","pants"]},
 {name:"WOSAWE",slots:["boots","gloves","jacket","pants"]},
 {name:"INBIKE",slots:["gloves","jacket","pants"]},
 {name:"YOHE",slots:["helmet"]}
];
aliases.SULAITE=["сулайт","сулайте","суляйт"];
aliases.SCOYCO=["скойко","скойкоу"];
aliases.BENKIA=["бенкиа"];
aliases.MOTOWOLF=["мотовольф"];
aliases.DUHAN=["духан"];
aliases.WOSAWE=["восаве"];
aliases.INBIKE=["инбайк"];
aliases.YOHE=["йохе"];
examples.push({
 slot:"boots",brand:"SULAITE",model:"B1",name:"SULAITE B1",type:"city",
 rarity:"white",fact:"Высокие мотокеды со шнуровкой, боковой молнией и фиксирующим ремешком.",
 features:{"Конструкция":"Мотокеды с высоким голенищем","Застёжка":"Шнурки, молния и ремешок","Защита":"Продавец заявляет усиления; независимые испытания не подтверждены","Стандарт":"Сертификация EN 13634 не подтверждена"},
 url:"https://www.beansmotobooth.com/products/sulaite%E2%84%A2-b1-summer-protective-riding-shoes",
 source:"Bean's Moto Booth · SULAITE B1",
 article:["https://moto-depo.com/product/motoboty-sulaite-b1-chyornye-42","Фото модели · Moto-Depo"]
});
