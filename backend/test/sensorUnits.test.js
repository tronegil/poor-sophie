// The sensor page's conversions (frontend/src/components/sensors/units.js).
// Lives here because backend/ is where `npm test` runs.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const units = import(pathToFileURL(path.resolve(__dirname, '../../frontend/src/components/sensors/units.js')));
const rad = deg => (deg * Math.PI) / 180;
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-3, `${a} ≈ ${b}`);

test('SI units become knots, °C and percent', async () => {
  const u = await units;
  close(u.toKnots(1), 1.94384);
  close(u.toCelsius(273.15), 0);
  close(u.toPercent(0.82), 82);
});

test('a missing value stays missing, and a real zero stays zero', async () => {
  const u = await units;
  for (const fn of [u.toKnots, u.toCelsius, u.toPercent, u.toBearing, u.toWindAngle]) {
    for (const v of [null, undefined, NaN, '3']) assert.equal(fn(v), null);
  }
  assert.equal(u.toKnots(0), 0);
  assert.equal(u.solarWatts({}), null);
  assert.equal(u.solarWatts({ 'electrical.solar.a.panelPower': 0 }), 0);
});

test('bearings are 0–359, also around north', async () => {
  const u = await units;
  assert.equal(u.toBearing(rad(343)), 343);
  assert.equal(u.toBearing(rad(359.7)), 0);
  assert.equal(u.toBearing(rad(-10)), 350);
});

test('wind angles count from the bow, port and starboard', async () => {
  const u = await units;
  assert.deepEqual(u.toWindAngle(rad(-62)), { deg: 62, side: 'port' });
  assert.deepEqual(u.toWindAngle(rad(45)), { deg: 45, side: 'starboard' });
  assert.deepEqual(u.toWindAngle(rad(300)), { deg: 60, side: 'port' });
  assert.deepEqual(u.toWindAngle(0), { deg: 0, side: null });
  assert.deepEqual(u.toWindAngle(rad(180)), { deg: 180, side: null });
});

test('positions are degrees and minutes, and minutes never show 60', async () => {
  const u = await units;
  assert.deepEqual(u.toDegMin(58.925, 'lat'), { deg: 58, min: 55.5, hemi: 'N' });
  assert.deepEqual(u.toDegMin(-5.5, 'lon'), { deg: 5, min: 30, hemi: 'W' });
  assert.deepEqual(u.toDegMin(58.9999999, 'lat'), { deg: 59, min: 0, hemi: 'N' });
});

test('batteries and tanks are found by their ids', async () => {
  const u = await units;
  assert.deepEqual(u.batteries({ 'electrical.batteries.start.voltage': 12.9, 'electrical.batteries.house.capacity.stateOfCharge': 0.5 }), [
    { id: 'house', percent: 50, volts: null, amps: null },
    { id: 'start', percent: null, volts: 12.9, amps: null },
  ]);
  assert.deepEqual(u.tanks({ 'tanks.fuel.0.currentLevel': 0.25 }), [{ type: 'fuel', id: '0', percent: 25 }]);
});

test('a reading is late after minutes under way but over an hour in harbour', async () => {
  const u = await units;
  const now = Date.parse('2026-12-18T12:00:00Z');
  const at = (min, sog) => ({ taken_at: new Date(now - min * 60000).toISOString(), data: sog == null ? {} : { 'navigation.speedOverGround': sog } });
  assert.equal(u.isLate(at(2, 3), now), false);
  assert.equal(u.isLate(at(5, 3), now), true);
  assert.equal(u.isLate(at(40, 0), now), false);
  assert.equal(u.isLate(at(90, 0), now), true);
  assert.equal(u.isLate(at(40), now), false);
  assert.deepEqual(u.age(at(12, 0).taken_at, now), [-12, 'minute']);
  assert.deepEqual(u.age(at(180, 0).taken_at, now), [-3, 'hour']);
  assert.deepEqual(u.age(at(-2, 0).taken_at, now), [0, 'minute']);
});

test('the sensor texts exist in both languages', async () => {
  const load = lang => import(pathToFileURL(path.resolve(__dirname, `../../frontend/src/i18n/${lang}.js`)));
  const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`])).sort();
  const [en, no] = await Promise.all(['en', 'no'].map(load));
  assert.deepEqual(keys(en.default.sensors), keys(no.default.sensors));
});
