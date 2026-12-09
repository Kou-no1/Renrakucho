/* Renrakucho v2 browser controller */
(function app(){
 "use strict";
 const E=globalThis.Renrakucho, R=globalThis.RenrakuchoReview, $=id=>document.getElementById(id), storageKey="manabitane.renrakucho.favorites.v2";
 if(!E||!R){$("draftStatus").textContent="文例データが読み込めませんでした。ページを再読み込みしてください。";return;}
 let mode="reply",group="all",selected=null,onlyFavorites=false,riskOnly=false,route="reply",generated=false,stale=false,edited=false,copying=false,manual=false;
 let reviewSnapshot=null,phraseGroup="receive",lastAppend=null;
 let multi=false,combined=[];
 let prefs={honorific:"さん",tone:"polite",length:"normal",language:"normal"};
 let season="all";
 let favorites=[];
 try{const saved=JSON.parse(localStorage.getItem(storageKey)||"[]");if(Array.isArray(saved))favorites=[...new Set(saved.filter(x=>typeof x==="string"&&E.templates.some(t=>t.id===x)))];}catch{}
 const fields=["name","fact","action","request"];
 const read=id=>$(id).value;
 const hasWork=()=>["memo","draft","query",...fields].some(id=>read(id).trim());
 const context=()=>({id:selected?.id,ids:multi?combined:[],message:read("memo"),draft:read("draft"),fact:read("fact"),action:read("action"),request:read("request")});
 const status=s=>{$("draftStatus").textContent=s;};
 const node=(tag,cls,str)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(str!==undefined)x.textContent=str;return x;};
 function button(str,cls,handler,pressed){const b=node("button",cls,str);b.type="button";if(pressed!==undefined)b.setAttribute("aria-pressed",String(pressed));b.addEventListener("click",handler);return b;}
 function syncButtons(id,key,value){$(id).querySelectorAll("button").forEach(b=>{if(Object.prototype.hasOwnProperty.call(b.dataset,key))b.setAttribute("aria-pressed",String(b.dataset[key]===value));});}
 function resetReview(){$("reviewed").checked=false;$("safetyReviewed").checked=false;}
 function update(){
  const data=context(),r=E.assess(data),hasDraft=!r.empty&&generated&&!stale;
  $("charCount").textContent=Array.from(data.draft.replace(/\n/g,"")).length+"文字";
  $("draftLabel").textContent=generated?(stale?"設定変更あり・再作成が必要":manual?"自分で入力した下書き":edited?"編集済みの下書き":"作成済みの下書き"):"未作成";
  $("reviewed").disabled=!hasDraft;
  $("riskCheck").hidden=!r.sensitive;
  $("safetyReviewed").disabled=!hasDraft||!r.sensitive;
  const warnings=$("warnings");warnings.replaceChildren();
  const warn=str=>warnings.appendChild(node("div","warning",str));
  if(r.urgent)warn("緊急性のある語句が含まれています。現在の安全を確認し、緊急時は連絡帳への返信を待たず、学校の緊急対応手順・必要な通報や救急要請を優先してください。");
  if(r.sensitive)warn("慎重な対応が必要な場面です。未確認の事実や他児童の情報を記載せず、学校の方針に沿って必要な校内共有・電話・面談を検討してください。");
  if(r.placeholder)warn("「〇〇」「【要確認】」など、書き換えが必要な表記が残っています。修正してください。");
  if(r.needsSpecific&&generated)warn("具体的な事実・対応・お願いが未入力です。下書きに必要な内容を加えたか確認してください。");
  if(stale)warn("設定が変更されています。下書きを作り直すまではコピーできません。");
  $("copy").disabled=copying||!generated||!E.canCopy({...data,reviewed:$("reviewed").checked,safetyReviewed:$("safetyReviewed").checked,stale});
  $("copy").textContent=copying?"コピー中…":"文章をコピーする →";
  $("generate").disabled=multi?!combined.length:!selected;
  $("newReply").hidden=!hasWork();
  $("newReply").disabled=copying;
  $("reset").disabled=copying;
  $("draftRecovery").hidden=!stale;
  $("rebuildHere").disabled=$("generate").disabled||copying;
  $("recoveryHint").textContent=$("generate").disabled?"先に返信する場面を選んでください。":"編集した文章がある場合は、置き換える前に確認します。";
  $("languageHint").textContent=prefs.language==="easy"?"短い文と分かりやすい言葉を使った文例です。先生が入力した事実・お願い等は自動変換しません。日付、時間、必要な行動を分かりやすく書いてください。":"通常の日本語で、選んだ文体・文章量に合わせて文例を作ります。";
  $("combineEntry").hidden=mode!=="reply";$("combinePanel").hidden=!multi;
  $("combineToggle").setAttribute("aria-pressed",String(multi));
  $("combineGenerate").disabled=!combined.length;
  $("combineHint").textContent=combined.length?"選択順で下書きを作成します。":"文例を選択してください。";
  $("generate").textContent=generated?"下書きを作り直す →":multi?"選んだ文例で下書きを作る →":"下書きを作る →";
  $("generateHint").textContent=!selected?"場面を選ぶと下書きを作成できます。":stale?"変更した条件で作り直してください。":generated?"下書きは作成済みです。必要に応じて条件を変更してください。":"選んだ文例から下書きを作成できます。";
  $("copyHint").textContent=!generated||r.empty?"文例を選ぶか、ご自身の文章を入力してください。":stale?"変更した設定で下書きを作り直してください。":r.placeholder?"未記入の表記を修正してください。":!$("reviewed").checked?"上の内容確認にチェックするとコピーできます。":r.sensitive&&!$("safetyReviewed").checked?"慎重な場面の追加確認にチェックしてください。":copying?"コピーしています。":"コピーする準備ができました。";
  $("stepLinks").hidden=multi?!combined.length:!selected;
  $("stepLinks").querySelector('a[href="#draftTitle"]').hidden=!generated;
  updateLanguage(data.draft);
 }
 function dirty(){
  if(generated&&(!manual||selected)){stale=true;status("設定が変わりました。必要に応じて下書きを作り直してください。");}
  resetReview();update();
 }
 function saveFavorite(id){
  favorites=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];
  let saved=true;try{localStorage.setItem(storageKey,JSON.stringify(favorites));}catch{saved=false;}
  renderTemplates();
  const next=[...$("templates").querySelectorAll(".star")].find(b=>b.dataset.id===id);
  if(next)next.focus();else $("favoritesOnly").focus();
  if(!saved)status("お気に入りはこのページ内でのみ利用できます（端末への保存ができません）。");
 }
 function renderSeasons(){
  const el=$("seasons");el.replaceChildren();
  [["all","すべて","通常の文例も表示"],...E.seasons].forEach(([id,label,subtitle])=>{
   const b=button(undefined,"season-card",()=>{
    season=id;if(id!=="all")group="all";
    renderSeasons();renderCats();renderTemplates();
    [...el.querySelectorAll("button")].find(x=>x.dataset.id===id)?.focus();
   },season===id);
   b.dataset.id=id;b.append(node("strong","",label),node("small","",subtitle));el.appendChild(b);
  });
  $("seasonStatus").textContent=season==="all"?"すべての時期の文例を表示しています。":E.seasons.find(s=>s[0]===season)[1]+"に関連する文例を表示しています。";
 }
 function renderCats(){
  const el=$("categories");el.replaceChildren();
  const all=[["all","すべて",""],...E.groups];
  all.forEach(([id,label,emoji])=>{
   const b=button((emoji?emoji+" ":"")+label,"",()=>{group=id;renderCats();renderTemplates();const selectedButton=[...el.querySelectorAll("button")].find(x=>x.dataset.id===id);selectedButton?.focus();},group===id);
   b.dataset.id=id;el.appendChild(b);
  });
 }
 function selectCombined(t,source){
  if(t.mode!=="reply")return;
  if(combined.includes(t.id))combined=combined.filter(id=>id!==t.id);
  else if(combined.length<E.MAX_COMBINED)combined=[...combined,t.id];
  else{$("combineCount").textContent="最大4つまでです。不要な文例を外してください。";return;}
  selected=E.templates.find(t=>t.id===combined[0])||null;manual=false;
  syncChosen();dirty();renderCombined();renderTemplates();
  if(source==="grid")[...$("templates").querySelectorAll(".choose")].find(x=>x.dataset.id===t.id)?.focus();
  else $("combinePanel").scrollIntoView({block:"nearest"});
 }
 function syncChosen(){
  $("chosen").textContent=multi?(combined.length?"まとめ返信："+combined.map(id=>E.templates.find(t=>t.id===id).title).join(" ／ "):"返信文例を選択してください。"):(selected?(selected.mode==="reply"?"返信：":"学校からの連絡：")+selected.title:"文例を選択してください。");
 }
 function renderCombined(){
  const el=$("combineTopics");el.replaceChildren();
  $("combineCount").textContent=combined.length+" / "+E.MAX_COMBINED+" 件選択";
  combined.forEach((id,i)=>{
   const t=E.templates.find(x=>x.id===id),item=node("div","combine-topic");
   const text=node("div","combine-topic-title",String(i+1)+". "+t.title+(t.risk?"（要確認）":""));
   const actions=node("div","combine-topic-actions");
   for(const [delta,label] of [[-1,"前へ"],[1,"後へ"]]){
    const b=button(label,"secondary",()=>{
     const next=i+delta;if(next<0||next>=combined.length)return;
     [combined[i],combined[next]]=[combined[next],combined[i]];
     selected=E.templates.find(t=>t.id===combined[0])||null;syncChosen();dirty();renderCombined();renderTemplates();
     [...el.querySelectorAll("button")].find(x=>x.dataset.focus===id+":"+delta)?.focus();
    });b.disabled=i+delta<0||i+delta>=combined.length;b.dataset.focus=id+":"+delta;b.setAttribute("aria-label",t.title+"を"+label+"移動");actions.appendChild(b);
   }
   const remove=button("外す","secondary",()=>{combined=combined.filter(x=>x!==id);selected=E.templates.find(t=>t.id===combined[0])||null;syncChosen();dirty();renderCombined();renderTemplates();$("combineToggle").focus();});
   remove.setAttribute("aria-label",t.title+"を外す");actions.appendChild(remove);item.append(text,actions);el.appendChild(item);
  });
 }
 $("combineToggle").addEventListener("click",()=>{
  if(mode!=="reply")return;
  multi=!multi;
  if(multi){combined=selected?.mode==="reply"?[selected.id]:[];}
  else{selected=E.templates.find(t=>t.id===combined[0])||null;combined=[];}
  syncChosen();dirty();renderCombined();renderTemplates();renderSuggestions();update();
 });
 $("combineGenerate").addEventListener("click",()=>makeDraft());
 function choose(t,source="grid"){
  if(multi){selectCombined(t,source);return;}
  if(selected?.id===t.id&&!stale&&generated)return;
  selected=t;manual=false;
  $("chosen").textContent=(t.mode==="reply"?"返信：":"学校からの連絡：")+t.title;
  dirty();
  if(!generated&&!read("draft").trim())makeDraft(false);
  renderTemplates();
  if(source==="grid"){const b=[...$("templates").querySelectorAll(".choose")].find(x=>x.dataset.id===t.id);b?.focus();}
  if(source==="suggest")$("chosen").scrollIntoView({block:"nearest"});
 }
 function renderTemplates(){
  const el=$("templates"),prior=el.scrollTop;
  const ts=E.search({mode,group,query:read("query"),favorites:onlyFavorites?favorites:null,riskOnly,season});
  $("resultCount").textContent=ts.length+"件の文例"+(riskOnly?" ／ 慎重な場面":onlyFavorites?" ／ お気に入り":"")+(multi?" ／ 複数選択":selected?" ／ 選択中："+selected.title:"");
  el.replaceChildren();
  if(!ts.length){el.appendChild(node("div","empty",onlyFavorites&&!favorites.length?"まだお気に入りがありません。返信や連絡の文例にある ☆ を押して登録してください。":"該当する文例がありません。検索語やカテゴリを変えてください。"));return;}
  ts.forEach(t=>{
   const activeChoice=multi?combined.includes(t.id):selected?.id===t.id;
   const card=node("div","template"+(activeChoice?" selected":""));
   const chooseBtn=button(undefined,"choose",()=>choose(t),activeChoice);
   chooseBtn.dataset.id=t.id;
   chooseBtn.appendChild(node("span","template-title",t.title));
   const g=E.groups.find(x=>x[0]===t.group),period=E.seasons.find(s=>s[0]===E.seasonById[t.id]);
   chooseBtn.appendChild(node("small",t.risk?"care":"",g[2]+" "+g[1]+(t.risk?"・要確認":"")+(period?" / "+period[1]:"")));
   const active=favorites.includes(t.id),star=button(active?"★":"☆","star",()=>saveFavorite(t.id),active);
   star.dataset.id=t.id;star.setAttribute("aria-label",t.title+(active?"をお気に入りから外す":"をお気に入りに追加"));
   card.append(chooseBtn,star);el.appendChild(card);
  });
  el.scrollTop=prior;
 }
 function renderSuggestions(){
  const el=$("suggestions");el.replaceChildren();
  const s=E.suggest(read("memo"),mode==="all"?"reply":mode).filter(t=>!riskOnly||t.risk).filter(t=>!onlyFavorites||favorites.includes(t.id));
  if(!read("memo").trim())return;
  if(!s.length){el.appendChild(node("small","","一致する文例がありません。カテゴリから選んでください。"));return;}
  el.appendChild(node("small","","キーワードから見つかった候補："));
  s.forEach(t=>el.appendChild(button(t.title,"",()=>{group="all";season="all";$("query").value="";renderSeasons();renderCats();choose(t,"suggest");})));
 }
 function applyRoute(next,moveFocus=false){
  const config=E.routeConfig(next);
  const changed=next!==route;
  route=next;mode=config.mode;riskOnly=config.riskOnly;onlyFavorites=config.onlyFavorites;group="all";
  if(changed){
   multi=false;combined=[];season="all";renderSeasons();renderCombined();selected=null;$("chosen").textContent="文例を選択してください。";$("query").value="";dirty();
  }
  syncButtons("entryCards","route",route);syncButtons("modes","mode",mode);
  $("favoritesOnly").setAttribute("aria-pressed",String(onlyFavorites));
  $("routeHint").textContent=route==="care"?"慎重な相談の返信文例です。必要な事実確認・校内共有を優先してください。":route==="favorites"?"登録した返信と学校からの連絡をまとめて表示します。":"文例を選ぶと最初の下書きができます。";
  renderCats();renderTemplates();renderSuggestions();update();
  if(moveFocus){$("chooseTitle").focus({preventScroll:true});$("chooseTitle").scrollIntoView({block:"start"});}
 }
 function changeMode(next){applyRoute(next);}
 $("entryCards").addEventListener("click",e=>{const b=e.target.closest("button[data-route]");if(b)applyRoute(b.dataset.route,true);});
 $("modes").addEventListener("click",e=>{const b=e.target.closest("button[data-mode]");if(b)changeMode(b.dataset.mode);});
 ["honorific","tone","length","language"].forEach(id=>$(id).addEventListener("click",e=>{const b=e.target.closest("button[data-value]");if(b&&prefs[id]!==b.dataset.value){prefs[id]=b.dataset.value;syncButtons(id,"value",prefs[id]);dirty();}}));
 $("query").addEventListener("input",()=>{renderTemplates();update();});
 $("favoritesOnly").addEventListener("click",()=>applyRoute(onlyFavorites?"reply":"favorites"));
 fields.forEach(id=>$(id).addEventListener("input",dirty));
 $("memo").addEventListener("input",()=>{renderSuggestions();resetReview();update();});
 function makeDraft(moveFocus=true){
  if(multi?!combined.length:!selected)return;
  if(edited&&read("draft").trim()&&!window.confirm("編集した下書きを、新しい文章で置き換えますか？"))return;
  const options={...prefs,...Object.fromEntries(fields.map(id=>[id,read(id)]))};
  $("draft").value=multi?E.buildMany(combined,options):E.build(selected.id,options);
  generated=true;stale=false;edited=false;manual=false;lastAppend=null;resetReview();status("下書きができました。必要に応じて直接編集してください。");update();
  if(moveFocus){$("draftTitle").scrollIntoView({block:"start"});$("draft").focus({preventScroll:true});}
 }
 $("generate").addEventListener("click",()=>makeDraft());
 $("rebuildHere").addEventListener("click",()=>makeDraft(false));
 function onDraftEdit(message){
  if(!generated&&!selected&&read("draft").trim()){generated=true;manual=true;stale=false;}
  if(generated)edited=true;
  resetReview();if(message)status(message);update();
 }
 $("draft").addEventListener("input",()=>{lastAppend=null;onDraftEdit("内容を編集しました。コピー前に確認してください。");});
 $("reviewEntry").addEventListener("click",()=>{
  $("draftTitle").scrollIntoView({block:"start"});$("draft").focus({preventScroll:true});
  if(stale)status("設定が変更されています。コピーするには先に下書きを作り直してください。文章の見直しはできます。");
  else if(read("draft").trim())status("文章を編集し、気になる表現の確認ができます。");
  else status("ご自身の文章を入力して、見直しを始めましょう。");
 });
 function updateLanguage(value){
  $("checkLanguage").disabled=!value.trim();
  $("undoPhrase").disabled=!lastAppend||lastAppend.after!==value;
  if(reviewSnapshot!==null&&reviewSnapshot!==value){
   reviewSnapshot=null;$("languageFindings").replaceChildren();$("languageStatus").textContent="文章が変更されました。必要に応じてもう一度確認してください。";
  }else if(reviewSnapshot===null&&!value.trim()){
   $("languageFindings").replaceChildren();$("languageStatus").textContent="下書きを入力すると確認できます。";
  }else if(reviewSnapshot===null&&value.trim()&&$("languageStatus").textContent==="下書きを入力すると確認できます。"){
   $("languageStatus").textContent="気になる表現を確認する準備ができました。";
  }
 }
 $("checkLanguage").addEventListener("click",()=>{
  const value=read("draft");if(!value.trim())return;
  reviewSnapshot=value;
  const matches=R.inspect(value),el=$("languageFindings");el.replaceChildren();
  $("languageStatus").textContent=matches.length?matches.length+"種類の見直し候補が見つかりました。文脈と実際の事実を確認してください。":"登録した表現には一致しませんでした。内容・安全・個人情報の確認は引き続き必要です。";
  matches.forEach(m=>{
   const item=node("article","finding");
   item.appendChild(node("h4","finding-title",m.category+"："+m.matched+(m.count>1?"（"+m.count+"箇所）":"")));
   item.appendChild(node("p","",m.reason));
   const sample=node("div","phrase-example");
   sample.appendChild(node("strong","","参考表現（置き換えは手動）"));
   sample.appendChild(node("p","",m.example));item.appendChild(sample);
   item.appendChild(button("該当箇所を選択する","secondary find-location",()=>{
    if(read("draft")!==reviewSnapshot){update();return;}
    $("draft").focus();$("draft").setSelectionRange(m.start,m.end);
   }));el.appendChild(item);
  });
 });
 function renderPhrases(){
  const groups=$("phraseGroups"),list=$("phraseList");groups.replaceChildren();list.replaceChildren();
  R.phraseGroups.forEach(g=>{
   const b=button(g.title,"",()=>{phraseGroup=g.id;renderPhrases();[...groups.querySelectorAll("button")].find(x=>x.dataset.id===g.id)?.focus();},phraseGroup===g.id);
   b.dataset.id=g.id;groups.appendChild(b);
  });
  const selectedGroup=R.phraseGroups.find(g=>g.id===phraseGroup)||R.phraseGroups[0];
  selectedGroup.items.forEach(p=>{
   const item=node("div","phrase-item");item.appendChild(node("p","",p.text));
   const add=button("末尾に追加","secondary phrase-add",()=>{
    const before=read("draft"),after=R.append(before,p.id);
    if(after===before){$("phraseStatus").textContent="同じ一文が既にあります。";return;}
    if(after.length>8000){$("phraseStatus").textContent="文章が長すぎます。先に文章を短くしてください。";return;}
    $("draft").value=after;lastAppend={before,after};$("phraseStatus").textContent="一文を追加しました。内容をご確認ください。";
    onDraftEdit("参考の一文を追加しました。");
   });
   add.setAttribute("aria-label","末尾に追加："+p.text);item.appendChild(add);list.appendChild(item);
  });
 }
 $("undoPhrase").addEventListener("click",()=>{
  if(!lastAppend||lastAppend.after!==read("draft"))return;
  $("draft").value=lastAppend.before;lastAppend=null;
  $("phraseStatus").textContent="直前に追加した一文を取り消しました。";onDraftEdit("一文の追加を取り消しました。");
 });
 ["reviewed","safetyReviewed"].forEach(id=>$(id).addEventListener("change",update));
 $("copy").addEventListener("click",async()=>{
  update();if($("copy").disabled)return;
  const snapshot=read("draft");copying=true;update();
  try{if(!navigator.clipboard?.writeText)throw new Error("Clipboard unavailable");await navigator.clipboard.writeText(snapshot);status("コピーしました。送信前にもう一度内容をご確認ください。");}
  catch{$("draft").focus();$("draft").select();status("自動コピーが利用できません。選択された文章を Ctrl+C（Macは⌘C）または長押しでコピーしてください。");}
  finally{copying=false;update();}
 });
 function reset({ask=true,focus=true}={}){
  if(ask&&(copying||(hasWork()&&!window.confirm("入力内容と下書きをすべて消去しますか？ お気に入りは残ります。"))))return;
  mode="reply";group="all";selected=null;onlyFavorites=false;riskOnly=false;route="reply";multi=false;combined=[];renderCombined();generated=false;stale=false;edited=false;copying=false;manual=false;reviewSnapshot=null;lastAppend=null;phraseGroup="receive";
  $("languageFindings").replaceChildren();$("languageStatus").textContent="下書きを入力すると確認できます。";$("phraseStatus").textContent="";$("phraseTools").open=false;renderPhrases();
  prefs={honorific:"さん",tone:"polite",length:"normal",language:"normal"};
  season="all";$("seasonTools").open=false;renderSeasons();
  ["memo","draft","query",...fields].forEach(id=>$(id).value="");
  $("chosen").textContent="文例を選択してください。";$("favoritesOnly").setAttribute("aria-pressed","false");
  syncButtons("modes","mode",mode);syncButtons("entryCards","route",route);$("routeHint").textContent="文例を選ぶと最初の下書きができます。";Object.keys(prefs).forEach(id=>syncButtons(id,"value",prefs[id]));
  resetReview();renderCats();renderTemplates();renderSuggestions();status("入力内容を消去しました。文例を選んでください。");update();
  if(focus){$("entryCards").querySelector("button").focus({preventScroll:true});$("entryCards").scrollIntoView({block:"start"});}
 }
 $("reset").addEventListener("click",()=>reset());
 $("newReply").addEventListener("click",()=>reset());
 document.querySelectorAll('a[href="guide.html"],a[href="phone.html"],a[href="tutorial.html"]').forEach(a=>a.addEventListener("click",e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  if(hasWork()&&!window.confirm("別のページへ移動すると、今の入力内容と下書きは消去されます。移動しますか？"))e.preventDefault();
 }));
 // Do not restore sensitive form fields when returning via browser back/forward cache.
 window.addEventListener("pagehide",()=>{reset({ask:false,focus:false});});
 window.addEventListener("pageshow",e=>{if(e.persisted){status("ページに戻ったため、入力内容を消去しました。");renderTemplates();renderSuggestions();update();}});
 renderCats();renderSeasons();renderTemplates();renderPhrases();renderCombined();update();
})();
