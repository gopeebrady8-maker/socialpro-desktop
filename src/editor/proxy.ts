/**
 * Smooth preview (like CapCut's "proxy" editing): heavy clips — 4K, over 30 fps, HEVC or ProRes — get a light
 * 720p copy made in the background. The preview and timeline play the copy; export always uses the original.
 * Copies live in the app's cache folder and are reused across projects.
 */
import { useSyncExternalStore } from 'react';
import { isTauri } from '@/lib/env';

const KEY = 'socialpro.proxies.v1';
const ready = new Map<string, string>(load());
const checked = new Set<string>();     // originals already looked at this session
const progress = new Map<string, number>(); // original → 0…1 while being made
const queue: string[] = [];
let running = false;
let version = 0;
const subs = new Set<() => void>();
const emit = () => { version++; subs.forEach((f) => f()); };

function load(): [string, string][] {
  try { return Object.entries(JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { return []; }
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(ready))); } catch { /* storage full or blocked */ }
}

/** The file to play in the editor for this original. */
export function previewSrc(src: string): string { return ready.get(src) ?? src; }

/** Re-render when a copy finishes or progress changes. */
export function useProxies() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => version);
}
export function proxyStatus(): { making: number; pct: number } {
  const vals = [...progress.values()];
  return { making: vals.length + queue.length, pct: vals.length ? Math.round((vals[0] ?? 0) * 100) : 0 };
}

/** Read codec, size and frame rate from ffmpeg's description of the file. */
export function isHeavy(info: string): boolean {
  const m = /Stream #\d+:\d+[^\n]*: Video: (\w+)[^\n]*?, (\d{3,5})x(\d{3,5})[^\n]*?, ([\d.]+) (?:fps|tbr)/.exec(info);
  if (!m) return false;
  const [, codec, w, h, fps] = m;
  return /hevc|h265|prores|dnxh|vp9|av1/i.test(codec) || Math.max(+w, +h) > 1920 || Number(fps) > 31;
}

/** Make a smooth-preview copy if the clip is heavy. Safe to call repeatedly. */
export function ensureProxy(src: string) {
  if (!isTauri || !src || src.startsWith('blob:') || checked.has(src)) return;
  checked.add(src);
  queue.push(src);
  emit();
  void pump();
}

async function pump() {
  if (running) return;
  running = true;
  while (queue.length) {
    const src = queue.shift()!;
    try { await makeOne(src); } catch { /* preview just uses the original */ }
    progress.delete(src);
    emit();
  }
  running = false;
}

async function makeOne(src: string) {
  const { ffmpeg } = await import('./exporter');
  const { appCacheDir, join } = await import('@tauri-apps/api/path');
  const { exists, mkdir } = await import('@tauri-apps/plugin-fs');

  const have = ready.get(src);
  if (have) {
    if (await exists(have).catch(() => false)) return;
    ready.delete(src); persist();
  }
  const info = (await ffmpeg(['-hide_banner', '-i', src])).stderr;
  if (!isHeavy(info)) return;
  const dur = (() => { const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(info); return d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : 0; })();

  const dir = await join(await appCacheDir(), 'proxies');
  await mkdir(dir, { recursive: true });
  let h = 0; for (const ch of src) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const out = await join(dir, `${h.toString(36)}-${src.length}.mp4`);

  progress.set(src, 0); emit();
  let lastEmit = 0;
  const r = await ffmpeg([
    '-hide_banner', '-y', '-i', src,
    // 720 on the short side, 30 fps, a keyframe every half second so scrubbing is instant.
    '-vf', "scale='if(gt(iw,ih),-2,720)':'if(gt(iw,ih),720,-2)':flags=fast_bilinear,fps=30,format=yuv420p",
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '26', '-g', '15', '-tune', 'fastdecode',
    '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', out,
  ], (line) => {
    const t = /time=(\d+):(\d+):([\d.]+)/.exec(line);
    if (t && dur > 0 && Date.now() - lastEmit > 400) {
      lastEmit = Date.now();
      progress.set(src, Math.min(0.99, (+t[1] * 3600 + +t[2] * 60 + +t[3]) / dur));
      emit();
    }
  });
  if (r.code === 0) { ready.set(src, out); persist(); }
}
