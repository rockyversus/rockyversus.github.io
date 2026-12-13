// Same retrieval candidates as the public search, including the labelled guide supplements.
const root='../../../leonov/';
const db=require(root+'archive.js').create(...['videos','guide','latent','speech'].map(i=>require(root+i+'.json')));
const guide=require(root+'guide.json');
console.log(JSON.stringify(db.docs.filter(d=>d.primary&&!d.restriction).map(d=>{
  const fields=[d.label,guide[d.guideId]?.[0],d.caption].filter(Boolean);
  return [d.guideId,[...new Set(fields)].join('. ')];
})));
