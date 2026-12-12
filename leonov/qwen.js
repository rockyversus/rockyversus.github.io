// Optional, explicit opt-in for the comparison pilot. No URL or title is supplied by the model.
const endpoint = 'https://motorpg-qwen-lookup.prius-842.workers.dev/leonov';
const buttonLabel = 'Подобрать с Qwen';
const errors = {
  daily_limit: 'Новые запросы к Qwen доступны с 03:00 по Москве. Обычный поиск работает.',
  invalid_query: 'Опишите ситуацию без ссылок, адресов и номеров телефонов.',
  invalid_response: 'Qwen не смог выбрать ролики. Попробуйте обычный поиск.',
  unavailable: 'Qwen сейчас недоступен. Обычный поиск работает.'
};

function el(tag, label = '', cls = '') {
  const node = document.createElement(tag);
  if (label) node.textContent = label;
  if (cls) node.className = cls;
  return node;
}

export function attach({input,results,topics,search,home,check}) {
  const clips = new Map();
  for (const topic of topics) {
    for (const link of topic.panel.querySelectorAll('a[href]')) {
      const match = link.href.match(/^https:\/\/t\.me\/F_L_R_S_80\/(\d+)$/);
      if (match && !clips.has(+match[1])) clips.set(+match[1],link);
    }
  }
  const box = el('div','','ai-picker');
  const ask = el('button',buttonLabel);
  ask.type = 'button';
  const note = el('p','Лупа ищет на устройстве. Кнопка Qwen отправляет новый запрос в Cloudflare. Не указывайте личные данные.');
  note.id = 'ai-info';
  ask.setAttribute('aria-describedby',note.id);
  const hint = el('p','','ai-hint');
  hint.setAttribute('role','status');
  const demo = el('a','Посмотреть 12 примеров без расхода лимита','under');
  demo.href = 'qwen.html';
  const info = el('p');
  info.append(demo);
  box.append(ask,note,hint,info);
  const controls = document.getElementById('controls');
  controls.insertBefore(box,controls.querySelector('.examples, #examples-title'));
  const response = el('section','','ai-matches');
  const label = el('h2');
  label.tabIndex = -1;
  label.id = 'ai-heading';
  label.setAttribute('aria-live','polite');
  response.setAttribute('aria-labelledby',label.id);
  const content = el('div');
  const localHeading = results.getAttribute('aria-labelledby');
  function updateHeading(useModel) {
    const onlyModel = useModel && !!results.querySelector('.empty:not([hidden])');
    results.classList.toggle('has-picks',onlyModel);
    results.setAttribute('aria-labelledby',onlyModel ? label.id : localHeading);
  }
  response.hidden = true;
  response.append(label,content);
  results.prepend(response);
  let generation = 0;
  let pending = false;
  const cache = new Map();
  const recorded = fetch('qwen-examples.json').then(r=>r.ok?r.json():null).catch(()=>null);
  async function lookup(query) {
    if (cache.has(query)) return cache.get(query);
    const data = await recorded;
    const key = text=>text.toLowerCase().replace(/[?.!]+$/,'').trim();
    const pos = data?.queries?.findIndex(q=>key(q)===key(query)) ?? -1;
    if (pos >= 0) return {mode:'leonov',ids:data.answers[pos],saved:true};
    return request({query});
  }
  function reset() {
    generation++;
    hint.textContent = '';
    response.hidden = true;
    content.replaceChildren();
    updateHeading(false);
  }
  function status(text) {
    response.hidden = false;
    label.textContent = text;
    content.replaceChildren();
  }
  function show(ids, saved) {
    if (!Array.isArray(ids)) throw Error('invalid_response');
    const valid = [...new Set(ids.filter(id => clips.has(id)))].slice(0,3);
    if (ids.length && !valid.length) throw Error('invalid_response');
    if (!valid.length) {
      status(saved ? 'В сохранённом ответе нет видео' : 'Qwen не нашёл подходящего видео');
      return;
    }
    status(saved ? 'Сохранённый ответ Qwen' : 'Подборка Qwen');
    const list = el('ol');
    for (const id of valid) {
      const li = el('li');
      li.append(clips.get(id).cloneNode(true));
      list.append(li);
    }
    content.append(list);
    updateHeading(true);
  }

  async function request(body) {
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),30000);
    try {
      const res = await fetch(endpoint,{
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify(body),credentials:'omit',referrerPolicy:'no-referrer',
        signal:controller.signal,cache:'no-store'
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      return data;
    } finally {clearTimeout(timer);}
  }
  async function run() {
    const q = input.value.trim();
    if (pending) return;
    if (q.length < 3 || /[\x00-\x1f\x7f@]|https?:|www\.|(?:\d[ ()+.-]*){7,}/i.test(q)) {
      hint.textContent = q.length < 3 ? 'Сначала напишите, что хотите отработать.' : errors.invalid_query;
      input.focus();
      return;
    }
    search(q, true);
    const turn = generation;
    pending = ask.disabled = true;
    ask.textContent = 'Ищем видео…';
    status('Qwen подбирает видео…');
    updateHeading(true);
    label.focus({preventScroll:true});
    try {
      const data = await lookup(q);
      if (turn !== generation) return;
      if (data?.mode !== 'leonov') throw Error('invalid_response');
      show(data.ids,data.saved);
      cache.set(q,data);
    } catch (error) {
      if (turn === generation) {
        updateHeading(false);
        status(errors[error.message] || errors.unavailable);
        content.append(info.cloneNode(true));
      }
    } finally {
      pending = ask.disabled = false;
      ask.textContent = buttonLabel;
    }
  }
  ask.addEventListener('click',run);
  if (check) {
    const panel = el('div','','ai-report');
    const batch = el('button','Сравнить 12 тестовых запросов');
    batch.type = 'button';
    const summary = el('p','Один вызов Qwen для готовых примеров. Текст из поля поиска не отправляется.');
    const lines = el('div');
    panel.append(batch,summary,lines);
    box.append(panel);
    batch.addEventListener('click',async()=>{
      batch.disabled = true;
      summary.textContent = 'Сравниваем результаты…';
      try {
        const data = await request({check:true});
        if(data.mode!=='leonov_check'||data.answers?.length!==12||data.queries?.length!==12) throw Error('invalid_response');
        summary.textContent = 'Получены 12 ответов от '+data.model+'. Номера публикаций в порядке выдачи.';
        for (const [i,q] of data.queries.entries()) {
          const local = [...new Set(chooseTopics(q,topics).flatMap(t=>Array.from(t.panel.querySelectorAll('a[href]'),a=>Number(a.href.split('/').pop()))))].slice(0,3);
          const selected = data.answers[i].filter(id=>clips.has(id));
          const line = el('div','','ai-line');
          line.append(el('p',(i+1)+'. '+q),el('b','Сайт — '+(local.join(', ')||'нет')),el('b','Qwen — '+(selected.join(', ')||'нет')));
          lines.append(line);
        }
      } catch(error) {
        summary.textContent = errors[error.message] || errors.unavailable;
        batch.disabled = false;
      }
    });
  }
  if (home) document.getElementById('video').scrollIntoView({block:'start'});
  return {reset};
}
