import { redis } from '@devvit/web/server';
import { findForbiddenContent, isSequentialKeypadCode, validateSubmissionText } from '../shared/rules.ts';
import { ALPHABET, CODE_LENGTH, type SymbolId } from '../shared/alphabet.ts';
import { isOfficialCategoryId } from '../shared/categories.ts';
import { createApprovedSubmissionRecord, isCodeAlreadyUsed } from './content.ts';
import { createPendingCategory, approvePlayerCategory, isUsableCategoryId } from './categories.ts';

const MAX_RANDOM_CODE_ATTEMPTS = 50;

/**
 * Picks the submission's 5-character code ourselves (explicit request):
 * players used to compose their own code, which let them pick something
 * memorable/guessable for their own confession. Draws distinct characters
 * from the full alphabet, re-rolling on a sequential keypad run or a code
 * some other submission already used.
 */
const generateRandomCode = async (): Promise<SymbolId[]> => {
  for (let attempt = 0; attempt < MAX_RANDOM_CODE_ATTEMPTS; attempt++) {
    const pool = [...ALPHABET];
    const code: SymbolId[] = [];
    while (code.length < CODE_LENGTH && pool.length > 0) {
      const index = Math.floor(Math.random() * pool.length);
      const [character] = pool.splice(index, 1);
      if (character) code.push(character);
    }
    if (isSequentialKeypadCode(code)) continue;
    if (await isCodeAlreadyUsed(code)) continue;
    return code;
  }
  throw new Error('Failed to generate a unique submission code');
};

const NEXT_ID_KEY = 'submission:nextId';
const authorKey = (submissionId: string): string => `submission:${submissionId}:author`;
const bannedAuthorsKey = 'authors:banned';
const dailySubmissionCountKey = (playerId: string, date: string): string =>
  `submissions:count:${playerId}:${date}`;

const DAILY_SUBMISSION_LIMIT = 3;

export const isAuthorBanned = async (playerId: string): Promise<boolean> => {
  const banned = await redis.hGet(bannedAuthorsKey, playerId);
  return banned === '1';
};

export type CreateSubmissionInput = {
  playerId: string;
  date: string;
  categoryId: string | null;
  newCategoryName: string | null;
  newCategoryIcon: string | null;
  text: string;
};

export type CreateSubmissionOutcome =
  | { status: 'queued' }
  | {
      status: 'rejected';
      reason:
        | 'invalid-category'
        | 'invalid-category-name'
        | 'invalid-category-icon'
        | 'too-short'
        | 'too-long'
        | 'forbidden-content'
        | 'daily-limit-reached'
        | 'author-banned';
    };

/**
 * Validates a player's secret deposit and adds it straight to the daily
 * rotation queue (roadmap SS7; the SS10 pre-publication moderation queue
 * was explicitly removed, every deposit now joins the rotation
 * immediately). The author's identity is stored under its own server-only
 * key, never alongside the public submission fields (roadmap SS8). The
 * access code is picked by the game itself, not supplied by the player.
 */
export const createSubmission = async (
  input: CreateSubmissionInput
): Promise<CreateSubmissionOutcome> => {
  if (await isAuthorBanned(input.playerId)) {
    return { status: 'rejected', reason: 'author-banned' };
  }

  const dailyCountRaw = await redis.get(dailySubmissionCountKey(input.playerId, input.date));
  if (Number(dailyCountRaw ?? 0) >= DAILY_SUBMISSION_LIMIT) {
    return { status: 'rejected', reason: 'daily-limit-reached' };
  }

  const textCheck = validateSubmissionText(input.text);
  if (!textCheck.valid) return { status: 'rejected', reason: textCheck.reason };
  if (findForbiddenContent(input.text)) {
    return { status: 'rejected', reason: 'forbidden-content' };
  }

  let categoryId = input.categoryId;
  if (!categoryId) {
    if (!input.newCategoryName || !input.newCategoryIcon) {
      return { status: 'rejected', reason: 'invalid-category' };
    }
    const result = await createPendingCategory(input.newCategoryName, input.newCategoryIcon);
    if (result.status === 'invalid-name') return { status: 'rejected', reason: 'invalid-category-name' };
    if (result.status === 'invalid-icon') return { status: 'rejected', reason: 'invalid-category-icon' };
    categoryId = result.category.id;
  } else if (!isOfficialCategoryId(categoryId) && !(await isUsableCategoryId(categoryId))) {
    return { status: 'rejected', reason: 'invalid-category' };
  }

  const code = await generateRandomCode();

  const nextIdRaw = await redis.incrBy(NEXT_ID_KEY, 1);
  const id = `s${nextIdRaw}`;

  await createApprovedSubmissionRecord(id, categoryId, input.text.trim(), code);
  if (!isOfficialCategoryId(categoryId)) {
    await approvePlayerCategory(categoryId);
  }
  await redis.set(authorKey(id), input.playerId);
  await redis.set(
    dailySubmissionCountKey(input.playerId, input.date),
    String(Number(dailyCountRaw ?? 0) + 1)
  );

  return { status: 'queued' };
};
