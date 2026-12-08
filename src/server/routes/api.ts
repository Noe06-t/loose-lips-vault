import { Hono } from 'hono';
import { context, reddit } from '@devvit/web/server';
import { getCurrentChallenge, isPostFullname } from '../challenge.ts';
import { getPlayerResultStatus, initPuzzle, submitGuess } from '../puzzle.ts';
import { getLeaderboard, getPercentBeaten, getSplashStats } from '../leaderboard.ts';
import { getPlayerStats, storeUsername } from '../stats.ts';
import { getReactionsState, voteReaction } from '../reactions.ts';
import { listComments, postComment, reportComment, toggleCommentLike } from '../comments.ts';
import { getAvailableCategories, getReactionLabelsForCategory } from '../categories.ts';
import { createSubmission } from '../submissions.ts';
import { reportSecret } from '../moderation.ts';
import type {
  CategoriesResponse,
  CommentListResponse,
  CreateSubmissionRequest,
  CreateSubmissionResponse,
  HomeResponse,
  LeaderboardResponse,
  LikeCommentResponse,
  PostCommentRequest,
  PostCommentResponse,
  PuzzleGuessRequest,
  PuzzleGuessResponse,
  PuzzleInitResponse,
  ReactionVoteRequest,
  ReactionVoteResponse,
  ReactionsResponse,
  ReportCommentResponse,
  ResultResponse,
  ShareRequest,
  ShareResponse,
  SplashResponse,
} from '../../shared/api.ts';
import type { CommentSort, LeaderboardTab } from '../../shared/types.ts';

type ErrorResponse = {
  status: 'error';
  message: string;
};

export const api = new Hono();

const requirePlayerId = (): string | undefined => context.userId;

const nextVaultAtMs = (): number => {
  const next = new Date();
  next.setUTCHours(24, 0, 0, 0);
  return next.getTime();
};

api.get('/puzzle/init', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'You must be signed in to play.' },
      401
    );
  }

  try {
    const [payload, username] = await Promise.all([
      initPuzzle(playerId),
      reddit.getCurrentUsername(),
    ]);
    if (!payload) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'The vault is not ready yet. Try again shortly.' },
        503
      );
    }
    if (username) await storeUsername(playerId, username);

    return c.json<PuzzleInitResponse>({
      type: 'puzzle-init',
      ...payload,
      username: username ?? 'anonymous',
    });
  } catch (error) {
    console.error('API puzzle init error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'The vault is stuck. Try again.' },
      500
    );
  }
});

api.post('/puzzle/guess', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'You must be signed in to play.' },
      401
    );
  }

  try {
    const body = await c.req.json<PuzzleGuessRequest>();
    const outcome = await submitGuess(playerId, body.guess);

    switch (outcome.status) {
      case 'invalid':
        return c.json<ErrorResponse>(
          { status: 'error', message: `Invalid guess: ${outcome.reason}` },
          400
        );
      case 'no-challenge':
        return c.json<ErrorResponse>(
          { status: 'error', message: 'The vault is not ready yet. Try again shortly.' },
          503
        );
      case 'already-finished':
        return c.json<ErrorResponse>(
          { status: 'error', message: 'This vault is already finished.' },
          409
        );
      case 'time-expired':
        return c.json<PuzzleGuessResponse>({
          type: 'puzzle-guess',
          status: 'time-expired',
          payload: outcome.payload,
        });
      case 'ok':
        return c.json<PuzzleGuessResponse>({
          type: 'puzzle-guess',
          status: 'ok',
          correct: outcome.correct,
          misplaced: outcome.misplaced,
          positions: outcome.positions,
          solved: outcome.solved,
          finished: outcome.finished,
          secondsRemaining: outcome.secondsRemaining,
          score: outcome.score,
          reveal: outcome.reveal,
        });
    }
  } catch (error) {
    console.error('API puzzle guess error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'The vault is stuck. Try again.' },
      500
    );
  }
});

api.get('/home', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'You must be signed in to play.' },
      401
    );
  }

  try {
    const [status, stats] = await Promise.all([
      getPlayerResultStatus(playerId),
      getPlayerStats(playerId),
    ]);
    if (!status) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'The vault is not ready yet. Try again shortly.' },
        503
      );
    }

    return c.json<HomeResponse>({
      type: 'home',
      challengeId: status.challengeId,
      alreadyPlayed: status.alreadyPlayed,
      finished: status.finished,
      solved: status.solved,
      score: status.score,
      streak: stats.streak,
      bestScore: stats.bestScore,
      vaultsCracked: stats.vaultsCracked,
      karma: stats.karma,
    });
  } catch (error) {
    console.error('API home error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'The vault is stuck. Try again.' },
      500
    );
  }
});

api.get('/result', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'You must be signed in to play.' },
      401
    );
  }

  try {
    const challenge = await getCurrentChallenge();
    if (!challenge) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'The vault is not ready yet. Try again shortly.' },
        503
      );
    }

    const [percentBeaten, stats] = await Promise.all([
      getPercentBeaten(playerId, challenge.date),
      getPlayerStats(playerId),
    ]);

    return c.json<ResultResponse>({
      type: 'result',
      percentBeaten,
      streak: stats.streak,
      bestScore: stats.bestScore,
      vaultsCracked: stats.vaultsCracked,
      karma: stats.karma,
      nextVaultAtMs: nextVaultAtMs(),
    });
  } catch (error) {
    console.error('API result error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'The vault is stuck. Try again.' },
      500
    );
  }
});

