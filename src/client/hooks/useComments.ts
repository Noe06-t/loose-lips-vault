import { useCallback, useState } from 'react';
import type { PostCommentRejectionReason, PostCommentRequest, PostCommentResponse } from '../../shared/api.ts';

type CommentsState = {
  posting: boolean;
  rejection: PostCommentRejectionReason | null;
};

const INITIAL_STATE: CommentsState = {
  posting: false,
  rejection: null,
};

/**
 * Posting only: the game's interface never shows the comment thread itself
 * (explicit request), only lets a solver send one, which is published as a
 * real Reddit comment (see postComment in comments.ts) for anyone to read
 * natively on Reddit.
 */
export const useComments = () => {
  const [state, setState] = useState<CommentsState>(INITIAL_STATE);

  const post = useCallback(async (text: string): Promise<PostCommentResponse | null> => {
    setState((previous) => ({ ...previous, posting: true, rejection: null }));
    try {
      const body: PostCommentRequest = { text };
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: PostCommentResponse = await res.json();
      setState((previous) => ({
        ...previous,
        posting: false,
        rejection: data.type === 'comment-rejected' ? data.reason : null,
      }));
      return data;
    } catch (err) {
      console.error('Failed to post comment', err);
      setState((previous) => ({ ...previous, posting: false }));
      return null;
    }
  }, []);

  return { ...state, post };
};
