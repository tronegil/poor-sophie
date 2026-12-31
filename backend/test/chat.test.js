// Gunnar's chat route over HTTP, with the real Anthropic SDK talking to a fake
// API server and an in-memory stand-in for the pg pool.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.JWT_SECRET = 'test-secret';
process.env.ANTHROPIC_API_KEY = 'test-key';

let saved = [];
const fakePool = {
  async query(sql, p = []) {
    if (sql.includes('FROM boats')) return { rows: [{ user_id: 'u1', name: 'Miss Sophie', type: 'Compromis 888', year: 1987 }] };
    if (sql.includes('FROM wiki_items') || sql.includes('FROM maintenance_logs')) return { rows: [] };
    if (sql.includes('FROM chat_messages')) {
      // Both rows have the same created_at, so only the second sort key can order them
      const [, dir] = sql.match(/ORDER BY created_at (?:ASC|DESC), role (ASC|DESC)/) ?? [];
      const rows = [{ role: 'assistant', content: 'Ahoy.' }, { role: 'user', content: 'Hello' }];
      if (!dir) return { rows: sql.includes('DESC LIMIT') ? rows.reverse() : rows }; // unordered: the wrong way round
      return { rows: dir === 'ASC' ? rows : rows.reverse() };
    }
    if (sql.includes('INSERT INTO chat_messages')) { saved.push(p); return { rows: [] }; }
    throw new Error(`Unexpected query: ${sql}`);
  },
};
require.cache[require.resolve('../src/config/db')] = { exports: fakePool };

let answer; // what the fake API returns next: { status, body }
let sent;   // the last request body it received
const listen = server => new Promise(done => server.listen(0, '127.0.0.1', () => done(`http://127.0.0.1:${server.address().port}`)));

let api, app, ask, list;
test.before(async () => {
  api = http.createServer((req, res) => {
    let raw = '';
    req.on('data', c => { raw += c; });
    req.on('end', () => {
      sent = JSON.parse(raw);
      res.writeHead(answer.status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(answer.body));
    });
  });
  process.env.ANTHROPIC_BASE_URL = await listen(api);

  const express = require('express');
  const jwt = require('jsonwebtoken');
  const web = express();
  web.use(express.json(), require('cookie-parser')());
  web.use('/boats/:boatId/chat', require('../src/routes/chat'));
  app = http.createServer(web);
  const base = await listen(app);
  const cookie = `token=${jwt.sign({ id: 'u1' }, process.env.JWT_SECRET)}`;
  ask = message => fetch(`${base}/boats/b1/chat/messages`, {
    method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ message }),
  });
  list = () => fetch(`${base}/boats/b1/chat/messages`, { headers: { cookie } }).then(res => res.json());
});
test.after(() => { api.close(); app.close(); });
test.beforeEach(() => { saved = []; });

const message = (content, stop_reason = 'end_turn') => ({
  status: 200,
  body: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-sonnet-5-6', content, stop_reason, usage: { input_tokens: 1, output_tokens: 1 } },
});

test('answers with the text that follows the thinking, and saves both sides', async () => {
  answer = message([{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: 'Bleed it first.' }]);
  const res = await ask('How do I start the engine?');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { reply: 'Bleed it first.' });
  assert.deepEqual(saved, [['b1', 'u1', 'How do I start the engine?', 'Bleed it first.']]);
});

test('sends the history oldest first and ends with the new question', async () => {
  answer = message([{ type: 'text', text: 'Aye.' }]);
  await ask('Ready?');
  assert.deepEqual(sent.messages.map(m => `${m.role}: ${m.content}`), ['user: Hello', 'assistant: Ahoy.', 'user: Ready?']);
  assert.equal(sent.model, 'claude-sonnet-5-6');
  assert.equal(sent.max_tokens, 8000); // room for the thinking as well
  // Sonnet 5.6 rejects sampling parameters and most thinking settings
  assert.deepEqual(Object.keys(sent).sort(), ['max_tokens', 'messages', 'model', 'output_config', 'system']);
});

test('lists a question before its answer', async () => {
  assert.deepEqual((await list()).map(m => m.role), ['user', 'assistant']);
});

test('a refusal, or thinking that used up the limit, is an error and is not saved', async () => {
  for (const reply of [
    message([], 'refusal'),
    message([{ type: 'text', text: 'Half an ans' }], 'refusal'),
    message([{ type: 'thinking', thinking: '', signature: 's' }], 'max_tokens'),
  ]) {
    answer = reply;
    assert.equal((await ask('Hi')).status, 502);
  }
  assert.deepEqual(saved, []);
});

test('a retired model (404 from the API) gives 502, not a crash', async () => {
  answer = { status: 404, body: { type: 'error', error: { type: 'not_found_error', message: 'model' } } };
  assert.equal((await ask('Hi')).status, 502);
  assert.deepEqual(saved, []);
});
