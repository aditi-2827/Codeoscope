const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const express = require('express');

test('snippet writes validate every supplied field while preserving code indentation', async t => {
  const writes = [];
  const db = {
    from() { return this; }, eq() { return this; }, select() { return this; },
    insert(row) { writes.push(row); return this; },
    update(row) { writes.push(row); return this; },
    single() { return { data: writes.at(-1) }; },
  };
  // Keep this route test offline. No Supabase project or credentials are used.
  const id = require.resolve('../lib/supabase');
  require.cache[id] = { id, loaded: true, exports: db };
  t.after(() => { delete require.cache[id]; });
  const server = express().use(express.json())
    .use((req, res, next) => { req.user = { id: 'me' }; next(); })
    .use(require('../routes/history')).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  async function send(method, body) {
    const path = method === 'POST' ? '/save' : '/1';
    const response = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    return response.status;
  }
  const code = '  x = 1\n';
  for (const value of [null, 1, [], {}, '  ']) {
    assert.equal(await send('POST', { name: 'new', language: value, code }), 400);
    assert.equal(await send('PATCH', { name: 'updated', code: value }), 400);
    assert.equal(await send('PATCH', { name: value, code }), 400);
  }
  assert.equal(await send('PATCH', {}), 400);
  assert.deepEqual(writes, []);
  assert.equal(await send('POST', { name: ' one ', language: ' python ', code }), 201);
  assert.equal(await send('PATCH', { name: ' two ' }), 200);
  assert.equal(await send('PATCH', { code }), 200);
  assert.deepEqual(writes, [
    { user_id: 'me', name: 'one', language: 'python', code }, { name: 'two' }, { code },
  ]);
});
