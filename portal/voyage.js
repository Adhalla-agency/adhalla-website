const REQUIRED_FIELDS = ['name', 'website', 'description', 'offering', 'customer', 'objective'];

// This first milestone is display-only: it grants no entitlement or discount.
export function firstIsland(profile, connections) {
  const business = profile?.confirmed?.status === 'confirmed' ? profile.confirmed.business : null;
  const company = !!business && REQUIRED_FIELDS.every(key => typeof business[key] === 'string' && business[key].trim());
  const sources = Array.isArray(connections?.sources) ? connections.sources : [];
  const connected = name => sources.some(row => row.source === name && row.status === 'connected');
  const analytics = connected('ga4');
  const advertising = connected('google_ads') || connected('meta');
  return {company, analytics, advertising, reached: company && analytics && advertising};
}

export function renderVoyage(root, state, milestone = null, next = null, journey = null, evidence = null, answers = null) {
  state = {...state, reached: state.reached || !!milestone};
  const items = [
    [state.company, 'Ettevõtte info on täidetud ja kinnitatud', '#business'],
    [state.analytics, 'Google Analytics 4 on ühendatud', 'connections.html'],
    [state.advertising, 'Google Ads või Meta on ühendatud', 'connections.html'],
  ];
  root.querySelector('[data-voyage-state]').textContent = state.reached
    ? 'Esimese saare tingimused on täidetud.'
    : 'Valmista oma ettevõtte andmed ja ühendused ette, et jõuda esimesele saarele.';
  root.querySelector('[data-voyage-progress]').textContent = state.reached ? '10%' : 'Teel 10% juurde';
  const list = root.querySelector('[data-voyage-steps]');
  list.replaceChildren();
  for (const [done, label, href] of items) {
    const item = document.createElement('li');
    const mark = document.createElement('span');
    mark.className = done ? 'voyage-mark done' : 'voyage-mark';
    mark.textContent = done ? '✓' : '○';
    mark.setAttribute('aria-label', done ? 'Valmis' : 'Vajab tegemist');
    const link = document.createElement('a');
    link.href = href;
    link.textContent = label;
    item.append(mark, link); list.append(item);
  }
  root.querySelector('[data-voyage-ship]').classList.toggle('arrived', state.reached);
  const earned = journey?.earned || {};
  const count = ['gtm_connected','conversion_tested','campaign_enabled'].filter(key=>!!earned[key]).length;
  const ship = root.querySelector('[data-voyage-ship]');
  ship.style.left = state.reached ? `${34 + count * 13}%` : '13%';
  root.querySelector('.voyage-map')?.style.setProperty('--voyage-route', state.reached ? `${38 + count * 13}%` : '13%');
  const destination = root.querySelector('[data-destination-dialog]');
  if (destination) destination.querySelector('[data-destination-description]').textContent = journey?.arrived_at
    ? 'Oled jõudnud mõõtmise ja reklaami saarele. Saavutus jääb alles ka siis, kui praegune ühenduse või kampaania seis muutub.'
    : 'Jõua siia, kui GTM-i ühendus, testitud konversiooniteekond ja aktiivne Google Adsi kampaania on vähemalt korra kontrollitud. Praegust seisu näed iga sammu juures.';
  if (destination && !destination.dataset.initialized) {
    destination.dataset.initialized='true';
    root.querySelector('[data-destination-open]').addEventListener('click',()=>{if(!destination.open)destination.showModal();});
    destination.addEventListener('click',event=>{if(event.target===destination)destination.close();});
  }
  if (journey?.arrived_at) root.querySelector('[data-voyage-state]').textContent='Oled jõudnud mõõtmise ja reklaami saarele!';
  const answerPanel=root.querySelector('[data-answer-progress]');
  if(answerPanel){answerPanel.hidden=!answers;if(answers){const count=Math.max(0,Number(answers.answer_count)||0);answerPanel.querySelector('[data-answer-count]').textContent=`${count} / 20`;answerPanel.querySelector('[data-answer-bar]').value=Math.min(count,20);answerPanel.querySelector('[data-answer-message]').textContent=count>=20?'20 vastuse siht on täidetud.':count>=10?'10 vastuse siht on täidetud; järgmine siht on 20.':'Esimene siht on 10 vastust.';}}
  const nextPanel = root.querySelector('[data-voyage-next]');
  if (nextPanel) {
    nextPanel.hidden = !state.reached;
    const nextList = nextPanel.querySelector('[data-voyage-next-list]');
    nextList.replaceChildren();
    for (const [key, label, href, description] of [['gtm_connected','Google Tag Manageri ühendus','connections.html','Ühenda GTM ja kontrollime selle ligipääsu. Ühendus üksi ei kinnita konversioonide toimimist.'], ['conversion_tested','Konversiooniteekond on testitud','diagnostics.html','Samm täitub, kui mõõtmise teekond on otsast lõpuni kontrollitud. Seadistuse olemasolust üksi ei piisa.'], ['campaign_enabled','Kampaania on Google Adsis aktiivne','campaigns.html','Samm täitub, kui seotud kampaania aktiivne olek on Google Adsist kontrollitud. Aktiivne olek ei tõenda veel reklaami näitamist.']]) {
      const li=document.createElement('li'), mark=document.createElement('span'), link=document.createElement('button');
      const done=next?.[key] === true;
      mark.className=done?'voyage-mark done':'voyage-mark'; mark.textContent=done?'✓':'○';
      mark.setAttribute('aria-label',done?'Kontrollitud':'Vajab kontrolli'); link.type='button';
      link.textContent=label+(earned[key]?' · saavutus olemas':' · veel saavutamata')+(done?' · praegu kontrollitud':' · praegune seis vajab kontrolli'); li.append(mark,link); nextList.append(li);
      link.addEventListener('click',()=>{const box=root.querySelector('[data-step-dialog]');if(!box)return;box.querySelector('[data-step-title]').textContent=label;box.querySelector('[data-step-description]').textContent=description;box.querySelector('[data-step-status]').textContent=(earned[key]?'Saavutus on salvestatud. ':'Saavutus on veel täitmata. ')+(done?'Praegune seis on kontrollitud.':'Praegune seis vajab kontrolli.');
        const date=value=>{const d=new Date(value);return value && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat('et-EE',{dateStyle:'medium',timeStyle:'short'}).format(d) : null;};
        const sources={gtm_connected:'GTM-i ühenduse kontroll',conversion_tested:'Mõõtmisandmete kontroll',campaign_enabled:'Google Adsi kampaania oleku kontroll'};
        const checked=date(evidence?.[key]?.checked_at), awarded=date(earned[key]);
        box.querySelector('[data-step-evidence]').textContent=`${sources[key]}: ${checked || 'kuupäev puudub'}.${awarded ? ` Saavutus salvestati: ${awarded}.` : ''}`;
        const action=box.querySelector('[data-step-link]'); action.href=href;action.textContent=key==='gtm_connected'?'Ava ühendused':key==='conversion_tested'?'Ava diagnostika':'Ava kampaaniad';if(!box.open)box.showModal();});
    }
  }
  const dialog = root.querySelector('[data-island-dialog]');
  if (dialog) {
    dialog.querySelector('[data-island-title]').textContent = state.reached ? 'Jõudsid esimesele saarele!' : 'Sinu esimene siht';
    dialog.querySelector('[data-island-description]').textContent = state.reached
      ? 'Oled täitnud esimese saare tingimused. Saavutus jääb sinu teekonnale alles ja saad tutvuda Loomise võimalustega.'
      : 'Täida ja kinnita ettevõtte info ning ühenda GA4 ja Google Ads või Meta, et jõuda esimesele saarele.';
    if (!dialog.dataset.initialized) {
      dialog.dataset.initialized = 'true';
      root.querySelectorAll('[data-island-open]').forEach(button => button.addEventListener('click', () => { if (!dialog.open) dialog.showModal(); }));
      dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    }
  }
}
