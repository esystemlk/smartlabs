// Run: node --test src/lib/appUpdate.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { updateNeeded } from './appUpdate.ts';

test('only older versions are asked to update', () => {
  assert.equal(updateNeeded({}, '1.2.0'), null);
  assert.equal(updateNeeded({ latestVersion: '', minVersion: '' }, '1.2.0'), null);
  assert.equal(updateNeeded({ latestVersion: '1.2.0', minVersion: '1.2.0' }, '1.2.0'), null);
  assert.equal(updateNeeded({ latestVersion: '1.2.0', minVersion: '1.2.0' }, '1.3.0'), null);
  assert.equal(updateNeeded({ latestVersion: '1.2.1' }, '1.2.0'), 'optional');
  assert.equal(updateNeeded({ latestVersion: '1.10.0' }, '1.9.0'), 'optional');
  assert.equal(updateNeeded({ latestVersion: '1.3.0', minVersion: '1.1.0' }, '1.2.0'), 'optional');
  assert.equal(updateNeeded({ latestVersion: '2.0.0', minVersion: '2.0.0' }, '1.9.9'), 'required');
});
