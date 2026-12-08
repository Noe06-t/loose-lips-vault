import type { GuessPositionStatus, GuessWithPositions } from '../../shared/types.ts';
import { SymbolIcon } from './SymbolIcon.tsx';

export type GuessHistoryProps = {
  guesses: readonly GuessWithPositions[];
};

const HINT_STAGGER_MS = 80;

const TILE_CLASS_BY_STATUS: Record<GuessPositionStatus, string> = {
  correct: 'border-correct bg-correct text-bg',
  misplaced: 'border-misplaced bg-surface text-misplaced',
  absent: 'border-danger/50 bg-surface text-danger',
};

/**
 * Most recent attempt first. Each guessed symbol is shown at its own slot,
 * colored by whether it landed in the right position (green), exists
 * elsewhere in the code (orange), or isn't in the code at all (red).
 */
export const GuessHistory = ({ guesses }: GuessHistoryProps) => {
  if (guesses.length === 0) return null;

  const rows = guesses.map((entry, index) => ({ entry, attemptNumber: index }));
  rows.reverse();

  return (
    <ul className="flex w-full flex-col gap-2" aria-label="Guess history">
      {rows.map(({ entry, attemptNumber }) => (
        <li
          key={attemptNumber}
          className="flex items-center gap-1.5 rounded-control bg-surface px-3 py-2"
        >
          {entry.guess.map((character, index) => (
            <span
              key={index}
              className={[
                'animate-pop-in flex h-7 w-7 items-center justify-center rounded-control border-2',
                TILE_CLASS_BY_STATUS[entry.positions[index] ?? 'absent'],
              ].join(' ')}
              style={{ animationDelay: `${index * HINT_STAGGER_MS}ms` }}
            >
              <SymbolIcon character={character} className="h-4 w-4" />
            </span>
          ))}
        </li>
      ))}
    </ul>
  );
};
