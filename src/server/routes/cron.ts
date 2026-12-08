import { Hono } from 'hono';
import { createNextDailyChallenge } from '../challenge.ts';

export const cron = new Hono();

cron.post('/daily-challenge', async (c) => {
  try {
    const challenge = await createNextDailyChallenge();
    return c.json({ status: 'success', challengeId: challenge.id, postId: challenge.postId }, 200);
  } catch (error) {
    console.error('Error creating the daily challenge:', error);
    return c.json({ status: 'error', message: 'Failed to create the daily challenge' }, 400);
  }
});
