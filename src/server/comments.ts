import { redis, reddit } from '@devvit/web/server';
import { findForbiddenContent, textContainsCode, validateCommentText } from '../shared/rules.ts';
import type { SymbolId } from '../shared/alphabet.ts';
import type { Comment, CommentSort } from '../shared/types.ts';
import {
  getChallengeDateById,
  isPostFullname,
  toCommentFullname,
  type DailyChallengeRecord,
} from './challenge.ts';
import { awardVoiceDayIfNeeded, incrementCommentsPosted } from './stats.ts';

const COMMENT_RATE_LIMIT_MS = 30_000;
const COMMENT_DAILY_LIMIT = 10;
const COMMENT_REPORT_THRESHOLD = 3;

const commentKey = (id: string): string => `comment:${id}`;
const challengeCommentsKey = (challengeId: number): string => `comments:${challengeId}:new`;
const likersKey = (id: string): string => `comment:${id}:likers`;
const reportersKey = (id: string): string => `comment:${id}:reporters`;
const lastPostedAtKey = (playerId: string): string => `comment:lastPostedAt:${playerId}`;
const dailyCountKey = (playerId: string, date: string): string => `comment:count:${playerId}:${date}`;
const NEXT_ID_KEY = 'comment:nextId';

const serializeComment = (comment: Comment): Record<string, string> => ({
  challengeId: String(comment.challengeId),
  playerId: comment.playerId,
  username: comment.username,
  text: comment.text,
  createdAt: String(comment.createdAt),
  likes: String(comment.likes),
  reports: String(comment.reports),
  status: comment.status,
  redditCommentId: comment.redditCommentId ?? '',
});

const COMMENT_STATUSES: readonly Comment['status'][] = ['visible', 'hidden', 'removed'];
const isCommentStatus = (value: string): value is Comment['status'] =>
  (COMMENT_STATUSES as readonly string[]).includes(value);

const deserializeComment = (id: string, fields: Record<string, string>): Comment => ({
  id,
  challengeId: Number(fields.challengeId ?? 0),
  playerId: fields.playerId ?? '',
  username: fields.username ?? 'anonymous',
  text: fields.text ?? '',
  createdAt: Number(fields.createdAt ?? 0),
  likes: Number(fields.likes ?? 0),
  reports: Number(fields.reports ?? 0),
  status: fields.status && isCommentStatus(fields.status) ? fields.status : 'visible',
  redditCommentId: fields.redditCommentId || null,
});

const getComment = async (id: string): Promise<Comment | null> => {
  const fields = await redis.hGetAll(commentKey(id));
  if (Object.keys(fields).length === 0) return null;
  return deserializeComment(id, fields);
};

export type CommentViewRecord = Comment & { likedByYou: boolean; reportedByYou: boolean };

/** Lists a challenge's visible comments, sorted TOP (most liked) or NEW. */
export const listComments = async (
  challengeId: number,
  sort: CommentSort,
  playerId: string
): Promise<CommentViewRecord[]> => {
  const entries = await redis.zRange(challengeCommentsKey(challengeId), 0, -1, { by: 'rank' });
  const comments = (
    await Promise.all(entries.map((entry) => getComment(entry.member)))
  ).filter((comment): comment is Comment => comment !== null && comment.status === 'visible');

  const sorted = [...comments].sort((a, b) =>
    sort === 'top' ? b.likes - a.likes || b.createdAt - a.createdAt : b.createdAt - a.createdAt
  );

  return Promise.all(
    sorted.map(async (comment) => {
      const likedScore = await redis.zScore(likersKey(comment.id), playerId);
      const reportedScore = await redis.zScore(reportersKey(comment.id), playerId);
      return { ...comment, likedByYou: likedScore !== undefined, reportedByYou: reportedScore !== undefined };
    })
  );
};

export type PostCommentOutcome =
  | { status: 'rejected'; reason: 'too-short' | 'too-long' | 'no-spoilers' | 'forbidden-content' | 'rate-limited' | 'daily-limit-reached' }
  | { status: 'ok'; comment: CommentViewRecord };

/**
 * Posts an in-game comment under today's secret, after running it through
 * the same filters as the Reddit comment trigger (roadmap SS6.3, SS9):
 * length, anti-spoiler, forbidden content, and rate limits. Also attempts
 * to publish it as a real Reddit comment on the player's behalf.
 */
