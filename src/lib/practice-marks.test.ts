import assert from 'node:assert/strict';
import { markBlanks, markChoices, markOrder, wrongWords } from './practice-marks';

assert.deepEqual(markChoices(['a', 'b'], ['a', 'c']), { got: 0, of: 2 }, 'a wrong choice takes a mark away');
assert.deepEqual(markChoices(['x'], ['a']), { got: 0, of: 1 }, 'never below zero');
assert.deepEqual(markBlanks([' Cat', ''], ['cat', 'dog']), { got: 1, of: 2 }, 'an empty gap only loses its own mark');
assert.deepEqual(markOrder(['b', 'c', 'a'], ['a', 'b', 'c']), { got: 1, of: 2 }, 'neighbouring pairs count');
assert.deepEqual(wrongWords(['the', 'cat', 'saw', 'the'], ['the'], 'a cat saw the'), [0], 'the same word can be wrong in one place and right in another');
console.log('practice marks ok');
