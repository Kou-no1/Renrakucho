// Capture the REAL app with fictional examples; do not use any personal data.
const {chromium}=require('playwright');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),output=path.join(root,'artifacts','tutorial-videos');
const names=new Set(['index.html','engine.js','app.js','style.css','review.js','favicon.svg','phone.html','phone-data.js','phone.js','guide.html','tutorial.html']);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname,name=p==='/'?'index.html':p.slice(1);
 if(!names.has(name)){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':mime[path.extname(name)]});res.end(fs.readFileSync(path.join(root,name)));
});
function execute(program,args){const r=spawnSync(program,args,{stdio:'inherit'});if(r.status!==0)throw Error(program+' failed: '+r.status);}
const scenes=[
 {id:'01-reply',title:'欠席の連絡に返信する',steps:[
  ['目的を選ぶ：保護者に返信する',async p=>{await p.locator('[data-route="reply"]').click();},'#chooseTitle'],
  ['文例を選ぶと下書きができる',async p=>{await p.locator('.choose[data-id="absence"]').click();},'#draft'],
  ['確認した事実を加えて、下書きを作り直す',async p=>{await p.locator('#fact').fill('プリントは学校でお預かりしています。');await p.locator('#generate').click();},'#draft'],
  ['内容を確認し、コピーする',async p=>{await p.locator('#reviewed').check();await p.locator('#copy').click();},'#copy']
 ]},
 {id:'02-combine',title:'複数の相談にまとめて返信する',steps:[
  ['まとめ返信を選ぶ',async p=>{await p.locator('#combineToggle').click();},'#combineToggle'],
  ['欠席と宿題の文例を選ぶ',async p=>{await p.locator('.choose[data-id="absence"]').click();await p.locator('.choose[data-id="homework-question"]').click();},'#combinePanel'],
  ['返信の順番を変え、下書きを作る',async p=>{await p.getByRole('button',{name:'宿題の質問を前へ移動',exact:true}).click();await p.locator('#combineGenerate').click();},'#draft'],
  ['全ての相談に答えているか読み直す',async p=>{await p.locator('#reviewed').check();},'#copy']
 ]},
 {id:'03-review',title:'書いた文章を見直す',steps:[
  ['文例を選ばず、文章を入力する',async p=>{await p.locator('#reviewEntry').click();await p.locator('#draft').fill('絶対に大丈夫です。');},'#draft'],
  ['気になる表現を確認する',async p=>{await p.locator('#checkLanguage').click();},'#languageFindings'],
  ['参考表現を読み、自分で修正する',async p=>{await p.locator('#draft').fill('確認した状況を踏まえ、今後の対応についてご相談したいと思います。');},'#draft'],
  ['修正後は改めて内容を確認する',async p=>{await p.locator('#reviewed').check();},'#copy']
 ]},
 {id:'04-easy-japanese',title:'やさしい日本語で伝える',steps:[
  ['年間の行事・季節から文例を探す',async p=>{await p.locator('#seasonTools summary').click();await p.locator('#seasons [data-id="early-summer"]').click();},'#seasons'],
  ['水泳学習の文例を選ぶ',async p=>{await p.locator('.choose[data-id="pool-question"]').click();},'#draft'],
  ['やさしい日本語を選ぶ',async p=>{await p.locator('#language [data-value="easy"]').click();},'#language'],
  ['作り直し、必要な安全確認も行う',async p=>{await p.locator('#generate').click();await p.locator('#reviewed').check();await p.locator('#safetyReviewed').check();},'#draft']
 ]},
 {id:'05-phone',title:'電話対応の準備をする',steps:[
  ['電話対応サポートを開く',async p=>{await p.locator('.phone-entry').click();await p.locator('.phone-card').first().waitFor();},'#scenarioTitle'],
  ['相談の場面を選ぶ',async p=>{await p.locator('.phone-card[data-id="bullying"]').click();},'#selectedScenario'],
  ['電話前の安全・事実・連絡方法を確認する',async p=>{await p.locator('#beforeChecks input').first().check();},'#beforeChecks'],
  ['6段階の参考台本で話す順序を準備する',async p=>{},'#scriptSteps'],
  ['架空事例で対応を練習する',async p=>{await p.locator('.practice-card[data-id="case-01"]').click();await p.locator('.case-choice').nth(1).click();},'#caseFeedback']
 ]}
];
async function main(){
 fs.mkdirSync(output,{recursive:true});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true});
 try{
  for(const scene of scenes){
   const dir=path.join(output,scene.id+'-frames');fs.mkdirSync(dir,{recursive:true});
   const context=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1,bypassCSP:true,reducedMotion:'reduce'});
   await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:url});
   const page=await context.newPage(),errors=[],external=[];
   page.on('pageerror',e=>errors.push(String(e)));
   page.on('request',r=>{if(!r.url().startsWith(url+'/'))external.push(r.url());});
   try{
    await page.goto(url+'/');await page.locator('.choose').first().waitFor();
    for(let i=0;i<scene.steps.length;i++){
     const [caption,action,selector]=scene.steps[i];
     await action(page);
     await page.evaluate(sel=>{document.querySelector(sel)?.scrollIntoView({block:'center'});},selector);
     await page.evaluate(({title,caption,step,total,selector})=>{
      document.getElementById('tutorial-caption-overlay')?.remove();
      document.getElementById('tutorial-highlight-style')?.remove();
      document.querySelectorAll('[data-tutorial-highlight]').forEach(x=>x.removeAttribute('data-tutorial-highlight'));
      document.querySelector(selector)?.setAttribute('data-tutorial-highlight','');
      const style=document.createElement('style');style.id='tutorial-highlight-style';style.textContent='[data-tutorial-highlight]{outline:4px solid #1176aa!important;outline-offset:4px!important}';document.head.appendChild(style);
      const overlay=document.createElement('div');overlay.id='tutorial-caption-overlay';
      Object.assign(overlay.style,{position:'fixed',left:'0',right:'0',bottom:'0',zIndex:'99999',background:'#173b57',color:'#ffffff',padding:'14px 28px',fontFamily:'"Noto Sans CJK JP",sans-serif',boxShadow:'0 -2px 12px #0003',pointerEvents:'none'});
      const a=document.createElement('div');a.textContent='まなびたね / '+title+'　'+step+' / '+total;a.style.fontSize='17px';
      const b=document.createElement('div');b.textContent=caption;b.style.fontSize='26px';b.style.fontWeight='700';overlay.append(a,b);document.body.append(overlay);
     },{title:scene.title,caption,step:i+1,total:scene.steps.length,selector});
     await page.screenshot({path:path.join(dir,String(i).padStart(2,'0')+'.png')});
    }
    if(errors.length||external.length)throw Error(JSON.stringify({errors,external}));
    // 3 seconds per real screenshot, visible captions; silent H.264 MP4.
    execute('ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate','1/3','-i',path.join(dir,'%02d.png'),'-c:v','libx264','-pix_fmt','yuv420p','-r','30','-movflags','+faststart','-an',path.join(output,scene.id+'.mp4')]);
    fs.rmSync(dir,{recursive:true,force:true});
   }finally{await context.close();}
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(e=>{console.error(e);server.close();process.exitCode=1;});
