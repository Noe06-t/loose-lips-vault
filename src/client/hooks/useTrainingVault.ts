import { useCallback, useState } from 'react';
import { ALPHABET, type SymbolId } from '../../shared/alphabet.ts';
import { computeFeedback, computeGuessPositions } from '../../shared/rules.ts';
import type { GuessWithPositions } from '../../shared/types.ts';

const TRAINING_CODE_LENGTH = 3;

const randomSecret = (): SymbolId[] => {
  const pool = [...ALPHABET];
  const secret: SymbolId[] = [];
  for (let i = 0; i < TRAINING_CODE_LENGTH; i++) {
    const index = Math.floor(Math.random() * pool.length);
    secret.push(pool[index]!);
    pool.splice(index, 1);
  }
  return secret;
};

type TrainingState = {
  secret: SymbolId[];
  currentGuess: SymbolId[];
  guesses: GuessWithPositions[];
  solved: boolean;
  shakeToken: number;
};

const initialState = (): TrainingState => ({
  secret: randomSecret(),
  currentGuess: [],
  guesses: [],
  solved: false,
  shakeToken: 0,
});

/**
 * Entirely client-side practice mode (roadmap SS19, "if time permits"):
 * a shorter 3-character code, no timer, no server round-trip, no effect
 * on streaks, scores or leaderboards.
 */
export const useTrainingVault = () => {
  const [state, setState] = useState<TrainingState>(initialState);

  const pressCharacter = useCallback((character: SymbolId) => {
    setState((previous) => {
      if (previous.solved) return previous;
      if (previous.currentGuess.includes(character)) return previous;
      if (previous.currentGuess.length >= TRAINING_CODE_LENGTH) return previous;
      return { ...previous, currentGuess: [...previous.currentGuess, character] };
    });
  }, []);

  const clearGuess = useCallback(() => {
    setState((previous) => ({ ...previous, currentGuess: [] }));
  }, []);

  const deleteLastCharacter = useCallback(() => {
    setState((previous) => ({
      ...previous,
      currentGuess: previous.currentGuess.slice(0, -1),
    }));
  }, []);

  const unlock = useCallback(() => {
    setState((previous) => {
      if (previous.solved || previous.currentGuess.length !== TRAINING_CODE_LENGTH) {
        return { ...previous, shakeToken: previous.shakeToken + 1 };
      }
      const feedback = computeFeedback(previous.secret, previous.currentGuess);
      const positions = computeGuessPositions(previous.secret, previous.currentGuess);
      const solved = feedback.correct === TRAINING_CODE_LENGTH;
      return {
        ...previous,
        guesses: [
          ...previous.guesses,
          { guess: previous.currentGuess, ...feedback, positions },
        ],
        currentGuess: [],
        solved,
      };
    });
  }, []);

  const restart = useCallback(() => {
    setState(initialState());
  }, []);

  return {
    ...state,
    codeLength: TRAINING_CODE_LENGTH,
    pressCharacter,
    clearGuess,
    deleteLastCharacter,
    unlock,
    restart,
  };
};
