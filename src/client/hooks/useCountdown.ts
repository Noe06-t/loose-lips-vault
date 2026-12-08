import { useEffect, useState } from 'react';

const pad = (value: number): string => String(value).padStart(2, '0');

export const formatCountdown = (remainingMs: number): string => {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
};

/** Ticking "hh:mm:ss" countdown to a fixed target timestamp. */
export const useCountdown = (targetMs: number | null): string => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (targetMs === null) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [targetMs]);

  if (targetMs === null) return '00:00:00';
  return formatCountdown(targetMs - now);
};
