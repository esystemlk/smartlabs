// Self-check for code-side PTE score rules. Run: npx tsx src/lib/pte-scoring-rules.test.ts
import assert from 'node:assert/strict';
import { countWords, pteEssayForm, speakingOverall } from './pte-scoring-rules';

assert.equal(countWords('  one two\n\nthree  '), 3);
assert.equal(countWords(''), 0);
for (const [w, f] of [[119, 0], [120, 1], [199, 1], [200, 2], [300, 2], [301, 1], [380, 1], [381, 0]] as const) assert.equal(pteEssayForm(w), f, `words=${w}`);

// AI said 65 but sub-scores average 53 → code wins
assert.equal(speakingOverall('describe-image', { content: 45, fluency: 60, pronunciation: 55 }), 53);
assert.equal(speakingOverall('read-aloud', { content: 90, fluency: 40, pronunciation: 50 }), 45);
assert.equal(speakingOverall('answer-short-question', { content: 0, fluency: 80, pronunciation: 80 }), 10);
assert.equal(speakingOverall('retell-lecture', { fluency: 90, pronunciation: 90 }), 90);
console.log('pte-scoring-rules ok');
