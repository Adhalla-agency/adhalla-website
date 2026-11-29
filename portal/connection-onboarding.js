const REQUIRED = [['ga4','Google Analytics 4'],['google_ads','Google Ads']];

// A request is not a verified connection; retain both stages in the guidance.
export function onboardingState(data) {
  const rows = new Map((data?.sources || []).map(row=>[row.source,row]));
  const sources = REQUIRED.map(([key,name])=>{
    const row=rows.get(key) || {};
    const verified=row.status==='connected';
    const pending=['submitted','reviewing','waiting_client'].includes(row.request?.status);
    return {key,name,verified,pending,waiting:row.request?.status==='waiting_client',stale:row.status==='connected_stale'};
  });
  return {registered:!!data?.client_id,sources,ready:sources.every(row=>row.verified)};
}

export function renderOnboarding(root, data) {
  const state=onboardingState(data); root.replaceChildren();
  const title=document.createElement('h2');title.textContent='Tee esimese saareni';root.append(title);
  const intro=document.createElement('p');intro.textContent='Esimese saare jaoks kinnita ettevõtte info ning ühenda GA4 ja Google Ads. GTM on järgmine samm ja praegu valikuline.';root.append(intro);
  const list=document.createElement('ol');
  const steps=[state.registered ? 'Tööruum on kinnitatud.': 'Adhalla vaatab sinu tööruumi üle. Ühenduste andmed võid esitada juba oodates.',...state.sources.map(row=>
    row.verified ? `${row.name}: ühendus on kontrollitud.` : row.waiting ? `${row.name}: Adhalla ootab sinu vastust allolevas taotluses.` : row.pending ? `${row.name}: taotlus on saadetud; Adhalla kontrollib seda.` : row.stale ? `${row.name}: eelmine ühendus on olemas; värske kontroll on pooleli.` : `${row.name}: anna lugemisligipääs ja esita allpool konto andmed.`)];
  for(const text of steps){const li=document.createElement('li');li.textContent=text;list.append(li);}root.append(list);
  const note=document.createElement('p');note.className='connection-next';note.textContent=state.ready?'Ühendused on kontrollitud. Kui ettevõtte info on kinnitatud, salvestab Adhalla esimese saare saavutuse pärast järgmist kontrolli.':'Konto andmete esitamine ei ühenda kontot automaatselt. Adhalla kontrollib ligipääsu ja kinnitab seose.';root.append(note);
  const back=document.createElement('a');back.href='index.html#voyage';back.textContent='Vaata oma teekonda →';root.append(back);
}
