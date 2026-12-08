const MUTE_KEY = 'loose-lips:muted';
const isBrowser = typeof window !== 'undefined';

let context: AudioContext | null = null;

const getContext = (): AudioContext | null => {
  if (!isBrowser) return null;
  if (!context) context = new AudioContext();
  return context;
};

/**
 * Muted by default everywhere (roadmap SS12.5 asks this for mobile only;
 * simplified to always-muted-until-opted-in so the game never surprises a
 * player with sound on load, desktop included).
 */
export const isMuted = (): boolean => {
  if (!isBrowser) return true;
  const stored = window.localStorage.getItem(MUTE_KEY);
  return stored === null ? true : stored === '1';
};

export const setMuted = (muted: boolean): void => {
  if (!isBrowser) return;
  window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
};

type ToneOptions = {
  frequency: number;
  durationMs: number;
  type?: OscillatorType;
  volume?: number;
  delayMs?: number;
  /** When set, the tone glides from `frequency` to this value over its duration. */
  glideTo?: number;
};

/** Short synthesized tone (no external audio asset: see CREDITS.md). */
const playTone = ({
  frequency,
  durationMs,
  type = 'sine',
  volume = 0.15,
  delayMs = 0,
  glideTo,
}: ToneOptions): void => {
  if (isMuted()) return;
  const ctx = getContext();
  if (!ctx) return;

  const startAt = ctx.currentTime + delayMs / 1000;
  const stopAt = startAt + durationMs / 1000;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  if (glideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(glideTo, stopAt);
  gain.gain.setValueAtTime(volume, startAt);
  gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(startAt);
  oscillator.stop(stopAt);
};

type NoiseClickOptions = {
  durationMs: number;
  volume?: number;
  filterFrequency?: number;
  delayMs?: number;
};

/** Short filtered noise burst: a mechanical lock-tumbler "click", not a tone. */
const playNoiseClick = ({
  durationMs,
  volume = 0.1,
  filterFrequency = 1800,
  delayMs = 0,
}: NoiseClickOptions): void => {
  if (isMuted()) return;
  const ctx = getContext();
  if (!ctx) return;

  const startAt = ctx.currentTime + delayMs / 1000;
  const stopAt = startAt + durationMs / 1000;
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * (durationMs / 1000)));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) data[i] = Math.random() * 2 - 1;

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFrequency;
  filter.Q.value = 6;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, startAt);
  gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(startAt);
  source.stop(stopAt);
};

export const playClick = (): void => playNoiseClick({ durationMs: 35, volume: 0.12, filterFrequency: 2200 });

export const playCorrect = (): void => {
  playTone({ frequency: 660, durationMs: 90, type: 'triangle', volume: 0.14 });
  playTone({ frequency: 990, durationMs: 140, type: 'triangle', volume: 0.14, delayMs: 70 });
};

export const playMisplaced = (): void =>
  playTone({ frequency: 320, durationMs: 130, type: 'triangle', volume: 0.13 });

export const playInvalid = (): void =>
  playTone({ frequency: 220, durationMs: 160, type: 'sawtooth', volume: 0.12, glideTo: 140 });

/** Four-note ascending "win jingle" rather than a single chime. */
export const playVictory = (): void => {
  const notes = [523, 659, 784, 1046];
  notes.forEach((frequency, index) =>
    playTone({ frequency, durationMs: 160, type: 'square', volume: 0.09, delayMs: index * 100 })
  );
};

export const playFail = (): void => {
  playTone({ frequency: 220, durationMs: 400, type: 'sawtooth', volume: 0.12, glideTo: 80 });
  playNoiseClick({ durationMs: 180, volume: 0.08, filterFrequency: 300, delayMs: 40 });
};

/** Short haptic tap on supported mobile browsers; a no-op everywhere else. */
export const vibrateShort = (ms: number): void => {
  if (!isBrowser || !('vibrate' in navigator)) return;
  navigator.vibrate(ms);
};
