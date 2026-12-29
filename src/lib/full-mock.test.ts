// Run: npx tsx src/lib/full-mock.test.ts
import assert from 'node:assert/strict';
import { FULL_TASKS, questionTime } from './full-mock';

const times = [{ count: 2, part: 0, prepare: 25, respond: 40 }, { count: 1, part: 0, prepare: 0, respond: 1200 }, { count: 4, part: 1, prepare: 0, respond: 0 }];
assert.deepEqual(questionTime({ current: 2, partEndsAt: 9e6, questionStartedAt: 0, questionEndsAt: 1200000 }, times, 60000), { shared: false, total: 1200000, left: 1140000 }); // essay: its own 20 minutes
assert.deepEqual(questionTime({ current: 3, partEndsAt: 400000, questionStartedAt: 0, questionEndsAt: 400000 }, times, 30000), { shared: true, total: 100000, left: 70000 }); // reading: 4 share the section
assert.equal(questionTime({ current: 6, partEndsAt: 400000, questionStartedAt: 350000, questionEndsAt: 400000 }, times, 360000)!.left, 40000); // the last one gets all that is left
assert.equal(questionTime({ current: 7, partEndsAt: 1, questionStartedAt: 0, questionEndsAt: 1 }, times, 0), null);
assert.deepEqual(FULL_TASKS.filter(t => t.look).map(t => [t.type, t.look]), [['retell-lecture', 3], ['listening-mcq-multiple', 3], ['listening-fill-blanks', 3], ['listening-mcq-single', 3], ['highlight-incorrect-words', 3]]);
console.log('full-mock ok');
