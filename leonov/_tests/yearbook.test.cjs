// node --test leonov/_tests/yearbook.test.cjs
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const api=require('../archive.js'),book=require('../yearbook.js');
const raw=fs.readFileSync(path.resolve(__dirname,'../yearbook-data.js'),'utf8');
assert(raw.startsWith('const schoolShelfData = ')&&raw.endsWith(';\n'));
const data=JSON.parse(raw.slice(raw.indexOf('= ')+2,-2));
const source=process.env.SCHOOL_INDEX || path.resolve(__dirname,'..');
const load=name=>JSON.parse(fs.readFileSync(path.join(source,name+'.json'),'utf8'));
const guide=require('../guide.json');
const engine=api.create(load('videos'),guide,load('latent'),load('speech'));
const lib=book.build(engine,api,data);
test('Reader data contains only three public collections, never a private bundle',()=>{
  assert.deepEqual(Object.keys(data),['entries','author','starter']);
  assert.doesNotMatch(raw,/payload|\/library\/|https?:|t\.me|@|<script|(?:^|[^а-яё])7[БВГД]\b|#(?:home|week|all|2026)\/|авторск[а-я]+ сводк|(?:\d[ ()+-]*){10}/i);
  assert.equal(lib.years[2024].length,275);
  assert.equal(lib.years[2025].length,409);
  assert.equal(lib.years[2024].reduce((s,r)=>s+r.doc.ids.length,0),321);
  const rows=lib.years[2026],ids=rows.flatMap(r=>r.ids);
  assert.equal(rows.length,490);
  assert.equal(ids.length,new Set(ids).size);
  assert.equal(new Set(rows.map(x=>x.day.slice(0,7))).size,12);
  assert.equal(rows.filter(x=>x.kind!=='video').length,67);
  assert.equal(rows.filter(x=>x.category==='practice').length,9);
  assert.equal(rows.filter(x=>['practice','study'].includes(x.category)).length,62);
  assert.equal(rows.filter(x=>x.category==='practice'&&x.kind!=='video').length,4);
  assert.equal(data.starter.length,3);
  for(const [id,title] of data.starter)assert(lib.byNumber.has(id)&&title.length);
  for(const r of rows){
    assert(r.day<='2026-12-23'&&r.day>='2026-01-01');
    assert(r.label.trim().length>0);
    if(r.doc)assert.equal(r.doc.day,r.day);
    for(const n of r.ids){
      assert(Number.isSafeInteger(n)&&n>0);
      assert.equal(lib.byNumber.get(n),r);
      assert(lib.search('№ '+n).some(x=>x.id===r.id||x.ids.includes(n)),'album entry missing');
    }
  }
});
test('Guide positions and payment markers survive sorting by skill',()=>{
  assert.equal(lib.guide.length,268);
  assert.equal(new Set(lib.guide.map(r=>r.id)).size,266);
  assert.equal(lib.guide.filter(r=>r.paid).length,17);
  assert.equal(new Set(lib.guide.map(r=>r.skill)).size,29);
  for(const [i,c] of lib.guide.entries()){
    assert.equal(c.seq,i+1);
    assert.equal(!!c.paid,guide[c.id][2]);
    assert(c.page>=1&&c.page<=9);
  }
});
test('No change in existing video rankings, including no-result queries',()=>{
  const cases=require('./archive-cases.json');
  for(const [q] of cases){
    const was=engine.search(q).map(x=>x.guideId),now=lib.search(q).map(x=>x.guideId);
    assert.deepEqual(now.slice(0,3),was.slice(0,3));
    assert.deepEqual(now.slice(0,was.length),was);
  }
  assert.equal(lib.search('как ехать очень медленно в узком коридоре на одном сцеплении')[0].guideId,13);
  if(engine.byId.has(2225))assert.equal(lib.search('почему в слаломе не могу довернуть руль до упора')[0].guideId,2225);
  assert.equal(lib.search('без видео').length,67);
  assert.equal(lib.search('2026').length,490);
  assert.equal(lib.search('2026-12').length,lib.years[2026].filter(x=>x.day.startsWith('2026-12')).length);
  assert.equal(lib.search('как испечь ржаной хлеб').length,0);
  assert.equal(lib.search('как выбрать струны для скрипки').length,0);
});

