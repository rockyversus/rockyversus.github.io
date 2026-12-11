// Run with: node motorpg-beta-26b7/tests/fitting-domain.test.js
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const context=vm.createContext({crypto:require('node:crypto'),structuredClone,TextEncoder,TextDecoder,btoa,atob,console,setTimeout});
vm.runInContext(['library.js','garage.js','fitting.js'].map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n')+'\nglobalThis.API={Fitting,emptyGarage,example,newItem,validateGarage,readGarage,mergeGarages,project,legacyGarage,encode,storageWrite};',context);
const {Fitting:F,emptyGarage,example,newItem,validateGarage,readGarage,mergeGarages,project,legacyGarage,encode}=context.API;
const plain=v=>JSON.parse(JSON.stringify(v));
const tests=[];
function test(name,fn){fn();tests.push(name);console.log('PASS '+name);}
const clone=v=>structuredClone(v);
const ownSet=(g,name)=>g.sets.find(s=>s.name===name);
const itemAt=(g,set,slot)=>g.items.find(i=>i.id===set.slots[slot]);

test('v2 migration keeps existing IDs, ownership, active set and private notes',()=>{
 const old=example();old.version=2;delete old.plans;delete old.dismissed;old.items[0].note='Личная запись';
 const next=readGarage(old);assert.equal(next.version,3);assert.deepEqual(plain(next.items),plain(old.items));
 assert.deepEqual(plain(next.sets),plain(old.sets));assert.equal(next.active,old.active);assert.equal(next.plans.length,0);
});
test('unknown future files are rejected before an existing garage is changed',()=>{
 const g=example(),before=JSON.stringify(g);assert.throws(()=>readGarage({...g,version:4}));assert.equal(JSON.stringify(g),before);
});
test('a visual plan in an empty garage creates no owned item or real equipment',()=>{
 const g=emptyGarage(),before=JSON.stringify(g),s=F.createDraft(g,g.active,{candidate:F.resolveModel('tcx-s-tr1-wp')});
 const out=F.savePlan(g,s);assert.equal(out.garage.items.length,0);assert.deepEqual(plain(out.garage.sets),plain(g.sets));
 assert.equal(out.garage.plans.length,1);assert.equal(out.plan.changes.boots.name,'TCX S-TR1 WP');assert.equal(JSON.stringify(g),before);
});
test('the own pair is preferred and applying it preserves the source set and item count',()=>{
 const g=example(),city=ownSet(g,'Город'),sport=ownSet(g,'Спорт'),originalCity=itemAt(g,city,'boots'),source=itemAt(g,sport,'boots');
 const found=F.taskCandidates(g,'boots-no-laces',city.id);assert.equal(found.candidates[0].ownedId,source.id);
 const s=F.createDraft(g,city.id,{candidate:found.candidates[0],goal:'boots-no-laces'}),next=F.applyOwned(g,s);
 assert.equal(next.items.length,g.items.length);assert.equal(ownSet(next,'Город').slots.boots,source.id);assert.equal(ownSet(next,'Спорт').slots.boots,source.id);
 assert(next.items.some(i=>i.id===originalCity.id));assert.equal(city.slots.boots,originalCity.id);
});
test('changing a colour forbids treating the visual variant as the owned physical pair',()=>{
 const g=example(),s=F.createDraft(g,g.active,{candidate:F.taskCandidates(g).candidates[0]});s.changes.boots.color='red';
 assert.equal(F.canApplyOwned(g,s),false);assert.throws(()=>F.applyOwned(g,s));assert.equal(F.savePlan(g,s).garage.items.length,g.items.length);
});
test('two visually identical owned pairs remain distinguishable and are not implicitly chosen',()=>{
 const g=example(),source=itemAt(g,ownSet(g,'Спорт'),'boots');g.items.push({...source,id:'second-physical-pair'});
 const candidate=F.resolveModel('tcx-s-tr1-wp'),matches=F.ownedMatches(g,candidate);assert.equal(matches.length,2);
 const s=F.createDraft(g,g.active,{candidate});assert.equal(s.changes.boots.ownedId,undefined);assert.equal(F.canApplyOwned(g,s),false);
 const chosen=F.selectCandidate(s,matches.find(i=>i.ownedId==='second-physical-pair'),g);assert.equal(F.canApplyOwned(g,chosen),true);
});
test('a saved comparison is stable after its current garage has changed',()=>{
 const g=example(),s=F.createDraft(g,g.active,{candidate:F.taskCandidates(g).candidates[0]}),out=F.savePlan(g,s),before=plain(out.plan.base);
 const jacket=itemAt(out.garage,ownSet(out.garage,'Город'),'jacket');jacket.color='blue';
 const opened=F.openPlan(out.garage,out.plan.id);assert.deepEqual(plain(opened.base),before);assert.equal(F.baseChanged(out.garage,opened),true);assert.equal(F.canApplyOwned(out.garage,opened),false);
 const rebased=F.rebase(opened,out.garage,out.garage.active);assert.equal(F.scene(rebased,true).jacket.color,'blue');assert.equal(rebased.changes.boots.name,'TCX S-TR1 WP');assert.equal(rebased.planId,out.plan.id);
});
test('saving the same proposal is idempotent and updating a plan preserves its ID',()=>{
 const g=emptyGarage(),s=F.createDraft(g,g.active,{candidate:F.resolveModel('tcx-s-tr1-wp')}),a=F.savePlan(g,s),b=F.savePlan(a.garage,s);
 assert.equal(b.garage.plans.length,1);assert.equal(a.plan.id,b.plan.id);assert.equal(b.created,false);
 const opened=F.openPlan(b.garage,b.plan.id);opened.constraint='waterproof';const c=F.savePlan(b.garage,opened);
 assert.equal(c.plan.id,a.plan.id);assert.equal(c.garage.plans.length,1);assert.equal(c.plan.constraint,'waterproof');
});
test('whole Sport look keeps the personal motorcycle and cannot equip five unowned items',()=>{
 const g=example(),bike=itemAt(g,ownSet(g,'Город'),'bike'),s=F.createDraft(g,g.active,{lookId:'sport'});
 assert.equal(Object.keys(s.changes).length,5);assert.equal(F.scene(s,true).bike.ownedId,bike.id);assert.equal(F.canApplyOwned(g,s),false);
 assert.equal(F.savePlan(g,s).garage.items.length,g.items.length);
});
test('compare-only unknown name survives a private plan but never becomes an owned item',()=>{
 const g=emptyGarage(),s=F.createDraft(g,g.active,{candidate:F.resolveModel('tcx-s-tr1-wp'),constraint:'waterproof'});
 s.reference=F.item(newItem('boots','Мои серые ботинки'));const out=F.savePlan(g,s),opened=F.openPlan(out.garage,out.plan.id);
 assert.equal(F.scene(opened,false).boots.name,'Мои серые ботинки');assert.equal(out.garage.items.length,0);assert.equal(F.compare(opened,'boots').constraintStatus,'У кандидата заявлено');
});
test('personal round-trip includes plans, but every guest projection excludes intentions and private fields',()=>{
 const g=example();g.items[0].note='PRIVATE_NOTE_SENTINEL';
 const rec=F.recommendation(g),s=F.createDraft(g,g.active,{candidate:rec.candidates[0],goal:rec.goal,ruleKey:rec.key});s.reference=F.item(newItem('helmet','PRIVATE_PLAN_SENTINEL'));
 const out=F.savePlan(F.dismiss(g,rec.key),s),restored=readGarage(plain(out.garage));assert.equal(restored.plans.length,1);assert.equal(restored.dismissed.length,1);
 for(const scope of ['items','set','all']){const publicJson=JSON.stringify(project(restored,scope,new Set(['gloves'])));for(const marker of ['PRIVATE_NOTE_SENTINEL','PRIVATE_PLAN_SENTINEL','plans','dismissed','boots-no-laces','ownedId'])assert.equal(publicJson.includes(marker),false,marker);}
});
test('import conflicts remap set and owned IDs and repeated merge adds no duplicate plan',()=>{
 const incoming=example(),s=F.createDraft(incoming,incoming.active,{candidate:F.taskCandidates(incoming).candidates[0]}),saved=F.savePlan(incoming,s).garage;
 const base=clone(incoming);base.items.forEach(i=>i.color='red');base.sets.forEach(s=>s.name+=' другая');
 const merged=mergeGarages(base,saved),plan=merged.plans[0];assert.notEqual(plan.base.setId,saved.plans[0].base.setId);assert.notEqual(plan.changes.boots.ownedId,saved.plans[0].changes.boots.ownedId);
 assert(merged.items.some(i=>i.id===plan.changes.boots.ownedId));assert(merged.sets.some(s=>s.id===plan.base.setId));
 const twice=mergeGarages(merged,saved);assert.equal(twice.items.length,merged.items.length);assert.equal(twice.sets.length,merged.sets.length);assert.equal(twice.plans.length,1);
});
test('same plan ID with different content preserves both plans and repeated import is idempotent',()=>{
 const g=emptyGarage(),s=F.createDraft(g,g.active,{candidate:F.resolveModel('tcx-s-tr1-wp')}),a=F.savePlan(g,s).garage,b=clone(a);
 b.plans[0].constraint='waterproof';const merged=mergeGarages(a,b);assert.equal(merged.plans.length,2);assert.equal(new Set(merged.plans.map(p=>p.id)).size,2);
 assert.equal(mergeGarages(merged,b).plans.length,2);
});
test('an import conflict never collapses distinct owned pairs with the same model and colour',()=>{
 const incoming=example(),pair=itemAt(incoming,ownSet(incoming,'Спорт'),'boots');
 const duplicate={...pair,id:'another-owned-pair'};incoming.items.push(duplicate);
 const session=F.createDraft(incoming,incoming.active,{candidate:pair}),source=F.savePlan(incoming,session).garage;
 const base=clone(incoming);base.items.find(i=>i.id===pair.id).color='red';
 const merged=mergeGarages(base,source),imported=merged.plans[0].changes.boots.ownedId;
 assert.notEqual(imported,duplicate.id);assert.notEqual(imported,pair.id);
 assert.equal(merged.items.filter(i=>i.slot==='boots'&&i.name===pair.name).length,3);
 const twice=mergeGarages(merged,source);assert.equal(twice.items.length,merged.items.length);assert.equal(twice.plans.length,1);
});
test('deleted original sets and items retain their snapshot but cannot bind to a foreign same-ID object',()=>{
 const source=example(),plan=F.savePlan(source,F.createDraft(source,source.active,{candidate:F.taskCandidates(source).candidates[0]})).plan;
 const sourceOnly=emptyGarage();sourceOnly.plans=[plan];
 const base=emptyGarage(),foreign=newItem('boots','TCX S-TR1 WP');foreign.id=plan.changes.boots.ownedId;base.items.push(foreign);base.sets[0].slots.boots=foreign.id;
 const merged=mergeGarages(base,sourceOnly),p=merged.plans[0];assert.equal(p.base.setId,null);assert.equal(p.changes.boots.ownedId,undefined);assert.equal(p.changes.boots.name,'TCX S-TR1 WP');
 assert.equal(F.canApplyOwned(merged,F.openPlan(merged,p.id)),false);
});
test('legacy v1 remains readable and repeat imports do not duplicate ownership',()=>{
 const hash='#v1.'+encode(['Прежний',null,[['quantic','black'],['apex','black'],['rfx1','bw'],['street','black']]]);
 const a=mergeGarages(emptyGarage(),legacyGarage(hash)),b=mergeGarages(a,legacyGarage(hash));
 assert.equal(a.version,3);assert.equal(b.items.length,4);assert.equal(b.sets.length,a.sets.length);
 const later=readGarage(plain(a)),session=F.createDraft(later,later.active,{candidate:F.resolveModel('tcx-s-tr1-wp')}),saved=F.savePlan(later,session).garage;
 assert.equal(mergeGarages(a,saved).plans.length,1);
});
test('dismissal survives export and belongs only to the original item context',()=>{
 let g=example();const rec=F.recommendation(g);g=F.dismiss(g,rec.key);assert.equal(F.recommendation(g),null);
 const restored=readGarage(plain(g));assert.equal(F.recommendation(restored),null);
 const current=itemAt(restored,ownSet(restored,'Город'),'boots');current.color='white';assert(F.recommendation(restored));
});
test('empty drafts, missing facts and unknown public IDs remain safe',()=>{
 const g=emptyGarage(),s=F.createDraft(g,g.active,{slot:'boots'});assert.equal(F.sameEquipped(g,s),false);assert.equal(F.canApplyOwned(g,s),false);assert.equal(F.compare(s,'boots').facts.length,0);assert.throws(()=>F.savePlan(g,s));
 const bike=F.createDraft(g,g.active,{slot:'bike'});assert.equal(F.scene(bike,true).bike,undefined);
 assert.equal(F.resolveModel('private-or-unknown-id'),null);
});
test('changing the illustration never claims a physical model acquired a lower shaft',()=>{
 const candidate=F.resolveModel('tcx-s-tr1-wp');candidate.type='city';
 const result=F.comparison(F.resolveModel('tcx-street-3-wp'),candidate,'low');
 assert.equal(result.constraintStatus,'На иллюстрации — низкий силуэт');assert(result.assessment.includes('не подтверждает высоту реальной модели'));
});
async function storageFailureChecks(){
 for(const phase of ['transaction','get','put']){
  const quota=new DOMException('Storage quota exceeded','QuotaExceededError'),escaped=[];let aborts=0;
  const tx={
   abort(){aborts++;queueMicrotask(()=>tx.onabort?.());},
   objectStore(){return {
    get(){
     if(phase==='get')throw quota;
     const request={result:undefined};
     queueMicrotask(()=>{try{request.onsuccess();}catch(error){escaped.push(error);tx.error=error;tx.onabort?.();}});
     return request;
    },
    put(){throw quota;}
   };}
  };
  context.mockDB={transaction(){if(phase==='transaction')throw quota;return tx;}};
  vm.runInContext('dbPromise=Promise.resolve(globalThis.mockDB)',context);
  let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('storageWrite did not settle')),250);});
  try{await assert.rejects(Promise.race([context.API.storageWrite(emptyGarage(),0,'own'),timeout]),error=>error===quota);}
  finally{clearTimeout(timer);}
  assert.equal(escaped.length,0);assert.equal(aborts,phase==='transaction'?0:1);
 }
 const name='synchronous transaction/get/put failures reject and abort without an uncaught event';
 tests.push(name);console.log('PASS '+name);console.log(tests.length+' domain checks passed.');
}
storageFailureChecks().catch(error=>{console.error(error);process.exitCode=1;});
