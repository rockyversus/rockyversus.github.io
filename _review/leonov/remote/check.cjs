'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('fs');
const url='https://rockyversus.github.io/leonov-qwen-82d6/';
const target='https://devocy-qwen3-embedding-0-6b-demo.hf.space/v1/embeddings';
const live=process.argv.includes('live');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true});
 try{
  const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const terms=[];
  p.on('pageerror',e=>console.log('FAIL: '+e));
  p.on('console',m=>{if(m.type()==='error')console.log('WARN:',m.text().slice(0,180))});
  p.on('request',r=>{if(r.url()===target&&r.method()==='POST')terms.push(r.postDataJSON().input[0])});
  if(!live){
   await p.route(url,r=>r.fulfill({path:'leonov-qwen-test.html',contentType:'text/html;charset=utf-8'}));
   await p.route(url+'vectors.i8',r=>r.fulfill({path:__dirname+'/fixture/vectors.i8',contentType:'application/octet-stream'}));
  }
  const result=await p.goto(url,{waitUntil:'load',timeout:60000});
  assert.equal(result.status(),200);
  assert.ok((await p.getAttribute('meta[name=robots]','content')).includes('noindex'));
  assert.equal(await p.locator('.ordinary a').count(),3);
  await p.selectOption('select',{index:2});
  await p.click('#quick');
  assert.equal(terms.length,0);
  await p.click('#use');
  await p.waitForSelector('#display:not([hidden])');
  await p.waitForSelector('.ai a, #issue:not([hidden])',{timeout:96000});
  const links=await p.locator('.ai a').evaluateAll(nodes=>nodes.map(n=>n.href.split('/').pop()));
  const info=await p.textContent('#meta');
  console.log('RESULT: '+JSON.stringify({live,links,info,warning:await p.textContent('#issue'),requests:terms.length}));
  assert.ok(links.includes('1329'));
  assert.equal(terms.length,1);
  assert.ok(terms[0].endsWith('в Домодедове?'));
  await p.locator('details').evaluate(x=>x.open=true);
  for(const width of [320,360,390,412,768,1300]){
    await p.setViewportSize({width,height:844});
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  }
  // Simulate an unavailable provider without spending any quota.
  await p.route(target,r=>r.abort());
  await p.click('#use');
  await p.waitForSelector('#issue:not([hidden])',{timeout:5000});
  assert.equal(await p.locator('.ordinary a').count(),1);
  await p.unroute(target);
  await p.route(target,async r=>{await new Promise(res=>setTimeout(res,500));await r.abort().catch(()=>{})});
  await p.click('#use');await p.click('#stop');
  assert.ok(await p.isVisible('.ordinary'));
  assert.equal(await p.isVisible('#display'),false);
  assert.ok(await p.isEnabled('#use'));
  console.log('RESULT: explicit click, six layout widths, offline fallback, cancellation passed');
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL:',e);process.exitCode=1})