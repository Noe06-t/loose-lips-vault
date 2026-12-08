import { useEffect, useRef, useState } from 'react';

export type CinematicStage = 'playing' | 'locks' | 'zoom' | 'open' | 'particles' | 'solution' | 'card';

const VICTORY_TIMELINE: { stage: CinematicStage; atMs: number }[] = [
  { stage: 'locks', atMs: 0 },
  { stage: 'zoom', atMs: 600 },
  { stage: 'open', atMs: 1000 },
  { stage: 'particles', atMs: 1600 },
  { stage: 'card', atMs: 2800 },
];

const FAILURE_TIMELINE: { stage: CinematicStage; atMs: number }[] = [
  { stage: 'locks', atMs: 0 },
  { stage: 'zoom', atMs: 600 },
  { stage: 'open', atMs: 1000 },
  { stage: 'solution', atMs: 1600 },
  { stage: 'card', atMs: 2600 },
];

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

export const useCinematic = (finished: boolean, solved: boolean) => {
  const [stage, setStage] = useState<CinematicStage>('playing');
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const startedRef = useRef(false);

  const clearTimers = () => {
    timeoutsRef.current.forEach(clearTimeout);
    timeoutsRef.current = [];
  };

  useEffect(() => {
    if (!finished || startedRef.current) return;
    startedRef.current = true;

    if (prefersReducedMotion()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- skips the timed cinematic entirely when motion is reduced
      setStage('card');
      return;
    }

    const timeline = solved ? VICTORY_TIMELINE : FAILURE_TIMELINE;
    for (const step of timeline) {
      timeoutsRef.current.push(
        setTimeout(() => setStage(step.stage), step.atMs)
      );
    }

    return () => clearTimers();
  }, [finished, solved]);

  const skip = () => {
    clearTimers();
    setStage('card');
  };

  return { stage, skip };
};
