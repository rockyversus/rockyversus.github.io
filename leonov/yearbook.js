/* Reader-only archive. Static years share the same engine as the video search.
   URLs contain navigation values only. Free-form queries stay in the tab. */
'use strict';
const SchoolShelf = (() => {
  const skills = {
    turnback:'Разворот в тесном месте', slow:'Езда на малой скорости',
    slalom:'Змейка и слалом', eight:'Восьмёрка', balance:'Равновесие',
    clutch:'Сцепление и старт', front:'Передний тормоз', rear:'Задний тормоз',
    brake:'Торможение', counter:'Контрруление', gaze:'Взгляд',
    turn:'Прохождение поворота', lean:'Наклон', line:'Траектория',
    body:'Положение тела', grip:'Хват руля', feet:'Положение ног', knee:'Работа коленями',
    throttle:'Работа газом', shift:'Переключение передач', timing:'Разгон и замедление',
    passenger:'Езда с пассажиром', lane:'Смена ряда', wet:'Мокрая дорога',
    self:'Саморуление', gymkhana:'Мотоджимхана', country:'За городом', seat:'Посадка',
    sides:'Перекладка', wall:'Упражнения у стены', beam:'Езда по доске',
    review:'Разбор езды', other:'Остальные материалы'
  };
  const formats={video:'Видео',photo:'Фото',text:'Текст',document:'Документ',poll:'Опрос',unknown:'Публикация'};
  const months=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  const sections={
    practice:'Упражнения',slow:'Баланс и медленная езда',turns:'Повороты и развороты',
    control:'Газ, тормоза и сцепление',study:'Посадка и техника управления',
    review:'Разборы и ошибки',japan:'Японская школа',road:'Город и поездки',
    training:'Занятия и тренировки',sport:'Соревнования и заезды',
    bikes:'Мотоциклы и тесты',notice:'Школа и объявления'
  };
  // First specific subject wins. Preserve editorial placements in the guide
  // unless a more specific new section applies. Never use the date as a clue.
  const slow=/баланс|равновеси|иппонбас|слоу райд|slow ride|track stand|медленн(?:ая езд|о езд)|ездить медленно|узкую полос|мал(?:ой|ых) скорост|низк(?:ой|их) скорост/iu;
  const sport=/соревнован|джимхан|мотородео|мото-родео|кубк|чемпионат|заезд на время|заезд|дисквал|в зачет|класса обошел|инструкторов всех мотошкол обогнал|olc|первое место|подиум|онлайн челлендж|дрифт|спортсмен/iu;
  const japan=/японский экзамен|ёсидой|японск(?:ая|ую|им|ой|ие|их|ого) (?:школ|метод|инструктор|опыт|техн|баз|экзамен|движен|основ|офицер|механи|военн|программ)|ёсида|ёсиды|yoshida|в японии|по-японски|японская база/iu;
  const tests=[
    ['notice',/открыва[ею].*сезон|открываю запись|записыва|приходите учиться|у меня можно отучит|на категорию а|будет тренировка|стартует .*групп|онлайн курс есть|есть онлайн курс|где учиться после школы|доступные образовательные|есть (?:два )?(?:слот|мест)|старт первых сессий|срок действия|важная информация|скоро будет доступен|есть возможность позаниматься|учебного сезона|про обучение|мотокэмп|мото.кэмп|sale\b/iu],
    ['study',/лин вис|lean with|lean out/iu],
    ['review',/разбор|ошибк|проверка знаний|почему .*не получает|сравнива|разница в радиусе|разница между/iu],
    ['slow',slow],
    ['practice',/упражнени|слалом|slalom|змейк|восьм[её]рк|gp ?8\b|каб[эеа] ат[эе]|[lл]-[а-яё]*\s*трасс|конусы каждые|step work|у стены|упор в стен/iu],
    ['sport',sport],
    ['road',/в городе|в город[ау]|в городск|на дорогах|развязк|на светофор|таксист|поездк|выезды с парков|на выделенку|до гибдд|выезд со двора|жд переезд|крылатских холмах|путешеств|водопад|автотрассе|по пути на|водохранилище|разметка|знак 1\.26|дагестан|кавказ|ущелье|за городом|гумбаши|красивая дорога|как доехать|варшавка|таганка|приморский край|севастопол/iu],
    ['control',/тормо(?:ж|з)|сцеплени|переключени[ея] передач|^остановк|про остановк|ускорени|работ[аы] газом|тело с газом|при остановках|^\d-\d передач|^передачи|газ в связк|рукоятк.{1,2} газа|на рычагах|газом|на холостом ходу|тайминг. открыти|газу|[ .]газ[.,\s]/iu],
    ['turns',/поворачива|разворачива|развернуть|поворот|разворот|повернуть|u.turn|паттерн|[abа][- ]pat|траектори[ияю]|^овал|шпильку|меняем направлен/iu],
    ['study',/контрр+ул|саморул|самостоятельно(?:го|е|м) (?:управлени|рулени|рулевое)|стартовать|расслабленные руки|нижняя часть тела|тайминг|раскачк|двойной ввод|биомеханик|посадк[ауеи]|положение (?:тела|рук|в сиденье)|^руление|ос(?:ь|ью|и) вращ|методологи|контрсвес|синхронизаци|закон ньютона|учим тело|наклон|нижн[ею][йю] част|self.?steer|перекладк|пассажир|ввод энергии|подножк|импульсное управлени|реактивн|силу геометри|^вес спереди/iu],
    ['japan',japan],
    ['bikes',/тест.?(?:райд|драйв)|резин[ауыeе]|обкатываю|^пробую dominar|затестил|тестить|клиренс|манометр|michelin|мишлен|^день bmw|^sr4 |yamaha( |$)|на hd |z400|на m109r|трейсер|на фазере|на спортстер|на спорт глайд|на xj900|на sfv650|800gs|на хорнете|на гусе|на бмв|^чем новее бмв|на мультистрад|^доказательство того, что харлей|типичный владелец|^фазер |^xsr900|^xv 1700|^ducati|подвеск[аиу]|россо 4|первый тест|протестироват|протестировал|тестирую|^hd |^road 6|подставки|сликов|(?:^| )шин[ыау]|suzuki |двигател|^хонда |^хаябуса|^midnight star|^fz6 /iu],
    ['training',/тренир|треним|тренит|тренил|картодром|занятий|занятия|по курсу|весь курс|учимся ездить|синхронимся|учени[кц]|занимаемся|сессия на питбайке|раскатк|изучаем трассу|проход трассы|трассу изучили|разминаются|занимались|занятий|занятии|training sessions|на занятиях|^площадка|на площадке|вечерняя групповая|раскатался|конец занятия|начало занятия|групповая трениров/iu]
  ];
  function videoSection(caption,original=''){
    if(original){
      if(original==='training'&&/паттерн|поворот|разворот/iu.test(caption)&&!sport.test(caption))return 'turns';
      if(original==='training'&&/японский (?:экзамен|инструктор)/iu.test(caption))return 'japan';
      if(['study','practice','training'].includes(original)&&slow.test(caption))return 'slow';
      if(original==='training'&&sport.test(caption))return 'sport';
      if(['study','training'].includes(original)&&japan.test(caption))return 'japan';
      return original;
    }
    return tests.find(([,re])=>re.test(caption))?.[0]||'';
  }
  // Editorial placement for this edition of the public index. Use the linked
  // post, not its position in the PDF or the first item of its video album.
  const guideSections=new Map(Object.entries({
    practice:[13,20,57,60,61,62,75,76,128,129,533,570,668,714,742,800,860,864,865,914,920,931,960,964,969,970,996,1010,1087,1131,1284,1286,1291,1306,1308,1333,1449,1504,1513,1518,1522,1533,1547,1559],
    study:[332,370,395,627,648,681,753,761,768,794,803,830,834,845,862,866,927,937,938,977,1009,1011,1082,1105,1137,1138,1265,1275,1282,1404,1437,1440,1479,1497,1498,1528,1545,1563,1606],
    review:[313,316,317,343,362,373,734,783,843,844,929,939,1447,1470,1511,1586,1587,1593,1601,1605],
    turns:[48,156,401,405,524,588,678,812,818,840,976,1031,1049,1052,1065,1086,1125,1141,1142,1164,1233,1237,1242,1245,1259,1277,1405,1411,1443,1450,1456,1471,1472,1503,1532,1598,1607],
    control:[90,102,103,375,400,534,759,763,863,882,896,904,917,933,941,973,1012,1274,1408,1445,1466,1576],
    road:[22,81,94,124,315,344,348,394,924,942,952,956,1153,1218,1219,1229,1326,1430,1495],
    training:[11,24,32,46,50,100,116,123,138,164,166,179,302,312,320,364,378,383,409,421,451,508,555,602,622,698,810,821,858,910,971,984,994,1018,1042,1098,1117,1134,1158,1171,1172,1179,1292,1301,1325,1329,1414,1542,1604],
    bikes:[33,47,51,64,79,98,117,177,311,392,598,816,932,974,975,987,997,1017,1059,1074,1136,1165,1235,1236,1266,1280,1304,1313,1409,1438],
    notice:[3,151,795,867,985,1014]
  }).flatMap(([name,ids])=>ids.map(id=>[id,name])));
  const formatChoices={video:'С видео',nonvideo:'Без видео',photo:'Фото',text:'Текст',document:'Документ',poll:'Опрос',unknown:'Формат не указан'};
  const matchesFormat=(r,f)=>!f||(f==='nonvideo'?r.kind!=='video'&&r.kind!=='unknown':r.kind===f);
  const missingTitle=r=>!r.doc?.auto&&r.label.startsWith(formats[r.kind]+' от ');
  const withoutSection=r=>missingTitle(r)?'Нет описания':'Тема неясна по подписи';
  const sections26={...sections,technique:sections.study};
  const legacy26={all:'Все публикации',video:'С видео',nonvideo:'Без видео',study:'Учебные материалы',practice:'Упражнения',notice:'Объявления'};
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date=s=>s.split('-').reverse().join('.');
  const link=n=>'https://t.me/F_L_R_S_80/'+Number(n);
  const attrs='target="_blank" rel="noopener noreferrer"';
  const yearTest=/^20[2-9]\d$/;
  const cmp=(a,b)=>b.day.localeCompare(a.day)||b.id-a.id;
  const decl=(n,a,b,c)=>n+' '+(n%100>=11&&n%100<=14?c:n%10===1?a:n%10>=2&&n%10<=4?b:c);
  const publicationCount=n=>decl(n,'публикация','публикации','публикаций');
  const section = (r,k) => k==='all'||k==='videos'||(k==='video'?r.kind==='video':k==='nonvideo'?r.kind!=='video':k==='study'?r.category==='study'||r.category==='practice':k===r.category);
  const keyFor=r=>Object.keys(skills).filter(k=>r.tags.has(k));
  const inTopic=(r,t)=>!t||(t==='other'?!keyFor(r).length:r.tags.has(t));
  function options(label,key,items,value){
    return '<label class="edition-choice"><span class="visually-hidden">'+esc(label)+'</span><select data-key="'+key+'" aria-label="'+esc(label)+'">'+items.map(([k,l])=>
      '<option value="'+esc(k)+'"'+(String(value)===String(k)?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>';
  }
  function build(engine,api,data) {
    function row(ids,day,kind,category,caption){
      const id=ids[0], doc=engine.byId.get(id);
      const title=doc?.label && doc.label!=='Без подписи' ? doc.label : caption;
      const tags=doc?.skills?.size ? doc.skills : api.tags(api.norm(title||''));
      const label=title || (formats[kind]+' от '+date(day)+(kind==='video'?' без описания':''));
      return {id,ids,day,doc,kind,category,label,tags,restriction:!!doc?.restriction};
    }
    const annual=data.entries.map(([ids,d,kind,group,caption])=>row(ids,'2026-'+d,kind,group,caption));
    const years={2026:annual};
    for(const y of ['2024','2025'])years[y]=engine.archive.filter(d=>d.day.startsWith(y))
      .map(d=>row([d.id,...d.ids.filter(n=>n!==d.id)],d.day,'video',y==='2025'?videoSection(d.label):'','')).sort(cmp);
    // Keep the old classification for bookmarks, separate from the thematic view.
    // Join by all album members, retaining the curated entries.
    const known=new Set(annual.flatMap(r=>r.ids));
    function append(ids,day,kind,label){
      const year=day.slice(0,4);
      if(year<'2026'||ids.some(id=>known.has(id)))return;
      const item=row(ids,day,kind,'',label);
      (years[year]??=[]).push(item);
      ids.forEach(id=>known.add(id));
    }
    for(const d of engine.archive)append([...new Set([d.id,...d.ids])],d.day,'video',d.label);
    for(const [id,day,kind,label] of engine.data.notes||[])append([id],day,kind,label);
    const grouped={};
    for(const [year,items] of Object.entries(years)){
      if(year<'2026')continue;
      items.sort(cmp);
      grouped[year]=items.map(r=>({...r,category:videoSection(r.label)}));
    }
    const contents26=grouped[2026];
    const recent=Object.keys(grouped).flatMap(y=>years[y]);
    const byNumber=new Map(recent.flatMap(r=>r.ids.map(i=>[i,r])));
    const guide=data.author.map(([id,label,page,skill,paid],i)=>({id,label,page,skill,paid,seq:i+1}));
    // Merge only for the section view. Do not change year counts, search or the author's order.
    const catalogue=new Map(years[2025].map(r=>[r.id,r]));
    for(const e of guide){
      const d=engine.byId.get(e.id);
      const id=d?.day?d.id:e.id;
      const item=catalogue.get(id);
      if(item?.linkId)continue; // Alternate names remain in the original guide.
      const r=item||(d?.day?row([id,...d.ids.filter(n=>n!==id)],d.day,'video','',''):row([id],'','unknown','',e.label));
      const tags=new Set(r.tags);
      if(e.skill!=='other')tags.add(e.skill);
      catalogue.set(id,{...r,tags,category:videoSection(e.label,guideSections.get(e.id)),
        label:e.label,linkId:e.id,paid:!!e.paid,restriction:r.restriction||!!e.paid});
    }
    const contents25=[...catalogue.values()].filter(r=>r.category)
      .sort((a,b)=>Number(!!b.linkId)-Number(!!a.linkId)||cmp(a,b));
    // Editorial entry points, using titles and access flags from the public index.
    const starts={
      2026:data.starter.map(([id,title])=>[byNumber.get(id),title]),
      2025:[840,939,996].map(id=>years[2025].find(r=>r.id===id))
        .filter(r=>r&&!r.restriction&&!guide.some(e=>e.id===r.id&&e.paid)).map(r=>[r,r.label])
    };
    const extras=recent.filter(r=>!r.doc&&!r.restriction);
    const supplemental=r=>({id:r.id,guideId:r.id,day:r.day,format:r.kind==='video'?'video':formats[r.kind],ids:r.ids,durations:[],label:r.label});
    // Include the approved non-video titles without changing the order of video hits.
    function search(input){
      const q=api.norm(input);
      if(yearTest.test(input.trim())&&years[q])return years[q].map(r=>r.doc||supplemental(r));
      const hit=engine.search(input);
      const number=input.trim().match(/^(?:(?:пост|номер|видео)\s*|№\s*|#)?(\d+)$/i);
      if(number&&q!=='8'){
        const r=byNumber.get(+number[1]);
        if(!r)return hit;
        if(hit.length)return hit.map(d=>({...d,linkId:+number[1]}));
        return [{...supplemental(r),linkId:+number[1],addedByTitle:false}];
      }
      const dateQuery=/^20\d\d \d\d( \d\d)?$/.test(q);
      const noFilm=/без (видео|ролика)/.test(q);
      const parts=q.replace(/без (?:видео|ролика)/,'').split(' ').filter(x=>x.length>=4);
      const add=extras.filter(r=>{
        if(dateQuery)return r.day.startsWith(q.replaceAll(' ','-'));
        if(noFilm&&r.kind==='video')return false;
        if(noFilm&&!parts.length)return true;
        if(q.length<4)return false;
        const title=api.norm(r.label);
        return title.includes(q) || (parts.length>=2 && parts.every(x=>title.includes(x)));
      }).map(r=>({...supplemental(r),addedByTitle:!dateQuery&&!noFilm}));
      if(noFilm)return add;
      return dateQuery?hit.concat(add).sort(cmp):hit.concat(add);
    }
    return {years,grouped,byNumber,guide,contents25,contents26,starts,search};
  }
  function mount({input,results,api,onBrowse,onFilter}){
    if(typeof schoolShelfData==='undefined')return null;
    const $=id=>document.getElementById(id),shelf=$('shelf'),edition=$('edition'),tabs=$('volumes'),classic=$('classic');
    if(!shelf||!edition||!classic)return null;
    const scope=document.createElement('div');
    scope.className='result-years';scope.setAttribute('role','group');scope.setAttribute('aria-label','Поиск по году публикации');
    results.querySelector('.topline').after(scope);
    const all=$('all');
    const steps=10;
    let lib,engine,state,query='',filter='',focusAfter=false,lastYear='2026',lastHash='';
    const scopes=['','2026','2025','2024'];
    const banner=$('search-span');
    // A year in the table of contents never limits the search. Only a results filter does.
    function showSpan(year=''){
      if(!banner||!lib)return;
      const label=year?'Результаты за':'Поиск по всем годам';
      const dates=year?year+' год':scopes.slice(1).reverse().join(' · ');
      if(banner.lastElementChild.textContent!==dates){
        banner.firstElementChild.textContent=label;
        banner.lastElementChild.textContent=dates;
      }
      banner.hidden=false;
    }
    // Keep the chosen lesson in view on rotation, unless the reader has scrolled away.
    const viewport=document.defaultView;
    let selectedLesson=null, width=viewport?.innerWidth;
    const inView=el=>{
      const top=el.getBoundingClientRect().top;
      return top>=0&&top<viewport.innerHeight-24;
    };
    edition.addEventListener('focusin',e=>{
      selectedLesson=e.target.closest('.book-list li')?.querySelector('a')||null;
    });
    viewport?.addEventListener('scroll',()=>{
      if(selectedLesson&&viewport.innerWidth===width&&!inView(selectedLesson))selectedLesson=null;
    },{passive:true});
    viewport?.addEventListener('resize',()=>{
      if(width===viewport.innerWidth)return;
      width=viewport.innerWidth;
      if(selectedLesson?.isConnected&&!shelf.hidden&&!inView(selectedLesson))
        selectedLesson.scrollIntoView({block:'center',behavior:'instant'});
    });

    scope.addEventListener('click',e=>{
      const b=e.target.closest('[data-scope]');
      if(b){filter=b.dataset.scope;onFilter();scope.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});}
    });
    function scopedSearch(q){
      if(query!==q){query=q;filter='';}
      const found=lib?lib.search(q):engine.search(q);
      if(!lib)return found;
      const inside=(d,y)=>!y||d.day.startsWith(y);
      // Some guide entries have no known publication date. Keep them in the
      // overall result without assigning them to the year of the guide.
      const undated=filter?0:found.filter(d=>!d.day).length;
      scope.innerHTML=scopes.map(y=>{
        const count=found.filter(d=>inside(d,y)).length;
        return '<button type="button" data-scope="'+y+'" aria-pressed="'+(filter===y)+'"'+(!count&&filter!==y?' disabled':'')+'>'+(y||'Все годы')+' <small>'+count+'</small></button>';
      }).join('')+(undated?'<span class="year-note">В общем списке есть '+
        decl(undated,'материал','материала','материалов')+' без даты.</span>':'');
      scope.dataset.empty=found.length?'no':'yes';
      return found.filter(d=>inside(d,filter));
    }
    const showResults=mode=>{
      shelf.hidden=true;
      results.hidden=false;
      scope.hidden=mode!=='query'||!lib||scope.dataset.empty==='yes';
      showSpan(scope.hidden?'':filter);
      all.textContent='К библиотеке';
    };
    function url(y,mode,params={}){
      const suffix=new URLSearchParams(Object.entries(params).filter(([,v])=>v!==''&&v!=null&&v!==false)).toString();
      return '#'+y+(mode?'/'+mode:'')+(suffix?'?'+suffix:'');
    }
    function parse(){
      const [route,suffix='']=location.hash.slice(1).split('?');
      const [year,mode]=route.split('/');
      if(!yearTest.test(year)||!scopes.includes(year))return null;
      const choices=year>='2026'?['','unassigned',...Object.keys(legacy26),...Object.keys(sections26),'drills','school']:year==='2025'?['','videos','unassigned',...Object.keys(sections),'guide','skills']:['videos'];
      const params=new URLSearchParams(suffix);
      const valid=(k,items)=>items.includes(params.get(k))?params.get(k):'';
      // Keep old PDF bookmarks useful by focusing the first matching lesson.
      const legacy=year==='2025'&&(!mode||mode==='guide')&&params.get('page');
      const access=valid('access',year==='2025'&&Object.hasOwn(sections,mode)?['guide','2025','2024','undated']:['paid','other']);
      const first=legacy&&lib?.guide.find(e=>e.page===Number(legacy)&&(!access||!!e.paid===(access==='paid')));
      const selected=year==='2025'&&mode==='all'?'videos':
        year==='2025'&&!mode&&(legacy||access||params.has('at')||params.has('p'))?'guide':mode;
      return {year,mode:choices.includes(selected)?selected:choices[0],month:valid('month',months.map((_,i)=>String(i+1).padStart(2,'0'))),
        topic:valid('topic',Object.keys(skills)),access,
        format:year>='2026'?valid('format',Object.keys(formatChoices)):'',
        seq:Math.min(268,Math.max(0,parseInt(params.get('at'),10)||first?.seq||0)),
        pos:Math.min(50,Math.max(1,parseInt(params.get('p'),10)||1))};
    }
    function jump(to){
      if(to===location.hash)navigate(false);
      else location.hash=to;
    }
    function browse(){
      filter='';query='';scope.hidden=true;showSpan();
      if(location.hash==='#themes'){
        shelf.hidden=true;results.hidden=false;all.hidden=false;all.textContent='К библиотеке';return;
      }
      if(!lib)return;
      const next=parse();
      if(next){state=next;lastYear=next.year;}
      else state={year:lastYear,mode:lastYear==='2024'?'videos':'',pos:1};
      shelf.hidden=false;results.hidden=true;
      draw();
    }
    function navigate(initial){
      const next=parse(),themes=location.hash==='#themes';
      if(!next&&!themes&&location.hash)return false;
      focusAfter=!initial||!!next||themes;
      lastYear=next?.year||scopes[1];lastHash=location.hash;
      onBrowse();
      if(themes&&focusAfter){focusAfter=false;results.scrollIntoView({block:'start'});}
      return true;
    }
    function home(){
      const restore=location.hash==='#themes'?'':lastHash;
      if(restore!==location.hash)history.replaceState(history.state,'',location.pathname+location.search+restore);
      if(!restore){lastHash='';lastYear=scopes[1];}
    }
    classic.hidden=false;
    classic.onclick=()=>jump('#themes');
    shelf.addEventListener('click',e=>{
      const a=e.target.closest('a[href^="#"]');
      if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();jump(a.hash);
    });
    edition.addEventListener('change',e=>{
      const key=e.target.dataset.key;
      if(!key)return;
      const {year,mode,topic,month,access}=state;
      const change={topic,month,access,format:state.format};
      if(key==='mode')jump(url(year,e.target.value,change));
      else jump(url(year,mode||(year==='2025'?'videos':'all'),{...change,[key]:e.target.value}));
    });
    function original(r,title=r.label){
      const video=r.kind==='video',d=r.doc;
      const meta=r.day?[date(r.day),video&&d?.ids?.length>1?d.ids.length+' видео':formats[r.kind]]:['Без даты'];
      if(video&&d?.ids.length===1&&d.durations[0])meta.push(d.durations[0]);
      if(state.mode==='unassigned')meta.push(withoutSection(r));
      if(r.linkId)meta.push('Из указателя');
      if(r.restriction)meta.push(r.paid?'Указана оплата':'Условия доступа у автора');
      if(d?.auto&&!r.linkId)meta.push('Из речи, автоматически');
      const album=r.ids.length>1?'<details class="edition-album"><summary>Альбом · '+r.ids.length+'</summary>'+r.ids.map((id,i)=>'<a href="'+link(id)+'?single" '+attrs+'>Открыть № '+(i+1)+'</a>').join('')+'</details>':'';
      return '<li data-post="'+r.id+'" class="'+(video?'film':'text-result')+'"><a href="'+link(r.linkId||r.id)+'" '+attrs+'><span><small>'+esc(meta.join(' · '))+'</small>'+esc(title)+'</span></a>'+album+'</li>';
    }
    function pagination(rows,drawItem,override){
      const {year,mode,month,topic,access}=state;
      const qty=Math.ceil(rows.length/steps);
      const n=Math.min(override||state.pos,qty);
      if(!rows.length)return '<p class="book-empty">В этой подборке нет совпадений. <a href="'+url(year,mode)+'">Сбросить фильтры</a></p>';
      const part=rows.slice((n-1)*steps,n*steps);
      const step=(p,l)=>p<1||p>qty?'<span></span>':'<a href="'+url(year,mode,{month,topic,access,format:state.format,p})+'">'+l+'</a>';
      return '<ol class="book-list">'+part.map(v=>drawItem(v)).join('')+'</ol>'+(qty<=1?'':'<nav class="book-pager" aria-label="Навигация по списку">'+step(n-1,'← Назад')+'<span>'+((n-1)*steps+1)+'–'+Math.min(rows.length,n*steps)+' из '+rows.length+'</span>'+step(n+1,'Дальше →')+'</nav>');
    }
    const title=(phrase,action='')=>'<div class="book-head"><h2>'+esc(phrase)+'</h2>'+action+'</div>';
    function filters(rows,source=''){
      const {year,mode,topic,month}=state;
      const opts=Object.keys(skills).filter(k=>rows.some(c=>inTopic(c,k))).map(k=>[k,skills[k]]);
      const available=months.map((l,i)=>[String(i+1).padStart(2,'0'),l]).filter(([v])=>rows.some(r=>r.day.slice(5,7)===v));
      const choices=Object.entries(formatChoices).filter(([k])=>k===state.format||rows.some(r=>matchesFormat(r,k)));
      const format=year>='2026'&&choices.length?options('Формат','format',[['','Все форматы'],...choices],state.format):'';
      return '<div class="book-filters">'+source+format+
        options('Тема','topic',[['','Все темы'],...opts],topic)+options('Месяц','month',[['','Все месяцы'],...available],month)+'</div>';
    }
    const authorTitle='Подборка Фёдора';
    const backTo=y=>'<a href="#'+y+'">К началу</a>';
    const videoCount=rows=>rows.reduce((sum,row)=>sum+row.doc.ids.length,0);
    function front(){
      const {year}=state,rows=lib.years[year],is25=year==='2025';
      const grouped=is25?lib.contents25:lib.grouped[year];
      const unassigned=is25?rows.length-grouped.filter(r=>r.day.startsWith('2025')).length:grouped.filter(r=>!r.category).length;
      const summary=is25?videoCount(rows)+' видео · '+publicationCount(rows.length):'Последняя публикация · '+date(rows[0].day);
      const allMode=is25?'videos':'all';
      const categories=Object.keys(sections);
      const route=k=>is25?k:({study:'technique',practice:'drills',notice:'school'}[k]||k);
      const line=(k,label,count)=>'<a class="category-line" href="'+url(year,k)+'">'+label+'<span>'+count+'</span></a>';
      const links=categories.map(k=>line(route(k),sections[k],grouped.filter(r=>r.category===k).length)).join('');
      const note=is25?'<p class="section-note">В рубриках — видео по темам и все '+decl(new Set(lib.guide.map(e=>e.id)).size,'ссылка','ссылки','ссылок')+' из <a href="#2025/guide">указателя Фёдора</a>, включая уроки прошлых лет.</p>':'';
      return '<p class="book-info">'+summary+(is25?' за 2025 год':' · '+publicationCount(rows.length))+'</p>'+
        title(year>'2026'?'Свежие публикации':'С чего начать','<a href="'+url(year,allMode)+'">Все '+rows.length+' →</a>')+
        '<ol class="book-list highlights">'+(lib.starts[year]||rows.slice(0,3).map(r=>[r,r.label])).map(([r,label])=>original(r,label)).join('')+'</ol>'+
        '<div class="browse-book">'+filters(rows)+note+links+'</div>'+
        (unassigned?'<p class="section-note"><a href="'+url(year,'unassigned')+'">Без рубрики · '+unassigned+'</a> — не хватает сведений о теме.</p>':'');
    }
    function sectionList25(){
      const {mode,topic,month,access}=state;
      const source=lib.contents25.filter(r=>r.category===mode);
      const matches=(r,k)=>!k||(k==='guide'?!!r.linkId:k==='undated'?!r.day:r.day.startsWith(k));
      const choices=[['','Все материалы'],['guide','Из указателя Фёдора'],['2025','За 2025 год'],['2024','За 2024 год'],['undated','Без даты']];
      const sources=options('Год или источник','access',choices.filter(([k])=>k===access||source.some(r=>matches(r,k))),access);
      const rows=source.filter(r=>matches(r,access)&&inTopic(r,topic)&&(!month||r.day.slice(5,7)===month));
      return '<p class="book-info">Видео 2025 года и материалы из <a href="#2025/guide">указателя Фёдора</a></p>'+
        title(sections[mode],backTo('2025'))+filters(source,sources)+
        '<div class="hit-count"><span>'+decl(rows.length,'материал','материала','материалов')+'</span>'+
        ((access||topic||month)?'<a href="#2025/'+mode+'">Сбросить фильтры</a>':'')+'</div>'+
        pagination(rows,original);
    }
    function library(){
      const {year,mode,topic,month,format}=state;
      const modern=year>='2026'&&!Object.hasOwn(legacy26,mode);
      const key=({technique:'study',drills:'practice',school:'notice'})[mode]||mode;
      let source=lib.years[year];
      if(mode==='unassigned'){
        const used=new Set((year==='2025'?lib.contents25:lib.grouped[year]).filter(r=>r.category).map(r=>r.id));
        source=source.filter(r=>!used.has(r.id));
      }else if(modern)source=lib.grouped[year].filter(r=>r.category===key);
      else if(year>='2026')source=source.filter(r=>section(r,mode));
      const rows=source.filter(r=>matchesFormat(r,format)&&inTopic(r,topic)&&(!month||r.day.slice(5,7)===month));
      const heading=mode==='unassigned'?'Без рубрики':mode==='videos'?'Видео за '+year+' год':modern?sections[key]:legacy26[mode];
      const info=mode==='unassigned'?'Описания нет или по нему нельзя уверенно выбрать тему.':
        year>='2026'?(mode==='nonvideo'?'Прежний список, включая записи с неизвестным форматом':'За '+year+' год'):
        videoCount(source)+' видео · '+publicationCount(source.length)+(year==='2024'?' · с 20 июня':'');
      return '<p class="book-info">'+esc(info)+'</p>'+
        title(heading,year==='2024'?'':backTo(year))+filters(source)+
        '<div class="hit-count"><span>'+publicationCount(rows.length)+'</span>'+((format||topic||month)?'<a href="'+url(year,mode)+'">Сбросить фильтры</a>':'')+'</div>'+
        pagination(rows,original);
    }
    function guide(){
      const {mode,topic,access,seq}=state;
      const bySkill=mode==='skills';
      const source=lib.guide;
      const order=Object.keys(skills).filter(k=>source.some(e=>e.skill===k));
      const rows=source.filter(r=>(!access||!!r.paid===(access==='paid'))&&(!topic||r.skill===topic));
      if(bySkill)rows.sort((a,b)=>order.indexOf(a.skill)-order.indexOf(b.skill)||a.seq-b.seq);
      const chosen=rows.findIndex(e=>e.seq===seq);
      const topicSelect=options('Тема','topic',[['','Все темы'],...order.map(k=>[k,skills[k]])],topic);
      const accessSelect=options('Отметка об оплате','access',[['','Все материалы'],['paid','С отметкой об оплате'],['other','Без отметки']],access);
      const addressCount=new Set(rows.map(e=>e.id)).size;
      const entry=e=>{
        const alt=bySkill?'guide':'skills';
        const day=engine.byId.get(e.id)?.day;
        const meta=day?[date(day)]:[];
        if(bySkill||!day)meta.push(skills[e.skill]);
        if(e.paid)meta.push('Указана оплата');
        return '<li data-seq="'+e.seq+'" data-post="'+e.id+'" class="guide-row'+(seq===e.seq?' marked':'')+'">'+
          '<a href="'+link(e.id)+'" '+attrs+'><span><small>'+esc(meta.join(' · '))+'</small>'+esc(e.label)+'</span></a>'+
          '<a class="cross-link" href="'+url('2025',alt,{topic,access,at:e.seq})+'">'+(bySkill?'В порядке Фёдора':day?esc(skills[e.skill]):'В карте навыков')+'&nbsp;→</a></li>';
      };
      const nav='<nav class="book-view" aria-label="Порядок материалов">'+[['guide','Как у Фёдора'],['skills','По навыкам']].map(([k,l])=>
        '<a href="'+url('2025',k,{topic,access})+'"'+(mode===k?' aria-current="page"':'')+'>'+l+'</a>').join('')+
        '<a href="'+link(1611)+'" '+attrs+'>Оригинал PDF ↗︎</a></nav>';
      return '<p class="book-info">Фёдор включил в подборку 2025 года и уроки прошлых лет.'+
        (bySkill?' Группировка по навыкам автоматическая.':'')+'</p>'+
        title(bySkill?'Карта навыков':authorTitle,backTo('2025'))+nav+
        '<div class="book-filters">'+topicSelect+accessSelect+'</div>'+
        '<div class="hit-count"><span>'+decl(addressCount,'ссылка','ссылки','ссылок')+(addressCount===rows.length?'':' · '+decl(rows.length,'название','названия','названий'))+'</span>'+
        ((topic||access)?'<a href="#2025/'+mode+'">Сбросить</a>':'')+'</div>'+
        pagination(rows,entry,chosen>=0?Math.floor(chosen/steps)+1:0);
    }
    function draw(){
      const {year,mode}=state;
      for(const el of tabs.querySelectorAll('a')){
        if(el.hash==='#'+year)el.setAttribute('aria-current','page');
        else el.removeAttribute('aria-current');
      }
      edition.innerHTML=!mode?front():mode==='guide'||mode==='skills'?guide():year==='2025'&&Object.hasOwn(sections,mode)?sectionList25():library();
      const highlight=edition.querySelector('.marked');
      selectedLesson=highlight?.querySelector('a')||null;
      if(focusAfter){
        (highlight?.querySelector('a')||edition).focus({preventScroll:true});
        if(highlight)highlight.scrollIntoView({block:'center',behavior:'instant'});
        else if(shelf.getBoundingClientRect().top<0 || (matchMedia('(max-width:830px)').matches&&shelf.getBoundingClientRect().top>64))
          shelf.scrollIntoView({block:'start',behavior:'instant'});
      }
      focusAfter=false;
    }
    function bind(index){
      engine=index;
      lib=build(index,api,schoolShelfData);
      for(const y of Object.keys(lib.grouped).sort()){
        if(scopes.includes(y))continue;
        scopes.splice(1,0,y);
        const tab=tabs.querySelector('a').cloneNode(true);
        tab.href='#'+y;
        tab.querySelector('strong').textContent=y;
        tab.removeAttribute('aria-current');
        tabs.prepend(tab);
        if(!location.hash)lastYear=y;
      }
      showSpan(filter);
      if(input.value.trim())return;
      if(results.hidden||!results.querySelector('.suggested').childElementCount)browse();
    }
    return {bind,search:scopedSearch,results:showResults,browse,navigate,home};
  }
  return {mount,build};
})();
if(typeof module!=='undefined')module.exports=SchoolShelf;
