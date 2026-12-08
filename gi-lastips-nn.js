(() => {
 'use strict';
 const diseases={crc:'Kolorektalkreft',upper:'Kreft i matrøyret og magesekken',pan:'Bukspyttkjertelkreft',amp:'Papilla Vateri',bil:'Galleblære og gallevegar',hcc:'Levercellekreft',anal:'Analkreft',small:'Tynntarm',perit:'Peritoneal sjukdom med opphav i mage-tarmkanalen',gi:'GI-onkologi'};
 const topics={
   safety:['Biverknader og behandlings­tryggleik','Les om risikovurdering, oppfølging og handtering av biverknader frå behandlinga.'],
   peri:['Behandling før og etter operasjon','Samanlikn indikasjon, tidspunkt og val av perioperativ behandling.'],
   molecular:['Biomarkørar og molekylær diagnostikk','Repeter kva som skal testast, og korleis funna påverkar handteringa.'],
   follow:['Responsvurdering og oppfølging','Gå gjennom korleis behandlingsrespons blir vurdert, og kva funn som påverkar neste steg.'],
   diagnosis:['Diagnostikk og stadieinndeling','Repeter kva undersøkingsfunn som endrar stadieinndelinga eller handteringa.'],
   regional:['Kirurgi, strålebehandling og anna lokal behandling','Samanlikn indikasjonane for lokal behandling og korleis ein vel ut eigna pasientar.'],
   symptoms:['Symptomlindring og støttebehandling','Les om vurdering og tiltak for symptoma som er tekne opp i spørsmåla.'],
   systemic:['Systemisk behandling ved avansert sjukdom','Repeter korleis tidlegare behandling, sjukdomsutbreiing og pasientfaktorar påverkar valet av behandlingslinje.'],
   general:['Handtering og behandlingsval','Gå tilbake til avsnitta som høyrer til spørsmåla nedanfor.']
 };
 const region=(e,url)=>e==='prov-europa-esmo'?'Europa · ESMO':e==='prov-usa-nci'?'USA · NCI':e.startsWith('prov-norge-')?'Noreg · Helsedirektoratet':url?'Sverige · RCC':'Sverige · GI-kompendiet';
 const rectalPreop={title:'Endetarmskreft · behandling før operasjon',guide:'Start med risikofunn og val av behandlingsopplegg før operasjon.'};
 const secondary='Sjå òg på ';
 const chapterGuide='Start med avsnitta nedanfor. Dei høyrer til same kapittel i kjelda.';
 function describe(area,url){
  const [d,t]=area.split('.');
  const [domain,guide]=topics[t]||topics.general;
  const generic={title:(diseases[d]||diseases.gi)+' · '+domain,guide};
  let source;
  try{source=new URL(url)}catch{return {...generic,key:area}}
  const p=source.pathname.split('/').filter(Boolean);
  if(source.hostname==='www.helsedirektoratet.no'&&p[0]==='retningslinjer'&&p.length>=3){
   // A parent chapter and its subchapters form one unit, never two handlingsprogram.
   const chapter=p.slice(0,3).join('/');
   if(p[2]==='onkologisk-behandling-av-endetarmskreft'){
    const leaf=p[3]||'';
    const preop=[
     'preoperative-behandlingsregimer',
     'risikofaktorer-og-anbefalt-neoadjuvant-behandling-nar-man-planlegger-reseksjon',
     'behandling-av-pasienter-som-ikke-taler-tnt',
     'behandlingsopplegg','stralebehandling'
    ];
    if(preop.includes(leaf))return {...rectalPreop,key:chapter+'/preop'};
    // Postoperative, palliative and organ-preservation questions merit separate tips.
    return {...generic,key:chapter+'/'+leaf,sectionTitle:true};
   }
   return {...generic,key:chapter,sectionTitle:true};
  }
  if(source.hostname==='kunskapsbanken.cancercentrum.se'){
   return {...generic,key:source.pathname.replace(/\/$/,''),sectionTitle:true};
  }
  // The same whole guideline or PDQ page can cover unrelated learning objectives.
  return {...generic,key:source.origin+source.pathname.replace(/\/$/,'')+'|'+area};
 }
 function score(data,index,now=Date.now()){
  const minimum=50, groups=new Map(), banks=new Map(), progress=[];
  // Normalize defensively; the study API already merges the Norwegian language editions.
  const canonical=e=>e.startsWith('prov-norge-')?'prov-norge-svenska':e==='prov-europa-esmo-nn'?'prov-europa-esmo':e==='prov-usa-nci-nn'?'prov-usa-nci':e;
  for(const [name,records] of Object.entries(data.evidence||{})){
   const edition=canonical(name);
   if(!Object.hasOwn(index,edition)||!Array.isArray(records))continue;
   if(!banks.has(edition))banks.set(edition,[]);
   for(const record of records)banks.get(edition).push(record);
  }
  let mapped=0,correct=0,misses=0,legacy=0;
  for(const [edition,records] of banks){
   const byQuestion=new Map(), answered=new Set();
   for(const record of records){
    if(!Array.isArray(record))continue;
    const [id,status,at,version]=record;
    const meta=index[edition][id];
    if(!Array.isArray(meta)||![0,1,2].includes(status)||!Number.isFinite(at))continue;
    const minVersion=meta[4];
    if(minVersion&&(version??1)<minVersion)continue;
    if(status===0||status===1)answered.add(String(id));
    const prev=byQuestion.get(String(id));
    if(!prev||at>prev[2]||(at===prev[2]&&(version??1)>(prev[3]??1)))byQuestion.set(String(id),record);
   }
   const saved=[...byQuestion.values()];
   if(saved.length)progress.push({edition,answered:answered.size});
   mapped+=saved.length;
   if(answered.size<minimum){
    legacy+=saved.filter(([,status])=>status===2).length;
    continue;
   }
   for(const [id,status,at] of saved){
    const [area,family,chapter,url]=index[edition][id], src=region(edition,url);
    const group=describe(area,url), key=edition+'|'+src+'|'+group.key;
    if(!groups.has(key))groups.set(key,{...group,region:src,families:new Map(),refs:new Map(),subjects:new Map(),misses:0,correct:0,legacy:0});
    const g=groups.get(key);
    if(!g.families.has(family))g.families.set(family,{wrong:0,right:0,legacy:0,newest:0});
    const f=g.families.get(family);
    const r=.3+.7*Math.pow(.5,Math.max(0,now-at)/(90*86400000));
    if(status===0){f.right+=r;g.correct++;correct++;continue}
    if(status===1){f.wrong+=r;g.misses++;misses++;}
    else{f.legacy+=r;g.legacy++;legacy++;}
    f.newest=Math.max(f.newest,r);
    const subject=area.split('.')[1];
    if(subject&&subject!=='general'&&topics[subject]){
     if(!g.subjects.has(subject))g.subjects.set(subject,new Map());
     const cases=g.subjects.get(subject);
     cases.set(family,Math.max(cases.get(family)||0,r*(status===1?1:.25)));
    }
    const linkKey=url||chapter;
    if(!g.refs.has(linkKey))g.refs.set(linkKey,{chapter,url,ids:[],families:new Map()});
    const ref=g.refs.get(linkKey);
    // Reuse the most informative existing label when several questions share a URL.
    const specificity=s=>(String(s).match(/^\d+(?:\.\d+)+/)?.[0].length||0)*1000+String(s).length;
    if(specificity(chapter)>specificity(ref.chapter))ref.chapter=chapter;
    ref.ids.push(id);
    ref.families.set(family,Math.max(ref.families.get(family)||0,r*(status===1?1:.25)));
   }
  }
  const top=[];
  for(const [key,g] of groups){
   // Each family contributes at most one unit: many variations of one case
   // cannot create a learning area on their own or dominate a different family.
   let priority=0,distinct=0;
   for(const f of g.families.values()){
    if(!f.wrong&&!f.legacy)continue;
    distinct++;
    priority+=f.wrong?f.newest*f.wrong/(f.wrong+f.right):.25*f.newest/(1+f.right);
   }
   if(distinct<2)continue;
   priority/=1+.2*Math.log1p(g.families.size-distinct);
   const refs=[...g.refs.values()].map(({chapter,url,ids,families})=>({
    chapter,url,ids:ids.sort((a,b)=>a-b),weight:[...families.values()].reduce((a,b)=>a+b,0)
   })).sort((a,b)=>b.weight-a.weight||a.chapter.localeCompare(b.chapter));
   const section=refs[0]?.chapter;
   const title=g.sectionTitle&&section&&String(section).replace(/[\d.\s]/g,'').length>4
    ?g.title.split(' · ')[0]+' · '+section:g.title;
   const rankedSubjects=[...g.subjects].map(([tag,cases])=>({tag,weight:[...cases.values()].reduce((a,b)=>a+b,0),distinct:cases.size}))
    .sort((a,b)=>b.weight-a.weight||b.distinct-a.distinct||a.tag.localeCompare(b.tag));
   const first=rankedSubjects[0], second=rankedSubjects[1];
   const guide=g.sectionTitle&&first
    ?topics[first.tag][1]+(second&&second.distinct>=2&&second.weight>=first.weight*.55?' '+secondary+topics[second.tag][0].toLocaleLowerCase()+'.':'')
    :g.sectionTitle?chapterGuide:g.guide;
   top.push({key,title,guide,region:g.region,refs,priority,distinct,misses:g.misses,correct:g.correct,legacy:g.legacy});
  }
  top.sort((a,b)=>b.priority-a.priority||b.distinct-a.distinct||a.key.localeCompare(b.key));
  progress.sort((a,b)=>b.answered-a.answered||a.edition.localeCompare(b.edition));
  return {top:top.slice(0,3),mapped,misses,correct,legacy,progress,minimum,qualifiedMisses:[...groups.values()].reduce((n,g)=>n+g.misses+g.legacy,0)};
 }
 if(typeof module!=='undefined')module.exports={score};
 if(typeof window!=='undefined')window.GILastips={score};
})();
