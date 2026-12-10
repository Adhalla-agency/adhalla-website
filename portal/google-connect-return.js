const callback = 'https://adhalla-workspace-api-184522982163.europe-north1.run.app/v1/google-connect/callback';
const params = new URLSearchParams(location.search);
const state = params.getAll('state');
const codes = params.getAll('code');
const errors = params.getAll('error');

// Keep the one-time authorization code out of the browser's subsequent URLs
// and the API's request URL. The callback has no cookie or bearer dependency.
history.replaceState(null, '', location.pathname);

let result = 'retry';
if (state.length === 1 && /^[A-Za-z0-9_-]{43}$/.test(state[0])) {
  let body;
  if (codes.length === 1 && !errors.length && codes[0] && codes[0].length <= 4096) {
    body = {state: state[0], code: codes[0]};
  } else if (errors.length === 1 && !codes.length) {
    body = {state: state[0], denied: true};
  }
  if (body) {
    try {
      const response = await fetch(callback, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(body),
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        signal: AbortSignal.timeout(85000),
      });
      if (response.ok && (await response.json()).status === 'choose') result = 'choose';
    } catch {
      // The Connections page shows the current attempt and offers a retry.
    }
  }
}
location.replace('connections.html?google_connect=' + result);
