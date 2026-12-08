import { useEffect, useState } from 'react';
import type { LeaderboardResponse } from '../../shared/api.ts';
import type { LeaderboardTab } from '../../shared/types.ts';

type LeaderboardState = {
  loading: boolean;
  error: string | null;
  data: LeaderboardResponse | null;
};

export const useLeaderboard = (tab: LeaderboardTab) => {
  const [state, setState] = useState<LeaderboardState>({ loading: true, error: null, data: null });

  useEffect(() => {
    const load = async () => {
      setState((previous) => ({ ...previous, loading: true, error: null }));
      try {
        const res = await fetch(`/api/leaderboard?tab=${tab}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: LeaderboardResponse = await res.json();
        setState({ loading: false, error: null, data });
      } catch (err) {
        console.error('Failed to load leaderboard', err);
        setState({ loading: false, error: 'The vault is stuck. Try again.', data: null });
      }
    };
    void load();
  }, [tab]);

  return state;
};
