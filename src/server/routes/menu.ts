import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createNextDailyChallenge } from '../challenge.ts';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const challenge = await createNextDailyChallenge();

    return c.json<UiResponse>(
      {
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${challenge.postId}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating the next vault: ${error}`);
    return c.json<UiResponse>(
      {
        showToast: 'Failed to create the next vault',
      },
      400
    );
  }
});
