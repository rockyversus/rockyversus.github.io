'use strict';

const $ = id => document.getElementById(id);
const node = (tag, className, text) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
};

const parts = { helmet: 'Шлем', jacket: 'Куртка', gloves: 'Перчатки', boots: 'Ботинки', pants: 'Штаны' };
const gearQuestions = { helmet:'Какой у тебя шлем?', jacket:'Какая у тебя куртка?', gloves:'Какие у тебя перчатки?', boots:'Какие у тебя ботинки?', pants:'Какие у тебя штаны?' };
// The stored order is part of the v1 share-link format.
const slots = Object.keys(parts);
const types = { road: 'Дорожный', adventure: 'Турэндуро', sport: 'Спортивный' };
const paints = ['black', 'white', 'red', 'blue', 'green'];
const colors = {
  black: ['Чёрный', '#181d20'], white: ['Белый', '#e8e7dd'], red: ['Красный', '#c63837'],
  blue: ['Синий', '#3b74b6'], green: ['Зелёный', '#648748'],
  bw: ['Чёрно-белый', 'linear-gradient(135deg, #eaeae2 50%, #1b2225 50%)']
};
const blackRfx = 'https://cdn.shopify.com/s/files/1/0510/2485/5205/files/555-05062_FiveGloves_RFX1_Black_Front.png?v=1699490547&width=240';
const demoBike = Object.freeze({name:'Triumph Speed Triple 1050 R', type:'road', color:'white'});
const fresh = () => ({ nick:'', bike:null, gear:{}, avatar:'man', showDemoBike:true });
const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0,max) : '';
const isKey = (object, key) => typeof key === 'string' && Object.hasOwn(object,key);
const labelOf = gear => catalogue[gear.id]?.label || gear.name;
const availableColors = id => catalogue[id]?.tones || Object.keys(colors);
const newGear = id => ({ id, name:'', color:availableColors(id)[0], cuff:catalogue[id]?.cuff || null, photo:'' });
const colorName = (tone, slot) => {
  if (slot==='jacket') return {black:'Чёрная',white:'Белая',red:'Красная',blue:'Синяя',green:'Зелёная',bw:'Чёрно-белая'}[tone];
  if (!['gloves','boots','pants'].includes(slot)) return colors[tone][0];
  return {black:'Чёрные',white:'Белые',red:'Красные',blue:'Синие',green:'Зелёные',bw:'Чёрно-белые'}[tone];
};

let character = fresh();
let view = false;
let activeSlot = null;
let fitting = null;
let customDraft = null;
let bikeFit = null;
let pairFit = null;
let companionGloves = null;
const isApexPair = gear => gear.gloves?.id === 'rfx1' && gear.jacket?.id === 'apex';
const cuffSide = jacket => jacket?.cuffSide === 'under' ? 'under' : 'over';
const pairLink = gear => './build.html?try=apex&rfx1='+gear.gloves.color+'&cuff='+cuffSide(gear.jacket);
let photoJob = 0;

const pictureOf = (item, fullSize = false) => {
  if (!item) return null;
  if (item.id === 'custom') return item.photo ? { src:item.photo, style:'rider-photo' } : null;
  if (item.id === 'rfx1' && item.color === 'black') return { src:blackRfx, style:'product reverse' };
  if (fullSize && item.id === 'rfx1') return { src:'/assets/five-rfx1.jpg', style:'rider-photo' };
  if (!catalogue[item.id].photo) return null;
  return { src:catalogue[item.id].photo, style:['stunt','rfx1'].includes(item.id) ? 'rider-photo' : 'product' };
};
const iconPaths = {
  helmet:'M3 14v-3a9 9 0 0 1 18 0l-1 7-5 3-5-2-6-1z M4 10h13l-2 5-10-2',
  jacket:'m8 3 4 2 4-2 4 3 3 11-4 1-2-6v9H7v-9l-2 6-4-1L4 6z M12 5v15',
  gloves:'m6 13-3-4c-1-2 1-3 2-2l3 3-2-7c0-2 2-2 3 0l2 6-1-7c0-2 3-2 3 0l1 7V3c0-2 3-2 3 0l1 7 1-4c1-2 3-1 3 1l-2 9-3 5H9z',
  pants:'M5 3h14l2 18h-6l-3-11-3 11H3z M6 6h12 M12 4v4',
  boots:'M5 3h9l-1 8 3 4 5 1 1 4H3l1-8z M4 17l5 1h12'
};
function icon(slot) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg'), path=document.createElementNS(ns,'path');
  svg.setAttribute('class','icon'); svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',iconPaths[slot]); path.setAttribute('fill','none'); path.setAttribute('stroke','currentColor');
  path.setAttribute('stroke-width','1.5'); path.setAttribute('stroke-linejoin','round'); path.setAttribute('stroke-linecap','round'); svg.append(path);
  return svg;
}
function picture(slot, item) {
  const wrap=node('span','picture');
  const source=pictureOf(item);
  wrap.append(icon(slot));
  if (source) {
    const img=node('img',source.style); img.alt=''; img.referrerPolicy='no-referrer';
    img.addEventListener('load',()=>img.classList.add('loaded'),{once:true});
    img.addEventListener('error',()=>img.remove(),{once:true});
    img.src=source.src; wrap.append(img);
  }
  return wrap;
}
function makeButton(text, cls, click) {
  const b=node('button',cls,text); b.type='button'; b.addEventListener('click',click); return b;
}
function makeLink(label, url) {
  const a=node('a','',label); a.href=url; return a;
}
function drawColors(container, tones, selected, handler, slot) {
  container.replaceChildren();
  for (const value of tones) {
    const b=makeButton('', 'tone', ()=>handler(value));
    b.dataset.color=value;
    b.setAttribute('aria-pressed',String(value===selected));
    const chip=node('span','dot'); chip.style.background=colors[value][1];
    b.append(chip,document.createTextNode(colorName(value,slot))); container.append(b);
  }
}

// Filter the painted panels of the existing rider illustration, preserving its shadows and seams.
const tints = {
  empty:[.09,.31,.46,.61,.77], black:[0,.19,.40,.66,.95], white:[.04,.78,.89,.95,1],
  bw:[.02,.78,.88,.94,1], red:[.02,.73,.84,.94,1], blue:[.02,.70,.83,.93,1], green:[.02,.66,.81,.92,1]
};
const channels = { red:[1,.28,.23], blue:[.30,.65,1], green:[.49,.80,.36] };
const bikeMatrices = {
  red:'1 0 0  0 1 0  0 0 1', black:'0 .75 .25  0 .8 .2  0 .8 .2',
  white:'1 0 0  .94 .06 0  .9 0 .1', blue:'0 0 1  .24 .76 0  1 0 0',
  green:'0 .72 .28  .86 .14 0  0 0 1'
};
const triumphColors = {black:[.25,.27,.29], red:[.93,.19,.16], blue:[.22,.49,.93], green:[.38,.67,.29]};
const isTriumph = bike => Boolean(bike && /^triumph\s+speed\s+triple\s+1050\s*r$/i.test(bike.name.trim()));
const starterColumns = {helmet:0, jacket:1, gloves:2, boots:3, pants:4, cuff:5};
const starterCloseups = {helmet:'80 0 230 195', jacket:'15 159 354 345', gloves:'10 430 110 175', boots:'18 841 145 171', pants:'75 430 234 435'};

function drawStarterLayer(slot, item) {
  if (slot === 'boots') {
    $('starter-pants-paint').setAttribute('clip-path', item ? 'url(#boot-shaft)' : 'none');
  }
  const column = starterColumns[slot];
  const tintSlot = slot === 'cuff' ? 'gloves' : slot;
  $('starter-'+slot).setAttribute('viewBox', (384*column)+' '+(item ? 1024 : 0)+' 384 1024');
  $('starter-'+slot+'-paint').setAttribute('filter', item && item.color !== 'black' ? 'url(#tint-'+tintSlot+')' : 'none');
}

