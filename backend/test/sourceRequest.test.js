const { test } = require('node:test');
const assert = require('node:assert/strict');
const validate = require('../lib/sourceRequest');

function check(body) {
  let status;
  const response = {
    status(value) { status = value; return this; },
    json(data) { assert.ok(data.error); },
  };
  validate({ body }, response, () => { status = 200; });
  return status;
}

test('normalizes the language without editing source or stdin', () => {
  const body = { language: ' Python ', code: '    print(1)  ', stdin: '  ' };
  assert.equal(check(body), 200);
  assert.deepEqual(body, { language: 'python', code: '    print(1)  ', stdin: '  ' });
});

test('rejects malformed requests before invoking an engine', () => {
  for (const body of [undefined, {}, { language: 5, code: 'x' },
    { language: 'c', code: [] }, { language: 'java', code: '   ' },
    { language: 'javascript', code: 'x', stdin: {} }, { language: 'unknown', code: 'x' }]) {
    assert.equal(check(body), 400);
  }
});

test('accepts exactly 10,000 characters and rejects longer snippets', () => {
  const code = 'x'.repeat(10000);
  assert.equal(check({ language: 'c', code }), 200);
  assert.equal(check({ language: 'c', code: code + 'x' }), 413);
});
