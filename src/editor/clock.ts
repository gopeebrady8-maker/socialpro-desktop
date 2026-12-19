/**
 * The playhead. Kept outside React state so only the preview, playhead and time readout
 * re-render while playing (not the whole editor 60 times a second).
 */
import { useSyncExternalStore } from 'react';

export interface Clock {
  get: () => number;
  set: (t: number) => void;
  playing: () => boolean;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  setDuration: (d: number) => void;
  subscribe: (fn: () => void) => () => void;
  /** While playing, follow this source (the video on screen) instead of the wall clock, so picture and playhead never drift. */
  setMaster: (fn: (() => number | null) | null) => void;
}

export function createClock(): Clock {
  let t = 0, dur = 0, isPlaying = false, raf = 0, last = 0;
  let master: (() => number | null) | null = null;
  const subs = new Set<() => void>();
  const emit = () => subs.forEach((f) => f());
  const tick = (now: number) => {
    if (!isPlaying) return;
    const m = master?.();
    // Use the video's own time when it is running; never step backwards by a hair (avoids jitter).
    t = m != null && Math.abs(m - t) < 0.5 ? Math.max(t, m) : t + (now - last) / 1000;
    last = now;
    if (t >= dur) { t = dur; isPlaying = false; emit(); return; }
    emit();
    raf = requestAnimationFrame(tick);
  };
  return {
    get: () => t,
    set: (v) => { t = Math.max(0, Math.min(dur || 0, v)); emit(); },
    playing: () => isPlaying,
    play: () => {
      if (isPlaying || dur <= 0) return;
      if (t >= dur - 0.05) t = 0;
      isPlaying = true; last = performance.now(); raf = requestAnimationFrame(tick); emit();
    },
    pause: () => { isPlaying = false; cancelAnimationFrame(raf); emit(); },
    toggle() { (isPlaying ? this.pause : this.play)(); },
    setDuration: (d) => { dur = d; if (t > d) { t = d; emit(); } },
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    setMaster: (fn) => { master = fn; },
  };
}

export const useTime = (c: Clock) => useSyncExternalStore(c.subscribe, c.get);
export const usePlaying = (c: Clock) => useSyncExternalStore(c.subscribe, c.playing);
