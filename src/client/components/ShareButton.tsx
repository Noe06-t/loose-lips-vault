import { useState } from 'react';
import { showToast } from '@devvit/web/client';
import type { ShareRequest, ShareResponse } from '../../shared/api.ts';

export type ShareButtonProps = {
  shareText: string;
};

export const ShareButton = ({ shareText }: ShareButtonProps) => {
  const [sharing, setSharing] = useState(false);

  const share = async () => {
    setSharing(true);
    try {
      const body: ShareRequest = { text: shareText };
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data: ShareResponse = await res.json();
      showToast(data.posted ? 'Shared to the comments!' : 'Could not share. Try again.');
    } catch (err) {
      console.error('Failed to share', err);
      showToast('Could not share. Try again.');
    } finally {
      setSharing(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void share()}
      disabled={sharing}
      className="min-h-11 w-full rounded-control bg-accent font-display text-sm uppercase text-bg transition-opacity disabled:opacity-50"
    >
      Share
    </button>
  );
};
