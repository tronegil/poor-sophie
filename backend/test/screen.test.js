// The screens from the Raspberry Pi: validation, its own key, and owner-only
// access over HTTP, against an in-memory stand-in for the pg pool.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

process.env.JWT_SECRET = 'test-secret';
const BOAT = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
let row = null, wroteTo = null;
const fakePool = {
  async query(sql, p) {
    if (sql.startsWith('SELECT user_id FROM boats')) return { rows: [{ id: BOAT, user_id: 'u1' }, { id: OTHER, user_id: 'u2' }].filter(b => b.id === p[0]) };
    if (sql.startsWith('INSERT INTO boat_screens')) {
      [wroteTo] = p;
      if (row && row.taken_at > p[1]) return { rowCount: 0 };
      row = { taken_at: p[1], data: JSON.parse(p[2]), maps: p[3] ?? row?.maps ?? null, maps_at: p[3] ? p[1] : row?.maps_at ?? null };
      return { rowCount: 1 };
    }
    if (sql.startsWith('SELECT taken_at, maps_at, data FROM boat_screens')) return { rows: row && p[0] === BOAT ? [{ taken_at: row.taken_at, maps_at: row.maps_at, data: row.data }] : [] };
    if (sql.startsWith('SELECT maps[')) return { rows: row && p[0] === BOAT ? [{ map: row.maps?.[p[1] - 1] ?? null }] : [] };
    throw new Error(`Unexpected query: ${sql}`);
  },
};
require.cache[path.resolve(__dirname, '../src/config/db.js')] = { exports: fakePool, loaded: true, id: 'db' };

const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const { ingest, boatScreen } = require('../src/routes/screen');
const { parseScreen } = require('../src/services/screen');

const app = express();
app.use('/screen', ingest);
app.use(express.json());
app.use(cookieParser());
app.use('/boats/:boatId/screen', boatScreen);
let base;
const server = app.listen(0);
test.before(() => new Promise(r => server.on('listening', () => { base = `http://127.0.0.1:${server.address().port}`; r(); })));
test.after(() => server.close());
test.beforeEach(() => { row = null; wroteTo = null; process.env.SCREEN_INGEST_SECRET = 's3cret'; process.env.SENSOR_BOAT_ID = BOAT; });

const at = min => new Date(Date.now() - min * 60000).toISOString();
const jpeg = n => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200, n)]).toString('base64');
const brick = s => ({ k: 'soc', w: 2, h: 1, s });
const good = [
  ['num', 'Batteri', '86', '%', '', ''], ['text', 'Batteri siste døgn', 'Samler data'], ['alert', 'Kuling', '#ffd400', 'black'], ['note', 'Hei'],
  ['map', null], ['map', 2], ['rose', 'Vind', -45, '7,3'], ['list', 'Båter', [['A', '1,2 nm']]],
  ['line', 'Batteri', [[0, 70], [100, 86]], '%', 0, [[25, '16:00']]], ['line', 'Vannstand', [[0, 7]], '', null, []], ['bars', 'Vind', [['10', 5, 7, 140]]],
];
const body = (extra = {}, specs = good) => ({ takenAt: at(1), underWay: false, screens: [{ navn: 'Underveis', brikker: specs.map(brick) }], ...extra });
const push = (b, key = 's3cret') => fetch(`${base}/screen/ingest`, { method: 'POST', headers: { 'content-type': 'application/json', ...(key && { authorization: `Bearer ${key}` }) }, body: typeof b === 'string' ? b : JSON.stringify(b) });
const get = (p, uid) => fetch(`${base}/boats/${p}`, uid ? { headers: { cookie: `token=${jwt.sign({ id: uid }, 'test-secret')}` } } : {});

test('every kind of brick is accepted, and odd shapes are refused', () => {
  assert.equal(parseScreen(body()).data.screens[0].brikker.length, good.length);
  for (const s of [['nope'], ['constructor'], [], ['num', 'A', 5, '', '', ''], ['num', 'A', '5', '', '', 'pink'], ['map', 3], ['line', 'A', [[0, 'x']], '', 0, []], ['line', 'A', [], '', 0, []], ['note', 'a\0b'], ['note', '\ud800'], ['bars', 'V', 'x'], ['num', 'x'.repeat(61), '', '', '', '']]) {
    assert.ok(parseScreen(body({}, [s])).error, JSON.stringify(s));
  }
  for (const b of [undefined, {}, body({ takenAt: 'x' }), body({ takenAt: at(-60) }), body({ screens: [] }), body({ screens: [null] }), body({ maps: ['a', 'b', 'c'] }), body({ maps: [jpeg(1)] })]) assert.ok(parseScreen(b).error);
});

