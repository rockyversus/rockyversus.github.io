'use strict';

const riderStats = (() => {
  const labels = {
    jacketClass:'Класс защиты куртки', jacketRain:'Куртка · защита от дождя', jacketAir:'Вентиляция куртки',
    helmetStandard:'Стандарт шлема', pantsClass:'Класс защиты штанов', pantsRain:'Штаны · защита от дождя',
    bootsRain:'Ботинки · защита от дождя', cuff:'Манжета перчаток',
    palm:'Материал ладони', armPads:'Вставки на плечах и локтях', legPads:'Вставки на коленях и бёдрах',
    ankles:'Защита лодыжек', wrist:'Положение манжеты на персонаже', visor:'Визор', knuckles:'Защита костяшек',
    pantsLiner:'Подкладка штанов', jacketPrice:'Цена куртки по каталогу', pantsPrice:'Цена штанов по каталогу'
  };
  const rainSlots = {jacketRain:'jacket', pantsRain:'pants', bootsRain:'boots'};
  function facts(gear) {
    const result = {};
    for (const item of Object.values(gear)) Object.assign(result, catalogue[item?.id]?.stats);
    if (gear.gloves?.cuff) result.cuff = gear.gloves.cuff === 'long' ? 'Длинная' : 'Короткая';
    if (gear.gloves?.id === 'rfx1' && gear.jacket?.id === 'apex') {
      result.wrist = gear.jacket.cuffSide === 'under' ? 'Под рукавом' : 'Поверх рукава';
    }
    return result;
  }

  function element(tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  }
  function modelNames(gear, slots) {
    return slots.map(slot => gear[slot]).filter(Boolean)
      .map(item => catalogue[item.id]?.label || item.name || 'Своя модель').join(' + ');
  }
  function previousValue(key, before, worn, preview) {
    if (before[key]) return before[key];
    if (key === 'wrist') return '—';
    if (rainSlots[key]) return 'Нет данных о мембране';
    const slot = key === 'cuff' ? 'gloves' : gearDisplayOrder.find(slot => catalogue[preview[slot]?.id]?.stats?.[key]);
    return worn[slot] ? 'Нет данных' : '—';
  }
  function rows(keys, before, after, comparing, worn, preview) {
    const list = document.createElement('dl');
    for (const key of keys) {
      const row = document.createElement('div');
      row.dataset.stat = key;
      const value = document.createElement('dd');
      const rainSlot = rainSlots[key];
      if (comparing && (!rainSlot || worn[rainSlot])) {
        value.append(element('span', 'stat-old', previousValue(key, before, worn, preview)),
          element('span', 'stat-arrow', ' → '));
      }
      const unknown = rainSlot ? 'Нет данных о мембране' : key === 'wrist' ? '—' : 'Нет данных';
      value.append(element('strong', after[key] ? 'stat-value' : 'stat-unknown', after[key] || unknown));
      row.append(element('dt', '', labels[key]), value);
      if (rainSlot) {
        const sources = document.createElement('dd');
        sources.className = 'stat-references';
        const models = new Set([worn[rainSlot]?.id, preview[rainSlot]?.id]);
        for (const id of models) {
          const model = catalogue[id];
          if (!model?.stats?.[key]) continue;
          const link = element('a', '', 'Источник · '+model.label+' ↗');
          link.href = model.rainSource || model.statsSource || model.source;
          link.target = '_blank';
          link.rel = 'noreferrer';
          link.setAttribute('aria-label', 'Источник о мембране — '+model.label);
          sources.append(link);
        }
        if (sources.childElementCount) row.append(sources);
      }
      list.append(row);
    }
    return list;
  }

  const lastRender = new WeakMap();
  function render(panel, worn, preview = worn, comparedSlots = []) {
    const comparing = comparedSlots.length > 0;
    const before = facts(worn), after = facts(preview);
    const keys = Object.keys(labels).filter(key => comparing ? before[key] !== after[key] : after[key]);
    const slots = comparing ? comparedSlots : gearDisplayOrder;
    const items = slots.flatMap(slot => [worn[slot], preview[slot]]).filter(Boolean);
    const ids = [...new Set(items.map(item => item.id))];
    const from = modelNames(worn, comparedSlots), to = modelNames(preview, comparedSlots);
    const colorOnly = comparing && comparedSlots.every(slot =>
      worn[slot]?.id === preview[slot]?.id && worn[slot]?.name === preview[slot]?.name)
      && comparedSlots.some(slot => worn[slot]?.color !== preview[slot]?.color);
    const viewer = document.body.classList.contains('viewing');
    const example = !viewer && history.state?.statsExample === true;
    const state = JSON.stringify([before, after, comparedSlots, from, to, ids, colorOnly, viewer, example]);
    if (lastRender.get(panel) === state) return;
    lastRender.set(panel, state);
    panel.classList.toggle('is-comparing', comparing);

    const body = panel.querySelector('.stats-body');
    const content = document.createDocumentFragment();
    if (comparing) {
      content.append(element('p', 'stats-mode', example ? 'Пример · Надето → Примерка' : 'Надето → Примерка'),
        element('p', 'stats-models', (from || 'Пустой слот')+' → '+to));
    } else if (keys.length) {
      content.append(element('p', 'stats-mode', example ? 'Комплект для примера' : 'Надетый комплект'));
    }
    if (keys.length) {
      const limit = 4;
      content.append(rows(keys.slice(0, limit), before, after, comparing, worn, preview));
      if (keys.length > limit) {
        const more = document.createElement('details');
        more.append(element('summary', '', 'Ещё характеристики · '+(keys.length-limit)),
          rows(keys.slice(limit), before, after, comparing, worn, preview));
        content.append(more);
      }
    } else {
      let message = viewer ? 'Владелец пока не указал модели экипа.' : 'Примерь вещь, чтобы увидеть, что она добавит к комплекту.';
      if (colorOnly) message = 'Изменилась расцветка. Характеристики те же.';
      else if (ids.includes('custom') && !(comparedSlots.includes('gloves') && after.cuff))
        message = 'Для своей модели пока нет данных о характеристиках.';
      else if (comparing) message = 'По указанным характеристикам изменений нет.';
      content.append(element('p', 'stats-message', message));
    }
    if (ids.length && keys.length) {
      const evidence = document.createElement('details');
      evidence.className = 'stats-sources';
      evidence.append(element('summary', '', 'Откуда данные'));
      if (ids.some(id => catalogue[id])) {
        evidence.append(element('p', '', 'Характеристики штатной комплектации.'));
      }
      for (const id of ids) {
        const item = catalogue[id];
        if (!item) continue;
        const link = element('a', '', item.label);
        link.href = item.statsSource || item.source;
        link.target = '_blank';
        link.rel = 'noreferrer';
        evidence.append(link);
      }
      if (keys.some(key => key.endsWith('Price'))) {
        evidence.append(element('p', '', 'Цены европейских каталогов на 9 декабря 2026 года.'));
      }
      if (ids.includes('custom')) evidence.append(element('p', '', 'Для своей вещи используются сведения из формы.'));
      content.append(evidence);
    }
    body.replaceChildren(content);
  }
  return {render};
})();

const ownerStats = document.querySelector('[data-worn-gloves]');
if (ownerStats) {
  const id = ownerStats.dataset.wornGloves;
  riderStats.render(ownerStats, {gloves:{id, cuff:catalogue[id].cuff}});
}