function updateRiderStats(gear) {
  let comparedSlots = [];
  if (pairFit) comparedSlots = ['jacket','gloves'];
  else if (fitting) comparedSlots = companionGloves && activeSlot === 'jacket' ? ['jacket','gloves'] : [activeSlot];
  const nearDetail = (fitting || (view && activeSlot)) && !wideFitting.matches;
  const mount = $(pairFit ? 'pair-stats' : nearDetail ? 'fitting-stats' : 'stats-home');
  const panel = $('rider-stats');
  if (panel.parentElement !== mount) mount.append(panel);
  riderStats.render(panel, character.gear, gear, comparedSlots);
  if (mount.id === 'fitting-stats') {
    const doll = mount.querySelector('svg');
    const classic = character.avatar === 'classic';
    doll.setAttribute('viewBox', classic ? '35 0 290 750' : '0 0 384 1024');
    doll.querySelector('use').setAttribute('href', classic ? '#mannequin' : '#starter-doll');
  }
}

function renderScene() {
  if (!view) hideShare();
  const demo = !character.bike && character.showDemoBike;
  const bike = bikeFit || character.bike || (demo ? demoBike : null);
  $('bike-art').setAttribute('href','./bike-'+(bike?.type || 'road')+'.webp');
  const rgb=bikeMatrices[bike?.color || 'black'].split(/\s+/);
  $('bike-matrix').setAttribute('values',[0,3,6].map(i=>rgb.slice(i,i+3).join(' ')+' 0 0').join(' ')+' 0 0 0 1 0');
  const portrait = isTriumph(bike);
  const starter = character.avatar !== 'classic';
  const originalPortrait = portrait && !starter && bike.color === 'white';
  const paint = portrait && triumphColors[bike.color];
  $('triumph-overlay').setAttribute('visibility', paint ? 'visible' : 'hidden');
  if (paint) ['r','g','b'].forEach((channel, i) => $('panel-'+channel).setAttribute('slope', paint[i]));
  $('triumph-scene').setAttribute('visibility', originalPortrait ? 'visible' : 'hidden');
  $('starter-triumph').setAttribute('visibility', portrait && !originalPortrait ? 'visible' : 'hidden');
  if (bikeFit) {
    $('type-field').hidden = portrait;
    $('bike-fitting-art').setAttribute('href', portrait ? '#triumph-art' : '#bike-art');
    document.querySelector('.bike-preview').setAttribute('viewBox', portrait ? '0 211 622 483' : '156 125 540 312');
  }
  $('rider-position').setAttribute('visibility', starter ? 'hidden' : 'visible');
  $('starter-stage').setAttribute('visibility', starter ? 'visible' : 'hidden');
  if (starter) {
    $('starter-texture').setAttribute('href', './rider-'+character.avatar+'.webp?v=street-shorts');
    $('starter-stage').setAttribute('transform', 'translate('+(bike ? 30 : 170)+' 9) scale(.72)');
  }
  $('road-scene').setAttribute('visibility', bike && !portrait ? 'visible' : 'hidden');
  $('rider-position').setAttribute('transform', bike ? 'translate(0 0)' : 'translate(115 0)');
  const scene = document.querySelector('.scene');
  scene.classList.toggle('with-portrait', Boolean(originalPortrait));
  const name = character.avatar === 'woman' ? 'Мотоциклистка' : 'Мотоциклист';
  scene.setAttribute('aria-label', name+(bike ? ' рядом с '+(bike.name || types[bike.type])+(demo && !bikeFit ? ' (для примера)' : '') : ''));
  const caption = $('starter-caption');
  caption.hidden = !starter || Boolean(fitting) || Boolean(character.gear.helmet);
  if (!caption.hidden) {
    if (!view && character.gear.gloves?.id === 'rfx1' && Object.keys(character.gear).length === 1) {
      caption.textContent = 'Можно поделиться персонажем сейчас, а остальной экип добавить позже.';
    } else {
      caption.textContent = view
        ? 'На персонаже базовый шлем. Владелец пока не указал модель.'
        : 'На персонаже базовый шлем. Выбери свой в ячейке «Шлем».';
    }
  }
  $('rider-name').textContent=character.nick || name;
  const model = bike?.name || (bike && types[bike.type]);
  const generic = bike && !portrait ? ' · типовой силуэт' : '';
  $('bike-name').textContent = bike ? model + generic + (demo && !bikeFit ? ' · пример' : '') : 'Мотоцикл не выбран';
  if (!bikeFit && character.bike) $('bike-choice').textContent = model + generic;
  const gear = pairFit ? {...character.gear, ...pairFit.gear} : fitting ? fittedGear() : character.gear;
  updateRiderStats(gear);
  const sleevesDown = isApexPair(gear) && cuffSide(gear.jacket) === 'under';
  $('sleeves-down').setAttribute('visibility', sleevesDown ? 'visible' : 'hidden');
  $('classic-sleeves-down').setAttribute('visibility', sleevesDown ? 'visible' : 'hidden');
  for (const slot of slots) {
    const item = gear[slot];
    if (starter) {
      drawStarterLayer(slot, item);
      if (slot === 'gloves') drawStarterLayer('cuff', item?.cuff === 'long' ? item : null);
    }
    const tone = item?.color || 'empty';
    const gains=channels[tone] || [1,1,.98];
    $('tint-'+slot).querySelectorAll('feComponentTransfer > *').forEach((channel,i)=>{
      channel.setAttribute('tableValues',tints[tone].map(v=>(v*gains[i]).toFixed(3)).join(' '));
    });
    if (slot==='gloves') $('cuff-mask').setAttribute('d',item && item.cuff!=='long' ? 'M75 315l82-18v105H75z M250 341l60-12v76h-60z' : 'M0 0h622v752H0z');
  }
}
function rackRow(slot, item, equipped, key) {
  const button = makeButton('', 'rack-item', () => openGear(slot, item.id, key));
  button.dataset.item = key;
  button.dataset.category = slot;
  button.classList.toggle('is-equipped', equipped);
  const art = picture(slot, item);
  art.classList.add('rack-icon');
  art.setAttribute('aria-hidden', 'true');
  const lines = node('span', 'rack-lines');
  lines.append(node('b', '', labelOf(item)), node('small', '', parts[slot]));
  const note = catalogue[item.id]?.note;
  if (note && !equipped) lines.append(node('span', 'gear-note', note));
  button.append(art, lines);
  return button;
}

function renderRack() {
  const wornRack = $('item-rack'), options = $('catalogue-rack');
  wornRack.replaceChildren();
  options.replaceChildren();
  for (const slot of gearDisplayOrder) {
    const worn = character.gear[slot];
    if (worn) wornRack.append(rackRow(slot, worn, true, 'worn-'+slot));
    if (view) continue;
    for (const id of bySlot(slot)) {
      options.append(rackRow(slot, worn?.id === id ? worn : newGear(id), worn?.id === id, slot+'-'+id));
    }
  }
  if (!wornRack.children.length) wornRack.append(node('p', 'rack-empty', view ? 'Экип пока не указан.' : 'Выбери ячейку у персонажа, чтобы надеть первую вещь.'));
}

const guideKey = 'moto.armory.guide.v1';
let guideStep = null;
let guideDialog = null;
let guideDismissed = false;
try { guideDismissed = localStorage.getItem(guideKey) === 'done'; } catch { /* Optional preference. */ }

function guideContent() {
  switch (guideStep) {
    case 'bike':
      return [1, 'Твой мотоцикл', !character.bike && character.showDemoBike
        ? 'Triumph здесь для примера. Под рисунком можно выбрать свой мотоцикл и его цвет.'
        : 'Модель и цвет можно поменять под рисунком мотоцикла.', 'Выбрать мотоцикл'];
    case 'gear':
      return [2, 'Примерь экип', 'Нажми на ячейку рядом с райдером. Если твоей модели нет, впиши её название.', 'Примерить перчатки'];
    case 'share':
      return [3, 'Покажи сборку другу', 'По ссылке друг увидит твой мотоцикл и надетый экип. Открыть карточку можно без аккаунта.', 'Получить ссылку'];
  }
}