test('only the right key may write, and only to our boat', async () => {
  assert.equal((await push(body(), null)).status, 401);
  assert.equal((await push(body(), 'wrong!')).status, 401);
  assert.equal(row, null);
  assert.equal((await push(body({ boatId: OTHER }))).status, 200);
  assert.equal(wroteTo, BOAT);
  assert.equal((await push('{')).status, 400);
  assert.equal((await push(body({ junk: 'x'.repeat(3.2e6) }))).status, 413);
  delete process.env.SCREEN_INGEST_SECRET;
  assert.equal((await push(body())).status, 503);
});

test('only the owner may read the screens and the maps', async () => {
  await push(body({ maps: [jpeg(1), jpeg(2), jpeg(3)] }));
  for (const p of [`${BOAT}/screen`, `${BOAT}/screen/map/0`]) {
    assert.equal((await get(p)).status, 401);
    assert.equal((await get(p, 'u2')).status, 403);
    const res = await get(p, 'u1');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('cache-control'), /no-store/);
  }
  assert.equal((await (await get(`${OTHER}/screen`, 'u2')).json()).screen, null);
  assert.equal((await get('nonsense/screen', 'u1')).status, 404);
  assert.equal((await get(`${BOAT}/screen/map/3`, 'u1')).status, 404);
});

test('values without maps keep the last maps, and old pictures are ignored', async () => {
  await push(body({ takenAt: at(10), maps: [jpeg(1), jpeg(2), jpeg(3)] }));
  await push(body({ takenAt: at(2) }));
  const { screen } = await (await get(`${BOAT}/screen`, 'u1')).json();
  assert.ok(screen.taken_at > screen.maps_at);
  const img = await get(`${BOAT}/screen/map/1`, 'u1');
  assert.equal(img.headers.get('content-type'), 'image/jpeg');
  assert.equal(Buffer.from(await img.arrayBuffer()).at(-1), 2);
  assert.deepEqual(await (await push(body({ takenAt: at(5) }))).json(), { stored: false });
});

test('the place in the grid is kept when the Pi sends it, and refused outside the grid', () => {
  const placed = (x, y) => parseScreen({ ...body(), screens: [{ navn: 'A', brikker: [{ ...brick(good[0]), x, y }] }] });
  assert.deepEqual(placed(4, 7).data.screens[0].brikker[0], { k: 'soc', x: 4, y: 7, w: 2, h: 1, s: good[0] });
  assert.ok(placed(12, 0).error);
  assert.ok(placed(0, -1).error);
});

// The grid on the web page (frontend/src/components/screen/piLayout.js) must match brikker.py on the Pi.
const layout = import(require('node:url').pathToFileURL(path.resolve(__dirname, '../../frontend/src/components/screen/piLayout.js')));

test('bricks without a place get back the one they have on board', async () => {
  const { place } = await layout;
  const underWay = [[0, 0, 2, 1], [2, 0, 2, 1], [4, 0, 8, 8], [0, 1, 2, 1], [2, 1, 2, 1], [0, 2, 4, 5], [0, 7, 2, 1], [2, 7, 2, 1]];
  const got = place(underWay.map(([, , w, h]) => ({ w, h })));
  assert.deepEqual(got.map(b => [b.x, b.y, b.w, b.h]), underWay);
  const sent = [{ x: 5, y: 3, w: 2, h: 1 }];
  assert.deepEqual(place(sent), sent);
  for (const odd of [{ w: 13, h: 1 }, { w: 1, h: 9 }, { w: 0, h: 0 }, { w: -1, h: 2 }]) assert.deepEqual(place([odd]), []);
});

test('pixels are the same as on the 1024 x 600 screen', async () => {
  const { box } = await layout;
  assert.deepEqual(box({ x: 4, y: 0, w: 8, h: 8 }), { x: 343, y: 2, w: 679, h: 580 });
  assert.deepEqual(box({ x: 0, y: 0, w: 2, h: 1 }), { x: 2, y: 2, w: 167, h: 69 });
});
