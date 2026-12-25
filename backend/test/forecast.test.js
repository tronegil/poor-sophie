// The forecast on /monitor: who may read it, where it is for, and what happens
// when BarentsWatch is missing or down. Fake database, fake Yr and BarentsWatch.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

process.env.JWT_SECRET = 'test-secret';
const BOAT = '11111111-1111-4111-8111-111111111111';
let position = null;
require.cache[path.resolve(__dirname, '../src/config/db.js')] = { loaded: true, id: 'db', exports: {
  async query(sql, p) {
    if (sql.startsWith('SELECT user_id FROM boats')) return { rows: p[0] === BOAT ? [{ user_id: 'u1' }] : [] };
    if (sql.startsWith("SELECT data->'navigation.position'")) return { rows: position ? [{ position }] : [] };
    throw new Error(`Unexpected query: ${sql}`);
  },
} };

const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const barentswatch = require('../src/services/barentswatch');

const app = express();
app.use(cookieParser());
app.use('/boats/:boatId/forecast', require('../src/routes/forecast'));
const realFetch = globalThis.fetch;
let base, calls, broken, bwRows;
const server = app.listen(0);
test.before(() => new Promise(r => server.on('listening', () => { base = `http://127.0.0.1:${server.address().port}`; r(); })));
test.after(() => { server.close(); globalThis.fetch = realFetch; });

const hour = h => new Date(Date.now() + h * 3600e3).toISOString();
const steps = make => ({ properties: { timeseries: [0, 6, 24].map(h => ({ time: hour(h), data: make(h) })) } });
const near = h => ({ latitude: 58.93, longitude: 5.58, forecastTime: `${hour(h).slice(0, 16)}Z` });
let place = 58; // a new position per test, since the Yr answers are cached
test.beforeEach(() => {
  calls = []; broken = null; position = null; place += 0.1;
  delete process.env.BARENTSWATCH_CLIENT_ID; delete process.env.BARENTSWATCH_CLIENT_SECRET;
  barentswatch.reset();
  bwRows = [0, 6, 24].map(h => ({ ...near(h), latitude: place, totalSignificantWaveHeight: 1.2, expectedMaximumWaveHeight: 2.1, totalPeakPeriod: 7 }));
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith(base)) return realFetch(url, init);
    calls.push({ url: String(url), init });
    if (broken && String(url).includes(broken)) return { ok: false, status: 500 };
    const body = String(url).includes('connect/token') ? { access_token: 'tok', expires_in: 3600 }
      : String(url).includes('locationforecast') ? steps(h => ({ instant: { details: { air_temperature: 5, relative_humidity: 80, wind_speed: 6, wind_speed_of_gust: 9, wind_from_direction: 270, cloud_area_fraction: 40, air_pressure_at_sea_level: 1012 } }, [h === 24 ? 'next_6_hours' : 'next_1_hours']: { details: { precipitation_amount: 0.4 } } }))
      : String(url).includes('oceanforecast') ? steps(() => ({ instant: { details: { sea_surface_wave_height: 0.8, sea_water_temperature: 8, sea_water_speed: 0.3, sea_water_to_direction: 10 } } }))
      : String(url).includes('waveforecastpoint') ? bwRows
      : [0, 6, 24].map(h => ({ ...near(h), latitude: place, current: 0.5, direction: 180 }));
    return { ok: true, status: 200, json: async () => body };
  };
});
const get = (uid = 'u1', query = `?lat=${place}&lon=5.58`, boat = BOAT) => realFetch(`${base}/boats/${boat}/forecast${query}`, uid ? { headers: { cookie: `token=${jwt.sign({ id: uid }, 'test-secret')}` } } : {});
const useKeys = () => { process.env.BARENTSWATCH_CLIENT_ID = 'me'; process.env.BARENTSWATCH_CLIENT_SECRET = 'shh'; };

test('only the owner can read the forecast', async () => {
  assert.equal((await get(null)).status, 401);
  assert.equal((await get('u2')).status, 403);
  assert.equal((await get('u1', '', '22222222-2222-4222-8222-222222222222')).status, 404);
  assert.equal(calls.length, 0);
});

test('the boat decides the place; without a position the chosen place is used', async () => {
  assert.deepEqual(await (await get('u1', '')).json(), { from: null });
  assert.deepEqual(await (await get('u1', '?lat=&lon=')).json(), { from: null });
  assert.deepEqual(await (await get('u1', '?lat=91&lon=5')).json(), { from: null });
  assert.equal(calls.length, 0);
  assert.equal((await (await get()).json()).from, 'place');
  position = { latitude: place + 0.05, longitude: 5.123456 };
  calls = [];
  assert.equal((await (await get()).json()).from, 'boat');
  assert.ok(calls.length && calls.every(c => c.url.includes('lon=5.12') && !c.url.includes('5.123')), 'the position is rounded before it leaves us');
});

test('without keys the waves come from Yr, and BarentsWatch is never called', async () => {
  const f = await (await get()).json();
  assert.deepEqual(f.sources, { waves: 'yr', current: 'yr' });
  assert.deepEqual(f.steps.map(s => s.hours), [0, 6, 24]);
  assert.deepEqual(f.steps[0].waves, { height: 0.8, maxHeight: null, period: null });
  assert.equal(f.steps[0].weather.windGust, 9);
  assert.deepEqual(f.steps.map(s => s.weather.rainHours), [1, 1, 6]);
  assert.ok(!calls.some(c => c.url.includes('barentswatch')));
});

test('with keys the waves and current come from BarentsWatch, on one login', async () => {
  useKeys();
  const f = await (await get()).json();
  assert.deepEqual(f.sources, { waves: 'barentswatch', current: 'barentswatch' });
  assert.deepEqual(f.steps[2].waves, { height: 1.2, maxHeight: 2.1, period: 7 });
  assert.deepEqual(f.steps[0].current, { speed: 0.5, towards: 180 });
  await get();
  assert.ok(calls.filter(c => c.url.includes('connect/token')).length <= 2);
  assert.ok(calls.filter(c => c.url.includes('bwapi')).every(c => c.init.headers.Authorization === 'Bearer tok'));
  assert.equal(calls.filter(c => c.url.includes('bwapi')).length, 2, 'the second visit is served from memory');
});

test('land points, far-away points and errors fall back to Yr', async () => {
  useKeys();
  const rows = bwRows;
  bwRows = [null, null]; // what BarentsWatch answers outside its model
  const errors = [], log = console.error;
  console.error = (...args) => errors.push(args);
  try { assert.equal((await (await get()).json()).sources.waves, 'yr'); } finally { console.error = log; }
  assert.deepEqual(errors, []);
  barentswatch.reset();
  bwRows = rows;
  bwRows = bwRows.map(r => ({ ...r, totalSignificantWaveHeight: 0 }));
  assert.equal((await (await get()).json()).sources.waves, 'yr');
  barentswatch.reset();
  bwRows = bwRows.map(r => ({ ...r, totalSignificantWaveHeight: 1, latitude: place + 1 }));
  assert.equal((await (await get()).json()).sources.waves, 'yr');
  barentswatch.reset();
  broken = 'connect/token';
  const f = await (await get()).json();
  assert.deepEqual(f.sources, { waves: 'yr', current: 'yr' });
});

test('Yr being down leaves the rest standing', async () => {
  useKeys();
  broken = 'api.met.no';
  const f = await (await get()).json();
  assert.equal(f.steps[0].weather, null);
  assert.equal(f.steps[0].waves.height, 1.2);
});
