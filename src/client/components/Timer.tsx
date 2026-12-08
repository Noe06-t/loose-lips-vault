const DANGER_THRESHOLD_SECONDS = 10;

export type TimerProps = {
  secondsRemaining: number;
  duration: number;
};

export const Timer = ({ secondsRemaining, duration }: TimerProps) => {
  const ratio = duration > 0 ? Math.max(0, Math.min(1, secondsRemaining / duration)) : 0;
  const isDanger = secondsRemaining <= DANGER_THRESHOLD_SECONDS;

  return (
    <div className="flex w-full flex-col gap-1" aria-live="polite">
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
        <div
          className={[
            'h-full rounded-full transition-[width] duration-300 ease-out',
            isDanger ? 'bg-danger' : 'bg-accent',
          ].join(' ')}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
      <span
        className={[
          'self-end font-display text-sm tabular-nums',
          isDanger ? 'text-danger' : 'text-text',
        ].join(' ')}
      >
        {Math.max(0, secondsRemaining)}s
      </span>
    </div>
  );
};
