import { redis } from '@devvit/web/server';
import { calculateKarma, computeFeedback, computeGuessPositions, calculateScore, validateCode } from '../shared/rules.ts';
import type { GuessPositionStatus, GuessWithPositions, PlayerResult } from '../shared/types.ts';
import type { SymbolId } from '../shared/alphabet.ts';
import { getCurrentChallenge, type DailyChallengeRecord } from './challenge.ts';
import { recordGameFinish } from './stats.ts';
import { isSecretHidden } from './moderation.ts';

const HIDDEN_SECRET_TEXT = 'This secret is under review by moderators.';

/** Extra time allowed on top of the nominal duration to absorb network latency. */
const TIMER_TOLERANCE_SECONDS = 2;

const resultKey = (challengeId: number, playerId: string): string =>
  `result:${challengeId}:${playerId}`;

const serializeResult = (result: PlayerResult): string => JSON.stringify(result);
const deserializeResult = (raw: string): PlayerResult => JSON.parse(raw) as PlayerResult;

export type PuzzleInitPayload = {
  challengeId: number;
  composition: DailyChallengeRecord['composition'];
  duration: number;
  startedAt: number;
  secondsRemaining: number;
  guesses: GuessWithPositions[];
  solved: boolean;
  finished: boolean;
  score: number;
  attemptNumber: number;
  secretCombination: SymbolId[] | null;
  secretText: string | null;
  categoryId: string | null;
  categoryDayTitle: string | null;
};

const toPayload = async (
  challenge: DailyChallengeRecord,
  result: PlayerResult,
  secondsRemaining: number
): Promise<PuzzleInitPayload> => {
  const finished = result.finishedAt !== null;
  // Gated on `solved`, not merely `finished`: running out of time without
  // cracking the code must never reveal today's secret (explicit request),
  // only actually solving it does.
  const hidden = result.solved && (await isSecretHidden(challenge.id));
  const guesses: GuessWithPositions[] = result.guesses.map((entry) => ({
    ...entry,
    positions: computeGuessPositions(challenge.secretCombination, entry.guess),
  }));
  return {
    challengeId: challenge.id,
    composition: challenge.composition,
    duration: challenge.duration,
    startedAt: result.startedAt,
    secondsRemaining,
    guesses,
    solved: result.solved,
    finished,
    score: result.score,
    attemptNumber: result.attempt,
    secretCombination: result.solved ? challenge.secretCombination : null,
    secretText: result.solved ? (hidden ? HIDDEN_SECRET_TEXT : challenge.secretText) : null,
    categoryId: result.solved ? challenge.categoryId : null,
    categoryDayTitle: result.solved ? challenge.categoryDayTitle : null,
  };
};

/**
 * If the player's timer has run out without being finished server-side yet,
 * forces a "FORCED OPEN" finalization (score 0), records it for the
 * streak/leaderboards, and persists it. Returns the up-to-date result.
 */
const finalizeIfExpired = async (
  challenge: DailyChallengeRecord,
  playerId: string,
  key: string,
  result: PlayerResult
): Promise<PlayerResult> => {
  if (result.finishedAt !== null) return result;

  const elapsedSeconds = (Date.now() - result.startedAt) / 1000;
  const deadlineSeconds = challenge.duration + TIMER_TOLERANCE_SECONDS;
  if (elapsedSeconds <= deadlineSeconds) return result;

  const finishedResult: PlayerResult = {
    ...result,
    solved: false,
    timeRemainingSeconds: 0,
    score: 0,
    finishedAt: Date.now(),
  };
  await redis.set(key, serializeResult(finishedResult));
  await recordGameFinish({
    playerId,
    date: challenge.date,
    solved: false,
    score: 0,
    karmaEarned: calculateKarma({ guesses: result.guesses, solved: false }),
  });
  return finishedResult;
};

export type PlayerResultStatus = {
  challengeId: number;
  alreadyPlayed: boolean;
  finished: boolean;
  solved: boolean;
  score: number;
};

/**
 * Read-only status check: unlike initPuzzle, never creates a session or
 * starts the timer. Safe to call from the Home screen.
 */
export const getPlayerResultStatus = async (playerId: string): Promise<PlayerResultStatus | null> => {
  const challenge = await getCurrentChallenge();
  if (!challenge) return null;

  const key = resultKey(challenge.id, playerId);
  const existingRaw = await redis.get(key);
  if (!existingRaw) {
    return { challengeId: challenge.id, alreadyPlayed: false, finished: false, solved: false, score: 0 };
  }

  const result = await finalizeIfExpired(challenge, playerId, key, deserializeResult(existingRaw));
  return {
    challengeId: challenge.id,
    alreadyPlayed: true,
    finished: result.finishedAt !== null,
    solved: result.solved,
    score: result.score,
  };
};

