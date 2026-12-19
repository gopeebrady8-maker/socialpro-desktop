/**
 * Runs the export inside the desktop app with the ffmpeg that ships with SocialPro.
 * Renders text/captions to PNGs (same drawing code as the preview), checks which clips have sound,
 * builds the ffmpeg command and reports progress.
 */
import { isTauri } from '@/lib/env';
import { buildPlan, type OverlayFile } from './exportPlan';
import { parseSilences } from './ops';
import { renderOverlayPng } from './textRender';
import { frameSize, projectDuration, type EditorProject } from './types';

export const canExport = isTauri;

interface Running { kill: () => Promise<void> }

export async function ffmpeg(args: string[], onLine?: (line: string, stream: 'out' | 'err') => void): Promise<{ code: number | null; stderr: string; child: Running }> {
  const { Command } = await import('@tauri-apps/plugin-shell');
  const cmd = Command.sidecar('binaries/ffmpeg', args);
  let stderr = '';
  let resolveDone: (c: number | null) => void;
  const done = new Promise<number | null>((r) => (resolveDone = r));
  cmd.stdout.on('data', (l: string) => onLine?.(l, 'out'));
  cmd.stderr.on('data', (l: string) => { stderr = (stderr + l + '\n').slice(-20000); onLine?.(l, 'err'); });
  cmd.on('close', (d: { code: number | null }) => resolveDone(d.code));
  cmd.on('error', (e: string) => { stderr += e; resolveDone(-1); });
  const child = await cmd.spawn();
  const code = await done;
  return { code, stderr, child };
}

/** ffmpeg prints "Stream #0:1: Audio: ..." for files that have a sound track. */
export async function hasAudio(path: string): Promise<boolean> {
  const r = await ffmpeg(['-hide_banner', '-i', path]);
  return /Stream #\d+:\d+.*: Audio:/.test(r.stderr);
}

async function tempDir(): Promise<string> {
  const { appCacheDir, join } = await import('@tauri-apps/api/path');
  const { mkdir } = await import('@tauri-apps/plugin-fs');
  const dir = await join(await appCacheDir(), 'export', String(Date.now()));
  await mkdir(dir, { recursive: true });
  return dir;
}

export interface ExportResult { path: string; seconds: number }

let current: Running | null = null;
export async function cancelExport() { await current?.kill(); current = null; }

export async function exportVideo(p: EditorProject, onProgress: (fraction: number, label: string) => void, brandColor?: string): Promise<ExportResult> {
  if (!isTauri) throw new Error('Exporting works in the SocialPro desktop app.');
  const { join, downloadDir } = await import('@tauri-apps/api/path');
  const { writeFile, exists, remove } = await import('@tauri-apps/plugin-fs');
  const { w, h } = frameSize(p.aspect, p.quality);
  const dir = await tempDir();
  const t0 = Date.now();

  onProgress(0.01, 'Preparing text and captions');
  const overlays: OverlayFile[] = [];
  const items = [
    ...p.texts.map((t) => ({ text: t.text, style: t.style, x: t.x, y: t.y, start: t.start, end: t.end, anim: t.anim })),
    ...p.captions.map((c) => ({ text: c.text, style: p.captionStyle, x: 0.5, y: p.captionStyle.y, start: c.start, end: c.end, anim: 'none' })),
  ].filter((o) => o.text.trim() && o.end > o.start);
  for (let i = 0; i < items.length; i++) {
    const o = items[i];
    const path = await join(dir, `o${i}.png`);
    await writeFile(path, await renderOverlayPng(o.text, o.style, w, h, o.x, o.y));
    overlays.push({ path, start: o.start, end: o.end, anim: o.anim });
    onProgress(0.01 + 0.04 * ((i + 1) / items.length), 'Preparing text and captions');
  }

  onProgress(0.05, 'Checking your clips');
  const clipHasAudio: boolean[] = [];
  for (const c of p.clips) clipHasAudio.push(c.kind === 'video' ? await hasAudio(c.src) : false);

  const safe = (p.name || 'SocialPro video').replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'SocialPro video';
  let out = await join(await downloadDir(), `${safe}.mp4`);
  for (let k = 2; await exists(out); k++) out = await join(await downloadDir(), `${safe} ${k}.mp4`);

  const overlayHasAudio: boolean[] = [];
  for (const o of p.overlays ?? []) overlayHasAudio.push(o.kind === 'video' && !o.muted ? await hasAudio(o.src) : false);
  const plan = buildPlan(p, { overlays, clipHasAudio, overlayHasAudio, out, brandColor });
  const total = plan.duration || projectDuration(p);
  onProgress(0.06, 'Rendering');
  const r = await ffmpeg(plan.args, (line, stream) => {
    if (stream !== 'out') return;
    const m = /^out_time_(?:us|ms)=(\d+)/.exec(line);
    if (m) onProgress(0.06 + 0.94 * Math.min(1, Number(m[1]) / 1e6 / total), 'Rendering');
  }).then((x) => { current = null; return x; });
  void remove(dir, { recursive: true }).catch(() => {});
  if (r.code !== 0) {
    const reason = r.stderr.split('\n').filter((l) => /error|invalid|no such|not found|failed/i.test(l)).slice(-3).join(' · ');
    throw new Error(reason || 'The video could not be exported.');
  }
  onProgress(1, 'Done');
  return { path: out, seconds: (Date.now() - t0) / 1000 };
}

