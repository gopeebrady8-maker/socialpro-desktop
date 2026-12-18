/** Editing actions used by the panels, inspector and keyboard shortcuts. */
import type { Imported } from './media';
import { clipLen, layout, newClip, newOverlay, uid, type AudioItem, type EditorProject } from './types';
import type { Sel } from './Timeline';

export function addMedia(p: EditorProject, items: Imported[], at: number, audioRole: AudioItem['role'] = 'music'): EditorProject {
  let next = { ...p, clips: [...p.clips], audio: [...p.audio] };
  for (const m of items) {
    if (m.kind === 'audio') {
      next.audio.push({ id: uid(), src: m.src, name: m.name, srcDuration: m.duration, start: m.duration && audioRole === 'music' && !p.audio.length ? 0 : at, in: 0, out: m.duration || 10, volume: audioRole === 'music' ? 0.6 : 1, fadeIn: audioRole === 'music' ? 0.5 : 0, fadeOut: audioRole === 'music' ? 1.5 : 0, role: audioRole });
    } else {
      next.clips.push(newClip(m.kind, m.src, m.name, m.duration, m.width ? { width: m.width, height: m.height! } : undefined));
    }
  }
  // Music longer than the video is trimmed to the video's length.
  const lay = layout(next.clips);
  const vEnd = lay.length ? lay[lay.length - 1].end : 0;
  if (vEnd > 0) next = { ...next, audio: next.audio.map((a) => (a.role === 'music' && a.start + (a.out - a.in) > vEnd && !p.audio.some((x) => x.id === a.id) ? { ...a, out: Math.max(a.in + 1, a.in + vEnd - a.start) } : a)) };
  return next;
}

/** Add videos/photos as picture-in-picture overlays at time `at`, stacked slightly so they don't sit exactly on top of each other. */
export function addOverlays(p: EditorProject, items: Imported[], at: number): { project: EditorProject; ids: string[] } {
  const ids: string[] = [];
  const add = items.filter((m) => m.kind !== 'audio').map((m, k) => {
    const o = newOverlay(m.kind as 'video' | 'image', m.src, m.name, m.duration, at, m.width && m.height ? m.width / m.height : 1, { x: 0.72 - k * 0.04, y: 0.28 + k * 0.04 });
    ids.push(o.id);
    return o;
  });
  return { project: { ...p, overlays: [...p.overlays, ...add] }, ids };
}

/** Split whatever is selected (or the clip under the playhead) at time t. */
export function splitAt(p: EditorProject, t: number, sel: Sel): EditorProject {
  if (sel?.kind === 'text' || sel?.kind === 'caption') {
    const key = sel.kind === 'text' ? 'texts' : 'captions';
    const list = p[key] as { id: string; start: number; end: number }[];
    const it = list.find((x) => x.id === sel.id);
    if (!it || t <= it.start + 0.1 || t >= it.end - 0.1) return p;
    return { ...p, [key]: list.flatMap((x) => (x.id === it.id ? [{ ...x, end: t }, { ...x, id: uid(), start: t }] : [x])) } as EditorProject;
  }
  if (sel?.kind === 'overlay') {
    const o = p.overlays.find((x) => x.id === sel.id);
    if (!o) return p;
    const local = t - o.start;
    if (local <= 0.2 || local >= o.out - o.in - 0.2) return p;
    const cut = o.in + local;
    return { ...p, overlays: p.overlays.flatMap((x) => (x.id === o.id ? [{ ...x, out: cut }, { ...x, id: uid(), start: t, in: o.kind === 'video' ? cut : 0, out: o.kind === 'video' ? o.out : o.out - local }] : [x])) };
  }
  if (sel?.kind === 'audio') {
    const a = p.audio.find((x) => x.id === sel.id);
    if (!a) return p;
    const local = t - a.start;
    if (local <= 0.2 || local >= a.out - a.in - 0.2) return p;
    return { ...p, audio: p.audio.flatMap((x) => (x.id === a.id ? [{ ...x, out: a.in + local, fadeOut: 0 }, { ...x, id: uid(), start: t, in: a.in + local, fadeIn: 0 }] : [x])) };
  }
  const lay = layout(p.clips);
  const i = lay.findIndex((l) => t > l.start + 0.1 && t < l.end - 0.1);
  if (i < 0) return p;
  const c = p.clips[i], local = t - lay[i].start;
  const cut = c.kind === 'video' ? c.in + local * c.speed : c.in + local;
  const a = { ...c, out: cut };
  const b = { ...c, id: uid(), in: c.kind === 'video' ? cut : 0, out: c.kind === 'video' ? c.out : clipLen(c) - local, transition: { type: 'none' as const, duration: 0.5 } };
  const clips = [...p.clips];
  clips.splice(i, 1, a, b);
  return { ...p, clips };
}

