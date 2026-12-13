'use strict';
const byId=id=>document.getElementById(id), input=byId('q'), examples=byId('examples');
const db=VideoArchive.create(...snapshot),labels=new Map(db.docs.filter(d=>d.primary&&!d.restriction).map(d=>[d.guideId,d.label]));
const samples=[["Фазер на нейтрали","Фазер катится на нейтрали. Получится ли на нём развернуться?"],["Занятия в Домодедове","Как проходят занятия сразу с несколькими людьми в Домодедове?"],["Медленная езда","На маленькой скорости постоянно теряю равновесие и выставляю ногу. Что я делаю неправильно?"],["Мокрая дорога","Асфальт скользкий от дождя. Как в повороте сбросить скорость?"],["Передний тормоз","Можно ли в наклоне подтормаживать передним колесом?"],["Передачи","Хочу посмотреть от первого лица, как проходят паттерны на второй передаче"],["С пассажиром","Ищу видео, где Фёдор разворачивается с женой или с кем-то на заднем сиденье"]];
let current=null,rank=null;
const pretty=t=>(t/1000).toLocaleString('ru-RU',{minimumFractionDigits:1,maximumFractionDigits:1})+' с';
function node(tag,s,css){const el=document.createElement(tag);el.textContent=s;if(css)el.className=css;return el}
function group(title,subtitle,ids,kind){
  const group=node('section','','set '+kind);
  group.append(node('h2',title),node('p',subtitle));
  for(const [i,id] of ids.slice(0,3).entries()){
    const link=node('a','','hit');link.target='_blank';link.rel='noopener noreferrer';
    link.href='https://t.me/F_L_R_S_80/'+id;
    link.append(node('i','0'+(i+1)),document.createTextNode(labels.get(id)||'Публикация № '+id),node('span','↗'));
    group.append(link);
  }
  if(!ids.length)group.append(node('p','Не удалось подобрать видео. Попробуйте описать ситуацию другими словами.'));
  return group;
}
const bar=byId('bar'),panel=byId('display'),use=byId('use'),issue=byId('issue');
function stop(job){
  clearInterval(job.tick);clearTimeout(job.deadline);
  panel.hidden=true;use.disabled=false;current=null;
}
function cancel(message=''){
  if(!current)return;
  current.controller.abort();
  stop(current);
  byId('meta').textContent=message;
}
function quick(){
  cancel();issue.hidden=true;
  const q=input.value.trim();
  if(!q){input.value='';input.reportValidity();return}
  const list=db.search(q).map(d=>d.guideId).slice(0,3);
  byId('asked').textContent='«'+q+'»';
  byId('meta').textContent='Быстрый поиск на устройстве';
  const block=group('Быстрый поиск','Слова, темы и знакомые формулировки',list,'ordinary');
  byId('lists').replaceChildren(block);
  return {q,block,list};
}
async function deep(){
  if(current)return;
  const base=quick();
  if(!base)return;
  const start=performance.now();
  const controller=new AbortController();
  const job={controller};current=job;
  const elapsed=byId('elapsed');
  const state=byId('state');
  const clock=()=>{elapsed.textContent=pretty(performance.now()-start)};
  clock();job.tick=setInterval(clock,250);
  job.deadline=setTimeout(()=>{job.timeout=true;controller.abort()},90000);
  use.disabled=true;panel.hidden=false;
  bar.removeAttribute('value');
  byId('meta').textContent='Быстрые результаты уже можно открыть';
  try{
    if(!rank){
      state.textContent='Загружаем данные каталога…';
      const response=await fetch('./vectors.i8',{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
      if(!response.ok)throw Error('Index unavailable');
      rank=QwenSearch.index(catalogue,await response.arrayBuffer());
    }
    if(job!==current)return;
    state.textContent='Ждём ответа Qwen…';
    const result=await QwenApi.run([base.q],controller.signal);
    if(job!==current)return;
    state.textContent='Сравниваем с 998 материалами…';
    bar.max=3;bar.value=2;
    await new Promise(r=>setTimeout(r,0));
    if(job!==current)return;
    const ids=rank(result.vectors[0]).slice(0,3).map(r=>r[0]);
    const ai=group('Глубокий поиск с ИИ','Qwen подбирает ближайшие варианты, даже если точного ответа нет.',ids,'ai');
    bar.value=3;
    byId('lists').replaceChildren(ai,base.block);
    const n=ids.filter(i=>!base.list.includes(i)).length;
    byId('meta').textContent='Поиск с ИИ занял '+pretty(performance.now()-start)+' · '+(n?'Новых вариантов в тройке — '+n:'Тройки совпали');
    if(byId('asked').getBoundingClientRect().top>innerHeight-140&&window.scrollY<100)byId('meta').scrollIntoView({block:'start'});
  }catch(e){
    if(job!==current)return;
    const why=job.timeout?'Ответ не пришёл за 90 секунд.':String(e.message).includes('429')?'Сейчас исчерпан лимит бесплатного сервиса.':'Не удалось получить ответ от демосервиса.';
    issue.textContent=why+' Быстрый поиск доступен. Можно повторить попытку позже.';
    issue.hidden=false;byId('meta').textContent='Быстрый поиск на устройстве';
  }finally{if(job===current)stop(job)}
}
for(const [label,question] of samples)examples.add(new Option(label,question));
function resize(){input.style.height='auto';input.style.height=Math.min(input.scrollHeight+4,185)+'px'}
input.oninput=()=>{
  cancel();resize();issue.hidden=true;
  if(byId('asked').textContent)byId('meta').textContent='Пока показаны результаты предыдущего вопроса';
};
input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();input.blur();quick()}};
byId('form').onsubmit=e=>{e.preventDefault();input.blur();quick()};
examples.onchange=()=>{if(!examples.value)return;input.value=examples.value;examples.value='';resize();quick()};
use.onclick=deep;
byId('stop').onclick=()=>cancel('Ожидание остановлено. Быстрые результаты сохранены.');
resize();quick();