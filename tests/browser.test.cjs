const { test, before, after }=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const { chromium }=require('playwright');
const root=path.resolve(__dirname,'..');
const artifacts=path.join(root,'artifacts','qa');
const allowed=new Set(['index.html','style.css','engine.js','review.js','app.js','favicon.svg','guide.html']);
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
