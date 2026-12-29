// Run: npx tsx src/lib/leo-chat.test.ts
import assert from 'node:assert/strict';
import { aboutStudent, chatContents, cleanReply, formMark, photoType, TRAITS } from './leo-chat';

const words = (n: number) => Array(n).fill('word').join(' ');
const marks = (task: string, content: number) => Object.entries(TRAITS[task].traits).filter(([n]) => n !== 'Form').map(([name, max]) => ({ name, score: name === 'Content' ? content : max + 3, comment: 'c' }));
const reply = (marking: object | null, o = {}) => '```json\n' + JSON.stringify({ seen: 'I seen a chart', reply: 'Hi', marking, ...o }) + '\n```';
const essay = (n: number, content: number) => cleanReply(reply({ task: 'write-essay', answer: words(n), marks: marks('write-essay', content), main: ['a'], missed: ['b'] }))!.marking!;

assert.deepEqual([essay(250, 4).total, essay(250, 4).max], [24, 26], 'scores are cut to their maximum and Form is counted');
assert.equal(essay(150, 4).marks.find(m => m.name === 'Form')!.score, 1);
assert.equal(essay(250, 0).total, 0, 'off topic: nothing for the whole answer');
assert.match(essay(250, 0).why, /Content is 0/);
assert.equal(essay(100, 6).total, 0, 'too short: nothing for the whole answer');
assert.equal(formMark('summarize-written-text', 'One idea is here. Another one is there.')!.score, 0);
assert.equal(formMark('summarize-written-text', 'Trees in the U.S. help cities stay cool.')!.score, 0, 'an abbreviation inside a sentence is the known limit');
assert.equal(formMark('summarize-spoken-text', words(60))!.score, 2);
assert.equal(formMark('summarize-spoken-text', words(60).toUpperCase())!.score, 0);
assert.equal(formMark('describe-image', 'x'), null);

const spoken = { task: 'describe-image', answer: 'I seen a chart', marks: marks('describe-image', 3) };
assert.equal(cleanReply(reply(spoken), 'audio')!.marking!.total, 13);
assert.equal(cleanReply(reply(spoken))!.marking, null, 'a typed answer has no voice to mark');
assert.equal(cleanReply(reply({ ...spoken, marks: [] }), 'audio')!.marking, null, 'missing marks are not guessed');
assert.equal(cleanReply(reply({ task: 'constructor', answer: 'x', marks: [] }), 'audio')!.marking, null);
assert.equal(cleanReply(reply(null))!.seen, '', 'nothing was sent, so nothing was seen');
assert.equal(cleanReply('sorry'), null);
assert.equal(cleanReply(reply(null, { reply: '' })), null);

const now = Date.UTC(2026, 11, 29), about = aboutStudent({ target: 65, exam: now + 10 * 86_400_000, notes: [{ kind: 'grammar', wrong: 'he go', right: 'he goes', why: '', at: 1, task: 't' }], scores: [40, 50].map(score => ({ type: 'swt', score, at: score })), mocks: [{ at: now, results: { overall: 55 } }] }, now);
assert.match(about, /in 10 days/); assert.match(about, /45 \(2 done\)/); assert.match(about, /overall 55/); assert.match(about, /"he go" should be "he goes"/);
const c = chatContents([{ from: 'student', text: '', at: 1, file: 'audio', seen: 'hello' }, { from: 'leo', text: 'Good', at: 1 }], 'And now?');
assert.deepEqual(c.map(x => x.role), ['user', 'model', 'user']); assert.match(JSON.stringify(c[0]), /recording\. It said: hello/);
const two = chatContents([{ from: 'student', text: '', at: 1, file: 'both', seen: 'Photo: x' }], '', [{ mimeType: 'image/png', data: 'P' }, { mimeType: 'audio/webm', data: 'A' }]);
assert.match(JSON.stringify(two[0]), /a photo and a recording\. It said: Photo: x/); assert.equal(two[1].parts.length, 3, 'the photo and the recording go together');
assert.equal(cleanReply(reply(spoken), 'both')!.marking!.total, 13, 'a recording with its photo can be marked'); assert.equal(cleanReply(reply(spoken), 'photo')!.marking, null);
assert.equal(photoType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg'); assert.equal(photoType(new Uint8Array([60, 104, 116, 109])), null);
console.log('leo-chat ok');
