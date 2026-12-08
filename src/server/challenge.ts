import { redis, reddit } from '@devvit/web/server';
import { computeComposition } from '../shared/rules.ts';
import type { SymbolId } from '../shared/alphabet.ts';
import { importLaunchContentIfNeeded, popNextApprovedSubmission } from './content.ts';
import { getDayTitleForCategory, touchCategoryUsage } from './categories.ts';

export const PUZZLE_DURATION_SECONDS = 135;

/** Narrows a stored post id string back to Reddit's branded post fullname. */
export const isPostFullname = (id: string): id is `t3_${string}` => id.startsWith('t3_');

const isCommentFullname = (id: string): id is `t1_${string}` => id.startsWith('t1_');

/** Devvit trigger payloads sometimes omit the `t1_` comment fullname prefix. */
export const toCommentFullname = (id: string): `t1_${string}` =>
  isCommentFullname(id) ? id : `t1_${id}`;

export type DailyChallengeRecord = {
  id: number;
  date: string;
  postId: string;
  submissionId: string;
  secretCombination: SymbolId[];
  composition: ReturnType<typeof computeComposition>;
  duration: number;
  categoryId: string;
  categoryDayTitle: string;
  secretText: string;
};

const CURRENT_CHALLENGE_KEY = 'challenge:current';
const GAME_POST_KEY = 'game:postId';
const challengeKey = (id: number): string => `challenge:${id}`;

/**
 * The game lives on a single persistent Reddit post, created once and reused
 * by every daily rotation (and by the moderator's manual "create a new vault
 * now" menu action) rather than submitting a new post each time: the webview
 * already fetches the current challenge live, so the post itself never needs
 * to change for the game to show new content.
 */
const getOrCreateGamePostId = async (): Promise<string> => {
  const existing = await redis.get(GAME_POST_KEY);
  if (existing) {
    console.log(`[challenge] Reusing existing game post ${existing}`);
    return existing;
  }

  const post = await reddit.submitCustomPost({ title: 'LOOSE LIPS — Daily Vault' });
  await redis.set(GAME_POST_KEY, post.id);
  console.log(`[challenge] No game post found in Redis, created a new one: ${post.id}`);
  return post.id;
};

const todayUtc = (): string => new Date().toISOString().slice(0, 10);

const serializeChallenge = (challenge: DailyChallengeRecord): Record<string, string> => ({
  date: challenge.date,
  postId: challenge.postId,
  submissionId: challenge.submissionId,
  secretCombination: JSON.stringify(challenge.secretCombination),
  duration: String(challenge.duration),
  categoryId: challenge.categoryId,
  categoryDayTitle: challenge.categoryDayTitle,
  secretText: challenge.secretText,
});

const deserializeChallenge = (id: number, fields: Record<string, string>): DailyChallengeRecord => {
  const secretCombination = JSON.parse(fields.secretCombination ?? '[]') as SymbolId[];
  return {
    id,
    date: fields.date ?? '',
    postId: fields.postId ?? '',
    submissionId: fields.submissionId ?? '',
    secretCombination,
    composition: computeComposition(secretCombination),
    duration: Number(fields.duration ?? PUZZLE_DURATION_SECONDS),
    categoryId: fields.categoryId ?? '',
    categoryDayTitle: fields.categoryDayTitle ?? '',
    secretText: fields.secretText ?? '',
  };
};

/**
 * Creates the next daily challenge: pops the oldest approved submission,
 * reuses the game's single persistent Reddit post, and persists the record.
 * Only ever called from the app-install trigger, the daily cron job, and the
 * moderator's manual menu action, never from a player-facing request, to
 * avoid racing duplicate challenge creation.
 */
export const createNextDailyChallenge = async (): Promise<DailyChallengeRecord> => {
  await importLaunchContentIfNeeded();

  const submission = await popNextApprovedSubmission();
  if (!submission) {
    throw new Error('No approved submission available to build the next daily challenge');
  }

  const currentIdRaw = await redis.get(CURRENT_CHALLENGE_KEY);
  const nextId = currentIdRaw ? Number(currentIdRaw) + 1 : 1;

  const postId = await getOrCreateGamePostId();

  const challenge: DailyChallengeRecord = {
    id: nextId,
    date: todayUtc(),
    postId,
    submissionId: submission.id,
    secretCombination: submission.code,
    composition: computeComposition(submission.code),
    duration: PUZZLE_DURATION_SECONDS,
    categoryId: submission.categoryId,
    categoryDayTitle: await getDayTitleForCategory(submission.categoryId),
    secretText: submission.text,
  };

  await redis.hSet(challengeKey(nextId), serializeChallenge(challenge));
  await redis.set(CURRENT_CHALLENGE_KEY, String(nextId));
  await touchCategoryUsage(submission.categoryId);

  return challenge;
};

/** Reads just the calendar date a given (possibly past) challenge was played on. */
export const getChallengeDateById = async (id: number): Promise<string | null> => {
  const date = await redis.hGet(challengeKey(id), 'date');
  return date ?? null;
};

/**
 * Reads the current daily challenge. Returns null if none has been created
 * yet (the app-install trigger has not run).
 */
export const getCurrentChallenge = async (): Promise<DailyChallengeRecord | null> => {
  const currentIdRaw = await redis.get(CURRENT_CHALLENGE_KEY);
  if (!currentIdRaw) return null;

  const id = Number(currentIdRaw);
  const fields = await redis.hGetAll(challengeKey(id));
  if (Object.keys(fields).length === 0) return null;

  return deserializeChallenge(id, fields);
};