export const postComment = async (
  challenge: DailyChallengeRecord,
  playerId: string,
  username: string,
  rawText: string
): Promise<PostCommentOutcome> => {
  const text = rawText.trim();
  const lengthCheck = validateCommentText(text);
  if (!lengthCheck.valid) return { status: 'rejected', reason: lengthCheck.reason };

  if (textContainsCode(text, challenge.secretCombination)) {
    return { status: 'rejected', reason: 'no-spoilers' };
  }
  if (findForbiddenContent(text)) {
    return { status: 'rejected', reason: 'forbidden-content' };
  }

  const [lastPostedAtRaw, dailyCountRaw] = await Promise.all([
    redis.get(lastPostedAtKey(playerId)),
    redis.get(dailyCountKey(playerId, challenge.date)),
  ]);
  const now = Date.now();
  if (lastPostedAtRaw && now - Number(lastPostedAtRaw) < COMMENT_RATE_LIMIT_MS) {
    return { status: 'rejected', reason: 'rate-limited' };
  }
  const dailyCount = Number(dailyCountRaw ?? 0);
  if (dailyCount >= COMMENT_DAILY_LIMIT) {
    return { status: 'rejected', reason: 'daily-limit-reached' };
  }

  const nextIdRaw = await redis.incrBy(NEXT_ID_KEY, 1);
  const id = `c${nextIdRaw}`;

  let redditCommentId: string | null = null;
  if (isPostFullname(challenge.postId)) {
    // Reddit's native comment view has no idea which category today's
    // secret belongs to (the webview UI is the only place that shows
    // `categoryDayTitle`): prefixing it here gives a native reader the
    // same context ("TODAY'S CONFESSION", ...) without exposing the
    // secret text or code itself.
    const redditText = `${challenge.categoryDayTitle}\n\n${text}`;
    try {
      const posted = await reddit.submitComment({
        id: challenge.postId,
        text: redditText,
        runAs: 'USER',
      });
      redditCommentId = posted.id;
      console.log(`[comments] Posted comment ${posted.id} as the user under post ${challenge.postId}`);
    } catch (error) {
      // `runAs: 'USER'` can be refused in some contexts even with the right
      // permission declared (app not yet approved to act as users, etc.):
      // fall back to posting as the app account so the comment still
      // actually reaches Reddit (explicit request: it must be a real
      // comment, not only shown in-game), rather than silently staying
      // in-game only.
      console.error('Failed to publish in-game comment to Reddit as the user, falling back to the app account:', error);
      try {
        const posted = await reddit.submitComment({
          id: challenge.postId,
          text: redditText,
          runAs: 'APP',
        });
        redditCommentId = posted.id;
        console.log(`[comments] Posted comment ${posted.id} as the app under post ${challenge.postId}`);
      } catch (fallbackError) {
        console.error('Failed to publish in-game comment to Reddit as the app account too:', fallbackError);
      }
    }
  } else {
    console.error(`[comments] challenge.postId "${challenge.postId}" is not a t3_ fullname, skipping Reddit publish entirely`);
  }

  const comment: Comment = {
    id,
    challengeId: challenge.id,
    playerId,
    username,
    text,
    createdAt: now,
    likes: 0,
    reports: 0,
    status: 'visible',
    redditCommentId,
  };

  await redis.hSet(commentKey(id), serializeComment(comment));
  await redis.zAdd(challengeCommentsKey(challenge.id), { member: id, score: now });
  await redis.set(lastPostedAtKey(playerId), String(now));
  await redis.set(dailyCountKey(playerId, challenge.date), String(dailyCount + 1));
  await incrementCommentsPosted(playerId);

  return { status: 'ok', comment: { ...comment, likedByYou: false, reportedByYou: false } };
};

export type LikeCommentOutcome = { likes: number; likedByYou: boolean };

/** Toggles a like on a comment; awards the liked player's VOICES day on 0 -> 1 transitions. */
export const toggleCommentLike = async (
  commentId: string,
  playerId: string
): Promise<LikeCommentOutcome | null> => {
  const comment = await getComment(commentId);
  if (!comment || comment.status !== 'visible') return null;

  const alreadyLiked = (await redis.zScore(likersKey(commentId), playerId)) !== undefined;
  if (alreadyLiked) {
    await redis.zRem(likersKey(commentId), [playerId]);
    const likes = Math.max(0, comment.likes - 1);
    await redis.hSet(commentKey(commentId), { likes: String(likes) });
    return { likes, likedByYou: false };
  }

  await redis.zAdd(likersKey(commentId), { member: playerId, score: 1 });
  const likes = comment.likes + 1;
  await redis.hSet(commentKey(commentId), { likes: String(likes) });

  if (comment.likes === 0) {
    const date = await getChallengeDateById(comment.challengeId);
    if (date) {
      await awardVoiceDayIfNeeded(comment.playerId, date);
    }
  }

  return { likes, likedByYou: true };
};

export type ReportCommentOutcome = 'ok' | 'already-reported';

/** Reports a comment; auto-hides it once it crosses the report threshold (roadmap SS6.3, SS10). */
export const reportComment = async (
  commentId: string,
  playerId: string
): Promise<ReportCommentOutcome | null> => {
  const comment = await getComment(commentId);
  if (!comment) return null;

  const alreadyReported = (await redis.zScore(reportersKey(commentId), playerId)) !== undefined;
  if (alreadyReported) return 'already-reported';

  await redis.zAdd(reportersKey(commentId), { member: playerId, score: 1 });
  const reports = comment.reports + 1;
  const status = reports > COMMENT_REPORT_THRESHOLD ? 'hidden' : comment.status;
  await redis.hSet(commentKey(commentId), { reports: String(reports), status });

  return 'ok';
};

/** Removes a native Reddit comment that contains the day's secret code (SS9 trigger). */
export const removeSpoilerRedditComment = async (
  commentId: string,
  secretCombination: readonly SymbolId[]
): Promise<void> => {
  const fullname = toCommentFullname(commentId);
  const comment = await reddit.getCommentById(fullname);
  if (!textContainsCode(comment.body, secretCombination)) return;
  await reddit.remove(fullname, false);
};
