// BarentsWatch wave and current forecasts for one point on the Norwegian coast.
// Free, but needs a client from "Min side" on barentswatch.no. Without the two
// keys nothing is fetched, and the caller uses MET's ocean forecast instead.
const TOKEN_URL = 'https://id.barentswatch.no/connect/token';
const API = 'https://www.barentswatch.no/bwapi/v1';
const TTL_MS = 30 * 60 * 1000;
const MAX_CACHE = 200;
const MAX_KM = 10; // the nearest model point can be far off, deep in a fjord

const cache = new Map();
let token = null; // { value, until }

const isConfigured = () => Boolean(process.env.BARENTSWATCH_CLIENT_ID && process.env.BARENTSWATCH_CLIENT_SECRET);

async function getToken() {
  if (token && Date.now() < token.until) return token.value;
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'client_credentials', scope: 'api',
      client_id: process.env.BARENTSWATCH_CLIENT_ID, client_secret: process.env.BARENTSWATCH_CLIENT_SECRET,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`BarentsWatch login ${res.status}`);
  const { access_token: value, expires_in: seconds } = await res.json();
  token = { value, until: Date.now() + (seconds - 60) * 1000 };
  return value;
}

/** Every step for the model point nearest a position. [] outside the model. */
async function series(kind, lat, lon) {
  const url = `${API}/${kind}/nearest/all?x=${lon.toFixed(2)}&y=${lat.toFixed(2)}`;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.rows;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${await getToken()}`, Accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
  if (res.status === 401) token = null;
  if (!res.ok) throw new Error(`BarentsWatch ${kind} ${res.status}`);
  const body = res.status === 204 ? [] : await res.json();
  // Outside the model the answer is a list of nulls
  const rows = (Array.isArray(body) ? body : []).filter(r => r && kmBetween(lat, lon, r.latitude, r.longitude) <= MAX_KM);
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
  cache.set(url, { rows, at: Date.now() });
  return rows;
}

function kmBetween(lat, lon, lat2, lon2) {
  const x = (lon2 - lon) * Math.cos((lat * Math.PI) / 180);
  return Math.hypot(lat2 - lat, x) * 111.2; // NaN when the row has no position, so it is dropped
}

// Times come as "2026-09-26T15:00Z"; one without a zone is UTC
const timeOf = row => Date.parse(/Z|[+-]\d\d:?\d\d$/.test(row.forecastTime ?? '') ? row.forecastTime : `${row.forecastTime}Z`);

// The model steps are three hours apart
function nearest(rows, at) {
  let best = null, off = 2 * 3600e3;
  for (const r of rows) {
    const d = Math.abs(timeOf(r) - at);
    if (d <= off) { off = d; best = r; }
  }
  return best;
}

/** [{ height, maxHeight, period }] per time, null where there is none. */
async function getWaves(lat, lon, times) {
  // Land cells answer with nulls, or with 0.0 at every step
  const rows = (await series('waveforecastpoint', lat, lon)).filter(r => r.totalSignificantWaveHeight != null);
  if (!rows.some(r => r.totalSignificantWaveHeight > 0)) return times.map(() => null);
  return times.map(at => {
    const r = nearest(rows, at);
    return r && { height: r.totalSignificantWaveHeight, maxHeight: r.expectedMaximumWaveHeight ?? null, period: r.totalPeakPeriod ?? null };
  });
}

/** [{ speed, towards }] per time, null where there is none. */
async function getCurrents(lat, lon, times) {
  const rows = (await series('seacurrent', lat, lon)).filter(r => r.current != null);
  return times.map(at => {
    const r = nearest(rows, at);
    return r && { speed: r.current, towards: r.direction ?? null };
  });
}

const reset = () => { cache.clear(); token = null; }; // for the tests

module.exports = { isConfigured, getWaves, getCurrents, reset };
