/* Renrakucho v2 – offline template engine, no network or persistence. */
(function(root){
const engine=(function makeEngine(){
 const groups=[
 ["health","欠席・体調","🌡️"],
 ["attendance","登校・下校","🏫"],
 ["study","学習・宿題","📚"],
 ["life","生活・持ち物","🎒"],
 ["friends","友人関係","🤝"],
 ["support","不安・支援","🌱"],
 ["concern","相談・苦情","💬"],
 ["medical","けが・健康管理","🩹"],
 ["meeting","面談・日程","📅"],
 ["event","行事・お知らせ","📣"],
 ["growth","お礼・成長","✨"]
 ];
 // id, group, direction, title, keywords, core, optional detail, risk
 const rows=[
 ["absence","health","reply","欠席の連絡","欠席 休み 発熱 熱 風邪 体調","欠席の件、承知しました。どうぞお大事になさってください。","体調を優先して、無理のないようお過ごしください。",0],
 ["fever","health","reply","発熱・体調不良","発熱 熱 咳 腹痛 頭痛 風邪","体調についてお知らせいただきありがとうございます。どうぞお大事になさってください。","登校についてご心配な点がありましたら、お知らせください。",0],
 ["recovery","health","reply","回復・登校再開","回復 元気 登校 再開 治った","ご様子をお知らせいただきありがとうございます。無理のないよう、体調を大切にお過ごしください。","登校時に配慮が必要なことがありましたら、お知らせください。",0],
 ["long-absence","health","reply","欠席が続くとき","長期 欠席 続く 休み","ご連絡ありがとうございます。ご家庭でのご様子も大切にしながら、今後のことを一緒に考えたいと思います。","ご負担のない範囲で、ご心配な点をお聞かせください。",1],
 ["absence-out","health","out","欠席後の様子伺い","欠席 発熱 体調 休み","その後のご様子はいかがでしょうか。どうぞお大事になさってください。","ご家庭でのご様子や、学校へのご相談がありましたらお知らせください。",0],
 ["early-out","health","out","早退後の様子伺い","早退 体調 お迎え","早退後のご様子はいかがでしょうか。どうぞお大事になさってください。","学校で配慮が必要なことがありましたら、お知らせください。",0],
 ["health-out","health","out","体調面の相談","眠い 体調不良 心配","{child}の体調について、ご家庭でのご様子をお聞きしたくご連絡しました。","気になることがありましたら、無理のない範囲でお知らせください。",0],
 ["late","attendance","reply","遅刻の連絡","遅刻 遅れ 病院 通院","遅れて登校されるとのご連絡、承知しました。どうぞお気をつけてお越しください。","到着予定に変更がありましたら、学校の連絡方法に沿ってお知らせください。",0],
 ["leave","attendance","reply","早退・お迎え","早退 お迎え 引き取り","早退・お迎えについてのご連絡、承知しました。","時刻や引き渡し方法について、必要な点を確認させてください。",1],
 ["route","attendance","reply","下校方法の変更","下校 送迎 引き渡し 変更","下校方法についてお知らせいただきありがとうございます。","安全な引き渡しのため、学校の手続きに沿って確認させてください。",1],
 ["morning","attendance","reply","登校をしぶる","登校しぶり 行きたくない 不登校 朝","朝のご様子をお知らせいただきありがとうございます。{child}のお気持ちを大切にしたいと思います。","登校のことについて、ご家庭と学校で無理のない方法を考えたいと思います。",1],
 ["pickup-out","attendance","out","引き渡し方法の確認","引き渡し 迎え 下校","本日の下校・引き渡し方法について確認させてください。","学校の決まりに沿って、安全に対応するための確認です。",1],
 ["homework","study","reply","宿題ができなかった","宿題 できない 忘れ 宿題未完","宿題についてお知らせいただきありがとうございます。事情について承知しました。","ご家庭でのご負担や困っている点がありましたら、お知らせください。",0],
 ["homework-question","study","reply","宿題の質問","宿題 質問 やり方 わからない","宿題についてご質問いただきありがとうございます。内容を確認してお伝えしたいと思います。","分かりにくかったところがありましたら、併せてお知らせください。",0],
 ["study-worry","study","reply","勉強が分からない","学習 勉強 算数 国語 苦手 わからない","学習面についてお知らせいただきありがとうございます。{child}がどのようなところで困っているのか、丁寧に捉えたいと思います。","ご家庭での様子もお聞きしながら、支援の方法を考えたいと思います。",0],
 ["test","study","reply","テスト・成績の相談","テスト 点数 成績 評価 通知表","学習や評価についてご相談いただきありがとうございます。具体的な状況を確認したうえでお話ししたいと思います。","気になっている点をお聞かせいただけると助かります。",1],
 ["study-out","study","out","学習面の様子共有","学習 授業 つまずき","{child}の学習について、ご家庭と様子を共有したくご連絡しました。","ご家庭でお気づきの点がありましたら、お聞かせください。",0],
 ["focus-out","study","out","授業中の様子共有","集中 授業 態度","{child}の授業中の様子についてご相談したく、ご連絡しました。","本人の困りごとも含め、支援の方法を一緒に考えたいと思います。",0],
 ["submission-out","study","out","提出物の確認","提出物 プリント 宿題 未提出","提出物について確認させていただきたく、ご連絡しました。","行き違いがありましたらご容赦ください。",0],
 ["forgot","life","reply","忘れ物の連絡","忘れ物 忘れた 教科書 体操着","持ち物についてのご連絡、承知しました。お知らせいただきありがとうございます。","必要な対応については、学校の状況を確認したいと思います。",0],
 ["lost","life","reply","なくし物の相談","なくした 紛失 落とし物","なくし物についてお知らせいただきありがとうございます。学校での状況も確認したいと思います。","分かる範囲で、最後に使った場所などをお知らせいただけると助かります。",0],
 ["item-out","life","out","学用品のお願い","教科書 ノート 持ち物 忘れ物","学用品についてご確認をお願いしたく、ご連絡しました。","お手数をおかけしますが、よろしくお願いいたします。",0],
 ["clothes-out","life","out","体操着・給食着の確認","体操着 給食着 着替え","体操着・給食着などの持ち物について確認させてください。","必要な物についてご家庭でもご確認いただけますと幸いです。",0],
 ["routine-out","life","out","生活面の相談","生活習慣 睡眠 朝食 忘れ物","{child}の学校生活について、ご家庭と様子を共有したくご連絡しました。","ご家庭でのお困りごとやお気づきの点がありましたら、お聞かせください。",0],
 ["fight","friends","reply","友達とのけんか・トラブル","けんか 喧嘩 トラブル 友達 暴言","ご心配な状況をお知らせいただきありがとうございます。事実関係を丁寧に確認することが大切だと考えております。","{child}のお気持ちも大切にしながら、今後の対応についてご相談したいと思います。",1],
 ["bullying","friends","reply","いじめ・からかいの相談","いじめ からかい 無視 仲間外れ 悪口 叩か","ご心配な状況をお知らせいただきありがとうございます。お申し出を重く受け止めております。","{child}の安全と気持ちを大切にし、学校としての対応について直接お話ししたいと思います。",1],
 ["friend-worry","friends","reply","友達ができない・孤立","孤立 友達がいない ひとり 仲間","ご家庭でのご様子をお知らせいただきありがとうございます。{child}が安心して過ごせることを大切にしたいと思います。","学校での様子についても丁寧に確認し、ご相談したいと思います。",1],
 ["friend-out","friends","out","友人関係について相談","トラブル 友人 けんか","{child}の友人関係について、共有・ご相談したいことがありご連絡しました。","詳しい内容については、個人情報に配慮しながら直接お話しできればと思います。",1],
 ["bullying-out","friends","out","いじめに関する連絡","いじめ からかい 安全","{child}の安心・安全に関わることで、ご相談したいことがあります。","学校としての対応について、直接お話しする機会をいただければと思います。",1],
 ["anxiety","support","reply","学校生活への不安","不安 心配 泣く 緊張","ご心配なことをお知らせいただきありがとうございます。{child}のお気持ちを大切にしたいと思います。","ご家庭での様子をお聞きしながら、どのような支援がよいか一緒に考えたいと思います。",1],
 ["accommodation","support","reply","配慮・支援のお願い","配慮 支援 特性 苦手 感覚","必要な配慮についてお知らせいただきありがとうございます。具体的にどのような支援ができるか確認したいと思います。","ご本人の希望も大切にしながら、ご家庭と相談させてください。",1],
 ["home-change","support","reply","家庭での変化・事情","家庭 事情 変化 引越し","大切なことをお知らせいただきありがとうございます。{child}のお気持ちに配慮したいと思います。","学校で必要な配慮がありましたら、ご無理のない範囲でお知らせください。",1],
 ["support-out","support","out","学校での支援相談","支援 配慮 困りごと","{child}がより安心して学校生活を送るための支援について、ご相談したくご連絡しました。","本人の気持ちやご家庭での様子も大切にして考えたいと思います。",1],
 ["complaint","concern","reply","ご意見・苦情の受け止め","苦情 不満 納得できない 抗議 おかしい","ご意見をお寄せいただきありがとうございます。ご心配をおかけしていることを受け止めております。","内容や経緯を丁寧に確認したうえで、改めてお話ししたいと思います。",1],
 ["teacher-concern","concern","reply","教員の対応への相談","先生 教師 指導 対応 発言","学校での対応についてご意見をいただきありがとうございます。お申し出の内容を丁寧に確認したいと思います。","必要に応じて学校内で共有し、対応についてご相談したいと思います。",1],
 ["apology","concern","reply","学校側の誤りへのお詫び","謝罪 お詫び ミス 誤り 間違い","ご迷惑をおかけし、申し訳ございません。","経緯と今後の対応について、確認した内容をお伝えしたいと思います。",1],
 ["pending","concern","reply","その場で回答できない相談","確認中 後日 回答 質問 相談","ご相談いただきありがとうございます。確認が必要なため、現時点では確定した回答を差し上げられません。","確認後のご連絡方法について、ご相談させてください。",0],
 ["difficult-out","concern","out","直接話したい内容の連絡","相談 電話 面談 急ぎ","{child}についてご相談したいことがあり、ご連絡しました。","差し支えない範囲で、ご都合のよい連絡方法をお知らせください。",1],
 ["injury","medical","reply","けが・痛みの連絡","けが 怪我 痛み 捻挫 骨折","けがや痛みについてお知らせいただきありがとうございます。どうぞお大事になさってください。","学校で配慮が必要なことがありましたら、学校の手続きに沿って確認させてください。",1],
 ["medication","medical","reply","服薬のお願い","服薬 薬 投薬 飲ませ","お薬についてお知らせいただきありがとうございます。対応の可否や手順について、学校の取り決めに沿って確認させてください。","必要な書類や指示についても、確認のうえご相談したいと思います。",1],
 ["allergy","medical","reply","アレルギーの連絡","アレルギー 給食 アナフィラキシー","アレルギーについてお知らせいただきありがとうございます。安全に関わるため、学校の手順に沿って確認させてください。","対応については、関係者と確認した内容をもとにご相談したいと思います。",1],
 ["injury-out","medical","out","学校でのけが・事故の連絡","けが 事故 怪我 保健室","{child}のけが・体調についてご連絡しました。","確認した事実や対応について、直接お伝えしたいと思います。",1],
 ["medicine-out","medical","out","服薬・アレルギー対応確認","服薬 アレルギー 薬 給食","健康管理上の配慮について確認させていただきたく、ご連絡しました。","学校の手順に沿って、必要な情報や書類を確認したいと思います。",1],
 ["meeting-reply","meeting","reply","面談の希望","面談 相談 会いたい 話したい","面談についてのご希望、承知しました。日程や方法について確認させてください。","ご都合のよい時間帯がありましたら、お知らせください。",0],
 ["schedule","meeting","reply","日程変更の依頼","日程 変更 都合 時間","日程変更についてお知らせいただきありがとうございます。調整できる日時を確認したいと思います。","ご都合のよい候補日時をお知らせいただけますと助かります。",0],
 ["after-meeting","meeting","reply","面談後のお礼への返信","面談 お礼 ありがとう","こちらこそ、お時間をいただきありがとうございました。今後もご家庭と連携していきたいと思います。","お気づきのことがありましたら、お知らせください。",0],
 ["meeting-out","meeting","out","面談・相談のご案内","面談 日程 相談","{child}についてお話しする機会をいただければと思い、ご連絡しました。","ご都合のよい日時をお知らせいただけますと幸いです。",0],
 ["event-reply","event","reply","行事についての質問","行事 遠足 運動会 修学旅行","行事についてご質問いただきありがとうございます。内容を確認したうえでお伝えしたいと思います。","ほかにもご不明な点がありましたら、お知らせください。",0],
 ["event-absence","event","reply","行事の欠席・参加変更","行事 欠席 参加 変更","行事への参加についてお知らせいただきありがとうございます。必要な対応を確認させてください。","詳細については学校の手続きに沿ってご相談したいと思います。",0],
 ["event-out","event","out","行事の案内","行事 案内 遠足 運動会","学校行事についてお知らせいたします。","詳細や持ち物などをご確認いただけますと幸いです。",0],
 ["event-report","event","out","行事後の様子共有","行事 報告 成長","行事での{child}の様子をお伝えしたく、ご連絡しました。","ご家庭でもお話を聞いていただけるとうれしく思います。",0],
 ["thanks","growth","reply","保護者からのお礼","ありがとう 感謝 お礼","温かいお言葉をいただきありがとうございます。","今後も{child}の成長を一緒に見守っていければと思います。",0],
 ["positive","growth","reply","家庭での頑張り・成長","頑張り 成長 できた うれしい","ご家庭での素敵なご様子をお知らせいただきありがとうございます。","{child}の頑張りを大切にしていきたいと思います。",0],
 ["praise-out","growth","out","学校での頑張り・成長","頑張り 成長 褒める","{child}の学校での頑張りをお伝えしたく、ご連絡しました。","ご家庭でもぜひ話題にしていただけるとうれしいです。",0],
 ["friend-good","growth","out","友人とのよい関わり","友達 仲良し 良い","{child}の友達との関わりについて、うれしい様子をお伝えしたくご連絡しました。","これからも本人のよいところを大切にしていきたいと思います。",0],
 ["general","concern","reply","その他の連絡への返信","その他 連絡 承知","ご連絡いただきありがとうございます。内容を承知しました。","必要な点については確認しながら対応したいと思います。",0]
 ];
 const templates=rows.map(([id,group,mode,title,keywords,core,detail,risk])=>({id,group,mode,title,keywords,core,detail,risk:!!risk}));
 const tones={polite:{out:"いつもお世話になっております。",close:"どうぞよろしくお願いいたします。"},warm:{out:"いつもありがとうございます。",close:"何かございましたら、お知らせください。"},plain:{out:"",close:"よろしくお願いいたします。"}};
 const clean=v=>String(v??"").trim();
 const normalize=v=>clean(v).normalize("NFKC").toLowerCase();
 const punct=v=>{const x=clean(v);return x&&!/[。！？!?…」）)]$/.test(x)?x+"。":x;};
 function search({mode="reply",group="all",query="",favorites=null,riskOnly=false}={}){
  const terms=normalize(query).split(/\s+/).filter(Boolean);
  return templates.filter(t=>(mode==="all"||t.mode===mode)&&(group==="all"||t.group===group)&&(!favorites||favorites.includes(t.id))&&(!riskOnly||t.risk)&&terms.every(w=>normalize([t.title,t.keywords,t.core,...groups.find(g=>g[0]===t.group)].join(" ")).includes(w)));
 }
 function suggest(message,mode="reply"){
  const m=normalize(message);
  if(!m)return [];
  return templates.filter(t=>t.mode===mode).map(t=>({t,score:t.keywords.split(" ").filter(k=>m.includes(normalize(k))).reduce((s,k)=>s+Math.min(k.length,6),0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||Number(b.t.risk)-Number(a.t.risk)).slice(0,4).map(x=>x.t);
 }
 function build(id,options={}){
  const t=templates.find(x=>x.id===id);if(!t)return "";
  const name=clean(options.name);
  const honor=["さん","くん","ちゃん",""].includes(options.honorific)?options.honorific:"さん";
  const child=name?(honor&&name.endsWith(honor)?name:name+honor):"お子さん";
  const expand=s=>s.replace(/\{child\}/g,()=>child);
  const tone=tones[options.tone]||tones.polite;
  const length=["short","normal","detail"].includes(options.length)?options.length:"normal";
  const parts=[length==="short"||t.mode==="reply"?"":tone.out,expand(t.core),punct(options.fact),punct(options.action),punct(options.request),length==="detail"?expand(t.detail):"",length==="short"?"":tone.close];
  return [...new Set(parts.filter(Boolean))].join(length==="short"?"":"\n");
 }
 function routeConfig(route){
  const routes={reply:{mode:"reply",onlyFavorites:false,riskOnly:false},out:{mode:"out",onlyFavorites:false,riskOnly:false},care:{mode:"reply",onlyFavorites:false,riskOnly:true},favorites:{mode:"all",onlyFavorites:true,riskOnly:false}};
  return Object.prototype.hasOwnProperty.call(routes,route)?{...routes[route]}:{...routes.reply};
 }
 const riskPattern=/いじめ|虐待|自殺|自傷|死にたい|暴力|暴行|けが|怪我|事故|骨折|アレルギー|服薬|投薬|アナフィラキシー|苦情|脅迫|性被害|行方不明|不登校|パニック|意識不明|呼吸困難|出血|警察|救急|差別|体罰|殺す/;
 const urgentPattern=/意識がない|意識不明|呼吸困難|息ができない|大量出血|アナフィラキシー|行方不明|自殺する|死にたい|殺す|今すぐ危険|救急車/;
 const placeholder=/[〇○◯]{2,}|【[^】]+】|\{[^}]+\}|\bTODO\b|\[要確認\]/i;
 function assess({id,message="",draft="",fact="",action="",request=""}={}){
  const t=templates.find(x=>x.id===id);
  const text=[message,draft,fact,action,request].join(" ");
  return {sensitive:!!(t?.risk||riskPattern.test(text)||urgentPattern.test(text)),urgent:urgentPattern.test(text),placeholder:placeholder.test(draft),empty:!clean(draft),needsSpecific:!!(t&&["apology","injury-out","praise-out","friend-good","event-out","event-report","item-out","clothes-out","submission-out","study-out","focus-out","routine-out"].includes(t.id)&&!clean(fact)&&!clean(action)&&!clean(request))};
 }
 function canCopy({id,message,draft,fact,action,request,reviewed=false,safetyReviewed=false,stale=false}={}){
  const r=assess({id,message,draft,fact,action,request});
  return !stale&&!r.empty&&!r.placeholder&&reviewed&&(!r.sensitive||safetyReviewed);
 }
 return {groups,templates,search,suggest,build,assess,canCopy,routeConfig};
})();
if(typeof module==='object'&&module.exports)module.exports=engine;else root.Renrakucho=engine;
})(globalThis);
