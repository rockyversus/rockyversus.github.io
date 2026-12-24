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


test('2025 starts with dated video lessons just like 2026',()=>{
  for(const year of [2025,2026]){
    const choices=lib.starts[year];
    assert.equal(choices.length,3);
    assert.equal(new Set(choices.map(([r])=>r.id)).size,3);
    for(const [r,label] of choices){
      assert.ok(r.day.startsWith(year+'-')&&r.kind==='video'&&!r.restriction&&label.length);
      assert.ok(lib.years[year].includes(r));
    }
  }
  const y=lib.years[2025];
  assert.equal(new Set(y.map(r=>r.day.slice(0,7))).size,12);
  for(const [key,ids] of [['practice',[1513,1308,1087,996]],['review',[1605,844,783]]]){
    const group=lib.contents25.filter(r=>r.category===key);
    assert.ok(group.length>ids.length);
    for(const id of ids)assert.ok(group.some(r=>r.id===id));
  }
  assert.deepEqual(lib.search('2025').map(x=>x.id),y.map(r=>r.id));
});

test('Reader navigation uses topics, keeps the PDF order and resolves older bookmarks',()=>{
  const vm=require('node:vm');
  const el={after(){},addEventListener(){},setAttribute(){},querySelectorAll(){return []},
    querySelector(){return null},hidden:false};
  const elements={shelf:{...el},edition:{...el},volumes:{...el},classic:{...el},all:{...el}};
  const ctx={module:{exports:{}},URLSearchParams,schoolShelfData:data,location:{hash:'#2025'},
    document:{getElementById:id=>elements[id],createElement:()=>({...el})}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../yearbook.js'),'utf8'),ctx);
  const ui=ctx.module.exports.mount({input:{value:''},results:{querySelector(){return el},hidden:true},api});
  ui.bind(engine);
  const render=hash=>{
    ctx.location.hash=hash;
    ui.browse();
    const html=elements.edition.innerHTML;
    assert.doesNotMatch(html,/Страница указателя|Стр\.|Все страницы|data-key="page"/i);
    return html;
  };
  for(const year of [2025,2026]){
    const h=render('#'+year);
    for(const key of ['С чего начать','Все темы','Все месяцы'])assert.ok(h.includes(key));
  }
  const collect=route=>{
    let ids=[];
    for(let p=1;p<=50;p++){
      const hash=route+(route.includes('?')?'&':'?')+'p='+p;
      const h=render(hash);
      ids.push(...Array.from(h.matchAll(/data-post="(\d+)"/g),m=>+m[1]));
      if(!h.includes('Дальше →'))return ids;
    }
    assert.fail('Pagination did not finish');
  };
  const front26=render('#2026');
  const groups=html=>[...html.matchAll(/class="category-line" href="([^"]+)">([^<]+)<span>(\d+)/g)];
  const grouped26=groups(front26);
  assert.deepEqual(grouped26.map(m=>m[2]),groups(render('#2025')).map(m=>m[2]));
  const visible=grouped26.flatMap(([,url,,n])=>{
    const hits=collect(url);
    assert.equal(hits.length,+n);
    return hits;
  });
  const rest=collect('#2026/unassigned');
  assert.equal(rest.length,143);
  assert.deepEqual(visible.concat(rest).sort(),lib.years[2026].map(r=>r.id).sort());
  assert.equal(collect('#2025/unassigned').length,76);
  assert.deepEqual(collect('#2025/unassigned').concat(lib.contents25.filter(r=>r.day.startsWith('2025')).map(r=>r.id)).sort(),lib.years[2025].map(r=>r.id).sort());
  const form=f=>collect('#2026/all?format='+f);
  assert.equal(form('nonvideo').length,62);
  for(const kind of ['unknown','video','photo','text','poll','document'])
    assert.deepEqual(form(kind),lib.years[2026].filter(r=>r.kind===kind).map(r=>r.id));
  assert.equal(collect('#2026/nonvideo').length,67);
  assert.equal(collect('#2026/practice').length,9);
  assert.equal(collect('#2026/study').length,62);
  assert.equal(collect('#2026/notice').length,6);
  assert.match(render('#2026/all?format=photo'),/format=photo&p=2/);
  assert.match(render('#2026/all?format=poll&month=01'),/Сбросить фильтры/);
  const front=render('#2025');
  assert.match(front,/266 ссылок из <a href="#2025\/guide">указателя Фёдора/);
  assert.doesNotMatch(front,/class="category-line" href="#2025\/guide"/);
  const links=[...front.matchAll(/class="category-line" href="#2025\/(\w+)">[^<]*<span>(\d+)<\/span>/g)];
  assert.deepEqual(links.map(m=>m[1]),['practice','slow','turns','control','study','review','japan','road','training','sport','bikes','notice']);
  const ids=[],targets=[],paid=[],unknown=[],albums=new Set();
  const count={};
  for(const [,key,num] of links){
    const items=lib.contents25.filter(r=>r.category===key);
    assert.equal(items.length,+num);
    const group=items.filter(r=>r.linkId);
    assert.ok(group.length>0);
    for(const [filter,expected] of [['',items],['guide',group],['2024',items.filter(r=>r.day.startsWith('2024'))],
      ['2025',items.filter(r=>r.day.startsWith('2025'))],['undated',items.filter(r=>!r.day)]]){
      const seen=[];
      for(let p=1;p<=Math.max(1,Math.ceil(expected.length/10));p++){
        const h=render('#2025/'+key+'?access='+filter+'&p='+p);
        if(p*10<expected.length)assert.ok(h.includes('#2025/'+key+'?'+(filter?'access='+filter+'&':'')+'p='+(p+1)));
        for(const [,id,href,meta] of h.matchAll(/data-post="(\d+)" class="[^"]+"><a href="https:\/\/t\.me\/F_L_R_S_80\/(\d+)"[^>]*><span><small>([^<]+)<\/small>/g)){
          seen.push(+href);
          if(!filter)ids.push(+id);
          if(filter!=='guide')continue;
          targets.push(+href);
          const doc=engine.byId.get(+href);
          assert.equal(+id,doc?.day?doc.id:+href);
          assert.ok(meta.includes('Из указателя'));
          if(meta.includes('Указана оплата'))paid.push(+href);
          if(!doc?.day){
            unknown.push(+href);
            assert.match(meta,/^Без даты/);
            assert.doesNotMatch(meta,/Видео|202[456]/);
          }else{
            assert.ok(meta.startsWith(doc.day.split('-').reverse().join('.')));
            if(doc.ids.length>1){
              albums.add(+id);
              for(const n of doc.ids)assert.ok(h.includes('/'+n+'?single"'));
            }
          }
        }
      }
      assert.deepEqual(seen,expected.map(r=>r.linkId||r.id));
    }
    count[key]=group.length;
  }
  assert.deepEqual(count,{practice:36,study:26,review:20,turns:40,control:22,road:19,training:26,bikes:30,notice:6,slow:11,sport:14,japan:16});
  assert.equal(ids.length,new Set(ids).size);
  assert.equal(ids.length,451);
  assert.equal(ids.filter(id=>lib.years[2025].some(r=>r.id===id)).length,333);
  assert.equal(targets.length,266);
  assert.deepEqual(new Set(targets),new Set(lib.guide.map(r=>r.id)));
  assert.equal(unknown.length,36);
  assert.equal(albums.size,47);
  assert.equal(paid.length,17);
  assert.deepEqual(new Set(paid),new Set(lib.guide.filter(r=>r.paid).map(e=>e.id)));
  assert.match(render('#2025/practice?access=guide&topic=eight'),/F_L_R_S_80\/1518"/);
  assert.match(render('#2025/turns?access=2025&month=03'),/data-post="840"/);
  assert.match(render('#2025/videos?month=03&topic=turnback'),/data-post="840"/);
  assert.match(render('#2025/guide?access=paid'),/17 ссылок/);
  for(let page=1;page<=9;page++){
    const first=lib.guide.find(r=>r.page===page).seq;
    assert.ok(render('#2025/guide?page='+page).includes('data-seq="'+first+'" data-post="'+lib.guide[first-1].id+'" class="guide-row marked"'));
  }
  for(const mode of ['guide','skills']){
    const found=[];
    for(let p=1;p<=27;p++){
      const h=render('#2025/'+mode+'?p='+p);
      for(const m of h.matchAll(/data-seq="(\d+)" data-post="(\d+)"/g))found.push([+m[1],+m[2]]);
    }
    if(mode==='skills')found.sort((x,y)=>x[0]-y[0]);
    assert.deepEqual(found,lib.guide.map(r=>[r.seq,r.id]));
  }
});

test('Scope follows the results filter, never the open table of contents',()=>{
  const vm=require('node:vm');
  const el={hidden:false,after(){},setAttribute(){},addEventListener(){},querySelectorAll(){return []},querySelector(){return null}};
  const banner={hidden:true,firstElementChild:{},lastElementChild:{}};
  const nodes={shelf:{...el},edition:{...el},volumes:{...el},classic:{...el},all:{...el},'search-span':banner};
  let click;
  const scope={...el,dataset:{},addEventListener(name,fn){if(name==='click')click=fn}};
  const ctx={module:{exports:{}},URLSearchParams,schoolShelfData:data,location:{hash:'#2025'},
    document:{getElementById:id=>nodes[id],createElement:()=>scope}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../yearbook.js'),'utf8'),ctx);
  let rows,question='торможение';
  const run=()=>{rows=ui.search(question);ui.results('query')};
  const ui=ctx.module.exports.mount({api,input:{value:''},results:{hidden:true,querySelector(){return el}},onFilter:run});
  assert.equal(banner.hidden,true);
  ui.bind(engine);
  for(const year of ['2024','2025','2026']){
    ctx.location.hash='#'+year;
    ui.browse();
    assert.equal(banner.hidden,false);
    assert.equal(banner.firstElementChild.textContent,'Поиск по всем годам');
    assert.equal(banner.lastElementChild.textContent,'2024 · 2025 · 2026');
    run();
    const before=lib.search(question);
    assert.deepEqual(rows.map(r=>r.id),before.map(r=>r.id));
    const dated=rows.filter(r=>r.day);
    assert.deepEqual([...new Set(dated.map(r=>r.day.slice(0,4)))].sort(),['2024','2025','2026']);
    const undated=rows.filter(r=>!r.day);
    assert.ok(undated.length>0&&undated.every(r=>lib.guide.some(e=>e.id===r.guideId)));
    assert.ok(scope.innerHTML.includes(undated.length+' материала без даты'));
    click({target:{closest:()=>({dataset:{scope:year}})}});
    assert.equal(banner.lastElementChild.textContent,year+' год');
    assert.doesNotMatch(scope.innerHTML,/без даты/);
    assert.deepEqual(rows.map(r=>r.id),before.filter(r=>r.day.startsWith(year)).map(r=>r.id));
    ui.results('similar');
    assert.equal(banner.firstElementChild.textContent,'Поиск по всем годам');
    ui.results('query');
    assert.equal(banner.lastElementChild.textContent,year+' год');
    click({target:{closest:()=>({dataset:{scope:''}})}});
    assert.equal(banner.lastElementChild.textContent,'2024 · 2025 · 2026');
    assert.equal(rows.length,before.length);
  }
  click({target:{closest:()=>({dataset:{scope:'2025'}})}});
  question='слалом';run();
  assert.equal(banner.lastElementChild.textContent,'2024 · 2025 · 2026');
  assert.equal(rows.length,lib.search(question).length);
  question='2025';run();
  assert.doesNotMatch(scope.innerHTML,/без даты/);
});
