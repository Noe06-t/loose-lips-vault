import { redis } from '@devvit/web/server';
import type { PlayerStats } from '../shared/types.ts';

const statsKey = (playerId: string): string => `stats:${playerId}`;
const USERNAMES_KEY = 'usernames';

export const TODAY_LEADERBOARD_KEY = (date: string): string => `lb:today:${date}`;
export const CRACKERS_LEADERBOARD_KEY = 'lb:crackers';
export const STREAKS_LEADERBOARD_KEY = 'lb:streaks';
export const VOICES_LEADERBOARD_KEY = 'lb:voices';
export const KARMA_LEADERBOARD_KEY = 'lb:karma';

const voiceAwardedKey = (playerId: string, date: string): string => `voice:${playerId}:${date}`;
const voiceRevokedKey = (playerId: string, date: string): string => `voice:revoked:${playerId}:${date}`;

export const storeUsername = async (playerId: string, username: string): Promise<void> => {
  await redis.hSet(USERNAMES_KEY, { [playerId]: username });
};

export const getUsernames = async (playerIds: readonly string[]): Promise<Record<string, string>> => {
  if (playerIds.length === 0) return {};
  const values = await redis.hMGet(USERNAMES_KEY, [...playerIds]);
  const result: Record<string, string> = {};
  playerIds.forEach((playerId, index) => {
    result[playerId] = values[index] ?? 'anonymous';
  });
  return result;
};

type StoredStats = PlayerStats & { lastPlayedDate: string; lastOpenDate: string };

const DEFAULT_STATS = (playerId: string): StoredStats => ({
  playerId,
  streak: 0,
  openStreak: 0,
  bestScore: 0,
  gamesPlayed: 0,
  vaultsCracked: 0,
  voiceDays: 0,
  commentsPosted: 0,
  karma: 0,
  lastPlayedDate: '',
  lastOpenDate: '',
});

export const getPlayerStats = async (playerId: string): Promise<StoredStats> => {
  const fields = await redis.hGetAll(statsKey(playerId));
  if (Object.keys(fields).length === 0) return DEFAULT_STATS(playerId);
  return {
    playerId,
    streak: Number(fields.streak ?? 0),
    openStreak: Number(fields.openStreak ?? 0),
    bestScore: Number(fields.bestScore ?? 0),
    gamesPlayed: Number(fields.gamesPlayed ?? 0),
    vaultsCracked: Number(fields.vaultsCracked ?? 0),
    voiceDays: Number(fields.voiceDays ?? 0),
    commentsPosted: Number(fields.commentsPosted ?? 0),
    karma: Number(fields.karma ?? 0),
    lastPlayedDate: fields.lastPlayedDate ?? '',
    lastOpenDate: fields.lastOpenDate ?? '',
  };
};

const isYesterday = (previousDate: string, date: string): boolean => {
  if (!previousDate) return false;
  const previous = new Date(`${previousDate}T00:00:00Z`);
  const current = new Date(`${date}T00:00:00Z`);
  const diffDays = Math.round((current.getTime() - previous.getTime()) / 86_400_000);
  return diffDays === 1;
};

export type RecordGameFinishInput = {
  playerId: string;
  date: string;
  solved: boolean;
  score: number;
  karmaEarned: number;
};

/** Updates streak/stats and the puzzle leaderboards after a finished game. */
export const recordGameFinish = async ({
  playerId,
  date,
  solved,
  score,
  karmaEarned,
}: RecordGameFinishInput): Promise<StoredStats> => {
  const previous = await getPlayerStats(playerId);

  // A player may now retry a forced-open loss as many times as they want
  // the same day (explicit request): only the *first* finish of the day
  // should move the day-streak, or a second same-day attempt would wrongly
  // reset it to 1 (isYesterday(today, today) is false).
  const alreadyPlayedToday = previous.lastPlayedDate === date;
  const streak = alreadyPlayedToday
    ? previous.streak
    : isYesterday(previous.lastPlayedDate, date)
      ? previous.streak + 1
      : 1;
  // Never reset on a losing finish (a same-day retry before an eventual win
  // must not erase the streak): only a crack ever updates it.
  const openStreak = solved
    ? previous.lastOpenDate === date
      ? previous.openStreak
      : isYesterday(previous.lastOpenDate, date)
        ? previous.openStreak + 1
        : 1
    : previous.openStreak;

  // The "Today" leaderboard should reflect the player's best attempt of the
  // day, not merely their latest (a later, worse retry must not drag their
  // rank down).
  const currentTodayScore = await redis.zScore(TODAY_LEADERBOARD_KEY(date), playerId);
  const bestTodayScore = Math.max(score, currentTodayScore ?? 0);

  const next: StoredStats = {
    ...previous,
    streak,
    openStreak,
    bestScore: Math.max(previous.bestScore, score),
    gamesPlayed: previous.gamesPlayed + 1,
    vaultsCracked: previous.vaultsCracked + (solved ? 1 : 0),
    karma: previous.karma + karmaEarned,
    lastPlayedDate: date,
    lastOpenDate: solved ? date : previous.lastOpenDate,
  };

  await redis.hSet(statsKey(playerId), {
    streak: String(next.streak),
    openStreak: String(next.openStreak),
    bestScore: String(next.bestScore),
    gamesPlayed: String(next.gamesPlayed),
    vaultsCracked: String(next.vaultsCracked),
    voiceDays: String(next.voiceDays),
    commentsPosted: String(next.commentsPosted),
    karma: String(next.karma),
    lastPlayedDate: next.lastPlayedDate,
    lastOpenDate: next.lastOpenDate,
  });

  await Promise.all([
    redis.zAdd(TODAY_LEADERBOARD_KEY(date), { member: playerId, score: bestTodayScore }),
    redis.zAdd(CRACKERS_LEADERBOARD_KEY, { member: playerId, score: next.vaultsCracked }),
    redis.zAdd(STREAKS_LEADERBOARD_KEY, { member: playerId, score: next.streak }),
    redis.zAdd(KARMA_LEADERBOARD_KEY, { member: playerId, score: next.karma }),
  ]);

  return next;
};

export const incrementCommentsPosted = async (playerId: string): Promise<void> => {
  const previous = await getPlayerStats(playerId);
  await redis.hSet(statsKey(playerId), {
    commentsPosted: String(previous.commentsPosted + 1),
  });
};

/**
 * Awards a VOICES "day" the first time one of the player's comments gets a
 * like, provided none of their comments were removed that day (roadmap
 * SS14: VOICES counts days, not comments, and requires at least one like).
 * Idempotent per player/day, and never re-awarded once revoked that day.
 */
export const awardVoiceDayIfNeeded = async (playerId: string, date: string): Promise<void> => {
  const [alreadyAwarded, revoked] = await Promise.all([
    redis.get(voiceAwardedKey(playerId, date)),
    redis.get(voiceRevokedKey(playerId, date)),
  ]);
  if (alreadyAwarded || revoked) return;

  await redis.set(voiceAwardedKey(playerId, date), '1');
  const stats = await getPlayerStats(playerId);
  const voiceDays = stats.voiceDays + 1;
  await redis.hSet(statsKey(playerId), { voiceDays: String(voiceDays) });
  await redis.zAdd(VOICES_LEADERBOARD_KEY, { member: playerId, score: voiceDays });
};
