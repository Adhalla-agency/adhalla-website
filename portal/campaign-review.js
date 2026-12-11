import './dialogs.js?v=0.36';
import {staffSharing} from './support-sharing.js?v=0.1';
const n=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const labels={diagnostics_support:"Diagnostika abipalve",campaign_content_confirmation:'Kliendi sisukinnitus',campaign_review:'Kampaania ülevaatus',campaign_consultation:'Kampaania konsultatsioon',measurement_setup:'Mõõtmise seadistamise abi'};
const states={content_confirmed:'Sisu kliendi poolt kinnitatud',unassigned:'Ootab Adhallat',in_progress:'Töös',awaiting_client:'Vali konsultatsiooni aeg',scheduled:'Konsultatsiooni aeg valitud',completed:'Lõpetatud',declined:'Tagasi lükatud'};
export function clientReview(root,state,api,route,clientId,refresh,{dirty=false,beforeDecision=async()=>state,onSubmitted=()=>{},onMissing=()=>{}}={}){
 root.replaceChildren();if(!state.proposal||state.proposal.brief_version!==state.brief?.version)return;
 const exact=state.content_review?.status!=='superseded'&&state.content_review?.proposal_version===state.proposal.version&&state.content_review?.brief_version===state.brief?.version;if(exact){root.append(n('p','✓ See reklaamisisu on juba Adhallale saadetud. Uue soovi jaoks muuda ja salvesta sisu.'));return;}
 const missing=(state.brief?.missing_information||[]).filter(k=>!k.startsWith('confirm.'));if(missing.length){const warning=n('p','Enne esitamist täida puuduvad kampaania väljad.'),go=n('button','Näita puuduvaid välju');go.type='button';go.onclick=onMissing;root.append(warning,go);}
 root.append(n('h3','Kuidas soovid edasi minna?'),n('p','Sa ei pea kõike ise teadma. Võid kinnitada sisu, paluda Adhalla ülevaatust või arutada kampaania koos läbi. Ükski neist valikutest ei käivita reklaame.'));
 const message=n('p');message.setAttribute('role','status');const controls=[];
 for(const [decision,label]of [['confirm','Kinnitan reklaami sisu'],['worker_review','Saada Adhallale ülevaatuseks'],['consultation','Soovin 30–60 min konsultatsiooni'],['tracking_help','Vajan mõõtmise seadistamise abi']]){
  const b=n('button',label);b.type='button';b.className='secondary';b.disabled=dirty||state.creative_suggestions?.status==='awaiting_choice'||(['confirm','worker_review'].includes(decision)&&missing.length>0)||['queued','running','limited'].includes(state.generation?.status);controls.push(b);root.append(b);
  b.onclick=async()=>{controls.forEach(c=>c.disabled=true);message.textContent='Salvestan…';try{const current=await beforeDecision();await api.write(route+'review',{client_id:clientId,proposal_version:current.proposal.version,decision});await refresh();const done=n('p',decision==='confirm'?'✓ Reklaamisisu on salvestatud ja Adhallale kinnitamiseks saadetud.':'✓ Soov ja reklaamisisu on Adhallale saadetud.');done.setAttribute('role','status');root.prepend(done);onSubmitted(decision);}catch(e){message.textContent=e.message;controls.forEach(c=>c.disabled=dirty);}};
 }
 const help=n('details');help.className='field-help';help.append(n('summary','? Mida tähendab arutelu Adhallaga?'),n('p','Soovituslik 30–60 minuti veebikohtumine, kus töötaja aitab kampaania ülesehituse, sihtimise ja sisu läbi vaadata. Adhalla pakub kuni kolm aega ning sina valid sobiva.'));root.append(help,message);const review=state.content_review;if(!review)return;
 const same=review.proposal_version===state.proposal.version&&review.brief_version===state.brief?.version;
 root.append(n('p',(labels[review.kind]||'Taotlus')+' · '+(states[review.status]||review.status)+(same?'':' · varasema sisu kohta')));
 if(review.selected_slot)root.append(n('p','Valitud aeg: '+new Date(review.selected_slot.start).toLocaleString('et-EE')+' · '+review.selected_slot.minutes+' min'));
 if(review.status==='awaiting_client')for(const [index,slot]of (review.slots||[]).entries()){
  const b=n('button',new Date(slot.start).toLocaleString('et-EE')+' · '+slot.minutes+' min');b.type='button';b.onclick=async()=>{b.disabled=true;try{await api.write(route+'appointment',{client_id:clientId,review_version:review.version,slot:index});await refresh();}catch(e){message.textContent=e.message;b.disabled=false;}};root.append(b);
 }
}

