import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteSnippet } from '../frontend/lib/deleteSnippet.ts';

test('deletion awaits success and sends the current session token', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/history/a%2Fb');
    assert.equal(options.method, 'DELETE');
    assert.equal(options.headers.Authorization, 'Bearer test');
    return new Response(null, { status: 204 });
  });
  await deleteSnippet('', 'a/b', 'test');
});

test('failed deletion rejects on HTTP and network errors', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 403 }));
  await assert.rejects(deleteSnippet('', 'id', 'test'), /Could not delete/);
  mock.mock.mockImplementation(async () => { throw new Error('offline'); });
  await assert.rejects(deleteSnippet('', 'id', 'test'), /offline/);
});
