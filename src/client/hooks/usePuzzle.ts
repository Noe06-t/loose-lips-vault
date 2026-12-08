import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  PuzzleGuessRequest,
  PuzzleGuessResponse,
  PuzzleInitResponse,
  Reveal,
} from '../../shared/api.ts';
import type { Composition, GuessWithPositions } from '../../shared/types.ts';
import { CODE_LENGTH, type SymbolId } from '../../shared/alphabet.ts';

export type LastFeedback = {
  token: number;
  correct: number;
  misplaced: number;
};

type PuzzleState = {
  loading: boolean;
  error: string | null;
  challengeId: number;
  composition: Composition | null;
  duration: number;
  secondsRemaining: number;
  guesses: GuessWithPositions[];
  currentGuess: SymbolId[];
  solved: boolean;
  finished: boolean;
  score: number;
  attemptNumber: number;
  shakeToken: number;
  submitting: boolean;
  reveal: Reveal | null;
  lastFeedback: LastFeedback | null;
};

const INITIAL_STATE: PuzzleState = {
  loading: true,
  error: null,
  challengeId: 0,
  composition: null,
  duration: 0,
  secondsRemaining: 0,
  guesses: [],
  currentGuess: [],
  solved: false,
  finished: false,
  score: 0,
  attemptNumber: 1,
  shakeToken: 0,
  submitting: false,
  reveal: null,
  lastFeedback: null,
};

export const usePuzzle = () => {
  const [state, setState] = useState<PuzzleState>(INITIAL_STATE);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const applyInit = useCallback((data: PuzzleInitResponse) => {
    setState((previous) => ({
      ...previous,
      loading: false,
      error: null,
      challengeId: data.challengeId,
      composition: data.composition,
      duration: data.duration,
      secondsRemaining: data.secondsRemaining,
      guesses: data.guesses,
      solved: data.solved,
      finished: data.finished,
      score: data.score,
      attemptNumber: data.attemptNumber,
      // Gated on `solved`, not `finished`: the server only ever sends real
      // values here once the vault is actually cracked (null otherwise).
      reveal: data.solved
        ? {
            secretCombination: data.secretCombination ?? [],
            secretText: data.secretText ?? '',
            categoryId: data.categoryId ?? '',
            categoryDayTitle: data.categoryDayTitle ?? '',
          }
        : previous.reveal,
    }));
  }, []);

  const fetchInit = useCallback(async () => {
    try {
      const res = await fetch('/api/puzzle/init');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: PuzzleInitResponse = await res.json();
      applyInit(data);
    } catch (err) {
      console.error('Failed to init puzzle', err);
      setState((previous) => ({
        ...previous,
        loading: false,
        error: 'The vault is stuck. Try again.',
      }));
    }
  }, [applyInit]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch on mount
    void fetchInit();
  }, [fetchInit]);

  // Local countdown so the timer feels responsive between server round-trips.
  useEffect(() => {
    if (state.loading || state.finished) return;
    const interval = setInterval(() => {
      setState((previous) => {
        if (previous.finished) return previous;
        if (previous.secondsRemaining <= 0) {
          void fetchInit();
          return previous;
        }
        return { ...previous, secondsRemaining: previous.secondsRemaining - 1 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [state.loading, state.finished, fetchInit]);

  const pressCharacter = useCallback((character: SymbolId) => {
    setState((previous) => {
      if (previous.finished || previous.submitting) return previous;
      if (previous.currentGuess.includes(character)) return previous;
      if (previous.currentGuess.length >= CODE_LENGTH) return previous;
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

  const triggerShake = useCallback(() => {
    setState((previous) => ({ ...previous, shakeToken: previous.shakeToken + 1 }));
  }, []);

  const unlock = useCallback(async () => {
    const current = stateRef.current;
    if (current.finished || current.submitting) return;
    if (current.currentGuess.length !== CODE_LENGTH) {
      triggerShake();
      return;
    }

    setState((previous) => ({ ...previous, submitting: true }));
    try {
      const body: PuzzleGuessRequest = { guess: current.currentGuess };
      const res = await fetch('/api/puzzle/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.status === 400) {
        triggerShake();
        setState((previous) => ({ ...previous, submitting: false }));
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data: PuzzleGuessResponse = await res.json();
      if (data.status === 'time-expired') {
        setState((previous) => ({
          ...previous,
          submitting: false,
          currentGuess: [],
          challengeId: data.payload.challengeId,
          composition: data.payload.composition,
          duration: data.payload.duration,
          secondsRemaining: data.payload.secondsRemaining,
          guesses: data.payload.guesses,
          solved: data.payload.solved,
          finished: data.payload.finished,
          score: data.payload.score,
          attemptNumber: data.payload.attemptNumber,
          reveal: data.payload.solved
            ? {
                secretCombination: data.payload.secretCombination ?? [],
                secretText: data.payload.secretText ?? '',
                categoryId: data.payload.categoryId ?? '',
                categoryDayTitle: data.payload.categoryDayTitle ?? '',
              }
            : previous.reveal,
        }));
        return;
      }

      setState((previous) => ({
        ...previous,
        submitting: false,
        currentGuess: [],
        guesses: [
          ...previous.guesses,
          {
            guess: current.currentGuess,
            correct: data.correct,
            misplaced: data.misplaced,
            positions: data.positions,
          },
        ],
        solved: data.solved,
        finished: data.finished,
        secondsRemaining: data.secondsRemaining,
        score: data.score,
        reveal: data.reveal ?? previous.reveal,
        lastFeedback: {
          token: previous.lastFeedback ? previous.lastFeedback.token + 1 : 1,
          correct: data.correct,
          misplaced: data.misplaced,
        },
      }));
    } catch (err) {
      console.error('Failed to submit guess', err);
      setState((previous) => ({
        ...previous,
        submitting: false,
        error: 'The vault is stuck. Try again.',
      }));
    }
  }, [triggerShake]);

  return {
    ...state,
    pressCharacter,
    clearGuess,
    deleteLastCharacter,
    unlock,
    retry: fetchInit,
  } as const;
};
