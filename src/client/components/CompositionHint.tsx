import { Hash, Shapes, Type } from 'lucide-react';
import type { Composition } from '../../shared/types.ts';

export type CompositionHintProps = {
  composition: Composition;
};

const pluralize = (count: number, singular: string): string =>
  `${count} ${singular}${count === 1 ? '' : 'S'}`;

export const CompositionHint = ({ composition }: CompositionHintProps) => (
  <div className="flex flex-wrap items-center justify-center gap-2" role="list">
    <span className="flex items-center gap-1.5 rounded-control bg-surface px-3 py-1.5 text-xs font-medium uppercase text-text">
      <Shapes className="h-4 w-4 text-accent" aria-hidden="true" />
      {pluralize(composition.symbols, 'SYMBOL')}
    </span>
    <span className="flex items-center gap-1.5 rounded-control bg-surface px-3 py-1.5 text-xs font-medium uppercase text-text">
      <Type className="h-4 w-4 text-accent" aria-hidden="true" />
      {pluralize(composition.letters, 'LETTER')}
    </span>
    <span className="flex items-center gap-1.5 rounded-control bg-surface px-3 py-1.5 text-xs font-medium uppercase text-text">
      <Hash className="h-4 w-4 text-accent" aria-hidden="true" />
      {pluralize(composition.digits, 'DIGIT')}
    </span>
  </div>
);
