import { showToast } from '@devvit/web/client';
import { useReactions } from '../hooks/useReactions.ts';
import { useComments } from '../hooks/useComments.ts';
import { ReactionBar } from './ReactionBar.tsx';
import { CommentInput } from './CommentInput.tsx';
import type { PostCommentRejectionReason } from '../../shared/api.ts';

const REJECTION_MESSAGES: Record<PostCommentRejectionReason, string> = {
  'not-finished': 'Crack today\'s vault first.',
  'too-short': 'Say a little more.',
  'too-long': 'That\'s too long.',
  'no-spoilers': 'That looks like the code. No spoilers.',
  'forbidden-content': 'No links, emails or usernames.',
  'rate-limited': 'Slow down a little.',
  'daily-limit-reached': 'You\'ve said enough for today.',
};

/**
 * Reactions and a one-way comment box under the revealed secret (roadmap
 * SS6.3). The caller (Puzzle.tsx) only mounts this once the player has
 * actually solved today's vault: a forced-open (time-out) player must not
 * see or vote anything here (explicit request), so this component assumes
 * it is never rendered otherwise. The comment thread is never shown back in
 * the game's own interface (explicit request: only hide the thread, the
 * input itself must stay) — a sent comment only exists as a real Reddit
 * comment under the daily post, read there like any other.
 */
export const SecretDiscussion = () => {
  const reactions = useReactions();
  const comments = useComments();

  const handleSubmit = async (text: string) => {
    const result = await comments.post(text);
    if (!result) {
      showToast('The vault is stuck. Try again.');
    } else if (result.type === 'comment-rejected') {
      showToast(REJECTION_MESSAGES[result.reason]);
    } else if (result.comment.postedToReddit) {
      showToast('Posted to the discussion on Reddit.');
    } else {
      // `postComment` always saves the comment internally even when both
      // Reddit publish attempts fail (see comments.ts): this must say so
      // instead of claiming success regardless (the exact bug reported:
      // the toast always said "posted" even when Reddit publishing failed).
      showToast('Saved, but could not publish to Reddit. Check the server logs.');
    }
  };

  return (
    <div className="flex w-full flex-col gap-4">
      {reactions.loading ? null : (
        <ReactionBar
          reactions={reactions.reactions}
          counts={reactions.counts}
          totalVotes={reactions.totalVotes}
          yourReaction={reactions.yourReaction}
          voting={reactions.voting}
          onVote={reactions.vote}
        />
      )}

      <CommentInput disabled={comments.posting} onSubmit={(text) => void handleSubmit(text)} />
    </div>
  );
};
