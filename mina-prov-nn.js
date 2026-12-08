(() => {
 'use strict';
 const API='https://gi-onkologi-mina-prov.fairyduck514.chatgpt.site/api';
 const sessionKey='gi-profile-v1', pendingKey='gi-save-result-v1';
 const names={
 'prov-sverige':'Sverige · GI-kompendiet og RCC','prov-sverige-rcc':'Sverige · RCC',
 'prov-norge-nynorsk':'Noreg · Nynorsk','prov-norge-bokmal':'Noreg · Bokmål','prov-norge-svenska':'Noreg · på svensk','prov-usa-nci':'USA · NCI','prov-europa-esmo':'Europa · ESMO'};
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
 const date=at=>new Intl.DateTimeFormat('nn-NO',{dateStyle:'medium',timeStyle:'short'}).format(at);
 const read=(storage,key)=>{try{return JSON.parse(storage.getItem(key))}catch{return null}};
 const clear=(storage,key)=>{try{storage.removeItem(key)}catch{}};
 const profile=()=>{const u=read(localStorage,sessionKey);return u?.token&&u.expires>Date.now()/1000?u:null};
 function remember(u){localStorage.setItem(sessionKey,JSON.stringify(u))}
 async function api(action,fields={},session=profile()){
  let resp;
  try{resp=await fetch(API,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session.token}:{})},body:JSON.stringify({action,...fields}),signal:AbortSignal.timeout(15000)})}
  catch{throw Error('Fekk ikkje kontakt med Mine prøver. Kontroller nettet og prøv igjen.')}
  const out=await resp.json().catch(()=>({message:'Mine prøver er mellombels utilgjengelege.'}));
  if(!resp.ok){
   if(resp.status===401&&session&&profile()?.token===session.token){clear(localStorage,sessionKey);window.dispatchEvent(new Event('gi-profile-expired'))}
   throw Error(out.message||'Noko gjekk gale. Prøv igjen.');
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
 [/\b(MRT|MRF|EMVI)\b|mri|diagnostic-imaging/i,'biletdiagnostikk, lokal stadieinndeling og korleis risikofunn påverkar behandlingsvalet'],
 [/biomark|molecular|msi|mmr|ras-|her2|pd-l1|cldn|dpyd/i,'kva biomarkørar som må vurderast, og korleis funna påverkar behandlingsvalet'],
 [/adjuv|periop|neoadj|preop|tnt|postop/i,'når behandling før eller etter kirurgi er grunngjeven, og korleis behandlinga blir vald'],
 [/metasta|levermet|lungmet|konvert/i,'korleis sjukdomsutbreiing og operabilitet påverkar valet mellom systemisk og lokal behandling'],
 [/strål|radiot|chemorad|kemorad/i,'når strålebehandling blir brukt, med kva føremål og i kombinasjon med kva'],
 [/pallia|linje|first-line|second-line|systemisk/i,'korleis behandlingslinje, tidlegare behandling og føresetnadene til pasienten påverkar valet'],
 [/uppfölj|kontroll|oppfolg|response|respons/i,'korleis ein vurderer behandlingsrespons og legg opp oppfølginga'],
 [/kirurg|resek|oper|surgery/i,'korleis ein vurderer operabilitet, og når kirurgi eller anna lokal behandling kan vere aktuelt'],
 [/diagnost|stadie|patolog|staging|histolog/i,'kva funn som styrer diagnostikk, stadieinndeling og neste avgjerd'],
 [/toxic|biverk|säkerh|support|komplik/i,'kva risikoar og biverknader som må førebyggjast, oppdagast og følgjast opp']
 ];
 const study=q=>labels.find(([pattern])=>pattern.test((q.sourceUrl?q.page:'')+' '+(q.family||'')))?.[1]||'kva som gjer den føreslegne handteringa til det rette valet';
 function makeReport(parent,a,bank,{historical=false}={}){
  parent.replaceChildren();
  parent.classList.add('gi-report-print');
  const title=add(parent,'h2','Repetisjonsark');title.tabIndex=-1;
  add(parent,'p',names[a.exam]+' · '+date(a.at)+' · '+a.correct+' rette, '+(a.total-a.correct)+' feil'+(a.early?' · Avslutta før tida':''));
  const list=new Map(bank.map(q=>[q.questionNo,q]));
  const topics=new Map(),unavailable=[];
  for(const [n,choice] of a.missed){
   const q=list.get(n);if(!q){unavailable.push(n);continue}
   if(!topics.has(q.topic))topics.set(q.topic,[]);topics.get(q.topic).push({q,choice});
  }
  if(!a.missed.length)add(parent,'p','Ingen feil svar i denne runden.');
  if(unavailable.length)add(parent,'p','Desse spørsmålstekstane er ikkje tilgjengelege for denne versjonen: '+unavailable.map(x=>'#'+x).join(', ')+'.');
  if(historical&&a.missed.length)add(parent,'p','Her ser du resultat, spørsmål og fasit frå versjonen du svarte på. Eldre fasitar kan ha blitt retta seinare. Kontroller alltid den gjeldande kjelda.', 'mine-note');
  if(topics.size){
   add(parent,'h3','Kva kan eg lese vidare om?');
   const ul=add(parent,'ul',null,'mine-study');
   for(const [topic,items] of [...topics].sort((a,b)=>b[1].length-a[1].length)){
    const li=add(ul,'li');add(li,'strong',topic+': ');
    const unique=[...new Set(items.map(({q})=>study(q)))];
    li.append('Repetera '+unique.slice(0,2).join('; og ')+'.');
    const refs=new Map();
    for(const {q} of items)refs.set((q.sourceUrl||'')+'|'+q.page,q);
    if(refs.size){
     li.append(' Start med ');
     [...refs.values()].slice(0,3).forEach((q,i)=>{if(i)li.append('; ');source(li,q)});
     li.append(refs.size>3?'. Du finn fleire kjelder ved spørsmåla nedanfor.':'.');
    }
   }
  }
  const actions=add(parent,'div',null,'mine-actions mine-screen-only');
  button(actions,'Skriv ut eller lagre som PDF',()=>window.print(),'mine-button mine-primary');
  add(parent,'p','Vel Lagre som PDF i utskriftsvindauget. På iPhone kan du opne førehandsvisinga og deretter velje Del → Lagre i Filer.','mine-note mine-screen-only');
  for(const [topic,items] of topics){
   const group=add(parent,'section',null,'mine-report-topic');add(group,'h3',topic);
   for(const {q,choice} of items){
    const article=add(group,'article',null,'mine-report-item');
    add(article,'h4','Spørsmål '+q.questionNo);add(article,'p',clean(q.q));
    if(historical&&q.historicalRevision)add(article,'p','Dette spørsmålet er endra. Nedanfor ser du fasiten som blei brukt då prøva blei retta, ikkje ei gjeldande tilråding.','mine-note');
    if(q.choices?.[choice])add(article,'p','Ditt svar: '+clean(q.choices[choice]));
    const answer=add(article,'p');add(answer,'strong','Rett svar: ');answer.append(clean(q.correct));
    add(article,'p',clean(q.why));const ref=add(article,'p','Kjelde: ');source(ref,q);
   }
  }
  add(parent,'p','Øvingsmateriell, ikkje behandlingsråd for enkeltpasientar. Kontroller alltid gjeldande retningslinje.','mine-note');
  title.focus();
 }
 function resultView(a,bank,anchor){
  const panel=dom('section',null,'mine-panel mine-results');
  panel.lang='nn';
  anchor.after(panel);
  add(panel,'h2','Ta med deg det du vil repetere');
  const actions=add(panel,'div',null,'mine-actions');
  const status=add(panel,'p',null,'mine-note');status.setAttribute('role','status');
  const report=add(panel,'div');report.hidden=true;
  if(a.missed.length)button(actions,'Vis repetisjonsark',()=>{report.hidden=false;makeReport(report,a,bank)},'mine-button mine-primary');
  else add(panel,'p','Ingen feil svar å repetere i denne runden.');
  const save=button(actions,'Lagre i Mine prøver',saveResult);
  let current=profile();
  if(!current)add(panel,'p','Du kan lese og skrive ut repetisjonsarket utan å logge inn.','mine-note');
  async function saveResult(){
   if(!profile()){
    try{sessionStorage.setItem(pendingKey,JSON.stringify(a));location.href='./mina-prov-nn.html';}
    catch{status.textContent='Nettlesaren hindrar mellombels lagring. Du kan framleis skrive ut repetisjonsarket.'}
    return;
   }
   save.disabled=true;status.textContent='Lagrar runden …';
   try{
    await api('save',{attempt:a});status.replaceChildren('Lagra. ');
    link(status,'Vis Mine prøver og lesetips','./mina-prov-nn.html#mina-lastips');save.hidden=true;
   }catch(e){status.textContent=e.message;save.disabled=false}
  }
  if(current)void saveResult();
 }
 async function bankFor(exam,version){
  if(!names[exam])throw Error('Fann ikkje prøveversjonen.');
  const hasNynorskBank=version===2&&['prov-europa-esmo','prov-usa-nci'].includes(exam);
  const file=hasNynorskBank?exam+'-nn':exam;
  const r=await fetch('./'+file+'.html?granskning=20261206r2',{cache:'no-cache'});if(!r.ok)throw Error('Fekk ikkje henta spørsmåla. Prøv igjen.');
  const t=await r.text(), match=t.match(/^const bank = (.*);$/m);
  if(!match)throw Error('Fekk ikkje lese spørsmåla.');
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
   if(!r.ok)throw Error('Fekk ikkje henta emneregisteret.');
   return r.json();
  }).catch(e=>{briefIndex=null;throw e}));
 }
 function showStudy(parent,data,index){
  parent.replaceChildren();
  if(!window.GILastips)throw Error('Fekk ikkje lasta leseplanen.');
  const {top,qualifiedMisses,legacy,progress,minimum}=window.GILastips.score(data,index);
  const locked=progress.filter(p=>p.answered<minimum);
  const ready=progress.filter(p=>p.answered>=minimum);
  const titleFor=id=>id==='prov-norge-svenska'?'Noreg · Helsedirektoratet':names[id]||id;
  if(!top.length){
   if(ready.length) add(parent,'p',qualifiedMisses
    ?'Ikkje noko tydeleg mønster enno i prøvene som har nådd grensa. Svar gjerne på fleire spørsmål frå andre delar av prøva.'
    :'Ingen spørsmål står att med feil svar i prøvene som har nådd grensa.');
   else add(parent,'p','For å få ein samla leseplan må du svare på minst '+minimum+' ulike spørsmål i same prøve. Du kan framleis gå gjennom kvart feilsvar i repetisjonsarket.');
  }
  if(locked.length){
   const box=top.length?add(parent,'details',null,'mine-study-how'):add(parent,'section');
   add(box,top.length?'summary':'h4','Så langt har du kome mot ein leseplan');
   const countList=add(box,'ul',null,'mine-focus-refs');
   for(const {edition,answered} of locked){
    add(countList,'li',titleFor(edition)+': '+answered+' av '+minimum+' ulike spørsmål. Svar på '+(minimum-answered)+' til.');
   }
  }
  if(legacy) add(parent,'p','Eldre rundar som berre lagra feilsvar, tel ikkje mot grensa på '+minimum+' spørsmål. Du finn framleis feilsvara i prøvehistorikken.','mine-note');
  if(!top.length) return;
  add(parent,'p','Start her. Leseplanen viser opptil tre område frå prøver der du har svart på minst 50 ulike spørsmål.');
  const list=add(parent,'ol',null,'mine-focus-list');
  for(const item of top){
   const li=add(list,'li',null,'mine-focus-item');
   add(li,'h4',item.title);
   add(li,'p',item.region,'mine-note');
   const total=item.misses+item.correct;
   const older=item.legacy?' · '+item.legacy+' eldre feilsvar':'';
   add(li,'p',(total?'Du svarte feil på '+item.misses+' av '+total+' spørsmål, ut frå dei sist lagra svara'+older:(item.legacy+' eldre feilsvar utan fullstendig svarhistorikk'))+' · '+item.distinct+' ulike typar tilfelle med feilsvar','mine-note');
   add(li,'p',item.guide);
   const refs=add(li,'ul',null,'mine-focus-refs');
   for(const ref of item.refs.slice(0,3))source(add(refs,'li'),{page:ref.chapter,sourceUrl:ref.url});
   const evidence=add(li,'details',null,'mine-study-how');
   add(evidence,'summary','Vis kva spørsmål som ligg til grunn');
   const details=add(evidence,'ul',null,'mine-focus-refs');
   for(const ref of item.refs){
    const row=add(details,'li');source(row,{page:ref.chapter,sourceUrl:ref.url});
    row.append(': spørsmål '+ref.ids.map(id=>'#'+id).join(', '));
   }
  }
  const how=add(parent,'details',null,'mine-study-how');
  add(how,'summary','Slik blir leseplanen laga');
  add(how,'p','Vi bruker det sist lagra svaret ditt på kvart spørsmål. Det må vere feilsvar frå minst to ulike typar tilfelle for å gi eit lesetips. Mange variantar av same tilfelle kan ikkje åleine gi eit lesetips. Nyare svar og ein større del feilsvar tel meir.');
  add(how,'p','Grensa gjeld per prøve. Språkversjonar av same prøve blir rekna saman, og same spørsmål tel berre éin gong. Leseplanen er eit hjelpemiddel til øving, ikkje ei vurdering av klinisk kompetanse.');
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
   if(pending())add(root,'p','Den siste prøverunden din ventar. Logg inn eller opprett ein profil for å lagre han.','mine-callout');
   const tabs=add(root,'div',null,'mine-actions');
   for(const [id,label] of [['login','Logg inn'],['create','Opprett profil']]){
    const b=button(tabs,label,()=>{tab=id;announce();signedOut();document.getElementById('alias').focus()},'mine-button'+(tab===id?' mine-primary':''));
    b.setAttribute('aria-pressed',String(tab===id));
   }
   const form=add(root,'form');
   add(form,'h2',tab==='create'?'Vel eit alias':'Logg inn i Mine prøver');
   const aliasLabel=add(form,'label','Alias');aliasLabel.htmlFor='alias';
   const alias=add(form,'input');Object.assign(alias,{id:'alias',name:'username',maxLength:30,minLength:3,required:true,autocomplete:'username',autocapitalize:'none',spellcheck:false});
   const pLabel=add(form,'label','Firesifra kode');pLabel.htmlFor='pin';
   const pin=add(form,'input');Object.assign(pin,{id:'pin',name:'password',type:'password',inputMode:'numeric',pattern:'[0-9]{4}',maxLength:4,required:true,autocomplete:tab==='create'?'new-password':'current-password'});
   let again;
   if(tab==='create'){
    const l=add(form,'label','Gjenta koden');l.htmlFor='pin-confirm';
    again=add(form,'input');Object.assign(again,{id:'pin-confirm',type:'password',inputMode:'numeric',pattern:'[0-9]{4}',maxLength:4,required:true,autocomplete:'new-password'});
    add(form,'p','Profilen lagrar kva spørsmål du har svart på, svara du valde og prøveresultata dine. Dette blir brukt til personleg historikk og lesetips. Du kan slette historikken og profilen din.','mine-note');
    add(form,'p','Ikkje bruk det verkelege namnet ditt eller ein kode du brukar andre stader. Hugs koden: Vi kan ikkje tilbakestille han.','mine-note');
   }
   const submit=add(form,'button',tab==='create'?'Opprett profilen min':'Logg inn','mine-button mine-primary');
   form.onsubmit=e=>{
    e.preventDefault();if(again&&again.value!==pin.value){announce('Kodane er ikkje like.');again.focus();return}
    const action=tab;
    void run(submit,async()=>{
     try{localStorage.setItem('gi-storage-check','1');localStorage.removeItem('gi-storage-check')}catch{throw Error('Nettlesaren må tillate lokal lagring for at du skal kunne logge inn.')}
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
   add(top,'h2','Hei, '+profile().alias);
   const out=button(top,'Logg ut',()=>run(out,async()=>{
    await api('logout');clear(localStorage,sessionKey);clear(sessionStorage,pendingKey);tab='login';signedOut();announce('Du er logga ut.');
   }));
   add(root,'p','Når du avsluttar ein runde medan du er innlogga, blir svara dine lagra automatisk, også om du avsluttar før tida.','mine-note');
   const a=pending();
   if(a&&names[a.exam]){
    const banner=add(root,'section',null,'mine-callout');
    add(banner,'h3','Lagre den siste prøverunden?');
    add(banner,'p',names[a.exam]+' · '+a.correct+' rette av '+a.total);
    const actions=add(banner,'div',null,'mine-actions');
    const b=button(actions,'Lagre runden',()=>run(b,async()=>{await api('save',{attempt:a});clear(sessionStorage,pendingKey);page=0;await history();announce('Runden er lagra.')}),'mine-button mine-primary');
    button(actions,'Ikkje lagre',()=>{clear(sessionStorage,pendingKey);void history()});
   }
   const studyPanel=add(root,'section',null,'mine-focus');studyPanel.id='mina-lastips';
   add(studyPanel,'h3','Din samla leseplan');
   const studyContent=add(studyPanel,'div');studyContent.setAttribute('aria-live','polite');
   async function loadStudy(){
    studyContent.replaceChildren('Finn fram lesetipsa dine …');
    try{
     const data=await api('study',{bankVersion:2});
     const index=data.history?await getStudyIndex():{};
     if(version===refresh&&profile())showStudy(studyContent,data,index);
    }catch(e){
     if(version!==refresh||!profile())return;
     studyContent.replaceChildren();
     add(studyContent,'p',e.message);button(studyContent,'Prøv igjen',()=>void loadStudy());
    }
   }
   void loadStudy();
   add(root,'h3','Prøvehistorikk');
   const listing=add(root,'div');listing.setAttribute('aria-live','polite');listing.append('Lastar prøvehistorikken …');
   const detail=add(root,'div');
   const settings=add(root,'details',null,'mine-settings');add(settings,'summary','Handter profil');
   add(settings,'p','Her kan du slette profilen og alle lagra prøverundar. Dette kan ikkje gjerast om.');
   const f=add(settings,'form');const desc=add(f,'label','Skriv inn koden for å slette profilen');desc.htmlFor='delete-pin';
   const pi=add(f,'input');Object.assign(pi,{id:'delete-pin',type:'password',inputMode:'numeric',pattern:'[0-9]{4}',maxLength:4,required:true,autocomplete:'off'});
   const rm=add(f,'button','Slett profil og historikk','mine-button mine-danger');
   f.onsubmit=e=>{e.preventDefault();if(!confirm('Vil du slette profilen og alle lagra prøverundar?'))return;void run(rm,async()=>{await api('delete-profile',{pin:pi.value});clear(localStorage,sessionKey);clear(sessionStorage,pendingKey);tab='login';signedOut();announce('Profilen og prøvehistorikken er sletta.')})};
   try{
    const data=await api('list',{page});
    if(version!==refresh||!profile())return;
    listing.replaceChildren();
    if(!data.attempts.length)add(listing,'p','Ingen lagra prøver enno. Vel ei prøve på startsida for å kome i gang.');
    for(const a of data.attempts){
     const row=add(listing,'article',null,'mine-attempt');
     add(row,'h4',names[a.exam]||'GI-onkologi');
     add(row,'p',date(a.at)+' · '+a.correct+' rette, '+(a.total-a.correct)+' feil'+(a.early?' · Avslutta før tida':'')+(a.review?' · Repetisjonsrunde':''));
     const acts=add(row,'div',null,'mine-actions');
     const open=button(acts,'Vis repetisjonsark',()=>run(open,async()=>{
      const {attempt}=await api('get',{id:a.id});
      const bank=(attempt.missed.length||attempt.answers?.length)?await bankFor(attempt.exam,attempt.bankVersion??1):[];
      if(version!==refresh||!profile())return;
      makeReport(detail,attempt,bank,{historical:true});
      if(Array.isArray(attempt.answers)){
       const answered=add(detail,'details',null,'mine-study-how mine-screen-only');
       add(answered,'summary','Vis alle svara dine i runden');
       add(answered,'p','Svara og poengsummen din blir viste med den spørsmålsversjonen du fekk, når ho er tilgjengeleg.','mine-note');
       const missed=new Set(attempt.missed.map(([id])=>id)), questions=new Map(bank.map(q=>[q.questionNo,q]));
       const list=add(answered,'ol',null,'mine-focus-refs');
       for(const [id,choice] of attempt.answers){
        const q=questions.get(id), li=add(list,'li');
        add(li,'strong','Spørsmål '+id+' · '+(missed.has(id)?'Feil':'Rett'));
        if(q){add(li,'p',clean(q.q));add(li,'p','Ditt svar: '+clean(q.choices?.[choice]));}
        else add(li,'p','Svarteksten er ikkje tilgjengeleg for denne versjonen. Poengsummen er uendra.');
       }
      }
     }));
     const del=button(acts,'Slett',()=>{if(!confirm('Vil du slette denne prøverunden?'))return;void run(del,async()=>{await api('delete-attempt',{id:a.id});await history();announce('Runden er sletta.')})});
     del.setAttribute('aria-label','Slett '+(names[a.exam]||'prøva')+' frå '+date(a.at));
    }
    if(page||data.more){
     const nav=add(listing,'div',null,'mine-actions');
     if(page)button(nav,'Nyare rundar',()=>{page--;void history()});
     if(data.more)button(nav,'Eldre rundar',()=>{page++;void history()});
    }
   }catch(e){if(version===refresh&&profile()){listing.replaceChildren();add(listing,'p',e.message);button(listing,'Prøv igjen',()=>void history())}}
  }
  window.addEventListener('gi-profile-expired',()=>{++refresh;tab='login';signedOut();announce('Logg inn igjen for å opne prøvehistorikken.')});
  window.addEventListener('storage',e=>{if(e.key===sessionKey){++refresh;page=0;announce();void history()}});
  void history();
 }
 window.GIMinaProv={showResult:resultView};
 if(document.getElementById('mine-account'))mount(document.getElementById('mine-account'));
})();
