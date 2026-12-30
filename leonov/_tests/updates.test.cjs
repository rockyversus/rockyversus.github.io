const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const api=require('../archive.js'),book=require('../yearbook.js');
const source=process.env.SCHOOL_INDEX||path.resolve(__dirname,'..');
const load=name=>JSON.parse(fs.readFileSync(path.join(source,name+'.json'),'utf8'));
const data=JSON.parse(fs.readFileSync(path.join(__dirname,'../yearbook-data.js'),'utf8').split(' = ')[1].trim().slice(0,-1));
const index=load('videos');
const build=(input,d)=>book.build(api.create(input,require('../guide.json'),load('latent'),load('speech')),api,d);
test('Feed, annual lists and date search agree on new publications',()=>{
  const lib=build(index,data);
  for (const [year,items] of Object.entries(lib.years)){
    if(year<'2026')continue;
    const ids=items.flatMap(i=>i.ids);
    assert.equal(new Set(ids).size,ids.length);
    assert.deepEqual(lib.search(year).map(i=>i.id),items.map(i=>i.id));
    assert.equal(lib.grouped[year].length,items.length);
  }
  for(const [id,day] of [...index.rows,...index.notes||[]]){
    if(day<'2026')continue;
    assert.ok(lib.byNumber.has(id));
    assert.ok(lib.search(day).some(r=>r.id===id||r.ids.includes(id)));
  }
});
test('Replay existing non-video entries through the incremental index',()=>{
  const notes=data.entries.filter(([ids,,kind])=>kind!=='video'&&ids.length===1&&ids[0]<=index.last);
  const entries=data.entries.filter(e=>!notes.includes(e));
  const replay=notes.map(([[id],day,kind,,label])=>[id,'2026-'+day,kind,label]);
  const keys=new Set(replay.map(r=>r[0]));
  const input={...index,notes:[...replay,...(index.notes||[]).filter(r=>!keys.has(r[0]))]};
  const lib=build(input,{...data,entries}),base=build(index,data);
  assert.ok(notes.length>0);
  assert.deepEqual(lib.years[2026].map(r=>r.id).sort(),base.years[2026].map(r=>r.id).sort());
  for(const [[id],day,kind] of notes){
    assert.equal(lib.byNumber.get(id).kind,kind);
    assert.ok(lib.search('2026-'+day).some(r=>r.id===id));
    assert.ok(lib.search('№ '+id).some(r=>r.id===id));
  }
  console.log('Replayed:',notes.length);
});
