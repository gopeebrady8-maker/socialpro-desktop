/** Editing actions used by the panels, inspector and keyboard shortcuts. */
import type { Imported } from './media';
import { clipLen, layout, newClip, uid, type AudioItem, type EditorProject } from './types';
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

/** Split whatever is selected (or the clip under the playhead) at time t. */
export function splitAt(p: EditorProject, t: number, sel: Sel): EditorProject {
  if (sel?.kind === 'text' || sel?.kind === 'caption') {
    const key = sel.kind === 'text' ? 'texts' : 'captions';
    const list = p[key] as { id: string; start: number; end: number }[];
    const it = list.find((x) => x.id === sel.id);
    if (!it || t <= it.start + 0.1 || t >= it.end - 0.1) return p;
    return { ...p, [key]: list.flatMap((x) => (x.id === it.id ? [{ ...x, end: t }, { ...x, id: uid(), start: t }] : [x])) } as EditorProject;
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
  if (sel.kind === 'audio') {
    const a = p.audio.find((y) => y.id === sel.id);
    if (!a) return { project: p, sel };
    return { project: { ...p, audio: [...p.audio, { ...a, id, start: a.start + (a.out - a.in) }] }, sel: { kind: 'audio', id } };
  }
  return { project: p, sel };
}
