const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const url="https://rockyversus.github.io/leonov-lab-7c9f/";
 for (const warm of [false,true]){
   const c=await chromium.launchPersistentContext('/tmp/visitor-leonov',{executablePath:'/usr/bin/google-chrome',headless:true,isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
   try{
    const p=c.pages()[0], assets=[], problems=[];
    p.on('pageerror',e=>console.log('FAIL: '+e));
    p.on('response',r=>{if(r.status()!==200)problems.push([r.status(),r.url()])});
    c.on('request',r=>{if(r.url().startsWith(url+'labdata/'))assets.push(r.url().split('/').pop())});
    if(warm)await c.route('**/labdata/**',r=>r.abort());
    const res=await p.goto(url,{waitUntil:'load',timeout:60000});
    assert.equal(res.status(),200);
    assert.ok((await p.getAttribute('meta[name=robots]','content')).includes('noindex'));
    const standard=await p.locator('.base a').first().getAttribute('href');
    assert.ok(standard.endsWith('/1695'));
    if(!warm){
      await p.waitForSelector('#install:enabled');
      assert.equal(assets.length,0);
      await p.click('#install');
    }
    try{
      await p.waitForSelector('.nn a[href$="/1010"]',{timeout:85000});
    }finally{
      console.log('RESULT: '+JSON.stringify({warm,assets,problems,transfer:await p.textContent('#status'),boot:await p.textContent('#title'),query:await p.textContent('#timing')}));
    }
    assert.ok((await p.textContent('#status')).includes(warm?'Из сети 0 байт':'Из сети 41,95 МБ'));
    await p.fill('#q','Как проходят занятия сразу с несколькими людьми в Домодедове?');
    await p.click('#go');await p.waitForSelector('.mix a[href$="/1329"]');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
    assert.equal(assets.length,warm?0:6);
   }finally{await c.close()}
 }
})().catch(e=>{console.error('FAIL:',e);process.exitCode=1});