import type { SymbolId } from '../../shared/alphabet.ts';
import { SymbolIcon } from './SymbolIcon.tsx';

export type SolutionRevealProps = {
  solution: readonly SymbolId[];
};

const CHARACTER_STAGGER_MS = 150;

/** Reveals the secret combination character by character on failure. */
export const SolutionReveal = ({ solution }: SolutionRevealProps) => (
  <div className="flex items-center justify-center gap-2" aria-label="Solution">
    {solution.map((character, index) => (
      <div
        key={index}
        className="animate-pop-in flex h-12 w-12 items-center justify-center rounded-control border-2 border-danger/60 bg-surface font-display text-xl text-text"
        style={{ animationDelay: `${index * CHARACTER_STAGGER_MS}ms` }}
      >
        <SymbolIcon character={character} className="h-6 w-6" />
      </div>
    ))}
  </div>
);