const LEADERBOARD_TABS: readonly LeaderboardTab[] = ['today', 'crackers', 'streaks', 'voices', 'karma'];

api.get('/leaderboard', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'You must be signed in to play.' },
      401
    );
  }

  const tabParam = c.req.query('tab') ?? 'today';
  if (!LEADERBOARD_TABS.includes(tabParam as LeaderboardTab)) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Unknown leaderboard tab.' }, 400);
  }
  const tab = tabParam as LeaderboardTab;

  try {
    const challenge = await getCurrentChallenge();
    if (!challenge) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'The vault is not ready yet. Try again shortly.' },
        503
      );
    }

    const leaderboard = await getLeaderboard(tab, playerId, challenge.date);
    return c.json<LeaderboardResponse>({ type: 'leaderboard', ...leaderboard });
  } catch (error) {
    console.error('API leaderboard error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'The vault is stuck. Try again.' },
      500
    );
  }
});

api.post('/share', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'You must be signed in to play.' },
      401
    );
  }

  try {
    const challenge = await getCurrentChallenge();
    if (!challenge) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'The vault is not ready yet. Try again shortly.' },
        503
      );
    }

    if (!isPostFullname(challenge.postId)) {
      return c.json<ShareResponse>({ type: 'share', posted: false });
    }

    const body = await c.req.json<ShareRequest>();
    await reddit.submitComment({ id: challenge.postId, text: body.text });

    return c.json<ShareResponse>({ type: 'share', posted: true });
  } catch (error) {
    console.error('API share error:', error);
    return c.json<ShareResponse>({ type: 'share', posted: false });
  }
});

api.get('/splash', async (c) => {
  try {
    const challenge = await getCurrentChallenge();
    if (!challenge) {
      return c.json<SplashResponse>({ type: 'splash', challengeId: 0, playersCount: 0, successRate: 0 });
    }
    const { playersCount, successRate } = await getSplashStats(challenge.date);
    return c.json<SplashResponse>({
      type: 'splash',
      challengeId: challenge.id,
      playersCount,
      successRate,
    });
  } catch (error) {
    console.error('API splash error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'The vault is stuck. Try again.' },
      500
    );
  }
});

api.get('/secret/reactions', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'You must be signed in to play.' }, 401);
  }

  try {
    const [challenge, status] = await Promise.all([getCurrentChallenge(), getPlayerResultStatus(playerId)]);
    // Gated on `solved`, not merely `finished`: a forced-open (time-out)
    // loss must not see or vote on reactions either (explicit request).
    if (!challenge || !status?.solved) {
      return c.json<ErrorResponse>({ status: 'error', message: 'Crack today\'s vault first.' }, 403);
    }

    const reactionLabels = await getReactionLabelsForCategory(challenge.categoryId);
    const state = await getReactionsState(challenge.id, playerId, reactionLabels);
    return c.json<ReactionsResponse>({ type: 'reactions', ...state });
  } catch (error) {
    console.error('API secret reactions error:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'The vault is stuck. Try again.' }, 500);
  }
});

api.post('/secret/react', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'You must be signed in to play.' }, 401);
  }

  try {
    const [challenge, status] = await Promise.all([getCurrentChallenge(), getPlayerResultStatus(playerId)]);
    // Same gate as the GET above: only a solver may vote a reaction.
    if (!challenge || !status?.solved) {
      return c.json<ErrorResponse>({ status: 'error', message: 'Crack today\'s vault first.' }, 403);
    }

    const body = await c.req.json<ReactionVoteRequest>();
    const reactionLabels = await getReactionLabelsForCategory(challenge.categoryId);
    const outcome = await voteReaction(challenge.id, playerId, body.reaction, reactionLabels);

    if (outcome.status === 'invalid-reaction') {
      return c.json<ErrorResponse>({ status: 'error', message: 'Unknown reaction.' }, 400);
    }
    if (outcome.status === 'already-voted') {
      return c.json<ReactionVoteResponse>({ type: 'reaction-vote', status: 'already-voted' });
    }
    return c.json<ReactionVoteResponse>({ type: 'reaction-vote', status: 'ok', ...outcome.state });
  } catch (error) {
    console.error('API secret react error:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'The vault is stuck. Try again.' }, 500);
  }
});

api.post('/secret/report', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'You must be signed in to play.' }, 401);
  }

  try {
    const challenge = await getCurrentChallenge();
    if (!challenge) {
      return c.json<ErrorResponse>({ status: 'error', message: 'The vault is not ready yet. Try again shortly.' }, 503);
    }
    await reportSecret(challenge.id, playerId);
    return c.json({ status: 'ok' });
  } catch (error) {
    console.error('API secret report error:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'The vault is stuck. Try again.' }, 500);
  }
});

