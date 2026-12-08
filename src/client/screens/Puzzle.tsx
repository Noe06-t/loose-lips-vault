import { useEffect, useMemo, useRef } from 'react';
import { usePuzzle } from '../hooks/usePuzzle.ts';
import { useCinematic } from '../hooks/useCinematic.ts';
import { Timer } from '../components/Timer.tsx';
import { CompositionHint } from '../components/CompositionHint.tsx';
import { CodeSlots } from '../components/CodeSlots.tsx';
import { GuessHistory } from '../components/GuessHistory.tsx';
import { Keypad } from '../components/Keypad.tsx';
import { SolutionReveal } from '../components/SolutionReveal.tsx';
import { SecretCard } from '../components/SecretCard.tsx';
import { SecretDiscussion } from '../components/SecretDiscussion.tsx';
import { MuteToggle } from '../components/MuteToggle.tsx';
import { AnimatedNumber } from '../components/AnimatedNumber.tsx';
import { Delete } from 'lucide-react';
import { ChestScene } from '../three/ChestScene.tsx';
import type { ChestGlow } from '../three/Chest.tsx';
import { formatComposition } from '../../shared/rules.ts';
import { CODE_LENGTH } from '../../shared/alphabet.ts';
import type { PlayerGuess } from '../../shared/types.ts';
import { playCorrect, playFail, playInvalid, playMisplaced, playVictory } from '../sound.ts';

const DANGER_THRESHOLD_SECONDS = 10;

export type ResultSnapshot = {
  challengeId: number;
  score: number;
  guesses: PlayerGuess[];
  solved: boolean;
  secondsRemaining: number;
  duration: number;
};

export type PuzzleProps = {
  onSeeResults: (snapshot: ResultSnapshot) => void;
};

