import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatCode } from '../frontend/lib/format.ts';

test('preserves whitespace in multiline strings and continued lines', () => {
  for (const [lang, code] of [
    ['python', "x = '''one   \n\tsecond\n\n\n\ntail'''"],
    ['python', 'x = \"\"\"a  \nb\"\"\"'],
    ['java', 'String s = \"\"\"\n    foo   \n    bar\n    \"\"\";'],
    ['javascript', 'const s = `a  \n  b\n`;'],
    ['c', '#define SUM(x) \\\r\n    ((x) + 1)'],
    ['other', '  raw  '],
  ]) assert.equal(formatCode(code, lang), code);
});

test('keeps Python tabs and formats simple brace blocks idempotently', () => {
  assert.equal(formatCode('if x:\n\tpass   ', 'python'), 'if x:\n\tpass\n');
  const result = formatCode('if (x) {\nrun();\n}', 'javascript');
  assert.equal(result, 'if (x) {\n    run();\n}\n');
  assert.equal(formatCode(result, 'javascript'), result);
});
