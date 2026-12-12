// Reviewed pronunciations from the AI Studio pilot. No model or product is
// inferred from a brand. Preserve unknown words rather than drop a revision.
const names = {
  TCX:'ти си икс|тиси икс|тисиикс|тцх|тсх', SULAITE:'сулайт|сулаит|сулайте',
  SCOYCO:'скойко|ской ко', MOTOWOLF:'мотоволф|мотовольф',
  BENKIA:'бенкиа|бенкия', DUHAN:'духан', Alpinestars:'альпинстарс|алпинстарс|альпин старс',
  Arai:'арай|араи', SHOEI:'шои|шой|шоей|шуи', FIVE:'файв', 'REV’IT!':'ревит|рев ит|rev it|revit',
  LS2:'эл эс два|эл эс 2|лс 2', Forma:'форма', Dainese:'дайнез|дайнезе|дайнесе',
  Sidi:'сиди', AGV:'агв|эй джи ви', HJC:'эйч джей си|нжс', Shark:'шарк'
};
const parts = {
  Street:'стрит', WP:'вп|впэ|дабл ю пи', 'S-TR1':'с тр 1|стр 1|эс ти эр один',
  SMX:'смх|эс эм икс', Adventure:'адвенчер|адвенчур', Low:'лоу', Stinger:'стингер',
  Evo:'эво|ево', Flow:'флоу', Quantic:'квантик|куантик', 'Tour-X5':'тур х 5|тур икс пять',
  'GT-Air':'гт эйр|джи ти эйр|джити эйр', RFX:'рфх|эр эф икс|эрэфикс', RSX:'рсх|эр эс икс',
  'SP-8':'сп 8|сп8', Eclipse:'эклипс', Travel:'тревел|трэвел', MP:'мп|эм пи', Sand:'санд|сэнд',
  H2O:'н 2 о|аш 2 о', Philly:'филли', Drystar:'драйстар', Andes:'андес', GTX:'гтх|джи ти икс',
  'Gore-Tex':'гортекс|гор текс', Airflow:'аирфлоу|эйрфлоу|аир флоу|эйр флоу',
  Air:'эйр|аир', Pro:'про', Plus:'плюс', B:'б|би', SH:'ш', MT:'мт|эм ти', HDF:'хдф',
  TRICKS:'трикс', Stunt:'стант', Surround:'сурраунд', Clima:'клима', Performer:'перформер',
  K:'к', DX:'дх', TFX:'тфх|ти эф икс', Douglas:'дуглас|даглас', Apex:'апекс',
  V:'в|ви', '1':'один|одна', '2':'два|две', '3':'три', '4':'четыре', '5':'пять', '6':'шесть',
  '7':'семь', '8':'восемь'
};
const words = new Map();
for(const [name,variants] of Object.entries({...names,...parts})){
  for(const v of [name,...variants.split('|')])words.set(v.toLowerCase(),name);
}
// Skip conversational words only when an explicit brand and a second term
// remain. Preserve a vague input like "Кажется, Sailun" for web search.
const intro=/^(?:кажется|вроде|называется|называются|линейка|серия|ищу|фирма|фирмы|марки|модели|название|бренд|бренда)$/u;
const brands=new Set(Object.keys(names).map(t=>t.toLowerCase()));
const filler=/^(?:мотоботинки|мотоботы|ботинки|мотокеды|кеды|мотосапоги|сапоги|мотообувь|мотошлем|шлем|мотоперчатки|перчатки|мотокуртка|куртка|мотоштаны|штаны|мотобрюки|брюки|мотоджинсы|джинсы|мото|модель|марка|белый|белые|белая|черный|черная|черные|городские|туристические|водостойкие|летние|размер)$/u;
export const key = s=>s.toLowerCase().replace(/[^a-zа-яё0-9]+/gu,'');
export function normalizeName(raw) {
  if(!/[а-яё]/i.test(raw))return raw;
  const input=raw.normalize('NFC').toLowerCase().replaceAll('ё','е')
    .replace(/(?:^|\s)размер\s+(?:\d{2}|x{0,3}[sml])(?=\s|$)/g,' ')
    .replace(/([а-я])(\d)/g,'$1 $2').replace(/(\d)([а-я])/g,'$1 $2')
    .replace(/([а-я])[-‐‑–](?=[а-я])/g,'$1 ')
    .replace(/([а-я])[-‐‑–](?=\d)/g,'$1 -')
    .split(/[\s,;:!?()"«»]+/u).filter(Boolean);
  const out=[];let hasIntro=false;
  for(let i=0;i<input.length;){
    let match;
    for(let n=Math.min(4,input.length-i);n>0;n--){
      const term=input.slice(i,i+n).join(' ');
      if(words.has(term)){match=words.get(term);i+=n;break}
    }
    if(match){out.push(match);continue}
    const t=input[i++];
    if(intro.test(t)){hasIntro=true;continue}
    if(filler.test(t))continue;
    if(!/^[a-z0-9.’'&+-]+$/i.test(t))return raw;
    out.push(t.toUpperCase());
  }
  if(hasIntro&&(out.length<2||!brands.has(out[0].toLowerCase())))return raw;
  if(!out.length||!out.some(t=>/[a-z]/i.test(t)))return raw;
  return out.join(' ').replace(/\b(MT|SH|RFX|TFX|MP|K|DX|B|V) (\d+)/g,'$1$2')
    .replace(/\b(MT\d+) (WP|RR)\b/g,'$1$2')
    .replace(/\b(SMX|DX) (\d+)/g,'$1-$2').replace(/\bHDF (SH\d+)/g,'HDF-$1')
    .replace(/ (\-\d+)\b/g,'$1');
}
