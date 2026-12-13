'use strict';
const $=id=>document.getElementById(id);
const examples=[["Разворот на нейтрали","Фазер катится на нейтрали. Получится ли на нём развернуться?"],["Еду шагом","На маленькой скорости постоянно теряю равновесие и выставляю ногу. Что я делаю неправильно?"],["Поворот под дождём","Асфальт скользкий от дождя. Как в повороте сбросить скорость?"],["Занятия в Домодедове","Как проходят занятия сразу с несколькими людьми в Домодедове?"],["Работа с газом","У меня газ на тросе, как его дозировать?"],["Перестроение в пробке","В пробке как из одного междурядья попасть в соседнее, не касаясь земли ботинками?"],["Пассажир","Что чувствует второй номер при выполнении паттерна?"],["Вопрос не по теме","Что приготовить из картошки на ужин?"]];
const mb=n=>n===0?'0 байт':(n/1e6).toLocaleString('ru-RU',{maximumFractionDigits:2})+' МБ';
const seconds=t=>(t/1000).toLocaleString('ru-RU',{maximumFractionDigits:2})+' с';
const field=$('q'), button=$('install'),statusLine=$('status'),bar=$('progress');
let ready=false,iteration=0,retry=false;
const el=(tag,text='',cl='')=>{const x=document.createElement(tag);x.textContent=text;if(cl)x.className=cl;return x};
function group(title,subtitle,items,cl){
  const box=el('section','','group '+cl);
  box.append(el('h2',title),el('small',subtitle));
  if(!items.length)box.append(el('p','Нет уверенных совпадений.'));
  items.slice(0,3).forEach((id,i)=>{
    const a=el('a','','hit');
    a.href='https://t.me/F_L_R_S_80/'+id;
    a.target='_blank';a.rel='noopener noreferrer';
    a.append(el('span','0'+(i+1)),document.createTextNode(engine.labels.get(id)||'Публикация № '+id),el('i','↗'));
    box.append(a);
  });
  return box;
}
async function search(){
  const n=++iteration,q=field.value.trim();
  if(!q){$('question').textContent='Введите вопрос';$('results').replaceChildren();$('timing').textContent='';$('note').textContent='';return}
  $('question').textContent='«'+q+'»';
  const t=performance.now();
  const current=engine.classic(q);
  const standard=group('Обычный поиск','Поиск с основного сайта',current,'base');
  $('results').replaceChildren(standard);
  $('timing').textContent=ready?'Сравниваем результаты…':'';
  $('note').textContent=ready?'':'Пока показана только выдача основного поиска.';
  if(!ready)return;
  try{
    const r=await engine.infer(q);
    if(n!==iteration)return;
    const joined=engine.hybrid(current,r.top,0.864);
    const ms=Math.max(1,Math.round(performance.now()-t));
    $('results').replaceChildren(
      group('Нейросеть','Ближайшие по смыслу, даже при слабом совпадении',r.top.map(x=>x[0]),'nn'),
      standard,
      group('Оба способа','Два первых результата сайта и подсказка ruBERT',joined,'mix'));
    $('timing').textContent='Подбор на устройстве за '+ms+' мс';
    $('note').textContent='Выберите название, чтобы открыть публикацию в Telegram.';
  }catch(e){
    if(n===iteration)$('timing').textContent='Не удалось обработать вопрос. Обычный поиск доступен.';
  }
}
function unavailable(e){
  $('title').textContent='Нейросеть не запустилась';
  statusLine.textContent='Обычный поиск доступен. Проверьте соединение или откройте страницу в свежей версии Chrome либо Safari. '+String(e.message||e).slice(0,100);
  bar.hidden=true;retry=true;button.disabled=false;button.hidden=false;button.textContent='Перезагрузить страницу';
}
async function install(){
  if(retry){location.reload();return}
  button.disabled=true;button.textContent='Подготовка…';
  bar.hidden=false;bar.max=engine.total;bar.value=0;
  try{
    const info=await engine.start((bytes,network)=>{
      bar.value=bytes;
      statusLine.textContent=bytes===engine.total?'Запускаем модель…':'Подготовлено '+mb(bytes)+' из '+mb(engine.total)+' · из сети '+mb(network);
    });
    ready=true;
    $('model').className='ready';
    bar.hidden=button.hidden=true;
    $('title').textContent='ruBERT готова · '+seconds(info.totalMs);
    statusLine.textContent='Из сети '+mb(info.fetchedBytes)+' · с устройства '+mb(info.warmBytes)+'. '+
      (info.stored?(info.fetchedBytes?'Файлы сохранены в этом браузере.':'Повторная загрузка не понадобилась.'):'Браузер не смог сохранить все файлы.');
    $('erase').hidden=false;
    await search();
  }catch(e){unavailable(e)}
}
$('search').onsubmit=e=>{e.preventDefault();field.blur();search()};
field.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();field.blur();search()}};
field.oninput=()=>{field.style.height='auto';field.style.height=Math.min(184,field.scrollHeight+3)+'px'};
const select=$('samples');
for(const [label,q] of examples)select.add(new Option(label,q));
select.disabled=false;
select.onchange=()=>{if(!select.value)return;field.value=select.value;select.value='';field.oninput();search()};
field.oninput();
button.onclick=install;
$('erase').onclick=async()=>{
  if(!confirm('Удалить сохранённые файлы ruBERT из этого браузера? Для следующего запуска понадобится скачать их снова.'))return;
  try{await engine.remove();location.reload()}catch{statusLine.textContent='Не удалось очистить хранилище браузера.'}
};
search();
engine.inspect().then(({saved})=>{
  if(saved===engine.total){install();return}
  button.disabled=false;
  if(saved)button.textContent='Дозагрузить · '+mb(engine.total-saved);
  statusLine.textContent=saved?'Уже сохранено '+mb(saved)+'. После загрузки сравним выдачу.':'Нажмите, чтобы сравнить три выдачи. Обычно файлы скачиваются один раз. Вопрос остаётся на устройстве.';
}).catch(unavailable);