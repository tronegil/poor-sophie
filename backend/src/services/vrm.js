// The boat's latest measurements from Victron's VRM portal, which the Cerbo
// already reports to. Read-only: we only ever ask for the diagnostics list.
// Values are turned into the Signal K paths and SI units the rest of the
// sensor code uses.
const API = 'https://vrmapi.victronenergy.com/v2';
const TTL_MS = 60 * 1000;
const RETRY_MS = 20 * 1000;
const STALE_MS = 3 * 3600 * 1000; // a value this much older than the newest is from a device that is gone

let cached = null; // { until, promise }

/** VRM is one installation, so it belongs to one boat: SENSOR_BOAT_ID. */
const covers = boatId => Boolean(process.env.VRM_ACCESS_TOKEN)
  && /^\d+$/.test(process.env.VRM_INSTALLATION_ID || '')
  && boatId.toLowerCase() === (process.env.SENSOR_BOAT_ID || '').toLowerCase();

// [service, D-Bus path] → [our path, conversion to SI, lowest, highest]
const same = v => v;
const FIELDS = {
  'battery /Soc': ['electrical.batteries.#.capacity.stateOfCharge', v => v / 100, 0, 1],
  'battery /Dc/0/Voltage': ['electrical.batteries.#.voltage', same, 0, 100],
  'battery /Dc/0/Current': ['electrical.batteries.#.current', same, -2000, 2000],
  'solarcharger /Yield/Power': ['electrical.solar.#.panelPower', same, 0, 20000],
  'temperature /Temperature': ['environment.venus.#.temperature', v => v + 273.15, 220, 400],
  'temperature /Humidity': ['environment.venus.#.humidity', v => v / 100, 0, 1],
  'temperature /Pressure': ['environment.venus.#.pressure', v => v * 100, 80000, 110000], // hPa → Pa
};
const GPS = { 'gps /Position/Latitude': ['latitude', 90], 'gps /Position/Longitude': ['longitude', 180] };
const NAME = 'temperature /CustomName';

const keyOf = r => `${r.dbusServiceType} ${r.dbusPath}`;
// Numbers sometimes come as text. '' and null are missing, not 0
const numberOf = raw => (typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN);

/** VRM's records → { taken_at, data }, or null when none of them is a measurement we know. */
function toReading(records) {
  const known = records.filter(r => r && Number.isFinite(r.timestamp) && (FIELDS[keyOf(r)] || GPS[keyOf(r)] || keyOf(r) === NAME));
  const measured = known.filter(r => keyOf(r) !== NAME && Number.isFinite(numberOf(r.rawValue)));
  if (!measured.length) return null;
  const newest = measured.reduce((max, r) => Math.max(max, r.timestamp), 0);
  const isFresh = r => (newest - r.timestamp) * 1000 <= STALE_MS;

  const data = {};
  const position = {};
  for (const r of measured.filter(isFresh)) {
    const value = numberOf(r.rawValue);
    if (GPS[keyOf(r)]) {
      const [axis, limit] = GPS[keyOf(r)];
      if (Math.abs(value) <= limit) position[axis] = value;
      continue;
    }
    const [path, convert, min, max] = FIELDS[keyOf(r)];
    const si = convert(value);
    if (si >= min && si <= max) data[path.replace('#', r.instance)] = si;
  }
  if ('latitude' in position && 'longitude' in position) data['navigation.position'] = position;
  if (!Object.keys(data).length) return null;
  // Names are only written when they are set, so an old one still counts
  for (const r of known.filter(k => keyOf(k) === NAME)) {
    const name = String(r.rawValue ?? '').trim().slice(0, 40);
    if (name && Object.keys(data).some(k => k.startsWith(`environment.venus.${r.instance}.`))) data[`environment.venus.${r.instance}.name`] = name;
  }
  return { taken_at: new Date(newest * 1000).toISOString(), data };
}

async function load() {
  // 100 records is the default page, and a boat has more than that
  const res = await fetch(`${API}/installations/${process.env.VRM_INSTALLATION_ID}/diagnostics?count=1000`, {
    headers: { 'X-Authorization': `Token ${process.env.VRM_ACCESS_TOKEN}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`VRM answered ${res.status}`);
  const records = Object.values((await res.json()).records ?? {}); // a list, though the docs say object
  const reading = toReading(records);
  // Which fields VRM has, never their values, so a surprise can be traced
  if (!reading) console.warn('VRM: no known measurements in', records.length, 'records:', [...new Set(records.map(r => r && keyOf(r)))].slice(0, 60).join(', '));
  return reading;
}

/** The newest reading for a boat, null when VRM has none or is not for this boat. Throws when VRM is down. */
async function getReading(boatId) {
  if (!covers(boatId)) return null;
  if (!cached || Date.now() >= cached.until) {
    const entry = { until: Date.now() + TTL_MS, promise: load() };
    entry.promise.catch(() => { entry.until = Date.now() + RETRY_MS; });
    cached = entry;
  }
  return cached.promise;
}

const reset = () => { cached = null; }; // for the tests

module.exports = { getReading, toReading, reset };
