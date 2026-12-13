const {execFileSync}=require('child_process');
const nap=n=>new Promise(r=>setTimeout(r,n));
const adb=(...args)=>execFileSync('adb',args,{encoding:'utf8'}).trim();
const pkg='org.leonovstudy.test';
async function androidTab(url){
 const WS=require('ws');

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
async function test(){
 const page=await androidTab('https://rockyversus.github.io/leonov-qwen-82d6/');
 try{
  let ok=false;
  for(let i=0;i<130&&!ok;i++){
    ok=await page.evaluate("document.readyState==='complete'&&!!document.querySelector('.ordinary .hit')").catch(()=>false);if(!ok)await nap(300)
  }
  if(!ok)throw Error('page not ready: '+await page.evaluate('document.body.innerText.slice(0,150)'));
  const answer=await page.evaluate(`(async()=>{
    const pause=n=>new Promise(r=>setTimeout(r,n));
    const get=id=>document.getElementById(id);
    const pick=s=>Array.from(document.querySelectorAll(s+' .hit'),e=>Number(e.href.split('/').pop()));
    const posts=()=>performance.getEntriesByType("resource").filter(e=>e.name.includes('hf.space')).length;
    const before=posts(),old=pick('.ordinary');
    get('use').click();
    const loader=!get('display').hidden;
    for(let j=0;j<950 && !get('display').hidden;j++)await pause(100);
    const ai=pick('.ai');
    return {ua:navigator.userAgent,width:innerWidth,layout:document.documentElement.scrollWidth,old,ai,loader,before,after:posts(),time:get('meta').textContent,error:get('issue').textContent};
  })()`);
  console.log('RESULT: '+JSON.stringify(answer));
  if(answer.before!==0||!answer.loader||answer.old.includes(1010)||!answer.ai.includes(1010)||answer.layout>answer.width)throw Error('Android live test failed');
 }finally{await page.close()}
}
setTimeout(()=>process.exit(1),190000);
test().then(()=>process.exit(0)).catch(e=>{console.error('FAIL:',e);process.exit(1)});
