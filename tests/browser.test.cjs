const { test, before, after }=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const { chromium }=require('playwright');
const root=path.resolve(__dirname,'..');
const artifacts=path.join(root,'artifacts','qa');
const allowed=new Set(['index.html','style.css','engine.js','review.js','app.js','favicon.svg','guide.html','phone.html','phone-data.js','phone.js','tutorial.html']);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml'};
let server,browser,url;
before(async()=>{
 fs.mkdirSync(artifacts,{recursive:true});
 server=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://localhost').pathname;
  const name=p==='/'?'index.html':p.slice(1);
  if(!allowed.has(name)){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':types[path.extname(name)]||'text/plain'});
  res.end(fs.readFileSync(path.join(root,name)));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 url='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true});
});
after(async()=>{
 if(browser)await browser.close();
 if(server)await new Promise(resolve=>server.close(resolve));
});
async function session(width, height=800){
 const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
 const page=await context.newPage(),errors=[],external=[];
 page.on('pageerror',error=>errors.push(String(error)));
 page.on('request',request=>{if(!request.url().startsWith(url+'/'))external.push(request.url());});
 await page.goto(url+'/');
 await page.locator('.template .choose').first().waitFor();
 return {context,page,errors,external};
}
for(const width of [320,375,390,768,1024,1440]){
 test('layout and reply flow at '+width+'px',async()=>{
  const {context,page,errors,external}=await session(width);
  try{
   assert.equal(await page.locator('#entryCards .action-card').count(),4);
   const layout=await page.evaluate(()=>{
    const entries=[...document.querySelectorAll('#entryCards .action-card,#reviewEntry')];
    return {overflow:document.documentElement.scrollWidth>window.innerWidth,targets:entries.map(x=>{const r=x.getBoundingClientRect();return [r.width,r.height];})};
   });
   assert.equal(layout.overflow,false);
   assert.ok(layout.targets.every(([w,h])=>w>=48&&h>=48));
   await page.screenshot({path:path.join(artifacts,'entry-'+width+'.png'),fullPage:false});
   await page.locator('[data-route="reply"]').click();
   await page.locator('.choose[data-id="absence"]').click();
   assert.match(await page.locator('#draft').inputValue(),/欠席の件/);
   assert.equal(await page.locator('#copy').isDisabled(),true);
   await page.locator('#reviewed').check();
   assert.equal(await page.locator('#copy').isEnabled(),true);
   await page.locator('#draft').fill('絶対に大丈夫です。');
   assert.equal(await page.locator('#reviewed').isChecked(),false);
   await page.locator('#checkLanguage').click();
   assert.match(await page.locator('#languageFindings').innerText(),/過度な約束/);
   await page.locator('#languageFindings .find-location').first().click();
   const selection=await page.locator('#draft').evaluate(x=>x.value.slice(x.selectionStart,x.selectionEnd));
   assert.equal(selection,'絶対に大丈夫');
   await page.locator('#draft').fill('ご連絡ありがとうございます。');
   assert.equal(await page.locator('#languageFindings .finding').count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false);
   if([390,1440].includes(width))await page.screenshot({path:path.join(artifacts,'draft-'+width+'.png'),fullPage:true});
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  }finally{await context.close();}
 });
}
test('manual draft, phrase append and undo, sensitive copy review',async()=>{
 const {context,page,errors,external}=await session(390);
 try{
  await page.locator('#reviewEntry').click();
  await page.locator('#draft').fill('いじめについてご心配なことをお知らせいただきありがとうございます。');
  assert.match(await page.locator('#draftLabel').innerText(),/自分で入力/);
  await page.locator('#reviewed').check();
  assert.equal(await page.locator('#copy').isDisabled(),true);
  await page.locator('#safetyReviewed').check();
  assert.equal(await page.locator('#copy').isEnabled(),true);
  const before=await page.locator('#draft').inputValue();
  await page.locator('#phraseTools summary').click();
  await page.locator('#phraseList .phrase-add').first().click();
  assert.notEqual(await page.locator('#draft').inputValue(),before);
  assert.equal(await page.locator('#reviewed').isChecked(),false);
  assert.equal(await page.locator('#safetyReviewed').isChecked(),false);
  await page.locator('#undoPhrase').click();
  assert.equal(await page.locator('#draft').inputValue(),before);
  assert.equal(await page.locator('#undoPhrase').isDisabled(),true);
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  await page.reload();
  assert.equal(await page.locator('#draft').inputValue(),'');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{await context.close();}
});
test('care route, favorite persistence and stale draft guard',async()=>{
 const {context,page,errors}=await session(1024);
 try{
  await page.locator('[data-route="care"]').click();
  await page.locator('.choose[data-id="bullying"]').click();
  assert.equal(await page.locator('#riskCheck').isVisible(),true);
  await page.locator('#reviewed').check();
  assert.equal(await page.locator('#copy').isDisabled(),true);
  await page.locator('#safetyReviewed').check();
  assert.equal(await page.locator('#copy').isEnabled(),true);
  await page.locator('.star[data-id="bullying"]').click();
  await page.locator('[data-route="favorites"]').click();
  assert.equal(await page.locator('.choose[data-id="bullying"]').count(),1);
  assert.equal(await page.locator('#copy').isDisabled(),true);
  await page.reload();
  await page.locator('[data-route="favorites"]').click();
  assert.equal(await page.locator('.choose[data-id="bullying"]').count(),1);
  assert.equal(await page.evaluate(()=>localStorage.getItem('manabitane.renrakucho.favorites.v2')),'["bullying"]');
  assert.equal(await page.locator('#draft').inputValue(),'');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
test('clipboard success and reset',async()=>{
 const {context,page,errors}=await session(1024);
 try{
  await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:url});
  await page.locator('.choose[data-id="absence"]').click();
  await page.locator('#reviewed').check();
  const draft=await page.locator('#draft').inputValue();
  await page.locator('#copy').click();
  await page.waitForFunction(()=>document.getElementById('draftStatus').textContent.includes('コピーしました'));
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),draft);
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#reset').click();
  assert.equal(await page.locator('#draft').inputValue(),'');
  assert.equal(await page.locator('#copy').isDisabled(),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const width of [320,375,390,768,1024,1440]){
 test('telephone layout and practice at '+width+'px',async()=>{
  const {context,page,errors,external}=await session(width);
  try{
   await page.locator('.phone-entry').click();
   await page.locator('.phone-card').first().waitFor();
   assert.equal(await page.locator('.phone-card').count(),12);
   assert.equal(await page.locator('.practice-card').count(),6);
   const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>window.innerWidth,targets:[...document.querySelectorAll('.phone-card,.practice-card')].map(b=>{const r=b.getBoundingClientRect();return [r.width,r.height];})}));
   assert.equal(layout.overflow,false);
   assert.ok(layout.targets.every(([w,h])=>w>=48&&h>=48));
   await page.locator('.phone-card[data-id="bullying"]').click();
   assert.equal(await page.locator('.phone-step').count(),6);
   assert.match(await page.locator('#scenarioCaution').innerText(),/安全確保/);
   await page.locator('#beforeChecks input').first().check();
   assert.match(await page.locator('#beforeProgress').innerText(),/1 \/ 3/);
   await page.locator('#resetPhoneChecks').click();
   assert.equal(await page.locator('#beforeChecks input').first().isChecked(),false);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false);
   await page.locator('.practice-card[data-id="case-01"]').click();
   await page.locator('.case-choice').first().click();
   assert.match(await page.locator('#caseFeedback').innerText(),/別の伝え方/);
   await page.locator('#retryCase').click();
   await page.locator('.case-choice').nth(1).click();
   assert.match(await page.locator('#caseFeedback').innerText(),/参考になる返答/);
   await page.locator('#openCaseScript').click();
   assert.match(await page.locator('#selectedScenario').innerText(),/いじめ/);
   assert.equal(await page.evaluate(()=>localStorage.length),0);
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   if([390,1440].includes(width))await page.screenshot({path:path.join(artifacts,'phone-'+width+'.png'),fullPage:true});
  }finally{await context.close();}
 });
}

