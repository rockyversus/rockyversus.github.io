import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import handler, {DailyQuota} from './src/index.js';
import {lessons,readRank,samples} from './src/leonov.js';

const origin='https://rockyversus.github.io';
function sandbox(answer) {
  const store=new Map();
  const gate=new DailyQuota({storage:{transaction:async fn=>fn({
    get:async k=>store.get(k),put:async(k,v)=>store.set(k,v)
  })}});
  const calls=[];
  const env={PILOT_ENABLED:'true',AI:{run:async (model,opts)=>{
    calls.push({model,opts});
    return {choices:[{message:{content:JSON.stringify(answer)}}]};
  }},QUOTA:{idFromName:s=>s,get:id=>{
    assert.equal(id,'all-clients');
    return {fetch:(url,opts)=>gate.fetch(new Request(url,opts))};
  }}};
  const post=(body,from=origin,path='/leonov')=>handler.fetch(new Request('https://test.local'+path,{
    method:'POST',headers:{Origin:from,'Content-Type':'application/json'},body:JSON.stringify(body)
  }),env);
  return {calls,env,post};
}
test('из одного источника доступны ровно 24 разрешённых поста',()=>{
  const html=readFileSync(new URL('../../leonov/search.html',import.meta.url),'utf8');
  const listed = new Set([...html.matchAll(/<details id="[a-z]+">([\s\S]*?)<\/details>/g)]
    .flatMap(m=>Array.from(m[1].matchAll(/https:\/\/t\.me\/F_L_R_S_80\/(\d+)/g),row=>row[1])));
  assert.equal(listed.size,24);
  assert.deepEqual(listed,new Set(Object.keys(lessons)));
});
test('в выдаче остаются только номера, без текста модели и повторов',async()=>{
  const {post,calls}=sandbox({answers:[[924,'13',99999,924,1495,370]],url:'invalid'});
  const response=await post({query:'двигаюсь в заторе'});
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  assert.deepEqual(await response.json(),{mode:'leonov',model:'@cf/qwen/qwen3.8-27b',ids:[924,13,1495]});
  assert.equal(calls.length,1);
  assert.ok(!calls[0].opts.messages[0].content.includes('ботин'));
});
test('отклонение неизвестных постов, испорченных ответов и ограниченного урока',async()=>{
  assert.throws(()=>readRank({response:{answers:[[99885]]}},1));
  assert.throws(()=>readRank({response:{answers:[[840]]}},2));
  assert.deepEqual(readRank({response:{answers:[[]]}},1),[[]]);
  const {post}=sandbox({answers:[[2139,1456]]});
  assert.deepEqual((await (await post({query:'повороты'})).json()).ids,[1456]);
  assert.deepEqual((await (await post({query:'урок 57 минут'})).json()).ids,[2139,1456]);
});
test('отказ до обращения к модели для некорректных данных, из чужого браузера и при отключении',async()=>{
  const {post,calls,env}=sandbox({});
  for(const val of [' ','X'.repeat(201),'a@b.c','+7 999 123 45 67','https://test.local']) assert.equal((await post({query:val})).status,400);
  assert.equal((await post({query:'город',check:true})).status,400);
  assert.equal((await post({query:'пробка'},'https://example.org')).status,403);
  env.PILOT_ENABLED='false';
  assert.equal((await post({query:'город'})).status,503);
  assert.equal(calls.length,0);
});
test('12 фиксированных вопросов стоят один вызов, оба проекта соблюдают прежний дневной предел',async()=>{
  const {post,calls}=sandbox({answers:samples.map(()=>[])});
  const result=await (await post({check:true})).json();
  assert.equal(result.answers.length,12);
  assert.equal(calls.length,1);
  assert.deepEqual(JSON.parse(calls[0].opts.messages[1].content),{queries:samples});
  for(let i=0;i<9;i++) await post({query:'найти обувь',slot:'boots'},origin,'/search');
  assert.equal((await post({query:'повороты'})).status,429);
  assert.equal((await post({query:'найти обувь',slot:'boots'},origin,'/search')).status,429);
  assert.equal(calls.length,10);
});