function renderGuide() {
  const panel = $('guide-panel');
  panel.hidden = view || !guideStep;
  $('guide-open').hidden = view || Boolean(guideStep);
  document.body.dataset.guide = panel.hidden ? '' : guideStep;
  if (panel.hidden) return;
  const [number, title, copy, action] = guideContent();
  $('guide-count').textContent = 'Шаг '+number+' из 3';
  $('guide-title').textContent = title;
  $('guide-copy').textContent = copy;
  $('guide-action').textContent = action;
  $('guide-next').hidden = guideStep === 'share';
}

function rememberGuide() {
  guideDismissed = true;
  try { localStorage.setItem(guideKey, 'done'); } catch { /* Keep this choice for the current page. */ }
}

function closeGuide() {
  guideStep = null;
  guideDialog = null;
  rememberGuide();
  renderGuide();
}

function advanceGuide(step) {
  if (guideStep !== step) return;
  guideStep = step === 'bike' && !Object.keys(character.gear).length ? 'gear' : 'share';
  renderGuide();
}

function returnToGuide(dialog) {
  if (guideDialog !== dialog) return;
  guideDialog = null;
  if (guideStep && !view) $('guide-title').focus();
}

$('guide-open').addEventListener('click', () => {
  guideStep = 'bike';
  renderGuide();
  $('guide-title').focus();
});
$('guide-hide').addEventListener('click', () => {
  closeGuide();
  $('guide-open').focus();
});
$('guide-next').addEventListener('click', () => {
  guideStep = guideStep === 'bike' ? 'gear' : 'share';
  renderGuide();
  $('guide-title').focus();
});
$('guide-action').addEventListener('click', () => {
  if (guideStep === 'bike') {
    guideDialog = 'bike';
    $('choose-bike').click();
    $('bike-input').focus();
    $('bike-input').select();
  } else if (guideStep === 'gear') {
    guideDialog = 'gear';
    openGear('gloves');
  } else if (guideStep === 'share') {
    $('finish').click();
  }
});

function drawSlot(card, slot, item, trying = false) {
  card.classList.toggle('is-equipped', Boolean(item));
  card.classList.toggle('is-fitting', trying);
  const label = item ? labelOf(item) || 'Своя модель' : (view ? 'Не указано' : 'Выбрать');
  const line = node('span', 'lines');
  line.append(node('b', '', parts[slot]), node('small', '', label));
  card.replaceChildren(picture(slot, item), line);
  const callout = card.nextElementSibling;
  callout.textContent = catalogue[item?.id]?.note || '';
  callout.classList.toggle('sambia-note', item?.id === 'sambia');
  if (item?.id === 'sambia') {
    const reviews = makeButton('Манжета под рукавом?', 'sambia-invite', () => {
      openGear('gloves', 'sambia');
      $('sambia-reviews').open = true;
      $('sambia-reviews').querySelector('summary').focus();
    });
    reviews.append(node('span', '', 'Два отзыва'));
    reviews.setAttribute('aria-controls', 'sambia-reviews');
    callout.replaceChildren(reviews);
  }
  if (slot === 'gloves' && item?.id === 'rfx1' && !trying) {
    const paired = isApexPair(character.gear);
    const prompt = paired ? (cuffSide(character.gear.jacket) === 'under' ? 'Манжета под рукавом LS2 Apex.' : 'Манжета поверх рукава LS2 Apex.')
      : 'Манжету поверх рукава или под него?';
    const content = node('span', '', prompt);
    const action = makeButton(paired ? 'Рассмотреть манжету' : 'Примерить с курткой', 'pair-invite',
      () => openPair(item.color, cuffSide(character.gear.jacket)));
    action.setAttribute('aria-haspopup','dialog');
    content.append(action);
    callout.replaceChildren(content);
  }
  if (callout.textContent) card.setAttribute('aria-describedby', callout.id);
  else card.removeAttribute('aria-describedby');
}

function renderPage() {
  document.body.classList.toggle('viewing',view);
  document.title=(view ? 'Оружейная · '+(character.nick || 'Мотоциклист') : 'Конструктор Оружейной')+' — Мото RPG';
  $('nick').value=character.nick;
  $('classic-choice').hidden = character.avatar !== 'classic';
  for (const radio of $('avatar-choice').querySelectorAll('input')) radio.checked = radio.value === character.avatar;
  const showDemo = !view && !character.bike && character.showDemoBike;
  $('bike-choice').textContent = character.bike ? (character.bike.name || types[character.bike.type]) : (showDemo ? demoBike.name+' · пример' : 'Выбрать мотоцикл');
  $('bike-action').textContent = showDemo ? 'Выбрать свой мотоцикл' : (character.bike ? 'Сменить мотоцикл' : '');
  const filled=slots.filter(slot=>character.gear[slot]);
  const justRfx1 = filled.length === 1 && character.gear.gloves?.id === 'rfx1';
  $('gear-count').textContent = justRfx1 ? 'На райдере · FIVE RFX1' : 'Указано моделей · '+filled.length+' / '+slots.length;
  $('resume').textContent = justRfx1 ? 'Продолжить с моими FIVE RFX1' : 'Продолжить сборку';
  $('gear-count').setAttribute('aria-label','Указано моделей: '+filled.length+' из '+slots.length);
  $('slots').replaceChildren();
  for (const slot of gearDisplayOrder) {
    const item = character.gear[slot];
    const card = view && !item ? node('div', 'slot-card') : makeButton('', 'slot-card', () => openGear(slot));
    card.dataset.slot = slot;
    const callout = node('span', 'gear-note slot-callout');
    callout.id = 'note-' + slot;
    callout.dataset.noteFor = slot;
    callout.dataset.label = parts[slot];
    $('slots').append(card, callout);
    const trying = fitting && activeSlot===slot;
    drawSlot(card, slot, trying ? fitting : item, Boolean(trying));
  }
  renderRack();
  renderWristNote();
  renderTransfer();
  renderGuide();
  $('guest-start').hidden=!view;
  if (view) {
    const pair = isApexPair(character.gear);
    $('guest-entry').href = pair ? pairLink(character.gear) : './build.html';
    $('guest-entry').textContent = pair ? 'Примерить эту пару' : 'Хочу свою Оружейную';
  }
  hideShare();
  const sharePanel=$('share-panel');
  sharePanel.classList.toggle('share-flyout', !view);
  if (view || !sharePanel.showPopover) sharePanel.removeAttribute('popover');
  else sharePanel.setAttribute('popover','auto');
  sharePanel.hidden=!view;
  $('edit-copy').hidden=!view;
  $('share-url').value=view ? location.href : '';
  $('native-share').hidden=typeof navigator.share!=='function';
  $('share-status').textContent='';
  renderScene();
}

