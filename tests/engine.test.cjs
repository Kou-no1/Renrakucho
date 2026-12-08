const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../engine.js');
const checks = [
 ['unique ids',()=>new Set(E.templates.map(t=>t.id)).size===E.templates.length],
 ['valid groups',()=>E.templates.every(t=>E.groups.some(g=>g[0]===t.group))],
 ['all template texts',()=>E.templates.every(t=>E.build(t.id).length>10&&!E.build(t.id).includes('{child}'))],
 ['reply filter',()=>E.search().every(t=>t.mode==='reply')],
 ['out filter',()=>E.search({mode:'out'}).every(t=>t.mode==='out')],
 ['query',()=>E.search({query:'宿題'}).some(t=>t.id==='homework')],
 ['multi query',()=>E.search({query:'宿題 質問'}).some(t=>t.id==='homework-question')],
 ['favorite filter',()=>E.search({mode:'all',favorites:['absence']}).length===1],
 ['empty favorites',()=>E.search({favorites:[]}).length===0],
 ['suggest',()=>E.suggest('熱があり欠席します').some(t=>t.id==='absence')],
 ['no suggestion',()=>E.suggest('').length===0],
 ['anonymous',()=>E.build('anxiety').includes('お子さん')],
 ['name',()=>E.build('anxiety',{name:'A',honorific:'くん'}).includes('Aくん')],
 ['no duplicate suffix',()=>E.build('anxiety',{name:'Aさん'}).includes('Aさん')&&!E.build('anxiety',{name:'Aさん'}).includes('Aさんさん')],
 ['literal replacement',()=>E.build('anxiety',{name:'$&'}).includes('$&さん')],
 ['detail',()=>E.build('absence',{length:'detail'}).length>E.build('absence',{length:'normal'}).length],
 ['short',()=>E.build('absence',{length:'short'}).length<E.build('absence',{length:'normal'}).length],
 ['fact',()=>E.build('absence',{fact:'プリントは保管しています'}).includes('プリントは保管しています。')],
 ['no invented actions',()=>!E.build('fight').includes('指導しました')],
 ['risk template',()=>E.assess({id:'bullying',draft:'ご連絡ありがとうございます'}).sensitive],
 ['risk memo',()=>E.assess({id:'absence',message:'いじめが心配です',draft:'返信'}).sensitive],
 ['urgent',()=>E.assess({message:'呼吸困難',draft:'返信'}).urgent],
 ['placeholder',()=>E.assess({draft:'〇〇の件'}).placeholder],
 ['copy review',()=>!E.canCopy({id:'absence',draft:'返信'})],
 ['copy normal',()=>E.canCopy({id:'absence',draft:'返信',reviewed:true})],
 ['copy risk',()=>!E.canCopy({id:'bullying',draft:'返信',reviewed:true})],
 ['copy risk reviewed',()=>E.canCopy({id:'bullying',draft:'返信',reviewed:true,safetyReviewed:true})],
 ['copy stale',()=>!E.canCopy({draft:'返信',reviewed:true,stale:true})],
 ['copy placeholder',()=>!E.canCopy({draft:'【要確認】',reviewed:true})],
 ['specific prompt',()=>E.assess({id:'praise-out',draft:'返信'}).needsSpecific]
];
for(const [name, check] of checks) test(name,()=>assert.ok(check()));

test('care route shows only sensitive replies',()=>{const c=E.routeConfig('care');assert.equal(c.mode,'reply');assert.ok(E.search(c).length>0);assert.ok(E.search(c).every(t=>t.risk&&t.mode==='reply'));});
test('favorites route spans both modes',()=>{const c=E.routeConfig('favorites');assert.equal(c.onlyFavorites,true);assert.equal(E.search({...c,favorites:['absence','event-out']}).length,2);});
test('invalid route defaults safely',()=>assert.deepEqual(E.routeConfig('__proto__'),E.routeConfig('reply')));
test('urgent language always triggers additional review',()=>{const r=E.assess({message:'意識がない',draft:'確認します。'});assert.ok(r.urgent&&r.sensitive);assert.equal(E.canCopy({message:'意識がない',draft:'確認します。',reviewed:true}),false);});

test('80 templates and 55 replies',()=>{assert.equal(E.templates.length,80);assert.equal(E.search().length,55);assert.equal(E.search({mode:'out'}).length,25);});
test('combined ids deduplicate and reject outgoing or unknown ids',()=>assert.deepEqual(E.replyIds(['absence','absence','event-out','missing','homework']),['absence','homework']));
test('maximum four valid replies',()=>assert.equal(E.replyIds(['absence','fever','recovery','homework','forgot']).length,4));
test('combined blank and single selection behavior',()=>{assert.equal(E.buildMany([]),'');assert.equal(E.buildMany(['absence']),E.build('absence'));});
test('combine respects selected topic order and one closing',()=>{const x=E.buildMany(['absence','homework']);assert.ok(x.indexOf('欠席の件')<x.indexOf('宿題について'));assert.equal(x.split('どうぞよろしくお願いいたします。').length,2);});
test('combined fact appended only once',()=>{const x=E.buildMany(['absence','homework'],{fact:'プリントを保管しています'});assert.equal(x.split('プリントを保管しています。').length,2);});
test('combined child name and honorific',()=>assert.ok(E.buildMany(['bullying','morning'],{name:'A',honorific:'くん'}).includes('Aくん')));
test('risk assessment checks non-first selected template even after manual edit',()=>{assert.ok(E.assess({id:'absence',ids:['absence','accommodation'],draft:'ご連絡ありがとうございます。'}).sensitive);assert.equal(E.canCopy({id:'absence',ids:['absence','accommodation'],draft:'ご連絡ありがとうございます。',reviewed:true}),false);});
test('combined risk review permits copy only when confirmed',()=>assert.ok(E.canCopy({ids:['absence','accommodation'],draft:'ご連絡ありがとうございます。',reviewed:true,safetyReviewed:true})));
test('new specific outgoing templates request confirmed details',()=>assert.ok(E.assess({id:'support-progress-out',draft:'経過を共有します。'}).needsSpecific));
test('all added rows have valid group and draft',()=>assert.ok(E.templates.slice(56).every(t=>E.groups.some(g=>g[0]===t.group)&&E.build(t.id).length>10)));
test('combined length controls additional detail',()=>assert.ok(E.buildMany(['absence','homework'],{length:'detail'}).length>E.buildMany(['absence','homework'],{length:'short'}).length));
