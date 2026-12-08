export const SYMBOLS = [
  'KEY',
  'FLAME',
  'MOON',
  'MASK',
  'GEM',
  'CLOVER',
  'ROCKET',
  'CROWN',
] as const;

export const LETTERS = ['A', 'C', 'D', 'F', 'K', 'M'] as const;

export const DIGITS = ['2', '3', '5', '7', '8', '9'] as const;

export const ALPHABET = [...SYMBOLS, ...LETTERS, ...DIGITS] as const;

export type SymbolId = (typeof ALPHABET)[number];

export type CharacterKind = 'symbol' | 'letter' | 'digit';

const SYMBOL_SET = new Set<string>(SYMBOLS);
const LETTER_SET = new Set<string>(LETTERS);
const ALPHABET_SET = new Set<string>(ALPHABET);

export const CODE_LENGTH = 5;

export const isSymbolId = (value: string): value is SymbolId =>
  ALPHABET_SET.has(value);

export const getCharacterKind = (character: SymbolId): CharacterKind => {
  if (SYMBOL_SET.has(character)) return 'symbol';
  if (LETTER_SET.has(character)) return 'letter';
  return 'digit';
};

export const normalizeCharacter = (value: string): string =>
  value.trim().toUpperCase();

/** Lucide icon component name for each symbol id. */
export const SYMBOL_ICON_NAMES: Record<(typeof SYMBOLS)[number], string> = {
  KEY: 'Key',
  FLAME: 'Flame',
  MOON: 'Moon',
  MASK: 'Drama',
  GEM: 'Gem',
  CLOVER: 'Clover',
  ROCKET: 'Rocket',
  CROWN: 'Crown',
};
