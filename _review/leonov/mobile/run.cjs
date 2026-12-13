const fs=require("fs"),http=require('http'),{execFileSync}=require('child_process');
const android=process.argv.includes('android');
let warm=false,hits=[],blocked=[];
const server=http.createServer((req,res)=>{
 const file=req.url.slice(1);
 res.setHeader('Cache-Control','no-store');
 if(file==='bench.html'||file==='phone.html'){res.setHeader('Content-Type','text/html; charset=UTF-8');return res.end(fs.readFileSync(file,'utf8').replace('</body>','<script>'+fs.readFileSync(__dirname+'/check-ui.js','utf8')+'</script></body>'))}
 if(!/^labdata\/[a-zA-Z0-9.\-]+$/.test(file)||!fs.existsSync(file)){res.writeHead(404);return res.end()}
 if(warm){blocked.push(file);res.writeHead(503);return res.end()}
 hits.push(file);const bytes=fs.statSync(file).size;
 res.setHeader('Content-Length',bytes);
 res.setHeader('Content-Type','application/octet-stream');
 fs.createReadStream(file).pipe(res);
});
const nap=n=>new Promise(r=>setTimeout(r,n));
const adb=(...args)=>execFileSync('adb',args,{encoding:'utf8'}).trim();
const pkg='org.leonovstudy.test';
async function androidTab(url){
 const WS=require('ws');
 adb('reverse','tcp:8010','tcp:8010');
 adb('shell','am','force-stop',pkg);
 adb('shell','am','start','-W','-n',pkg+'/.Main','-d',url);
 const pid=adb('shell','pidof',pkg).split(' ')[0];
 adb('forward','tcp:9222','localabstract:webview_devtools_remote_'+pid);
 let tab;
 for(let i=0;i<60&&!tab;i++){
   await nap(400); try{const tabs=await (await fetch('http://127.0.0.1:9222/json/list')).json();tab=tabs.find(t=>t.url===url)}catch{}
 }
 if(!tab){console.log(adb('logcat','-d','-t','100').slice(-1600));throw Error('WebView not accessible')}
 const ws=new WS(tab.webSocketDebuggerUrl.replace('localhost','127.0.0.1'));
 await new Promise((r,n)=>{ws.once('open',r);ws.once('error',n)});
 let serial=0,callbacks=new Map();
 ws.on('message',s=>{const d=JSON.parse(s);
   if(d.method==='Runtime.consoleAPICalled')console.log('console',d.params.args.map(x=>x.value).join(' ').slice(0,350));
   if(d.method==='Runtime.exceptionThrown')console.log('exception',JSON.stringify(d.params).slice(0,600));
   if(d.id&&callbacks.has(d.id)){callbacks.get(d.id)(d);callbacks.delete(d.id)}
 });
 const send=(method,params={})=>new Promise(r=>{let id=++serial;callbacks.set(id,r);ws.send(JSON.stringify({id,method,params}))});
 await send('Runtime.enable');await nap(500);
 return {evaluate:async exp=>{
   let d=await send('Runtime.evaluate',{expression:exp,awaitPromise:true,returnByValue:true});
   if(d.error||d.result.exceptionDetails)throw Error(JSON.stringify(d).slice(0,1400));
   return d.result.result.value;
 },close:async()=>{ws.close();adb('shell','am','force-stop',pkg)}};
}
async function chromeTab(url){
 const {chromium,webkit}=require('playwright-core');
 const safari=process.argv.includes('webkit');
 const context=await (safari?webkit:chromium).launchPersistentContext('/tmp/leonov-browser',{...(safari?{}:{executablePath:'/usr/bin/google-chrome'}),headless:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 let page=context.pages()[0];
 page.on('pageerror',e=>console.error('FAIL:',e));
 page.on('console',l=>console.log('console',l.text().slice(0,330)));
 await page.goto(url);
 return {evaluate:exp=>page.evaluate(exp),close:()=>context.close()};
}
async function main(){
 const ui=process.argv.includes('ui');
 const url='http://localhost:8010/'+(ui?'phone':'bench')+'.html';
 for(const second of [false,true]){
   warm=second;
   const page=await (android?androidTab:chromeTab)(url);
   const check=ui?'typeof testUI === "function"':'typeof bench === "function"';
   for(let attempt=0;attempt<120;attempt++){
     if(await page.evaluate(check).catch(()=>false))break;
     await nap(250);
     if(attempt===119)throw Error('page readiness: '+await page.evaluate('document.readyState+" "+document.body?.innerText.slice(0,160)'));
   }
   const result=await page.evaluate(ui?'testUI('+second+')':'bench('+second+')');
   console.log('RESULT: '+JSON.stringify(result.measurement));
   if(result.details&&!second){
     result.details.forEach((r,i)=>console.log('ROW '+i+' '+JSON.stringify(r)));
   }
   await page.close();
   console.log('INFO: served throughout test:',hits.join(','),'attempts while blocked:',blocked.length);
   if(hits.length!==6||new Set(hits).size!==6||blocked.length)throw Error('download count');
 }
}
setTimeout(()=>{console.error('FAIL: timeout');process.exit(1)},155000);
server.listen(8010,'127.0.0.1',()=>main().then(()=>process.exit(0),e=>{console.error('FAIL:',e);process.exit(1)}));
