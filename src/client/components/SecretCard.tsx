import { useState } from 'react';
import type { Reveal } from '../../shared/api.ts';

export type SecretCardProps = {
  reveal: Reveal;
};

/** Only ever rendered once the vault is actually cracked: see Puzzle.tsx. */
export const SecretCard = ({ reveal }: SecretCardProps) => {
  const [reported, setReported] = useState(false);

  const report = () => {
    setReported(true);
    void fetch('/api/secret/report', { method: 'POST' }).catch((err) => {
      console.error('Failed to report secret', err);
    });
  };

  return (
    <div className="animate-pop-in flex w-full flex-col gap-4 rounded-card bg-surface p-6 text-center">
      <h2 className="font-display text-sm uppercase tracking-wide text-accent">
        {reveal.categoryDayTitle}
      </h2>
      <p className="font-body text-base leading-relaxed text-text">{reveal.secretText}</p>
      <div className="flex items-center justify-between">
        <span className="font-display text-xs uppercase tracking-wide text-text/50">
          Anonymous
        </span>
        <button
          type="button"
          onClick={report}
          disabled={reported}
          className="font-body text-xs text-text/40 disabled:opacity-50"
        >
          {reported ? 'Reported' : 'Report'}
        </button>
      </div>
    </div>
  );
};
