import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { Lock } from 'lucide-react';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { SplashResponse } from '../shared/api.ts';

const useSplashStats = () => {
  const [stats, setStats] = useState<SplashResponse | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/splash');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: SplashResponse = await res.json();
        setStats(data);
      } catch (err) {
        console.error('Failed to load splash stats', err);
      }
    };
    void load();
  }, []);

  return stats;
};

export const Splash = () => {
  const stats = useSplashStats();

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4 py-6">
      <div className="w-full max-w-sm rounded-card border-2 border-accent/20 bg-surface">
        <div className="flex items-center justify-between border-b-2 border-accent/20 px-4 py-2">
          <span className="font-display text-xs uppercase tracking-wide text-text/60">
            r/LooseLipsDaily
          </span>
          <span className="rounded-control border-2 border-highlight/40 bg-highlight/10 px-2 py-0.5 font-display text-[10px] uppercase tracking-wide text-highlight">
            Daily Game
          </span>
        </div>

        <div className="relative flex h-32 items-center justify-center border-b-2 border-accent/20 bg-bg">
          <div className="flex h-16 w-16 items-center justify-center rounded-control border-2 border-accent bg-surface">
            <Lock className="h-7 w-7 text-accent" aria-hidden="true" />
          </div>
          <span className="absolute bottom-2 right-3 font-display text-[10px] uppercase tracking-wide text-accent">
            5-Char Code
          </span>
        </div>

        <div className="flex flex-col gap-4 p-5 text-center">
          <div>
            <h1 className="font-wordmark text-3xl font-extrabold uppercase tracking-wide text-text">
              Loose Lips
            </h1>
            <p className="mt-1 font-body text-sm text-text/70">Crack the code. Spill the secret.</p>
          </div>

          <p className="font-display text-xs uppercase tracking-wide text-accent">
            Vault #{stats?.challengeId ?? '...'}
          </p>

          <div className="grid grid-cols-2 overflow-hidden rounded-control border-2 border-accent/20">
            <div className="flex flex-col gap-0.5 border-r-2 border-accent/20 px-3 py-2">
              <span className="font-display text-[10px] uppercase tracking-wide text-text/50">
                Players Today
              </span>
              <span className="font-display text-lg tabular-nums text-text">
                {stats?.playersCount ?? '...'}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 px-3 py-2">
              <span className="font-display text-[10px] uppercase tracking-wide text-text/50">
                Success Rate
              </span>
              <span className="font-display text-lg tabular-nums text-highlight">
                {stats ? `${stats.successRate}%` : '...'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={(event) => requestExpandedMode(event.nativeEvent, 'game')}
            className="flex min-h-11 items-center justify-center gap-2 rounded-control bg-accent px-6 font-display text-sm uppercase text-bg"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            Crack the Vault
          </button>
        </div>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
