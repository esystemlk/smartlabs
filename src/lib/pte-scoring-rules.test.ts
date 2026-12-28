// Self-check for code-side PTE score rules. Run: npx tsx src/lib/pte-scoring-rules.test.ts
import assert from 'node:assert/strict';
import { countWords, finalSpeaking, pteEssayForm, speakingOverall } from './pte-scoring-rules';

assert.equal(countWords('  one two\n\nthree  '), 3);
assert.equal(countWords(''), 0);
for (const [w, f] of [[119, 0], [120, 1], [199, 1], [200, 2], [300, 2], [301, 1], [380, 1], [381, 0]] as const) assert.equal(pteEssayForm(w), f, `words=${w}`);

// AI said 65 but sub-scores average 53 → code wins
assert.equal(speakingOverall('describe-image', { content: 45, fluency: 60, pronunciation: 55 }), 53);
assert.equal(speakingOverall('read-aloud', { content: 90, fluency: 40, pronunciation: 50 }), 45);
assert.equal(speakingOverall('answer-short-question', { content: 0, fluency: 80, pronunciation: 80 }), 10);
assert.equal(speakingOverall('retell-lecture', { fluency: 90, pronunciation: 90 }), 90);

// Describe Image: a real title-only answer (10 words) used to get 64
const say = (n: number) => Array(n).fill('word').join(' ');
const di = (n: number, content: number, fluency: number, pronunciation: number) => finalSpeaking('describe-image', { transcript: say(n), content, fluency, pronunciation, contentFeedback: undefined as string | undefined });
assert.equal(di(10, 45, 72, 75).overall, 35);
assert.match(di(10, 45, 72, 75).contentFeedback!, /about 10 words/);
assert.equal(di(0, 0, 0, 0).overall, 10);
assert.equal(di(70, 20, 85, 85).overall, 35); // long, but only the title repeated
assert.equal(di(30, 80, 80, 80).content, 60);
assert.equal(di(70, 85, 75, 74).overall, 78); // a full answer keeps its mark
assert.equal(di(70, 85, 75, 74).contentFeedback, undefined);
assert.equal(finalSpeaking('repeat-sentence', { transcript: say(9), content: 90, fluency: 80, pronunciation: 85 }).overall, 85); // other tasks unchanged
console.log('pte-scoring-rules ok');
