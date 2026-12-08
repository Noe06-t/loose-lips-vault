import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateScore,
  computeComposition,
  computeFeedback,
  computeGuessPositions,
  findForbiddenContent,
  formatComposition,
  formatShareText,
  hasDuplicateCharacters,
  isSequentialKeypadCode,
  textContainsCode,
  validateCategoryName,
  validateCode,
  validateCommentText,
  validateSubmissionText,
} from './rules.ts';
import type { SymbolId } from './alphabet.ts';
import type { PlayerGuess } from './types.ts';

test('validateCode accepts a well-formed code', () => {
  const result = validateCode(['KEY', 'A', 'C', '2', '3']);
  assert.deepEqual(result, { valid: true });
});

test('validateCode rejects wrong length', () => {
  assert.deepEqual(validateCode(['KEY', 'A', 'C', '2']), {
    valid: false,
    reason: 'wrong-length',
  });
  assert.deepEqual(validateCode(['KEY', 'A', 'C', '2', '3', 'M']), {
    valid: false,
    reason: 'wrong-length',
  });
});

test('validateCode rejects duplicate characters', () => {
  assert.deepEqual(validateCode(['KEY', 'A', 'C', '2', 'A']), {
    valid: false,
    reason: 'duplicate-character',
  });
});

test('validateCode rejects characters outside the alphabet', () => {
  assert.deepEqual(validateCode(['KEY', 'A', 'C', '2', 'Z']), {
    valid: false,
    reason: 'invalid-character',
  });
  assert.deepEqual(validateCode(['key', 'A', 'C', '2', '3']), {
    valid: false,
    reason: 'invalid-character',
  });
});

test('computeFeedback counts correct and misplaced characters', () => {
  const secret: SymbolId[] = ['C', 'A', 'KEY', '8', '7'];
  const guess: SymbolId[] = ['C', 'A', 'KEY', '8', '7'];
  assert.deepEqual(computeFeedback(secret, guess), { correct: 5, misplaced: 0 });
});

test('computeFeedback: no overlap at all', () => {
  const secret: SymbolId[] = ['C', 'A', 'KEY', '8', '7'];
  const guess: SymbolId[] = ['D', 'F', 'MOON', '2', '3'];
  assert.deepEqual(computeFeedback(secret, guess), { correct: 0, misplaced: 0 });
});

test('computeFeedback: fully misplaced (a rotation)', () => {
  const secret: SymbolId[] = ['C', 'A', 'KEY', '8', '7'];
  const guess: SymbolId[] = ['A', 'KEY', 'C', '7', '8'];
  assert.deepEqual(computeFeedback(secret, guess), { correct: 0, misplaced: 5 });
});

test('computeFeedback: mix of correct and misplaced', () => {
  const secret: SymbolId[] = ['C', 'A', 'KEY', '8', '7'];
  const guess: SymbolId[] = ['C', 'KEY', 'A', '8', 'M'];
  assert.deepEqual(computeFeedback(secret, guess), { correct: 2, misplaced: 2 });
});

test('computeFeedback: characters absent from secret are ignored', () => {
  const secret: SymbolId[] = ['C', 'A', 'KEY', '8', '7'];
  const guess: SymbolId[] = ['D', 'F', 'MOON', '2', '7'];
  assert.deepEqual(computeFeedback(secret, guess), { correct: 1, misplaced: 0 });
});

test('computeGuessPositions: all correct', () => {
  const secret: SymbolId[] = ['C', 'A', 'KEY', '8', '7'];
  const guess: SymbolId[] = ['C', 'A', 'KEY', '8', '7'];
  assert.deepEqual(computeGuessPositions(secret, guess), [
    'correct',
    'correct',
    'correct',
    'correct',
    'correct',
  ]);
});

test('computeGuessPositions: all absent', () => {
  const secret: SymbolId[] = ['C', 'A', 'KEY', '8', '7'];
  const guess: SymbolId[] = ['D', 'F', 'MOON', '2', '3'];
  assert.deepEqual(computeGuessPositions(secret, guess), [
    'absent',
    'absent',
    'absent',
    'absent',
    'absent',
  ]);
});

