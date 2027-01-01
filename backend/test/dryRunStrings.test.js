const { test } = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const { buildDryRunData } = require('../engines/dryRunEngine');

test('dry run strings escape quotes, tabs, line breaks and backslashes', async t => {
  const text = 'a "quote"\nline\tC:\\docs';
  const trace = [{ line: 1, event: 'return', func: 'f', returnValue: text,
    locals: { text, nested: [text], plain: 'ok', number: 42 } }];
  t.mock.method(axios, 'post', async () => ({
    data: { stdout: '===__CODEOSCOPE_TRACE_START__===' + JSON.stringify(trace) +
      '===__CODEOSCOPE_TRACE_END__===' },
  }));
  const { dryRun: [step] } = await buildDryRunData('return text', 'python');
  assert.equal(JSON.parse(step.variables.text), text);
  assert.deepEqual(JSON.parse(step.variables.nested), [text]);
  assert.equal(step.variables.plain, '"ok"');
  assert.equal(step.variables.number, '42');
  assert.equal(JSON.parse(step.returnValue), text);
  assert.ok(step.explanation.includes(JSON.stringify(text)));
});