export async function workerReviews(root,api,openCampaign,queue=null){
 const records=await api.read('/worker/service-requests');if(!queue)root.replaceChildren(n('h3','Ülevaatused ja abipalved'));
 for(const row of records.filter(Boolean)){
  const card=n('button',(labels[row.kind]||'Abipalve')+' · klient '+row.client_id+(row.campaign_id?' · '+row.campaign_id:'')+' · '+(states[row.status]||row.status));card.type='button';card.className='ticket-card';if(queue)queue.add(row,card);else root.append(card);
  card.onclick=async()=>{const record=await api.read('/worker/service-requests/'+row.request_id),dialog=n('dialog'),close=n('button','Sulge');close.type='button';close.onclick=()=>{dialog.close();dialog.remove();};dialog.className='product-modal';dialog.dataset.staffTicket='true';dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.append(n('h2',labels[record.kind]||'Abipalve'),n('p','Klient '+record.client_id+(record.campaign_id?' · '+record.campaign_id:'')),n('p',states[record.status]||record.status),close);document.body.append(dialog);dialog.showModal();
   if(['campaign_help','diagnostics_support'].includes(record.kind)){
    if(record.kind==='diagnostics_support'){
     dialog.append(n('h3','Kliendi küsimus'),n('p',record.question));
     if(record.snapshot)dialog.append(n('h3',record.title),n('p',record.snapshot.text));
     staffSharing(dialog,api,record);
     if(record.investigation)dialog.append(n('h3','Viimase uurimise tulemus'),n('p',record.investigation.summary),n('p',record.investigation.next_step));
    }else{dialog.append(n('h3','Kliendi küsimus'),n('p',record.question||record.snapshot?.question));if(record.snapshot?.answer)dialog.append(n('h3','AI vastus'),n('p',record.snapshot.answer));}
    const done=n('button','Võtan abipalve tööks');done.onclick=async()=>{done.disabled=true;try{await api.write('/worker/service-requests/'+record.request_id,{base_version:record.version,action:'claim',slots:[]});dialog.close();await (queue?queue.reload():workerReviews(root,api,openCampaign));}catch(e){dialog.append(n('p',e.message));done.disabled=false;}};dialog.append(done);if(record.worker_answer)dialog.append(n('h3','Adhalla vastus'),n('p',record.worker_answer));
    if(!['completed','declined'].includes(record.status)){const label=n('label','Vastus kliendile'),answer=n('textarea');answer.maxLength=2000;label.append(answer);const reply=n('button','Saada vastus ja lõpeta töö');reply.type='button';reply.onclick=async()=>{if(!answer.value.trim())return;reply.disabled=true;try{await api.write('/worker/service-requests/'+record.request_id,{base_version:record.version,action:'reply',slots:[],answer:answer.value.trim()});dialog.close();await (queue?queue.reload():workerReviews(root,api,openCampaign));}catch(e){dialog.append(n('p',e.message));reply.disabled=false;}};dialog.append(label,reply);}else done.hidden=true;return;}
   if(record.snapshot?.proposal){
   const proposal=record.snapshot.proposal;dialog.append(n('h3',proposal.campaign_name),n('p',proposal.rationale));for(const group of proposal.ad_groups)dialog.append(n('h4',group.name),n('p',group.headlines.join(' · ')),n('p',group.descriptions.join(' · ')));
   dialog.append(n('p','Sisu versioon '+record.proposal_version.slice(0,8)+'. See abipalve ei anna Google’i muutmisõigust.'));
   if(record.snapshot.measurement)dialog.append(n('p','Mõõtmise kontroll: '+record.snapshot.measurement.status+'. Päris teekonna läbimine '+(record.snapshot.measurement.end_to_end_verified?'kinnitatud':'kontrollimata')+'.'));
   const open=n('button','Ava täpse kampaania loomise ülevaatus');open.type='button';open.onclick=async()=>{dialog.close();dialog.remove();await openCampaign(record.campaign_request_id);};dialog.append(open);
   }else dialog.append(n('p','Kliendi andmed on privaatsed. Tööks vajalikku selgitust saad küsida kasutajatoe kaudu.'));
   const message=n('p');message.setAttribute('role','status');dialog.append(message);let pending=false;
   async function send(action,slots=[]){if(pending)return;pending=true;message.textContent='Salvestan…';try{await api.write('/worker/service-requests/'+record.request_id,{base_version:record.version,action,slots});dialog.close();dialog.remove();await (queue?queue.reload():workerReviews(root,api,openCampaign));}catch(e){message.textContent=e.message;pending=false;}}
   if(!['completed','declined'].includes(record.status)){
    for(const[action,label]of [['claim','Dibs · võtan tööks'],['complete','Märgi abipalve lõpetatuks'],['decline','Lükka abipalve tagasi']]){const b=n('button',label);b.type='button';b.onclick=()=>send(action);dialog.append(b);}
    if(record.kind==='campaign_consultation'){
     dialog.append(n('h3','Paku kuni kolm aega'));const fields=[];
     for(let i=0;i<3;i++){const label=n('label','Aeg '+(i+1)+' · sinu brauseri ajavöönd'),input=n('input');input.type='datetime-local';label.append(input);dialog.append(label);fields.push(input);}
     const label=n('label','Kestus minutites'),duration=n('select');for(const v of [30,45,60]){const o=n('option',String(v));o.value=v;duration.append(o);}label.append(duration);dialog.append(label);const offer=n('button','Saada ajad kliendile');offer.type='button';offer.onclick=()=>{try{const slots=fields.filter(f=>f.value).map(f=>({start:new Date(f.value).toISOString(),minutes:Number(duration.value)}));send('offer_times',slots);}catch{message.textContent='Kontrolli kuupäevi.';}};dialog.append(offer);
    }
   }
  };
 }
}
