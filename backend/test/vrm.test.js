// Measurements from VRM: which fields we read, what counts as missing or old,
// and that they only ever show for the one boat, to its owner. Fake VRM.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

process.env.JWT_SECRET = 'test-secret';
const BOAT = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
let stored = null;
require.cache[path.resolve(__dirname, '../src/config/db.js')] = { loaded: true, id: 'db', exports: {
  async query(sql, p) {
    if (sql.startsWith('SELECT user_id FROM boats')) return { rows: [BOAT, OTHER].includes(p[0]) ? [{ user_id: 'u1' }] : [] };
    if (sql.startsWith('SELECT taken_at, data')) return { rows: stored ? [stored] : [] };
    throw new Error(`Unexpected query: ${sql}`);
  },
} };

const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const vrm = require('../src/services/vrm');
const app = express();
app.use(cookieParser());
app.use('/boats/:boatId/sensors', require('../src/routes/sensors').boatSensors);

const NOW = Math.floor(Date.now() / 1000);
const rec = (service, dbusPath, rawValue, { instance = 0, age = 60 } = {}) => ({ idSite: 1, timestamp: NOW - age, Device: 'x', instance, dbusServiceType: service, dbusPath, rawValue });
const LIVE = [
  rec('battery', '/Soc', 75.3, { instance: 279 }), rec('battery', '/Dc/0/Voltage', '13.21', { instance: 279 }), rec('battery', '/Dc/0/Current', -0.9, { instance: 279 }),
  rec('temperature', '/Temperature', 8.5, { instance: 24 }), rec('temperature', '/Humidity', 62, { instance: 24 }), rec('temperature', '/Pressure', 1017.2, { instance: 24 }),
  rec('temperature', '/CustomName', 'Salong', { instance: 24, age: 90 * 86400 }),
  rec('gps', '/Position/Latitude', 58.9, { age: 700 * 86400 }), rec('gps', '/Position/Longitude', 5.7, { age: 700 * 86400 }),
  rec(null, null, 'v3.70'), null,
];
const round = data => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 1000) / 1000 : v]));

const realFetch = globalThis.fetch;
let base, calls, records, status;
const server = app.listen(0);
test.before(() => new Promise(r => server.on('listening', () => { base = `http://127.0.0.1:${server.address().port}`; r(); })));
test.after(() => { server.close(); globalThis.fetch = realFetch; });
test.beforeEach(() => {
  stored = null; calls = []; records = LIVE; status = 200; vrm.reset();
  Object.assign(process.env, { VRM_ACCESS_TOKEN: 'tok', VRM_INSTALLATION_ID: '1', SENSOR_BOAT_ID: BOAT });
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith(base)) return realFetch(url, init);
    calls.push({ url: String(url), init });
    return { ok: status === 200, status, json: async () => ({ success: true, records }) };
  };
});
const latest = (boat = BOAT, uid = 'u1') => realFetch(`${base}/boats/${boat}/sensors/latest`, uid ? { headers: { cookie: `token=${jwt.sign({ id: uid }, 'test-secret')}` } } : {});

test('VRM fields become SI values, and a two-year-old position is left out', () => {
  const r = vrm.toReading(LIVE);
  assert.equal(r.taken_at, new Date((NOW - 60) * 1000).toISOString());
  assert.deepEqual(round(r.data), {
    'electrical.batteries.279.capacity.stateOfCharge': 0.753, 'electrical.batteries.279.voltage': 13.21, 'electrical.batteries.279.current': -0.9,
    'environment.venus.24.temperature': 281.65, 'environment.venus.24.humidity': 0.62, 'environment.venus.24.pressure': 101720, 'environment.venus.24.name': 'Salong',
  });
});

test('missing and impossible values are never shown as 0', () => {
  assert.equal(vrm.toReading([rec('battery', '/Soc', ''), rec('battery', '/Dc/0/Voltage', null), rec('temperature', '/Humidity', 400)]), null);
  assert.deepEqual(vrm.toReading([rec('battery', '/Dc/0/Current', 0)]).data, { 'electrical.batteries.0.current': 0 });
  assert.equal(vrm.toReading([]), null);
});

test('a fresh position needs both halves', () => {
  const lat = rec('gps', '/Position/Latitude', 58.9), lon = rec('gps', '/Position/Longitude', 5.7);
  assert.deepEqual(vrm.toReading([lat, lon]).data, { 'navigation.position': { latitude: 58.9, longitude: 5.7 } });
  assert.equal(vrm.toReading([lat]), null);
});

test('the owner gets the VRM reading, fetched once for several visits', async () => {
  const { reading } = await (await latest()).json();
  assert.equal(reading.data['electrical.batteries.279.voltage'], 13.21);
  await latest();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.headers['X-Authorization'], 'Token tok');
  assert.match(calls[0].url, /\/installations\/1\/diagnostics\?count=1000$/);
});

test('strangers, other boats and a missing key never reach VRM', async () => {
  assert.equal((await latest(BOAT, null)).status, 401);
  assert.equal((await latest(BOAT, 'u2')).status, 403);
  assert.deepEqual(await (await latest(OTHER)).json(), { reading: null });
  delete process.env.VRM_ACCESS_TOKEN;
  assert.deepEqual(await (await latest()).json(), { reading: null });
  assert.equal(calls.length, 0);
});

test('VRM being down says so, or gives the last stored reading', async () => {
  const log = console.error; console.error = () => {};
  try {
    status = 403;
    assert.equal((await latest()).status, 502);
    stored = { taken_at: new Date(Date.now() - 3600e3).toISOString(), data: { 'navigation.speedOverGround': 1 } };
    assert.deepEqual(await (await latest()).json(), { reading: stored });
  } finally { console.error = log; }
});

test('the newest of VRM and the boat itself is shown', async () => {
  stored = { taken_at: new Date().toISOString(), data: { 'navigation.speedOverGround': 1 } };
  assert.deepEqual((await (await latest()).json()).reading, stored);
  stored.taken_at = new Date(Date.now() - 3600e3).toISOString();
  assert.ok((await (await latest()).json()).reading.data['electrical.batteries.279.voltage']);
});
