import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import local from '../search.js';
import {createLookup,canSend} from '../qwen.js';
import {lessons} from '../../motorpg-qwen-spike/worker/src/leonov.js';

const allowed = new Set(Object.keys(lessons).map(Number));
const success = ids => Response.json({mode:'leonov',ids});
test('Одна форма на обеих страницах, поиск остаётся на устройстве',()=>{
  for (const name of ['index','search']) {
    const html=readFileSync(new URL('../'+name+'.html',import.meta.url),'utf8');
    const form=html.match(/<form[\s\S]*?<\/form>/)[0];
    assert.equal(form.match(/type="submit"/g).length,1);
    assert.doesNotMatch(form,/\sname=/);
    assert.match(form,/aria-describedby="search-privacy"/);
    const help=html.match(/<details class="search-help">[\s\S]*?<\/details>/)?.[0];
    assert.ok(help, name);
    assert.match(help,/<summary>Как работает поиск<\/summary>/);
    assert.match(help,/Qwen/);
    assert.match(html,/archive.js/);
    assert.doesNotMatch(readFileSync(new URL('../search.js',import.meta.url),'utf8'),/import\(['"]\.\/qwen|workers\.dev|\.lookup\(/);
    const visible=html.replace(help,'');
    assert.match(visible,/id="search-privacy">Вопрос остаётся на вашем устройстве\./);
    assert.doesNotMatch(visible,/Qwen|Cloudflare/);
    assert.match(visible,/id="coverage"/);
    assert.match(visible,/id="browse"/);
  }
});
test('В ответах нет внешних адресов, повторов или постов за пределами видеотеки',async()=>{
  const lookup=createLookup(allowed,async(endpoint,options)=>{
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.equal(options.method,'POST');
    assert.equal(options.cache,'no-store');
    assert.equal(new URL(endpoint).search,'');
    assert.deepEqual(JSON.parse(options.body),{query:'проверка выдачи'});
    return success([13,999000,13,'https://example.org/',1495,924,370]);
  });
  assert.deepEqual(await lookup('проверка выдачи'),[13,1495,924]);
  await assert.rejects(createLookup(allowed,async()=>success([932175]))('незнакомый номер'),/invalid_response/);
});
test('Контакты, ссылки и пустой ввод остаются на устройстве',async()=>{
  let n=0;
  const lookup=createLookup(allowed,async()=>{n++;return success([])});
  for (const text of ['','?','..!!','Тут +7 (000) 000-00-00','пиши @handle','смотри t.me/example','пример https://example.org','a@example.net','А'.repeat(201)]) {
    await assert.rejects(lookup(text),/invalid_query/);
  }
  assert.ok(canSend('Как ехать 3 км/ч?'));
  assert.equal(n,0);
});
test('Одновременные и повторные вопросы расходуют один запрос, пустой ответ тоже запоминается',async()=>{
  let n=0;
  const lookup=createLookup(allowed,async()=>{n++;return success([])});
  assert.deepEqual(await Promise.all([lookup('Как повернуть?'),lookup('как повернуть')]),[[],[]]);
  assert.deepEqual(await lookup('Как  повернуть!'),[]);
  assert.equal(n,1);
});
test('Обрыв соединения, истечение времени и исчерпанная квота не дают ложных ответов',async()=>{
  let n=0;
  const lookup=createLookup(allowed,async()=>{
    n++;
    if(n===1) return new Response(null,{status:503});
    if(n===2) return success([840]);
    return new Response(null,{status:429});
  });
  await assert.rejects(lookup('новый запрос'),/unavailable/);
  assert.deepEqual(await lookup('новый запрос'),[840]);
  await assert.rejects(lookup('второй запрос'),/limit/);
  await assert.rejects(lookup('третий запрос'),/limit/);
  assert.deepEqual(await lookup('новый запрос'),[840]);
  assert.equal(n,3);
  const slow=createLookup(allowed,async(_,options)=>new Promise((resolve,reject)=>{
    options.signal.addEventListener('abort',()=>reject(new Error('timeout')));
  }),5);
  await assert.rejects(slow('проверка задержки'),/timeout/);
});
test('Потеря равновесия и смена ряда ведут к разным роликам без вызова модели',()=>{
  for (const s of ['У шлагбаума еду по метру и перебираю ногами', 'В очереди подпираю байк ботинком','Шатает в пробке','Боюсь потерять баланс пока еду шагом','На небольшой скорости у светофора приходится выставить ногу']) {
    assert.equal(local.specificSkill(local.normalize(s)),'balance',s);
    assert.deepEqual(local.localPicks(s),[13,1495],s);
  }
  for(const s of ['Хочу перестроиться в пробке, не выставляя ногу','Как сменить ряд','Хочу сместиться из одного междурядья в другое']) {
    assert.deepEqual(local.localPicks(s),[924]);
  }
});
test('Быстрые подборки используют только известные ссылки и не подменяют вопросы о других услугах',()=>{
  for(const s of ['Сколько стоит разворот?','Где парковка возле тупика','Куда записаться на замену цепи на мотоцикле?']) assert.deepEqual(local.localPicks(s),[]);
  for(const [s,id] of [['Разворот во дворе',956],['Хочу изучать повороты',1242],['Контрруление',929],['Остановка на дуге',933],['Траектория',1456]]) {
    const picks=local.localPicks(s);
    assert.equal(picks[0],id);
    assert.ok(picks.every(n=>allowed.has(n)));
  }
});

test('Междурядье сразу даёт три открытых ролика, первым идёт перестроение',()=>{
  for (const text of ['междурядье','Междурядье!','между рядами','езда в междурядье','Как ездить в междурядье?']) {
    assert.equal(local.specificSkill(local.normalize(text)),'traffic',text);
    assert.deepEqual(local.localPicks(text),[924,13,1495],text);
  }
  assert.deepEqual(local.localPicks('В междурядье теряю равновесие'),[13,1495]);
  assert.deepEqual(local.localPicks('Как перестроиться из одного междурядья в другое?'),[924]);
});
test('Для каждой из восьми тем доступны прямые ссылки даже без ответа модели',()=>{
  const html = readFileSync(new URL('../search.html', import.meta.url),'utf8');
  const topics = [...html.matchAll(/<details id="([a-z]+)">([\s\S]*?)<\/details>/g)].map(([,id,body])=>({
    id, text:local.normalize(body.replace(/<[^>]+>/g,' ')),
    videoIds:[...body.matchAll(/<li>\s*<a href="https:\/\/t\.me\/F_L_R_S_80\/(\d+)"/g)].map(m=>Number(m[1]))
  }));
  assert.equal(topics.length,8);
  for(const t of topics){
    const results=local.topicVideos([t]);
    assert.ok(results.length>0 && results.length<=3,t.id);
    assert.ok(results.every(id=>allowed.has(id)&&id!==2139));
  }
  assert.deepEqual(local.topicVideos(local.chooseTopics('междурядье',topics)),[924,13,1495]);
  assert.deepEqual(local.topicVideos(local.chooseTopics('купить шлем',topics)),[]);
  assert.deepEqual(local.topicVideos([{videoIds:[13,13,1495]},{videoIds:[924,81]}]),[13,1495,924]);
});

test('При задержке модуля срабатывает локальный поиск, а следующий запрос может получить модуль', async()=>{
  let finish;
  const pending = new Promise(resolve=>{finish=resolve});
  assert.equal(await local.waitForModel(pending, 12),null);
  const service = {};
  finish(service);
  assert.equal(await local.waitForModel(pending, 12),service);
});

test('Загрузка каталога ограничена по времени, версия есть только у фонового запроса',async()=>{
  const clean='https://rockyversus.github.io/leonov/search.html';
  const link={href:clean,dataset:{catalogVersion:'10'}};
  const blocked=(url,opts)=>new Promise((_,reject)=>{
    assert.equal(url.href,clean+'?v=10');
    assert.equal(opts.mode,'same-origin');
    opts.signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true});
  });
  await assert.rejects(local.loadCatalog(link,12,blocked),/aborted/);
  assert.equal(link.href,clean);
  assert.equal(await local.loadCatalog(link,50,async()=>new Response('loaded')),'loaded');
  await assert.rejects(local.loadCatalog(link,50,async()=>new Response(null,{status:503})),/unavailable/);
});

test('Похожие материалы не выдаются за точные совпадения',()=>{
  assert.equal(local.resultTitle(3,true),'По теме · 3 видео');
  assert.equal(local.resultTitle(3),'Нашли 3 видео');
  assert.equal(local.resultTitle(0,true),'Совпадений нет');
});

test('Поломка или расход топлива не превращаются в урок из-за упоминания места',()=>{
  const topics=['yard','city','slow','lean','stop','line','start','country'].map(id=>({id,text:id}));
  for(const q of ['На первом перекрёстке заглох','Еду в пробке, глохнет мотор','Мотоцикл не заводится во дворе',
     'В пробке включается вентилятор','Какой расход в городе?','Не работает сцепление в пробке']){
    assert.deepEqual(local.localPicks(q),[],q);
    assert.deepEqual(local.chooseTopics(q,topics),[],q);
  }
  assert.equal(local.chooseTopics('Как повернуть на перекрёстке?',topics)[0].id,'city');
  assert.deepEqual(local.localPicks('В пробке ставлю ногу'),[13,1495]);
});

test('В полном вопросе учитывается манёвр, в коротком можно указать одно место',()=>{
  const topics=['yard','city','slow','lean','stop','line','start','country'].map(id=>({id,text:id}));
  for(const [place,id] of [['во дворе','yard'],['парковка','yard'],['пробка','slow'],['на перекрёстке','city'],['у светофора','slow']]) {
    assert.equal(local.chooseTopics(place,topics)[0].id,id,place);
  }
  for(const q of ['Как смазать цепь во дворе?', 'Как одеваться в городе?', 'Как накачать колесо на парковке?', 'Как тронуться на горке у светофора?']){
    assert.deepEqual(local.chooseTopics(q,topics),[],q);
  }
});
