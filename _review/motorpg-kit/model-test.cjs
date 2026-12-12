// Run with Node 20+ from the test directory.
const {readFileSync,existsSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const root=process.argv[2]||'../../motorpg-kit-8f31';
const read=p=>readFileSync(join(root,p),'utf8');
const files=['library.js','garage.js','fitting.js','visuals.js','catalog.js','app.js'];
const code=files.map(p=>read(p)).join('\n').replace(/panel\.addEventListener[\s\S]*?(?=function safeStatus)/,'').split("panel.addEventListener('input'")[0];
vm.runInNewContext(code+`
assert.equal(examples.length,15);
assert.equal(bikeIndex.length,8);
assert.equal(new Set(bikeIndex.map(b=>b.type)).size,5);
assert.equal(new Set(examples.map(x=>x.name)).size,15);
for(const b of bikeIndex){
 const svg=sceneArt(s=>s==='bike'?b:null);
 assert.match(svg,new RegExp('data-bike="'+b.type+'"'));
 assert.equal(svg.match(/data-key="starter"/g).length,5);
}
for(const m of examples){
 const i=fresh(m.slot,m.brand,m.model);
 assert.equal(spec(i).name,m.name);
 assert.equal(i.type,m.type);
 assert.ok(m.fact && m.url.startsWith('https://') && Object.keys(m.features).length);
 const html=slotArt(i)+sceneArt(s=>s===m.slot?i:s==='bike'?bikeIndex[0]:null);
 for(const match of html.matchAll(/(?:src|href)="\\.\\/([^"]+)"/g))assert.ok(exists(match[1]),match[1]);
}
assert.equal(canonical('альпинстарс'),'Alpinestars');
assert.equal(fresh('gloves','файв','RFX-1').name,'FIVE RFX1');
assert.equal(fresh('gloves','FIVE','RFX1-EVO').name,'FIVE RFX1 EVO');
assert.ok(!spec(fresh('gloves','FIVE','RFX')));
assert.ok(!spec(fresh('helmet','Arai','Quantic +')));
assert.ok(!hasPhoto(fresh('helmet','SHOEI','XR-1100')));
assert.ok(hasPhoto(fresh('helmet','SHOEI','XR-1100 Symmetry TC-5')));
let g=emptyGarage();
g=withItem(g,newItem('bike',bikes[0][0]),false);
assert.equal(g.items.length,1);
const initial=JSON.parse(JSON.stringify(g.items));
const purchase=fresh('boots','TCX','S-TR1 WP');
g=withItem(g,purchase,true);
assert.deepEqual(g.items,initial);
assert.ok(!JSON.stringify(g).includes('Adibas'));
g=withItem(g,fresh('boots','TCX','Street 3 WP'),false);
g=readGarage(JSON.parse(JSON.stringify(g)));
assert.equal(g.items.length,2);
assert.equal(g.plans[0].changes.boots.name,purchase.name);
assert.equal(g.plans[0].base.items.boots.name,'TCX Street 3 WP');
g=withItem(g,purchase,false);
assert.equal(g.plans.length,0);
assert.equal(g.items.length,3);
assert.throws(()=>validateGarage({...g,version:300}));
`,{assert,crypto,structuredClone,document:{querySelector:()=>null},exists:file=>existsSync(join(root,file))});
assert.ok(!read('garage.js').includes('motorpg-armory-beta'));
assert.ok(!/Что примерить|Пример для знакомства|Перенос и хранение|Об изображениях/.test(read('app.js')));
console.log('PASS • 8 bikes, 5 types, 15 models, media, aliases, ownership, plan, v3, isolation');
