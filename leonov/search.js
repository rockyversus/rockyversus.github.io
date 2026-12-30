'use strict';

// Match a rider's description even when the Telegram caption omits the name of the skill.
const rules = {
  yard: /развор|разверн|дворик|тесн.{1,6}двор|узк.{1,6}двор|^двор$|бордюр|мало места|не хватает места|тесно|в тесн|ограниченн.{0,12}пространств|узк.{1,5}улиц|пятач|в один прием|180|u turn/,
  stop: /тормоз|тормож|останов|оттормаж|стоп в повороте/,
  slow: /сбав.{1,10}ход.{0,25}вилять|между ?ряд|между машин|перестро|смен.{1,6}ряд|из ряда|в другой ряд|равновес|баланс|прополз|ползти|ползу|став.{1,7}ног|выстав.{1,9}ног|опуска.{1,6}ног|отталкива.{1,9}ног|подножк|шагом|пешехо|слоу|slow ride|ног.{1,4}на (земл|асфальт)|узк.{1,4}коридор/,
  line: /траектор|широк|вынос|несет|сносит|встречк|встречн|вылет|впис|радиус|восьмер|апекс|паттерн [бвb]|[бвb] паттерн|(^| )дуг[еу]( |$)|соседн.{1,5}полос|^8$/,
  lean: /наклон|завал|закладыв|(заложить|положить|класть) (мот|байк)|боюсь лечь|корпус|положени[ея] тела|с телом|свешив|контр ?рул|саморул|lean out|(^| )крен/,
  country: /загород|шоссе|трасс|лесн|в лесу|(закрыт|слеп).{1,6}(поворот|вираж)|серпантин|шпильк|домба|в горах|горн.{1,4}дорог|не ви(жу|дно|ден).{0,12}(выход|дорог)|подмосков/,
  city: /коротк.{1,5}поворот|городск.{1,5}поворот|слалом|змейк|между конус|объе[хз]|обьез|въез[дж]|заеха|свернут|во двор( |$)|узкий проезд|направо|налево|(прав|лев).{1,5}поворот|90 градус/,
  start: /перв.{1,6}поворот|основ.{1,5}поворот|после мотошкол|мало опыта|ученик|паттерн [аa]|[аa] паттерн|белорусск|mt 07|57 мин|^новичок$|^с нуля$/
};

// The pilot only covers riding. A shared word like «тормоз» is not enough
// to recommend a lesson in response to a repair or equipment question.
const otherSubjects = [
  /заглох|глохнет|глохнут|не заводит|не запускается|вентилятор|расход (?:топлива|бензина|в городе)|не работает (?:сцепление|мотор|двигатель)/,
  /сколько стоит|стоимость|(^| )цен[ауые]( |$)|прайс|записа(ться|ть на)|расписан|адрес|отзыв/,
  /где.{0,25}(парков|стоян)|куда.{0,10}поставить|как (доехать|добраться)/,
  /колодк|поворотник|лампоч|давлени|резин[ауые]|покрышк|шлем|экипир|перегрев|ремонт|(^| )замен|поменять|отрегулир/,
  /(^| )(купить|выб(рать|ор)|продать)( |$).{0,20}(мотоцикл|байк|мот |мот$|шин[уы])/
];

function normalize(text) {
  return text.toLowerCase().replace(/ё/g, 'е').replace(/[^а-яa-z0-9]+/g, ' ').trim().replace(/за город/g, 'загород');
}

