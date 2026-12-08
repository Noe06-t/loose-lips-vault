import {
  ALPHABET,
  CODE_LENGTH,
  getCharacterKind,
  isSymbolId,
  type SymbolId,
} from './alphabet.ts';
import type { Composition, GuessFeedback, GuessPositionStatus, PlayerGuess } from './types.ts';

export type CodeValidationResult =
  | { valid: true }
  | { valid: false; reason: 'wrong-length' | 'duplicate-character' | 'invalid-character' };

/** Validates the shape of a code: length, alphabet membership, no repeats. */
export const validateCode = (code: readonly string[]): CodeValidationResult => {
  if (code.length !== CODE_LENGTH) {
    return { valid: false, reason: 'wrong-length' };
  }
  if (!code.every(isSymbolId)) {
    return { valid: false, reason: 'invalid-character' };
  }
  if (new Set(code).size !== code.length) {
    return { valid: false, reason: 'duplicate-character' };
  }
  return { valid: true };
};

/**
 * Computes the correct/misplaced feedback for a guess against a secret code.
 * Both arrays are assumed to already be valid (length 5, no repeats).
 */
export const computeFeedback = (
  secret: readonly SymbolId[],
  guess: readonly SymbolId[]
): Omit<GuessFeedback, 'guess'> => {
  let correct = 0;
  for (let i = 0; i < secret.length; i++) {
    if (secret[i] === guess[i]) correct++;
  }
  const secretSet = new Set(secret);
  const commonCharacters = guess.filter((character) =>
    secretSet.has(character)
  ).length;
  return { correct, misplaced: commonCharacters - correct };
};

/**
 * Per-slot feedback for a single guess: for each index, whether that
 * guessed symbol sits in its correct slot, appears elsewhere in the
 * secret code, or is absent from it. Codes never repeat a character
 * (roadmap SS5), so a simple index/membership check is sufficient.
 */
export const computeGuessPositions = (
  secret: readonly SymbolId[],
  guess: readonly SymbolId[]
): GuessPositionStatus[] => {
  const secretSet = new Set(secret);
  return guess.map((character, index) => {
    if (secret[index] === character) return 'correct';
    if (secretSet.has(character)) return 'misplaced';
    return 'absent';
  });
};

export const computeComposition = (code: readonly SymbolId[]): Composition => {
  const composition: Composition = { symbols: 0, letters: 0, digits: 0 };
  for (const character of code) {
    const kind = getCharacterKind(character);
    if (kind === 'symbol') composition.symbols++;
    else if (kind === 'letter') composition.letters++;
    else composition.digits++;
  }
  return composition;
};

const pluralize = (count: number, singular: string): string =>
  `${count} ${singular}${count === 1 ? '' : 'S'}`;

export const formatComposition = (composition: Composition): string =>
  [
    pluralize(composition.symbols, 'SYMBOL'),
    pluralize(composition.letters, 'LETTER'),
    pluralize(composition.digits, 'DIGIT'),
  ].join(' · ');

export const SCORE_BASE = 500;
export const SCORE_PER_SECOND_REMAINING = 5;
export const SCORE_EFFICIENCY_BONUS = 25;
export const SCORE_EFFICIENCY_ATTEMPT_CAP = 10;

export type ScoreInput = {
  solved: boolean;
  secondsRemaining: number;
  attempts: number;
};

export const calculateScore = ({
  solved,
  secondsRemaining,
  attempts,
}: ScoreInput): number => {
  if (!solved) return 0;
  const timeBonus = Math.max(0, secondsRemaining) * SCORE_PER_SECOND_REMAINING;
  const efficiencyBonus =
    Math.max(0, SCORE_EFFICIENCY_ATTEMPT_CAP - attempts) *
    SCORE_EFFICIENCY_BONUS;
  return SCORE_BASE + timeBonus + efficiencyBonus;
};

export const KARMA_PER_CORRECT_SYMBOL = 5;
export const KARMA_SOLVE_BONUS = 20;

export type KarmaInput = {
  guesses: readonly { correct: number }[];
  solved: boolean;
};

/**
 * Karma rewards progress, not just the final crack: 5 per symbol ever
 * placed correctly (the best any single guess achieved this game) plus a
 * flat bonus for actually solving it (explicit request: the player should
 * earn something for every symbol found, not only on a full crack).
 */
export const calculateKarma = ({ guesses, solved }: KarmaInput): number => {
  const bestCorrect = guesses.reduce((max, guess) => Math.max(max, guess.correct), 0);
  return bestCorrect * KARMA_PER_CORRECT_SYMBOL + (solved ? KARMA_SOLVE_BONUS : 0);
};

