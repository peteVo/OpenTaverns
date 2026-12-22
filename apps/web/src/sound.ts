export type SoundCue = 'click' | 'card' | 'turn' | 'win';

let soundEnabled = false;
let audioCtx: AudioContext | null = null;

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

export function setSoundEnabled(next: boolean): void {
  soundEnabled = next;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  return audioCtx;
}

const cueSpecs: Record<SoundCue, readonly { freq: number; ms: number; type: OscillatorType; delay?: number }[]> = {
  click: [{ freq: 520, ms: 38, type: 'triangle' }],
  card: [{ freq: 340, ms: 46, type: 'sine' }, { freq: 620, ms: 32, type: 'triangle', delay: 18 }],
  turn: [{ freq: 440, ms: 70, type: 'sine' }, { freq: 554, ms: 90, type: 'sine', delay: 75 }],
  win: [
    { freq: 523.25, ms: 90, type: 'triangle' },
    { freq: 659.25, ms: 90, type: 'triangle', delay: 80 },
    { freq: 783.99, ms: 160, type: 'triangle', delay: 160 },
  ],
};

/** Zero-dependency synthesized tactile audio cue. Muted by default,
 * skips silently under prefers-reduced-motion or when AudioContext is unavailable. */
export function playCue(cue: SoundCue): boolean {
  if (!soundEnabled || prefersReducedMotion()) return false;
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const start = ctx.currentTime;
    for (const note of cueSpecs[cue]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type;
      osc.frequency.setValueAtTime(note.freq, start + (note.delay ?? 0) / 1000);
      const t0 = start + (note.delay ?? 0) / 1000;
      const t1 = t0 + note.ms / 1000;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.055, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t1 + 0.01);
    }
    return true;
  } catch {
    return false;
  }
}
