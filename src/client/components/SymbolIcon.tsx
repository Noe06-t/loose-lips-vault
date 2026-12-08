import {
  Clover,
  Crown,
  Drama,
  Flame,
  Gem,
  Key,
  Moon,
  Rocket,
  type LucideProps,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { SYMBOLS, type SymbolId } from '../../shared/alphabet.ts';

const ICONS: Record<(typeof SYMBOLS)[number], ComponentType<LucideProps>> = {
  KEY: Key,
  FLAME: Flame,
  MOON: Moon,
  MASK: Drama,
  GEM: Gem,
  CLOVER: Clover,
  ROCKET: Rocket,
  CROWN: Crown,
};

const isSymbol = (character: SymbolId): character is (typeof SYMBOLS)[number] =>
  character in ICONS;

export type SymbolIconProps = {
  character: SymbolId;
  className?: string;
};

/** Renders a keypad character: a Lucide icon for symbols, plain text otherwise. */
export const SymbolIcon = ({ character, className }: SymbolIconProps) => {
  if (isSymbol(character)) {
    const Icon = ICONS[character];
    return <Icon className={className} aria-hidden="true" />;
  }
  return <span className={className}>{character}</span>;
};
