/* Renrakucho v2 browser controller */
(function app(){
 "use strict";
 const E=globalThis.Renrakucho, $=id=>document.getElementById(id), storageKey="manabitane.renrakucho.favorites.v2";
 if(!E){$("draftStatus").textContent="文例データが読み込めませんでした。ページを再読み込みしてください。";return;}
 let mode="reply",group="all",selected=null,onlyFavorites=false,generated=false,stale=false,edited=false;
 let prefs={honorific:"さん",tone:"polite",length:"normal"};
 let favorites=[];
 try{const saved=JSON.parse(localStorage.getItem(storageKey)||"[]");if(Array.isArray(saved))favorites=[...new Set(saved.filter(x=>typeof x==="string"&&E.templates.some(t=>t.id===x)))];}catch{}
 const fields=["name","fact","action","request"];
 const read=id=>$(id).value;
 const context=()=>({id:selected?.id,message:read("memo"),draft:read("draft"),fact:read("fact"),action:read("action"),request:read("request")});
 const status=s=>{$("draftStatus").textContent=s;};
 const node=(tag,cls,str)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(str!==undefined)x.textContent=str;return x;};
 function button(str,cls,handler,pressed){const b=node("button",cls,str);b.type="button";if(pressed!==undefined)b.setAttribute("aria-pressed",String(pressed));b.addEventListener("click",handler);return b;}
 function syncButtons(id,key,value){$(id).querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset[key]===value)));}
 function resetReview(){$("reviewed").checked=false;$("safetyReviewed").checked=false;}
 function update(){
  const data=context(),r=E.assess(data),hasDraft=!r.empty&&generated&&!stale;
  $("charCount").textContent=Array.from(data.draft.replace(/\n/g,"")).length+"文字";
  $("draftLabel").textContent=generated?(stale?"設定変更あり・再作成が必要":edited?"編集済みの下書き":"作成済みの下書き"):"未作成";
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
  $("copy").disabled=!generated||!E.canCopy({...data,reviewed:$("reviewed").checked,safetyReviewed:$("safetyReviewed").checked,stale});
  $("generate").disabled=!selected;
 }
 function dirty(){
  if(generated){stale=true;status("設定が変わりました。必要に応じて下書きを作り直してください。");}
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
 function renderCats(){
  const el=$("categories");el.replaceChildren();
  const all=[["all","すべて",""],...E.groups];
  all.forEach(([id,label,emoji])=>{
   const b=button((emoji?emoji+" ":"")+label,"",()=>{group=id;renderCats();renderTemplates();const selectedButton=[...el.querySelectorAll("button")].find(x=>x.dataset.id===id);selectedButton?.focus();},group===id);
   b.dataset.id=id;el.appendChild(b);
  });
 }
 function choose(t,source="grid"){
  selected=t;
  $("chosen").textContent=(t.mode==="reply"?"返信：":"学校からの連絡：")+t.title;
  dirty();renderTemplates();
  if(source==="grid"){const b=[...$("templates").querySelectorAll(".choose")].find(x=>x.dataset.id===t.id);b?.focus();}
  if(source==="suggest")$("chosen").scrollIntoView({block:"nearest"});
 }
 function renderTemplates(){
  const el=$("templates"),prior=el.scrollTop;
  const ts=E.search({mode,group,query:read("query"),favorites:onlyFavorites?favorites:null});
  $("resultCount").textContent=ts.length+"件の文例"+(selected?" ／ 選択中："+selected.title:"");
  el.replaceChildren();
  if(!ts.length){el.appendChild(node("div","empty","該当する文例がありません。検索語やカテゴリを変えてください。"));return;}
  ts.forEach(t=>{
   const card=node("div","template"+(selected?.id===t.id?" selected":""));
   const chooseBtn=button(undefined,"choose",()=>choose(t),selected?.id===t.id);
   chooseBtn.dataset.id=t.id;
   chooseBtn.appendChild(node("span","template-title",t.title));
   const g=E.groups.find(x=>x[0]===t.group);
   chooseBtn.appendChild(node("small",t.risk?"care":"",g[2]+" "+g[1]+(t.risk?"・要確認":"")));
   const active=favorites.includes(t.id),star=button(active?"★":"☆","star",()=>saveFavorite(t.id),active);
   star.dataset.id=t.id;star.setAttribute("aria-label",t.title+(active?"をお気に入りから外す":"をお気に入りに追加"));
   card.append(chooseBtn,star);el.appendChild(card);
  });
  el.scrollTop=prior;
 }
 function renderSuggestions(){
  const el=$("suggestions");el.replaceChildren();
  const s=E.suggest(read("memo"),mode);
  if(!read("memo").trim())return;
  if(!s.length){el.appendChild(node("small","","一致する文例がありません。カテゴリから選んでください。"));return;}
  el.appendChild(node("small","","キーワードから見つかった候補："));
  s.forEach(t=>el.appendChild(button(t.title,"",()=>{group="all";onlyFavorites=false;$("favoritesOnly").setAttribute("aria-pressed","false");$("query").value="";renderCats();choose(t,"suggest");})));
 }
 function changeMode(next){
  if(next===mode)return;
  mode=next;group="all";selected=null;$("chosen").textContent="文例を選択してください。";
  syncButtons("modes","mode",mode);renderCats();renderTemplates();renderSuggestions();dirty();
 }
 $("modes").addEventListener("click",e=>{const b=e.target.closest("button[data-mode]");if(b)changeMode(b.dataset.mode);});
 ["honorific","tone","length"].forEach(id=>$(id).addEventListener("click",e=>{const b=e.target.closest("button[data-value]");if(b&&prefs[id]!==b.dataset.value){prefs[id]=b.dataset.value;syncButtons(id,"value",prefs[id]);dirty();}}));
 $("query").addEventListener("input",renderTemplates);
 $("favoritesOnly").addEventListener("click",()=>{onlyFavorites=!onlyFavorites;$("favoritesOnly").setAttribute("aria-pressed",String(onlyFavorites));renderTemplates();});
 fields.forEach(id=>$(id).addEventListener("input",dirty));
 $("memo").addEventListener("input",()=>{renderSuggestions();resetReview();update();});
 $("generate").addEventListener("click",()=>{
  if(!selected)return;
  if(edited&&read("draft").trim()&&!window.confirm("編集した下書きを、新しい文章で置き換えますか？"))return;
  $("draft").value=E.build(selected.id,{...prefs,...Object.fromEntries(fields.map(id=>[id,read(id)]))});
  generated=true;stale=false;edited=false;resetReview();status("下書きができました。必要に応じて直接編集してください。");update();
  if(window.matchMedia("(max-width:940px)").matches)$("draftTitle").scrollIntoView({block:"start"});
  $("draft").focus({preventScroll:true});
 });
 $("draft").addEventListener("input",()=>{if(generated){edited=true;}else{status("文例を選んで下書きを作成してください。");}resetReview();update();});
 ["reviewed","safetyReviewed"].forEach(id=>$(id).addEventListener("change",update));
 $("copy").addEventListener("click",async()=>{
  update();if($("copy").disabled)return;
  const snapshot=read("draft");
  try{if(!navigator.clipboard?.writeText)throw new Error("Clipboard unavailable");await navigator.clipboard.writeText(snapshot);status("コピーしました。送信前にもう一度内容をご確認ください。");}
  catch{$("draft").focus();$("draft").select();status("自動コピーが利用できません。選択された文章を Ctrl+C（Macは⌘C）または長押しでコピーしてください。");}
 });
 function reset(){
  if([read("memo"),read("draft"),...fields.map(read)].some(x=>x.trim())&&!window.confirm("入力内容と下書きをすべて消去しますか？ お気に入りは残ります。"))return;
  mode="reply";group="all";selected=null;onlyFavorites=false;generated=false;stale=false;edited=false;
  prefs={honorific:"さん",tone:"polite",length:"normal"};
  ["memo","draft","query",...fields].forEach(id=>$(id).value="");
  $("chosen").textContent="文例を選択してください。";$("favoritesOnly").setAttribute("aria-pressed","false");
  syncButtons("modes","mode",mode);Object.keys(prefs).forEach(id=>syncButtons(id,"value",prefs[id]));
  resetReview();renderCats();renderTemplates();renderSuggestions();status("入力内容を消去しました。文例を選んでください。");update();
  $("modes").querySelector("button").focus();
 }
 $("reset").addEventListener("click",reset);
 // Do not restore sensitive form fields when returning via browser back/forward cache.
 window.addEventListener("pagehide",()=>{["memo","draft",...fields].forEach(id=>$(id).value="");resetReview();generated=false;stale=false;edited=false;});
 window.addEventListener("pageshow",e=>{if(e.persisted){status("ページに戻ったため、入力内容を消去しました。");renderSuggestions();update();}});
 renderCats();renderTemplates();update();
})();
