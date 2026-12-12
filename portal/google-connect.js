const sourceNames = {
  ga4: 'Google Analytics 4',
  google_ads: 'Google Ads',
};

function node(tag, label) {
  const element = document.createElement(tag);
  if (label) element.textContent = label;
  return element;
}

function authorizationUrl(value) {
  const url = new URL(value);
  if (url.origin !== 'https://accounts.google.com' || url.username || url.password
      || url.pathname !== '/o/oauth2/v2/auth') throw new Error('Invalid Google authorization redirect.');
  return url.href;
}

export function createGoogleConnect(panel, api, navigate = url => location.assign(url)) {
  let generation = 0;
  let pending = false;
  let route = null;
  let state = null;

  function reset() {
    generation++;
    pending = false;
    state = null;
    route = null;
    panel.hidden = true;
    panel.replaceChildren();
  }

  function form(readValues, submit, title) {
    const formElement = node('form');
    const button = node('button', title);
    button.type = 'submit';
    formElement.addEventListener('submit', event => {
      event.preventDefault();
      const values = readValues();
      if (values) submit(values, formElement);
    });
    return {formElement, button};
  }

  async function submit(action, body, formElement) {
    if (pending || !route) return;
    pending = true;
    const capture = generation;
    const controls = Array.from(formElement.querySelectorAll('button, input, select'));
    for (const control of controls) control.disabled = true;
    const message = panel.querySelector('[role="status"]');
    message.textContent = action === 'start' ? 'Avan Google’i nõusoleku lehe…' : 'Kontrollin lugemisõigust…';
    let leaving = false;
    try {
      const result = await api.command(route + '/' + action, body);
      if (capture !== generation) return;
      if (action === 'start') {
        navigate(authorizationUrl(result.url));
        leaving = true;
      } else {
        state = {...result, accounts: {}};
        render();
        panel.dispatchEvent(new Event('google-linked'));
      }
    } catch (error) {
      if (capture !== generation) return;
      message.textContent = error.status === 403
        ? 'Seda kontot ei saa selle tööruumiga siduda. Kontrolli valikut või kasuta allolevat abivõimalust.'
        : 'Google’i ligipääsu kontroll ei õnnestunud. Proovi uuesti või ava uus ühendamiskatse.';
    } finally {
      if (capture === generation && !leaving) {
        pending = false;
        for (const control of controls) control.disabled = false;
      }
    }
  }

  function render() {
    panel.replaceChildren(node('h2', 'Ühenda Google’iga'));
    const message = node('p');
    message.setAttribute('role', 'status');
    panel.append(message);
    const verified = Object.entries(sourceNames).filter(([kind]) => state.verified?.[kind]);
    if (verified.length) {
      const list = node('ul');
      for (const [kind, label] of verified) {
        const account = state.verified[kind];
        list.append(node('li', label + ' · ' + account.name + ' · ' + account.id));
      }
      const reports = node('a', 'Ava Andmed ja raportid');
      reports.href = 'data.html';
      panel.append(node('p', 'Kontod on aruandluseks ühendatud. Esimesed andmed ilmuvad pärast värskendust.'), list, reports);
    }
    if (state.expired_sources?.length) {
      panel.append(node('p', 'Uuenda Google’i nõusolekut: '
        + state.expired_sources.map(kind => sourceNames[kind]).filter(Boolean).join(', ') + '.'));
    }

    const choices = Object.keys(sourceNames).filter(kind => state.accounts?.[kind]?.length);
    if (state.status === 'choose_accounts' && choices.length) {
      const selects = new Map();
      const {formElement, button} = form(() => {
        const accounts = Object.fromEntries([...selects].map(([kind, select]) => [kind, select.value]).filter(([, id]) => id));
        if (Object.keys(accounts).length) return {selection_id: state.selection_id, accounts};
        message.textContent = 'Vali vähemalt üks konto või atribuut.';
        selects.values().next().value.focus();
        return null;
      }, (values, element) => submit('select', values, element), 'Kontrolli valitud kontosid');
      const accounts = node('div');
      accounts.className = 'connection-resources';
      for (const kind of choices) {
        const label = node('label', kind === 'ga4' ? 'GA4 atribuut' : 'Google Adsi konto');
        const select = node('select');
        select.append(node('option', 'Jäta seekord vahele'));
        select.options[0].value = '';
        for (const account of state.accounts[kind]) {
          const option = node('option', account.name + ' · ' + account.id);
          option.value = account.id;
          select.append(option);
        }
        selects.set(kind, select);
        label.append(select);
        accounts.append(label);
      }
      formElement.append(accounts, button);
      panel.append(formElement);
    }
    if (state.status === 'choose_accounts') {
      if (!choices.length) message.textContent = 'Selle Google’i kontoga ei leitud valitavaid andmeallikaid.';
      else if (state.incomplete?.length) message.textContent = 'Google tagastas osalise loendi. Kui soovitud kontot pole, proovi teist Google’i kontot.';
    } else if (state.status === 'expired' || state.status === 'failed') {
      message.textContent = 'Eelmine ühendamiskatse lõppes. Soovi korral alusta uut.';
    } else if (state.status === 'authorizing' || state.status === 'exchanging') {
      message.textContent = 'Google’i nõusolek on pooleli. Selle lehe kaudu saad vajadusel alustada uut katset.';
    }
    if (!verified.length && state.status === 'idle') {
      panel.append(node('p', 'Vali andmeallikad ja anna Google’is nõusolek. Adhalla loeb valitud allikast aruannete ja diagnostika jaoks andmeid, ka siis, kui sa pole sisse logitud.'));
      panel.append(node('p', 'Adhalla töötaja näeb sinu portaaliraportit siis, kui jagad selle eraldi abipalves.'));
      const privacy = node('a', 'Kuidas Adhalla Google’i andmeid kasutab');
      privacy.href = '../privacy.html#google-data';
      panel.append(privacy);
    }
    const checks = new Map();
    const {formElement, button} = form(() => {
      const sources = [...checks].filter(([, input]) => input.checked).map(([kind]) => kind);
      if (sources.length) return {sources};
      message.textContent = 'Vali vähemalt üks andmeallikas.';
      checks.values().next().value.focus();
      return null;
    }, (values, element) => submit('start', values, element),
    state.status === 'idle' ? 'Jätka Google’is' : 'Alusta uut Google’i ühendamist');
    const fieldset = node('fieldset');
    fieldset.append(node('legend', 'Andmeallikad'));
    for (const [kind, labelText] of Object.entries(sourceNames)) {
      const label = node('label');
      const input = node('input');
      input.type = 'checkbox';
      input.checked = !state.verified?.[kind];
      checks.set(kind, input);
      label.append(input, document.createTextNode(labelText));
      fieldset.append(label);
    }
    formElement.append(fieldset, button);
    panel.append(formElement);
    panel.hidden = false;
  }

  async function load(workspaceId) {
    if (pending) return;
    const capture = ++generation;
    route = '/workspaces/' + encodeURIComponent(workspaceId) + '/google-connect';
    try {
      const result = await api.read(route);
      if (capture !== generation) return;
      state = result;
      render();
    } catch (error) {
      if (capture !== generation) return;
      if (!state || error.status === 403 || error.status === 404) reset();
      else panel.querySelector('[role="status"]').textContent = 'Google’i ühendamise seisu ei saanud laadida. Proovi uuesti.';
    }
  }

  return {load, reset};
}
