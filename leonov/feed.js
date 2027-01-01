'use strict';
(()=>{
  const posts=document.getElementById('posts'), more=document.getElementById('more'), status=document.getElementById('status');
  const date=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  let rows=[],count=0,publishedMsk={},feedWords={};
  function el(tag,cls,text){
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text)node.textContent=text;
    return node;
  }
  // Only public previews or verified frame paths matching this exact post.
  const previewSource='https://raw.githubusercontent.com/rockyversus/rockyversus.github.io/leonov-video-index/leonov/previews.json';
  const allowed=/^https:\/\/cdn[0-9]*\.(?:cdn-telegram\.org|telesco\.pe)\/file\/[a-zA-Z0-9_.=-]{12,1024}\.(?:jpg|jpeg|webp|png)$/i;
  const framePath=/^frames\/(\d+)-[0-2]-[0-9a-f]{12}\.jpg$/;
  function sourceFor(id,url){
    if(typeof url!=='string')return null;
    if(allowed.test(url))return url;
    const match=framePath.exec(url);
    return match&&Number(match[1])===id&&id>=2254?new URL(url,previewSource).href:null;
  }
  let previews=null;
  function illustrate(article,r){
    if(!previews||r.restriction||article.querySelector('.gallery'))return;
    const urls=[...new Set(r.ids.flatMap(n=>Array.isArray(previews[n])?previews[n].map(url=>sourceFor(n,url)):[]))]
      .filter(Boolean).slice(0,3);
    if(!urls.length)return;
    const gallery=el('div','gallery');
    gallery.setAttribute('aria-hidden','true');
    const video=r.kind==='video';
    if(video)gallery.classList.add('movie');
    const layout=()=>{
      const n=gallery.childElementCount;
      if(!n){gallery.remove();return;}
      gallery.dataset.count=n;
      gallery.classList.remove('portrait');
      gallery.style.removeProperty('aspect-ratio');
      if(n>1){
        const landscape=gallery.firstChild.naturalWidth>gallery.firstChild.naturalHeight;
        gallery.classList.toggle('wide',landscape);
        if(n===2&&video&&gallery.firstChild.naturalWidth&&gallery.lastChild.naturalWidth){
          const ratios=[...gallery.children].map(img=>img.naturalWidth/img.naturalHeight);
          if(landscape)gallery.style.aspectRatio=1/(1/ratios[0]+1/ratios[1]);
          else gallery.style.aspectRatio=Math.min(1.9,ratios[0]+ratios[1]);
        }
        if(landscape&&n===3){
          const ratio=gallery.firstChild.naturalWidth/gallery.firstChild.naturalHeight;
          gallery.style.aspectRatio=Math.min(2.25,ratio)*2/3;
        }
      }
      if(n===1&&gallery.firstChild.naturalWidth){
        const frame=gallery.firstChild;
        if(frame.naturalHeight>frame.naturalWidth)gallery.classList.add('portrait');
        if(video)gallery.style.removeProperty('aspect-ratio');
        if(!video)gallery.style.aspectRatio=Math.max(0.82,Math.min(2.25,frame.naturalWidth/frame.naturalHeight));
        gallery.style.setProperty('--poster','url("'+frame.src+'")');
      }
    };
    article.prepend(gallery);
    for(const url of urls){
      const img=el('img','scene');
      img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
      img.onload=()=>{
        if(img.naturalWidth<24||img.naturalHeight<24){img.remove();layout();return;}
        img.classList.add('ready');
        layout();
      };
      img.onerror=()=>{img.remove();layout();};
      gallery.append(img);
      img.src=url;
    }
    layout();
  }
  async function loadPreviews(){
    try{
      const result=await fetch(previewSource,{credentials:'omit',referrerPolicy:'no-referrer'});
      if(!result.ok)return;
      previews=await result.json();
      const targetId=location.hash.slice(1);
      const target=document.getElementById(targetId);
      const stick=target&&Math.abs(target.getBoundingClientRect().top-54)<60;
      for(let i=0;i<count;i++){
        const a=document.getElementById('post-'+rows[i].id);
        if(a)illustrate(a,rows[i]);
      }
      if(stick)target.scrollIntoView({behavior:'instant'});
    }catch{} // Text, dates and links still work offline.
  }
  loadPreviews();
  function secondsOf(value){
    const match=/^(?:(\d{1,3}):)?(\d{1,3}):([0-5]\d)$/.exec(value);
    if(!match||match[1]&&Number(match[2])>59)return NaN;
    return Number(match[1]||0)*3600+Number(match[2])*60+Number(match[3]);
  }
  function runtime(value){
    const total=secondsOf(value);
    if(!Number.isFinite(total))return '';
    const hours=Math.floor(total/3600),minutes=Math.floor(total/60),seconds=total%60;
    return [hours&&hours+' ч',minutes%60&&minutes%60+' мин',seconds&&seconds+' сек']
      .filter(Boolean).join(' ')||'0 сек';
  }
  function showLengths(article,clips,values){
    if(!clips||!Array.isArray(values)||!values.length)return;
    const lengths=values.map(runtime);
    if(lengths.length!==clips||lengths.some(v=>!v))return;
    const line=el('p','duration');
    line.append(el('span','duration-label',clips>1?'Длительность роликов':'Длительность'));
    lengths.forEach((value,i)=>{
      const length=el('span','feed-runtime',value);
      if(clips>1){
        const name='Ролик '+(i+1)+' — ';
        length.prepend(el('span','feed-ordinal',name));
        length.title=name+value;
      }
      line.append(length);
    });
    article.append(line);
  }
  function humanTime(seconds){
    if(seconds<60)return 'меньше минуты';
    const n=Math.round(seconds/60);
    if(n===1)return 'около минуты';
    return 'около '+n+(n%10===1&&n%100!==11?' минуты':' минут');
  }
  function showEstimate(article,r,clips){
    const words=feedWords[r.id];
    if(r.restriction||!Number.isSafeInteger(words)||words<0)return false;
    const isVideo=r.kind==='video';
    const durations=r.doc?.durations;
    let label='На чтение',seconds=0;
    if(isVideo){
      if(!clips||durations?.length!==clips)return false;
      const parts=durations.map(secondsOf);
      if(parts.some(s=>!Number.isFinite(s)||s<=0))return false;
      seconds=parts.reduce((a,b)=>a+b,0);
      label=clips>1?clips+' видео':'Видео';
      if(words>=40)label+=' и текст';
      else if(clips===1&&seconds<60)label='Короткое видео';
    }else{
      if(!words||r.kind==='unknown')return false;
      if(r.kind!=='text')label='На чтение подписи';
    }
    const line=el('p','duration estimate');
    const amount=humanTime(seconds+words*60/200);
    line.append(el('span','duration-label',label),' ',el('span','feed-runtime',amount));
    line.title=isVideo?'Ролики — '+durations.map(runtime).join(' + ')+(words?' (учтено и чтение подписи)':''):'Оценка при скорости 200 слов в минуту';
    article.append(line);
    return true;
  }
  function publicationTime(r){
    const stamp=r.ids.map(id=>publishedMsk[id]).find(v=>typeof v==='string'&&
      v.startsWith(r.day+'T')&&/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d\+03:00$/.test(v));
    if(!stamp)return null;
    const hhmm=stamp.slice(11,16);
    const node=el('time','published',hhmm+' МСК');
    node.dateTime=stamp;
    node.title='Опубликовано в '+hhmm+' по Москве';
    node.setAttribute('aria-label',node.title);
    return node;
  }
  function card(r,onlyPost,recent){
    const article=el('article'),doc=r.doc,video=r.kind==='video';
    article.id='post-'+r.id;
    const clips=video&&doc?.ids.length;
    const published=publicationTime(r);
    const text=doc?.caption||r.label;
    const hasCaption=text&&text!=='Без подписи'&&!/^(Видео|Фото|Публикация|Текст|Документ|Опрос) от \d/.test(text);
    const unavailable=r.kind==='unknown'&&!hasCaption&&!r.restriction;
    if(unavailable)article.classList.add('reference');
    if(hasCaption)article.append(el('p','copy',text));
    else article.classList.add('compact');
    illustrate(article,r);
    if(doc?.auto&&!doc.caption&&text===doc.auto)article.append(el('p','meta','Темы из речи определены автоматически'));
    if(r.restriction)article.append(el('p','meta','Условия доступа у автора'));
    if(!recent||!showEstimate(article,r,clips))showLengths(article,clips,doc?.durations);
    const bottom=el('div','bottom'),link=el('a','open');
    link.href='https://t.me/F_L_R_S_80/'+r.id;
    link.target='_blank'; link.rel='noopener noreferrer';
    link.setAttribute('aria-label','Открыть публикацию № '+r.id+' в Telegram');
    if(video)link.append(el('i','play'));
    const action=video?(clips>1?'Смотреть '+clips+' видео':'Смотреть видео'):
      ({photo:'Открыть фото',poll:'Открыть опрос',document:'Открыть документ'})[r.kind]||'Открыть пост';
    if(unavailable&&onlyPost){
      const stamp=el('time','inline-date',date.format(new Date(r.day)));
      stamp.dateTime=r.day;
      const when=el('div','reference-date');
      when.append(stamp);
      if(published)when.append(published);
      bottom.append(when);
      article.classList.add('standalone');
    }
    const ref=onlyPost?'Пост в Telegram':'Пост № '+r.id+' в Telegram';
    link.append((unavailable?ref:action)+' ↗');
    link.title='Открыть в Telegram';
    const share=el('button','share');
    share.type='button';share.setAttribute('aria-label','Скопировать ссылку на пост № '+r.id);
    share.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/></svg>';
    const label=el('span','','');
    label.setAttribute('aria-live','polite');share.append(label);
    share.onclick=async()=>{
      const url=new URL('#'+article.id,location.href).href;
      try{
        await navigator.clipboard.writeText(url);
        label.textContent='Готово';label.style.display='inline';
        setTimeout(()=>{label.textContent='';label.style.display='';},1800);
      }catch{window.prompt('Ссылка на публикацию',url);}
    };
    bottom.append(link);
    if(published&&!published.parentNode)bottom.append(published);
    bottom.append(share);article.append(bottom);return article;
  }
  function append(end){
    const chunk=document.createDocumentFragment();
    for(;count<Math.min(end,rows.length);count++){
      const r=rows[count];
      const firstOnDay=r.day!==rows[count-1]?.day;
      const item=card(r,firstOnDay&&r.day!==rows[count+1]?.day,count<50);
      if(firstOnDay){
        const stamp=el('time','',date.format(new Date(r.day)));
        stamp.dateTime=r.day;
        const h=el('h2','day');h.append(stamp);chunk.append(h);
      }
      chunk.append(item);
    }
    posts.append(chunk);
    more.hidden=count===rows.length;
  }
  function target(){
    const match=location.hash.match(/^#post-(\d+)$/);
    if(!match)return;
    const i=rows.findIndex(r=>r.id===Number(match[1]));
    if(i<0)return;
    if(i>=count)append(i+12);
    document.getElementById('post-'+match[1]).scrollIntoView({behavior:'instant'});
  }
  // Keep an explicit control for keyboard users and older browsers.
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)&&count<rows.length&&!more.matches(':focus')){
        append(count+20);
      }
    },{rootMargin:'0px 0px 420px'});
    observer.observe(more);
  }
  more.onclick=()=>{
    const first=count;append(count+20);
    document.getElementById('post-'+rows[first].id)?.querySelector('a').focus({preventScroll:true});
  };
  addEventListener('hashchange',target);
  VideoArchive.load(engine=>{
    const book=SchoolShelf.build(engine,VideoArchive,schoolShelfData);
    const next=Object.values(book.years).flat().sort((a,b)=>b.day.localeCompare(a.day)||b.id-a.id);
    const anchor=[...posts.querySelectorAll('article')].find(a=>a.getBoundingClientRect().bottom>50);
    const y=anchor?.getBoundingClientRect().top;
    const previousLast=rows[count-1]?.id;
    const limit=Math.max(20,count,1+next.findIndex(r=>r.id===previousLast));
    const initial=!rows.length;
    publishedMsk=engine.data.publishedMsk||{};
    feedWords=engine.data.feedWords||{};
    rows=next;posts.replaceChildren();count=0;append(initial?20:limit);
    status.textContent='Последняя публикация — '+date.format(new Date(rows[0].day));
    if(!initial&&anchor&&scrollY>120){
      const moved=document.getElementById(anchor.id);
      if(moved)window.scrollBy({top:moved.getBoundingClientRect().top-y,behavior:'instant'});
    }else target();
  }).catch(()=>{if(!rows.length)status.textContent='Лента пока недоступна. Обновите страницу или откройте поиск.';});
})();