for(const width of [320,390,1440]){
 test('multi-topic reply at '+width+'px',async()=>{
  const {context,page,errors,external}=await session(width);
  try{
   await page.locator('#combineToggle').click();
   await page.locator('.choose[data-id="absence"]').click();
   await page.locator('.choose[data-id="homework"]').click();
   assert.match(await page.locator('#combineCount').innerText(),/2 \/ 4/);
   await page.getByRole('button',{name:'宿題ができなかったを前へ移動',exact:true}).click();
   await page.locator('#combineGenerate').click();
   const text=await page.locator('#draft').inputValue();
   assert.ok(text.indexOf('宿題について')<text.indexOf('欠席の件'));
   await page.locator('#reviewed').check();
   assert.equal(await page.locator('#copy').isEnabled(),true);
   await page.locator('.choose[data-id="accommodation"]').click();
   assert.equal(await page.locator('#copy').isDisabled(),true);
   await page.locator('#combineGenerate').click();
   await page.locator('#draft').fill('ご連絡ありがとうございます。');
   await page.locator('#reviewed').check();
   assert.equal(await page.locator('#riskCheck').isVisible(),true);
   assert.equal(await page.locator('#copy').isDisabled(),true);
   await page.locator('#safetyReviewed').check();
   assert.equal(await page.locator('#copy').isEnabled(),true);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false);
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   if(width===390)await page.screenshot({path:path.join(artifacts,'combine-390.png'),fullPage:true});
  }finally{await context.close();}
 });
}

