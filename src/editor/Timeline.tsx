/**
 * Timeline: ruler, text track, video track (clips + transitions), captions track and audio tracks.
 * Drag clips to reorder, drag edges to trim, drag text/captions/audio to move them. Everything snaps
 * to the playhead and to other edges.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Captions, Film, Image as ImageIcon, Music, Type, Mic, Zap, ArrowLeftRight, Layers } from 'lucide-react';
import { cx } from '@/components/ui';
import { useTime, type Clock } from './clock';
import { previewSrc } from './proxy';
import { mediaUrl } from './media';
import { clipLen, fmtTime, layout, projectDuration, type EditorProject } from './types';

export type Sel = { kind: 'clip' | 'text' | 'caption' | 'audio' | 'transition' | 'overlay'; id: string } | null;
type Update = (fn: (p: EditorProject) => EditorProject, o?: { merge?: boolean }) => void;

const LABEL_W = 44;

export function Timeline({ project, update, clock, selected, onSelect, pps, setPps }: {
  project: EditorProject; update: Update; clock: Clock; selected: Sel; onSelect: (s: Sel) => void; pps: number; setPps: (n: number) => void;
}) {
  const lay = useMemo(() => layout(project.clips), [project.clips]);
  const dur = projectDuration(project);
  const width = Math.max(800, (dur + 6) * pps);
  const scroller = useRef<HTMLDivElement>(null);
  const [reorder, setReorder] = useState<{ id: string; x: number; to: number } | null>(null);

  // Snap points: playhead, 0, every edge.
  const snaps = () => {
    const pts = [0, clock.get(), ...lay.flatMap((l) => [l.start, l.end]), ...project.texts.flatMap((x) => [x.start, x.end]), ...project.captions.flatMap((x) => [x.start, x.end]), ...project.audio.flatMap((a) => [a.start, a.start + a.out - a.in]), ...project.overlays.flatMap((o) => [o.start, o.start + o.out - o.in])];
    return pts;
  };
  const snap = (v: number, skip: number[] = []) => {
    const tol = 8 / pps;
    let best = v, d = tol;
    for (const p of snaps()) if (!skip.includes(p) && Math.abs(p - v) < d) { d = Math.abs(p - v); best = p; }
    return best;
  };

  // Generic drag helper: reports seconds moved since the drag began.
  const startDrag = (e: React.PointerEvent, onMove: (dt: number, ev: PointerEvent) => void, onEnd?: (dt: number) => void) => {
    e.stopPropagation();
    const x0 = e.clientX;
    let moved = false;
    const mv = (ev: PointerEvent) => { if (Math.abs(ev.clientX - x0) > 2) moved = true; if (moved) onMove((ev.clientX - x0) / pps, ev); };
    const up = (ev: PointerEvent) => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); onEnd?.(moved ? (ev.clientX - x0) / pps : 0); };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  const seekFromEvent = (clientX: number) => {
    const r = scroller.current!.getBoundingClientRect();
    clock.set((clientX - r.left + scroller.current!.scrollLeft - LABEL_W) / pps);
  };

  // Keep the playhead in view while playing.
  // (Subscribes directly, so the timeline itself doesn't re-render every frame; only the playhead does.)
  useEffect(() => clock.subscribe(() => {
    const s = scroller.current;
    if (!s || !clock.playing()) return;
    const x = clock.get() * pps + LABEL_W;
    if (x > s.scrollLeft + s.clientWidth - 60) s.scrollLeft = x - 120;
  }), [pps, clock]);

  // Ctrl/⌘ + scroll wheel zooms.
  useEffect(() => {
    const s = scroller.current;
    if (!s) return;
    const w = (e: WheelEvent) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); setPps(Math.max(8, Math.min(400, pps * (e.deltaY < 0 ? 1.15 : 0.87)))); };
    s.addEventListener('wheel', w, { passive: false });
    return () => s.removeEventListener('wheel', w);
  }, [pps, setPps]);

  const tick = pps >= 120 ? 0.5 : pps >= 50 ? 1 : pps >= 20 ? 5 : 10;
  const sel = (kind: NonNullable<Sel>['kind'], id: string) => selected?.kind === kind && selected.id === id;

  return (
    <div ref={scroller} className="relative h-full overflow-auto rounded-[22px] border border-edge bg-card" onPointerDown={(e) => { if (e.target === e.currentTarget) onSelect(null); }}>
      <div className="relative select-none" style={{ width: width + LABEL_W, minHeight: '100%' }}>
        {/* ruler */}
        <div className="sticky top-0 z-30 flex h-7 border-b border-edge bg-card/95 backdrop-blur" onPointerDown={(e) => { seekFromEvent(e.clientX); startDrag(e, (_d, ev) => seekFromEvent(ev.clientX)); }}>
          <div className="sticky left-0 z-10 w-[44px] flex-none bg-card" />
          <div className="relative flex-1 cursor-pointer">
            {Array.from({ length: Math.ceil(width / pps / tick) + 1 }, (_, k) => k * tick).map((s) => (
              <div key={s} className="absolute top-0 h-full border-l border-edge pl-1 text-[10px] leading-7 text-mute" style={{ left: s * pps }}>
                {Number.isInteger(s) && (s % (tick >= 5 ? tick : tick * 2) === 0 || tick >= 5) ? fmtTime(s, false) : ''}
              </div>
            ))}
          </div>
        </div>

        <Row icon={<Type className="h-3.5 w-3.5" />} label="Text">
          {project.texts.map((x) => (
            <Block key={x.id} left={x.start * pps} width={(x.end - x.start) * pps} selected={sel('text', x.id)} tone="amber"
              onPick={() => onSelect({ kind: 'text', id: x.id })}
              onMove={(e) => startDrag(e, (dt) => update((p) => ({ ...p, texts: p.texts.map((y) => { if (y.id !== x.id) return y; const len = x.end - x.start; const s0 = Math.max(0, snap(x.start + dt, [x.start, x.end])); return { ...y, start: s0, end: s0 + len }; }) }), { merge: true }))}
              onTrim={(side, e) => startDrag(e, (dt) => update((p) => ({ ...p, texts: p.texts.map((y) => y.id !== x.id ? y : side === 'l' ? { ...y, start: Math.min(x.end - 0.2, Math.max(0, snap(x.start + dt, [x.start]))) } : { ...y, end: Math.max(x.start + 0.2, snap(x.end + dt, [x.end])) }) }), { merge: true }))}>
              {x.text}
            </Block>
          ))}
        </Row>

        {(project.overlays.length ? project.overlays : [null]).map((o, k) => (
          <Row key={o?.id ?? 'no-ov'} icon={<Layers className="h-3.5 w-3.5" />} label={k === 0 ? 'Overlay' : ''}>
            {o && (
              <Block left={o.start * pps} width={(o.out - o.in) * pps} selected={sel('overlay', o.id)} tone="violet"
                onPick={() => onSelect({ kind: 'overlay', id: o.id })}
                onMove={(e) => startDrag(e, (dt) => update((p) => ({ ...p, overlays: p.overlays.map((y) => y.id !== o.id ? y : { ...y, start: Math.max(0, snap(o.start + dt, [o.start, o.start + o.out - o.in])) }) }), { merge: true }))}
                onTrim={(side, e) => startDrag(e, (dt) => update((p) => ({ ...p, overlays: p.overlays.map((y) => {
                  if (y.id !== o.id) return y;
                  if (side === 'r') return { ...y, out: o.kind === 'image' ? Math.max(o.in + 0.3, o.out + dt) : Math.min(o.srcDuration || o.out + dt, Math.max(o.in + 0.3, o.out + dt)) };
                  const d = o.kind === 'image' ? Math.max(-o.start, Math.min(o.out - o.in - 0.3, dt)) : Math.max(-o.in, Math.min(o.out - o.in - 0.3, dt));
                  return o.kind === 'image' ? { ...y, start: o.start + d, out: o.out - d } : { ...y, in: o.in + d, start: Math.max(0, o.start + d) };
                }) }), { merge: true }))}>
                <span className="relative z-[1] flex items-center gap-1 truncate">{o.kind === 'image' ? <ImageIcon className="h-3 w-3 flex-none" /> : <Film className="h-3 w-3 flex-none" />}{o.name}</span>
              </Block>
            )}
          </Row>
        ))}

        <Row icon={<Film className="h-3.5 w-3.5" />} label="Video" tall>
          {project.clips.map((c, i) => {
            const l = lay[i];
            const dragging = reorder?.id === c.id;
            return (
              <Block key={c.id} left={dragging ? reorder.x : l.start * pps} width={l.len * pps} selected={sel('clip', c.id)} tone="ink" tall lifted={dragging}
                onPick={() => onSelect({ kind: 'clip', id: c.id })}
                onMove={(e) => {
                  const x0 = l.start * pps;
                  startDrag(e, (dt) => {
                    const x = x0 + dt * pps;
                    const centre = x + (l.len * pps) / 2;
                    let to = lay.findIndex((m) => centre < ((m.start + m.end) / 2) * pps);
                    if (to < 0) to = lay.length - 1;
                    setReorder({ id: c.id, x, to });
                  }, (dt) => {
                    setReorder((r) => {
                      if (r && dt !== 0 && r.to !== i) update((p) => { const arr = [...p.clips]; const [m] = arr.splice(i, 1); arr.splice(r.to, 0, m); return { ...p, clips: arr }; });
                      return null;
                    });
                  });
                }}
                onTrim={(side, e) => startDrag(e, (dt) => update((p) => ({ ...p, clips: p.clips.map((y) => {
                  if (y.id !== c.id) return y;
                  if (c.kind === 'image') { const len = Math.max(0.5, (c.out - c.in) + (side === 'r' ? dt : -dt)); return { ...y, out: c.in + len }; }
                  const ds = dt * c.speed;
                  return side === 'l' ? { ...y, in: Math.max(0, Math.min(c.out - 0.2, c.in + ds)) } : { ...y, out: Math.min(c.srcDuration, Math.max(c.in + 0.2, c.out + ds)) };
                }) }), { merge: true }))}>
                <Thumb clip={c} width={l.len * pps} />
                <span className="relative z-[1] flex items-center gap-1 truncate rounded-md bg-black/45 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {c.kind === 'image' ? <ImageIcon className="h-3 w-3 flex-none" /> : <Film className="h-3 w-3 flex-none" />}{c.name}
                  {c.effect && c.effect !== 'none' && <span className="ml-1 rounded bg-white/20 px-1 text-[9px] uppercase">{c.effect}</span>}
                  {c.speed !== 1 && <span className="ml-1 flex items-center text-amber"><Zap className="h-3 w-3" />{c.speed}×</span>}
                </span>
                <span className="relative z-[1] mt-auto self-end rounded-md bg-black/45 px-1.5 text-[10px] text-white">{fmtTime(clipLen(c))}</span>
              </Block>
            );
          })}
          {reorder && <div className="absolute top-1 bottom-1 z-20 w-1 rounded-full bg-cherry" style={{ left: (reorder.to >= lay.length ? lay[lay.length - 1].end : lay[reorder.to].start) * pps - 2 }} />}
          {project.clips.map((c, i) => i > 0 && (
            <button key={'tr' + c.id} type="button" title="Transition" aria-label={`Transition into ${c.name}`}
              onPointerDown={(e) => e.stopPropagation()} onClick={() => onSelect({ kind: 'transition', id: c.id })}
              className={cx('absolute top-1/2 z-20 grid h-6 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 text-[10px] shadow', sel('transition', c.id) ? 'border-cherry bg-cherry text-white' : c.transition.type !== 'none' ? 'border-card bg-fg text-bg' : 'border-card bg-tint text-mute')}
              style={{ left: (lay[i].start + lay[i].overlap / 2) * pps }}>
              <ArrowLeftRight className="h-3 w-3" />
            </button>
          ))}
        </Row>

        <Row icon={<Captions className="h-3.5 w-3.5" />} label="Captions">
          {project.captions.map((x) => (
            <Block key={x.id} left={x.start * pps} width={(x.end - x.start) * pps} selected={sel('caption', x.id)} tone="soft"
              onPick={() => onSelect({ kind: 'caption', id: x.id })}
              onMove={(e) => startDrag(e, (dt) => update((p) => ({ ...p, captions: p.captions.map((y) => { if (y.id !== x.id) return y; const len = x.end - x.start; const s0 = Math.max(0, snap(x.start + dt, [x.start, x.end])); return { ...y, start: s0, end: s0 + len }; }) }), { merge: true }))}
              onTrim={(side, e) => startDrag(e, (dt) => update((p) => ({ ...p, captions: p.captions.map((y) => y.id !== x.id ? y : side === 'l' ? { ...y, start: Math.min(x.end - 0.15, Math.max(0, snap(x.start + dt, [x.start]))) } : { ...y, end: Math.max(x.start + 0.15, snap(x.end + dt, [x.end])) }) }), { merge: true }))}>
              {x.text}
            </Block>
          ))}
        </Row>

        {(project.audio.length ? project.audio : [null]).map((a, k) => (
          <Row key={a?.id ?? 'empty'} icon={a?.role === 'voice' ? <Mic className="h-3.5 w-3.5" /> : <Music className="h-3.5 w-3.5" />} label={k === 0 ? 'Audio' : ''}>
            {a && (
              <Block left={a.start * pps} width={(a.out - a.in) * pps} selected={sel('audio', a.id)} tone="cherry"
                onPick={() => onSelect({ kind: 'audio', id: a.id })}
                onMove={(e) => startDrag(e, (dt) => update((p) => ({ ...p, audio: p.audio.map((y) => y.id !== a.id ? y : { ...y, start: Math.max(0, snap(a.start + dt, [a.start, a.start + a.out - a.in])) }) }), { merge: true }))}
                onTrim={(side, e) => startDrag(e, (dt) => update((p) => ({ ...p, audio: p.audio.map((y) => {
                  if (y.id !== a.id) return y;
                  if (side === 'r') return { ...y, out: Math.min(a.srcDuration || a.out + dt, Math.max(a.in + 0.3, a.out + dt)) };
                  const d = Math.max(-a.in, Math.min(a.out - a.in - 0.3, dt));
                  return { ...y, in: a.in + d, start: Math.max(0, a.start + d) };
                }) }), { merge: true }))}>
                <Wave seed={a.id} />
                <span className="relative z-[1] truncate">{a.name}</span>
              </Block>
            )}
          </Row>
        ))}

        <Playhead clock={clock} pps={pps} onGrab={(e) => startDrag(e, (_d, ev) => seekFromEvent(ev.clientX))} />
      </div>
    </div>
  );
}