// The fragment is self-contained. Thumbnails travel separately to avoid double base64 encoding.
function toBase64(bytes) { return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''); }
function rawBase64(value) { return value.replaceAll('-','+').replaceAll('_','/'); }
function pack(profile) {
  const photos=[];
  const gear=slots.map(slot=>{
    const g=profile.gear[slot]; if(!g) return null;
    if(g.id==='apex' && cuffSide(g)==='under') return [g.id,g.color,'under'];
    if(g.id!=='custom') return [g.id,g.color];
    const row=['custom',g.color,g.name,g.cuff];
    if(g.photo) {
      const [mime,data]=g.photo.split(',');
      row.push(photos.length); photos.push((mime.includes('webp')?'w':'j')+data.replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''));
    }
    return row;
  });
  // Preserve the original four positions and link format when trousers are absent.
  if (!profile.gear.pants) gear.pop();
  const b=profile.bike || (profile.showDemoBike ? demoBike : null);
  const bike=b ? [b.name,b.type,b.color] : null;
  if (bike && !profile.bike) bike.push('example');
  const data = [profile.nick,bike,gear];
  if (profile.avatar !== 'classic' || profile.wrist) data.push(profile.avatar);
  if (profile.wrist) data.push([profile.wrist.gloves, profile.wrist.jacket, profile.wrist.text]);
  const json = JSON.stringify(data);
  return '#v1.'+[toBase64(new TextEncoder().encode(json)),...photos].join('.');
}
function unpack(hash) {
  if(hash.length>16000 || !/^#v1\.[A-Za-z0-9_-]+(?:\.[wj][A-Za-z0-9_-]+){0,5}$/.test(hash)) throw Error('link');
  const [encoded,...images]=hash.slice(4).split('.');
  const bytes=Uint8Array.from(atob(rawBase64(encoded)),c=>c.charCodeAt(0));
  const data = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if (!Array.isArray(data) || ![3,4,5].includes(data.length)) throw Error('profile');
  const [nick,b,gear,avatar='classic'] = data;
  if (!['classic','man','woman'].includes(avatar)) throw Error('avatar');
  if(typeof nick!=='string' || !Array.isArray(gear) || ![4, slots.length].includes(gear.length) || images.length>gear.length) throw Error('profile');
  const profile=fresh(); profile.showDemoBike=false; profile.nick=clean(nick,40); profile.avatar=avatar;
  if (data.length === 5) {
    const note = data[4];
    if (!Array.isArray(note) || note.length !== 3 || !note.every((v,i) =>
        typeof v === 'string' && v.trim() && v.length <= (i === 2 ? 480 : 64))) throw Error('wrist');
    profile.wrist = {gloves:note[0], jacket:note[1], text:note[2]};
  }
  if(b!==null){
    if(!Array.isArray(b)||!isKey(types,b[1])||!paints.includes(b[2])) throw Error('bike');
    if (b[3]==='example' && b[0]===demoBike.name && b[1]===demoBike.type && b[2]===demoBike.color) {
      profile.showDemoBike=true;
    } else {
      profile.bike={name:clean(b[0],72),type:b[1],color:b[2]};
    }
  }
  gear.forEach((row,i)=>{
    if(row===null) return;
    const slot=slots[i];
    if(!Array.isArray(row) || !(row[0]==='custom' || bySlot(slot).includes(row[0])) || !availableColors(row[0]).includes(row[1])) throw Error('gear');
    const g=newGear(row[0]); g.color=row[1];
    if(g.id==='apex' && row[2]==='under') g.cuffSide='under';
    if(g.id==='custom'){
      g.name=clean(row[2],64); if(!g.name) throw Error('name');
      g.cuff=['short','long'].includes(row[3]) ? row[3] : null;
      if(row.length>4){
        if(!Number.isInteger(row[4])) throw Error('photo');
        const s=images[row[4]];
        if(!s || s.length>(s[0]==='w'?801:1501)) throw Error('photo');
        const raw=atob(rawBase64(s.slice(1)));
        if(s[0]==='w' ? !(raw.startsWith('RIFF')&&raw.slice(8,12)==='WEBP') : !raw.startsWith('\xff\xd8\xff')) throw Error('photo');
        g.photo='data:image/'+(s[0]==='w'?'webp':'jpeg')+';base64,'+btoa(raw);
      }
    }
    profile.gear[slot]=g;
  });
  return profile;
}
const draftPrefix = 'moto.armory.draft.v1:';
let draftId, lastStored;
let setFileRequest = 0;
const setFileFormat = 'moto-armory';

function readDrafts() {
  const records = [];
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(draftPrefix)) continue;
      try {
        const raw = localStorage.getItem(key);
        const record = JSON.parse(raw);
        const profile = unpack(record.draft);
        records.push({id:key.slice(draftPrefix.length), raw, record, profile});
      } catch { /* Skip a damaged draft without affecting the others. */ }
    }
  } catch { /* Browser storage can be disabled. Sharing still works. */ }
  return records.sort((a,b) => b.record.time - a.record.time);
}

function updateDraft() {
  if (view) return;
  $('resume-panel').hidden=true;
  const draft = pack(character);
  const showDemoBike = character.showDemoBike;
  try {
    const previous = localStorage.getItem(draftPrefix+draftId);
    // Keep both edits when another tab advanced the same draft.
    if (previous !== lastStored && previous !== null) draftId = crypto.randomUUID();
    const raw = JSON.stringify({draft, showDemoBike, time:Date.now()});
    localStorage.setItem(draftPrefix+draftId, raw);
    lastStored = raw;
    $('draft-note').textContent = 'Черновик сохранён в этом браузере.';
  } catch {
    $('draft-note').textContent = 'Браузер не смог сохранить черновик. Сохрани ссылку на персонажа.';
  }
  try {
    const url = new URL(location.href);
    if (history.state?.statsExample) {
      url.searchParams.delete('from');
      url.searchParams.delete('try');
    }
    history.replaceState({draft, showDemoBike, draftId}, '', url);
  } catch { /* Local autosave works independently. */ }
  if ($('transfer-set')) $('transfer-set').hidden = false;
  return draft;
}

function openSaved(entry) {
  draftId = entry.id;
  lastStored = entry.raw;
  character = entry.profile;
  character.showDemoBike = entry.record.showDemoBike ?? !character.bike;
  history.replaceState({draft:entry.record.draft, showDemoBike:character.showDemoBike, draftId}, '');
}

function showDrafts(records) {
  const list = $('resume-list');
  list.replaceChildren();
  for (const saved of records) {
    const {nick, bike, gear} = saved.profile;
    const name = nick || bike?.name || 'Мотоциклист';
    const summary = gear.gloves ? labelOf(gear.gloves) : Object.keys(gear).length+' / 5';
    list.add(new Option(name+' · '+summary, saved.id));
  }
  list.value = draftId;
  list.hidden = records.length < 2;
  $('resume-label').textContent = records.length > 1 ? 'Твои черновики' : 'Твой черновик в этом браузере';
  $('resume-panel').hidden = !records.length;
}

function equipMatchingRfx1() {
  const url = new URL(location.href);
  const color = url.searchParams.get('rfx1');
  if (!catalogue.rfx1.tones.includes(color)) return;

  if (url.searchParams.get('try') === 'apex') {
    const side = url.searchParams.get('cuff') === 'under' ? 'under' : 'over';
    for (const key of ['try','cuff','rfx1']) url.searchParams.delete(key);
    history.replaceState(history.state, '', url);
    guideStep = null;
    return {color, side};
  }
  // An incoming fitting must never overwrite an existing saved set, even for the same model.
  // Consume the entry link once so reloading won't undo a later glove change.
  url.searchParams.delete('rfx1');
  history.replaceState(history.state, '', url);
  const previous = character.gear.gloves;
  if (lastStored || (previous && previous.id !== 'rfx1')) {
    // Preserve the original outfit as a separate draft when replacing another pair.
    draftId = crypto.randomUUID();
    lastStored = null;
  }
  character.gear.gloves = {...newGear('rfx1'), color};
  guideStep = null;
  updateDraft();
}

function route() {
  // A hash-only navigation in the old editor does not run the head script again.
  if (location.hash) {
    if (!document.documentElement.dataset.moving) {
      document.documentElement.dataset.moving = 'true';
      location.replace('https://motorpg.github.io/armory/build.html' + location.search + location.hash);
    }
    return;
  }
  ++setFileRequest;
  $('set-file-status').textContent='';
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  fitting=null; bikeFit=null; activeSlot=null; pairFit=null; companionGloves=null;
  let requestedPair, requestedItem;
  guideStep=null; guideDialog=null;
  const hash=location.hash, state=history.state;
  view=Boolean(hash);
  $('route-error').hidden=true;
  $('resume-panel').hidden=true;
  $('draft-note').textContent='';
  lastStored=null;
  draftId=null;
  try {
    const url = new URL(location.href);
    const entryItem = url.searchParams.get('try');
    const fromItem = url.searchParams.get('from');
    if (hash) {
      character=unpack(hash);
    } else if (isKey(catalogue, fromItem) && isKey(catalogue, entryItem) && fromItem !== entryItem) {
      // A shareable comparison starts in its own unsaved outfit.
      character = fresh();
      character.gear[catalogue[fromItem].slot] = newGear(fromItem);
      draftId = crypto.randomUUID();
      requestedItem = entryItem;
      history.replaceState({statsExample:true}, '');
    } else {
      const records=readDrafts();
      if (!guideDismissed && !state?.draft && !records.length) guideStep='bike';
      const entry=state?.draft ? records.find(saved=>saved.id===state.draftId) : records[0];
      if (entry) {
        openSaved(entry);
        $('draft-note').textContent='Черновик сохранён в этом браузере.';
        showDrafts(records);
      } else {
        character=state?.draft ? unpack(state.draft) : fresh();
        if (state?.draft) character.showDemoBike=state.showDemoBike ?? !character.bike;
        draftId=crypto.randomUUID();
      }
      const pairEntry = entryItem === 'apex' && catalogue.rfx1.tones.includes(url.searchParams.get('rfx1'));
      if (entryItem === 'sambia-jacket' || (isKey(catalogue, entryItem) && !pairEntry)) {
        requestedItem = entryItem;
        url.searchParams.delete('try');
        history.replaceState(history.state, '', url);
      } else {
        requestedPair = equipMatchingRfx1();
      }
    }
  } catch {
    character=fresh(); view=false; draftId=crypto.randomUUID();
    $('route-error').textContent='Не удалось прочитать эту ссылку. Попроси автора прислать её целиком или собери своего персонажа.';
    $('route-error').hidden=false;
  }
  renderPage();
  if (requestedPair) openPair(requestedPair.color, requestedPair.side, true);
  if (requestedItem === 'sambia-jacket') chooseSambiaJacket(true);
  else if (requestedItem) openGear(catalogue[requestedItem].slot, requestedItem);
}

