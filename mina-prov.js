(() => {
 'use strict';
 const API='https://gi-onkologi-mina-prov.fairyduck514.chatgpt.site/api';
 const sessionKey='gi-profile-v1', pendingKey='gi-save-result-v1';
 const names={
 'prov-sverige':'Sverige · GI-kompendiet och RCC','prov-sverige-rcc':'Sverige · RCC',
 'prov-norge-nynorsk':'Norge · Nynorsk','prov-norge-bokmal':'Norge · Bokmål','prov-norge-svenska':'Norge · på svenska','prov-usa-nci':'USA · NCI','prov-europa-esmo':'Europa · ESMO'};
 const dom=(tag,value,cls)=>{const e=document.createElement(tag);if(value!=null)e.textContent=value;if(cls)e.className=cls;return e};
 const clean=value=>{
  const input=String(value??'');
  if(!/<[a-z/!]|&(?:#|[a-z]+;)/i.test(input))return input;
  const template=document.createElement('template');template.innerHTML=input;
  return template.content.textContent.trim();
 };
 const add=(el,tag,value,cls)=>{const e=dom(tag,value,cls);el.append(e);return e};
 const button=(el,title,fn,cls='mine-button')=>{const b=add(el,'button',title,cls);b.type='button';b.onclick=fn;return b};
 const link=(el,title,url,cls)=>{const a=add(el,'a',title,cls);a.href=url;return a};
 const date=at=>new Intl.DateTimeFormat('sv-SE',{dateStyle:'medium',timeStyle:'short'}).format(at);
 const read=(storage,key)=>{try{return JSON.parse(storage.getItem(key))}catch{return null}};
 const clear=(storage,key)=>{try{storage.removeItem(key)}catch{}};
 const profile=()=>{const u=read(localStorage,sessionKey);return u?.token&&u.expires>Date.now()/1000?u:null};
 function remember(u){localStorage.setItem(sessionKey,JSON.stringify(u))}
 async function api(action,fields={},session=profile()){
  let resp;
  try{resp=await fetch(API,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session.token}:{})},body:JSON.stringify({action,...fields}),signal:AbortSignal.timeout(15000)})}
  catch{throw Error('Kunde inte nå Mina prov. Kontrollera nätet och försök igen.')}
  const out=await resp.json().catch(()=>({message:'Mina prov är tillfälligt otillgängligt.'}));
  if(!resp.ok){
   if(resp.status===401&&session&&profile()?.token===session.token){clear(localStorage,sessionKey);window.dispatchEvent(new Event('gi-profile-expired'))}
   throw Error(out.message||'Något gick fel. Försök igen.');
  }
  return out;
 }
 const sourceText=q=>q.sourceUrl?q.page:'GI-kompendiet, 3 mars 2026, s. '+q.page;
 function source(el,q){
  let src;try{src=new URL(q.sourceUrl)}catch{}
  if(src?.protocol==='https:'&&["cancer.gov","cancercentrum.se","doi.org","ecog-acrin.org","fda.gov","kunskapsbanken.cancercentrum.se","pmc.ncbi.nlm.nih.gov","pubmed.ncbi.nlm.nih.gov","www.annalsofoncology.org","www.asge.org","www.cancer.gov","www.ema.europa.eu","www.esmo.org","www.fda.gov","www.helsedirektoratet.no","www.sciencedirect.com"].includes(src.hostname)){
   const a=link(el,sourceText(q),src.href);a.target='_blank';a.rel='noopener noreferrer';
  }else add(el,'span',sourceText(q));
 }
 const labels=[
 [/\b(MRT|MRF|EMVI)\b|mri|diagnostic-imaging/i,'bilddiagnostik, lokal stadieindelning och hur riskfynd påverkar behandlingsvalet'],
 [/biomark|molecular|msi|mmr|ras-|her2|pd-l1|cldn|dpyd/i,'vilka biomarkörer som behöver bedömas och hur utfallet påverkar behandlingsvalet'],
 [/adjuv|periop|neoadj|preop|tnt|postop/i,'när behandling före eller efter operation är motiverad och hur den väljs'],
 [/metasta|levermet|lungmet|konvert/i,'hur utbredning och operabilitet påverkar valet mellan systemisk och lokal behandling'],
 [/strål|radiot|chemorad|kemorad/i,'när strålbehandling används, med vilket syfte och i kombination med vad'],
 [/pallia|linje|first-line|second-line|systemisk/i,'hur behandlingslinje, tidigare behandling och patientens förutsättningar påverkar behandlingsvalet'],
 [/uppfölj|kontroll|oppfolg|response|respons/i,'hur behandlingssvar bedöms och hur uppföljningen läggs upp'],
 [/kirurg|resek|oper|surgery/i,'hur man bedömer operabilitet och när kirurgi eller annan lokal behandling kan bli aktuell'],
 [/diagnost|stadie|patolog|staging|histolog/i,'vilka fynd som styr diagnostik, stadieindelning och nästa beslut'],
 [/toxic|biverk|säkerh|support|komplik/i,'vilka risker och biverkningar som behöver förebyggas, upptäckas och följas upp']
 ];
 const study=q=>labels.find(([pattern])=>pattern.test((q.sourceUrl?q.page:'')+' '+(q.family||'')))?.[1]||'vilka omständigheter som gör att handläggningen i frågan blir rätt';
 function makeReport(parent,a,bank,{historical=false}={}){
  parent.replaceChildren();
  parent.classList.add('gi-report-print');
  const title=add(parent,'h2','Repetitionsblad');title.tabIndex=-1;
  add(parent,'p',names[a.exam]+' · '+date(a.at)+' · '+a.correct+' rätt, '+(a.total-a.correct)+' fel'+(a.early?' · Avslutat i förtid':''));
  const list=new Map(bank.map(q=>[q.questionNo,q]));
  const topics=new Map(),unavailable=[];
  for(const [n,choice] of a.missed){
   const q=list.get(n);if(!q){unavailable.push(n);continue}
   if(!topics.has(q.topic))topics.set(q.topic,[]);topics.get(q.topic).push({q,choice});
  }
  if(!a.missed.length)add(parent,'p','Inga felsvar i den här omgången.');
  if(unavailable.length)add(parent,'p','Följande frågetexter är inte tillgängliga för den här versionen: '+unavailable.map(x=>'#'+x).join(', ')+'.');
  if(historical&&a.missed.length)add(parent,'p','Här visas resultat, frågor och tidigare facit från versionen du svarade på. Äldre facit kan ha rättats senare. Kontrollera alltid den aktuella källan.', 'mine-note');
  if(topics.size){
   add(parent,'h3','Vad kan jag läsa vidare om?');
   const ul=add(parent,'ul',null,'mine-study');
   for(const [topic,items] of [...topics].sort((a,b)=>b[1].length-a[1].length)){
    const li=add(ul,'li');add(li,'strong',topic+': ');
    const unique=[...new Set(items.map(({q})=>study(q)))];
    li.append('Repetera '+unique.slice(0,2).join('; och ')+'.');
    const refs=new Map();
    for(const {q} of items)refs.set((q.sourceUrl||'')+'|'+q.page,q);
    if(refs.size){
     li.append(' Börja med ');
     [...refs.values()].slice(0,3).forEach((q,i)=>{if(i)li.append('; ');source(li,q)});
     li.append(refs.size>3?'. Fler källor finns vid frågorna nedan.':'.');
    }
   }
  }
  const actions=add(parent,'div',null,'mine-actions mine-screen-only');
  button(actions,'Skriv ut eller spara som PDF',()=>window.print(),'mine-button mine-primary');
  add(parent,'p','Välj Spara som PDF i utskriftsdialogen. På iPhone kan du öppna utskriftsförhandsvisningen och sedan välja Dela → Spara i Filer.','mine-note mine-screen-only');
  for(const [topic,items] of topics){
   const group=add(parent,'section',null,'mine-report-topic');add(group,'h3',topic);
   for(const {q,choice} of items){
    const article=add(group,'article',null,'mine-report-item');
    add(article,'h4','Fråga '+q.questionNo);add(article,'p',clean(q.q));
    if(historical&&q.historicalRevision)add(article,'p','Den här frågan har ändrats. Nedan visas det historiska facit som användes när provet rättades, inte en aktuell rekommendation.','mine-note');
    if(q.choices?.[choice])add(article,'p','Ditt svar: '+clean(q.choices[choice]));
    const answer=add(article,'p');add(answer,'strong','Rätt svar: ');answer.append(clean(q.correct));
    add(article,'p',clean(q.why));const ref=add(article,'p','Källa: ');source(ref,q);
   }
  }
  add(parent,'p','Övningsmaterial, inte patientanpassad behandlingsrådgivning. Kontrollera alltid aktuell riktlinje.','mine-note');
  title.focus();
 }
 function resultView(a,bank,anchor){
  const panel=dom('section',null,'mine-panel mine-results');
  panel.lang='sv';
  anchor.after(panel);
  add(panel,'h2','Ta med dig det du vill repetera');
  const actions=add(panel,'div',null,'mine-actions');
  const status=add(panel,'p',null,'mine-note');status.setAttribute('role','status');
  const report=add(panel,'div');report.hidden=true;
  if(a.missed.length)button(actions,'Visa repetitionsblad',()=>{report.hidden=false;makeReport(report,a,bank)},'mine-button mine-primary');
  else add(panel,'p','Inga felsvar att repetera i den här omgången.');
  const save=button(actions,'Spara i Mina prov',saveResult);
  let current=profile();
  if(!current)add(panel,'p','Du kan läsa och skriva ut repetitionsbladet utan att logga in.','mine-note');
  async function saveResult(){
   if(!profile()){
    try{sessionStorage.setItem(pendingKey,JSON.stringify(a));location.href='./mina-prov.html';}
    catch{status.textContent='Din webbläsare blockerar tillfällig lagring. Du kan fortfarande skriva ut repetitionsbladet.'}
    return;
   }
   save.disabled=true;status.textContent='Sparar omgången …';
   try{
    await api('save',{attempt:a});status.replaceChildren('Sparat. ');
    link(status,'Visa Mina prov och lästips','./mina-prov.html#mina-lastips');save.hidden=true;
   }catch(e){status.textContent=e.message;save.disabled=false}
  }
  if(current)void saveResult();
 }
 async function bankFor(exam,version){
  if(!names[exam])throw Error('Provversionen gick inte att hitta.');
  const r=await fetch('./'+exam+'.html?granskning=20261206r2',{cache:'no-cache'});if(!r.ok)throw Error('Provfrågorna gick inte att hämta. Försök igen.');
  const t=await r.text(), match=t.match(/^const bank = (.*);$/m);
  if(!match)throw Error('Provfrågorna gick inte att läsa.');
  const rows=JSON.parse(match[1]);
  const release=Number(t.match(/^const bankRevision = (\d+);$/m)?.[1]||1);
  if(version===2&&release!==2)return [];
  if(version!==1&&version!==2)return [];
  if(version===2||release===1)return rows;
  const snapshot=t.match(/^const previousQuestions = (.*);$/m);
  if(!snapshot)return [];
  const original=JSON.parse(snapshot[1]);
  return rows.map(q=>original[q.questionNo]?{...original[q.questionNo],historicalRevision:true}:q);
 }
 let briefIndex;
 function getStudyIndex(){
  return briefIndex??=(fetch('./gi-lasindex-plan.json',{cache:'no-cache'}).then(r=>{
   if(!r.ok)throw Error('Ämnesregistret kunde inte hämtas.');
   return r.json();
  }).catch(e=>{briefIndex=null;throw e}));
 }
 function showStudy(parent,data,index){
  parent.replaceChildren();
  if(!window.GILastips)throw Error('Läsplanen kunde inte laddas.');
  const {top,qualifiedMisses,legacy,progress,minimum}=window.GILastips.score(data,index);
  const locked=progress.filter(p=>p.answered<minimum);
  const ready=progress.filter(p=>p.answered>=minimum);
  const titleFor=id=>id==='prov-norge-svenska'?'Norge · Helsedirektoratet':names[id]||id;
  if(!top.length){
   if(ready.length) add(parent,'p',qualifiedMisses
    ?'Inget tydligt mönster i de prov som nått gränsen än. Svara gärna på fler frågor från andra delar av provet.'
    :'Inga kvarstående felsvar bland dina sparade frågor i de prov som nått gränsen.');
   else add(parent,'p','För en samlad läsplan behöver du svara på minst '+minimum+' olika frågor i samma prov. Du kan fortfarande gå igenom varje felsvar i repetitionsbladet.');
  }
  if(locked.length){
   const box=top.length?add(parent,'details',null,'mine-study-how'):add(parent,'section');
   add(box,top.length?'summary':'h4','Så långt har du kommit mot en läsplan');
   const countList=add(box,'ul',null,'mine-focus-refs');
   for(const {edition,answered} of locked){
    const left=minimum-answered;
    add(countList,'li',titleFor(edition)+': '+answered+' av '+minimum+' olika frågor. Svara på '+left+(left===1?' fråga':' frågor')+' till.');
   }
  }
  if(legacy) add(parent,'p','Äldre omgångar som bara sparade felsvar räknas inte mot '+minimum+'-gränsen. Felsvaren finns kvar i provhistoriken.','mine-note');
  if(!top.length) return;
  add(parent,'p','Börja här. Läsplanen visar upp till tre områden från prov där du har besvarat minst 50 olika frågor.');
  const list=add(parent,'ol',null,'mine-focus-list');
  for(const item of top){
   const li=add(list,'li',null,'mine-focus-item');
   add(li,'h4',item.title);
   add(li,'p',item.region,'mine-note');
   const total=item.misses+item.correct;
   const older=item.legacy?' · '+item.legacy+' äldre felsvar':'';
   add(li,'p',(total?item.misses+' av '+total+' frågor besvarades fel enligt dina senast sparade svar'+older:(item.legacy+' äldre felsvar utan fullständig svarshistorik'))+' · '+item.distinct+' olika typer av fall med felsvar','mine-note');
   add(li,'p',item.guide);
   const refs=add(li,'ul',null,'mine-focus-refs');
   for(const ref of item.refs.slice(0,3))source(add(refs,'li'),{page:ref.chapter,sourceUrl:ref.url});
   const evidence=add(li,'details',null,'mine-study-how');
   add(evidence,'summary','Visa vilka frågor som ligger bakom');
   const details=add(evidence,'ul',null,'mine-focus-refs');
   for(const ref of item.refs){
    const row=add(details,'li');source(row,{page:ref.chapter,sourceUrl:ref.url});
    row.append(': '+(ref.ids.length===1?'fråga ':'frågor ')+ref.ids.map(id=>'#'+id).join(', '));
   }
  }
  const how=add(parent,'details',null,'mine-study-how');
  add(how,'summary','Så tas läsplanen fram');
  add(how,'p','Vi använder ditt senaste sparade svar per fråga. Felsvar från minst två olika typer av fall behövs för ett lästips. Många varianter av samma fall kan inte ensamma skapa ett lästips. Nyare svar och en större andel felsvar väger tyngre.');
  add(how,'p','Gränsen gäller per prov. Språkversioner av samma prov räknas ihop, och samma fråga räknas bara en gång. Läsplanen är ett stöd för övning, inte en bedömning av klinisk kompetens.');
 }
 function mount(root){
  let tab='login', page=0, refresh=0;
  const region=document.getElementById('mine-status');
  const announce=(m='')=>region.textContent=m;
  const pending=()=>read(sessionStorage,pendingKey);
  const fail=e=>announce(e.message);
  async function run(b,fn){b.disabled=true;announce();try{await fn()}catch(e){fail(e)}finally{b.disabled=false}}
  function signedOut(){
   root.replaceChildren();
   if(pending())add(root,'p','Din senaste provomgång väntar. Logga in eller skapa en profil för att kunna spara den.','mine-callout');
   const tabs=add(root,'div',null,'mine-actions');
   for(const [id,label] of [['login','Logga in'],['create','Skapa profil']]){
    const b=button(tabs,label,()=>{tab=id;announce();signedOut();document.getElementById('alias').focus()},'mine-button'+(tab===id?' mine-primary':''));
    b.setAttribute('aria-pressed',String(tab===id));
   }
   const form=add(root,'form');
   add(form,'h2',tab==='create'?'Välj ett alias':'Logga in i Mina prov');
   const aliasLabel=add(form,'label','Alias');aliasLabel.htmlFor='alias';
   const alias=add(form,'input');Object.assign(alias,{id:'alias',name:'username',maxLength:30,minLength:3,required:true,autocomplete:'username',autocapitalize:'none',spellcheck:false});
   const pLabel=add(form,'label','Fyrsiffrig kod');pLabel.htmlFor='pin';
   const pin=add(form,'input');Object.assign(pin,{id:'pin',name:'password',type:'password',inputMode:'numeric',pattern:'[0-9]{4}',maxLength:4,required:true,autocomplete:tab==='create'?'new-password':'current-password'});
   let again;
   if(tab==='create'){
    const l=add(form,'label','Upprepa koden');l.htmlFor='pin-confirm';
    again=add(form,'input');Object.assign(again,{id:'pin-confirm',type:'password',inputMode:'numeric',pattern:'[0-9]{4}',maxLength:4,required:true,autocomplete:'new-password'});
    add(form,'p','Profilen sparar vilka frågor du besvarat, dina svarsalternativ och provresultat. Det används för personlig historik och lästips. Du kan radera din historik och profil.','mine-note');
    add(form,'p','Använd inte ditt riktiga namn eller en kod du använder någon annanstans. Du behöver komma ihåg koden: vi kan inte återställa den.','mine-note');
   }
   const submit=add(form,'button',tab==='create'?'Skapa min profil':'Logga in','mine-button mine-primary');
   form.onsubmit=e=>{
    e.preventDefault();if(again&&again.value!==pin.value){announce('Koderna är inte lika.');again.focus();return}
    const action=tab;
    void run(submit,async()=>{
     try{localStorage.setItem('gi-storage-check','1');localStorage.removeItem('gi-storage-check')}catch{throw Error('Din webbläsare måste tillåta lokal lagring för att du ska kunna logga in.')}
     remember(await api(action,{alias:alias.value,pin:pin.value},null));
     page=0;await history();
    });
   };
  }
  async function history(){
   const version=++refresh;
   if(!profile()){signedOut();return}
   root.replaceChildren();
   const top=add(root,'div',null,'mine-top');
   add(top,'h2','Hej, '+profile().alias);
   const out=button(top,'Logga ut',()=>run(out,async()=>{
    await api('logout');clear(localStorage,sessionKey);clear(sessionStorage,pendingKey);tab='login';signedOut();announce('Du är utloggad.');
   }));
   add(root,'p','När du avslutar en omgång som inloggad sparas dina besvarade frågor automatiskt, även om du avslutar i förtid.','mine-note');
   const a=pending();
   if(a&&names[a.exam]){
    const banner=add(root,'section',null,'mine-callout');
    add(banner,'h3','Spara senaste provomgången?');
    add(banner,'p',names[a.exam]+' · '+a.correct+' rätt av '+a.total);
    const actions=add(banner,'div',null,'mine-actions');
    const b=button(actions,'Spara omgången',()=>run(b,async()=>{await api('save',{attempt:a});clear(sessionStorage,pendingKey);page=0;await history();announce('Omgången är sparad.')}),'mine-button mine-primary');
    button(actions,'Spara inte',()=>{clear(sessionStorage,pendingKey);void history()});
   }
   const studyPanel=add(root,'section',null,'mine-focus');studyPanel.id='mina-lastips';
   add(studyPanel,'h3','Din samlade läsplan');
   const studyContent=add(studyPanel,'div');studyContent.setAttribute('aria-live','polite');
   async function loadStudy(){
    studyContent.replaceChildren('Tar fram dina lästips …');
    try{
     const data=await api('study',{bankVersion:2});
     const index=data.history?await getStudyIndex():{};
     if(version===refresh&&profile())showStudy(studyContent,data,index);
    }catch(e){
     if(version!==refresh||!profile())return;
     studyContent.replaceChildren();
     add(studyContent,'p',e.message);button(studyContent,'Försök igen',()=>void loadStudy());
    }
   }
   void loadStudy();
   add(root,'h3','Provhistorik');
   const listing=add(root,'div');listing.setAttribute('aria-live','polite');listing.append('Laddar provhistorik …');
   const detail=add(root,'div');
   const settings=add(root,'details',null,'mine-settings');add(settings,'summary','Hantera profil');
   add(settings,'p','Här kan du radera din profil och alla sparade provomgångar. Det går inte att ångra.');
   const f=add(settings,'form');const desc=add(f,'label','Ange koden för att radera profilen');desc.htmlFor='delete-pin';
   const pi=add(f,'input');Object.assign(pi,{id:'delete-pin',type:'password',inputMode:'numeric',pattern:'[0-9]{4}',maxLength:4,required:true,autocomplete:'off'});
   const rm=add(f,'button','Radera profil och historik','mine-button mine-danger');
   f.onsubmit=e=>{e.preventDefault();if(!confirm('Vill du radera din profil och alla sparade provomgångar?'))return;void run(rm,async()=>{await api('delete-profile',{pin:pi.value});clear(localStorage,sessionKey);clear(sessionStorage,pendingKey);tab='login';signedOut();announce('Profilen och provhistoriken är raderade.')})};
   try{
    const data=await api('list',{page});
    if(version!==refresh||!profile())return;
    listing.replaceChildren();
    if(!data.attempts.length)add(listing,'p','Inga sparade prov ännu. Börja med att välja ett prov på startsidan.');
    for(const a of data.attempts){
     const row=add(listing,'article',null,'mine-attempt');
     add(row,'h4',names[a.exam]||'GI-onkologi');
     add(row,'p',date(a.at)+' · '+a.correct+' rätt, '+(a.total-a.correct)+' fel'+(a.early?' · Avslutat i förtid':'')+(a.review?' · Repetitionsomgång':''));
     const acts=add(row,'div',null,'mine-actions');
     const open=button(acts,'Visa repetitionsblad',()=>run(open,async()=>{
      const {attempt}=await api('get',{id:a.id});
      const bank=(attempt.missed.length||attempt.answers?.length)?await bankFor(attempt.exam,attempt.bankVersion??1):[];
      if(version!==refresh||!profile())return;
      makeReport(detail,attempt,bank,{historical:true});
      if(Array.isArray(attempt.answers)){
       const answered=add(detail,'details',null,'mine-study-how mine-screen-only');
       add(answered,'summary','Visa alla dina svar i omgången');
       add(answered,'p','Dina val och din poäng visas med frågans version vid provtillfället, när den finns tillgänglig.','mine-note');
       const missed=new Set(attempt.missed.map(([id])=>id)), questions=new Map(bank.map(q=>[q.questionNo,q]));
       const list=add(answered,'ol',null,'mine-focus-refs');
       for(const [id,choice] of attempt.answers){
        const q=questions.get(id), li=add(list,'li');
        add(li,'strong','Fråga '+id+' · '+(missed.has(id)?'Fel':'Rätt'));
        if(q){add(li,'p',clean(q.q));add(li,'p','Ditt svar: '+clean(q.choices?.[choice]));}
        else add(li,'p','Svarstexten finns inte tillgänglig för den här versionen. Poängen är oförändrad.');
       }
      }
     }));
     const del=button(acts,'Ta bort',()=>{if(!confirm('Ta bort just den här provomgången?'))return;void run(del,async()=>{await api('delete-attempt',{id:a.id});await history();announce('Omgången togs bort.')})});
     del.setAttribute('aria-label','Ta bort '+(names[a.exam]||'provet')+' från '+date(a.at));
    }
    if(page||data.more){
     const nav=add(listing,'div',null,'mine-actions');
     if(page)button(nav,'Nyare omgångar',()=>{page--;void history()});
     if(data.more)button(nav,'Äldre omgångar',()=>{page++;void history()});
    }
   }catch(e){if(version===refresh&&profile()){listing.replaceChildren();add(listing,'p',e.message);button(listing,'Försök igen',()=>void history())}}
  }
  window.addEventListener('gi-profile-expired',()=>{++refresh;tab='login';signedOut();announce('Logga in igen för att öppna provhistoriken.')});
  window.addEventListener('storage',e=>{if(e.key===sessionKey){++refresh;page=0;announce();void history()}});
  void history();
 }
 window.GIMinaProv={showResult:resultView};
 if(document.getElementById('mine-account'))mount(document.getElementById('mine-account'));
})();