function Row({ icon, label, children, tall }: { icon: React.ReactNode; label: string; children?: React.ReactNode; tall?: boolean }) {
  return (
    <div className={cx('relative flex border-b border-edge/70', tall ? 'h-[68px]' : 'h-10')}>
      <div className="sticky left-0 z-20 flex w-[44px] flex-none flex-col items-center justify-center gap-0.5 bg-card text-mute" title={label}>
        {icon}<span className="text-[9px] font-semibold uppercase tracking-wide">{label}</span>
      </div>
      <div className="relative flex-1">{children}</div>
    </div>
  );
}

function Block({ left, width, selected, tone, tall, lifted, children, onPick, onMove, onTrim }: {
  left: number; width: number; selected: boolean; tone: 'ink' | 'amber' | 'soft' | 'cherry' | 'violet'; tall?: boolean; lifted?: boolean; children: React.ReactNode;
  onPick: () => void; onMove: (e: React.PointerEvent) => void; onTrim: (side: 'l' | 'r', e: React.PointerEvent) => void;
}) {
  const tones = { ink: 'bg-ink text-white', amber: 'bg-amber text-ink', soft: 'bg-tint text-fg border border-edge', cherry: 'bg-cherry/90 text-white', violet: 'bg-[#7C3AED] text-white' };
  return (
    <div role="button" tabIndex={0} aria-pressed={selected}
      className={cx('group absolute top-1 bottom-1 flex overflow-hidden rounded-[10px] text-[11px] font-semibold', tall ? 'flex-col justify-between p-1.5' : 'items-center px-2.5', tones[tone],
        selected ? 'z-10 ring-2 ring-cherry ring-offset-2 ring-offset-card' : '', lifted ? 'z-30 opacity-80 shadow-xl' : '')}
      style={{ left, width: Math.max(6, width) }}
      onPointerDown={(e) => { onPick(); onMove(e); }}
      onKeyDown={(e) => { if (e.key === 'Enter') onPick(); }}>
      {children}
      <span aria-hidden onPointerDown={(e) => { e.stopPropagation(); onPick(); onTrim('l', e); }} className="absolute inset-y-0 left-0 z-[2] w-2 cursor-ew-resize bg-white/0 group-hover:bg-white/40" />
      <span aria-hidden onPointerDown={(e) => { e.stopPropagation(); onPick(); onTrim('r', e); }} className="absolute inset-y-0 right-0 z-[2] w-2 cursor-ew-resize bg-white/0 group-hover:bg-white/40" />
    </div>
  );
}