export const Puzzle = ({ onSeeResults }: PuzzleProps) => {
  const puzzle = usePuzzle();
  const cinematic = useCinematic(puzzle.finished, puzzle.solved);

  const usedCharacters = useMemo(
    () => new Set(puzzle.currentGuess),
    [puzzle.currentGuess]
  );

  // Drives the chest's 3D "no hits at all" shake, distinct from the invalid-attempt shake.
  // Derived purely from state (no effect needed): grows whenever a new all-miss guess
  // lands, or an invalid attempt is rejected.
  const zeroHitGuessCount = useMemo(
    () => puzzle.guesses.filter((entry) => entry.correct === 0 && entry.misplaced === 0).length,
    [puzzle.guesses]
  );
  const chestShakeToken = puzzle.shakeToken + zeroHitGuessCount;

  const glow: ChestGlow = useMemo(() => {
    if (puzzle.secondsRemaining <= DANGER_THRESHOLD_SECONDS && !puzzle.finished) return 'danger';
    if (!puzzle.lastFeedback) return 'none';
    if (puzzle.lastFeedback.correct > 0) return 'correct';
    if (puzzle.lastFeedback.misplaced > 0) return 'misplaced';
    return 'none';
  }, [puzzle.secondsRemaining, puzzle.finished, puzzle.lastFeedback]);

  // Plays a short tone for each guess outcome (roadmap SS12.5): no setState involved.
  useEffect(() => {
    if (!puzzle.lastFeedback) return;
    if (puzzle.lastFeedback.correct > 0) playCorrect();
    else if (puzzle.lastFeedback.misplaced > 0) playMisplaced();
    else playInvalid();
  }, [puzzle.lastFeedback]);

  const previousShakeToken = useRef(puzzle.shakeToken);
  useEffect(() => {
    if (puzzle.shakeToken !== previousShakeToken.current) {
      previousShakeToken.current = puzzle.shakeToken;
      playInvalid();
    }
  }, [puzzle.shakeToken]);

  const previousStage = useRef(cinematic.stage);
  useEffect(() => {
    if (cinematic.stage === previousStage.current) return;
    previousStage.current = cinematic.stage;
    if (cinematic.stage === 'particles') playVictory();
    else if (cinematic.stage === 'solution' && !puzzle.solved) playFail();
  }, [cinematic.stage, puzzle.solved]);

  if (puzzle.loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
        <div className="h-16 w-16 animate-pulse rounded-card bg-surface" />
        <p className="font-body text-sm text-text/70">Opening the vault...</p>
      </div>
    );
  }

  if (puzzle.error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
        <p className="font-display text-lg uppercase text-danger">
          The vault is stuck. Try again.
        </p>
      </div>
    );
  }

  if (puzzle.finished) {
    const victoryStage = cinematic.stage;
    const showSkip = victoryStage !== 'card';

    return (
      <div
        className={[
          'flex min-h-screen flex-col bg-bg',
          victoryStage === 'particles' && puzzle.solved ? 'animate-victory-shake' : '',
        ].join(' ')}
      >
        <div className="relative h-72 w-full">
          <ChestScene
            filledSlots={CODE_LENGTH}
            glow={puzzle.solved ? 'correct' : 'danger'}
            shakeToken={chestShakeToken}
            cameraZoom={
              victoryStage === 'zoom' ||
              victoryStage === 'open' ||
              victoryStage === 'particles'
                ? 1
                : 0
            }
            lidOpenAmount={victoryStage === 'open' || victoryStage === 'particles' ? 1 : 0}
            showParticles={victoryStage === 'particles'}
            autoRotate={false}
          />
          <div className="absolute left-3 top-3">
            <MuteToggle />
          </div>
          {showSkip ? (
            <button
              type="button"
              onClick={cinematic.skip}
              className="absolute right-3 top-3 rounded-control bg-surface/80 px-3 py-1 font-display text-xs uppercase text-text"
            >
              Skip
            </button>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-6">
          {victoryStage === 'solution' && puzzle.reveal ? (
            <SolutionReveal solution={puzzle.reveal.secretCombination} />
          ) : null}

          {victoryStage === 'card' ? (
            <>
              <h1 className="font-display text-2xl uppercase text-accent">
                {puzzle.solved ? 'Vault Cracked' : 'Forced Open'}
              </h1>
              <AnimatedNumber value={puzzle.score} className="font-display text-4xl tabular-nums text-text" />
              <p className="font-body text-sm text-text/70">
                {puzzle.guesses.length} attempts
              </p>
              {puzzle.reveal ? (
                <SecretCard reveal={puzzle.reveal} />
              ) : (
                <p className="font-body text-sm text-text/60">
                  The vault stays locked. Crack it to read today&apos;s secret.
                </p>
              )}
              {puzzle.solved ? <SecretDiscussion /> : null}
              <div className="flex w-full flex-col gap-3">
                {!puzzle.solved ? (
                  <button
                    type="button"
                    onClick={() => void puzzle.retry()}
                    className="min-h-11 w-full rounded-control bg-accent font-display text-sm uppercase text-bg"
                  >
                    Try Again
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() =>
                    onSeeResults({
                      challengeId: puzzle.challengeId,
                      score: puzzle.score,
                      guesses: puzzle.guesses,
                      solved: puzzle.solved,
                      secondsRemaining: puzzle.secondsRemaining,
                      duration: puzzle.duration,
                    })
                  }
                  className={[
                    'min-h-11 w-full rounded-control font-display text-sm uppercase',
                    puzzle.solved ? 'bg-accent text-bg' : 'bg-surface text-text',
                  ].join(' ')}
                >
                  See Results
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <div className="h-56 w-full">
        <ChestScene
          filledSlots={puzzle.currentGuess.length}
          glow={glow}
          shakeToken={chestShakeToken}
          cameraZoom={0}
          lidOpenAmount={0}
          showParticles={false}
          autoRotate
        />
      </div>

      <div className="flex flex-1 flex-col gap-6 px-4 py-6">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <Timer secondsRemaining={puzzle.secondsRemaining} duration={puzzle.duration} />
          </div>
          <MuteToggle />
        </div>

        <p className="self-center font-display text-xs uppercase tracking-wide text-text/50">
          Attempt #{puzzle.attemptNumber} Today
        </p>

        {puzzle.composition ? (
          <CompositionHint composition={puzzle.composition} />
        ) : null}

        <div className="flex flex-col items-center gap-2">
          <CodeSlots guess={puzzle.currentGuess} shakeToken={puzzle.shakeToken} />
          {puzzle.composition ? (
            <p className="font-body text-xs uppercase tracking-wide text-text/50">
              {formatComposition(puzzle.composition)}
            </p>
          ) : null}
        </div>

        <div className="flex-1 overflow-y-auto">
          <GuessHistory guesses={puzzle.guesses} />
        </div>

        <div className="flex flex-col gap-3">
          <Keypad
            usedCharacters={usedCharacters}
            disabled={puzzle.submitting}
            onPress={puzzle.pressCharacter}
          />
          <div className="flex gap-3">
            <button
              type="button"
              onClick={puzzle.clearGuess}
              disabled={puzzle.submitting || puzzle.currentGuess.length === 0}
              className="min-h-11 flex-1 rounded-control bg-surface font-display text-sm uppercase text-text transition-opacity disabled:opacity-50"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={puzzle.deleteLastCharacter}
              disabled={puzzle.submitting || puzzle.currentGuess.length === 0}
              aria-label="Delete last symbol"
              className="flex min-h-11 w-11 items-center justify-center rounded-control bg-surface text-text transition-opacity disabled:opacity-50"
            >
              <Delete className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => void puzzle.unlock()}
              disabled={puzzle.submitting}
              className="min-h-11 flex-1 rounded-control bg-accent font-display text-sm uppercase text-bg transition-opacity disabled:opacity-50"
            >
              Unlock
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
