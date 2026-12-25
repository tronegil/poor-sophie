// The Signal K plugin that runs on the boat (boat/signalk-poor-sophie), against
// a fake Signal K and a fake network. Lives here because backend/ is where
// `npm test` runs, and so the plugin is checked against the real validation.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const plugin = require('../../boat/signalk-poor-sophie');
const { collect } = require('../../boat/signalk-poor-sophie/lib/collect');
const { createRhythm } = require('../../boat/signalk-poor-sophie/lib/rhythm');
const { Queue, MAX_READINGS } = require('../../boat/signalk-poor-sophie/lib/queue');
const { endpoint } = require('../../boat/signalk-poor-sophie/lib/send');
const { parseReadings } = require('../src/services/sensors');

const SEC = 1000, MIN = 60 * SEC;
const T0 = Date.now();
const at = (value, ageMs = 0, now = T0) => ({ value, timestamp: new Date(now - ageMs).toISOString() });
const lookup = tree => p => p.split('.').reduce((o, k) => o?.[k], tree);
const fullBoat = (now = T0, speed = 3) => ({
  navigation: {
    position: at({ latitude: 58.9, longitude: 5.6, altitude: 2 }, 0, now), speedOverGround: at(speed, 0, now), speedThroughWater: at(2.8, 0, now),
    courseOverGroundTrue: at(6, 0, now), headingMagnetic: at(5.9, 0, now),
  },
  environment: {
    depth: { belowTransducer: at(42, 0, now) }, water: { temperature: at(281, 0, now) },
    wind: { speedApparent: at(8, 0, now), angleApparent: at(-0.8, 0, now), speedTrue: at(6, 0, now), angleTrueWater: at(-1, 0, now), directionTrue: at(4.9, 0, now) },
  },
  electrical: {
    batteries: { 279: { voltage: at(12.7, 0, now), current: at(-6, 0, now), capacity: { stateOfCharge: at(0.8, 0, now) } } },
    solar: { 280: { panelPower: at(40, 0, now) } },
    inverters: { 276: { acin: { acSource: at('shore', 0, now) } } },
  },
  tanks: { fuel: { 0: { currentLevel: at(0.6, 0, now) } }, freshWater: { 1: { currentLevel: at(0.4, 0, now) } } },
});

