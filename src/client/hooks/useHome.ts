import { useCallback, useEffect, useState } from 'react';
import type { HomeResponse } from '../../shared/api.ts';

type HomeState = {
  loading: boolean;
  error: string | null;
  data: HomeResponse | null;
};

export const useHome = () => {
  const [state, setState] = useState<HomeState>({ loading: true, error: null, data: null });

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/home');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: HomeResponse = await res.json();
      setState({ loading: false, error: null, data });
    } catch (err) {
      console.error('Failed to load home', err);
      setState({ loading: false, error: 'The vault is stuck. Try again.', data: null });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch on mount
    void refresh();
  }, [refresh]);

  return { ...state, refresh };
};
