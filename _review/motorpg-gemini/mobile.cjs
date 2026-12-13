const {chromium}=require('playwright'), assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{});
 try{
 const p=await b.newPage({hasTouch:true});p.setDefaultTimeout(5000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const headers={'Access-Control-Allow-Origin':'*'};
 const base='http://127.0.0.1:8094/motorpg-web-lab/?slot=boots&gemini=1';
 let mode='ready',calls=0,quota=false,down=false;
 await p.route('https://motorpg-gemini-search-spike.rockyversus.workers.dev/**',async r=>{
   if(r.request().url().endsWith('/health'))return r.fulfill({headers,json:{state:mode,version:2}});
   calls++;
   const obj=r.request().postDataJSON();assert.equal(obj.optIn,true);assert.equal(obj.slot,'boots');
   return r.fulfill({headers,json:quota?{state:'limit'}:{state:'parsed',hint:{brand:'Forma',model:'Adventure Low'}}});
 });
 await p.route('https://motorpg-qwen-lookup.prius-842.workers.dev/**',async r=>{
   if(!r.request().url().endsWith('/web'))return r.fulfill({headers,json:{listing:null}});
   assert.equal(r.request().postDataJSON().rank,false);
   if(down)return r.fulfill({headers,status:503,json:{error:'sources_offline',providers:{Parallel:'provider_error'}}});
   const row={title:'FORMA Adventure Low motorcycle boots',brand:'Forma',model:'Adventure Low',sourceUrl:'https://example.org/product'};
   return r.fulfill({headers,json:{candidates:[row],examined:1}});
 });
 const check=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 for(const width of [320,360,390,430,768,1366]){
   await p.setViewportSize({width,height:760});await p.goto(base);
   await p.locator('#gemini').waitFor();assert.equal(await p.isChecked('#gemini'),false);
   await p.fill('#query','ти си икс стрит три вп');await p.click('#find');
   await p.getByRole('heading',{name:'TCX Street 3 WP'}).waitFor();await check();
   await p.check('#gemini');await p.fill('#query','ботинки похожи на формa адвенчур');await p.click('#find');
   await p.getByText('Источник названия',{exact:false}).first().waitFor();await check();
   await p.selectOption('#slot','helmet');assert.equal(await p.isVisible('#optional'),false);
   await p.fill('#query','арай квантик');await p.click('#find');await p.locator('article h3').waitFor();
   assert.equal(await p.locator('article h3').textContent(),'Arai Quantic');
   console.log(width,'ok');
 }
 assert.equal(calls,6);
 quota=true;await p.goto(base);await p.check('#gemini');await p.fill('#query','некая модель');await p.click('#find');
 await p.locator('article h3').waitFor();assert.match(await p.textContent('#state'),/лимит Gemini/i);
 mode='region';await p.goto(base);await p.locator('#availability').waitFor();assert.equal(await p.isVisible('#gemini'),false);
 await p.fill('#query','Мотокеды, кажется ти си икс, линейка стрит 3 вп');await p.click('#find');
 await p.getByRole('heading',{name:'TCX Street 3 WP'}).waitFor();assert.equal(calls,7);
 await p.fill('#query','пример 123');await p.click('#find');await p.locator('article h3').waitFor();assert.equal(calls,7);
 await p.setViewportSize({width:320,height:675});await p.goto(new URL('../motorpg-gemini-spike/',base).href);
 await p.locator('#cases button').first().click();await p.locator('article').waitFor();await check();assert.equal(calls,7);
 mode='ready';await p.reload();await p.locator('#cases button').first().click();
 await p.getByText('Без оценки',{exact:true}).waitFor();assert.equal(calls,8);
 assert.ok(!(await p.textContent('#score')).includes('0/0'));
 down=true;quota=false;await p.reload();await p.locator('#cases button').first().click();
 await p.getByText('Без оценки',{exact:true}).waitFor();assert.equal(calls,9);await check();
 down=false;await p.getByRole('button',{name:/Повторить веб-поиск/}).click();await p.getByText(/Обычный поиск —/).waitFor();
 assert.equal(calls,9);assert.equal(await p.locator('article').count(),1);assert.match(await p.textContent('#score'),/Проверено 1\/10/);
 await p.getByRole('link',{name:/Проверить только веб-поиск/}).click();
 await p.locator('#cases button').first().click();await p.getByText('Без Gemini.',{exact:true}).waitFor();assert.equal(calls,9);
 assert.deepEqual(errors,[]);console.log('controls, quota, region, scoring',errors);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
