(() => {
 'use strict';
 const diseases={crc:'Kolorektalcancer',upper:'Matstrups- och magsäckscancer',pan:'Bukspottkörtelcancer',amp:'Papilla Vateri',bil:'Gallblåsa och gallvägar',hcc:'Levercellscancer',anal:'Analcancer',small:'Tunntarm',perit:'Peritoneal sjukdom med GI-ursprung',gi:'GI-onkologi'};
 const topics={
   safety:['Biverkningar och behandlingssäkerhet','Läs om riskbedömning, uppföljning och handläggning av behandlingsbiverkningar.'],
   peri:['Behandling före och efter operation','Jämför behandlingsindikation, tidpunkt och val av perioperativ behandling.'],
   molecular:['Biomarkörer och molekylär diagnostik','Repetera vad som ska testas och hur fynden påverkar handläggningen.'],
   follow:['Responsbedömning och uppföljning','Gå igenom hur behandlingssvar bedöms och vilka fynd som påverkar nästa steg.'],
   diagnosis:['Diagnostik och stadieindelning','Repetera vilka undersökningsfynd som ändrar stadieindelningen eller handläggningen.'],
   regional:['Kirurgi, strålbehandling och annan lokal behandling','Jämför indikationen för lokal behandling och hur lämpliga patienter väljs ut.'],
   symptoms:['Symtomlindring och stödbehandling','Läs om bedömning och åtgärder vid de symtom som tas upp i frågorna.'],
   systemic:['Systemisk behandling vid avancerad sjukdom','Repetera hur tidigare behandling, sjukdomsutbredning och patientfaktorer påverkar valet av behandlingslinje.'],
   general:['Handläggning och behandlingsval','Gå tillbaka till de avsnitt som hör till frågorna nedan.']
 };
 const region=(e,url)=>e==='prov-europa-esmo'?'Europa · ESMO':e==='prov-usa-nci'?'USA · NCI':e.startsWith('prov-norge-')?'Norge · Helsedirektoratet':url?'Sverige · RCC':'Sverige · GI-kompendiet';
 function score(data,index,now=Date.now()){
  const areas=new Map();
  let mapped=0, correct=0, misses=0, legacy=0;
  for(const [edition,records] of Object.entries(data.evidence||{})){
   if(!Object.hasOwn(index,edition)||!Array.isArray(records))continue;
   const used=new Set();
   for(const [id,status,at,version] of records){
    const meta=index[edition][id];if(!meta||![0,1,2].includes(status)||!Number.isFinite(at))continue;
    const [area,family,chapter,url,minVersion]=meta;
    if(used.has(id)||(minVersion&&(version??1)<minVersion))continue;
    used.add(id);
    if(!areas.has(area))areas.set(area,{families:new Map(),refs:[],misses:0,correct:0,legacy:0});
    const group=areas.get(area), familyKey=edition+'|'+family;
    if(!group.families.has(familyKey))group.families.set(familyKey,{wrong:0,right:0});
    const f=group.families.get(familyKey);
    // Recent evidence counts more; the floor keeps older unmastered subjects visible.
    const days=Math.max(0,(now-at)/86400000);
    const recency=.3+.7*Math.pow(.5,days/90);
    mapped++;
    if(!status){f.right+=recency;group.correct++;correct++;}
    else{
     if(status===1){group.misses++;misses++;}else{group.legacy++;legacy++;}
     const w=recency*(status===1?1:.45);
     f.wrong+=w;group.refs.push({region:region(edition,url),chapter,url,id,at,w});
    }
   }
  }
  const top=[];
  for(const [name,g] of areas){
   if(!g.refs.length)continue;
   let priority=0, distinct=0;
   for(const f of g.families.values()){
    if(!f.wrong)continue;
    distinct++;
    // Answering many near-identical cases cannot overwhelm the ranking.
    priority+=Math.min(2,Math.sqrt(f.wrong))*((1+f.wrong)/(1+f.wrong+f.right));
   }
   priority/=1+.2*Math.log1p(g.correct);
   const [d,t]=name.split('.'), [domain,guide]=topics[t]||topics.general;
   const refs=[], sources=new Set(), docs=new Set();
   const ranked=g.refs.sort((a,b)=>b.w-a.w||b.at-a.at||a.id-b.id);
   for(const reference of ranked){
    const k=reference.region+'|'+reference.chapter+'|'+reference.url;
    if(!sources.has(reference.region)){refs.push(reference);sources.add(reference.region);docs.add(k);}
    if(refs.length===3)break;
   }
   for(const reference of ranked){
    if(refs.length===3)break;
    const k=reference.region+'|'+reference.chapter+'|'+reference.url;
    if(!docs.has(k)){refs.push(reference);docs.add(k);}
   }
   top.push({name,title:diseases[d]+' · '+domain,guide,refs,priority,distinct,misses:g.misses,correct:g.correct,legacy:g.legacy});
  }
  top.sort((a,b)=>b.priority-a.priority||b.distinct-a.distinct||a.name.localeCompare(b.name));
  return {top:top.slice(0,(misses+legacy)<3?1:3),mapped,misses,correct,legacy};
 }
 if(typeof module!=='undefined')module.exports={score};
 if(typeof window!=='undefined')window.GILastips={score};
})();