/** Save the chosen cover frame as a JPG next to the video. */
export async function exportCover(video: string, second: number): Promise<string> {
  const out = video.replace(/\.mp4$/i, ' cover.jpg');
  const r = await ffmpeg(['-hide_banner', '-y', '-ss', String(second), '-i', video, '-frames:v', '1', '-q:v', '2', out]);
  if (r.code !== 0) throw new Error('Could not save the cover image.');
  return out;
}

/** Extract the soundtrack as a small mono file for auto captions. Returns its bytes. */
export async function extractSpeech(p: EditorProject): Promise<Uint8Array> {
  const { join } = await import('@tauri-apps/api/path');
  const { readFile } = await import('@tauri-apps/plugin-fs');
  const dir = await tempDir();
  const out = await join(dir, 'speech.mp3');
  // Render only the clips' own audio, in timeline order, so caption times line up with the edit.
  const plan = buildPlan({ ...p, texts: [], captions: [], audio: [], overlays: [] }, { overlays: [], clipHasAudio: await Promise.all(p.clips.map((c) => (c.kind === 'video' ? hasAudio(c.src) : false))), out });
  const args = speechArgs(plan.args, out, plan.duration);
  const r = await ffmpeg(args);
  if (r.code !== 0) throw new Error('Could not read the sound from your clips.');
  return await readFile(out);
}

/** Turn a full export command into one that only writes the clips' sound (16 kHz mono MP3). */
export function speechArgs(full: string[], out: string, duration: number): string[] {
  const args = full.slice(0, full.indexOf('-map'));
  const fi = args.indexOf('-filter_complex');
  args[fi + 1] = args[fi + 1].replace(/format=yuv420p\[vout\]/, "nullsink");
  args.push('-map', '[aout]', '-ac', '1', '-ar', '16000', '-c:a', 'libmp3lame', '-b:a', '48k', '-t', String(duration), out);
  return args;
}

/**
 * Find quiet parts of a video's sound (for "Remove silences"). Returns [start, end] pairs in source seconds.
 * threshold in dB (e.g. -35), minimum silence length in seconds.
 */
export async function detectSilences(src: string, from: number, to: number, threshold = -35, min = 0.45): Promise<[number, number][]> {
  if (!isTauri) throw new Error('Remove silences works in the SocialPro desktop app.');
  const r = await ffmpeg(['-hide_banner', '-nostats', '-ss', String(from), '-t', String(Math.max(0.1, to - from)), '-i', src, '-vn', '-af', `silencedetect=noise=${threshold}dB:d=${min}`, '-f', 'null', '-']);
  return parseSilences(r.stderr, from, to);
}

/** Save a voice-over recorded in the app to a file the editor and ffmpeg can read. Returns its path. */
export async function saveRecording(bytes: Uint8Array, ext: string): Promise<string> {
  const { appDataDir, join } = await import('@tauri-apps/api/path');
  const { mkdir, writeFile } = await import('@tauri-apps/plugin-fs');
  const dir = await join(await appDataDir(), 'recordings');
  await mkdir(dir, { recursive: true });
  const path = await join(dir, `voiceover-${Date.now()}.${ext}`);
  await writeFile(path, bytes);
  return path;
}