function startDraft(profile) {
  history.pushState({draft:pack(profile), showDemoBike:profile.showDemoBike}, '', location.pathname);
  route();
}

function setFilename(profile) {
  const item = profile.gear.gloves || Object.values(profile.gear)[0];
  const label = [profile.nick || profile.bike?.name, item && labelOf(item)].filter(Boolean).join('-');
  const words = label.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-');
  const stem = [...words].slice(0, 52).join('').replace(/^-+|-+$/g, '');
  return (stem ? 'Сет-' + stem : 'Мой-сет') + '.armory.json';
}

// Copy only the visible set, only on the rider's click. The payload stays after #.
function renderTransfer() {
  const box = $('old-drafts');
  if (!box) return;
  box.hidden = view;
  if (view) return;
  let blocked = false;
  try { void localStorage.length; } catch { blocked = true; }
  const saved = readDrafts().length;
  const info = $('transfer-info');
  if (blocked) info.textContent = 'Браузер закрыл доступ к черновикам. Разреши хранение данных и перезагрузи страницу или открой сохранённый файл.';
  else if (!saved && !history.state?.draft) info.textContent = 'В этом браузере на старом сайте нет доступных черновиков. Проверь устройство и браузер, где ты собирал комплект, или открой сохранённый файл.';
  else info.textContent = (saved > 1 ? 'Выбери нужный черновик выше. ' : '') + 'Открой комплект на новом сайте и нажми «Сохранить копию». Оригинал останется в этом браузере.';
  $('transfer-set').hidden = !saved && !history.state?.draft;
}
$('transfer-set')?.addEventListener('click', () => {
  if (view) return;
  const payload = pack(character);
  try { unpack(payload); } catch {
    $('transfer-info').textContent = 'Не удалось подготовить ссылку. Сохрани комплект через «Скачать сет».';
    return;
  }
  location.assign('https://motorpg.github.io/armory/build.html?copy=1' + payload);
});

$('download-set').addEventListener('click', () => {
  const config = {format:setFileFormat, version:1, draft:pack(character)};
  const file = new Blob([JSON.stringify(config, null, 2), '\n'], {type:'application/json'});
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = setFilename(character);
  document.body.append(link);
  link.click();
  link.remove();
  // Keep the object URL alive while the browser starts the download.
  setTimeout(() => URL.revokeObjectURL(url), 30000);
});

$('open-set').addEventListener('click', () => $('set-file').click());
$('set-file').addEventListener('change', async event => {
  const input = event.currentTarget;
  const file = input.files[0];
  input.value = '';
  if (!file || view) return;

  const request = ++setFileRequest;
  const status = $('set-file-status');
  if (file.size > 32 * 1024) {
    status.textContent = 'Файл слишком большой. Выбери сет в формате .armory.json.';
    return;
  }
  let profile;
  try {
    const text = await file.text();
    if (request !== setFileRequest) return;
    const config = JSON.parse(text);
    if (config?.format !== setFileFormat) throw Error('format');
    if (config.version !== 1) {
      status.textContent = 'Эта версия файла Оружейной пока не поддерживается.';
      return;
    }
    if (typeof config.draft !== 'string') throw Error('draft');
    profile = unpack(config.draft);
  } catch {
    if (request === setFileRequest) status.textContent = 'Не удалось прочитать сет. Выбери файл .armory.json, скачанный из Оружейной.';
    return;
  }

  // Keep even an unedited copy from a shared link when opening a different outfit.
  const previous = pack(character);
  if (!lastStored && previous !== pack(fresh())) updateDraft();
  try {
    if (!history.state?.draft) {
      history.replaceState({draft:previous, showDemoBike:character.showDemoBike, draftId}, '');
    }
    startDraft(profile);
  } catch {
    status.textContent = 'Браузер не смог открыть новый черновик.';
    return;
  }
  updateDraft();
  if (lastStored) showDrafts(readDrafts());
  status.textContent = lastStored ? 'Сет открыт как новый черновик.' : 'Сет открыт. Автосохранение в этом браузере недоступно.';
});

$('resume-list').addEventListener('change',()=>{
  const entry=readDrafts().find(saved=>saved.id===$('resume-list').value);
  if (entry) {
    ++setFileRequest;
    $('set-file-status').textContent='';
    openSaved(entry); renderPage();
  }
});
$('resume').addEventListener('click',()=>{
  $('resume-panel').hidden=true;
  document.querySelector('[data-slot="helmet"]').focus();
});
$('new-rider').addEventListener('click',()=>{
  startDraft(fresh());
  $('nick').focus();
});
function showProductPhoto(item) {
  const box = $('product-photo');
  const source = pictureOf(item, true);
  const old = box.querySelector('img');
  const name = labelOf(item) || 'Своя модель';
  $('product-name').textContent = name;
  if (!source) {
    box.replaceChildren(node('p', 'photo-empty', view || item.id !== 'custom' ? 'Фото не добавлено' : 'Можно добавить фото своей вещи ниже.'));
    return;
  }
  if (old?.getAttribute('src') === source.src) return;
  const img = node('img', 'detail-image '+source.style);
  img.alt = item.id === 'custom' ? 'Фото владельца' : name+' · '+colorName(item.color,activeSlot);
  img.referrerPolicy = 'no-referrer';
  img.addEventListener('error', () => {
    img.replaceWith(node('p', 'photo-empty', 'Фото не загрузилось.'));
  }, {once:true});
  img.src = source.src;
  box.replaceChildren(img);
}

// Reuse the published reports so the fitting room and direct card show the same text.
let sambiaReports;
async function showSambiaReports() {
  const box = $('sambia-reviews-body');
  if (box.querySelector('.sambia-jackets')) return;
  const choose = makeLink('Выбрать свою куртку', './build.html?try=sambia-jacket');
  choose.className = 'choose-sambia-jacket';
  const report = makeLink('У меня другая куртка', wristReportUrl({gloves:catalogue.sambia.label}));
  report.target = '_blank'; report.rel = 'noreferrer';
  box.replaceChildren(makeLink(catalogue.sambia.credit, catalogue.sambia.source), document.createElement('br'), choose, document.createElement('br'), report);
  try {
    sambiaReports ??= fetch(catalogue.sambia.source, {cache:'no-cache'}).then(async response => {
      if (!response.ok) throw Error('Card unavailable');
      const template = document.createElement('template');
      template.innerHTML = await response.text();
      const reports = template.content.querySelector('#held-sambia .sambia-jackets');
      if (!reports) throw Error('Reports unavailable');
      return reports;
    });
    const reports = await sambiaReports;
    if (box.querySelector('.sambia-jackets')) return;
    const copy = reports.cloneNode(true);
    box.replaceChildren(copy);
    gearNames.setupJacketReport(copy);
  } catch {
    sambiaReports = null; // Keep the direct links and retry when the card opens again.
  }
}

