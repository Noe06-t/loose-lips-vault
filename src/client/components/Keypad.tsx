import { useRef, useState } from 'react';
import { ALPHABET, type SymbolId } from '../../shared/alphabet.ts';
import { SymbolIcon } from './SymbolIcon.tsx';
import { playClick, vibrateShort } from '../sound.ts';

const LONG_PRESS_MS = 450;

export type KeypadProps = {
  usedCharacters: ReadonlySet<SymbolId>;
  disabled?: boolean;
  onPress: (character: SymbolId) => void;
};

export const Keypad = ({ usedCharacters, disabled, onPress }: KeypadProps) => {
  const [struckOut, setStruckOut] = useState<ReadonlySet<SymbolId>>(new Set());
  const [pressed, setPressed] = useState<SymbolId | null>(null);
  const longPressTriggered = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toggleStrike = (character: SymbolId) => {
    setStruckOut((previous) => {
      const next = new Set(previous);
      if (next.has(character)) next.delete(character);
      else next.add(character);
      return next;
    });
  };

  const startPress = (character: SymbolId) => {
    if (disabled) return;
    setPressed(character);
    longPressTriggered.current = false;
    timeoutRef.current = setTimeout(() => {
      longPressTriggered.current = true;
      toggleStrike(character);
    }, LONG_PRESS_MS);
  };

  const endPress = (character: SymbolId) => {
    setPressed(null);
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (!longPressTriggered.current && !disabled) {
      playClick();
      vibrateShort(10);
      onPress(character);
    }
  };

  const cancelPress = () => {
    setPressed(null);
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  return (
    <div
      className="grid grid-cols-5 gap-2"
      role="group"
      aria-label="Vault keypad"
    >
      {ALPHABET.map((character) => {
        const isUsed = usedCharacters.has(character);
        const isStruck = struckOut.has(character);
        const isPressed = pressed === character;
        return (
          <button
            key={character}
            type="button"
            disabled={disabled || isUsed}
            onPointerDown={() => startPress(character)}
            onPointerUp={() => endPress(character)}
            onPointerLeave={cancelPress}
            onContextMenu={(event) => event.preventDefault()}
            aria-pressed={isUsed}
            aria-label={character}
            className={[
              'flex min-h-11 min-w-11 items-center justify-center rounded-control bg-surface font-display text-lg uppercase text-text transition-transform duration-150 ease-out select-none',
              isPressed ? 'scale-[0.92]' : 'scale-100',
              isUsed ? 'opacity-40' : '',
              isStruck && !isUsed ? 'text-neutral line-through opacity-60' : '',
            ].join(' ')}
          >
            <SymbolIcon character={character} className="h-5 w-5" />
          </button>
        );
      })}
    </div>
  );
};