test('computeGuessPositions: a full rotation is misplaced everywhere', () => {
  const secret: SymbolId[] = ['C', 'A', 'KEY', '8', '7'];
  const guess: SymbolId[] = ['A', 'KEY', 'C', '7', '8'];
  assert.deepEqual(computeGuessPositions(secret, guess), [
    'misplaced',
    'misplaced',
    'misplaced',
    'misplaced',
    'misplaced',
  ]);
});

test('computeGuessPositions: mix of correct, misplaced and absent', () => {
  const secret: SymbolId[] = ['C', 'A', 'KEY', '8', '7'];
  const guess: SymbolId[] = ['C', 'KEY', 'A', '8', 'M'];
  assert.deepEqual(computeGuessPositions(secret, guess), [
    'correct',
    'misplaced',
    'misplaced',
    'correct',
    'absent',
  ]);
});

test('computeComposition counts each character kind', () => {
  assert.deepEqual(computeComposition(['C', 'A', 'KEY', '8', '7']), {
    symbols: 1,
    letters: 2,
    digits: 2,
  });
  assert.deepEqual(computeComposition(['KEY', 'FLAME', 'MOON', 'MASK', 'GEM']), {
    symbols: 5,
    letters: 0,
    digits: 0,
  });
});

test('formatComposition renders the expected hint string', () => {
  assert.equal(
    formatComposition({ symbols: 2, letters: 2, digits: 1 }),
    '2 SYMBOLS · 2 LETTERS · 1 DIGIT'
  );
});

test('formatComposition uses singular forms for a count of one', () => {
  assert.equal(
    formatComposition({ symbols: 1, letters: 1, digits: 1 }),
    '1 SYMBOL · 1 LETTER · 1 DIGIT'
  );
});

test('calculateScore returns 0 when not solved', () => {
  assert.equal(calculateScore({ solved: false, secondsRemaining: 80, attempts: 1 }), 0);
});

test('calculateScore rewards remaining time and fewer attempts', () => {
  assert.equal(
    calculateScore({ solved: true, secondsRemaining: 0, attempts: 10 }),
    500
  );
  assert.equal(
    calculateScore({ solved: true, secondsRemaining: 38, attempts: 4 }),
    500 + 38 * 5 + 6 * 25
  );
  assert.equal(
    calculateScore({ solved: true, secondsRemaining: 90, attempts: 1 }),
    500 + 90 * 5 + 9 * 25
  );
});

test('calculateScore never applies a negative efficiency bonus', () => {
  assert.equal(
    calculateScore({ solved: true, secondsRemaining: 10, attempts: 25 }),
    500 + 10 * 5
  );
});

test('hasDuplicateCharacters detects repeats', () => {
  assert.equal(hasDuplicateCharacters(['A', 'C', 'A']), true);
  assert.equal(hasDuplicateCharacters(['A', 'C', 'D']), false);
});

test('isSequentialKeypadCode flags ascending runs on the keypad', () => {
  assert.equal(
    isSequentialKeypadCode(['KEY', 'FLAME', 'MOON', 'MASK', 'GEM']),
    true
  );
});

test('isSequentialKeypadCode flags descending runs on the keypad', () => {
  assert.equal(
    isSequentialKeypadCode(['GEM', 'MASK', 'MOON', 'FLAME', 'KEY']),
    true
  );
});

test('isSequentialKeypadCode accepts non-sequential codes', () => {
  assert.equal(isSequentialKeypadCode(['C', 'A', 'KEY', '8', '7']), false);
});

test('textContainsCode detects the bare code', () => {
  const code: SymbolId[] = ['C', 'A', 'KEY', '8', '7'];
  assert.equal(textContainsCode('the code is CAKEY87', code), true);
});

test('textContainsCode detects the code across separators', () => {
  const code: SymbolId[] = ['C', 'A', 'KEY', '8', '7'];
  assert.equal(textContainsCode('C A-KEY,8 7 was the combo', code), true);
});

