// Top-1 and top-3 are measured against the same video IDs.
// For the local engine use the published order: first topic, then its links.
// Usage: node leonov/_tests/qwen-benchmark.mjs [path-to-recorded-answers.json]
// Fixed inputs only. No answers or expected matches are sent to the model.
const samples = [
  'Перед шлагбаумом все едут по метру, а я уже ногами по асфальту перебираю.',
  'Еду вдоль одной цепочки машин и хочу сместиться в просвет между двумя другими. Есть такой пример?',
  'Хочу поехать обратно, а между двумя заборами за один раз не помещаюсь.',
  'На выходе из виража оказываюсь у внешней разметки. Как выбрать линию?',
  'Хочу увидеть, как тренер и ученик по-разному огибают одну цепочку конусов.',
  'Байк уже идёт по дуге, а впереди всё встало. Как тут встать вместе с потоком?',
  'Два способа развернуться во дворе',
  'Контрруление',
  'Как меняется радиус поворота из-за положения тела?',
  'Какие перчатки купить на осень?',
  'Где посмотреть расписание на субботу?',
  'Как трогаться на крутом подъёме?'
];
import local from '../search.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const accepted=[[13,1495],[924],[840,956,81],[1456,1141],[843],[933,1012,1219],[840],[929],[395],[],[],[]];
const html=readFileSync(new URL('../search.html',import.meta.url),'utf8');
const topics=Array.from(html.matchAll(/<details id="([a-z]+)">([\s\S]*?)<\/details>/g),
  ([,id,body])=>({id,text:local.normalize(body.replace(/<[^>]+>/g,' ')),ids:Array.from(body.matchAll(/F_L_R_S_80\/(\d+)/g),m=>Number(m[1]))}));
const baseline=samples.map(q=>[...new Set(local.chooseTopics(q,topics).flatMap(t=>t.ids))].slice(0,3));
function score(rows){
 assert.equal(rows.length,accepted.length);
 const hit=(ids,i,n)=>accepted[i].length ? ids.slice(0,n).some(id=>accepted[i].includes(id)) : ids.length===0;
 return {first:rows.filter((ids,i)=>hit(ids,i,1)).length,first3:rows.filter((ids,i)=>hit(ids,i,3)).length,emptyCorrect:rows.filter((ids,i)=>!accepted[i].length&&!ids.length).length};
}
const result={samples,accepted,baseline,scoreLocal:score(baseline)};
if(process.argv[2]){
 const response=JSON.parse(readFileSync(process.argv[2],'utf8'));
 assert.deepEqual(response.queries,samples);
 result.qwen=response.answers;
 result.scoreQwen=score(result.qwen);
}
console.log(JSON.stringify(result,null,2));
if(process.argv[2]){
 const recorded=JSON.parse(readFileSync(process.argv[2],'utf8'));
 assert.deepEqual(recorded.local,baseline);
 assert.deepEqual(recorded.accepted,accepted);
 assert.deepEqual(result.scoreQwen,{first:11,first3:11,emptyCorrect:3});
 assert.deepEqual(result.scoreLocal,{first:4,first3:6,emptyCorrect:3});
}
