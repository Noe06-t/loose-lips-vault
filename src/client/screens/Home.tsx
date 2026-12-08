import { ChestScene } from '../three/ChestScene.tsx';
import { useHome } from '../hooks/useHome.ts';
import { MuteToggle } from '../components/MuteToggle.tsx';

export type HomeProps = {
  onPlay: () => void;
  onSeeResult: () => void;
  onFillVault: () => void;
  onTraining: () => void;
  onLeaderboard: () => void;
};

export const Home = ({
  onPlay,
  onSeeResult,
  onFillVault,
  onTraining,
  onLeaderboard,
}: HomeProps) => {
  const home = useHome();

  if (home.loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
        <div className="h-16 w-16 animate-pulse rounded-card bg-surface" />
        <p className="font-body text-sm text-text/70">Opening the vault...</p>
      </div>
    );
  }

  if (home.error || !home.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
        <p className="font-display text-lg uppercase text-danger">
          The vault is stuck. Try again.
        </p>
      </div>
    );
  }

  // Only a crack locks the day: a forced-open (time-out) loss may still
  // retry (unlimited same-day replays, explicit request), so only `solved`
  // sends the player to their final result instead of back into the vault.
  const canSeeResult = home.data.alreadyPlayed && home.data.solved;
  const canRetry = home.data.alreadyPlayed && home.data.finished && !home.data.solved;
  const playLabel = canSeeResult ? 'See My Result' : canRetry ? 'Play Again' : 'Play';

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <div className="relative h-64 w-full">
        <div className="absolute right-3 top-3 z-10">
          <MuteToggle />
        </div>
        <ChestScene
          filledSlots={0}
          glow="none"
          shakeToken={0}
          cameraZoom={0}
          lidOpenAmount={0}
          showParticles={false}
          autoRotate
        />
      </div>

      <div className="flex flex-1 flex-col items-center gap-6 px-6 py-6 text-center">
        <h1 className="font-display text-2xl uppercase tracking-wide text-text">Loose Lips</h1>
        <p className="font-display text-xs uppercase tracking-wide text-accent">
          Vault #{home.data.challengeId}
        </p>

        <div className="flex gap-6">
          <div className="flex flex-col items-center">
            <span className="font-display text-2xl tabular-nums text-highlight">{home.data.streak}</span>
            <span className="font-body text-xs uppercase text-text/60">Streak</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="font-display text-2xl tabular-nums text-text">{home.data.bestScore}</span>
            <span className="font-body text-xs uppercase text-text/60">Best Score</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="font-display text-2xl tabular-nums text-text">
              {home.data.vaultsCracked}
            </span>
            <span className="font-body text-xs uppercase text-text/60">Cracked</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="font-display text-2xl tabular-nums text-highlight">
              {home.data.karma}
            </span>
            <span className="font-body text-xs uppercase text-text/60">Karma</span>
          </div>
        </div>

        <div className="mt-auto flex w-full flex-col gap-3">
          <button
            type="button"
            onClick={canSeeResult ? onSeeResult : onPlay}
            className="min-h-11 w-full rounded-control bg-accent font-display text-sm uppercase text-bg"
          >
            {playLabel}
          </button>
          <button
            type="button"
            onClick={onFillVault}
            className="min-h-11 w-full rounded-control bg-surface font-display text-sm uppercase text-text"
          >
            Fill a Vault
          </button>
          <button
            type="button"
            onClick={onTraining}
            className="min-h-11 w-full rounded-control bg-surface font-display text-xs uppercase text-text/70"
          >
            Training Vault
          </button>
          <button
            type="button"
            onClick={onLeaderboard}
            className="min-h-11 w-full rounded-control bg-surface font-display text-xs uppercase text-text/70"
          >
            Leaderboard
          </button>
        </div>
      </div>
    </div>
  );
};