export const initPuzzle = async (playerId: string): Promise<PuzzleInitPayload | null> => {
  const challenge = await getCurrentChallenge();
  if (!challenge) return null;

  const key = resultKey(challenge.id, playerId);
  const existingRaw = await redis.get(key);

  let result: PlayerResult;
  if (existingRaw) {
    result = deserializeResult(existingRaw);
  } else {
    result = {
      playerId,
      challengeId: challenge.id,
      startedAt: Date.now(),
      guesses: [],
      solved: false,
      timeRemainingSeconds: 0,
      score: 0,
      finishedAt: null,
      attempt: 1,
    };
    await redis.set(key, serializeResult(result));
  }

  result = await finalizeIfExpired(challenge, playerId, key, result);

  // A forced-open (time-out) loss may retry as many times as the player
  // wants, same code, fresh timer and guesses (explicit request: unlimited
  // same-day replays with a visible attempt count). A crack locks the day:
  // only a losing finish starts a new round here.
  if (result.finishedAt !== null && !result.solved) {
    result = {
      ...result,
      startedAt: Date.now(),
      guesses: [],
      solved: false,
      timeRemainingSeconds: 0,
      score: 0,
      finishedAt: null,
      attempt: result.attempt + 1,
    };
    await redis.set(key, serializeResult(result));
  }

  const elapsedSeconds = (Date.now() - result.startedAt) / 1000;
  const secondsRemaining =
    result.finishedAt !== null
      ? result.timeRemainingSeconds
      : Math.max(0, Math.ceil(challenge.duration - elapsedSeconds));

  return await toPayload(challenge, result, secondsRemaining);
};

export type Reveal = {
  secretCombination: SymbolId[];
  secretText: string;
  categoryId: string;
  categoryDayTitle: string;
};

export type SubmitGuessOutcome =
  | { status: 'invalid'; reason: 'wrong-length' | 'duplicate-character' | 'invalid-character' }
  | { status: 'no-challenge' }
  | { status: 'already-finished' }
  | { status: 'time-expired'; payload: PuzzleInitPayload }
  | {
      status: 'ok';
      correct: number;
      misplaced: number;
      positions: GuessPositionStatus[];
      solved: boolean;
      finished: boolean;
      secondsRemaining: number;
      score: number;
      reveal: Reveal | null;
    };

export const submitGuess = async (
  playerId: string,
  rawGuess: readonly string[]
): Promise<SubmitGuessOutcome> => {
  const validation = validateCode(rawGuess);
  if (!validation.valid) {
    return { status: 'invalid', reason: validation.reason };
  }
  const guess = rawGuess as SymbolId[];

  const challenge = await getCurrentChallenge();
  if (!challenge) {
    return { status: 'no-challenge' };
  }

  const key = resultKey(challenge.id, playerId);
  const existingRaw = await redis.get(key);
  if (!existingRaw) {
    return { status: 'already-finished' };
  }
  let result = deserializeResult(existingRaw);
  if (result.finishedAt !== null) {
    return { status: 'already-finished' };
  }

  result = await finalizeIfExpired(challenge, playerId, key, result);
  if (result.finishedAt !== null) {
    return { status: 'time-expired', payload: await toPayload(challenge, result, 0) };
  }

  const elapsedSeconds = (Date.now() - result.startedAt) / 1000;
  const feedback = computeFeedback(challenge.secretCombination, guess);
  const solved = feedback.correct === challenge.secretCombination.length;
  const secondsRemaining = Math.max(0, Math.ceil(challenge.duration - elapsedSeconds));
  const guesses = [...result.guesses, { guess, correct: feedback.correct, misplaced: feedback.misplaced }];

  const finished = solved;
  const score = solved
    ? calculateScore({ solved: true, secondsRemaining, attempts: guesses.length })
    : 0;

  const updatedResult: PlayerResult = {
    ...result,
    guesses,
    solved,
    timeRemainingSeconds: finished ? secondsRemaining : 0,
    score,
    finishedAt: finished ? Date.now() : null,
  };
  await redis.set(key, serializeResult(updatedResult));

  if (finished) {
    await recordGameFinish({
      playerId,
      date: challenge.date,
      solved,
      score,
      karmaEarned: calculateKarma({ guesses, solved }),
    });
  }

  // Gated on `solved`, not merely `finished`: a forced-open (time-out) loss
  // must never reveal today's secret, only actually cracking it does.
  const hidden = solved && (await isSecretHidden(challenge.id));

  return {
    status: 'ok',
    correct: feedback.correct,
    misplaced: feedback.misplaced,
    positions: computeGuessPositions(challenge.secretCombination, guess),
    solved,
    finished,
    secondsRemaining,
    score,
    reveal: solved
      ? {
          secretCombination: challenge.secretCombination,
          secretText: hidden ? HIDDEN_SECRET_TEXT : challenge.secretText,
          categoryId: challenge.categoryId,
          categoryDayTitle: challenge.categoryDayTitle,
        }
      : null,
  };
};
