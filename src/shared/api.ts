import type { SymbolId } from './alphabet.ts';
import type {
  Category,
  Comment,
  CommentSort,
  Composition,
  GuessPositionStatus,
  GuessWithPositions,
  Leaderboard,
  LeaderboardTab,
} from './types.ts';

export type Reveal = {
  secretCombination: SymbolId[];
  secretText: string;
  categoryId: string;
  categoryDayTitle: string;
};

export type PuzzleInitResponse = {
  type: 'puzzle-init';
  challengeId: number;
  composition: Composition;
  duration: number;
  startedAt: number;
  secondsRemaining: number;
  guesses: GuessWithPositions[];
  solved: boolean;
  finished: boolean;
  score: number;
  attemptNumber: number;
  username: string;
  secretCombination: SymbolId[] | null;
  secretText: string | null;
  categoryId: string | null;
  categoryDayTitle: string | null;
};

export type PuzzleGuessRequest = {
  guess: SymbolId[];
};

export type PuzzleGuessResponse =
  | {
      type: 'puzzle-guess';
      status: 'ok';
      correct: number;
      misplaced: number;
      positions: GuessPositionStatus[];
      solved: boolean;
      finished: boolean;
      secondsRemaining: number;
      score: number;
      reveal: Reveal | null;
    }
  | {
      type: 'puzzle-guess';
      status: 'time-expired';
      payload: Omit<PuzzleInitResponse, 'type' | 'username'>;
    };

export type HomeResponse = {
  type: 'home';
  challengeId: number;
  alreadyPlayed: boolean;
  finished: boolean;
  solved: boolean;
  score: number;
  streak: number;
  bestScore: number;
  vaultsCracked: number;
  karma: number;
};

export type ResultResponse = {
  type: 'result';
  percentBeaten: number;
  streak: number;
  bestScore: number;
  vaultsCracked: number;
  karma: number;
  nextVaultAtMs: number;
};

export type LeaderboardResponse = {
  type: 'leaderboard';
} & Leaderboard;

export type LeaderboardRequestQuery = {
  tab: LeaderboardTab;
};

export type ShareRequest = {
  text: string;
};

export type ShareResponse = {
  type: 'share';
  posted: boolean;
};

export type SplashResponse = {
  type: 'splash';
  challengeId: number;
  playersCount: number;
  successRate: number;
};

export type ReactionsState = {
  counts: Record<string, number>;
  totalVotes: number;
  yourReaction: string | null;
};

export type ReactionsResponse = {
  type: 'reactions';
} & ReactionsState;

export type ReactionVoteRequest = {
  reaction: string;
};

export type ReactionVoteResponse =
  | ({ type: 'reaction-vote'; status: 'ok' } & ReactionsState)
  | { type: 'reaction-vote'; status: 'already-voted' };

export type CommentView = Pick<Comment, 'id' | 'username' | 'text' | 'createdAt' | 'likes'> & {
  likedByYou: boolean;
  reportedByYou: boolean;
  /** Whether this also exists as a real Reddit comment under the daily post, not only in-game. */
  postedToReddit: boolean;
};

export type CommentListResponse = {
  type: 'comments';
  sort: CommentSort;
  canComment: boolean;
  comments: CommentView[];
};

export type PostCommentRequest = {
  text: string;
};

export type PostCommentRejectionReason =
  | 'not-finished'
  | 'too-short'
  | 'too-long'
  | 'no-spoilers'
  | 'forbidden-content'
  | 'rate-limited'
  | 'daily-limit-reached';

export type PostCommentResponse =
  | { type: 'comment-posted'; comment: CommentView }
  | { type: 'comment-rejected'; reason: PostCommentRejectionReason };

export type LikeCommentResponse = {
  type: 'comment-like';
  likes: number;
  likedByYou: boolean;
};

export type ReportCommentResponse = {
  type: 'comment-report';
  status: 'ok' | 'already-reported';
};

export type CategoryOption = Pick<Category, 'id' | 'name' | 'dayTitle' | 'icon' | 'reactions'>;

export type CategoriesResponse = {
  type: 'categories';
  categories: CategoryOption[];
};

export type CreateSubmissionRequest = {
  categoryId: string | null;
  newCategoryName: string | null;
  newCategoryIcon: string | null;
  text: string;
};

export type CreateSubmissionRejectionReason =
  | 'invalid-category'
  | 'invalid-category-name'
  | 'invalid-category-icon'
  | 'too-short'
  | 'too-long'
  | 'forbidden-content'
  | 'daily-limit-reached'
  | 'author-banned';

export type CreateSubmissionResponse =
  | { type: 'submission'; status: 'queued' }
  | { type: 'submission'; status: 'rejected'; reason: CreateSubmissionRejectionReason };