test('textContainsCode ignores unrelated text', () => {
  const code: SymbolId[] = ['C', 'A', 'KEY', '8', '7'];
  assert.equal(textContainsCode('nothing to see here', code), false);
});

test('formatShareText renders a spoiler-free victory recap', () => {
  const guesses: PlayerGuess[] = [
    { guess: ['A', 'C', 'D', 'F', 'K'], correct: 1, misplaced: 2 },
    { guess: ['A', 'C', 'D', 'F', 'K'], correct: 2, misplaced: 1 },
    { guess: ['A', 'C', 'D', 'F', 'K'], correct: 3, misplaced: 2 },
    { guess: ['A', 'C', 'D', 'F', 'K'], correct: 5, misplaced: 0 },
  ];
  const text = formatShareText(42, guesses, true, 38);
  assert.equal(
    text,
    [
      'LOOSE LIPS #42 - cracked in 4 tries, 38s left',
      '■□□',
      '■■□',
      '■■■□□',
      '■■■■■',
    ].join('\n')
  );
});

test('formatShareText renders a forced-open recap without the header\'s time', () => {
  const guesses: PlayerGuess[] = [
    { guess: ['A', 'C', 'D', 'F', 'K'], correct: 0, misplaced: 0 },
  ];
  const text = formatShareText(7, guesses, false, 0);
  assert.equal(text, 'LOOSE LIPS #7 - forced open after 1 try\n');
});

test('formatShareText never includes any character of the guesses', () => {
  const guesses: PlayerGuess[] = [
    { guess: ['ROCKET', 'CROWN', 'M', '9', '2'], correct: 2, misplaced: 1 },
  ];
  const text = formatShareText(1, guesses, true, 10);
  for (const character of ['ROCKET', 'CROWN', 'M', '9', '2']) {
    assert.equal(text.includes(character), false);
  }
});

test('validateSubmissionText enforces a 20-400 character range', () => {
  assert.deepEqual(validateSubmissionText('too short'), {
    valid: false,
    reason: 'too-short',
  });
  assert.deepEqual(validateSubmissionText('x'.repeat(401)), {
    valid: false,
    reason: 'too-long',
  });
  assert.deepEqual(validateSubmissionText('x'.repeat(20)), { valid: true });
});

test('validateCommentText enforces a 1-280 character range', () => {
  assert.deepEqual(validateCommentText(''), { valid: false, reason: 'too-short' });
  assert.deepEqual(validateCommentText('x'.repeat(281)), {
    valid: false,
    reason: 'too-long',
  });
  assert.deepEqual(validateCommentText('Say something'), { valid: true });
});

test('validateCategoryName accepts letters, digits and spaces within range', () => {
  assert.deepEqual(validateCategoryName('Hot Take 2'), { valid: true });
  assert.deepEqual(validateCategoryName('Hi'), { valid: false, reason: 'too-short' });
  assert.deepEqual(validateCategoryName('x'.repeat(25)), {
    valid: false,
    reason: 'too-long',
  });
  assert.deepEqual(validateCategoryName('Red Flag!'), {
    valid: false,
    reason: 'invalid-character',
  });
});

test('findForbiddenContent detects links', () => {
  assert.equal(findForbiddenContent('check https://example.com/x'), 'link');
  assert.equal(findForbiddenContent('go to example.com now'), 'link');
});

test('findForbiddenContent detects emails', () => {
  assert.equal(findForbiddenContent('reach me at test@example.com'), 'email');
});

test('findForbiddenContent detects u/ and r/ mentions', () => {
  assert.equal(findForbiddenContent('it was u/someone I swear'), 'username-mention');
  assert.equal(findForbiddenContent('posted in r/funny'), 'username-mention');
});

test('findForbiddenContent detects phone-like digit runs', () => {
  assert.equal(findForbiddenContent('call 555-123-4567 anytime'), 'phone');
});

test('findForbiddenContent accepts clean text', () => {
  assert.equal(findForbiddenContent('I ate the last slice of cake and blamed my brother'), null);
});
