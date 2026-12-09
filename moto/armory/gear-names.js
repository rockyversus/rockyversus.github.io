'use strict';

const gearNames = (() => {
  const brands = {
    Alpinestars: ['альпинстарс', 'альпинстарз', 'альпайнстарс', 'алпинстарс', 'астары', 'а-старс', 'a-stars'],
    Kushitani: ['кушитани', 'куситани'],
    'RS Taichi': ['рс тайчи', 'рс таичи', 'тайчи', 'таичи', 'taichi'],
    'REV’IT!': ['ревит', 'ревитт'],
    Dainese: ['дайнезе', 'дайнесе', 'даинезе'],
    Held: ['хелд', 'хельд'], FIVE: ['файв'], LS2: ['лс2', 'элэс2'],
    Arai: ['араи', 'арай'], Shoei: ['шои', 'шой', 'шоеи'], HJC: ['эйчджейси', 'хджс'],
    AGV: ['агв', 'адживи'], Shark: ['шарк'], Schuberth: ['шуберт'],
    TCX: ['тсх', 'тисиэкс'], Forma: ['форма'], Sidi: ['сиди'],
    Gaerne: ['гаерне', 'гаэрне'], Macna: ['макна'], Spidi: ['спиди'],
    Furygan: ['фуриган', 'фьюриган'], Rukka: ['рукка'], Ixon: ['иксон'], Komine: ['комине']
  };
  const shortcuts = {
    helmet: ['Arai', 'Shoei', 'HJC'], jacket: ['Alpinestars', 'Kushitani', 'RS Taichi'],
    gloves: ['FIVE', 'Held', 'Alpinestars', 'Kushitani'], pants: ['Alpinestars', 'Kushitani', 'LS2'],
    boots: ['Alpinestars', 'TCX', 'Forma']
  };
  const key = text => text.toLowerCase().normalize('NFKD').replace(/[^a-zа-я0-9]/gu, '');

  // Compare prefixes too, so a rider can stop typing before the end of the brand.
  function nearPrefix(typed, variant) {
    if (typed.length < 4 || typed.length > variant.length + 1) return false;
    let i = 0;
    while (i < typed.length && typed[i] === variant[i]) i++;
    const tail = typed.slice(i + 1);
    return variant.slice(i).startsWith(tail) || variant.slice(i + 1).startsWith(typed.slice(i)) ||
      variant.slice(i + 1).startsWith(tail) ||
      (typed[i] === variant[i + 1] && typed[i + 1] === variant[i] && variant.slice(i + 2).startsWith(typed.slice(i + 2)));
  }

  function suggestions(text, slot, models) {
    const query = text.trim();
    if (!query) return shortcuts[slot] || [];
    const words = query.split(/\s+/);
    const matches = new Map();
    function offer(value, rank, isModel = false) {
      if ((isModel || value !== query) && value.length <= 64 && (!matches.has(value) || rank < matches.get(value))) matches.set(value, rank);
    }
    const whole = key(query);
    if (!whole) return [];
    for (const model of models) {
      if (key(model).includes(whole)) offer(model, 2, true);
    }
    for (const [name, aliases] of Object.entries(brands)) {
      for (const variant of [name, ...aliases]) {
        const count = variant.split(' ').length;
        const typed = key(words.slice(0, count).join(' '));
        if (!typed) continue;
        const brand = key(variant);
        const rank = brand === typed ? 0 : brand.startsWith(typed) ? 1 : nearPrefix(typed, brand) ? 3 : -1;
        if (rank < 0) continue;
        const suffix = words.slice(count).join(' ');
        offer(suffix ? name+' '+suffix : name, rank);
        if (rank === 0 || (rank === 1 && suffix)) {
          for (const model of models) {
            if (model.startsWith(name+' ') && key(model.slice(name.length)).includes(key(suffix))) {
              offer(model, suffix ? -1 : 2, true);
            }
          }
        }
      }
    }
    return [...matches.keys()].sort((a,b) => matches.get(a) - matches.get(b)).slice(0, 4);
  }

  // Inline suggestions take up space. Dismiss them on click, after the browser
  // has hit-tested the tapped control, so buttons below stay under the finger.
  let openPicker;
  document.addEventListener('click', event => {
    if (openPicker && event.target !== openPicker.input && !openPicker.list.contains(event.target)) openPicker.close();
  }, true);

  function attach(input, list, getSlot, selectModel) {
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('aria-expanded', 'false');
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', 'Подсказки названий');
    let active = -1;
    function close() {
      if (openPicker?.input === input) openPicker = null;
      active = -1;
      list.hidden = true;
      input.removeAttribute('aria-activedescendant');
      input.setAttribute('aria-expanded', 'false');
    }
    function show() {
      openPicker?.close();
      close();
      list.replaceChildren();
      const slot = getSlot();
      const models = bySlot(slot).map(id => catalogue[id].label);
      for (const value of suggestions(input.value, slot, models)) {
        const option = document.createElement('span');
        option.id = list.id + '-' + list.childElementCount;
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', 'false');
        option.textContent = value;
        list.append(option);
      }
      list.hidden = !list.childElementCount;
      input.setAttribute('aria-expanded', String(!list.hidden));
      if (!list.hidden) openPicker = {input, list, close};
    }
    function choose(option) {
      const value = option.textContent;
      const ids = bySlot(getSlot());
      const modelId = ids.find(id => catalogue[id].label === value);
      if (modelId && selectModel) {
        close();
        selectModel(modelId);
        return;
      }
      // Leave the caret ready for the model after the rider taps its brand.
      const hasModels = ids.some(id => catalogue[id].label.startsWith(value+' '));
      input.value = hasModels ? value+' ' : value;
      input.dispatchEvent(new Event('input', {bubbles:true}));
      if (!hasModels) close();
    }
    input.addEventListener('focus', show);
    input.addEventListener('click', show);
    input.addEventListener('input', show);
    list.addEventListener('pointerdown', event => event.preventDefault());
    list.addEventListener('click', event => {
      if (event.target.getAttribute('role') === 'option') choose(event.target);
    });
    input.addEventListener('keydown', event => {
      if (event.isComposing) return;
      if (event.key === 'Tab') {
        close();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (list.hidden) show();
        if (list.hidden) return;
        event.preventDefault();
        const items = list.children;
        if (active >= 0) items[active].setAttribute('aria-selected', 'false');
        if (event.key === 'ArrowDown') active = (active + 1) % items.length;
        else active = active <= 0 ? items.length - 1 : active - 1;
        items[active].setAttribute('aria-selected', 'true');
        input.setAttribute('aria-activedescendant', items[active].id);
      } else if (event.key === 'Enter' && active >= 0) {
        event.preventDefault();
        choose(list.children[active]);
      } else if (event.key === 'Escape' && !list.hidden) {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    });
  }

  function setupJacketReport(root) {
    const field = root.querySelector('.jacket-prefill');
    if (!field) return;
    const input = field.querySelector('input');
    const link = field.parentElement.querySelector('.join-link');
    const url = new URL(link.href);
    field.hidden = false;
    attach(input, field.querySelector('.name-options'), () => 'jacket');
    input.addEventListener('input', () => {
      const jacket = input.value.trim();
      if (jacket) url.searchParams.set('answer_short_text_9008996058054140', jacket);
      else url.searchParams.delete('answer_short_text_9008996058054140');
      link.href = url.href;
    });
    // The same card also appears inside the builder's outfit form.
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.defaultPrevented && !event.isComposing) {
        event.preventDefault();
        link.focus();
      }
    });
  }
  setupJacketReport(document);
  return {attach, setupJacketReport};
})();
