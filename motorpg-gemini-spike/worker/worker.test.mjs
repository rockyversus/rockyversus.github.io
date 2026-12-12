import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker,{readCorrection,reserve} from './src/index.js';
const origin='https://rockyversus.github.io';
function setup(){
  const db=new DatabaseSync(':memory:');
  const env={GEMINI_API_KEY:'unit-test-only',QUOTA:{
    prepare(sql){return {sql,values:[],bind(...v){this.values=v;return this}}},
    async batch(statements){return statements.map(({sql,values})=>({success:true,results:db.prepare(sql).all(...values)}))}
  }};
  const post=(query,options={})=>{
    const r=new Request('https://worker.example/search',{method:'POST',
      headers:{'Content-Type':'application/json',Origin:options.origin??origin,'CF-IPCountry':'US'},
      body:JSON.stringify({slot:'boots',optIn:true,query,...options.body})});
    if(!options.anonymous)r.cf={country:options.country||'US'};
    return worker.fetch(r,env);
  };
  return {db,env,post};
}
const message=(brand,model,more={})=>({status:'completed',steps:[
  {type:'thought',signature:'not for users'},
  {type:'model_output',content:[{type:'text',text:JSON.stringify({brand,model,...more})}]}
]});
test('D1 SQL on SQLite caps concurrent reservations at ten, saves no other data',async()=>{
  const {env,db}=setup();
  assert.equal((await Promise.all(Array.from({length:25},()=>reserve(env.QUOTA)))).filter(Boolean).length,10);
  const info=db.prepare('select * from daily').get();
  assert.deepEqual(Object.keys(info),['day','used']);assert.equal(info.used,10);
  db.prepare("update daily set day='2000-01-01'").run();
  assert.equal(await reserve(env.QUOTA),true);
});
test('fail closed for no opt-in, wrong slot, region, location spoofing, no binding and personal information',async t=>{
  const {post,env}=setup();let calls=0;
  t.mock.method(globalThis,'fetch',()=>{calls++;throw new Error()});
  for(const country of ['RU','DE','CH','GB','XX'])assert.equal((await post('TCX Street',{country})).status,403);
  for(const opt of [{anonymous:true},{origin:'https://elsewhere.example'},{body:{optIn:false}},{body:{slot:'jacket'}}])
    assert.ok((await post('TCX Street',opt)).status>=400);
  for(const q of ['hello@example.org','https://site.ru','my.site.xyz','телефон 123','1122334455','a'.repeat(210)]){
    assert.equal((await (await post(q)).json()).state,'skipped');
  }
  env.GEMINI_DISABLED='true';assert.equal((await post('TCX Street')).status,403);
  delete env.GEMINI_DISABLED;delete env.GEMINI_API_KEY;assert.equal((await post('TCX Street')).status,403);
  assert.equal(calls,0);
});
test('only the description is submitted, never an answer URL, private fields or generated text',async t=>{
  const {post,env}=setup();const requests=[];
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    requests.push({url,opts});return Response.json(message('TCX','Street 3 WP'));
  });
  for(let i=0;i<10;i++){
    const result=await post('ти си икс стрит три вп',{body:{profile:'never send this'}});
    assert.equal(result.headers.get('Access-Control-Allow-Origin'),origin);
    assert.equal(result.headers.get('Cache-Control'),'no-store');
    assert.deepEqual(await result.json(),{state:'parsed',hint:{brand:'TCX',model:'Street 3 WP'}});
  }
  assert.equal((await post('TCX Street 3 WP')).status,429);
  assert.equal(requests.length,10);
  const {url,opts}=requests[0],data=JSON.parse(opts.body);
  assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/interactions');
  assert.equal(opts.redirect,'manual');assert.equal(opts.headers['x-goog-api-key'],env.GEMINI_API_KEY);
  assert.deepEqual(JSON.parse(data.input),{description:'ти си икс стрит три вп'});
  assert.equal(data.store,false);assert.equal(data.tools,undefined);
});
test('reject wrong model, invented variant, link or bad response',()=>{
  for(const [q,v] of [
    ['SCOYCO MT038WP-2',message('SCOYCO','MT038WP')],['SCOYCO MT038WP',message('SCOYCO','MT038WP-2')],
    ['TCX Street 3 WP',message('TCX','Street 3')],['Sailun',message('SULAITE','B1')],
    ['Sailun',message('Example','City',{href:'https://invalid.test'})],
    ['мотообувь',message('Example','www.bad')],['test',{}]
  ])assert.equal(readCorrection(v,q),null);
  assert.equal(readCorrection(message('SCOYCO','MT038WP-2'),'SCOYCO MT038WP-2').model,'MT038WP-2');
});
test('upstream error counts, no error body or retry, D1 failure blocks the provider',async t=>{
  const {post,db,env}=setup();let calls=0;
  t.mock.method(globalThis,'fetch',async()=>{calls++;return new Response('sensitive upstream text',{status:429})});
  assert.deepEqual(await (await post('ти си икс стрит')).json(),{state:'quota'});
  assert.equal(db.prepare('SELECT used FROM daily').get().used,1);
  env.QUOTA.batch=async()=>{throw new Error('private')};
  assert.deepEqual(await (await post('ти си икс стрит')).json(),{state:'unavailable'});
  assert.equal(calls,1);
});
test('refuse redirects without sending a key to the redirect target',async t=>{
  const {post}=setup();let requests=0;
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    requests++;
    assert.equal(opts.redirect,'manual');
    return Response.redirect('https://example.org',302);
  });
  assert.deepEqual(await (await post('TCX Street 3 WP')).json(),{state:'unavailable'});
  assert.equal(requests,1);
});
