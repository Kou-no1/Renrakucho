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

test('104 templates and 67 replies',()=>{assert.equal(E.templates.length,104);assert.equal(E.search().length,67);assert.equal(E.search({mode:'out'}).length,37);});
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

test('24 seasonal templates assigned to five periods',()=>{assert.equal(Object.keys(E.seasonById).length,24);assert.equal(E.seasons.length,5);assert.equal(E.seasons.reduce((n,s)=>n+E.search({mode:'all',season:s[0]}).length,0),24);});
test('season filter respects direction and search',()=>{assert.ok(E.search({season:'early-summer',query:'水泳'}).some(t=>t.id==='pool-question'));assert.ok(E.search({mode:'out',season:'spring'}).every(t=>t.mode==='out'&&E.seasonById[t.id]==='spring'));});
test('all 104 curated easy Japanese core and detail exist',()=>assert.ok(E.templates.every(t=>Array.isArray(E.easyById[t.id])&&E.easyById[t.id].length===2&&E.easyById[t.id].every(x=>typeof x==='string'&&x.trim().length>4))));
test('all easy drafts preserve length and render placeholders',()=>assert.ok(E.templates.every(t=>['short','normal','detail'].every(length=>{const s=E.build(t.id,{language:'easy',length,name:'A'});return s.length>5&&!s.includes('{child}');}))));
test('default language remains same',()=>assert.equal(E.build('absence'),E.build('absence',{language:'normal'})));
test('easy draft differs from standard',()=>{assert.ok(E.build('absence',{language:'easy'}).includes('学校を休むこと'));assert.ok(!E.build('absence',{language:'easy'}).includes('承知しました'));});
test('easy health handling retains school procedure',()=>{assert.ok(E.build('medication',{language:'easy',length:'short'}).includes('学校の決まり'));assert.ok(E.build('allergy',{language:'easy',length:'short'}).includes('安全'));});
test('easy version does not rewrite teacher-supplied facts',()=>assert.ok(E.build('absence',{language:'easy',fact:'12月9日（水）15:30に教材をお渡しします。'}).includes('12月9日（水）15:30に教材をお渡しします。')));
test('easy combined drafts use both topics and preserve additional risk',()=>{const x=E.buildMany(['absence','medication'],{language:'easy'});assert.ok(x.includes('学校を休むこと')&&x.includes('学校で薬に対応できるか'));assert.ok(E.assess({ids:['absence','medication'],draft:x}).sensitive);});
test('easy combined respects selection order',()=>{const x=E.buildMany(['homework-question','absence'],{language:'easy'});assert.ok(x.indexOf('宿題について')<x.indexOf('学校を休むこと'));});
test('easy details available without dropping safety conditions',()=>{assert.ok(E.build('pool-question',{language:'easy',length:'detail'}).includes('安全のため'));assert.ok(E.build('bullying',{language:'easy',length:'short'}).includes('安全'));});
test('new seasonal template ids do not duplicate existing ids',()=>assert.equal(new Set(E.templates.map(t=>t.id)).size,104));