function boat({ answers = [], tree, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-')), key = 'boat-key' } = {}) {
  const log = [], posts = [];
  let current = tree;
  const app = {
    getSelfPath: p => lookup(current)(p), getDataDirPath: () => dir,
    setPluginStatus: m => log.push(m), setPluginError: m => log.push(`FEIL ${m}`), error: m => log.push(m), debug: () => {},
  };
  const fetch = async (url, init) => {
    posts.push({ url, init, readings: JSON.parse(init.body).readings });
    const a = answers.length > 1 ? answers.shift() : answers[0] ?? 200;
    if (a instanceof Error) throw a;
    return { ok: a === 200, status: a, json: async () => ({ stored: 1, dropped: [] }) };
  };
  const p = plugin(app, { fetch });
  p.start({ url: 'https://boat.example', key });
  return { p, log, posts, dir, queued: () => (fs.existsSync(`${dir}/queue.json`) ? JSON.parse(fs.readFileSync(`${dir}/queue.json`, 'utf8')) : null), tick: now => { current = tree === undefined ? fullBoat(now) : tree; return p.tick(now); } };
}

test('everything the plugin collects is accepted by the backend', () => {
  const values = { ...collect(lookup(fullBoat()), T0), 'navigation.underWay': true };
  assert.equal(Object.keys(values).length, 20);
  const r = parseReadings({ readings: [{ takenAt: new Date(T0).toISOString(), values }] }, T0);
  assert.deepEqual(r.dropped, []);
  assert.deepEqual(r.readings[0].data, values);
  assert.deepEqual(values['navigation.position'], { latitude: 58.9, longitude: 5.6 });
});

test('a sensor that has gone quiet, or has no value, is left out', () => {
  const tree = fullBoat();
  tree.environment.depth.belowTransducer = at(42, 3 * MIN);
  tree.electrical.batteries[279].voltage = at(null);
  tree.navigation.position = at({ latitude: null, longitude: null });
  delete tree.tanks;
  const values = collect(lookup(tree), T0);
  for (const gone of ['environment.depth.belowTransducer', 'electrical.batteries.279.voltage', 'navigation.position', 'tanks.fuel.0.currentLevel']) assert.ok(!(gone in values), gone);
  assert.equal(values['electrical.batteries.279.current'], -6);
  assert.deepEqual(collect(() => undefined, T0), {});
});

test('shore power follows where Victron says the power comes from', () => {
  const shore = source => collect(lookup({ electrical: { inverters: { 1: { acin: { acSource: at(source) } } } } }), T0)['electrical.shorePower'];
  assert.equal(shore('grid'), true);
  assert.equal(shore('shore'), true);
  assert.equal(shore('battery'), false);
  assert.equal(shore('genset'), false);
  assert.equal(shore('unknown'), undefined);
  assert.equal(collect(lookup({ electrical: { venus: { acSource: at('shore') } } }), T0)['electrical.shorePower'], true);
});

test('often under way, seldom in harbour, and not fooled by GPS noise or a short stop', () => {
  const next = createRhythm();
  let now = 0;
  const run = (speed, minutes) => { let due = 0, r; for (let i = 0; i < minutes * 2; i += 1) { r = next(speed, now); due += r.due; now += 30 * SEC; } return { due, underWay: r.underWay }; };
  assert.deepEqual(run(0, 120), { due: 4, underWay: false });
  assert.equal(run(1, 2).underWay, false, 'two minutes of noise');
  run(0, 1);
  assert.equal(run(3, 4).underWay, true);
  assert.deepEqual(run(3, 10), { due: 20, underWay: true });
  assert.equal(run(0, 4).underWay, true, 'a short stop');
  run(3, 1);
  assert.equal(run(undefined, 6).underWay, false, 'no speed counts as lying still');
});

test('a reading is sent with the key, once', async () => {
  const b = boat();
  await b.tick(T0);
  await b.tick(T0 + 30 * SEC);
  assert.equal(b.posts.length, 1);
  assert.equal(b.posts[0].url, 'https://boat.example/api/sensors/ingest');
  assert.equal(b.posts[0].init.headers.authorization, 'Bearer boat-key');
  assert.equal(b.posts[0].init.redirect, 'error');
  assert.equal(b.posts[0].readings[0].values['navigation.underWay'], false);
  assert.equal(b.queued(), null);
  assert.match(b.log.at(-1), /^Sist sendt/);
  b.p.stop();
});

test('without a network readings wait, survive a restart, and go out when it returns', async () => {
  const offline = Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } });
  const b = boat({ answers: [offline] });
  for (let i = 0; i <= 20; i += 1) await b.tick(T0 + i * 30 * SEC); // ten minutes, casting off
  assert.ok(b.posts.length < 8, `backs off (${b.posts.length} attempts)`);
  assert.match(b.log.at(-1), /FEIL Får ikke sendt: ingen kontakt \(ENOTFOUND\)/);
  b.p.stop();
  const waiting = b.queued().length;
  assert.ok(waiting > 10, `${waiting} waiting`);

  const again = boat({ dir: b.dir });
  await again.tick(T0 + 11 * MIN);
  assert.equal(again.posts[0].readings.length, waiting + 1);
  assert.equal(again.queued(), null);
  again.p.stop();
});

test('the wrong key keeps the readings, a refused batch is dropped', async () => {
  const wrong = boat({ answers: [401] });
  await wrong.tick(T0);
  assert.match(wrong.log.at(-1), /feil nøkkel \(401\)\. 1 målinger venter/);
  assert.equal(wrong.queued().length, 1);
  wrong.p.stop();
  const refused = boat({ answers: [400, 200] });
  await refused.tick(T0);
  assert.equal(refused.queued(), null);
  await refused.tick(T0 + 30 * MIN);
  assert.equal(refused.posts[1].readings.length, 1);
  refused.p.stop();
});

