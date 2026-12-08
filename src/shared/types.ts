import type { SymbolId } from './alphabet.ts';

export type Code = SymbolId[];

export type Composition = {
  symbols: number;
  letters: number;
  digits: number;
};

export type GuessFeedback = {
  guess: SymbolId[];
  correct: number;
  misplaced: number;
};

export type CategoryType = 'official' | 'player';

export type CategoryId = 'unpopular-opinion' | 'confession' | 'no-judgment-zone' | string;

export type Category = {
  id: CategoryId;
  name: string;
  dayTitle: string;
  icon: string;
  reactions: readonly [string, string, string];
  type: CategoryType;
  status: 'pending' | 'approved' | 'rejected';
  lastUsedAt: number | null;
};

export type SubmissionStatus = 'pending' | 'approved' | 'rejected' | 'published';

export type Submission = {
  id: string;
  categoryId: CategoryId;
  text: string;
  status: SubmissionStatus;
  submittedAt: number;
  publishedAt: number | null;
};

export type DailyChallenge = {
  id: number;
  date: string;
  submissionId: string;
  categoryId: CategoryId;
  text: string;
  composition: Composition;
  duration: number;
};

export type PublicDailyChallenge = Omit<DailyChallenge, 'text'> & {
  categoryDayTitle: string;
};

export type PlayerGuess = {
  guess: SymbolId[];
  correct: number;
  misplaced: number;
};

/** Per-slot feedback for a guess: whether that symbol lands in the right slot, elsewhere in the code, or not at all. */
export type GuessPositionStatus = 'correct' | 'misplaced' | 'absent';

export type GuessWithPositions = PlayerGuess & {
  positions: GuessPositionStatus[];
};

export type PlayerResult = {
  playerId: string;
  challengeId: number;
  startedAt: number;
  guesses: PlayerGuess[];
  solved: boolean;
  timeRemainingSeconds: number;
  score: number;
  finishedAt: number | null;
  /** Which attempt this is today: a forced-open loss may retry (new round, same code); a crack locks the day. */
  attempt: number;
};

export type ReactionId = string;

export type Reaction = {
  challengeId: number;
  counts: Record<ReactionId, number>;
  totalVotes: number;
};

export type Comment = {
  id: string;
  challengeId: number;
  playerId: string;
  username: string;
  text: string;
  createdAt: number;
  likes: number;
  reports: number;
  status: 'visible' | 'hidden' | 'removed';
  redditCommentId: string | null;
};

export type PlayerStats = {
  playerId: string;
  streak: number;
  openStreak: number;
  bestScore: number;
  gamesPlayed: number;
  vaultsCracked: number;
  voiceDays: number;
  commentsPosted: number;
  karma: number;
};

export type LeaderboardTab = 'today' | 'crackers' | 'streaks' | 'voices' | 'karma';

export type CommentSort = 'top' | 'new';

export type LeaderboardEntry = {
  rank: number;
  username: string;
  value: number;
};

export type Leaderboard = {
  tab: LeaderboardTab;
  top: LeaderboardEntry[];
  you: (LeaderboardEntry & { playerId: string }) | null;
};
