import { useEffect, useState } from 'react';

const DURATION_MS = 900;

export type AnimatedNumberProps = {
  value: number;
  className?: string;
};

/** Counts up from 0 to `value` once (roadmap SS12.5: victory score that scrolls). */
export const AnimatedNumber = ({ value, className }: AnimatedNumberProps) => {
  const [displayed, setDisplayed] = useState(0);

  useEffect(() => {
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- skips the count-up animation entirely when motion is reduced
      setDisplayed(value);
      return;
    }

    let frame: number;
    const startedAt = performance.now();
    const tick = () => {
      const progress = Math.min(1, (performance.now() - startedAt) / DURATION_MS);
      setDisplayed(Math.round(value * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <p className={className}>{displayed}</p>;
};
