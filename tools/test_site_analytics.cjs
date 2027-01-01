const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const code=fs.readFileSync(require('node:path').join(__dirname,'../assets/site-analytics.js'),'utf8');
const ORIGIN='https://rockyversus.github.io';
function simulate(url, state, lang='ru') {
 const loc=new URL(url); let reloaded=0;loc.reload=()=>reloaded++;
 const scripts=[],listeners={},winListeners={},store=new Map(state===undefined?[]:[['site-analytics-consent-v1',state]]);
 const storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 class Node {
  constructor(tag){ this.tagName=tag;this.id='';this.hidden=false;this.children={};this.events={};this.dataset={}; }
  setAttribute(k,v){this[k]=v} addEventListener(name,fn){this.events[name]=fn}
  querySelector(sel){if(!this.children[sel])this.children[sel]=new Node(sel);return this.children[sel]}
  focus(){} closest(){return this}
 }
 const elements={};
 const document={
   querySelectorAll:()=>[],
   documentElement:{lang},readyState:'complete',referrer:'https://t.me/motorpg/123?private=test',
   head:{appendChild(n){if(n.tagName==='script')scripts.push(n.src)}},
   body:{append(...nodes){for(const n of nodes)elements[n.id]=n}},
   cookie:'', createElement:tag=>new Node(tag), getElementById:id=>elements[id],
   addEventListener:(name,fn)=>listeners[name]=fn
 };
 const window={addEventListener:(name,fn)=>winListeners[name]=fn};
 const env={location:loc,document,window,localStorage:storage,sessionStorage:storage,Element:Node,URL,Set,Date};
 vm.runInNewContext(code,env);
 const banner=elements['site-analytics-banner'];
 function choose(v){const b=new Node('button');b.dataset.choice=v;banner.events.click({target:b});}
 return {elements,scripts,store,choose,window,listeners,loc,reloaded:()=>reloaded, banner};
}
const r=simulate(ORIGIN+'/');
assert.equal(r.scripts.length,0);assert.equal(r.banner.hidden,false);
r.choose('no');assert.equal(r.scripts.length,0);assert.equal(r.store.get('site-analytics-consent-v1'),'no');assert.equal(r.banner.hidden,true);
r.choose('yes');assert.equal(r.scripts.length,1);assert.equal(r.window.ym.a.length,1);
const init=r.window.ym.a[0];assert.equal(init[0],116402803);assert.equal(init[1],'init');assert.equal(init[2].clickmap,false);assert.equal(init[2].webvisor,false);assert.equal(init[2].trackLinks,false);
r.choose('yes');assert.equal(r.scripts.length,1);r.choose('no');assert.equal(r.reloaded(),1);
const publicPages=['/','/webtoons/','/gogol.html','/gogol-en.html','/kiselev/en/','/kiselev/interactive/','/kiselev/en/interactive/'];
for(const path of publicPages){const page=simulate(ORIGIN+path,'yes');assert.equal(page.scripts.length,1,path);assert.equal(page.window.ym.a[0][2].url,ORIGIN+path);assert.equal(page.banner.hidden,true)}
for(const path of ['/moto/armory/','/moto/armory/build.html?try=apex','/moto/search/','/kiselev/search/','/leonov/','/privacy.html','/gogol-beta-27c2a67572474b29.html','/?private=abc']){
 const x=simulate(ORIGIN+path,'yes');assert.equal(x.scripts.length,0,path);assert.equal(x.banner,undefined)
}
assert.equal(simulate('file:///index.html','yes').scripts.length,0);
// Old Moto RPG pages are bridges. Check the actual files, including the draft editor.
const path=require('node:path');
const motoRoot=path.join(__dirname,'../moto');
const bridges=fs.readdirSync(motoRoot,{recursive:true}).filter(file=>file.endsWith('.html'));
assert.ok(bridges.includes(path.join('armory','build.html')));
for(const file of bridges) {
  const html=fs.readFileSync(path.join(motoRoot,file),'utf8');
  assert.doesNotMatch(html,/site-analytics|mc[.]yandex|ym\s*\(/i,file);
}
const tagged=simulate(ORIGIN+'/?utm_source=telegram&utm_medium=messenger&utm_campaign=rs-taichi-rss017#chapter','yes');
assert.equal(tagged.window.ym.a[0][2].url,ORIGIN+'/?utm_source=telegram&utm_medium=messenger&utm_campaign=rs-taichi-rss017');
assert.equal(tagged.window.ym.a[0][2].referrer,'https://t.me/');
// The comparison feature asks separately when only general consent exists.
const pdfPage=simulate(ORIGIN+'/kiselev/','yes');
assert.equal(pdfPage.scripts.length,0);
assert.equal(pdfPage.banner.hidden,false);
pdfPage.choose('yes');
assert.equal(pdfPage.store.get('site-analytics-compare-v1'),'yes');
assert.equal(pdfPage.scripts.length,1);
assert.equal(pdfPage.window.ym.a[0][2].url,ORIGIN+'/kiselev/');
assert.equal(pdfPage.banner.hidden,true);
const pdfLink=pdfPage.banner.querySelector('test-pdf');pdfLink.href=ORIGIN+'/kiselev/assets/kiselev-stereometry-book-1.pdf#page=14';
pdfPage.listeners.click({isTrusted:true,target:pdfLink});
assert.equal(pdfPage.window.ym.a[1][1],'file');
assert.equal(pdfPage.window.ym.a[1][2],ORIGIN+'/kiselev/assets/kiselev-stereometry-book-1.pdf');
pdfPage.listeners.click({isTrusted:false,target:pdfLink});
assert.equal(pdfPage.window.ym.a.length,2);
const noConsent=simulate(ORIGIN+'/kiselev/','no');assert.equal(noConsent.scripts.length,0);
console.log('Mock: consent/decline/revoke, single initialization, route exclusions, offline, sanitized campaign source, explicit PDF-link event: OK');
