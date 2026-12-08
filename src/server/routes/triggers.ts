import { Hono } from 'hono';
import type { OnAppInstallRequest, OnCommentSubmitRequest, TriggerResponse } from '@devvit/web/shared';
import { createNextDailyChallenge, getCurrentChallenge } from '../challenge.ts';
import { removeSpoilerRedditComment } from '../comments.ts';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    const input = await c.req.json<OnAppInstallRequest>();
    const challenge = await createNextDailyChallenge();

    return c.json<TriggerResponse>(
      {
        status: 'success',
        message: `Vault #${challenge.id} created with post ${challenge.postId} (trigger: ${input.type})`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating the first daily challenge: ${error}`);
    return c.json<TriggerResponse>(
      {
        status: 'error',
        message: 'Failed to create the first daily challenge',
      },
      400
    );
  }
});

/**
 * Anti-spoiler filter on native Reddit comments (roadmap SS9): removes any
 * comment under the day's post that contains the current secret code, with
 * or without separators. The in-game comment composer runs the same check
 * before a comment is ever created (see comments.ts#postComment).
 */
triggers.post('/on-comment-submit', async (c) => {
  try {
    const input = await c.req.json<OnCommentSubmitRequest>();
    const commentId = input.comment?.id;
    const postId = input.post?.id;
    if (!commentId || !postId) {
      return c.json<TriggerResponse>({ status: 'success' }, 200);
    }

    const challenge = await getCurrentChallenge();
    if (challenge && challenge.postId === postId) {
      await removeSpoilerRedditComment(commentId, challenge.secretCombination);
    }

    return c.json<TriggerResponse>({ status: 'success' }, 200);
  } catch (error) {
    console.error('Error running the anti-spoiler comment filter:', error);
    return c.json<TriggerResponse>({ status: 'error', message: 'Anti-spoiler filter failed' }, 400);
  }
});
