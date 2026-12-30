/* Offline-first retrieval: captions and lesson titles, field weights, Russian word
   forms, approximate spellings and Qwen vectors. No IDs tied to queries. */
'use strict';
const VideoArchive = (() => {
  const norm = s => s.toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/g,' ').trim();
  const stop = new Set(norm('для как мне это при без что или мой еще нас так надо уже пока здесь там где когда даже точно никак может чтобы надо быть эту так как сделать почему был могу после надо все есть такой самом совсем хочу начинается ваши тебя делаю свои чтобы нашу опять что еще меня этом когда какую чем если все его вот посмотреть это раз тут меня только видео есть было быть вообще никогда где связь пример тут нужно сам хочется нужен нужно очень уроки кто ролик найти покажите всегда расскажите пожалуйста байк мотоцикл кто какой можно каждый один которой задать научиться делать верно правильно ошибаюсь любой хочу вопрос плохо чуть прямо делаю время именно другую вижу всем свой где объясните часто пробую никак какой совсем выбрать чем какой как правильно которым так некоторые что интересно опять сразу правильно мои свою даже как таким').split(' '));
  function stem(t){
    if (t.length<5 || !/[а-я]/.test(t)) return t;
    const s=t.replace(/(ся|сь)$/,'').replace(/(ениями|аниями|иями|ами|ями|ыми|ими|ого|его|ему|ому|айте|яйте|ение|ения|ению|ении|ание|ания|анию|ании|ить|ать|ять|еть|оть|али|или|ает|яют|ют|ет|ит|ут|ий|ый|ая|ой|ое|ие|яя|ые|ее|ую|ом|ей|ем|их|ым|им|ых|ам|ям|ах|ях|ья|ье|ью|ия|ов|ев|[аеёиоуыэюяь])$/,'');
    return s.length>=3?s:t;
  }
  const terms = s=>new Set(norm(s).split(' ').filter(w=>w.length>1&&!stop.has(w)).map(stem));
  // A skill can have multiple expressions. These apply symmetrically across the archive.
  const patterns = {
    slow:/слоу ?райд|slow ?ride|(?:^| )медленн|равновес|баланс|устойчив|мал(ой|ых|еньк|ая).{0,9}скорост|мал(ом|ый) ход|низк.{0,5}скорост|еле (качусь|еду)|пробк|полз[ути]|шагом|шлагбаум|подставляю ног|выстав.{0,6}ног|пробочн|подпи[рх]|виля|шатает|междуряд|затор|светофор|ногами по|касаюсь ног/,
    lane:/между ?ряд|смен.{1,7}ряд|перестро|сместит|цепочк.{1,10}машин|между маши|между автомобил/,
    clutch:/сцеплен|лев.{1,5}рычаг|трогаю|трогат|тронуть/,
    grip:/хват|держ.{1,12}рул|кист[ияи]|запяст|рукоят/,
    throttle:/люфт|свободн.{1,5}ход|холост.{1,4}ход|прав.{1,5}ручк|ручк.{1,4}газ/,
    timing:/\bгаз|(?:^| )газ(?:а|ом|у)?(?: |$)|тяг[аиуе]|тайминг|ускорен|замедлен/,
    shift:/передач|коробк|понижаю|переключ/,
    turn:/поворот|поворта|поворты|вираж|поворач|повернут|по дуге/,
    turnback:/развор|развер|узк.{1,8}двор|тесн.{1,7}двор|во двор[еу]|два забора|между.{0,12}забор|поехать обратно|тупик|180|u turn|пятачк/,
    slalom:/слалом|змейк|конус|фишк|slalom/,
    brake:/тормо[зж]|замедл|останов|встало|встал (поток|ряд)|стоп в|оттормаж|встать вместе/,
    front:/передн.{1,6}торм|прав.{1,6}рычаг|рычаг.{1,6}тормоз/,
    rear:/задн.{1,5}торм|педал.{1,7}тормоз|тормо.{1,10}ногой/,
    wet:/мокр|дожд|скользк|скольжен/,
    lean:/наклон|завал|крен|закладыв|заложить|lean|боюсь лечь/,
    body:/корпус|позиц|положени.{1,7}тел|свешив|телом|радиус|lean with|lean out|lean in/,
    line:/траектор|лини[юия]|разметк|встречк|полос|вынос|впис|апекс|широко|распрям|радиус/,
    counter:/контр ?рул|контррл|countersteer|силов.{1,5}(управл|способ)/,
    self:/само ?рул|самостоятельн.{1,5}управлен|self ?steer|сам .{0,4}(вор|рул)|отпуст.{1,6}руль|ослаб.{1,6}рук|расслаб.{1,6}рук/,
    country:/горн|в горах|загород|серпантин|домба|лесн|закрыт.{1,5}поворот|по трассе/,
    seat:/посадк|сидет|сижу|спин[ыау]|таз[аоу]? |осанка/,
    feet:/поднож|перенос.{1,4}вес|опора на ног/,
    sides:/переклад|перелож|смен.{1,6}направлен|перекладыв/,
    wall:/у стен|стенк|синхрон|согласован|каб[еэ] ?ат[еэ]|kabe ?ate/,
    eight:/восьмер|восемь|восьм[её]р|две петли|gp ?8|^8$/,
    passenger:/пассажир|вдвоем|втор(ым|ой) (номер|человек)|двойк|сзади сидит/,
    review:/разбор|онлайн|дистанцион|поправля|исправ.{0,10}ученик/,
    balance:/исследов|инженер|научн|физик|устойчивост/,
    gaze:/взгляд|смотрет|смотрю|взора|куда гляд/,
    gymkhana:/джимхан|соревнован|на время|gymkhana/,
    beam:/иппон[бп]|иппон [бп]|мостик|узк.{1,5}доск|ippon/,
    knee:/колен|наколен/
  };
  const tags=s=>new Set(Object.keys(patterns).filter(k=>patterns[k].test(s)));
  const other=/как (доехать|добраться)|выбрать (мотоцикл|байк)|давление в|давление накача|как работает двигатель|как одеться|свечи зажигания|заменить масло|аккумулятор|расписан|записаться|смаз.{1,8}цеп|размер перчат|какие перчат|шлем|купить|припарковать|оставить машин|накачать|выбрать резин|сколько стоит|цена |выбираю мот|заменить|поменять|не заводит|глохнет|заглох|перегрев|расход топлив|адрес площадк|крут.{1,4}подъем|проезд.{0,8}песк/;
  function near(a,b) {
    if (Math.abs(a.length-b.length)>1 || a.length<5 || b.length<5) return false;
    if(a.length>b.length)return near(b,a);
    let i=0;
    while(i<a.length && a[i]===b[i]) i++;
    if(a.length!==b.length)return a.slice(i)===b.slice(i+1);
    return a.slice(i+1)===b.slice(i+1) || (a[i]===b[i+1] && b[i]===a[i+1] && a.slice(i+2)===b.slice(i+2));
  }
  function unit(v) {
    const n=Math.sqrt(v.reduce((s,x)=>s+x*x,0));
    if(!n)return null;
    return Float32Array.from(v,x=>x/n);
  }
  function cosine(a,b) {
    let s=0;
    for(let i=0;i<a.length;i++)s+=a[i]*b[i];
    return s;
  }
  function decode(z) {
    if(z?.dims!==256||!z.cache)return new Map();
    const map=new Map();
    for(const [id,pair] of Object.entries(z.cache)) {
      if(typeof pair?.[1]!=='string'||pair[1].length!==344)continue;
      const bytes=Int8Array.from(atob(pair[1]),c=>c.charCodeAt(0));
      if(bytes.length===256)map.set(id,unit(bytes));
    }
    return map;
  }
  function validate(data) {
    if(data?.channel!=='F_L_R_S_80'||data.version!==1||!Number.isSafeInteger(data.last)||data.first>12||!Array.isArray(data.rows)||data.rows.length<300)throw Error('Incomplete catalogue');
    const seen=new Set(),clips=new Set();
    for(const [id,day,txt,words,ids,times] of data.rows){
      if(!Number.isSafeInteger(id)||id<1||id>data.last||seen.has(id)||!/^\d{4}-\d\d-\d\d$/.test(day)||typeof txt!=='string'||typeof words!=='string'||!Array.isArray(ids)||!ids.length||!ids.every(i=>Number.isSafeInteger(i)&&i>0)||!Array.isArray(times))throw Error('Invalid video row');
      seen.add(id);ids.forEach(i=>clips.add(i));
    }
    if(clips.size!==data.videos)throw Error('Invalid video total');
    if(data.notes!==undefined){
      if(!Array.isArray(data.notes))throw Error('Invalid notes');
      for(const [id,day,kind,label] of data.notes){
        if(!Number.isSafeInteger(id)||id<1||id>data.last||seen.has(id)||
           typeof day!=='string'||!/^20\d\d-\d\d-\d\d$/.test(day)||
           !['photo','document','poll','text','unknown'].includes(kind)||
           typeof label!=='string'||label.length>220)throw Error('Invalid note');
        seen.add(id);
      }
    }
    return data;
  }
  function create(data,guide={},embeddings=null,speech={}) {
    validate(data);
    const vectors=decode(embeddings),df=new Map(),byId=new Map();
    const originals=new Set(data.rows.flatMap(r=>[r[0],...r[4]]));
    const reference=Object.entries(guide).filter(([i,v])=>!originals.has(+i)&&v[0]&&!v[2])
      .map(([i])=>[+i,'','','',[],[]]);
    const docs=[...data.rows,...reference].map(([id,day,caption,extra,ids,durations])=>{
      const entry=guide[id]||ids.map(i=>guide[i]).find(Boolean)||[];
      const [title,desc,paid]=entry;
      const restriction=paid||id===2139||/платн(?:ый|ое|ая) (?:урок|контент|видео|обуча)|доступ по запросу|доступ после оплаты/i.test(caption);
      const auto=!caption&&!title&&Array.isArray(speech[id])?speech[id].slice(0,8).join(', '):'';
      const label=desc||title||caption||auto||'Без подписи';
      const guideId=guide[id]?id:(ids.find(n=>guide[n])||id);
      const heading=norm([title,desc].filter(Boolean).join(' ')||caption.slice(0,65)||auto);
      const primary=norm([title,desc,caption,auto].filter(Boolean).join(' ')),all=primary+' '+extra;
      const main=terms(primary),keys=terms(all),skills=tags(all),strong=tags(primary);
      for(const t of keys)df.set(t,(df.get(t)||0)+1);
      const row={id,day,label,caption,ids,durations,restriction,primary,main,keys,skills,strong,
        indexed:!!desc,annotated:!!(desc||title),auto,guideId,heading,focus:tags(heading),vec:vectors.get(String(id))};
      byId.set(id,row);
      for(const i of ids)byId.set(i,row);
      return row;
    });
    const dict=[...df.keys()].filter(t=>t.length>=5);
    const rare=t=>Math.max(0.8,Math.min(6,Math.log(1+docs.length/((df.get(t)||0)+1))));
    function search(input){
      const q=norm(input);
      if(!q)return [];
      if(/^(?:номер |пост |видео )?\d+$/.test(q)&&q!=='8'){
        const doc=byId.get(Number(q.split(' ').pop()));
        return doc?[doc]:[];
      }
      if(/^(?:19|20)\d\d \d\d(?: \d\d)?$/.test(q))return docs.filter(r=>r.day.startsWith(q.replaceAll(' ','-')));
      if(other.test(q))return [];
      const query=terms(q),intent=tags(q);
      const compact=q.replaceAll(' ','');
      const numericAngle=/прям(ым|ого|ой) уг|90 град/.test(q);
      const firstSteps=/нович|с нуля|первый раз|хочу научиться|начинающ/.test(q);
      const hasStop=/встало|встать|останов|встал поток/.test(q);
      const tight=/ограничен|узк|забор|тесн|двор|тупик|не помеща/.test(q);
      const balance=/баланс|равновес|ног|завал|шлагбаум|шатает|виля|светофор/.test(q);
      if(numericAngle)query.add('90');
      const fuzzy=new Map();
      for(const t of query){
        if(df.has(t)||t.length<5)continue;
        for(const w of dict)if(near(t,w))fuzzy.set(w,t);
      }
      const parts=[...intent].map(k=>vectors.get(k)).filter(Boolean);
      const vector=parts.length?unit(parts.reduce((acc,v)=>acc.map((x,j)=>x+v[j]),new Float32Array(256))):null;
      const scored=[];
      for(const d of docs){
        if(d.restriction||!d.primary)continue;
        const phrase=(/^[а-я]{5,}ение$/.test(q)&&d.heading.includes(q.slice(0,-2)))||q.length>2&&(' '+d.primary+' ').includes(' '+q+' ');
        let score=0,hit=0,topic=0,core=0;
        for(const word of query){
          if(!d.keys.has(word))continue;
          score+=rare(word)*(d.main.has(word)?1.5:.86);
          hit++; if(d.main.has(word))core++;
        }
        for(const [w] of fuzzy)if(d.keys.has(w)){hit++;score+=rare(w)*.70;}
        for (const skill of intent)if(d.skills.has(skill)){
          topic++;
          const broad=['turn','brake','slow','line','lean','timing'].includes(skill);
          score+=(d.strong.has(skill)?1:.6)*(broad?3.4:7);
        }
        const sim=vector&&d.vec?cosine(vector,d.vec):0;
        if(!phrase&&!topic&&!hit&&sim<.73)continue;
        if(!phrase&&!topic&&hit<Math.min(query.size,2)&&sim<.60)continue;
        if(intent.size>1&&topic===0&&!phrase&&hit<2)continue;
        if(phrase)score+=12;
        if(q.length>4&&d.heading.replaceAll(' ','').includes(compact))score+=6;
        if(intent.size){
          const focused=[...intent].filter(k=>d.focus.has(k));
          score+=focused.length*3.3;
          if(d.indexed&&focused.length)score+=4;
          if(focused.length===intent.size&&intent.size>1)score+=5;
          if(intent.has('counter')&&/контр ?рул/.test(d.heading)&&d.focus.has('self'))score+=8;
          if(topic===0&&!phrase)score*=.44;
          if(intent.has('turnback')&&tight&&/ограничен|узк|двор|тесн/.test(d.heading))score+=7;
          if(intent.has('slow')&&balance&&/равновес|баланс|(?:^| )медленн/.test(d.heading))score+=8;
          if(intent.has('brake')&&hasStop&&/останов/.test(d.heading))score+=9;
          if(intent.has('turn')&&firstSteps&&/перв|начинающ|минимальн/.test(d.heading))score+=8;
          if(intent.has('self')&&/саморул|self steer/.test(d.heading))score+=7;
          if(intent.has('grip')&&/хват.{0,15}рукоят/.test(d.heading))score+=7;
          if(intent.has('slalom')&&/траектор|лини|змей/.test(q)&&/траектор|правильн/.test(d.heading))score+=6;
          if(intent.has('throttle')&&/люфт|свободн.{1,6}ход/.test(d.heading))score+=12;
          if(intent.has('balance')&&/исследован/.test(d.heading))score+=9;
          if(intent.has('clutch')&&/старте|трога|трону/.test(d.heading))score+=5;
        }
        if(numericAngle&&/90 град|прямым угл/.test(d.heading))score+=14;
        if(d.auto)score*=.73;
        if(query.size&&core===query.size)score+=4;
        if(intent.size&&topic===intent.size)score+=5;
        if(d.annotated)score+=3.3;
        if(d.vec&&vector)score+=Math.max(-2,Math.min(12,(sim-.43)*32));
        if(d.primary.length>140)score*=.92;
        if(!d.day)score*=.95;
        if(!topic&&!core&&!phrase&&sim<.60&&query.size>1)score*=.74;
        if(score>=2.2||phrase||hit===query.size&&hit>0)scored.push({d,score});
      }
      scored.sort((a,b)=>b.score-a.score||b.d.id-a.d.id);
      return scored.filter(x=>x.score>=Math.min(8,(scored[0]?.score||0)*.32)).map(x=>x.d);
    }
    function similar(id){
      const item=byId.get(id);
      if(!item?.vec)return [];
      return docs.filter(d=>d.vec&&d!==item&&d.primary&&!d.restriction)
        .map(d=>({d,score:cosine(item.vec,d.vec)})).filter(x=>x.score>.52)
        .sort((a,b)=>b.score-a.score).slice(0,9).map(x=>x.d);
    }
    return {docs,search,similar,byId,data,semantic:vectors.size>0,archive:docs.filter(d=>d.day)};
  }
  // One bundled snapshot is always available. Only a newer, complete index can replace it.
  const BUNDLE={"videos": "1c8f1d3b6c3ef82e432e93c9f2dadfb70d66000b96a093e9034fbcdf1719a237", "latent": "f610fd73bc0aaa387eed5665c428fa423f0116a84aeac5cf153138358b2019af", "speech": "38d8624a16417b62151e4df474531abc562fb9ec48cfa00ba40dae4c25333201"};
  const source='https://raw.githubusercontent.com/rockyversus/rockyversus.github.io/leonov-video-index/leonov/';
  async function json(file,ms) {
    const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),ms);
    try {
      const res=await fetch(file,{credentials:'omit',referrerPolicy:'no-referrer',signal:abort.signal});
      if(!res.ok)throw Error('Missing catalogue');
      return await res.json();
    }finally{ clearTimeout(timer); }
  }
  async function load(apply) {
    const guide=json('guide.json?v=12',6500).catch(()=>({}));
    const bundled=Promise.all([json('videos.json?v=12',6500).then(validate),guide,
      json('latent.json?v=12',6500).catch(()=>null),json('speech.json?v=12',6500).catch(()=>({}))]);
    const revision=json(source+'revision.json',6500).catch(()=>null);
    let current;
    try {
      const args=await bundled;
      current=create(...args);
      apply(current);
    } catch {}
    const rev=await revision;
    if(current&&rev?.videos===BUNDLE.videos&&rev?.latent===BUNDLE.latent&&rev?.speech===BUNDLE.speech)return;
    if(current&&!rev)return;
    const next=await json(source+'videos.json',8000).then(validate).catch(()=>null);
    if(!next||current&&(next.last<current.data.last||next.rows.length<current.archive.length*.95)) {
      if(!current)throw Error('Offline');
      return;
    }
    const [labels,emb,speech]=await Promise.all([guide,json(source+'latent.json',7000).catch(()=>null),
        json(source+'speech.json',7000).catch(()=>({}))]);
    apply(create(next,labels,emb,speech));
  }
  return {create,validate,tags,norm,load};
})();
if(typeof module!=='undefined')module.exports=VideoArchive;
