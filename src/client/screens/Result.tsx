import { useState } from 'react';
import { useResult } from '../hooks/useResult.ts';
import { useCountdown } from '../hooks/useCountdown.ts';
import { LeaderboardTabs } from '../components/LeaderboardTabs.tsx';
import { ShareButton } from '../components/ShareButton.tsx';
import { AnimatedNumber } from '../components/AnimatedNumber.tsx';
import { calculateKarma, formatShareText } from '../../shared/rules.ts';
import type { LeaderboardTab, PlayerGuess } from '../../shared/types.ts';

export type ResultProps = {
  challengeId: number;
  score: number;
  guesses: readonly PlayerGuess[];
  solved: boolean;
  secondsRemaining: number;
  duration: number;
  onBack: () => void;
};

export const Result = ({
  challengeId,
  score,
  guesses,
  solved,
  secondsRemaining,
  duration,
  onBack,
}: ResultProps) => {
  const result = useResult();
  const [tab, setTab] = useState<LeaderboardTab>('today');
  const countdown = useCountdown(result.data?.nextVaultAtMs ?? null);

  const secondsUsed = solved ? Math.max(0, duration - secondsRemaining) : duration;
  const shareText = formatShareText(challengeId, guesses, solved, secondsRemaining);
  const karmaEarned = calculateKarma({ guesses, solved });

  return (
    <div className="flex min-h-screen flex-col items-center gap-6 bg-bg px-4 py-6 text-center">
      <button
        type="button"
        onClick={onBack}
        className="self-start font-body text-sm text-text/60"
      >
        Back Home
      </button>
      <h1 className="font-display text-xl uppercase text-accent">
        {solved ? 'Vault Cracked' : 'Forced Open'}
      </h1>
      <AnimatedNumber value={score} className="font-display text-5xl tabular-nums text-text" />

      {result.error ? (
        <p className="font-display text-xs uppercase text-danger">The vault is stuck. Try again.</p>
      ) : null}

      <div className="flex gap-6">
        <div className="flex flex-col items-center">
          <span className="font-display text-xl tabular-nums text-text">{secondsUsed}s</span>
          <span className="font-body text-xs uppercase text-text/60">Time</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="font-display text-xl tabular-nums text-text">{guesses.length}</span>
          <span className="font-body text-xs uppercase text-text/60">Attempts</span>
        </div>
        {result.data ? (
          <div className="flex flex-col items-center">
            <span className="font-display text-xl tabular-nums text-text">
              {result.data.percentBeaten}%
            </span>
            <span className="font-body text-xs uppercase text-text/60">Beaten</span>
          </div>
        ) : null}
      </div>

      <p className="font-display text-sm uppercase tracking-wide text-highlight">
        +{karmaEarned} Karma
      </p>

      {result.data ? (
        <p className="font-body text-sm text-text/70">
          Streak: {result.data.streak} days &middot; Total Karma: {result.data.karma}
        </p>
      ) : null}

      <LeaderboardTabs tab={tab} onTabChange={setTab} />

      <div className="mt-auto flex w-full flex-col gap-3">
        <ShareButton shareText={shareText} />
        <p className="font-display text-xs uppercase tracking-wide text-text/50">
          Next Vault In {countdown}
        </p>
      </div>
    </div>
  );
};
