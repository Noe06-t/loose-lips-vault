import { Crown } from 'lucide-react';
import { useLeaderboard } from '../hooks/useLeaderboard.ts';
import type { LeaderboardTab } from '../../shared/types.ts';

const TABS: { id: LeaderboardTab; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'crackers', label: 'Crackers' },
  { id: 'streaks', label: 'Streaks' },
  { id: 'voices', label: 'Voices' },
  { id: 'karma', label: 'Karma' },
];

export type LeaderboardTabsProps = {
  tab: LeaderboardTab;
  onTabChange: (tab: LeaderboardTab) => void;
};

export const LeaderboardTabs = ({ tab, onTabChange }: LeaderboardTabsProps) => {
  const leaderboard = useLeaderboard(tab);

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex gap-2" role="tablist" aria-label="Leaderboards">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => onTabChange(item.id)}
            className={[
              'min-h-11 flex-1 rounded-control font-display text-xs uppercase transition-colors',
              tab === item.id ? 'bg-accent text-bg' : 'bg-surface text-text',
            ].join(' ')}
          >
            {item.label}
          </button>
        ))}
      </div>

      {leaderboard.loading ? (
        <p className="text-center font-body text-sm text-text/60">Loading...</p>
      ) : leaderboard.error ? (
        <p className="text-center font-display text-sm uppercase text-danger">
          The vault is stuck. Try again.
        </p>
      ) : leaderboard.data && leaderboard.data.top.length === 0 ? (
        <p className="text-center font-body text-sm text-text/60">Be the first to crack it.</p>
      ) : leaderboard.data ? (
        <ul className="flex flex-col gap-1">
          {leaderboard.data.top.map((entry) => (
            <li
              key={entry.rank}
              className="flex items-center justify-between rounded-control bg-surface px-3 py-2"
            >
              <span className="flex items-center gap-2 font-body text-sm text-text">
                <span className="w-5 text-right tabular-nums text-text/60">{entry.rank}</span>
                {entry.rank === 1 ? (
                  <Crown className="h-4 w-4 text-highlight" aria-hidden="true" />
                ) : null}
                {entry.username}
              </span>
              <span className="font-display text-sm tabular-nums text-text">{entry.value}</span>
            </li>
          ))}
          {leaderboard.data.you ? (
            <li className="flex items-center justify-between rounded-control border-2 border-accent/60 bg-surface px-3 py-2">
              <span className="font-body text-sm text-text">
                YOU &middot; #{leaderboard.data.you.rank}
              </span>
              <span className="font-display text-sm tabular-nums text-text">
                {leaderboard.data.you.value}
              </span>
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
};
