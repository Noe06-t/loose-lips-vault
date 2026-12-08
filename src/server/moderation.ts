import { redis } from '@devvit/web/server';

const SECRET_REPORT_THRESHOLD = 5;
const secretReportersKey = (challengeId: number): string => `secret:${challengeId}:reporters`;
const secretHiddenKey = (challengeId: number): string => `secret:${challengeId}:hidden`;

export const isSecretHidden = async (challengeId: number): Promise<boolean> => {
  const hidden = await redis.get(secretHiddenKey(challengeId));
  return hidden === '1';
};

/** Reports today's secret; hides it from the reveal until a moderator clears it (roadmap SS10). */
export const reportSecret = async (
  challengeId: number,
  playerId: string
): Promise<'ok' | 'already-reported'> => {
  const alreadyReported = (await redis.zScore(secretReportersKey(challengeId), playerId)) !== undefined;
  if (alreadyReported) return 'already-reported';

  await redis.zAdd(secretReportersKey(challengeId), { member: playerId, score: 1 });
  const reportCount = await redis.zCard(secretReportersKey(challengeId));
  if (reportCount > SECRET_REPORT_THRESHOLD) {
    await redis.set(secretHiddenKey(challengeId), '1');
  }
  return 'ok';
};
