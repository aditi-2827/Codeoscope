const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const axios = require('axios');
const router = require('../routes/execute');

test('execution metrics distinguish zero from unavailable measurements', async t => {
  const app = express().use(express.json()).use(router);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await require('node:events').once(server, 'listening');
  for (const [metrics, time, memory] of [
    [{ time: 0, memory: 0 }, '0 secs', '0.00 MiB'],
    [{ time: '0.123', memory: 1536 }, '0.123 secs', '1.50 MiB'],
    [{ time: null }, '—', '—'],
  ]) {
    const post = t.mock.method(axios, 'post', async () => ({
      data: { ...metrics, status: { id: 3 }, stdout: 'ok' },
    }));
    const response = await fetch('http://127.0.0.1:' + server.address().port, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'python', code: 'print("ok")' }),
    });
    post.mock.restore();
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.time, time);
    assert.equal(data.memory, memory);
    assert.equal(data.stdout, 'ok');
  }
});
