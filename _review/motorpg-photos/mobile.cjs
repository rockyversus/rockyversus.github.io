// Run against the static test site on localhost only. Both external endpoints are intercepted.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{});
 const p=await b.newPage({hasTouch:true});p.setDefaultTimeout(6800);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e)});
 const origin={'access-control-allow-origin':'*'};
 await p.route('https://motorpg-gemini-search-spike.rockyversus.workers.dev/**',r=>r.fulfill({headers:origin,json:{state:'off',version:2}}));
 let repeat=false;
 const url='http://127.0.0.1:8094/motorpg-web-lab/';
 // Different URLs can carry identical images. These are synthetic colour tiles.
 const tile=n=>'<svg xmlns="http://www.w3.org/2000/svg" width="450" height="230"><rect x="45" y="50" width="360" height="120" fill="'+({1:'#124A27',2:'#AB4329',3:'#468faf',4:'#6a994e'})[n[0]]+'" /><text x="105" y="130" font-size="30" fill="white">Test '+n+'</text></svg>';
 await p.route('https://cdn.shopify.com/**',r=>r.fulfill({headers:origin,contentType:'image/svg+xml',body:tile(r.request().url().match(/\d\.jpg/)[0].replace('3.jpg',repeat?'1.jpg':'3.jpg'))}));
 await p.route('https://motorpg-qwen-lookup.prius-842.workers.dev/**',async r=>{
 const d=r.request().postDataJSON();
 if(r.request().url().endsWith('/web')){assert.equal(d.rank,false);return r.fulfill({headers:origin,json:{candidates:[{title:'SULAITE B1 motorcycle boots',brand:'SULAITE',model:'B1',sourceUrl:'https://example.org/products/boots'}]}})}
 return r.fulfill({headers:origin,json:{listing:{title:d.brand+' '+d.model+' Motorcycle Shoes',url:'https://example.org/products/boots',seller:'Example Shop',photos:[1,2,3,4].map(x=>'https://cdn.shopify.com/s/files/'+x+'.jpg')}}})});
 const wide=async()=>{assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('dialog[open]')].every(e=>e.scrollWidth<=e.clientWidth+1)))};
 for(const width of [320,360,390,430,768,1366]){
 await p.setViewportSize({width,height:width<400?710:875});
 await p.goto(url);
 await p.locator('#examples button').first().waitFor();await wide();
 await p.locator('#find').click();
 await p.locator('.thumbs button').first().waitFor();await wide();
 assert.equal(await p.locator('.thumbs button').count(),4);
 await p.locator('.photo').click();
 await p.locator('#lightbox .next').click();
 assert.equal(await p.locator('#lightbox .counter').textContent(),'2 / 4');
 await wide();await p.keyboard.press('ArrowLeft');await p.keyboard.press('Escape');
 await p.locator('#lightbox').waitFor({state:'hidden'});
 console.log(width,'ok');
 }
 repeat=true;
 await p.goto(url);
 await p.locator('#find').click();
 await p.locator('.photo').waitFor();
 assert.equal(await p.locator('.thumbs button').count(),3);
 repeat=false;
 await p.setViewportSize({width:320,height:677});
 await p.goto('http://127.0.0.1:8094/motorpg-kit-8f31/');
 await p.locator('[data-act=owner]').click();
 await p.getByRole('button',{name:/Triumph Speed Triple/}).first().click();
 await p.locator('[data-act=slot][data-slot=boots]').click();
 await p.locator('[data-act=discover]').click();
 await p.locator('.photo').nth(2).waitFor();await wide();
 console.log('blank path',await p.locator('article h3').allTextContents());
 await p.locator('.photo').first().click();
 const view=p.locator('#lightbox .frame');
 await view.dispatchEvent('touchstart',{touches:[{identifier:1,clientX:235,clientY:230}]});
 await view.dispatchEvent('touchend',{changedTouches:[{identifier:1,clientX:50,clientY:240}]});
 assert.equal(await p.locator('#lightbox .counter').textContent(),'2 / 4');
 await p.locator('#exit').click();
 await p.locator("article .counter").first().filter({hasText:"2 / 4"}).waitFor();
 assert.equal(await p.locator('article .counter').first().textContent(),'2 / 4');
 await p.locator('article .select').first().click();
 await p.getByRole('button',{name:'Надеть'}).click();
 await p.locator('#app').getByText('SULAITE B1',{exact:true}).first().waitFor();
 await p.reload();await p.locator('[data-act=info][data-slot=boots]').first().click();
 await p.locator('[data-act=photos]').click();await p.locator('.photo').waitFor();
 console.log('reopen',await p.locator('article h3').allTextContents());
 await p.route('**/photos',r=>r.fulfill({headers:origin,status:429,json:{error:'photo_limit'}}));
 await p.locator('#find').click();
 await p.locator('.shots a').first().waitFor();await wide();
 assert.equal(await p.locator('article img').count(),0);
 assert.equal(await p.locator('.shots a').count(),4);
 await p.locator('#manual').click();await p.fill('#brand','Test');await p.fill('#model','Specific Name');
 await p.locator('#confirm .primary').click();await p.getByRole('button',{name:'Надеть'}).waitFor();
 assert.ok((await p.locator('#panel').innerText()).includes('Test Specific Name'));
 await p.getByRole('button',{name:'Закрыть',exact:true}).click();
 await p.reload();await p.locator('#app').getByText('SULAITE B1',{exact:true}).first().waitFor();
 console.log('quota, manual entry, cancel, no overwrite',errors);assert.deepEqual(errors,[]);
  await b.close()})().catch(e=>{console.log(e.message,e.stack);process.exit(1)})
