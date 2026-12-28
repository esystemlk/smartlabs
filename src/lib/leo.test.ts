// Run: npx tsx src/lib/leo.test.ts
import assert from 'node:assert/strict';
import { addNotes, cleanAsk, cleanReview, leoDay, LEO_NOTES, type LeoFix } from './leo';

const fix = (kind: string, wrong: string, right: string) => ({ kind, wrong, right, why: 'rule' });
const drill = { question: 'q', options: ['a', 'b', 'c'], answer: 1, why: 'w' };
const reply = (o: object) => '```json\n' + JSON.stringify({ message: 'Hi', good: '', better: '', tip: '', drills: [drill], fixes: [], ...o }) + '\n```';
const answer = 'He go to school, and peoples like it.';

// Made-up quotes, unknown kinds and fixes that change nothing are dropped.
const r = cleanReview(reply({ fixes: [fix('grammar', 'He go', 'He goes'), fix('grammar', 'She have', 'She has'), fix('vocabulary', 'peoples', 'people'), fix('magic', 'He go', 'x'), fix('spelling', 'like', 'like'), fix('content', 'No example', 'Add one')] }), answer)!;
assert.deepEqual(r.fixes.map(f => f.wrong), ['He go', 'peoples', 'No example']);
// "he" inside "the" is not a quote.
assert.equal(cleanReview(reply({ fixes: [fix('grammar', 'choo', 'x')] }), answer)!.fixes.length, 0);
// Exercises need three different options and a real answer.
assert.equal(cleanReview(reply({ drills: [drill, { ...drill, answer: 3 }, { ...drill, options: ['a', 'a', 'b'] }, { ...drill, options: ['a'] }] }), answer)!.drills.length, 1);
assert.equal(cleanReview('sorry', answer), null);
assert.equal(cleanReview(reply({ message: '' }), answer), null);

const f = (n: number): LeoFix => ({ kind: 'grammar', wrong: `w${n}`, right: `r${n}`, why: '' });
const old = Array.from({ length: LEO_NOTES }, (_, i) => ({ ...f(i), at: 1, task: 't' }));
const notes = addNotes(old, [f(5), f(99)], 'essay', 2);
assert.equal(notes.length, LEO_NOTES);
assert.deepEqual(notes.slice(0, 3).map(n => n.wrong), ['w5', 'w99', 'w0']);
assert.equal(notes.filter(n => n.wrong === 'w5').length, 1);

assert.equal(cleanAsk({ task: 'write-essay', title: 'Write Essay', answer: '  ' }), null);
assert.equal(cleanAsk({ task: 'write-essay', title: 'Write Essay', answer: 'x'.repeat(9000) })!.answer.length, 5000);
assert.equal(leoDay(Date.UTC(2026, 11, 28, 18, 30)), '2026-12-29');
console.log('leo ok');
