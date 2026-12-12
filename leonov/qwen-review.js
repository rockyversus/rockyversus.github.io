'use strict';
const get = id => document.getElementById(id);
const names = ['У шлагбаума','Между машинами','В узком проезде','У края дороги','Цепочка конусов','Поток встал','Во дворе','Контрруление','Радиус поворота','Перчатки','Расписание','Подъём'];
const notes = [
  'В ролике про перестроение тоже важен баланс. Но у шлагбаума ученик описывает движение со скоростью пешехода. Оба поиска пропустили два видео именно об этом.',
  'Ученик описал смену ряда, не используя слово «перестроение». Qwen нашёл городской пример.',
  'В вопросе нет слова «разворот». Qwen связал желание поехать обратно и нехватку места с двумя видео о развороте.',
  'Обычный поиск предложил примеры поворотов. Qwen сразу нашёл объяснение траектории.',
  'В вопросе просят сравнить два проезда. Qwen нашёл именно такое видео.',
  'Словарь нашёл материал о траектории. Qwen связал остановившийся поток с остановкой в повороте.',
  'Оба поиска сразу нашли нужное видео.',
  'У обычного поиска нужное видео было третьим. Qwen поставил его первым.',
  'Оба поиска нашли сравнение. У Qwen оно на первом месте.',
  'В этой подборке нет обзоров перчаток. Оба поиска правильно оставили выдачу пустой.',
  'Расписание занятий не входит в видеотеку. Оба поиска оставили выдачу пустой.',
  'В подборке из 24 публикаций нет урока по троганию на подъёме. Оба поиска оставили выдачу пустой.'
];
async function loadReview(){
  const [snapshot, library] = await Promise.all([fetch('qwen-examples.json'),fetch('search.html')]);
  if (!snapshot.ok || !library.ok) throw Error();
  const data=await snapshot.json();
  const template=document.createElement('template');
  template.innerHTML=await library.text();
  const links=new Map();
  for(const a of template.content.querySelectorAll('details li a')) {
    const match=a.href.match(/^https:\/\/t\.me\/F_L_R_S_80\/(\d+)$/);
    if(!match||links.has(+match[1])) continue;
    a.querySelector('small')?.remove();
    const link=document.createElement('a');
    link.href=a.href;
    link.textContent=a.textContent.trim();
    link.target='_blank';
    link.rel='noopener noreferrer';
    links.set(+match[1],link);
  }
  const select=get('case');
  names.forEach((name,i)=>select.add(new Option((i+1)+' · '+name,i+1)));
  function column(target,ids) {
    target.replaceChildren();
    if(!ids.length){
      const p=document.createElement('p');p.textContent='Совпадений нет.';target.append(p);return;
    }
    for (const id of ids) if(links.has(id)) target.append(links.get(id).cloneNode(true));
  }
  function refresh(){
    const n=Number(location.hash.slice(1));
    const i=Number.isInteger(n)&&n>0&&n<=names.length?n-1:2;
    select.value=String(i+1);
    get('question').textContent='«'+data.queries[i]+'»';
    column(get('normal'),data.local[i]);
    column(get('model'),data.answers[i]);
    get('comment').textContent=notes[i];
    get('missed').hidden=i!==0;
    if(i===0) column(get('expected'),data.accepted[i]);
  }
  select.onchange=()=>{location.hash=select.value;};
  get('back').onclick=()=>{location.hash=(+select.value+names.length-2)%names.length+1;};
  get('next').onclick=()=>{location.hash=(+select.value)%names.length+1;};
  window.addEventListener('hashchange',refresh);
  document.querySelector('aside a').addEventListener('click',()=>document.querySelector('.toolbar').scrollIntoView());
  refresh();
  get('comparison').hidden=false;
  get('status').hidden=true;
}
loadReview().catch(()=>{get('status').textContent='Не удалось загрузить сравнение. Можно перейти к поиску на сайте.';});
