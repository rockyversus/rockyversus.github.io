'use strict';
const fs=require('fs');
const root='../../../leonov/';
const db=require(root+'archive.js').create(...['videos','guide','latent','speech'].map(i=>require(root+i+'.json')));
const ctrl=require(root+'_tests/archive-cases.json');
const fresh=require('../mobile/fresh.json');
const all=ctrl.concat(fresh);
const Q=require('./search.js');
const catalog=require('./fixture/catalog.json');
const reference=require('./fixture/reference.json');
const rank=Q.index(catalog,fs.readFileSync(__dirname+'/fixture/vectors.i8'));
const cosine=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)/Math.hypot(...a)/Math.hypot(...b);
function report(inputs,vectors){
  const rows=inputs.map(([q,ids],i)=>({q,ids,old:db.search(q).map(r=>r.guideId),top:rank(vectors[i])}));
  const check=reference.map((v,i)=>cosine(v,vectors[inputs.findIndex(r=>r[0]===fresh[[8,13][i]][0])]));
  console.log('RESULT: similarity to pinned reference queries',JSON.stringify(check));
  if(check.some(s=>!(s>.97)))throw Error('remote model does not match the reference');
  const threshold=Math.ceil((Math.max(...rows.slice(0,ctrl.length).filter(r=>!r.ids.length).map(r=>r.top[0][1]))+.01)*1000)/1000;
  console.log('INFO: threshold',threshold);
  const results=rows.map(({ids,old,top},i)=>{
    const lists=[old,top.map(x=>x[0]),Q.combine(old,top,threshold)].map(r=>r.slice(0,3));
    console.log('ROW '+i+' '+JSON.stringify([...lists,+top[0][1].toFixed(5)]));
    return {pos:!!ids.length,first:lists.map(r=>Number(ids.includes(r[0]))),hit:lists.map(r=>Number(r.some(id=>ids.includes(id)))),empty:lists.map(r=>Number(!r.length))};
  });
  for(const set of [results.slice(0,ctrl.length),results.slice(ctrl.length)]){
    const add=(xs,field)=>[0,1,2].map(k=>xs.reduce((s,r)=>s+r[field][k],0));
    const rel=set.filter(o=>o.pos),other=set.filter(o=>!o.pos);
    console.log('RESULT: quality '+JSON.stringify({n:rel.length,first:add(rel,'first'),first3:add(rel,'hit'),negative:other.length,empty:add(other,'empty')}));
  }
}
module.exports={report,all,ctrl,fresh};