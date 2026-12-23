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
  const formats26={all:'Все публикации',practice:'Упражнения',study:'Учебные материалы',nonvideo:'Без видео',video:'С видео',notice:'Объявления'};
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date=s=>s.split('-').reverse().join('.');
  const link=n=>'https://t.me/F_L_R_S_80/'+Number(n);
  const attrs='target="_blank" rel="noopener noreferrer"';
  const yearTest=/^202[456]$/;
  const cmp=(a,b)=>b.day.localeCompare(a.day)||b.id-a.id;
  const decl=(n,a,b,c)=>n+' '+(n%100>=11&&n%100<=14?c:n%10===1?a:n%10>=2&&n%10<=4?b:c);
  const publicationCount=n=>decl(n,'публикация','публикации','публикаций');
  const section = (r,k) => k==='all'||(k==='video'?r.kind==='video':k==='nonvideo'?r.kind!=='video':k==='study'?r.category==='study'||r.category==='practice':k===r.category);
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
      .map(d=>row([d.id,...d.ids.filter(n=>n!==d.id)],d.day,'video','','')).sort(cmp);
    const byNumber=new Map(annual.flatMap(r=>r.ids.map(i=>[i,r])));
    const guide=data.author.map(([id,label,page,skill,paid],i)=>({id,label,page,skill,paid,seq:i+1}));
    const extras=annual.filter(r=>!r.doc&&!r.restriction);
    const supplemental=r=>({id:r.id,guideId:r.id,day:r.day,format:r.kind==='video'?'video':formats[r.kind],ids:r.ids,durations:[],label:r.label});
    // Include the approved non-video titles without changing the order of video hits.
    function search(input){
      const q=api.norm(input);
      if(yearTest.test(input.trim()))return years[q].map(r=>r.doc||supplemental(r));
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
    return {years,byNumber,guide,search};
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
    scope.addEventListener('click',e=>{
      const b=e.target.closest('[data-scope]');
      if(b){filter=b.dataset.scope;onFilter();scope.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});}
    });
    function scopedSearch(q){
      if(query!==q){query=q;filter='';}
      const found=lib?lib.search(q):engine.search(q);
      if(!lib)return found;
      const inside=(d,y)=>!y||d.day.startsWith(y);
      scope.innerHTML=scopes.map(y=>{
        const count=found.filter(d=>inside(d,y)).length;
        return '<button type="button" data-scope="'+y+'" aria-pressed="'+(filter===y)+'"'+(!count&&filter!==y?' disabled':'')+'>'+(y||'Все годы')+' <small>'+count+'</small></button>';
      }).join('');
      scope.dataset.empty=found.length?'no':'yes';
      return found.filter(d=>inside(d,filter));
    }
    const showResults=mode=>{
      shelf.hidden=true;
      results.hidden=false;
      scope.hidden=mode!=='query'||!lib||scope.dataset.empty==='yes';
      all.textContent='К библиотеке';
    };
    function url(y,mode,params={}){
      const suffix=new URLSearchParams(Object.entries(params).filter(([,v])=>v!==''&&v!=null&&v!==false)).toString();
      return '#'+y+(mode?'/'+mode:'')+(suffix?'?'+suffix:'');
    }
    function parse(){
      const [route,suffix='']=location.hash.slice(1).split('?');
      const [year,mode]=route.split('/');
      if(!yearTest.test(year))return null;
      const choices=year==='2026'?['',...Object.keys(formats26)]:year==='2025'?['guide','skills','videos']:['videos'];
      const params=new URLSearchParams(suffix);
      const valid=(k,items)=>items.includes(params.get(k))?params.get(k):'';
      return {year,mode:choices.includes(mode)?mode:choices[0],month:valid('month',months.map((_,i)=>String(i+1).padStart(2,'0'))),
        topic:valid('topic',Object.keys(skills)),access:valid('access',['paid','other']),
        page:valid('page',Array.from({length:9},(_,i)=>String(i+1))),
        seq:Math.min(268,Math.max(0,parseInt(params.get('at'),10)||0)),
        pos:Math.min(50,Math.max(1,parseInt(params.get('p'),10)||1))};
    }
    function jump(to){
      if(to===location.hash)navigate(false);
      else location.hash=to;
    }
    function browse(){
      filter='';query='';scope.hidden=true;
      if(location.hash==='#themes'){
        shelf.hidden=true;results.hidden=false;all.hidden=false;all.textContent='К библиотеке';return;
      }
      if(!lib)return;
      const next=parse();
      if(next){state=next;lastYear=next.year;}
      else state={year:lastYear,mode:lastYear==='2026'?'':lastYear==='2025'?'guide':'videos',pos:1};
      shelf.hidden=false;results.hidden=true;
      draw();
    }
    function navigate(initial){
      const next=parse(),themes=location.hash==='#themes';
      if(!next&&!themes&&location.hash)return false;
      focusAfter=!initial||!!next||themes;
      lastYear=next?.year||'2026';lastHash=location.hash;
      onBrowse();
      if(themes&&focusAfter){focusAfter=false;results.scrollIntoView({block:'start'});}
      return true;
    }
    function home(){
      const restore=location.hash==='#themes'?'':lastHash;
      if(restore!==location.hash)history.replaceState(history.state,'',location.pathname+location.search+restore);
      if(!restore){lastHash='';lastYear='2026';}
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
      const {year,mode,topic,month,access,page}=state;
      const change={topic,month,access,page};
      if(key==='mode')jump(url(year,e.target.value,change));
      else jump(url(year,mode||'all',{...change,[key]:e.target.value}));
    });
    function original(r,title=r.label){
      const video=r.kind==='video',d=r.doc;
      const meta=[date(r.day),video&&d?.ids?.length>1?d.ids.length+' видео':formats[r.kind]];
      if(video&&d?.ids.length===1&&d.durations[0])meta.push(d.durations[0]);
      if(r.restriction)meta.push('Условия доступа у автора');
      if(d?.auto)meta.push('Из речи, автоматически');
      const album=r.ids.length>1?'<details class="edition-album"><summary>Альбом · '+r.ids.length+'</summary>'+r.ids.map((id,i)=>'<a href="'+link(id)+'?single" '+attrs+'>Открыть № '+(i+1)+'</a>').join('')+'</details>':'';
      return '<li data-post="'+r.id+'" class="'+(video?'film':'text-result')+'"><a href="'+link(r.id)+'" '+attrs+'><span><small>'+esc(meta.join(' · '))+'</small>'+esc(title)+'</span></a>'+album+'</li>';
    }
    function pagination(rows,drawItem,override){
      const {year,mode,month,topic,page,access}=state;
      const qty=Math.ceil(rows.length/steps);
      const n=Math.min(override||state.pos,qty);
      if(!rows.length)return '<p class="book-empty">В этой подборке нет совпадений. <a href="'+url(year,mode)+'">Сбросить фильтры</a></p>';
      const part=rows.slice((n-1)*steps,n*steps);
      const step=(p,l)=>p<1||p>qty?'<span></span>':'<a href="'+url(year,mode,{month,topic,page,access,p})+'">'+l+'</a>';
      return '<ol class="book-list">'+part.map(v=>drawItem(v)).join('')+'</ol>'+(qty<=1?'':'<nav class="book-pager" aria-label="Страницы списка">'+step(n-1,'← Назад')+'<span>'+n+' из '+qty+'</span>'+step(n+1,'Дальше →')+'</nav>');
    }
    const title=(phrase,action='')=>'<div class="book-head"><h2>'+esc(phrase)+'</h2>'+action+'</div>';
    function filters(rows,withType){
      const {year,mode,topic,month}=state;
      const opts=Object.keys(skills).filter(k=>rows.some(c=>inTopic(c,k))).map(k=>[k,skills[k]]);
      const available=months.map((l,i)=>[String(i+1).padStart(2,'0'),l]).filter(([v])=>rows.some(r=>r.day.slice(5,7)===v));
      return '<div class="book-filters">'+(withType?options('Тип публикации','mode',Object.entries(formats26),mode):'')+
        options('Тема','topic',[['','Все темы'],...opts],topic)+options('Месяц','month',[['','Все месяцы'],...available],month)+'</div>';
    }
    function front(){
      const rows=lib.years['2026'];
      const jumpRow=k=>'<a class="category-line" href="#2026/'+k+'">'+formats26[k]+'<span>'+rows.filter(r=>section(r,k)).length+'</span></a>';
      return '<p class="book-info">По 23 декабря · Темы подобраны автоматически</p>'+
        title('С чего начать','<a href="#2026/all">Все 490 →</a>')+
        '<ol class="book-list highlights">'+schoolShelfData.starter.map(([id,label])=>original(lib.byNumber.get(id),label)).join('')+'</ol>'+
        '<div class="browse-book">'+filters(rows,false)+['practice','study','nonvideo','notice'].map(jumpRow).join('')+'</div>';
    }
    function guideNav(){
      return '<nav class="book-view" aria-label="Вид указателя">'+[['guide','По указателю'],['skills','По навыкам'],['videos','Видео 2025']].map(([k,l])=>
        '<a href="#2025/'+k+'"'+(state.mode===k?' aria-current="page"':'')+'>'+l+'</a>').join('')+'</nav>';
    }
    function library(){
      const {year,mode,topic,month}=state;
      const source=lib.years[year];
      const annual=year==='2026';
      const rows=source.filter(r=>(!annual||section(r,mode))&&inTopic(r,topic)&&(!month||r.day.slice(5,7)===month));
      const heading=annual?formats26[mode]:'Видео за '+year+' год';
      const count=annual?0:source.reduce((sum,row)=>sum+row.doc.ids.length,0);
      const info=annual?'По 23 декабря · Темы подобраны автоматически':count+' видео · '+publicationCount(source.length)+(year==='2024'?' · с 20 июня':'');
      return (year==='2025'?guideNav():'')+'<p class="book-info">'+esc(info)+'</p>'+
        title(heading,annual?'<a href="#2026">К началу</a>':'')+filters(source,annual)+
        '<div class="hit-count"><span>'+publicationCount(rows.length)+'</span>'+((topic||month)?'<a href="'+url(year,mode)+'">Сбросить фильтры</a>':'')+'</div>'+
        pagination(rows,original);
    }
    function guide(){
      const {mode,topic,page,access,seq}=state;
      const bySkill=mode==='skills';
      const source=lib.guide;
      const order=Object.keys(skills).filter(k=>source.some(e=>e.skill===k));
      const pages=[...new Set(source.map(r=>r.page))];
      const rows=source.filter(r=>(!access||!!r.paid===(access==='paid'))&&
        (bySkill?(!topic||r.skill===topic):(!page||r.page===Number(page))));
      if(bySkill)rows.sort((a,b)=>order.indexOf(a.skill)-order.indexOf(b.skill)||a.seq-b.seq);
      const chosen=rows.findIndex(e=>e.seq===seq);
      const sourceSelect=bySkill?options('Навык','topic',[['','Все навыки'],...order.map(k=>[k,skills[k]])],topic):
        options('Страница указателя','page',[['','Все страницы'],...pages.map(n=>[n,'Страница '+n])],page);
      const accessSelect=options('Отметка об оплате','access',[['','Все материалы'],['paid','С отметкой об оплате'],['other','Без отметки']],access);
      const addressCount=new Set(rows.map(e=>e.id)).size;
      const entry=e=>{
        const alt=bySkill?'guide':'skills';
        const meta=[bySkill?skills[e.skill]:'Стр. '+e.page+' · № '+e.seq];
        if(e.paid)meta.push('Указана оплата');
        return '<li data-seq="'+e.seq+'" data-post="'+e.id+'" class="guide-row'+(seq===e.seq?' marked':'')+'">'+
          '<a href="'+link(e.id)+'" '+attrs+'><span><small>'+esc(meta.join(' · '))+'</small>'+esc(e.label)+'</span></a>'+
          '<a class="cross-link" href="'+url('2025',alt,{access,at:e.seq})+'">'+(bySkill?'В указателе · стр. '+e.page:'По навыкам · '+esc(skills[e.skill]))+' →</a></li>';
      };
      return guideNav()+'<p class="book-info">'+(bySkill?'Те же материалы сгруппированы по навыкам автоматически.':'Порядок Фёдора сохранён. В указателе есть материалы прошлых лет.')+'</p>'+
        title(bySkill?'Карта навыков':'Указатель Фёдора','<a href="'+link(1611)+'" '+attrs+'>Оригинал ↗︎</a>')+
        '<div class="book-filters">'+sourceSelect+accessSelect+'</div>'+
        '<div class="hit-count"><span>'+decl(addressCount,'ссылка','ссылки','ссылок')+(rows.length!==addressCount?' · '+decl(rows.length,'подпись','подписи','подписей'):'')+'</span>'+
        ((topic||access||page)?'<a href="#2025/'+mode+'">Сбросить</a>':'')+'</div>'+
        pagination(rows,entry,chosen>=0?Math.floor(chosen/steps)+1:0);
    }
    function draw(){
      const {year,mode}=state;
      for(const el of tabs.querySelectorAll('a')){
        if(el.hash==='#'+year)el.setAttribute('aria-current','page');
        else el.removeAttribute('aria-current');
      }
      edition.innerHTML=year==='2026'&&!mode?front():year==='2025'&&mode!=='videos'?guide():library();
      const highlight=edition.querySelector('.marked');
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
      if(input.value.trim()||location.hash==='#themes')return;
      if(results.hidden||!results.querySelector('.suggested').childElementCount)browse();
    }
    return {bind,search:scopedSearch,results:showResults,browse,navigate,home};
  }
  return {mount,build};
})();
if(typeof module!=='undefined')module.exports=SchoolShelf;
