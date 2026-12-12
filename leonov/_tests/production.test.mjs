import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import local from '../search.js';
import {createLookup,canSend} from '../qwen.js';
import {lessons} from '../../motorpg-qwen-spike/worker/src/leonov.js';

const allowed = new Set(Object.keys(lessons).map(Number));
const success = ids => Response.json({mode:'leonov',ids});
test('Одна форма на обеих страницах, предупреждение о передаче, без имени поля в URL',()=>{
  for (const name of ['index','search']) {
    const html=readFileSync(new URL('../'+name+'.html',import.meta.url),'utf8');
    const form=html.match(/<form[\s\S]*?<\/form>/)[0];
    assert.equal(form.match(/type="submit"/g).length,1);
    assert.doesNotMatch(form,/\sname=/);
    assert.match(form,/aria-describedby="search-privacy"/);
    assert.match(html,/id="search-privacy">[^<]*Qwen[^<]*Cloudflare/);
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
