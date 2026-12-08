import { redis } from '@devvit/web/server';
import type { ReactionsState } from '../shared/api.ts';

const countsKey = (challengeId: number): string => `reaction:${challengeId}:counts`;
const votersKey = (challengeId: number): string => `reaction:${challengeId}:voters`;

/** Anonymous reaction votes on today's secret: only aggregated percentages are ever shown (roadmap SS8). */
export const getReactionsState = async (
  challengeId: number,
  playerId: string,
  reactionLabels: readonly string[]
): Promise<ReactionsState> => {
  const counts = await redis.hGetAll(countsKey(challengeId));
  const yourReaction = await redis.hGet(votersKey(challengeId), playerId);

  const normalizedCounts: Record<string, number> = {};
  let totalVotes = 0;
  for (const label of reactionLabels) {
    const value = Number(counts[label] ?? 0);
    normalizedCounts[label] = value;
    totalVotes += value;
  }

  return { counts: normalizedCounts, totalVotes, yourReaction: yourReaction ?? null };
};

export type VoteReactionOutcome =
  | { status: 'ok'; state: ReactionsState }
  | { status: 'already-voted' }
  | { status: 'invalid-reaction' };

export const voteReaction = async (
  challengeId: number,
  playerId: string,
  reaction: string,
  reactionLabels: readonly string[]
): Promise<VoteReactionOutcome> => {
  if (!reactionLabels.includes(reaction)) {
    return { status: 'invalid-reaction' };
  }

  const existingVote = await redis.hGet(votersKey(challengeId), playerId);
  if (existingVote) {
    return { status: 'already-voted' };
  }

  await redis.hIncrBy(countsKey(challengeId), reaction, 1);
  await redis.hSet(votersKey(challengeId), { [playerId]: reaction });

  const state = await getReactionsState(challengeId, playerId, reactionLabels);
  return { status: 'ok', state };
};