function chooseSambiaJacket(fromLink) {
  const worn = character.gear.gloves;
  if (worn?.id !== 'sambia') {
    if (fromLink && worn) {
      draftId = crypto.randomUUID();
      lastStored = null;
    }
    character.gear.gloves = newGear('sambia');
    advanceGuide('gear');
    updateDraft();
    renderPage();
  }
  openGear('jacket');
  $('gear-search').hidden = false;
  $('dialog-title').focus({preventScroll:true});
}

$('sambia-reviews').addEventListener('toggle', () => {
  if ($('sambia-reviews').open) showSambiaReports();
});
$('sambia-reviews').addEventListener('click', event => {
  if (view || !event.target.closest('.choose-sambia-jacket') || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  chooseSambiaJacket(false);
});

function notes(item,full) {
  showProductPhoto(item);
  drawSlot(document.querySelector('[data-slot="'+activeSlot+'"]'), activeSlot, item, true);
  const info = catalogue[item.id];
  $('product-note').textContent = info?.note || '';
  $('sambia-reviews').hidden = item.id !== 'sambia';
  if (item.id !== 'sambia') $('sambia-reviews').open = false;
  const box=$('item-notes'); box.replaceChildren();
  if (full) {
    box.append(node('p','',colorName(item.color,activeSlot)));
    if(activeSlot==='gloves' && item.cuff) box.append(node('p','',item.cuff==='long'?'Длинная манжета':'Короткая манжета'));
  }
  if (!full && item.id==='custom' && item.photo) {
    box.append(node('p','','Цвет меняется на персонаже. На фото — исходная расцветка.'));
  }
  if (item.id === 'sambia') {
    box.append(makeLink(...info.photoCredit));
    return;
  }
  if (activeSlot === 'gloves' || activeSlot === 'jacket') {
    const link = makeLink('Рассказать о посадке на запястье', wristReportUrl());
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.id = 'gear-wrist-report';
    box.append(link, document.createElement('br'));
    refreshGearReport(item);
  }
  if(!info?.source) return;
  if (info.review) {
    box.append(makeLink(...info.review), document.createElement('br'));
  }
  if(item.id==='rfx1' && item.color==='black') {
    box.append(makeLink('Фото · TripleClamp Moto','https://tripleclampmoto.eu/products/five-rfx1-leather-gloves'));
    box.append(document.createElement('br'));
  }
  box.append(makeLink(['rfx1','stunt'].includes(item.id) ? info.credit : (info.review ? 'Фото · ' : 'Описание и фото · ')+info.credit,info.source));
}
function fittedGear() {
  const gear = {...character.gear, [activeSlot]:fitting};
  if (companionGloves && activeSlot === 'jacket') gear.gloves = companionGloves.gloves;
  return gear;
}
function renderFitting() {
  const custom=fitting?.id==='custom';
  $('gear-search').hidden=Boolean(character.gear[activeSlot]) && !custom;
  $('custom-name').required=custom; $('custom-name').setCustomValidity('');
  $('custom-name').value=custom ? fitting.name : '';
  $('detail').hidden=!fitting; $('fitting-row').hidden=!fitting; $('wear').parentElement.hidden=!fitting;
  $('length-field').hidden=!custom || activeSlot!=='gloves';
  $('photos').hidden=!custom; $('upload').value='';
  for(const b of $('gear-options').children) b.setAttribute('aria-pressed',String(b.dataset.id===fitting?.id));
  if (!fitting) {
    $('item-notes').replaceChildren();
    renderScene();
    return;
  }
  $('wear').textContent = companionGloves && activeSlot === 'jacket' ? 'Надеть куртку и RFX1' : 'Надеть';
  $('unequip').hidden = character.gear[activeSlot]?.id !== fitting.id;
  $('glove-length').value=fitting.cuff || '';
  setFileFeedback();
  drawColors($('color-options'),availableColors(fitting.id),fitting.color,value=>{
    fitting.color=value;
    for (const button of $('color-options').children) {
      button.setAttribute('aria-pressed',String(button.dataset.color===value));
    }
    notes(fitting,false);
    renderScene();
  },activeSlot);
  notes(fitting,false); renderScene();
}
function setFileFeedback(message) {
  const url=fitting?.photo;
  $('local-photo').hidden=!url; $('remove-photo').hidden=!url;
  if(url) $('local-photo').src=url; else $('local-photo').removeAttribute('src');
  $('file-status').textContent=message ?? (url?'Миниатюра войдёт в ссылку.':'В ссылке сохранится небольшая миниатюра.');
}
const wideFitting = window.matchMedia('(min-width:72rem)');
const gearDialog = $('gear-dialog');
function presentFitting() {
  if (wideFitting.matches) gearDialog.show();
  else gearDialog.showModal();
}
wideFitting.addEventListener('change', () => {
  if (!gearDialog.open) return;
  gearDialog.close();
  presentFitting();
  renderScene();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !view && !$('share-panel').hidden) {
    // Let the topmost share panel handle Escape without cancelling the fitting behind it.
    if (!$('share-panel').showPopover) {
      hideShare();
      $('finish').focus({preventScroll:true});
      return;
    }
    if ($('share-panel').matches(':popover-open')) return;
  }
  if (event.key === 'Escape' && wideFitting.matches && gearDialog.open && !document.querySelector('dialog:modal')) {
    event.preventDefault();
    gearDialog.close();
  }
});

let rackOpener = null;
function selectFitting(id) {
  if (fitting?.id===id) return;
  if (fitting?.id==='custom') customDraft={...fitting};
  photoJob++; $('wear').disabled=false;
  const current=character.gear[activeSlot];
  fitting=id==='custom' ? {...customDraft} : (current?.id===id ? {...current} : newGear(id));
  renderFitting();
}
function openGear(slot, itemId = null, rackKey = null) {
  if (gearDialog.open && slot===activeSlot && (!itemId || itemId===fitting?.id)) return;
  if (gearDialog.open && activeSlot !== slot) {
    drawSlot(document.querySelector('[data-slot="'+activeSlot+'"]'), activeSlot, character.gear[activeSlot]);
  }
  ++photoJob;
  $('wear').disabled=false;
  if (slot !== 'jacket') companionGloves = null;
  activeSlot=slot;
  rackOpener=rackKey;
  $('sambia-reviews').open=false;
  const current=character.gear[slot];
  $('dialog-title').textContent=parts[slot];
  $('gear-question').textContent=gearQuestions[slot];
  $('gear-options').replaceChildren(); $('model-choices').hidden=view;
  $('fitting-row').hidden=view; $('wear').parentElement.hidden=view;
  const starter = character.avatar !== 'classic';
  $('fitting-model').setAttribute('href', starter ? '#starter-doll' : '#mannequin');
  $('fitting-preview').setAttribute('viewBox',starter ? starterCloseups[slot] : {helmet:'136 0 112 112',jacket:'53 90 236 220',gloves:'76 276 84 113',boots:'47 600 93 139',pants:'58 278 215 344'}[slot]);
  $('unequip').hidden=!current;
  if(view){
    $('gear-search').hidden=true; $('length-field').hidden=true; $('photos').hidden=true; $('detail').hidden=false; notes(current,true);
    renderScene();
  } else {
    const ids=bySlot(slot);
    fitting=itemId && current?.id!==itemId ? newGear(itemId) : (current ? {...current} : null);
    customDraft=current?.id==='custom'?{...current}:newGear('custom');
    if (current) ids.push('custom');
    for(const id of ids){
      const custom=id==='custom';
      const b=makeButton('','option',()=>{
        selectFitting(id);
        if(custom) $('custom-name').focus();
        else if (!wideFitting.matches) $('product-name').focus();
      });
      b.dataset.id=id;
      if(!custom) b.append(picture(slot,newGear(id)));
      b.append(document.createTextNode(custom?'Найти или добавить модель':catalogue[id].label));
      $('gear-options').append(b);
    }
    renderFitting();
  }
  if (!gearDialog.open) presentFitting();
  gearDialog.scrollTop=0;
  if (wideFitting.matches) {
    $('dialog-title').focus({preventScroll:true});
    const top=gearDialog.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * .65) gearDialog.scrollIntoView({block:'start'});
  }
}
function applyFitting() {
  if ($('wear').disabled) {
    $('file-status').textContent='Дождись загрузки фото.';
    return false;
  }
  if(fitting.id==='custom'){
    fitting.name=clean($('custom-name').value,64);
    if(!fitting.name){ $('custom-name').setCustomValidity('Укажи марку или модель.'); $('custom-name').reportValidity(); return false; }
  }
  if (companionGloves?.fromLink) preserveOutfitBeforePair(companionGloves.gloves, fitting);
  character.gear = fittedGear();
  advanceGuide('gear');
  return true;
}
$('gear-form').addEventListener('submit',event=>{
  event.preventDefault(); if(view || !fitting || !applyFitting()) return;
  updateDraft(); gearDialog.close();
});
$('custom-name').addEventListener('input',()=>{
  const input=$('custom-name');
  input.setCustomValidity('');
  if (view || !activeSlot) return;
  hideShare();
  if (fitting?.id!=='custom') {
    customDraft.name=input.value;
    selectFitting('custom');
  }
  fitting.name=input.value;
  const label=fitting.name.trim() || 'Своя модель';
  $('product-name').textContent=label;
  refreshGearReport(fitting);
  updateRiderStats(fittedGear());
  document.querySelector('[data-slot="'+activeSlot+'"] .lines small').textContent=label;
});
$('glove-length').addEventListener('change',()=>{ fitting.cuff=$('glove-length').value || null; renderScene(); });
$('unequip').addEventListener('click',()=>{ delete character.gear[activeSlot]; updateDraft(); $('gear-dialog').close(); });
gearDialog.addEventListener('close',()=>{
  if (gearDialog.open) return;
  const sharedDraft=gearDialog.returnValue;
  gearDialog.returnValue='';
  const closedSlot=activeSlot; photoJob++; companionGloves=null; fitting=null; activeSlot=null; $('wear').disabled=false; $('custom-name').setCustomValidity(''); renderPage();
  const opener = rackOpener ? document.querySelector('[data-item="'+rackOpener+'"]') : null;
  rackOpener = null;
  if (sharedDraft && closedSlot && !view) {
    guideDialog=null;
    showSharePanel(sharedDraft);
    return;
  }
  if(closedSlot && !$('bike-dialog').open) (opener || document.querySelector('[data-slot="'+closedSlot+'"]'))?.focus({preventScroll:true});
  returnToGuide('gear');
});

