'use strict';

// Match a rider's description even when the Telegram caption omits the name of the skill.
const rules = {
  yard: /развор|разверн|во дворе|дворик|тесн.{1,6}двор|узк.{1,6}двор|^двор$|парков|стоянк|бордюр|мало места|не хватает места|тесно|в тесн|ограниченн.{0,12}пространств|узк.{1,5}улиц|пятач|в один прием|180|u turn/,
  stop: /тормоз|тормож|останов|оттормаж|стоп в повороте/,
  slow: /пробк|затор|междуряд|между (машин|ряд)|перестро|смен.{1,6}ряд|из ряда|в другой ряд|равновес|баланс|светофор|прополз|ползти|ползу|став.{1,7}ног|выстав.{1,9}ног|опуска.{1,6}ног|отталкива.{1,9}ног|подножк|шагом|пешехо|слоу|slow ride|ног.{1,4}на (земл|асфальт)|узк.{1,4}коридор/,
  line: /траектор|широк|вынос|несет|сносит|встречк|встречн|вылет|впис|радиус|восьмер|апекс|паттерн [бвb]|[бвb] паттерн|(^| )дуг[еу]( |$)|соседн.{1,5}полос|^8$/,
  lean: /наклон|завал|закладыв|(заложить|положить|класть) (мот|байк)|боюсь лечь|корпус|положени[ея] тела|с телом|свешив|контр ?рул|саморул|lean out|(^| )крен/,
  country: /загород|шоссе|трасс|лесн|в лесу|(закрыт|слеп).{1,6}(поворот|вираж)|серпантин|шпильк|домба|в горах|горн.{1,4}дорог|не ви(жу|дно|ден).{0,12}(выход|дорог)|подмосков/,
  city: /коротк.{1,5}поворот|городск.{1,5}поворот|в городе|слалом|змейк|перекрест|у дома|между конус|объе[хз]|обьез|въез[дж]|заеха|свернут|во двор( |$)|узкий проезд|направо|налево|(прав|лев).{1,5}поворот|90 градус/,
  start: /перв.{1,6}поворот|основ.{1,5}поворот|после мотошкол|мало опыта|ученик|паттерн [аa]|[аa] паттерн|белорусск|mt 07|57 мин|^новичок$|^с нуля$/
};

// The pilot only covers riding. A shared word like «тормоз» is not enough
// to recommend a lesson in response to a repair or equipment question.
const otherSubjects = [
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
  const matches = new Set();
  if (turns && /начинающ|с чего нач|базов|с нул|нович|перв.{1,4}(в жизни|раз|урок)/.test(query)) matches.add('start');
  if (turns && slowSpeed && !rules.stop.test(query)) matches.add('city');
  if (rules.lean.test(query) && /корпус|с телом|положени[ея] тела/.test(query) && !rules.stop.test(query)) matches.add('lean');
  if (turns && /сво(ю|ей) полос/.test(query)) matches.add('line');
  for (const [id, rule] of Object.entries(rules)) {
    if (id === 'stop' && !turns && !/наклон|дуге|серпантин|^остановка$/.test(query)) continue;
    if (rule.test(query)) matches.add(id);
  }
  if (slowSpeed) matches.add('slow');
  if (matches.size) return [...matches].map(id => topics.find(topic => topic.id === id));
  if (turns || /паттерн|джимхан/.test(query)) {
    return topics.filter(topic => topic.id !== 'slow');
  }
  if (/фазер|фз6|f[zз] ?6/.test(query)) return topics.filter(topic => topic.text.includes('fz6'));
  return topics.filter(topic => topic.text.includes(query));
}

function setupSearch(results, home = false) {
  const input = document.getElementById('query');
  const heading = document.getElementById('results-title');
  const reset = document.getElementById('reset');
  const all = document.getElementById('all');
  const empty = results.querySelector('.empty');
  const examples = document.querySelectorAll('.examples button');
  const topics = Array.from(results.querySelectorAll('details'), panel => ({
    id: panel.id,
    panel,
    text: normalize(panel.textContent)
  }));

  let semantic;
  function render(showAll = false) {
    semantic?.reset();
    const query = normalize(input.value);
    const selected = chooseTopics(query, topics);
    const noMatches = selected.length === 0;
    const visible = noMatches && !home ? topics : selected;
    results.hidden = home && !query && !showAll;
    empty.hidden = !noMatches;
    all.hidden = !home && !query;
    reset.hidden = !input.value;
    for (const button of examples) {
      button.setAttribute('aria-pressed', String(query === normalize(button.textContent)));
    }
    let title = 'Все темы';
    if (noMatches) title = home ? 'Видео не найдено' : 'Другие темы';
    else if (query && selected.length === 7) title = 'Повороты · 7 тем';
    else if (query) title = selected.length === 1 ? 'С чего начать' : 'Что посмотреть';
    heading.textContent = title;
    for (const topic of topics) {
      topic.panel.hidden = !visible.includes(topic);
      topic.panel.open = selected.length <= 3 && topic === selected[0];
    }
    for (const topic of visible) results.append(topic.panel);
  }

  function search(value, usingModel = false) {
    input.value = value;
    render(true);
    if (home && !usingModel) heading.focus({ preventScroll: true });
    if (results.getBoundingClientRect().top > window.innerHeight * 0.5) {
      results.scrollIntoView({block: 'start'});
    }
  }

  input.addEventListener('input', () => render());
  input.form.addEventListener('submit', event => {
    event.preventDefault();
    input.blur();
    search(input.value);
  });
  function clearSearch() {
    input.value = '';
    render();
    input.focus();
  }
  reset.addEventListener('click', clearSearch);
  all.addEventListener('click', clearSearch);
  for (const button of examples) {
    button.addEventListener('click', () => search(button.textContent));
  }
  document.getElementById('controls').hidden = false;
  // Only an explicit pilot link loads the extra UI. No AI requests on input.
  let loading = false;
  async function preparePilot() {
    const pilot = ['#qwen', '#qwen-test'].includes(location.hash);
    if (!pilot || semantic || loading) return;
    loading = true;
    try {
      const { attach } = await import('./qwen.js?v=3');
      semantic = attach({input, results, topics, search, home, check: location.hash === '#qwen-test'});
    } catch {
      const note = document.createElement('p');
      note.textContent = 'Qwen не загрузился. Обычный поиск работает.';
      document.getElementById('controls').append(note);
    }
  }
  preparePilot();
  window.addEventListener('hashchange',preparePilot);
  if (home) {
    render();
    return;
  }

  // Shared examples refer only to predefined topics. Free-form queries stay on the device.
  const examplesByHash = {
    '#turns': 'Хочу изучать повороты',
    '#courtyard': 'Не вписываюсь во дворе',
    '#traffic': 'В пробке ставлю ногу'
  };
  function showExample() {
    input.value = examplesByHash[location.hash] || '';
    render();
  }
  window.addEventListener('hashchange', () => {
    if (examplesByHash[location.hash] || !location.hash) showExample();
  });
  showExample();
}

// The standalone page is the single source for titles, descriptions and links.
// This fetch only reads static HTML. The optional Qwen pilot has a separate submit button.
async function loadHomeSearch(home) {
  const link = home.querySelector('.collection a');
  try {
    const response = await fetch(link.href, { mode: 'same-origin' });
    if (!response.ok) throw new Error('Video library unavailable');
    const template = document.createElement('template');
    template.innerHTML = await response.text();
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
  module.exports = { normalize, chooseTopics };
} else if (document.getElementById('video')) {
  loadHomeSearch(document.getElementById('video'));
} else {
  setupSearch(document.getElementById('results'));
}
