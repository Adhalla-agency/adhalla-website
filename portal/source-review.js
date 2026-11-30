const LABELS={google_ads:'Google Ads',ga4:'GA4',gtm:'GTM'};
const KEYS={google_ads:['resource_id','name'],ga4:['resource_id','name'],gtm:['account_id','container_id','public_id']};

// The worker must still check ownership, verify access and confirm the exact client.
export function renderSourceRequests(root, rows, workspaceId, clientId, fields, status) {
  const selected=(Array.isArray(rows)?rows:[]).filter(row=>row.workspace_id===workspaceId && row.client_id===clientId && LABELS[row.source] && row.kind==='binding' && row.status!=='resolved');
  const title=document.createElement('h4');title.textContent='Kliendi esitatud allikaandmed';root.append(title);
  if(!selected.length){const p=document.createElement('p');p.textContent='Aktiivseid allikataotlusi sellele kliendile ei ole.';root.append(p);return;}
  for(const row of selected){
    const keys=KEYS[row.source],values=keys.map(k=>row.resources?.[k]);
    if(!values.every(v=>typeof v==='string' && v.trim()))continue;
    const card=document.createElement('div'),caption=document.createElement('p'),button=document.createElement('button');
    caption.textContent=`${LABELS[row.source]} · ${values.join(' · ')}`;
    button.type='button';button.textContent=`Kasuta kliendi esitatud ${LABELS[row.source]} andmeid`;
    button.addEventListener('click',()=>{
      if(keys.some(k=>fields[row.source][k].value.trim() && fields[row.source][k].value.trim()!==row.resources[k].trim())){
        status.textContent='Vormis on erinevad andmed. Kontrolli neid enne asendamist käsitsi.';return;
      }
      for(const k of keys)fields[row.source][k].value=row.resources[k].trim();
      status.textContent='Andmed on vormi lisatud. Kontrolli kliendi kuuluvust ja ligipääsu enne kontrolli saatmist.';
    });
    card.append(caption,button);root.append(card);
  }
}
