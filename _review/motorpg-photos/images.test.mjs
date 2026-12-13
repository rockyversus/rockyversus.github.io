import test from 'node:test';
import assert from 'node:assert/strict';
import {imageLinks,productName} from '../../motorpg-web-lab/images.mjs';
import {normalizeName} from '../../motorpg-web-lab/names.mjs';

for(const [slot,item,ru,en] of [
  ['pants','LS2 MP156 Travel','мото штаны','motorcycle pants'],
  ['helmet','Arai Quantic','мотошлем','motorcycle helmet'],
  ['jacket','REV’IT! Eclipse 2','мотокуртка','motorcycle jacket'],
  ['gloves','FIVE RFX1 EVO','мотоперчатки','motorcycle gloves'],
  ['boots','SCOYCO MT038WP-2','мотоботы','motorcycle boots']
]){
  test('image links preserve the model and localize '+slot,()=>{
    const [ya,gg]=imageLinks(item,slot).map(x=>new URL(x.url));
    assert.equal(ya.origin+ya.pathname,'https://yandex.ru/images/search');
    assert.equal(gg.origin+gg.pathname,'https://www.google.com/search');
    assert.deepEqual(Object.fromEntries(ya.searchParams),{text:item+' '+ru});
    assert.deepEqual(Object.fromEntries(gg.searchParams),{udm:'2',q:item+' '+en});
  });
}

test('brand-only input and pasted categories do not duplicate the category',()=>{
  for(const raw of ['LS2','ls2 мото штаны','лс2 штаны','LS2 motorcycle pants','Motorcycle Pants LS2']){
    const name=normalizeName(productName(raw));
    assert.deepEqual(imageLinks(name,'pants').map(x=>x.query),['LS2 мото штаны','LS2 motorcycle pants']);
  }
});

test('special characters do not become extra parameters or a URL fragment',()=>{
  const item='A&B X+2 #3';
  for(const {url,query} of imageLinks(item,'boots')){
    const u=new URL(url);
    assert.equal(u.hash,'');
    assert.equal(u.searchParams.get('text')||u.searchParams.get('q'),query);
    assert.ok(query.startsWith(item+' '));
  }
});