for(const width of [320,390,1440]){
 test('school year filtering and easy Japanese at '+width+'px',async()=>{
  const {context,page,errors,external}=await session(width);
  try{
   await page.locator('#seasonTools summary').click();
   await page.locator('#seasons [data-id="early-summer"]').click();
   assert.equal(await page.locator('.choose[data-id="pool-question"]').count(),1);
   assert.equal(await page.locator('.choose[data-id="absence"]').count(),0);
   await page.locator('.choose[data-id="pool-question"]').click();
   assert.ok((await page.locator('#draft').inputValue()).includes('水泳学習'));
   await page.locator('#language [data-value="easy"]').click();
   assert.equal(await page.locator('#copy').isDisabled(),true);
   await page.locator('#fact').fill('7月1日 10時に確認します。');
   await page.locator('#generate').click();
   const easy=await page.locator('#draft').inputValue();
   assert.ok(easy.includes('プールの授業')&&easy.includes('7月1日 10時に確認します。'));
   assert.equal(await page.locator('#riskCheck').isVisible(),true);
   await page.locator('#reviewed').check();
   assert.equal(await page.locator('#copy').isDisabled(),true);
   await page.locator('#safetyReviewed').check();
   assert.equal(await page.locator('#copy').isEnabled(),true);
   await page.locator('#seasons [data-id="all"]').click();
   assert.equal(await page.locator('.choose[data-id="absence"]').count(),1);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false);
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   if(width===390)await page.screenshot({path:path.join(artifacts,'easy-ja-390.png'),fullPage:true});
  }finally{await context.close();}
 });
}

test('new reply and navigation guard preserve or erase the draft as chosen',async()=>{
 const {context,page,errors,external}=await session(390);
 try{
  await page.locator('.choose[data-id="absence"]').click();
  const original=await page.locator('#draft').inputValue();
  assert.equal(await page.locator('#newReply').isVisible(),true);
  page.once('dialog',dialog=>dialog.dismiss());
  await page.locator('#newReply').click();
  assert.equal(await page.locator('#draft').inputValue(),original);
  await page.locator('#fact').fill('架空の確認事項です。');
  assert.equal(await page.locator('#draftRecovery').isVisible(),true);
  assert.equal(await page.locator('#copy').isDisabled(),true);
  await page.locator('#rebuildHere').click();
  assert.match(await page.locator('#draft').inputValue(),/架空の確認事項/);
  assert.equal(await page.locator('#draftRecovery').isVisible(),false);
  page.once('dialog',dialog=>dialog.dismiss());
  await page.locator('.top-help a[href="tutorial.html"]').click();
  assert.ok(page.url().endsWith('/'));
  assert.match(await page.locator('#draft').inputValue(),/架空の確認事項/);
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('.top-help a[href="tutorial.html"]').click();
  await page.locator('.tutorial-menu').waitFor();
  assert.ok(page.url().endsWith('/tutorial.html'));
  await page.goBack();
  await page.locator('.choose[data-id="absence"]').waitFor();
  assert.equal(await page.locator('#draft').inputValue(),'');
  assert.equal(await page.locator('#fact').inputValue(),'');
  await page.locator('.choose[data-id="absence"]').click();
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#newReply').click();
  assert.equal(await page.locator('#draft').inputValue(),'');
  assert.equal(await page.locator('#copy').isDisabled(),true);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{await context.close();}
});
for(const width of [320,390,1440]){
 test('visual tutorial at '+width+'px',async()=>{
  const {context,page,errors,external}=await session(width);
  try{
   await page.locator('.top-help a[href="tutorial.html"]').click();
   await page.locator('.tutorial-menu').waitFor();
   assert.equal(await page.locator('.tutorial-section').count(),5);
   assert.equal(await page.locator('.tutorial-step').count(),15);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false);
   await page.locator('.tutorial-menu a[href="#phone"]').click();
   assert.ok(page.url().endsWith('#phone'));
   await page.locator('#phone .tutorial-back').click();
   await page.locator('.phone-card').first().waitFor();
   assert.equal(await page.locator('.phone-card').count(),12);
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  }finally{await context.close();}
 });
}

