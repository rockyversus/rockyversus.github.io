// Product identifiers stay intact. Only the category depends on the search engine.
const kinds={
  helmet:['мотошлем','motorcycle helmet'],
  jacket:['мотокуртка','motorcycle jacket'],
  gloves:['мотоперчатки','motorcycle gloves'],
  pants:['мото штаны','motorcycle pants'],
  boots:['мотоботы','motorcycle boots']
};

// An English category can also arrive pasted alongside a model.
export function productName(text){
  return text.replace(/\b(?:motorcycle|motorbike|moto)\s+(?:pants|trousers|boots|shoes|gloves|helmets?|jackets?)\b/gi,' ')
    .replace(/\s+/g,' ').trim();
}

export function imageLinks(name,slot){
  const [ru,en]=kinds[slot];
  const item=productName(name);
  const yandex=[item,ru].filter(Boolean).join(' '),google=[item,en].filter(Boolean).join(' ');
  return [
    {engine:'Яндекс',query:yandex,url:'https://yandex.ru/images/search?'+new URLSearchParams({text:yandex})},
    {engine:'Google',query:google,url:'https://www.google.com/search?'+new URLSearchParams({udm:'2',q:google})}
  ];
}