function chooseTopics(text, topics) {
  const query = normalize(text);
  if (!query) return topics;
  if (otherSubjects.some(rule => rule.test(query))) return [];
  const turns = /п[оа]в[оа]рот|пов[оа]рачив|повернут|вираж|поворта|поворты/.test(query);
  if (!turns && /на прямой|по прямой|экстренн.{1,5}тормож|аварийн.{1,5}тормож/.test(query)) return [];
  const slowSpeed = /медлен|еле еле|мал(ой|ых|енькой|еньких|ая) скорост|низк.{1,4}скорост|(^| )[1-6] (км ?ч|км в час|километр)/.test(query);
  // A place alone is a useful short query. In a sentence it is only
  // context: require a related manoeuvre before suggesting a lesson.
  const yard = /во дворе|парков|стоянк/.test(query) &&
    (/^(?:во дворе|(?:на )?(?:парковк|стоянк)[аеуи])$/.test(query) || /впис|сдавать назад|сдаю назад|маневр|повернут/.test(query));
  const city = /в городе|перекрест|у дома/.test(query) &&
    (turns || /^(?:в городе|у дома|(?:на )?перекрест(?:ок|ке))$/.test(query));
  const traffic = /пробк|затор|светофор/.test(query) &&
    (/^(?:(?:в|на|у) )?(?:пробк[аеуи]|затор[аеы]?|светофор[аеы]?)$/.test(query) ||
     /шатает|качает|валюсь|ног[аиу]|равновес|еду|езда|ехать|ездить|проехать|медлен/.test(query));
  const matches = new Set();
  if (turns && /начинающ|с чего нач|базов|с нул|нович|перв.{1,4}(в жизни|раз|урок)/.test(query)) matches.add('start');
  if (turns && slowSpeed && !rules.stop.test(query)) matches.add('city');
  if (rules.lean.test(query) && /корпус|с телом|положени[ея] тела/.test(query) && !rules.stop.test(query)) matches.add('lean');
  if (turns && /сво(ю|ей) полос/.test(query)) matches.add('line');
  for (const [id, rule] of Object.entries(rules)) {
    if (id === 'stop' && !turns && !/наклон|дуге|серпантин|^остановка$/.test(query)) continue;
    if (rule.test(query) || (id === 'yard' && yard) || (id === 'city' && city) ||
        (id === 'slow' && traffic)) matches.add(id);
  }
  if (slowSpeed) matches.add('slow');
  if (matches.size) return [...matches].map(id => topics.find(topic => topic.id === id));
  if (turns || /паттерн|джимхан/.test(query)) {
    return topics.filter(topic => topic.id !== 'slow');
  }
  if (/фазер|фз6|f[zз] ?6/.test(query)) return topics.filter(topic => topic.text.includes('fz6'));
  return topics.filter(topic => topic.text.includes(query));
}

// Keep related situations discoverable even when the remote ranker is unavailable.
// Use the same 24 links as the topic list. No archived pilot answers are read here.
function specificSkill(q) {
  if (/^(?:(?:как )?(?:ездить|ехать|езда|движение|езжу|еду) )?(?:в |по )?между ?ряд(?:ье|ья|ью|ьи|ьях|ьям|ьями|ами|ов|ие|ия|ии)$/.test(q)) return 'traffic';
  if (/перестро|смен(а|ить|яю).{0,10}ряд|смести.{0,28}(ряд|просвет|между)|из одного междуряд|между рядами.{0,22}в другой/.test(q)) return 'lane';
  if (/развор|разверн|дуг[аеу]|вираж|поворот|сцеплен|круто[мй] подъем/.test(q)) return '';
  const slow = /шлагбаум|очеред|между ?ряд|затор|светофор|полз[уёе]|по (пол)?метр|еле еле|пробк|медленн|малой скорости|шагом/;
  const balance = /ног[аиу]|ногами|ботин|опор[ауые]|равновес|баланс|падаю|подпира|завалива|качает|шатает/;
  return slow.test(q) && balance.test(q) ? 'balance' : '';
}

function localPicks(text) {
  const q = normalize(text);
  if (otherSubjects.some(rule => rule.test(q))) return [];
  const skill = specificSkill(q);
  if (skill === 'traffic') return [924,13,1495];
  if (skill === 'lane') return [924];
  if (/два способа разверн/.test(q)) return [840,956];
  if (/развор|разверн|тупик|поехать обратно|уехать обратно/.test(q)) return [956,840];
  if (/(останов|тормо|встало|встал поток)/.test(q) && /(дуг|поворот|наклон|вираж)/.test(q)) return [933,1012];
  if (skill==='balance' || /^равновесие$|^медленная езда$|^баланс$/.test(q)) return [13,1495];
  if (/контр ?рул/.test(q)) return [929];
  if (/радиус.{0,30}(корпус|тела)|(положен|корпус).{0,30}радиус/.test(q)) return [395,370];
  if (/траектор|не вписываюсь в поворот|выносит|выбрать линию/.test(q)) return [1456,1141];
  if (/слалом|цепочк.{1,10}конус|змейк/.test(q)) return [843,1142];
  if (/^хочу (изучать|изучить|освоить) повороты$|^повороты$/.test(q)) return [1242,1326];
  return [];
}

