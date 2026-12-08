import { CODE_LENGTH, type SymbolId } from '../../shared/alphabet.ts';
import { SymbolIcon } from './SymbolIcon.tsx';

export type CodeSlotsProps = {
  guess: readonly SymbolId[];
  shakeToken: number;
  length?: number;
};

/** Shows the lock slots (5 by default) being filled by the current guess. */
export const CodeSlots = ({ guess, shakeToken, length = CODE_LENGTH }: CodeSlotsProps) => {
  const slots = Array.from({ length }, (_, index) => guess[index]);

  return (
    <div
      key={shakeToken}
      className={[
        'flex justify-center gap-2',
        shakeToken > 0 ? 'animate-shake' : '',
      ].join(' ')}
    >
      {slots.map((character, index) => (
        <div
          key={index}
          className="flex h-12 w-12 items-center justify-center rounded-control border-2 border-accent/40 bg-surface font-display text-xl text-text"
        >
          {character ? <SymbolIcon character={character} className="h-6 w-6" /> : null}
        </div>
      ))}
    </div>
  );
};
