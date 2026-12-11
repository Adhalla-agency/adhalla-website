const n = (tag, text) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
};
const labels = {
  finding: 'See diagnostikaleid', google_ads_summary: 'Google Adsi viimane aruanne',
  ga4_summary: 'GA4 viimane aruanne', google_ads: 'Google Ads', ga4: 'GA4', gtm: 'GTM',
  source: 'Allikas', status: 'Olek', stale: 'Aegunud', fresh: 'Värske', paid: 'Tasuline otsing',
  organic: 'Orgaaniline otsing', period: 'Periood', start: 'Algus', end: 'Lõpp',
  impressions: 'Näitamised', clicks: 'Klikid', cost: 'Kulu', conversions: 'Konversioonid',
  conversion_value: 'Konversiooniväärtus', activeUsers: 'Aktiivsed kasutajad', sessions: 'Külastused',
  engagedSessions: 'Kaasatud külastused', keyEvents: 'Võtmesündmused', totalRevenue: 'Käive',
  mismatched_destinations: 'Erinevaid sihtkohti', checked_chains: 'Kontrollitud seoseid',
  end_to_end_verified: 'Kogu teekond kontrollitud', configured_conversion_count: 'Seadistatud konversioone',
  observed_event_count: 'Leitud sündmusi', business_outcomes_verified: 'Äritulemused kontrollitud',
  comparison_available: 'Võrdlusandmed olemas',
};
const stamp = value => value ? new Date(value).toLocaleString('et-EE') : 'Kontrolli aeg puudub';
const shown = value => typeof value === 'boolean' ? (value ? 'Jah' : 'Ei')
  : value === null ? 'Teadmata' : labels[value] || String(value);

function facts(values) {
  const list = n('dl');
  for (const [key, value] of Object.entries(values)) {
    const item = n('dd');
    if (value && typeof value === 'object') item.append(facts(value));
    else item.textContent = shown(value);
    list.append(n('dt', labels[key] || key), item);
  }
  return list;
}

function renderSnapshot(root, snapshot) {
  if (snapshot.title) {
    root.append(n('h3', snapshot.title), n('p', snapshot.text),
      n('p', stamp(snapshot.checked_at)), facts(snapshot.evidence), n('p', snapshot.next_step));
    return;
  }
  root.append(n('h3', labels[snapshot.source]), n('p', snapshot.start + ' – ' + snapshot.end +
    (snapshot.currency ? ' · ' + snapshot.currency : '')),
    n('p', 'Arvutatud ' + stamp(snapshot.generated_at)),
    snapshot.metrics ? facts(snapshot.metrics) : n('p', 'Selle perioodi kohta andmeridu ei olnud.'));
}

export function ownerSharing(root, {api, base, ticket, refresh}) {
  const sharing = ticket.sharing;
  if (!sharing) return;
  const message = n('p');
  message.setAttribute('role', 'status');
  const route = base + '/support-access';
  const request = (action, fields = {}) => api.write(route, {action, case_id: ticket.request_id, ...fields});
  const refreshButton = n('button', 'Uuenda abipalve seisu');
  refreshButton.type = 'button';
  refreshButton.onclick = refresh;
  root.append(message, refreshButton);
  if (sharing.active) {
    root.append(n('p', 'Jagatud töötajaga ' + sharing.recipient + ' kuni ' + stamp(sharing.expires_at) + '.'));
    const revoke = n('button', 'Lõpeta andmete jagamine');
    revoke.type = 'button';
    revoke.onclick = async () => {
      revoke.disabled = true;
      try {
        await request('revoke', {version: sharing.version});
        await refresh();
      } catch {
        message.textContent = 'Jagamise lõpetamine ei õnnestunud. Uuenda abipalve seisu.';
        revoke.disabled = false;
      }
    };
    root.append(revoke);
  } else if (sharing.can_share) {
    const select = n('select');
    const label = n('label', 'Andmed, mida soovid jagada');
    for (const scope of ['finding', 'google_ads_summary', 'ga4_summary']) {
      const option = n('option', labels[scope]);
      option.value = scope;
      select.append(option);
    }
    label.append(select);
    const preview = n('button', 'Vaata jagamise eelvaadet');
    preview.type = 'button';
    const details = n('section');
    select.onchange = () => details.replaceChildren();
    preview.onclick = async () => {
      const scope = select.value;
      preview.disabled = true;
      select.disabled = true;
      details.replaceChildren();
      message.textContent = '';
      try {
        const view = await request('preview', {scope});
        details.append(n('p', 'Ligipääs ' + view.recipient + ' · 24 tundi · ainult lugemiseks'));
        renderSnapshot(details, view.snapshot);
        const confirm = n('button', 'Jaga neid andmeid');
        confirm.type = 'button';
        confirm.onclick = async () => {
          confirm.disabled = true;
          try {
            await request('grant', {scope, version: view.version});
            await refresh();
          } catch {
            details.replaceChildren();
            message.textContent = 'Andmeid ei jagatud. Ava uus eelvaade.';
          }
        };
        details.append(confirm);
      } catch {
        message.textContent = 'Valitud andmete eelvaade pole praegu saadaval.';
      } finally {
        preview.disabled = false;
        select.disabled = false;
      }
    };
    root.append(label, preview, details);
  } else if (ticket.status === 'unassigned') {
    root.append(n('p', 'Kui töötaja võtab abipalve töösse, saad talle valida jagatavad andmed.'));
  }
  if (sharing.opened?.length) {
    const history = n('details');
    history.append(n('summary', 'Jagatud andmete avamised'));
    for (const entry of [...sharing.opened].reverse()) {
      history.append(n('p', entry.recipient + ' · ' + stamp(entry.at) + (entry.scope ? ' · ' + labels[entry.scope] : '')));
    }
    root.append(history);
  }
}

export function staffSharing(root, api, ticket) {
  if (!ticket.share_available) return;
  const open = n('button', 'Ava kliendi jagatud andmed');
  const details = n('section');
  let expires;
  root.closest('dialog')?.addEventListener('close', () => clearTimeout(expires), {once: true});
  open.type = 'button';
  open.onclick = async () => {
    open.disabled = true;
    clearTimeout(expires);
    details.replaceChildren();
    try {
      const shared = await api.write('/worker/service-requests/' + encodeURIComponent(ticket.request_id) + '/shared-data', {}, {newRequest: true});
      details.append(n('p', 'Ligipääs kehtib kuni ' + stamp(shared.expires_at) + '.'));
      renderSnapshot(details, shared.snapshot);
      expires = setTimeout(() => details.replaceChildren(n('p', 'Jagatud andmete ligipääs on lõppenud.')),
        Math.max(0, Date.parse(shared.expires_at) - Date.now()));
    } catch {
      details.append(n('p', 'Jagatud andmete ligipääs on lõppenud või tagasi võetud.'));
    } finally {
      open.disabled = false;
    }
  };
  root.append(open, details);
}
