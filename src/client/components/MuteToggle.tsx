import { Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { isMuted, setMuted } from '../sound.ts';

/** Visible mute button for the synthesized sound effects (roadmap SS12.5). Muted by default. */
export const MuteToggle = () => {
  const [muted, setMutedState] = useState(isMuted);

  const toggle = () => {
    const next = !muted;
    setMuted(next);
    setMutedState(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={muted ? 'Unmute sound' : 'Mute sound'}
      aria-pressed={!muted}
      className="flex h-9 w-9 items-center justify-center rounded-control border-2 border-accent/20 bg-surface/80 text-text"
    >
      {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
    </button>
  );
};