test('keyboard flow and visible focus without a mouse',async()=>{
 const {context,page,errors,external}=await session(1024);
 try{
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('.skip').evaluate(el=>document.activeElement===el),true);
  await page.keyboard.press('Enter');
  const entry=page.locator('[data-route="reply"]');
  await entry.focus();
  await page.keyboard.press('Enter');
  const template=page.locator('.choose[data-id="absence"]');
  await template.focus();
  assert.equal(await template.evaluate(el=>el.matches(':focus-visible')),true);
  await page.keyboard.press('Space');
  assert.match(await page.locator('#draft').inputValue(),/欠席の件/);
  await page.locator('#reviewed').focus();
  await page.keyboard.press('Space');
  assert.equal(await page.locator('#reviewed').isChecked(),true);
  assert.equal(await page.locator('#copy').isEnabled(),true);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{await context.close();}
});
test('clipboard denial offers manual selection, never reports successful automatic copy',async()=>{
 const {context,page,errors,external}=await session(390);
 try{
  await page.evaluate(()=>{
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('Permission denied in QA'))}});
  });
  await page.locator('.choose[data-id="absence"]').click();
  await page.locator('#reviewed').check();
  const value=await page.locator('#draft').inputValue();
  await page.locator('#copy').click();
  await page.waitForFunction(()=>document.getElementById('draftStatus').textContent.includes('自動コピーが利用できません'));
  assert.equal(await page.locator('#draft').evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),value);
  assert.equal(await page.locator('#draft').inputValue(),value);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{await context.close();}
});
test('already loaded app can draft and review without network',async()=>{
 const {context,page,errors,external}=await session(390);
 try{
  await context.setOffline(true);
  await page.locator('.choose[data-id="absence"]').click();
  assert.match(await page.locator('#draft').inputValue(),/欠席の件/);
  await page.locator('#draft').fill('絶対に大丈夫です。');
  await page.locator('#checkLanguage').click();
  assert.match(await page.locator('#languageFindings').innerText(),/過度な約束/);
  await page.locator('#reviewed').check();
  assert.equal(await page.locator('#copy').isEnabled(),true);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{await context.close();}
});
for(const [width,height,rootSize] of [[667,375,16],[844,390,16],[1024,768,24],[1440,900,32]]){
 test('landscape / text enlargement '+width+'x'+height+' root '+rootSize+'px',async()=>{
  const {context,page,errors,external}=await session(width,height);
  try{
   await page.evaluate(size=>document.documentElement.style.fontSize=size+'px',rootSize);
   const report=await page.evaluate(()=>{
    const entries=[...document.querySelectorAll('#entryCards .action-card,#reviewEntry,.phone-entry')];
    return {overflow:document.documentElement.scrollWidth>innerWidth,visible:entries.every(el=>{const r=el.getBoundingClientRect();return r.width>=48&&r.height>=48&&r.left>=0&&r.right<=innerWidth+1;})};
   });
   assert.equal(report.overflow,false);
   assert.equal(report.visible,true);
   await page.locator('[data-route="reply"]').click();
   await page.locator('.choose[data-id="absence"]').click();
   assert.match(await page.locator('#draft').inputValue(),/欠席の件/);
   await page.locator('#reviewed').check();
   assert.equal(await page.locator('#copy').isEnabled(),true);
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   await page.screenshot({path:path.join(artifacts,'a11y-'+width+'x'+height+'-'+rootSize+'.png'),fullPage:true});
  }finally{await context.close();}
 });
}
