import {availability,searchBoots,messages,inTitle,sourceStatus} from '../motorpg-web-lab/search.mjs?v=5';
import {key} from '../motorpg-web-lab/names.mjs?v=2';
const $=id=>document.getElementById(id);
const tag=(name,text)=>{const e=document.createElement(name);e.textContent=text;return e};
const buttons=[],counts={tried:0,received:0,plain:0,combined:0,valid:0};
let enabled=false;
const attempts=new Map();
function grade(rows,targets){
  return rows.some(r=>targets.some(t=>{
    const [brand,...model]=t.split(' ');
    return inTitle(r,{brand,model:model.join(' ')});
  }));
}
function nameOf(row){return row.brand&&row.model?row.brand+' '+row.model:row.title}
function link(url,text){const a=tag('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
async function run(example,b){
  const first=!attempts.has(b), attempt=attempts.get(b)||{};
  attempts.set(b,attempt);
  buttons.forEach(x=>x.disabled=true);$('score').textContent='Проверяем «'+example.q+'»…';
  try{
    // Send the same raw query to both arms. The expected answer stays in this tab.
    const d=await searchBoots(example.q,example.q,enabled,AbortSignal.timeout(26000),undefined,attempt);
    const plain=grade(d.regular,example.expect),combined=grade(d.candidates,example.expect);
    if(!attempt.counted)counts.tried++;
    const received=d.provider==='parsed'||d.provider==='uncertain';
    const failed=d.baseError||d.extraError||(enabled&&!received);
    if(!failed){
      counts.valid++;
      counts.plain+=Number(plain);
      counts.combined+=Number(combined);
    }
    if(!attempt.counted)counts.received+=Number(received);
    attempt.counted=true;
    const retryable=first&&d.baseError&&d.baseError!=='web_limit'&&(!enabled||received);
    if(retryable)b.textContent='Повторить веб-поиск · '+example.description;
    else {b.dataset.done='yes';b.textContent=example.description}
    const a=tag('article','');a.className='card';
    a.append(tag('h3',example.q));
    const p=tag('p',failed?'Без оценки':'Обычный поиск '+(plain?'✓':'—')+(enabled?' · С уточнением '+(combined?'✓':'—'):''));
    p.className=!failed&&combined?'positive':'muted';a.append(p);
    const note=enabled?(messages[failed?d.provider:d.gemini]||messages.unavailable):'Без Gemini.';
    a.append(tag('p',note));
    if(d.baseError||d.extraError)a.append(tag('p',sourceStatus(d)));
    if(enabled&&received){
      const hint=attempt.gem.hint;
      const same=hint&&example.expect.some(t=>key(t)===key(nameOf(hint)));
      a.append(tag('p',same?'Марка и модель в ответе Gemini совпали с эталоном.':
        hint?'Разбор отличается от эталона.':'Точной подсказки нет.'));
    }
    if(retryable)a.append(tag('p','Можно повторить только веб-поиск той же кнопкой. Квота Gemini не расходуется.'));
    const list=tag('ol','');
    for(const item of d.candidates){
      if(!item.sourceUrl?.startsWith('https://'))continue;
      const li=tag('li','');li.append(link(item.sourceUrl,item.title||nameOf(item)));list.append(li);
    }
    a.append(list);
    const best=d.candidates.find(x=>x.brand&&x.model);
    if(best){
      const target=new URL('../motorpg-web-lab/?slot=boots',location.href);
      target.hash=new URLSearchParams({q:nameOf(best)}).toString();
      a.append(link(target.href,'Сверить по фото · '+nameOf(best)));
    }
    if(d.gemini==='verified'&&key(nameOf(d.candidates[0]))!==key(d.regular[0]?nameOf(d.regular[0]):''))a.append(tag('p','Первый вариант изменился.'));
    if(d.baseError){
      const states=Object.values(d.providers||{}).map(x=>typeof x==='number'?String(x):
        /^(?:http_[0-9]{3}|transport|timeout|format|network|oversize|provider_error|unavailable|redirect|stream|limit)$/.test(x)?x:'недоступно');
      if(states.length)a.append(tag('small','Parallel · '+states.join(' / ')));
    }
    attempt.article?.remove();attempt.article=a;
    $('results').hidden=false;$('answers').prepend(a);
    const hits=counts.valid?'Совпадения без Gemini — '+counts.plain+'/'+counts.valid+
      (enabled?', с уточнением — '+counts.combined+'/'+counts.valid+'.':'.'):'Пока нет результатов для оценки.';
    $('score').textContent='Проверено '+counts.tried+'/10. '+hits+
      (enabled?' Ответов Gemini — '+counts.received+'.':'')+
      (counts.tried>counts.valid?' Без оценки из-за недоступности сервисов — '+(counts.tried-counts.valid)+'.':'');
  }catch{$('score').textContent='Сбой проверки. Повторите позже.'}
  finally{buttons.forEach(x=>x.disabled=!!x.dataset.done)}
}
async function start(){
  const [status,data]=await Promise.all([availability(),fetch('queries.json').then(r=>r.json())]);
  const manualOff=new URLSearchParams(location.search).get('mode')==='web';
  enabled=status==='ready'&&!manualOff;
  $('ordinary').hidden=!enabled;
  $('status').textContent=manualOff?'Только веб-поиск. Запросы в Gemini отключены.':enabled?'Включён режим сравнения с Gemini 3.5 Flash-Lite.':(messages[status]||messages.off)+' Доступна проверка обычного поиска.';
  for(const example of data.queries){
    const b=tag('button',example.description);b.onclick=()=>run(example,b);buttons.push(b);$('cases').append(b);
  }
}
start().catch(()=>{$('status').textContent='Не удалось загрузить тестовые фразы. Перейдите в поиск по фото.'});
