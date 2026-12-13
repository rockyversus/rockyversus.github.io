const {test}=require('node:test');
const assert=require('node:assert/strict');
const {create,validate,load}=require('../archive.js');
const data=require('../videos.json'),guide=require('../guide.json'),latent=require('../latent.json'),speech=require('../speech.json');
const index=create(data,guide,latent,speech);
const questions=require('./archive-cases.json');
const {performance}=require('node:perf_hooks');
test('Все видео и альбомы доступны по номеру, включая ролики без заголовков',()=>{
  const ids=new Set();
  for(const row of index.archive){
    for(const id of row.ids){
      assert.equal(index.search('№ '+id)[0],row);
      ids.add(id);
    }
    assert.ok(index.search(row.day).includes(row));
  }
  assert.equal(ids.size,data.videos);
  assert.equal(data.first,1);
});
test('Семантические признаки Qwen загружены, рекомендации не дублируют исходный пост',()=>{
  assert.equal(index.semantic,true);
  assert.ok(index.archive.filter(x=>x.vec).length>850);
  for(const id of [13,924,2195,1308,1495]){
    const hits=index.similar(id);
    assert.ok(hits.length);
    assert.equal(hits.some(d=>d.id===id||d.restriction),false);
  }
});
test('Неполный каталог, неизвестный канал или дубли отклоняются',()=>{
  for(const obj of [{rows:[]},{channel:'other'},{rows:[...data.rows,data.rows[0]]},{videos:1}]){
    assert.throws(()=>validate({...data,...obj}));
  }
});
test('Проверка первой тройки и пустых ответов на зафиксированных примерах',()=>{
  const ms=[],fails=[];
  let first=0,empty=0;
  for(const [q,ids] of questions){
    let t=performance.now();
    const results=index.search(q).slice(0,3);
    ms.push(performance.now()-t);
    assert.ok(results.every(x=>!x.restriction));
    if(!ids.length)empty+=Number(!results.length);
    else first+=Number(ids.includes(results[0]?.guideId));
    if(ids.length?!results.some(x=>ids.includes(x.guideId)):results.length)fails.push(q);
  }
  console.log({cases:questions.length,first,empty,missed:fails,p95:ms.sort((a,b)=>a-b)[Math.floor(.95*ms.length)]});
  assert.equal(empty,questions.filter(x=>!x[1].length).length);
  assert.ok(fails.length<=Math.floor(questions.length*.10));
});
test('Изменение ленты без правки сайта. Испорченная или устаревшая копия не вытесняет рабочую',async t=>{
  const orig=global.fetch;
  t.after(()=>{global.fetch=orig;});
  const n=data.last+1;
  const next={...data,last:n,videos:data.videos+1,rows:[[n,'2026-12-14','Новая серия. Тестовое упражнение оригами','',[n],['0:48']],...data.rows]};
  for(const fresh of [next,{...next,rows:[]},{...data,last:data.last-1},null]){
    const got=[];
    global.fetch=async url=>{
      const remote=url.startsWith('https://');
      if(remote&&!fresh)throw Error('No connection');
      if(url.includes('revision.json'))return Response.json({videos:'changed'});
      if(url.includes('videos.json'))return Response.json(remote?fresh:data);
      if(url.includes('guide.json'))return Response.json(guide);
      return Response.json({});
    };
    await load(db=>got.push(db));
    assert.equal(got[0].data.last,data.last);
    assert.equal(got.at(-1).data.last,fresh===next?n:data.last);
    if(fresh===next)assert.equal(got.at(-1).search('оригами')[0].id,n);
  }
});