const COMMENT_SORTS: readonly CommentSort[] = ['top', 'new'];

api.get('/comments', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'You must be signed in to play.' }, 401);
  }

  const sortParam = c.req.query('sort') ?? 'top';
  if (!COMMENT_SORTS.includes(sortParam as CommentSort)) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Unknown comment sort.' }, 400);
  }
  const sort = sortParam as CommentSort;

  try {
    const [challenge, status] = await Promise.all([getCurrentChallenge(), getPlayerResultStatus(playerId)]);
    if (!challenge) {
      return c.json<ErrorResponse>({ status: 'error', message: 'The vault is not ready yet. Try again shortly.' }, 503);
    }
    // Gated on `solved`, not just `finished`: a forced-open (time-out) loss
    // must not surface what other players are discussing about today's
    // secret, only actually cracking it does (reactions stay open to everyone
    // who finished, see /secret/reactions below).
    const canComment = status?.solved ?? false;
    if (!canComment) {
      return c.json<CommentListResponse>({ type: 'comments', sort, canComment: false, comments: [] });
    }

    const comments = await listComments(challenge.id, sort, playerId);
    return c.json<CommentListResponse>({
      type: 'comments',
      sort,
      canComment: true,
      comments: comments.map((comment) => ({
        id: comment.id,
        username: comment.username,
        text: comment.text,
        createdAt: comment.createdAt,
        likes: comment.likes,
        likedByYou: comment.likedByYou,
        reportedByYou: comment.reportedByYou,
        postedToReddit: comment.redditCommentId !== null,
      })),
    });
  } catch (error) {
    console.error('API comments list error:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'The vault is stuck. Try again.' }, 500);
  }
});

api.post('/comments', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'You must be signed in to play.' }, 401);
  }

  try {
    const [challenge, status, username] = await Promise.all([
      getCurrentChallenge(),
      getPlayerResultStatus(playerId),
      reddit.getCurrentUsername(),
    ]);
    if (!challenge) {
      return c.json<ErrorResponse>({ status: 'error', message: 'The vault is not ready yet. Try again shortly.' }, 503);
    }
    // Same gate as the GET above: only a solver may post into the discussion.
    if (!status?.solved) {
      return c.json<PostCommentResponse>({ type: 'comment-rejected', reason: 'not-finished' });
    }

    const body = await c.req.json<PostCommentRequest>();
    const outcome = await postComment(challenge, playerId, username ?? 'anonymous', body.text);

    if (outcome.status === 'rejected') {
      return c.json<PostCommentResponse>({ type: 'comment-rejected', reason: outcome.reason });
    }
    return c.json<PostCommentResponse>({
      type: 'comment-posted',
      comment: {
        id: outcome.comment.id,
        username: outcome.comment.username,
        text: outcome.comment.text,
        createdAt: outcome.comment.createdAt,
        likes: outcome.comment.likes,
        likedByYou: outcome.comment.likedByYou,
        reportedByYou: outcome.comment.reportedByYou,
        postedToReddit: outcome.comment.redditCommentId !== null,
      },
    });
  } catch (error) {
    console.error('API comment post error:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'The vault is stuck. Try again.' }, 500);
  }
});

api.post('/comments/:id/like', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'You must be signed in to play.' }, 401);
  }

  try {
    const outcome = await toggleCommentLike(c.req.param('id'), playerId);
    if (!outcome) {
      return c.json<ErrorResponse>({ status: 'error', message: 'Comment not found.' }, 404);
    }
    return c.json<LikeCommentResponse>({ type: 'comment-like', ...outcome });
  } catch (error) {
    console.error('API comment like error:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'The vault is stuck. Try again.' }, 500);
  }
});

api.post('/comments/:id/report', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'You must be signed in to play.' }, 401);
  }

  try {
    const outcome = await reportComment(c.req.param('id'), playerId);
    if (!outcome) {
      return c.json<ErrorResponse>({ status: 'error', message: 'Comment not found.' }, 404);
    }
    return c.json<ReportCommentResponse>({ type: 'comment-report', status: outcome });
  } catch (error) {
    console.error('API comment report error:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'The vault is stuck. Try again.' }, 500);
  }
});

api.get('/categories', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'You must be signed in to play.' }, 401);
  }

  try {
    const categories = await getAvailableCategories();
    return c.json<CategoriesResponse>({ type: 'categories', categories });
  } catch (error) {
    console.error('API categories error:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'The vault is stuck. Try again.' }, 500);
  }
});

api.post('/submissions', async (c) => {
  const playerId = requirePlayerId();
  if (!playerId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'You must be signed in to play.' }, 401);
  }

  try {
    const challenge = await getCurrentChallenge();
    const date = challenge?.date ?? new Date().toISOString().slice(0, 10);
    const body = await c.req.json<CreateSubmissionRequest>();
    const outcome = await createSubmission({ playerId, date, ...body });
    return c.json<CreateSubmissionResponse>({ type: 'submission', ...outcome });
  } catch (error) {
    console.error('API submission error:', error);
    return c.json<ErrorResponse>({ status: 'error', message: 'The vault is stuck. Try again.' }, 500);
  }
});