test('a long queue goes out in batches, newest first, and the oldest give way', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ps-')), 'queue.json');
  const q = new Queue(file);
  for (let i = 0; i < MAX_READINGS + 5; i += 1) q.add({ takenAt: String(i), values: { a: 1 } });
  assert.equal(q.length, MAX_READINGS);
  assert.equal(q.items[0].takenAt, '5');
  q.items = q.items.slice(-250).map((r, i) => ({ ...r, takenAt: new Date(T0 - (250 - i) * SEC).toISOString() }));
  q.save(T0, true);
  const b = boat({ dir: path.dirname(file) });
  await b.tick(T0);
  assert.deepEqual(b.posts.map(x => x.readings.length), [100, 100, 51]);
  assert.equal(b.posts[0].readings.at(-1).takenAt, new Date(T0).toISOString());
  b.p.stop();
});

test('a damaged queue file does not stop the plugin', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-'));
  fs.writeFileSync(`${dir}/queue.json`, '[{"takenAt":');
  const b = boat({ dir });
  await b.tick(T0);
  assert.equal(b.posts[0].readings.length, 1);
  b.p.stop();
});

test('the key only goes to a safe address and never into the log', async () => {
  assert.equal(endpoint('http://boat.example'), null);
  assert.equal(endpoint(undefined), null);
  assert.equal(endpoint('http://localhost:3001'), 'http://localhost:3001/api/sensors/ingest');
  const odd = boat({ key: 'hemmelig\nnøkkel' });
  assert.match(odd.log[0], /ugyldige tegn/);
  const b = boat({ answers: [new TypeError('Bearer boat-key is invalid')] });
  await b.tick(T0);
  assert.ok(!b.log.join().includes('boat-key'));
  b.p.stop();
});

test('silence in Signal K is reported, not sent', async () => {
  const b = boat({ tree: {} });
  await b.tick(T0);
  assert.equal(b.posts.length, 0);
  assert.match(b.log.at(-1), /Ingen ferske målinger/);
  b.p.stop();
});

test('cabin sensors are collected with their names and accepted by the backend', () => {
  const tree = { environment: {
    venus: {
      24: { name: at('Salong', 60 * MIN), temperature: at(283.4), humidity: at(0.71) },
      25: { name: at('Borte'), temperature: at(281, 3 * MIN) },
    },
    inside: { temperature: at(285), mainCabin: { relativeHumidity: at(0.6) }, refrigerator: { temperature: at(277) } },
  } };
  const values = collect(lookup(tree), T0);
  assert.deepEqual(values, {
    'environment.venus.24.temperature': 283.4, 'environment.venus.24.humidity': 0.71, 'environment.venus.24.name': 'Salong',
    'environment.inside.temperature': 285, 'environment.inside.mainCabin.relativeHumidity': 0.6, 'environment.inside.refrigerator.temperature': 277,
  });
  const r = parseReadings({ readings: [{ takenAt: new Date(T0).toISOString(), values }] }, T0);
  assert.deepEqual(r.dropped, []);
  assert.deepEqual(r.readings[0].data, values);
});

test('impossible cabin values and odd names are dropped', () => {
  const r = parseReadings({ readings: [{ takenAt: new Date(T0).toISOString(), values: {
    'environment.venus.24.temperature': 21, 'environment.venus.24.humidity': 71, 'environment.venus.24.name': { a: 1 },
    'environment.venus.25.name': 'x'.repeat(100),
  } }] }, T0);
  assert.deepEqual(r.readings[0].data, { 'environment.venus.25.name': 'x'.repeat(40) });
  assert.equal(r.dropped.length, 3);
});
