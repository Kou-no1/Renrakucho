/* Telephone and practice interface. */
(function phoneApp(){
 "use strict";
 const P=globalThis.RenrakuchoPhone,$=id=>document.getElementById(id);
 if(!P){$("phoneStatus").textContent="台本データが読み込めませんでした。ページを再読み込みしてください。";return;}
 let selected=null,activeCase=null;
 const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 function button(label,cls,fn,pressed){const b=node("button",cls,label);b.type="button";if(pressed!==undefined)b.setAttribute("aria-pressed",String(pressed));b.addEventListener("click",fn);return b;}
 function checkProgress(id,progress){
  const checks=[...$(id).querySelectorAll("input[type=checkbox]")];$(progress).textContent=checks.filter(x=>x.checked).length+" / "+checks.length+" 項目を確認";
 }
 function renderChecks(id,progress,items){
  const el=$(id);el.replaceChildren();
  items.forEach((s,i)=>{const label=node("label","check phone-check"),input=node("input");input.type="checkbox";input.id=id+"-"+i;input.autocomplete="off";input.addEventListener("change",()=>checkProgress(id,progress));label.append(input,node("span","",s));el.appendChild(label);});
  checkProgress(id,progress);
 }
 function resetChecks(){renderChecks("beforeChecks","beforeProgress",P.before);renderChecks("afterChecks","afterProgress",P.after);}
 function chooseScenario(id,move=true){
  const s=P.get(id);if(!s)return;
  selected=id;
  $("phoneScenarios").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.id===id)));
  $("phoneStatus").textContent="選択中："+s.title;
  $("selectedScenario").textContent=s.title;
  $("scenarioCaution").textContent=s.caution;
  $("phoneScript").hidden=false;
  resetChecks();
  const el=$("scriptSteps");el.replaceChildren();
  P.steps(id).forEach(step=>{
   const article=node("article","phone-step");
   article.append(node("h4","",step.title),node("p","say",step.say),node("p","muted",step.note));el.appendChild(article);
  });
  if(move){$("scriptTitle").focus({preventScroll:true});$("scriptTitle").scrollIntoView({block:"start"});}
 }
 const groups=[...new Set(P.scenarios.map(s=>s.group))];
 groups.forEach(group=>{
  const section=node("div","phone-group");section.appendChild(node("h3","",group));
  const grid=node("div","phone-grid");
  P.scenarios.filter(s=>s.group===group).forEach(s=>{
   const b=button(undefined,"phone-card",()=>chooseScenario(s.id),false);b.dataset.id=s.id;b.append(node("strong","",s.title),node("small","",s.subtitle+(s.risk?" / 要確認":"")),node("span","entry-link","台本を見る →"));grid.appendChild(b);
  });section.appendChild(grid);$("phoneScenarios").appendChild(section);
 });
 $("resetPhoneChecks").addEventListener("click",resetChecks);
 function selectCase(c){
  activeCase=c;
  $("practiceCases").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.id===c.id)));
  $("practiceBody").hidden=false;$("practiceCaseTitle").textContent=c.title;$("caseMessage").textContent=c.message;
  renderChoices();
  $("practiceCaseTitle").focus({preventScroll:true});$("practiceCaseTitle").scrollIntoView({block:"nearest"});
 }
 function renderChoices(){
  const el=$("caseChoices");el.replaceChildren();$("caseFeedback").replaceChildren();
  $("retryCase").hidden=true;$("openCaseScript").hidden=true;
  activeCase.choices.forEach((choice,i)=>{
   const b=button((i+1)+". "+choice,"case-choice",()=>{
    el.querySelectorAll("button").forEach((x,j)=>{x.setAttribute("aria-pressed",String(i===j));});
    const feedback=$("caseFeedback");feedback.replaceChildren();
    feedback.append(node("strong","",i===activeCase.answer?"この場面での参考になる返答です。":"別の伝え方も考えてみましょう。"),node("p","",activeCase.reason));
    if(i!==activeCase.answer)feedback.append(node("p","case-reference","参考："+activeCase.choices[activeCase.answer]));
    $("retryCase").hidden=false;$("openCaseScript").hidden=false;
   },false);el.appendChild(b);
  });
 }
 P.cases.forEach(c=>{
  const b=button(undefined,"practice-card",()=>selectCase(c),false);b.dataset.id=c.id;b.append(node("strong","",c.title),node("span","entry-link","事例を考える →"));$("practiceCases").appendChild(b);
 });
 $("retryCase").addEventListener("click",()=>{if(activeCase){renderChoices();$("caseChoices").querySelector("button")?.focus();}});
 $("openCaseScript").addEventListener("click",()=>{if(activeCase)chooseScenario(activeCase.scenario);});
 window.addEventListener("pagehide",()=>{if(selected)resetChecks();if(activeCase)renderChoices();});
})();
