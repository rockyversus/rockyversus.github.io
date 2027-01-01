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
test('Moscow publication timestamps stay separate from video durations',{skip:!index.publishedMsk},()=>{
  // Older bundled snapshots predate publication times.
  const items=Object.values(build(index,data).years).flat();
  const stamps=index.publishedMsk;
  for(const [key,value] of Object.entries(stamps)){
    assert.match(key,/^[1-9]\d*$/);
    assert.match(value,/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d\+03:00$/);
  }
  for(const [id,day] of [...index.rows,...index.notes||[]]){
    assert.equal(stamps[id]?.slice(0,10),day,'Publication date for '+id);
  }
  const timed=items.filter(item=>item.ids.some(id=>stamps[id]?.slice(0,10)===item.day));
  console.log('Timed feed posts:',timed.length,'of',items.length);
  assert.ok(timed.length>0);
});
test('Reading estimates use only the newest 50 feed posts',{skip:!index.feedWords},()=>{
  const rows=Object.values(build(index,data).years).flat()
    .sort((a,b)=>b.day.localeCompare(a.day)||b.id-a.id);
  const latest=new Set(rows.slice(0,50).map(r=>String(r.id)));
  const entries=Object.entries(index.feedWords);
  assert.ok(entries.length<=50);
  for(const [id,words] of entries){
    assert.ok(latest.has(id),'Not among the newest 50 posts: '+id);
    assert.ok(Number.isSafeInteger(words)&&words>=0);
  }
});