// Fit even a camera photo into a shareable URL. Drawing it on a canvas also strips camera metadata.
function compactWebp(url) {
  // Opaque canvas output only needs the VP8 chunk. Some browsers add a sizable ICC profile.
  const data=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0));
  const view=new DataView(data.buffer);
  for(let i=12;i+8<=data.length;){
    const size=view.getUint32(i+4,true);
    const end=i+8+size+(size%2);
    if(end>data.length) break;
    if(String.fromCharCode(...data.slice(i,i+4))==='VP8 '){
      const out=new Uint8Array(12+end-i);
      out.set(data.slice(0,12)); out.set(data.slice(i,end),12);
      new DataView(out.buffer).setUint32(4,out.length-8,true);
      return 'data:image/webp;base64,'+btoa(String.fromCharCode(...out));
    }
    i=end;
  }
  return url;
}
async function thumbnail(file) {
  const url=URL.createObjectURL(file);
  try{
    const img=new Image(); img.src=url; await img.decode();
    const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
    for(const size of [76,64,52,44,36,28,20]){
      const scale=Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight));
      canvas.width=Math.max(1,Math.round(img.naturalWidth*scale)); canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      ctx.fillStyle='#eff0e9'; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.drawImage(img,0,0,canvas.width,canvas.height);
      let result=canvas.toDataURL('image/webp',.55);
      const webp=result.startsWith('data:image/webp;');
      result=webp?compactWebp(result):canvas.toDataURL('image/jpeg',.4);
      if(result.split(',')[1].length<=(webp?800:1500)) return result;
    }
    throw Error('size');
  } finally { URL.revokeObjectURL(url); }
}
$('upload').addEventListener('change',async()=>{
  const file=$('upload').files[0]; if(!file) return;
  const job=++photoJob; $('wear').disabled=true; setFileFeedback('Уменьшаем фото…');
  try{
    const mini=await thumbnail(file);
    if(job===photoJob){ fitting.photo=mini; setFileFeedback(); notes(fitting,false); }
  } catch {
    if(job===photoJob) setFileFeedback('Не удалось открыть фото. Попробуй JPG, PNG или WebP.');
  } finally { if(job===photoJob) $('wear').disabled=false; }
});
$('remove-photo').addEventListener('click',()=>{ ++photoJob; $('wear').disabled=false; fitting.photo=''; $('upload').value=''; setFileFeedback(); notes(fitting,false); });

// Only these three fields are sent to the feedback form when the rider follows its link.
function wristReportUrl(note = {}) {
  const url = new URL('https://forms.yandex.ru/u/6b190ac91f1eb5044a99f464/');
  const fields = {gloves:'answer_short_text_9008996058032504', jacket:'answer_short_text_9008996058054140', text:'answer_short_text_9008996058085208'};
  for (const [field, parameter] of Object.entries(fields)) {
    if (note[field]) url.searchParams.set(parameter, note[field]);
  }
  return url.href;
}

function wristModels(gear) {
  return {gloves:gear.gloves ? labelOf(gear.gloves) : '', jacket:gear.jacket ? labelOf(gear.jacket) : ''};
}

function refreshGearReport(item) {
  const link = $('gear-wrist-report');
  if (!link) return;
  const gear = {...character.gear, [activeSlot]:item};
  if (companionGloves && activeSlot === 'jacket') gear.gloves = companionGloves.gloves;
  link.href = wristReportUrl(wristModels(gear));
}

function renderWristNote() {
  const note = character.wrist;
  const saved = Boolean(note);
  $('wrist-saved').hidden = !saved;
  $('wrist-prompt').hidden = saved || view;
  $('wrist-models').textContent = saved ? note.gloves+' × '+note.jacket : '';
  $('wrist-text').textContent = note?.text || '';
  $('wrist-edit').textContent = saved ? 'Изменить заметку' : 'Записать свой опыт';
  $('wrist-near').hidden = view || !character.gear.gloves;
  $('wrist-submit').textContent = view || !saved ? 'Рассказать о своей паре' : 'Отправить отзыв Вадиму';
  $('wrist-submit').href = wristReportUrl(view ? {} : note || wristModels(character.gear));
}

gearNames.attach($('custom-name'), $('custom-brands'), () => activeSlot, id => {
  selectFitting(id);
  $('product-name').focus();
});
for (const slot of ['gloves','jacket']) {
  const list = $('wrist-'+(slot === 'gloves' ? 'glove' : slot)+'-models');
  gearNames.attach($('wrist-'+slot), list, () => slot);
}
function editWrist() {
  if (view) return;
  const note = character.wrist || wristModels(character.gear);
  $('wrist-gloves').value = note.gloves;
  $('wrist-jacket').value = note.jacket;
  $('wrist-observation').value = note.text || '';
  $('wrist-remove').hidden = !character.wrist;
  for (const field of $('wrist-form').querySelectorAll('[required]')) field.setCustomValidity('');
  $('wrist-dialog').showModal();
}
$('wrist-edit').addEventListener('click', editWrist);
$('wrist-near').addEventListener('click', editWrist);
$('wrist-form').addEventListener('input', event => event.target.setCustomValidity(''));
$('wrist-form').addEventListener('submit', event => {
  event.preventDefault();
  if (view) return;
  const fields = ['wrist-gloves','wrist-jacket','wrist-observation'].map($);
  for (const field of fields) {
    if (!field.value.trim()) {
      field.setCustomValidity('Заполни это поле.');
      field.reportValidity();
      return;
    }
  }
  const [gloves, jacket, text] = fields.map(field=>field.value.trim());
  character.wrist = {gloves, jacket, text};
  updateDraft();
  $('wrist-dialog').close();
  renderPage();
  $('wrist-models').focus();
});
$('wrist-remove').addEventListener('click', () => {
  if (view) return;
  delete character.wrist;
  updateDraft();
  $('wrist-dialog').close();
  renderPage();
  $('wrist-edit').focus();
});

