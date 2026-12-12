import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{DailyQuota} from './src/index.js';
import {readRank,shortlist,fallback} from './src/web.js';
import {safeUrl,externalQuery,parseParallel} from './src/sources.js';
import {productPage,mediaFor} from './src/photos.js';
const origin='https://rockyversus.github.io';
const sample={title:'Example ZB-404 Street Motorcycle Shoes',url:'https://example.org/boots/404'};
function setup() {
  const counts=new Map(),state={storage:{transaction(fn){return fn({get:k=>counts.get(k),put:(k,v)=>counts.set(k,v)})}}};
  const q=new DailyQuota(state),gate={fetch:(url,opts)=>q.fetch(new Request(url,opts))};
  const env={PILOT_ENABLED:'true',QUOTA:{get:()=>gate,idFromName:x=>x},AI:{run:async()=>({response:{picks:[{id:0,brand:'Example',model:'ZB-404'}]}})}};
  const invoke=(query='Example ZB-404',rank=true,o=origin,route='web')=>worker.fetch(new Request('https://unit.test/'+route,
    {headers:{Origin:o,'Content-Type':'application/json'},method:'POST',body:JSON.stringify({query,rank,slot:'boots'})}),env);
  return {env,gate,invoke,counts};
}
test('reject unsafe links and never fetch arbitrary result pages',()=>{
  for(const u of ['http://example.org','https://u:p@example.org/','https://127.0.0.1','https://[::1]/','https://a.local','javascript:alert(1)'])assert.equal(safeUrl(u),'');
  assert.equal(productPage(sample.url),false);
  assert.equal(productPage('https://www.beansmotobooth.com.bad.org/products/example'),false);
  assert.equal(productPage('https://www.beansmotobooth.com/products/example'),true);
});
test('a misspelling stays in the live query and no model hint is injected',()=>{
  assert.equal(externalQuery('Китайские мотоботинки, кажется, Falsum'),'Falsum motorcycle boots Chinese riding shoes');
});
test('unknown model is accepted only from a retrieved title',()=>{
  assert.equal(shortlist('Example ZB-404',[sample]).length,1);
  assert.equal(shortlist('Example ZB-800',[sample]).length,0);
  assert.equal(readRank({response:{picks:[{id:0,brand:'Example',model:'XYZ999'},{id:4,brand:'Example',model:'ZB-404'}]}},[sample]).length,0);
  assert.deepEqual(readRank({response:'bad json'},[sample]),[]);
});
test('origin, privacy, switch and backward compatibility',async()=>{
  const {invoke,env}=setup();
  assert.equal((await invoke('boots',true,'https://other.example')).status,403);
  assert.equal((await invoke('test@else.example')).status,400);
  assert.equal((await invoke(' ')).status,400);
  const health=await (await worker.fetch(new Request('https://unit.test/health'),env)).json();
  assert.equal(health.scope,'catalog_only');assert.equal(health.web.path,'/web');
  env.PILOT_ENABLED='false';
  assert.equal((await invoke()).status,503);
});
test('one shared AI quota; web continues if exhausted; no catalog leak to model',async t=>{
  const {invoke,env}=setup();env.WEB_RANK='enabled';let calls=0;
  t.mock.method(globalThis,'fetch',async()=>Response.json({result:{structuredContent:{results:[sample]}}}));
  env.AI.run=async(model,{messages})=>{
    calls++;
    const sent=JSON.parse(messages[1].content);
    if(sent.web.length!==1||sent.web[0].title!==sample.title)return {};
    return {response:{picks:[{id:0,brand:'Example',model:'ZB-404'}]}};
  };
  for(let i=0;i<10;i++){
    const x=await (await invoke()).json();
    assert.equal(x.ai,'ranked');assert.equal(x.catalogUsed,false);
    assert.equal(x.candidates[0].sourceUrl,sample.url);
  }
  assert.equal((await invoke('shoe',true,origin,'search')).status,429);
  const x=await (await invoke()).json(); assert.equal(x.ai,'daily_limit');assert.equal(x.candidates.length,1);
  for(let i=11;i<40;i++)assert.equal((await invoke('Example ZB-404',false)).status,200);
  assert.equal((await invoke()).status,429);assert.equal(calls,10);
});
test('provider outage does not spend an AI call or substitute local records',async t=>{
  const {invoke,counts}=setup();
  t.mock.method(globalThis,'fetch',async()=>new Response('not available',{status:403}));
  const res=await invoke();const x=await res.json();
  assert.equal(res.status,503);assert.equal(x.error,'sources_offline');assert.deepEqual(x.candidates,[]);assert.equal(counts.size,1);
});

test('Parallel MCP text and structured responses',()=>{
  const content=[{text:JSON.stringify({results:[sample]})}];
  assert.deepEqual(parseParallel({result:{content}}),[sample]);
  assert.deepEqual(parseParallel({result:{structuredContent:{results:[sample]}}}),[sample]);
});

test('photos must be matched by exact product URL and authorised source host',()=>{
  const base='https://www.beansmotobooth.com/products/',raw='https://cdn.shopify.com/s/files/1/test.jpg';
  const products=[{url:base+'demo',media:[{type:'image',url:raw},{type:'image',url:'https://other.org/x.jpg'}]}];
  assert.deepEqual(mediaFor(base+'diff',products),[]);
  assert.deepEqual(mediaFor(base+'demo',products),[raw]);
});

test('reject a different revision, trousers and masked prefixes, preserve full name',()=>{
  const m={url:'https://example.org/boots',title:'Example XT038WP Touring Boots',via:'Parallel'};
  assert.equal(shortlist('Example XT038WP-2',[m]).length,0);
  assert.equal(shortlist('Example XT038WP',[{...m,title:'Example XT038WP-2 Boots'}]).length,0);
  assert.equal(shortlist('Example X1',[{...m,title:'Мотоштаны Example X1'}]).length,0);
  assert.deepEqual(fallback({...m,title:'EXAMPLE Avenue 3 WP Boots - Black'},'Example Avenue 3 WP'),{brand:'Example',model:'Avenue 3 WP'});
  assert.equal(shortlist('Example XT038WP-2',[{...m,title:'Example Boot Collection',excerpt:'Official touring shoe XT038WP-2'}]).length,1);
});
