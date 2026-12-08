import { useEffect, useMemo, useRef } from 'react';
import { Delete } from 'lucide-react';
import { useTrainingVault } from '../hooks/useTrainingVault.ts';
import { CodeSlots } from '../components/CodeSlots.tsx';
import { GuessHistory } from '../components/GuessHistory.tsx';
import { Keypad } from '../components/Keypad.tsx';
import { MuteToggle } from '../components/MuteToggle.tsx';
import { playCorrect, playInvalid, playMisplaced, playVictory } from '../sound.ts';

export type TrainingVaultProps = {
  onDone: () => void;
};

export const TrainingVault = ({ onDone }: TrainingVaultProps) => {
  const training = useTrainingVault();
  const usedCharacters = useMemo(() => new Set(training.currentGuess), [training.currentGuess]);

  const previousGuessCount = useRef(training.guesses.length);
  useEffect(() => {
    if (training.guesses.length === previousGuessCount.current) return;
    previousGuessCount.current = training.guesses.length;
    const lastGuess = training.guesses[training.guesses.length - 1];
    if (!lastGuess) return;
    if (training.solved) playVictory();
    else if (lastGuess.correct > 0) playCorrect();
    else if (lastGuess.misplaced > 0) playMisplaced();
    else playInvalid();
  }, [training.guesses, training.solved]);

  return (
    <div className="flex min-h-screen flex-col bg-bg px-4 py-6">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onDone} className="font-body text-sm text-text/60">
          Back
        </button>
        <span className="font-display text-xs uppercase tracking-wide text-accent">
          Training Vault
        </span>
        <MuteToggle />
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-6">
        <p className="font-body text-xs uppercase tracking-wide text-text/50">
          No timer. 3 characters, no repeats.
        </p>
        <CodeSlots guess={training.currentGuess} shakeToken={training.shakeToken} length={training.codeLength} />

        {training.solved ? (
          <div className="flex flex-col items-center gap-3">
            <p className="font-display text-xl uppercase text-accent">Cracked It</p>
            <button
              type="button"
              onClick={training.restart}
              className="min-h-11 rounded-control bg-accent px-6 font-display text-sm uppercase text-bg"
            >
              Play Again
            </button>
          </div>
        ) : (
          <div className="w-full flex-1 overflow-y-auto">
            <GuessHistory guesses={training.guesses} />
          </div>
        )}
      </div>

      {!training.solved ? (
        <div className="flex flex-col gap-3">
          <Keypad usedCharacters={usedCharacters} onPress={training.pressCharacter} />
          <div className="flex gap-3">
            <button
              type="button"
              onClick={training.clearGuess}
              disabled={training.currentGuess.length === 0}
              className="min-h-11 flex-1 rounded-control bg-surface font-display text-sm uppercase text-text transition-opacity disabled:opacity-50"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={training.deleteLastCharacter}
              disabled={training.currentGuess.length === 0}
              aria-label="Delete last symbol"
              className="flex min-h-11 w-11 items-center justify-center rounded-control bg-surface text-text transition-opacity disabled:opacity-50"
            >
              <Delete className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={training.unlock}
              className="min-h-11 flex-1 rounded-control bg-accent font-display text-sm uppercase text-bg"
            >
              Unlock
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};
