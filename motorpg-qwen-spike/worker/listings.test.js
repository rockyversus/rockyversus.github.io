import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {DailyQuota} from './src/index.js';
import {related,decodeUcp} from './src/listings.js';
const host='catalog.shopify.com';
const photo=n=>'https://cdn.shopify.com/s/files/1/'+n+'.jpg';
const url='https://example.com/products/mt038wp?shcgid=sample&utm_source=shopify';
const store={title:'SCOYCO MT038WP motorcycle boots',url,media:['1','1','2','3','4','5'].map(n=>({type:'image',url:photo(n)}))};
const match=(title,model='MT038WP')=>related({title},'boots','SCOYCO',model,host);
test('match full name, reject lookalike revision, accessory and wrong category',()=>{
  assert.ok(match(store.title));assert.ok(!match('SCOYCO MT038WP-2 boots'));
  assert.ok(!match('SCOYCO MT038WP gloves'));assert.ok(!match('SCOYCO MT038WP sliders'));
  assert.ok(!match('SCOYCO MT038WP boot laces'));assert.ok(!match('SCOYCO MT038WP boots','MT038WP-2'));
  assert.ok(!match('SCOYCO MT038WP boots','MT038'));assert.ok(!match('SCOYCO MT038WP boots','MT039'));
  assert.ok(related({title:'SULAITE™ B1 Motorcycle Riding Shoes'},'boots','Sulaite','B1',host));
  assert.ok(!related({title:'SULAITE B10 boots'},'boots','Sulaite','B1',host));
});
test('JSON and streamed response',()=>{
 const v={id:1,result:{}};assert.deepEqual(decodeUcp(JSON.stringify(v)),v);
 assert.deepEqual(decodeUcp('event: message\ndata: '+JSON.stringify(v)+'\n\n'),v);
});
function mock(){
 const counts=new Map(),q=new DailyQuota({storage:{transaction(fn){return fn({get:k=>counts.get(k),put:(k,v)=>counts.set(k,v)})}}});
 const env={PILOT_ENABLED:'true',QUOTA:{idFromName:x=>x,get:()=>({fetch:(url,opts)=>q.fetch(new Request(url,opts))})}};
 const invoke=(brand='SCOYCO',model='MT038WP',path='photos')=>worker.fetch(new Request('https://unit.test/'+path,
 {method:'POST',headers:{Origin:'https://rockyversus.github.io','Content-Type':'application/json'},body:JSON.stringify({slot:'boots',brand,model,rank:true,query:brand+' '+model})}),env);
 return {env,counts,invoke};
}
test('only fixed stores, attribution, four distinct media, no AI binding',async t=>{
 const {invoke,counts}=mock();
 const network=t.mock.method(globalThis,'fetch',async (host)=>{assert.equal(host,'https://online.hatoya.co.jp/api/ucp/mcp');return Response.json({result:{structuredContent:{products:[store]}}})});
 const r=await (await invoke()).json();assert.deepEqual(r.listing.photos,['1','2','3','4'].map(photo));assert.equal(r.listing.url,url);
 assert.equal((await invoke('https://x.com','fake')).status,400);assert.equal(network.mock.callCount(),1);
 assert.equal(counts.size,1);
});
test('no arbitrary image host, mixed products or bad URL',async t=>{
 const {invoke}=mock();
 const products=[{...store,media:[{type:'image',url:'https://other.example.org/a.jpg'}]},{...store,title:'SCOYCO MT038WP-2 boots'},{...store,url:'http://x.com/products/warm'}];
 t.mock.method(globalThis,'fetch',async()=>Response.json({result:{structuredContent:{products}}}));
 assert.equal((await (await invoke()).json()).listing,null);
});
test('no web AI while paused and separate photo limits',async t=>{
 const {invoke,env,counts}=mock();env.AI={run:t.mock.fn()};
 t.mock.method(globalThis,'fetch',async()=>Response.json({result:{structuredContent:{products:[],results:[store]}}}));
 assert.equal((await (await invoke('SCOYCO','MT038WP','web')).json()).ai,'off');assert.equal(env.AI.run.mock.callCount(),0);
 counts.set('photos:'+new Date().toISOString().slice(0,10),120);assert.equal((await invoke()).status,429);
});
test('manufacturer name may be implicit only on its own shop, not a different brand',()=>{
 const p={title:'DX-2570RR Racing and road boots'};
 assert.ok(!related({title:'T-GP Plus R V4 Airflow Jacket'},'jacket','Alpinestars','T-GP Plus R V4','www.alpinestars.com'));
 assert.ok(related({title:'T-GP Plus R V4 Airflow Jacket'},'jacket','Alpinestars','T-GP Plus R V4 Airflow','www.alpinestars.com'));
 assert.ok(related(p,'boots','Duhan','DX-2570RR','duhan-moto.com'));
 assert.ok(!related(p,'boots','Duhan','DX-2570RR',host));
 assert.ok(!related({title:'NOTFIVE RFX1 Gloves'},'gloves','FIVE','RFX1',host));
 assert.ok(!related({title:'FIVE RFX1 EVO Racing Gloves'},'gloves','FIVE','RFX1',host));
 assert.ok(!related({title:'Arai Quantic Replacement Visor'},'helmet','Arai','Quantic',host));
 assert.ok(related({title:'REV’IT! Sand 4 H2O Pants'},'pants','REVIT','Sand 4 H2O',host));
 assert.ok(!related({title:'REV’IT! Sand 4 H2O Jacket'},'pants','REVIT','Sand 4 H2O',host));
});
test('get_product may enrich an exact search result only by matching identifier',async t=>{
 const {invoke}=mock();let same=true;
 const stub={id:'gid://shopify/p/1',title:'Apex AA11 Motorcycle Boots',variants:[{url,seller:{name:'Riding shop'}}],media:store.media.slice(0,1)};
 t.mock.method(globalThis,'fetch',async (host,opts)=>{
  const {name}=JSON.parse(opts.body).params;
  const data=name==='search_catalog'?{products:[stub]}:{product:{...stub,id:same?stub.id:'gid://shopify/p/2',media:store.media}};
  return Response.json({result:{structuredContent:data}});
 });
 const check=async()=>await (await invoke('Apex','AA11')).json();
 let a=await check();assert.equal(a.listing.photos.length,4);assert.equal(a.listing.url,url);
 same=false;a=await check();assert.equal(a.listing.photos.length,1);
});