function openPair(color, side, fromLink = false) {
  if (gearDialog.open) gearDialog.close();
  pairFit = {fromLink, gear:{
    gloves:{...newGear('rfx1'), color},
    jacket:{...newGear('apex'), cuffSide:side}
  }};
  $('pair-wear').hidden = view;
  $('pair-remix').hidden = !view;
  $('pair-custom').hidden = view;
  renderPair();
  $('pair-dialog').showModal();
}

function renderPair() {
  const {gloves, jacket} = pairFit.gear;
  const side = cuffSide(jacket);
  $('pair-art').dataset.color = gloves.color;
  $('pair-art').dataset.side = side;
  $('pair-art-title').textContent = 'Схема: '+(side === 'over' ? 'край перчатки поверх рукава' : 'рукав закрывает манжету перчатки');
  $('pair-description').textContent = side === 'over' ? 'Схема · край перчатки закрывает рукав.'
    : 'Схема · край рукава закрывает манжету. Посадку стоит проверить на своей куртке.';
  for (const radio of $('pair-switch').querySelectorAll('input')) radio.checked = radio.value === side;
  $('pair-remix').href = pairLink(pairFit.gear);
  $('pair-report').href = wristReportUrl(wristModels(pairFit.gear));
  renderScene();
}

$('pair-switch').addEventListener('change', event => {
  if (!pairFit) return;
  pairFit.gear.jacket.cuffSide = event.target.value;
  renderPair();
});
function preserveOutfitBeforePair(nextGloves, nextJacket) {
  const {gloves, jacket} = character.gear;
  if ((gloves && (gloves.id !== nextGloves.id || gloves.color !== nextGloves.color)) ||
      (jacket && (jacket.id !== nextJacket.id || cuffSide(jacket) !== cuffSide(nextJacket) || jacket.name !== nextJacket.name))) {
    draftId = crypto.randomUUID();
    lastStored = null;
  }
}
$('pair-wear').addEventListener('click', () => {
  if (view || !pairFit) return;
  if (pairFit.fromLink) preserveOutfitBeforePair(pairFit.gear.gloves, pairFit.gear.jacket);
  Object.assign(character.gear, pairFit.gear);
  updateDraft();
  advanceGuide('gear');
  $('pair-dialog').close();
});
$('pair-custom').addEventListener('click', () => {
  if (view || !pairFit) return;
  $('pair-dialog').close('custom');
});
$('pair-dialog').addEventListener('close', () => {
  if ($('pair-dialog').open || !pairFit) return;
  const custom = $('pair-dialog').returnValue === 'custom';
  $('pair-dialog').returnValue = '';
  if (custom && !view) companionGloves = {gloves:pairFit.gear.gloves, fromLink:pairFit.fromLink};
  pairFit = null;
  renderPage();
  if (custom && !view) openGear('jacket','custom');
  else (document.querySelector('.pair-invite') || document.querySelector('[data-slot="gloves"]'))?.focus({preventScroll:true});
});

function bikeColors() {
  drawColors($('bike-colors'),paints,bikeFit.color,value=>{bikeFit.color=value; bikeColors(); renderScene();});
}
$('choose-bike').addEventListener('click',()=>{
  if (gearDialog.open) gearDialog.close();
  bikeFit={...(character.bike || (character.showDemoBike ? demoBike : {name:'',type:'road',color:'red'}))};
  $('bike-input').value=bikeFit.name; $('bike-type').value=bikeFit.type; $('no-bike').hidden=!character.bike && !character.showDemoBike;
  bikeColors(); renderScene(); $('bike-dialog').showModal();
});
$('bike-input').addEventListener('input',()=>{
  bikeFit.name=$('bike-input').value;
  const suggested={'Honda CBF600SA':'road','Triumph Speed Triple 1050 R':'road','Yamaha Ténéré 700':'adventure','Kawasaki Ninja 650':'sport'};
  if(isKey(suggested,bikeFit.name)) $('bike-type').value=bikeFit.type=suggested[bikeFit.name];
  renderScene();
});
$('bike-type').addEventListener('change',()=>{bikeFit.type=$('bike-type').value; renderScene();});
$('bike-form').addEventListener('submit',e=>{
  e.preventDefault(); bikeFit.name=clean($('bike-input').value,72);
  if (isTriumph(bikeFit)) bikeFit.type='road';
  character.bike={...bikeFit}; character.showDemoBike=false; updateDraft(); advanceGuide('bike'); $('bike-dialog').close();
});
$('no-bike').addEventListener('click',()=>{character.bike=null; character.showDemoBike=false; updateDraft(); advanceGuide('bike'); $('bike-dialog').close();});
$('bike-dialog').addEventListener('close',()=>{bikeFit=null; renderPage(); returnToGuide('bike');});
for(const button of document.querySelectorAll('.dismiss')) button.addEventListener('click',()=>button.closest('dialog').close());
$('avatar-choice').addEventListener('change', event => {
  character.avatar = event.target.value;
  updateDraft();
  renderPage();
});
$('nick').addEventListener('input',()=>{character.nick=clean($('nick').value,40); updateDraft(); renderScene();});
function hideShare() {
  const panel=$('share-panel');
  if (panel.hidden || !panel.classList.contains('share-flyout')) return;
  panel.hidePopover?.();
  panel.hidden=true;
}

async function copyShareLink(manual) {
  const input=$('share-url');
  const url=input.value;
  let copied=false;
  try {
    await navigator.clipboard.writeText(url);
    copied=true;
  } catch {
    if (manual && input.value===url && !$('share-panel').hidden) {
      input.focus({preventScroll:true});
      input.select();
      input.setSelectionRange(0,url.length);
      try { copied=document.execCommand('copy'); } catch { /* The selected URL can be copied manually. */ }
    }
  }
  if (input.value!==url) return;
  $('share-status').textContent=copied ? 'Ссылка скопирована.' :
    (manual ? 'Ссылка выделена. Скопируй её через меню браузера.' : 'Ссылка готова. Её можно скопировать из поля.');
}

function showSharePanel(draft) {
  const url=new URL('https://motorpg.github.io/armory/build.html');
  url.hash=draft;
  $('share-url').value=url.href;
  $('open-card').href=url.href;
  $('share-status').textContent='Ссылка готова.';
  const panel=$('share-panel');
  panel.hidden=false;
  panel.showPopover?.();
  $('copy').focus({preventScroll:true});
  copyShareLink(false);
}
function shareCharacter() {
  if (view) return;
  if (gearDialog.open && fitting && !applyFitting()) return;
  if (guideStep) rememberGuide();
  const draft=updateDraft();
  if (gearDialog.open) {
    // Open the link panel after the fitting dialog has finished closing.
    gearDialog.close(draft);
  } else {
    showSharePanel(draft);
  }
}
$('finish').addEventListener('click',shareCharacter);
$('share-fitting').addEventListener('click',shareCharacter);
$('dismiss-share').addEventListener('click',()=>{
  hideShare();
  $('finish').focus({preventScroll:true});
});
$('edit-copy').addEventListener('click',()=>{
  startDraft(character);
  window.scrollTo(0,0);
});
$('copy').addEventListener('click',()=>copyShareLink(true));
$('native-share').addEventListener('click',async()=>{
  try{await navigator.share({title:'Оружейная · '+(character.nick||'Мотоциклист'),url:$('share-url').value});}
  catch(error){if(error.name!=='AbortError') $('share-status').textContent='Можно отправить ссылку через «Скопировать ссылку».';}
});
$('catalogue').open = window.matchMedia('(min-width:52rem)').matches;
window.addEventListener('popstate',route);
window.addEventListener('hashchange',route);
if (!document.documentElement.dataset.moving) route();
