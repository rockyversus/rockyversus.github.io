'use strict';
(()=>{
  const posts=document.getElementById('posts'), more=document.getElementById('more'), status=document.getElementById('status');
  const date=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  const formats={video:'Видео',photo:'Фото',poll:'Опрос',text:'Текст',document:'Документ',unknown:'Публикация'};
  let rows=[],count=0;
  function el(tag,cls,text){
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text)node.textContent=text;
    return node;
  }
  // Only the public thumbnail of this exact post, never a video or a profile photo.
  const previewSource='https://raw.githubusercontent.com/rockyversus/rockyversus.github.io/leonov-video-index/leonov/previews.json';
  const allowed=/^https:\/\/cdn[0-9]*\.(?:cdn-telegram\.org|telesco\.pe)\/file\/[a-zA-Z0-9_.=-]{12,1024}\.(?:jpg|jpeg|webp|png)$/i;
  let previews=null;
  function illustrate(article,r){
    if(!previews||r.restriction||article.querySelector('.gallery'))return;
    const urls=[...new Set(r.ids.flatMap(n=>Array.isArray(previews[n])?previews[n]:[]))]
      .filter(url=>typeof url==='string'&&allowed.test(url)).slice(0,3);
    if(!urls.length)return;
    const gallery=el('div','gallery');
    gallery.setAttribute('aria-hidden','true');
    const video=r.kind==='video';
    if(video)gallery.classList.add('movie');
    const layout=()=>{
      const n=gallery.childElementCount;
      if(!n){gallery.remove();return;}
      gallery.dataset.count=n;
      if(n>1){
        const landscape=gallery.firstChild.naturalWidth>gallery.firstChild.naturalHeight;
        gallery.classList.toggle('wide',landscape);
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
    article.querySelector('.by').after(gallery);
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
  // A graphic cover identifies video links without pretending to be a frame.
  function cover(r){
    const tile=el('span','cover');
    tile.setAttribute('aria-hidden','true');
    const courses=[
      ['M-24 102 Q55 98 65 41 T193 -9',[[26,71],[91,49],[112,7]]],
      ['M-19 46 C28 -80 111 182 181 27',[[24,49],[125,43],[101,74]]],
      ['M-20 8 L44 8 C163 8 165 91 32 91 L-16 91',[[28,23],[113,43],[38,74]]],
      ['M-27 99 L48 41 Q78 19 174 30',[[23,43],[122,48],[151,11]]],
      ['M10 119 C12 36 128 84 136 -18',[[32,83],[115,7],[140,44]]]
    ];
    const [path,markers]=courses[r.id%courses.length];
    tile.dataset.tone=r.id%3;
    tile.innerHTML='<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" focusable="false">'+
      '<path d="'+path+'" fill="none" stroke="#171612" stroke-opacity=".23" stroke-width="36"/>'+
      '<path d="'+path+'" fill="none" stroke="#fff6dd" stroke-opacity=".88" stroke-width="2" stroke-dasharray="9 6"/>'+
      markers.map(([x,y])=>'<g transform="translate('+x+' '+y+')"><ellipse rx="11" ry="3" cx="5" fill="#241916" opacity=".32"/><path d="M-8 0H8M-5 -2L0 -16 5 -2Z" fill="#ff6536" stroke="#84250e" stroke-width="2" stroke-linejoin="round"/><path d="M-2 -10H2L3 -7H-3Z" fill="white"/></g>').join('')+'</svg>';
    return tile;
  }
  function card(r){
    const article=el('article'),doc=r.doc,video=r.kind==='video';
    article.id='post-'+r.id;
    const head=el('div','by'),avatar=el('img');
    avatar.src='assets/fedor.webp';avatar.alt='';avatar.width=avatar.height=36;
    const clips=video&&doc?.ids.length;
    const format=clips>1?clips+' видео':formats[r.kind];
    const duration=clips===1&&doc.durations[0];
    head.append(avatar,el('span','','Фёдор Леонов'),el('span','kind',format+(duration?' · '+duration:'')));
    const text=doc?.caption||r.label;
    const body=el('p','copy',text);
    if(!doc?.caption&&/^(Видео|Фото|Публикация|Текст|Документ|Опрос) от \d/.test(text))body.classList.add('fallback');
    if(video)body.prepend(cover(r));
    article.append(head,body);
    illustrate(article,r);
    if(doc?.auto&&!doc.caption&&text===doc.auto)article.append(el('p','meta','Темы из речи определены автоматически'));
    if(r.restriction)article.append(el('p','meta','Условия доступа у автора'));
    const bottom=el('div','bottom'),link=el('a','open');
    link.href='https://t.me/F_L_R_S_80/'+r.id;
    link.target='_blank'; link.rel='noopener noreferrer';
    link.setAttribute('aria-label','Открыть публикацию № '+r.id+' в Telegram');
    if(video)link.append(el('i','play'));
    link.append('Открыть в Telegram ↗');
    const share=el('button','share');
    share.type='button';share.setAttribute('aria-label','Скопировать ссылку на пост № '+r.id);
    share.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/></svg>';
    const label=el('span','','Ссылка');
    label.setAttribute('aria-live','polite');share.append(label);
    share.onclick=async()=>{
      const url=new URL('#'+article.id,location.href).href;
      try{
        await navigator.clipboard.writeText(url);
        label.textContent='Готово';label.style.display='inline';
        setTimeout(()=>{label.textContent='Ссылка';label.style.display='';},1800);
      }catch{window.prompt('Ссылка на публикацию',url);}
    };
    bottom.append(link,share);article.append(bottom);return article;
  }
  function append(end){
    const chunk=document.createDocumentFragment();
    for(;count<Math.min(end,rows.length);count++){
      const r=rows[count];
      if(r.day!==rows[count-1]?.day){
        const stamp=el('time','',date.format(new Date(r.day)));
        stamp.dateTime=r.day;
        const h=el('h2','day');h.append(stamp);chunk.append(h);
      }
      chunk.append(card(r));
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
    rows=next;posts.replaceChildren();count=0;append(initial?20:limit);
    status.textContent='Последняя публикация — '+date.format(new Date(rows[0].day));
    if(!initial&&anchor&&scrollY>120){
      const moved=document.getElementById(anchor.id);
      if(moved)window.scrollBy({top:moved.getBoundingClientRect().top-y,behavior:'instant'});
    }else target();
  }).catch(()=>{if(!rows.length)status.textContent='Лента пока недоступна. Обновите страницу или откройте поиск.';});
})();