// A topic match must always yield playable entries, including when the model
// returns nothing or is unavailable. The access-on-request lesson stays separate.
function topicVideos(topics) {
  return [...new Set(topics.flatMap(t => t.videoIds))].slice(0,3);
}

// Module loading precedes the separate HTTP timeout in qwen.js. A late
// module can still serve subsequent searches, never a completed request.
async function waitForModel(ready, ms = 3500) {
  let timer;
  try {
    return await Promise.race([ready, new Promise(resolve => {
      timer = setTimeout(() => resolve(null), ms);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

function resultTitle(count, related = false) {
  if (!count) return 'Совпадений нет';
  return (related ? 'По теме · ' : 'Нашли ') + count + ' видео';
}

function setupSearch(results, home = false) {
  const byId = id => document.getElementById(id);
  const input = byId('query');
  const controls = byId('controls');
  const find = byId('find');
  const icon = find.querySelector('span');
  let finishTimer;
  const heading = byId('results-title');
  const reset = byId('reset');
  const all = byId('all');
  const empty = results.querySelector('.empty');
  const examples = [...document.querySelectorAll('.examples button')];
  const topics = Array.from(results.querySelectorAll('details'), panel => ({
    id: panel.id, panel, text: normalize(panel.textContent), videoIds: []
  }));
  const clips = new Map();
  for (const topic of topics) {
    for (const a of topic.panel.querySelectorAll('a[href]')) {
      const match = a.href.match(/^https:\/\/t\.me\/F_L_R_S_80\/(\d+)$/);
      if (!match) continue;
      const id = Number(match[1]);
      if (a.closest('li')) topic.videoIds.push(id);
      if (!clips.has(id)) clips.set(id, {link:a, topic});
    }
  }

  const note = document.createElement('p');
  note.className = 'search-note';
  note.setAttribute('role','status');
  const picks = document.createElement('ol');
  picks.className = 'suggested';
  results.querySelector('.topline').after(note,picks);
  heading.tabIndex = -1;

  let selected = [];
  const browse=byId('browse');
  const coverage=byId('coverage');
  let index, mode='topics', matches=[], shown=0, timer;
  const more=document.createElement('button');
  more.className='more-video';
  more.type='button';
  more.hidden=true;
  const back=document.createElement('button');
  back.type='button';
  back.className='archive-back';
  back.hidden=true;
  back.textContent='← К результатам';
  let previous=null;
  // Only the standalone reader mounts the three editions. The home widget still
  // receives the original eight panels and uses its existing video behaviour.
  const shelf = !home && typeof SchoolShelf !== 'undefined' && typeof VideoArchive !== 'undefined'
    ? SchoolShelf.mount({input,results,api:VideoArchive,
        onBrowse(){clearTimeout(timer);input.value='';render();},
        onFilter(){if(input.value.trim())search(input.value,false);}
      }) : null;
  const queryRows = q => shelf ? shelf.search(q) : index.search(q);
  const findLabel = home ? 'Найти видео' : 'Найти';
  picks.before(back);
  picks.after(more);
  function status(){
    const number=n=>n.toLocaleString('ru-RU');
    coverage.textContent=number(index.data.videos)+' видео · '+number(index.archive.length)+' '+plural(index.archive.length,'видеопубликация','видеопубликации','видеопубликаций');
    browse.hidden=false;
  }
  function plural(n,a,b,c){return n%100>=11&&n%100<=14?c:n%10===1?a:[2,3,4].includes(n%10)?b:c;}
  function card(item) {
    const row=document.createElement('li'),a=document.createElement('a'),span=document.createElement('span'),small=document.createElement('small');
    const id=Number(normalize(input.value))||0;
    const target=item.linkId || (item.ids.includes(id)?id:item.guideId);
    if(item.format && item.format!=='video')row.className='text-result';
    a.href='https://t.me/F_L_R_S_80/'+target+(item.ids.length>1&&item.ids.includes(target)&&target!==item.id?'?single':'');
    a.target='_blank';a.rel='noopener noreferrer';
    let meta=[];
    if(item.day){
      meta.push(item.day.split('-').reverse().join('.'));
      if(item.format && item.format!=='video')meta.push(item.format);
      else if(item.ids.length>1)meta.push(item.ids.length+' видео');
      else if(item.durations[0])meta.push(item.durations[0]);
      else meta.push('Видеосообщение');
    } else meta.push('Из указателя школы');
    if(item.addedByTitle)meta.push('По названию');
    if(item.restriction)meta.push('Доступ по условиям автора');
    if(item.auto)meta.push('Темы из речи · автоматически');
    small.textContent=meta.join(' · ');
    span.append(small,document.createTextNode(item.label));
    a.append(span);row.append(a);
    if(item.vec&&item.primary&&!item.restriction&&mode!=='similar'){
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='related-video';
      btn.textContent='Похожие';
      btn.setAttribute('aria-label','Похожие видео · '+item.label);
      btn.onclick=()=>{
        previous={mode,matches,shown,scroll:window.scrollY};
        display(index.similar(item.id),'similar',true);
        note.textContent='По ролику «'+item.label+'»';
      };
      row.append(btn);
    }
    return row;
  }
  function append(count){
    const start=shown;
    const batch=matches.slice(shown,shown+count);
    picks.append(...batch.map(card));
    shown+=batch.length;
    more.hidden=shown>=matches.length;
    more.textContent='Показать ещё ('+(matches.length-shown)+')';
    if(start)picks.children[start]?.querySelector('a')?.focus({preventScroll:true});
  }
  more.onclick=()=>append(9);
  back.onclick=()=>{
    const old=previous;
    if(!old)return;
    display(old.matches,old.mode,false,old.shown);
    window.scrollTo({top:old.scroll,behavior:'instant'});
    heading.focus({preventScroll:true});
  };
  function display(rows,kind,move=false,count=kind==='recent'?9:3){
    clearTimeout(timer);

    mode=kind;
    shelf?.results(kind);
    if(shelf)all.textContent='К библиотеке';
    if(kind!=='similar')previous=null;
    back.hidden=kind!=='similar';
    results.hidden=false;
    all.hidden=false;
    empty.hidden=!!rows.length;
    reset.hidden=!input.value;
    matches=rows;
    shown=0;
    picks.replaceChildren();
    note.textContent='';
    back.after(note);
    for (const topic of topics){topic.panel.hidden=true;topic.panel.open=false;}
    for(const button of examples)button.setAttribute('aria-pressed',String(kind==='query'&&normalize(input.value)===normalize(button.textContent)));
    heading.textContent=kind==='recent'?'Архив канала':kind==='similar'?'Похожие видео':rows.length?'Что посмотреть':'Совпадений нет';
    if(kind==='recent')note.textContent='Сначала новые · по дате публикации';
    append(count);
    setPhase(move?'done':'editing');
    if(move){reveal();keepListInView();}
  }
  browse.onclick=()=>{
    leavePreset();input.value='';display(index.archive,'recent',true);
  };
  if(typeof VideoArchive!=='undefined'){
    VideoArchive.load(engine=>{
      const first=!index;
      index=engine;
      shelf?.bind(engine);
      status();
      if(first && input.value.trim() && mode!=='recent')search(input.value,false);
      else if(mode==='query'&&shown<=3&&input.value.trim())display(queryRows(input.value),'query');
    }).catch(()=>{if(!index)coverage.textContent='Архив недоступен. Открыты восемь тем.';});
  } else coverage.textContent='Открыты восемь тем.';
  function setPhase(phase) {
    clearTimeout(finishTimer);
    const waiting = phase === 'waiting';
    find.disabled = waiting;
    const label = phase === 'done' ? 'Готово' : waiting ? 'Ищем видео…' : findLabel;
    if (find.textContent !== label) find.replaceChildren(icon,label);
    find.setAttribute('aria-busy',String(waiting));
    picks.setAttribute('aria-busy',String(waiting));
    results.dataset.phase = phase;
    controls.dataset.phase = phase;
    if (phase === 'done') {
      // Instant answers also need an acknowledgement. Never delay a result.
      find.classList.add('acknowledged');
      finishTimer = setTimeout(() => {
        find.classList.remove('acknowledged');
        find.replaceChildren(icon,findLabel);
      },1800);
    } else {
      find.classList.remove('acknowledged');
    }
  }

  function render(showAll = false) {
    clearTimeout(timer);
    mode='topics';previous=null;more.hidden=back.hidden=true;

    setPhase('editing');
    picks.before(note);
    const value = normalize(input.value);
    selected = chooseTopics(value,topics);
    results.hidden = home && !value && !showAll;
    reset.hidden = !input.value;
    all.hidden = !value && !home;
    note.textContent = '';
    picks.replaceChildren();
    for (const button of examples) {
      button.setAttribute('aria-pressed', String(value === normalize(button.textContent)));
    }
    let title = 'Все темы';
    if (!selected.length) title = home ? 'Нет точного совпадения' : 'Другие темы';
    else if (value && selected.length === 7) title = 'Повороты · 7 тем';
    else if (value) title = selected.length === 1 ? 'С чего начать' : 'Что посмотреть';
    heading.textContent = title;
    empty.hidden = !!selected.length;
    const visible = !selected.length && !home ? topics : selected;
    for (const topic of topics) {
      topic.panel.hidden = !visible.includes(topic);
      topic.panel.open = selected.length <= 3 && topic === selected[0];
    }
    for (const topic of visible) results.append(topic.panel);
    if (shelf) {
      if(value) shelf.results('query');
      else shelf.browse();
    }
    if (!showAll && value) {
      const quick = localPicks(value);
      if (quick.length) showPicks(quick,'Подсказки');
    }
  }

  function showPicks(ids, title) {
    const items = [...new Set(ids)].map(id=>clips.get(id)).filter(Boolean);
    if (!items.length) return false;
    picks.replaceChildren();
    const related = new Set();
    for (const item of items) {
      const li = document.createElement('li');
      li.append(item.link.cloneNode(true));
      picks.append(li);
      related.add(item.topic);
    }
    for (const topic of selected) related.add(topic);
    for (const topic of topics) {
      const more = topic.videoIds.some(id => !ids.includes(id)) || topic.panel.querySelector('.access');
      topic.panel.hidden = !related.has(topic) || !more;
      topic.panel.open = false;
    }
    for (const topic of related) results.append(topic.panel);
    empty.hidden = true;
    if (title) heading.textContent = title;
    return true;
  }

  function reveal() {
    heading.focus({preventScroll:true});
    const y = controls.getBoundingClientRect().top;
    const rect = heading.getBoundingClientRect();
    if (!home && rect.top < y && rect.top < 0) {
      results.scrollIntoView({block:'start'});
    } else if (y < 0 || rect.bottom > window.innerHeight * 0.55) {
      // On narrow screens keep the question, button and response in view together.
      controls.scrollIntoView({block:'start'});
    }
  }

  function finish(message = '', related = false) {
    const count = picks.childElementCount;
    heading.textContent = resultTitle(count, related);
    empty.hidden = count > 0;
    // Keep the count and the links together, even with a long network notice.
    if (count) picks.after(note);
    note.textContent = message;
    setPhase('done');
  }

  function keepListInView() {
    if (!picks.childElementCount) return;
    const top = heading.getBoundingClientRect().top;
    const bottom = picks.getBoundingClientRect().bottom;
    const height = window.visualViewport?.height || window.innerHeight;
    // If the visitor has scrolled away during a request, don't take them back.
    if (top >= 0 && top < height && bottom > height - 14) {
      results.scrollIntoView({block:'start'});
    }
  }

  function search(value,move=true) {
    clearTimeout(timer);
    const q=value.trim();
    if(!normalize(q)){
      if(move){
        input.focus();
        input.setCustomValidity('Напишите, что хотите отработать.');
        input.reportValidity();
        input.setCustomValidity('');
      }
      return;
    }
    if(move){
      input.value=q;
      input.blur();
      controls.querySelector('.search-help')?.removeAttribute('open');
    }
    if(index){
      const hits=queryRows(q);
      display(hits,'query',move);
      return;
    }
    render(true);
    const quick=localPicks(q);
    showPicks(quick.length?quick:topicVideos(selected),'Подсказки');
    finish('Из подборки школы',true);
    if(move)reveal();
  }

  // Remove only a preset the visitor has left. Never write free text to the URL.
  function leavePreset() {
    if (location.hash === '#lanes' || (!home && examplesByHash[location.hash])) {
      history.replaceState(history.state, '', location.pathname + location.search + (home ? '#video' : ''));
    }
  }
  input.addEventListener('input',()=>{
    leavePreset();
    clearTimeout(timer);
    reset.hidden=!input.value;
    if(!index||!normalize(input.value))return render();
    setPhase('editing');
    timer=setTimeout(()=>search(input.value,false),155);
  });
  input.form.addEventListener('submit', event => {
    event.preventDefault();
    search(input.value);
  });
  function clearSearch() {
    leavePreset();
    if(shelf) shelf.home();
    input.value = '';
    render();
    input.focus();
  }
  reset.addEventListener('click', clearSearch);
  all.addEventListener('click', clearSearch);
  for (const button of examples) button.addEventListener('click',()=>{
    leavePreset();
    search(button.textContent);
  });
  byId('controls').hidden = false;
  const examplesByHash = {
    '#turns':'Хочу изучать повороты', '#courtyard':'Не вписываюсь во дворе',
    '#traffic':'В пробке ставлю ногу',
    '#braking':'торможение',
    '#slalom':'почему в слаломе не могу довернуть руль до упора'
  };
  function navigate(initial = false) {
    if(shelf?.navigate(initial))return;
    if (location.hash === '#lanes') {
      // Fixed share link. No query string or external model request.
      search('междурядье');
      return;
    }
    if (!home && examplesByHash[location.hash]) input.value = examplesByHash[location.hash];
    else if (!home && !location.hash) input.value = '';
    else if (!initial && location.hash !== '#qwen') return;
    if (index && input.value.trim()) search(input.value,false);
    else render();
    if (home && location.hash === '#qwen') byId('video').scrollIntoView({block:'start'});
  }
  navigate(true);
  window.addEventListener('hashchange',()=>navigate());
}

async function loadCatalog(link, ms = 6000, transport = fetch) {
  const url = new URL(link.href);
  if (link.dataset.catalogVersion) url.searchParams.set('v', link.dataset.catalogVersion);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const response = await transport(url, { mode: 'same-origin', signal: controller.signal });
    if (!response.ok) throw new Error('Video library unavailable');
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

// The standalone page supplies the eight hand-picked topic panels and offline fallback.
// This fetch only reads static HTML. Typing never sends a query to the server.
async function loadHomeSearch(home) {
  const link = home.querySelector('.collection a');
  try {
    const template = document.createElement('template');
    template.innerHTML = await loadCatalog(link);
    const results = template.content.querySelector('#results');
    if (!results?.querySelector('details')) throw new Error('Empty library');
    results.hidden = true;
    const heading = results.querySelector('#results-title');
    heading.tabIndex = -1;
    results.querySelector('#all').textContent = 'Сбросить';
    const empty = results.querySelector('.empty');
    empty.replaceChildren('Попробуйте другие слова или откройте ', empty.querySelector('a'), '.');
    home.append(results);
    setupSearch(results, true);
  } catch {
    // The original link still works if JavaScript or the fetch is unavailable.
    home.querySelector('.search-intro p').textContent = 'Откройте видеотеку и выберите тему, которую хотите отработать.';
    link.textContent = 'Открыть видеотеку';
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { normalize, chooseTopics, localPicks, specificSkill, topicVideos, waitForModel, loadCatalog, resultTitle };
} else if (document.getElementById('video')) {
  loadHomeSearch(document.getElementById('video'));
} else {
  setupSearch(document.getElementById('results'));
}
