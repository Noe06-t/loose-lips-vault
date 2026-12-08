import { useEffect, useState } from 'react';
import type { ResultResponse } from '../../shared/api.ts';

type ResultState = {
  loading: boolean;
  error: string | null;
  data: ResultResponse | null;
};

export const useResult = () => {
  const [state, setState] = useState<ResultState>({ loading: true, error: null, data: null });

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/result');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: ResultResponse = await res.json();
        setState({ loading: false, error: null, data });
      } catch (err) {
        console.error('Failed to load result', err);
        setState({ loading: false, error: 'The vault is stuck. Try again.', data: null });
      }
    };
    void load();
  }, []);

  return state;
};
