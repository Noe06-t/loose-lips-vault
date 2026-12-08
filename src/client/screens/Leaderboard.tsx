import { useState } from 'react';
import { LeaderboardTabs } from '../components/LeaderboardTabs.tsx';
import type { LeaderboardTab } from '../../shared/types.ts';

export type LeaderboardProps = {
  onDone: () => void;
};

export const Leaderboard = ({ onDone }: LeaderboardProps) => {
  const [tab, setTab] = useState<LeaderboardTab>('today');

  return (
    <div className="flex min-h-screen flex-col gap-6 bg-bg px-6 py-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-lg uppercase text-text">Leaderboard</h1>
        <button type="button" onClick={onDone} className="font-body text-sm text-text/60">
          Close
        </button>
      </div>

      <LeaderboardTabs tab={tab} onTabChange={setTab} />
    </div>
  );
};
