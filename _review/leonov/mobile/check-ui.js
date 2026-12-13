async function testUI(warm){
  const wait=async condition=>{
    for(let i=0;i<600;i++){
      if(condition())return;
      if(retry)throw Error(statusLine.textContent);
      await new Promise(r=>setTimeout(r,100));
    }
    throw Error('time limit '+statusLine.textContent);
  };
  const verify=(ok,msg)=>{if(!ok)throw Error(msg)};
  verify(document.querySelector('meta[name=robots]').content.includes('noindex'),'indexing');
  verify(document.querySelector('.base a')?.href.endsWith('/1695'),'base');
  if(!warm){
    await wait(()=>!button.disabled);
    verify(!ready&&!document.querySelector('.nn'),'consent');
    await new Promise(r=>setTimeout(r,450));
    verify(!performance.getEntriesByType('resource').some(r=>r.name.includes('labdata/')),'automatic request');
    button.click();
  }
  await wait(()=>ready&&document.querySelectorAll('.nn a').length===3);
  verify(!!document.querySelector('.nn a[href$="/1010"]'),'FZ6');
  verify(statusLine.textContent.includes(warm?'Из сети 0 байт':'Из сети 41,95 МБ'),'volume '+statusLine.textContent);
  select.selectedIndex=3;select.dispatchEvent(new Event('change'));
  await wait(()=>document.querySelector('.nn')&&document.querySelector('.base a')?.href.endsWith('/124'));
  field.value='Как проходят занятия сразу с несколькими людьми в Домодедове?';
  $('go').click();
  await wait(()=>document.querySelector('.mix a[href$="/1329"]'));
  for(const obj of document.querySelectorAll('details'))obj.open=true;
  verify(document.documentElement.scrollWidth<=innerWidth+1,'overflow');
  verify(document.querySelectorAll('.group').length===3,'groups');
  return {measurement:{warm,screen:innerWidth+'x'+innerHeight,device:navigator.userAgent,transfer:statusLine.textContent,load:$('title').textContent,selection:$('timing').textContent}};
}