export function removeSel(p: EditorProject, sel: Sel): EditorProject {
  if (!sel) return p;
  switch (sel.kind) {
    case 'clip': return { ...p, clips: p.clips.filter((c) => c.id !== sel.id).map((c, i) => (i === 0 ? { ...c, transition: { ...c.transition, type: 'none' } } : c)) };
    case 'text': return { ...p, texts: p.texts.filter((x) => x.id !== sel.id) };
    case 'caption': return { ...p, captions: p.captions.filter((x) => x.id !== sel.id) };
    case 'audio': return { ...p, audio: p.audio.filter((x) => x.id !== sel.id) };
    case 'overlay': return { ...p, overlays: p.overlays.filter((x) => x.id !== sel.id) };
    case 'transition': return { ...p, clips: p.clips.map((c) => (c.id === sel.id ? { ...c, transition: { ...c.transition, type: 'none' } } : c)) };
  }
}

export function duplicateSel(p: EditorProject, sel: Sel): { project: EditorProject; sel: Sel } {
  if (!sel) return { project: p, sel };
  const id = uid();
  if (sel.kind === 'clip') {
    const i = p.clips.findIndex((c) => c.id === sel.id);
    if (i < 0) return { project: p, sel };
    const clips = [...p.clips];
    clips.splice(i + 1, 0, { ...p.clips[i], id, transition: { type: 'none', duration: 0.5 } });
    return { project: { ...p, clips }, sel: { kind: 'clip', id } };
  }
  if (sel.kind === 'text') {
    const x = p.texts.find((y) => y.id === sel.id);
    if (!x) return { project: p, sel };
    const len = x.end - x.start;
    return { project: { ...p, texts: [...p.texts, { ...x, id, start: x.end, end: x.end + len }] }, sel: { kind: 'text', id } };
  }
  if (sel.kind === 'overlay') {
    const o = p.overlays.find((y) => y.id === sel.id);
    if (!o) return { project: p, sel };
    return { project: { ...p, overlays: [...p.overlays, { ...o, id, start: o.start + (o.out - o.in) }] }, sel: { kind: 'overlay', id } };
  }
  if (sel.kind === 'audio') {
    const a = p.audio.find((y) => y.id === sel.id);
    if (!a) return { project: p, sel };
    return { project: { ...p, audio: [...p.audio, { ...a, id, start: a.start + (a.out - a.in) }] }, sel: { kind: 'audio', id } };
  }
  return { project: p, sel };
}

/**
 * Remove the quiet parts of a clip. `silences` are [start, end] in source seconds (from ffmpeg silencedetect).
 * Keeps a little padding so words aren't clipped; drops pieces shorter than 0.25 s.
 */
export function cutSilences(p: EditorProject, clipId: string, silences: [number, number][], pad = 0.12): { project: EditorProject; removed: number } {
  const i = p.clips.findIndex((c) => c.id === clipId);
  if (i < 0) return { project: p, removed: 0 };
  const c = p.clips[i];
  const keep: [number, number][] = [];
  let cur = c.in;
  for (const [s0, e0] of silences.sort((a, b) => a[0] - b[0])) {
    const s = Math.max(c.in, s0 + pad), e = Math.min(c.out, e0 - pad);
    if (e - s < 0.3) continue;
    if (s - cur >= 0.25) keep.push([cur, s]);
    cur = Math.max(cur, e);
  }
  if (c.out - cur >= 0.25) keep.push([cur, c.out]);
  if (!keep.length) return { project: p, removed: 0 };
  const removed = (c.out - c.in) - keep.reduce((t, [a, b]) => t + (b - a), 0);
  if (removed < 0.2) return { project: p, removed: 0 };
  const parts = keep.map(([a, b], k) => ({ ...c, id: k === 0 ? c.id : uid(), in: a, out: b, transition: k === 0 ? c.transition : { type: 'none' as const, duration: 0.5 } }));
  const clips = [...p.clips];
  clips.splice(i, 1, ...parts);
  return { project: { ...p, clips }, removed };
}

/** Read ffmpeg silencedetect output. Times are shifted by `offset` (the trim start). */
export function parseSilences(log: string, offset: number, end: number): [number, number][] {
  const out: [number, number][] = [];
  let start: number | null = null;
  for (const line of log.split('\n')) {
    const s = /silence_start: (-?[\d.]+)/.exec(line);
    if (s) { start = Math.max(0, Number(s[1])) + offset; continue; }
    const e = /silence_end: (-?[\d.]+)/.exec(line);
    if (e && start !== null) { out.push([start, Number(e[1]) + offset]); start = null; }
  }
  if (start !== null) out.push([start, end]);
  return out;
}

