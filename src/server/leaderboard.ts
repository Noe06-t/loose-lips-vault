import { redis } from '@devvit/web/server';
import type { Leaderboard, LeaderboardEntry, LeaderboardTab } from '../shared/types.ts';
import {
  CRACKERS_LEADERBOARD_KEY,
  KARMA_LEADERBOARD_KEY,
  STREAKS_LEADERBOARD_KEY,
  TODAY_LEADERBOARD_KEY,
  VOICES_LEADERBOARD_KEY,
  getUsernames,
} from './stats.ts';

const TOP_SIZE = 10;

const keyForTab = (tab: LeaderboardTab, date: string): string => {
  switch (tab) {
    case 'today':
      return TODAY_LEADERBOARD_KEY(date);
    case 'crackers':
      return CRACKERS_LEADERBOARD_KEY;
    case 'streaks':
      return STREAKS_LEADERBOARD_KEY;
    case 'voices':
      return VOICES_LEADERBOARD_KEY;
    case 'karma':
      return KARMA_LEADERBOARD_KEY;
  }
};

export const getLeaderboard = async (
  tab: LeaderboardTab,
  playerId: string,
  date: string
): Promise<Leaderboard> => {
  const key = keyForTab(tab, date);

  const topEntries = await redis.zRange(key, 0, TOP_SIZE - 1, { by: 'rank', reverse: true });
  const usernames = await getUsernames(topEntries.map((entry) => entry.member));

  const top: LeaderboardEntry[] = topEntries.map((entry, index) => ({
    rank: index + 1,
    username: usernames[entry.member] ?? 'anonymous',
    value: entry.score,
  }));

  const yourScore = await redis.zScore(key, playerId);
  let you: Leaderboard['you'] = null;
  if (yourScore !== undefined) {
    const cardinality = await redis.zCard(key);
    const ascendingRank = await redis.zRank(key, playerId);
    // zRank is 0-based ascending (lowest score first); flip to a 1-based
    // descending rank (highest score is #1).
    const rank = cardinality - (ascendingRank ?? cardinality - 1);
    const usernames = await getUsernames([playerId]);
    you = { rank, username: usernames[playerId] ?? 'anonymous', value: yourScore, playerId };
  }

  return { tab, top, you };
};

/** Percentage of today's players this player beat or matched (0-100). */
export const getPercentBeaten = async (playerId: string, date: string): Promise<number> => {
  const key = TODAY_LEADERBOARD_KEY(date);
  const cardinality = await redis.zCard(key);
  if (cardinality <= 1) return 100;

  const ascendingRank = await redis.zRank(key, playerId);
  if (ascendingRank === undefined) return 0;

  return Math.round((ascendingRank / (cardinality - 1)) * 100);
};

export const getSplashStats = async (
  date: string
): Promise<{ playersCount: number; successRate: number }> => {
  const key = TODAY_LEADERBOARD_KEY(date);
  const playersCount = await redis.zCard(key);
  if (playersCount === 0) return { playersCount: 0, successRate: 0 };

  const solvedEntries = await redis.zRange(key, 1, '+inf', { by: 'score' });
  return {
    playersCount,
    successRate: Math.round((solvedEntries.length / playersCount) * 100),
  };
};