function Playhead({ clock, pps, onGrab }: { clock: Clock; pps: number; onGrab: (e: React.PointerEvent) => void }) {
  const t = useTime(clock);
  return (
    <div className="pointer-events-none absolute top-0 bottom-0 z-40" style={{ left: LABEL_W + t * pps }}>
      <div className="pointer-events-auto absolute -left-[7px] top-0 h-4 w-[14px] cursor-ew-resize rounded-b-md bg-cherry" onPointerDown={onGrab} />
      <div className="absolute left-0 top-0 h-full w-0.5 -translate-x-1/2 bg-cherry" />
    </div>
  );
}

/** A frame from the clip, repeated along its length. */
function Thumb({ clip, width }: { clip: EditorProject['clips'][number]; width: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    let cancelled = false;
    const paintRepeat = () => {
      const c = cv.current, f = frame.current;
      if (!c || !f) return;
      c.width = Math.max(1, Math.min(2400, Math.round(width)));
      c.height = 60;
      const ctx = c.getContext('2d')!;
      const tw = Math.round((f.width / f.height) * 60) || 60;
      for (let x = 0; x < c.width; x += tw) ctx.drawImage(f, x, 0, tw, 60);
    };
    if (frame.current) { paintRepeat(); return; }
    const off = document.createElement('canvas');
    const done = (src: CanvasImageSource, w: number, h: number) => {
      if (cancelled) return;
      off.width = Math.max(1, Math.round((w / h) * 60)); off.height = 60;
      try { off.getContext('2d')!.drawImage(src, 0, 0, off.width, 60); frame.current = off; paintRepeat(); } catch { /* ignore */ }
    };
    if (clip.kind === 'image') {
      const img = new Image(); img.onload = () => done(img, img.naturalWidth, img.naturalHeight); img.src = mediaUrl(clip.src);
    } else {
      const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = mediaUrl(previewSrc(clip.src));
      v.onloadeddata = () => { v.currentTime = Math.min(clip.in + 0.2, Math.max(0, (clip.srcDuration || 1) - 0.1)); };
      v.onseeked = () => done(v, v.videoWidth || 16, v.videoHeight || 9);
    }
    return () => { cancelled = true; };
  }, [clip.src, clip.kind, clip.in, clip.srcDuration, width]);
  return <canvas ref={cv} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80" style={{ objectPosition: 'left' }} />;
}

/** Decorative waveform bars for audio blocks. */
function Wave({ seed }: { seed: string }) {
  const bars = useMemo(() => {
    let h = 0; for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return Array.from({ length: 160 }, (_, i) => { h = (h * 1103515245 + 12345) >>> 0; return 25 + ((h >> 8) % 70) * (0.6 + 0.4 * Math.sin(i / 7)); });
  }, [seed]);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center gap-[2px] px-1 opacity-35">
      {bars.map((b, i) => <span key={i} className="w-[2px] flex-none rounded-full bg-white" style={{ height: `${Math.max(10, Math.min(100, b))}%` }} />)}
    </div>
  );
}
