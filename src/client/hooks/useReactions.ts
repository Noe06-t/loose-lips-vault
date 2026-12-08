import { useCallback, useEffect, useState } from 'react';
import type { ReactionVoteRequest, ReactionVoteResponse, ReactionsResponse } from '../../shared/api.ts';

type ReactionsHookState = {
  loading: boolean;
  counts: Record<string, number>;
  totalVotes: number;
  yourReaction: string | null;
  voting: boolean;
};

const INITIAL_STATE: ReactionsHookState = {
  loading: true,
  counts: {},
  totalVotes: 0,
  yourReaction: null,
  voting: false,
};

export const useReactions = () => {
  const [state, setState] = useState<ReactionsHookState>(INITIAL_STATE);

  const fetchReactions = useCallback(async () => {
    try {
      const res = await fetch('/api/secret/reactions');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: ReactionsResponse = await res.json();
      setState((previous) => ({
        ...previous,
        loading: false,
        counts: data.counts,
        totalVotes: data.totalVotes,
        yourReaction: data.yourReaction,
      }));
    } catch (err) {
      console.error('Failed to load reactions', err);
      setState((previous) => ({ ...previous, loading: false }));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch on mount
    void fetchReactions();
  }, [fetchReactions]);

  const vote = useCallback(async (reaction: string) => {
    setState((previous) => ({ ...previous, voting: true }));
    try {
      const body: ReactionVoteRequest = { reaction };
      const res = await fetch('/api/secret/react', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: ReactionVoteResponse = await res.json();
      if (data.status === 'ok') {
        setState((previous) => ({
          ...previous,
          voting: false,
          counts: data.counts,
          totalVotes: data.totalVotes,
          yourReaction: data.yourReaction,
        }));
      } else {
        setState((previous) => ({ ...previous, voting: false }));
      }
    } catch (err) {
      console.error('Failed to vote', err);
      setState((previous) => ({ ...previous, voting: false }));
    }
  }, []);

  return { ...state, reactions: Object.keys(state.counts), vote };
};