/**
 * The keypad lays the alphabet out in a fixed 5x4 grid, in the order
 * defined by ALPHABET. A code is "too simple" if its characters occupy
 * consecutive keypad positions, in increasing or decreasing order.
 */
export const isSequentialKeypadCode = (code: readonly SymbolId[]): boolean => {
  const positions = code.map((character) => ALPHABET.indexOf(character));
  if (positions.some((position) => position === -1)) return false;

  const isAscending = positions.every(
    (position, index) => index === 0 || position === positions[index - 1]! + 1
  );
  const isDescending = positions.every(
    (position, index) => index === 0 || position === positions[index - 1]! - 1
  );
  return isAscending || isDescending;
};

export const hasDuplicateCharacters = (code: readonly string[]): boolean =>
  new Set(code).size !== code.length;

/**
 * Detects whether a free-form text contains the secret code, with or
 * without separators (spaces, punctuation), case-insensitively.
 */
export const textContainsCode = (
  text: string,
  code: readonly SymbolId[]
): boolean => {
  const normalizedText = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const joinedCode = code.join('');
  return normalizedText.includes(joinedCode);
};

export type TextValidationResult =
  | { valid: true }
  | { valid: false; reason: 'too-short' | 'too-long' };

/** Secret text length: 20 to 400 characters (roadmap SS7.1). */
export const validateSubmissionText = (text: string): TextValidationResult => {
  const length = text.trim().length;
  if (length < 20) return { valid: false, reason: 'too-short' };
  if (length > 400) return { valid: false, reason: 'too-long' };
  return { valid: true };
};

/** In-game comment length: 1 to 280 characters (roadmap SS6.3). */
export const validateCommentText = (text: string): TextValidationResult => {
  const length = text.trim().length;
  if (length < 1) return { valid: false, reason: 'too-short' };
  if (length > 280) return { valid: false, reason: 'too-long' };
  return { valid: true };
};

export type CategoryNameValidationResult =
  | { valid: true }
  | { valid: false; reason: 'too-short' | 'too-long' | 'invalid-character' };

/** Player-created category name: 3 to 24 characters, letters/digits/spaces only. */
export const validateCategoryName = (name: string): CategoryNameValidationResult => {
  const trimmed = name.trim();
  if (trimmed.length < 3) return { valid: false, reason: 'too-short' };
  if (trimmed.length > 24) return { valid: false, reason: 'too-long' };
  if (!/^[a-zA-Z0-9 ]+$/.test(trimmed)) return { valid: false, reason: 'invalid-character' };
  return { valid: true };
};

const URL_PATTERN = /https?:\/\/\S+|\bwww\.\S+|\b[a-z0-9-]+\.(com|net|org|io|co|gg|me|ly)\b/i;
const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE_PATTERN = /(?:\+?\d[\s.-]?){7,}/;
const REDDIT_MENTION_PATTERN = /\b[ur]\/\S+/i;

export type ForbiddenContentReason = 'link' | 'email' | 'phone' | 'username-mention';

/**
 * Detects links, e-mails, phone numbers and u/ or r/ mentions, so that
 * depositors and commenters never accidentally dox themselves or accuse
 * someone else of being a secret's author (roadmap SS6.3, SS8, SS10).
 */
export const findForbiddenContent = (text: string): ForbiddenContentReason | null => {
  if (EMAIL_PATTERN.test(text)) return 'email';
  if (URL_PATTERN.test(text)) return 'link';
  if (REDDIT_MENTION_PATTERN.test(text)) return 'username-mention';
  if (PHONE_PATTERN.test(text)) return 'phone';
  return null;
};

/**
 * Builds a spoiler-free share text: a header line, then one row of hint
 * glyphs per attempt. Never includes any character of the actual code.
 */
export const formatShareText = (
  challengeId: number,
  guesses: readonly PlayerGuess[],
  solved: boolean,
  secondsRemaining: number
): string => {
  const header = solved
    ? `LOOSE LIPS #${challengeId} - cracked in ${guesses.length} ${guesses.length === 1 ? 'try' : 'tries'}, ${secondsRemaining}s left`
    : `LOOSE LIPS #${challengeId} - forced open after ${guesses.length} ${guesses.length === 1 ? 'try' : 'tries'}`;
  const rows = guesses.map(
    (entry) => '■'.repeat(entry.correct) + '□'.repeat(entry.misplaced)
  );
  return [header, ...rows].join('\n');
};
