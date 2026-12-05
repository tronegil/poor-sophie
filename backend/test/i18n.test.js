// Backend translations: both languages have the same keys, nothing is empty,
// the lookup falls back sensibly, and the seeded maintenance tasks keep the
// names they had before the text moved into translation files.
const test = require('node:test');
const assert = require('node:assert/strict');

const { t, lang, resources } = require('../src/i18n');
const { TEMPLATES, templateRows } = require('../src/services/maintenanceTemplates');

function leaves(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? leaves(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v]]);
}

test('en and no have exactly the same keys, all non-empty strings', () => {
  const en = Object.fromEntries(leaves(resources.en));
  const no = Object.fromEntries(leaves(resources.no));
  assert.deepEqual(Object.keys(no).sort(), Object.keys(en).sort());
  for (const [key, value] of [...Object.entries(en), ...Object.entries(no)]) {
    assert.equal(typeof value, 'string', key);
    assert.ok(value.trim(), `${key} is empty`);
  }
});

test('the Norwegian text is translated, not a copy of the English', () => {
  const no = Object.fromEntries(leaves(resources.no));
  for (const [key, value] of leaves(resources.en)) assert.notEqual(no[key], value, key);
});

test('every placeholder in one language is in the other', () => {
  const no = Object.fromEntries(leaves(resources.no));
  const vars = s => (s.match(/\{\{\w+\}\}/g) || []).sort();
  for (const [key, value] of leaves(resources.en)) assert.deepEqual(vars(no[key]), vars(value), key);
});

test('lang maps en and en-* to English and everything else to Norwegian', () => {
  assert.equal(lang('en'), 'en');
  assert.equal(lang('en-GB'), 'en');
  for (const code of ['no', 'nb', 'nn', '', null, undefined]) assert.equal(lang(code), 'no');
});

test('t fills placeholders and never returns a raw key', () => {
  assert.equal(t('en', 'push.calmDeparture.title', { tripName: 'Home → Tau' }), 'Calm departure: Home → Tau');
  assert.equal(t('no', 'push.calmDeparture.title', { tripName: '{{when}} $&' }), 'Rolig avgang: {{when}} $&');
  assert.equal(t('en', 'no.such.key'), '');
  assert.equal(t('en', 'bands'), '');           // an object, not a string
  assert.equal(t('en', 'bands.toString'), '');  // not an own string
});

test('a new boat gets the same 23 maintenance tasks, names in both languages', () => {
  const rows = templateRows();
  assert.equal(rows.length, 23);
  assert.equal(new Set(TEMPLATES.map(r => r.key)).size, 23);
  const byKey = Object.fromEntries(rows.map(r => [r.key, r]));
  // Spot checks against the names the seed used before the move.
  assert.deepEqual(byKey.antifouling, { key: 'antifouling', name_en: 'Antifouling', name_no: 'Bunnstoff', season: 'spring', sort_order: 1 });
  assert.deepEqual(byKey.flares_check, { key: 'flares_check', name_en: 'Flares Expiry Check', name_no: 'Nødbluss utløpsdato', season: 'summer', sort_order: 4 });
  assert.deepEqual(byKey.freshwater_drain, { key: 'freshwater_drain', name_en: 'Freshwater System Drain', name_no: 'Tøm ferskvannssystem', season: 'autumn', sort_order: 3 });
  assert.deepEqual(byKey.vhf_service, { key: 'vhf_service', name_en: 'VHF Radio Service', name_no: 'VHF radio service', season: 'winter', sort_order: 4 });
  for (const r of rows) assert.ok(r.name_en && r.name_no, r.key);
});

test('every template has a translation and every translation has a template', () => {
  assert.deepEqual(TEMPLATES.map(r => r.key).sort(), Object.keys(resources.en.maintenance.tasks).sort());
});
