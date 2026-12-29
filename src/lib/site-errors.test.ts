// Run: npx tsx src/lib/site-errors.test.ts
import assert from 'node:assert/strict';
import { browserName, cleanReport, errorKey } from './site-errors';

const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
assert.equal(browserName(chrome), 'Chrome 143 · Windows');
assert.equal(browserName(chrome, true), 'Brave 143 · Windows');
assert.equal(browserName('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1'), 'Safari 18 · iPhone or iPad');
const r = cleanReport({ kind: 'mock', site: 'PTE Studio', message: ' Failed  at https://x.y/z?key=AIzaSecret123&a=1 ', where: '/mocks/full/1?attempt=abc', detail: 'question 5' }, 'u1', chrome, 5)!;
assert.ok(!JSON.stringify(r).includes('Secret') && !JSON.stringify(r).includes('abc'));
assert.equal(r.where, '/mocks/full/1');
assert.equal(cleanReport({ kind: 'ai', message: 'x' }, 'u', '', 1), null, 'a browser cannot write server errors');
assert.equal(cleanReport({ kind: 'mock' }, 'u', '', 1), null);
assert.equal(cleanReport(null, 'u', '', 1), null);
assert.equal(errorKey({ ...r, message: 'bad at 190' }), errorKey({ ...r, message: 'bad at 23' }));
console.log('site-errors ok');
