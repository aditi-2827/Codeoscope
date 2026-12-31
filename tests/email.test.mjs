import { test } from 'node:test';
import assert from 'node:assert/strict';
import backend from '../backend/lib/validators.js';
import { isValidEmailFormat } from '../frontend/lib/authValidation.ts';

for (const [name, check] of [['browser', isValidEmailFormat], ['API', backend.isValidEmailFormat]]) {
  test(name + ' accepts dotted names and tags, rejecting empty dot segments', () => {
    for (const email of ['jane.doe+tag@example.org', 'a@example.org', 'test_1@sub.example.org']) {
      assert.equal(check(email), true, email);
    }
    for (const email of ['.jane@example.org', 'jane.@example.org', 'j..d@example.org', 'a@a..org']) {
      assert.equal(check(email), false, email);
    }
  });
}
