const TIMEOUT_MS = 20 * 1000;

/** Where to send, or null when the address is not safe to send the key to. */
function endpoint(address) {
  try {
    const url = new URL('/api/sensors/ingest', address);
    const local = ['localhost', '127.0.0.1'].includes(url.hostname);
    return url.protocol === 'https:' || (local && url.protocol === 'http:') ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Posts a batch. `outcome` is 'stored', 'refused' (sending it again will never
 * work) or 'later'. `why` never contains the key.
 */
async function send({ url, key, batch, signal, fetch = globalThis.fetch }) {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ readings: batch }),
      redirect: 'error', // the key goes to Poor Sophie and nowhere else
      signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) : AbortSignal.timeout(TIMEOUT_MS),
    });
    const answer = await res.json().catch(() => ({}));
    if (res.ok) return { outcome: 'stored', answer };
    if (res.status === 401) return { outcome: 'later', why: 'feil nøkkel (401)' };
    if (res.status === 503) return { outcome: 'later', why: 'mottaket er ikke slått på (503)' };
    return { outcome: [400, 413, 422].includes(res.status) ? 'refused' : 'later', why: `svar ${res.status}` };
  } catch (err) {
    return { outcome: 'later', why: `ingen kontakt (${err.cause?.code || err.name})` };
  }
}

module.exports = { endpoint, send };
