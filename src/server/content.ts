import { redis } from '@devvit/web/server';
import type { SymbolId } from '../shared/alphabet.ts';
import launchContent from '../../contenu/launch-content.json' with { type: 'json' };

export type ApprovedSubmission = {
  id: string;
  categoryId: string;
  text: string;
  code: SymbolId[];
};

// Two separate queues, not one: player deposits must be used before the
// launch content fallback (explicit request), and a `submittedAt` timestamp
// (player queue) can't share a single sorted set with a small `day` index
// (launch queue) without the timestamps always sorting last.
const PLAYER_QUEUE_KEY = 'content:queue:player';
const LAUNCH_QUEUE_KEY = 'content:queue:launch';
const IMPORTED_FLAG_KEY = 'content:launch-imported';
const USED_CODES_KEY = 'codes:used';
const submissionKey = (id: string): string => `submission:${id}`;

const joinCode = (code: readonly string[]): string => code.join(',');

/** True if this exact 5-character code has already been used by any submission (roadmap SS7.2). */
export const isCodeAlreadyUsed = async (code: readonly string[]): Promise<boolean> => {
  const score = await redis.zScore(USED_CODES_KEY, joinCode(code));
  return score !== undefined;
};

const markCodeUsed = async (code: readonly string[]): Promise<void> => {
  await redis.zAdd(USED_CODES_KEY, { member: joinCode(code), score: 1 });
};

/**
 * One-time import of the launch content into Redis as approved submissions,
 * ready to be consumed in order by the daily challenge rotation. Safe to
 * call on every app install/upgrade: it is a no-op after the first run.
 */
export const importLaunchContentIfNeeded = async (): Promise<void> => {
  const alreadyImported = await redis.get(IMPORTED_FLAG_KEY);
  if (alreadyImported) return;

  for (const entry of launchContent.content) {
    await redis.hSet(submissionKey(entry.id), {
      categoryId: entry.category,
      text: entry.text,
      code: JSON.stringify(entry.code),
      status: 'approved',
      submittedAt: '0',
    });
    await redis.zAdd(LAUNCH_QUEUE_KEY, { member: entry.id, score: entry.day });
    await markCodeUsed(entry.code);
  }

  await redis.set(IMPORTED_FLAG_KEY, '1');
};

/**
 * Creates a new player deposit, immediately approved and added to the daily
 * rotation (roadmap SS7; the SS10 moderation queue was explicitly removed:
 * every deposit now joins the rotation straight away). Reserves its code
 * immediately.
 */
export const createApprovedSubmissionRecord = async (
  id: string,
  categoryId: string,
  text: string,
  code: readonly SymbolId[]
): Promise<void> => {
  const submittedAt = Date.now();
  await redis.hSet(submissionKey(id), {
    categoryId,
    text,
    code: JSON.stringify(code),
    status: 'approved',
    submittedAt: String(submittedAt),
  });
  await redis.zAdd(PLAYER_QUEUE_KEY, { member: id, score: submittedAt });
  await markCodeUsed(code);
};

const popFrom = async (queueKey: string): Promise<ApprovedSubmission | null> => {
  const oldest = await redis.zRange(queueKey, 0, 0, { by: 'rank' });
  const next = oldest[0];
  if (!next) return null;

  const id = next.member;
  await redis.zRem(queueKey, [id]);

  const fields = await redis.hGetAll(submissionKey(id));
  await redis.hSet(submissionKey(id), { status: 'published' });

  return {
    id,
    categoryId: fields.categoryId ?? '',
    text: fields.text ?? '',
    code: JSON.parse(fields.code ?? '[]') as SymbolId[],
  };
};

/**
 * Pops the next vault to publish: a player deposit (oldest first) takes
 * priority over the launch content, which is only used as a fallback once
 * no player deposit is waiting (explicit request).
 */
export const popNextApprovedSubmission = async (): Promise<ApprovedSubmission | null> => {
  const fromPlayers = await popFrom(PLAYER_QUEUE_KEY);
  if (fromPlayers) return fromPlayers;

  return await popFrom(LAUNCH_QUEUE_KEY);
};
