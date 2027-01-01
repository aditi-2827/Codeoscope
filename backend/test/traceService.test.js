const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const express = require('express');
const axios = require('axios');

for (const route of ['dryrun', 'visualize']) {
  test(route + ' distinguishes service outages, timeouts and successful traces', async t => {
    const server = express().use(express.json()).use(require('../routes/' + route))
      .listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');
    let failure;
    t.mock.method(axios, 'post', async () => {
      if (failure) throw Object.assign(new Error('service error'), { code: failure });
      return { data: { stdout: '===__CODEOSCOPE_TRACE_START__===[{"line":1}]===__CODEOSCOPE_TRACE_END__===' } };
    });
    for (const [code, expected] of [['ECONNREFUSED', 503], ['ECONNABORTED', 504], [null, 200]]) {
      failure = code;
      const response = await fetch('http://127.0.0.1:' + server.address().port, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: 'python', code: 'x = 1' }),
      });
      assert.equal(response.status, expected);
      const body = await response.json();
      if (expected === 503) assert.match(body.error, /Judge0/);
      if (expected === 200) assert.equal((body.steps || body.dryRun).length, 1);
    }
  });
}
