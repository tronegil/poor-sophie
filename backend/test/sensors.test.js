// Sensor readings: validation, the boat's key, and owner-only access over HTTP,
// against an in-memory stand-in for the pg pool (no database needed).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

process.env.JWT_SECRET = 'test-secret';
const BOAT = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';

const stored = new Map();
let failing = false;
const fakePool = {
  async query(sql, p) {
    if (failing) throw new Error('database is down');
    if (sql.startsWith('SELECT user_id FROM boats')) return { rows: [{ id: BOAT, user_id: 'u1' }, { id: OTHER, user_id: 'u2' }].filter(b => b.id === p[0]) };
    if (sql.startsWith('INSERT INTO sensor_readings')) {
      let rowCount = 0;
      p[1].forEach((at, i) => { const k = `${p[0]} ${at}`; if (!stored.has(k)) { stored.set(k, { boat: p[0], taken_at: at, data: JSON.parse(p[2][i]) }); rowCount += 1; } });
      return { rowCount };
    }
    if (sql.startsWith('SELECT taken_at, data FROM sensor_readings')) {
      const rows = [...stored.values()].filter(r => r.boat === p[0]).sort((a, b) => b.taken_at.localeCompare(a.taken_at));
      return { rows: rows.slice(0, 1).map(({ taken_at, data }) => ({ taken_at, data })) };
    }
    throw new Error(`Unexpected query: ${sql}`);
  },
};
require.cache[path.resolve(__dirname, '../src/config/db.js')] = { exports: fakePool, loaded: true, id: 'db' };

const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const { ingest, boatSensors } = require('../src/routes/sensors');
const { parseReadings } = require('../src/services/sensors');

const app = express();
app.use('/sensors', ingest); // before the JSON parser, as in server.js
app.use(express.json());
app.use(cookieParser());
app.use('/boats/:boatId/sensors', boatSensors);

let base;
const server = app.listen(0);
test.before(() => new Promise(r => server.on('listening', () => { base = `http://127.0.0.1:${server.address().port}`; r(); })));
test.after(() => server.close());
test.beforeEach(() => { stored.clear(); failing = false; process.env.SENSOR_INGEST_SECRET = 's3cret'; process.env.SENSOR_BOAT_ID = BOAT; });

const push = (readings, key = 's3cret') => fetch(`${base}/sensors/ingest`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(key && { authorization: `Bearer ${key}` }) },
  body: JSON.stringify({ readings, boatId: OTHER }), // a boat in the body must be ignored
});
const latest = (boat, uid) => fetch(`${base}/boats/${boat}/sensors/latest`, uid ? { headers: { cookie: `token=${jwt.sign({ id: uid }, 'test-secret')}` } } : {});
const minutesAgo = n => new Date(Date.now() - n * 60000).toISOString();
const volts = v => ({ 'electrical.batteries.house.voltage': v });

test('unknown paths and impossible values are dropped, the rest is kept', () => {
  const r = parseReadings({ readings: [{ takenAt: minutesAgo(1), values: {
    'navigation.speedOverGround': 3, 'environment.depth.belowTransducer': -4, 'steering.autopilot.state': 'auto',
    'electrical.batteries.house.capacity.stateOfCharge': 82, 'electrical.shorePower': 'yes', 'environment.water.temperature': '280',
    'navigation.position': { latitude: 58.9, longitude: 5.6, extra: 1 }, __proto__x: 1,
  } }] });
  assert.deepEqual(r.readings[0].data, { 'navigation.speedOverGround': 3, 'navigation.position': { latitude: 58.9, longitude: 5.6 } });
  assert.deepEqual(r.dropped.sort(), ['__proto__x', 'electrical.batteries.house.capacity.stateOfCharge', 'electrical.shorePower', 'environment.depth.belowTransducer', 'environment.water.temperature', 'steering.autopilot.state']);
});

test('readings from the future, too old, or without usable values are rejected', () => {
  const r = parseReadings({ readings: [
    { takenAt: minutesAgo(-60), values: volts(12) }, { takenAt: minutesAgo(60 * 24 * 31), values: volts(12) },
    { takenAt: 'yesterday', values: volts(12) }, { takenAt: minutesAgo(1), values: {} }, null, { takenAt: minutesAgo(1), values: volts(12) },
  ] });
  assert.equal(r.readings.length, 1);
  assert.equal(r.rejected, 5);
  for (const body of [undefined, {}, { readings: [] }, { readings: Array(201).fill({}) }]) assert.ok(parseReadings(body).error);
});

test('the boat needs the right key, and nothing works until it is configured', async () => {
  const one = [{ takenAt: minutesAgo(1), values: volts(12.7) }];
  assert.equal((await push(one, null)).status, 401);
  assert.equal((await push(one, 'wrong')).status, 401);
  assert.equal(stored.size, 0);
  delete process.env.SENSOR_INGEST_SECRET;
  assert.equal((await push(one)).status, 503);
  process.env.SENSOR_INGEST_SECRET = 's3cret';
  process.env.SENSOR_BOAT_ID = '';
  assert.equal((await push(one)).status, 503);
});

test('readings go to the configured boat only, and a repeat is stored once', async () => {
  const batch = [{ takenAt: minutesAgo(5), values: volts(12.5) }, { takenAt: minutesAgo(1), values: volts(12.7) }];
  assert.deepEqual(await (await push(batch)).json(), { stored: 2, duplicates: 0, rejected: 0, dropped: [] });
  assert.deepEqual(await (await push(batch)).json(), { stored: 0, duplicates: 2, rejected: 0, dropped: [] });
  assert.ok([...stored.values()].every(r => r.boat === BOAT));
});

test('only the owner sees the newest reading', async () => {
  assert.deepEqual(await (await latest(BOAT, 'u1')).json(), { reading: null });
  await push([{ takenAt: minutesAgo(1), values: volts(12.7) }, { takenAt: minutesAgo(9), values: volts(11) }]);
  const res = await latest(BOAT, 'u1');
  assert.equal(res.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual((await res.json()).reading.data, volts(12.7));
  assert.equal((await latest(BOAT)).status, 401);
  assert.equal((await latest(BOAT, 'u2')).status, 403);
  assert.equal((await latest('33333333-3333-4333-8333-333333333333', 'u1')).status, 404);
  assert.equal((await latest('not-a-boat', 'u1')).status, 404);
});

test('the key is checked before the body is read, and bodies have a limit', async () => {
  const raw = (body, key) => fetch(`${base}/sensors/ingest`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body });
  const big = JSON.stringify({ readings: 'x'.repeat(1.5 * 1024 * 1024) });
  assert.equal((await raw('{not json', 'wrong')).status, 401);
  assert.equal((await raw(big, 's3cret')).status, 413);
  const broken = await raw('{not json', 's3cret');
  assert.equal(broken.status, 400);
  assert.deepEqual(await broken.json(), { error: 'Invalid JSON' });
});

test('a database failure answers 500 instead of hanging', async () => {
  failing = true;
  assert.equal((await latest(BOAT, 'u1')).status, 500);
  assert.equal((await push([{ takenAt: minutesAgo(1), values: volts(12) }])).status, 500);
});
