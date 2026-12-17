/**
 * Live preview: plays the edit with transitions, filters, fit/blur backgrounds, text, captions and music.
 * Text and captions are drawn with the same code the export uses.
 */
import { useEffect, useMemo, useRef } from 'react';
import { usePlaying, useTime, type Clock } from './clock';
import { mediaUrl } from './media';
import { animState, drawText, type Box } from './textRender';
import { cssFilter, frameSize, layout, type EditorProject } from './types';

type Sel = { kind: string; id: string } | null;

export function Player({ project, clock, selected, onSelect, onMoveText, brandColor }: {
  project: EditorProject; clock: Clock; selected: Sel;
  onSelect: (s: Sel) => void; onMoveText: (id: string, x: number, y: number) => void; brandColor: string;
}) {
  const t = useTime(clock);
  const playing = usePlaying(clock);
  const lay = useMemo(() => layout(project.clips), [project.clips]);
  const { w: FW, h: FH } = frameSize(project.aspect, project.quality);
  const wrap = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const bgCanvas = useRef<HTMLCanvasElement>(null);
  const vids = useRef(new Map<string, HTMLVideoElement>());
  const auds = useRef(new Map<string, HTMLAudioElement>());
  const boxes = useRef<{ id: string; box: Box }[]>([]);

  // Which clips are on screen now (two during a transition).
  const active = lay.map((l, i) => ({ i, l })).filter(({ l }) => t >= l.start && t < l.end + (lay.length === 1 ? 0.001 : 0));
  if (!active.length && lay.length && t >= lay[lay.length - 1].end - 0.001) active.push({ i: lay.length - 1, l: lay[lay.length - 1] });

  // Keep <video> and <audio> elements in step with the playhead.
  useEffect(() => {
    project.clips.forEach((c, i) => {
      const el = vids.current.get(c.id);
      if (!el || c.kind !== 'video') return;
      const l = lay[i];
      const on = t >= l.start - 0.4 && t < l.end;
      const want = c.in + Math.max(0, t - l.start) * c.speed;
      el.playbackRate = c.speed;
      el.volume = Math.min(1, c.volume);
      el.muted = c.muted || !(t >= l.start && t < l.end);
      if (!on) { if (!el.paused) el.pause(); return; }
      if (playing && t >= l.start) {
        if (el.paused) void el.play().catch(() => {});
        if (Math.abs(el.currentTime - want) > 0.3) el.currentTime = want;
      } else {
        if (!el.paused) el.pause();
        if (Math.abs(el.currentTime - want) > 0.04) el.currentTime = want;
      }
    });
    project.audio.forEach((a) => {
      const el = auds.current.get(a.id);
      if (!el) return;
      const len = a.out - a.in, local = t - a.start;
      const on = local >= 0 && local < len;
      const fade = Math.min(1, a.fadeIn > 0 ? local / a.fadeIn : 1, a.fadeOut > 0 ? (len - local) / a.fadeOut : 1);
      const clipSound = project.duckMusic && a.role === 'music' && active.some(({ i }) => project.clips[i].kind === 'video' && !project.clips[i].muted);
      el.volume = Math.max(0, Math.min(1, a.volume * fade * (clipSound ? 0.35 : 1)));
      if (!on) { if (!el.paused) el.pause(); return; }
      const want = a.in + local;
      if (playing) { if (el.paused) void el.play().catch(() => {}); if (Math.abs(el.currentTime - want) > 0.3) el.currentTime = want; }
      else { if (!el.paused) el.pause(); if (Math.abs(el.currentTime - want) > 0.05) el.currentTime = want; }
    });
  });

  // Overlay: blurred background, then text and captions.
  useEffect(() => {
    const cv = overlay.current, box = wrap.current;
    if (!cv || !box) return;
    const dpr = window.devicePixelRatio || 1;
    const W = box.clientWidth, H = box.clientHeight;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const ctx = cv.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const found: { id: string; box: Box }[] = [];
    const items = [
      ...project.captions.filter((c) => t >= c.start && t < c.end).map((c) => ({ id: 'cap:' + c.id, text: c.text, style: project.captionStyle, x: 0.5, y: project.captionStyle.y, start: c.start, end: c.end, anim: 'none' })),
      ...project.texts.filter((x) => t >= x.start && t < x.end).map((x) => ({ id: x.id, text: x.text, style: x.style, x: x.x, y: x.y, start: x.start, end: x.end, anim: x.anim })),
    ];
    for (const o of items) {
      const st = animState(o.anim, t - o.start, o.end - o.start);
      ctx.save();
      const cx = o.x * W, cy = (o.y + st.dy) * H;
      ctx.translate(cx, cy); ctx.scale(st.scale, st.scale); ctx.translate(-cx, -cy);
      const b = drawText(ctx, o.text, o.style, W, cx, cy, { alpha: st.alpha });
      ctx.restore();
      found.push({ id: o.id, box: b });
      if (selected && (selected.id === o.id || 'cap:' + selected.id === o.id)) {
        ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = '#E11D48'; ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12); ctx.restore();
      }
    }
    boxes.current = found;
  });

  // Blurred copy of the current frame behind "fit" clips.
  useEffect(() => {
    if (project.background !== 'blur') return;
    let raf = 0;
    const draw = () => {
      const cv = bgCanvas.current;
      const cur = active[active.length - 1];
      if (cv && cur) {
        const c = project.clips[cur.i];
        const el = c.kind === 'video' ? vids.current.get(c.id) : (document.getElementById('img-' + c.id) as HTMLImageElement | null);
        const ctx = cv.getContext('2d');
        try { if (el && ctx) ctx.drawImage(el, 0, 0, cv.width, cv.height); } catch { /* not ready */ }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  });

  // Drag text on the preview.
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const hit = (e: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    for (let k = boxes.current.length - 1; k >= 0; k--) {
      const { id, box } = boxes.current[k];
      if (x >= box.x - 8 && x <= box.x + box.w + 8 && y >= box.y - 8 && y <= box.y + box.h + 8) return { id, x, y, r };
    }
    return { id: null, x, y, r };
  };

  const curClip = active[active.length - 1];
  const fitAny = active.some(({ i }) => project.clips[i].fit === 'fit');
  const bg = project.background === 'white' ? '#FFFFFF' : project.background === 'brand' ? brandColor : '#000000';

  return (
    <div className="flex h-full w-full items-center justify-center">
      <div ref={wrap} className="relative overflow-hidden rounded-[14px] shadow-[0_24px_60px_rgba(0,0,0,.25)]"
        style={{ aspectRatio: `${FW} / ${FH}`, height: FW >= FH ? 'auto' : '100%', width: FW >= FH ? '100%' : 'auto', maxHeight: '100%', maxWidth: '100%', background: bg }}>
        {project.background === 'blur' && fitAny && (
          <canvas ref={bgCanvas} width={48} height={Math.round((48 * FH) / FW)} aria-hidden className="absolute inset-0 h-full w-full scale-110 opacity-90 [filter:blur(28px)_brightness(.85)]" />
        )}
        {project.clips.map((c, i) => {
          const l = lay[i];
          const on = active.some((a) => a.i === i);
          const near = t >= l.start - 2 && t < l.end + 1;
          if (!near && !on) return null;
          // transition look (preview approximation of the export's xfade)
          let opacity = on ? 1 : 0, transform = '';
          const nextIdx = active.find((a) => a.i === i + 1);
          if (on && l.overlap > 0 && t < l.start + l.overlap) {
            const k = (t - l.start) / l.overlap, type = c.transition.type;
            if (type === 'slideleft') transform = `translateX(${(1 - k) * 100}%)`;
            else if (type === 'slideup') transform = `translateY(${(1 - k) * 100}%)`;
            else if (type === 'zoomin') { opacity = k; transform = `scale(${1.25 - 0.25 * k})`; }
            else if (type === 'fadeblack' || type === 'fadewhite') opacity = Math.max(0, k * 2 - 1);
            else opacity = k;
          }
          const nextType = project.clips[i + 1]?.transition.type;
          if (on && nextIdx && (nextType === 'fadeblack' || nextType === 'fadewhite')) {
            const nl = lay[i + 1], k = (t - nl.start) / nl.overlap;
            opacity = Math.max(0, 1 - k * 2);
          }
          const kb = c.kind === 'image' && c.kenBurns ? ` scale(${1 + 0.08 * Math.min(1, Math.max(0, (t - l.start) / l.len))})` : '';
          const style: React.CSSProperties = { opacity, transform: (transform + kb) || undefined, filter: cssFilter(c), objectFit: c.fit === 'fill' ? 'cover' : 'contain', zIndex: i + 1 };
          return c.kind === 'video'
            ? <video key={c.id} ref={(el) => { if (el) vids.current.set(c.id, el); else vids.current.delete(c.id); }} src={mediaUrl(c.src)} preload="auto" playsInline
                className="absolute inset-0 h-full w-full" style={style} />
            : <img key={c.id} id={'img-' + c.id} src={mediaUrl(c.src)} alt="" className="absolute inset-0 h-full w-full" style={style} />;
        })}
        {project.clips.length > 1 && curClip && project.clips[curClip.i].transition.type === 'fadewhite' && lay[curClip.i].overlap > 0 && t < lay[curClip.i].start + lay[curClip.i].overlap && (
          <div aria-hidden className="absolute inset-0 z-[80] bg-white" style={{ opacity: 1 - Math.abs(((t - lay[curClip.i].start) / lay[curClip.i].overlap) * 2 - 1) }} />
        )}
        {project.audio.map((a) => (
          <audio key={a.id} ref={(el) => { if (el) auds.current.set(a.id, el); else auds.current.delete(a.id); }} src={mediaUrl(a.src)} preload="auto" />
        ))}
        <canvas ref={overlay} className="absolute inset-0 z-[90] h-full w-full touch-none"
          onPointerDown={(e) => {
            const h = hit(e);
            if (!h.id) { onSelect(null); return; }
            const isCap = h.id.startsWith('cap:');
            onSelect(isCap ? { kind: 'caption', id: h.id.slice(4) } : { kind: 'text', id: h.id });
            if (isCap) return;
            const txt = project.texts.find((x) => x.id === h.id)!;
            drag.current = { id: h.id, dx: txt.x - h.x / h.r.width, dy: txt.y - h.y / h.r.height };
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            const r = wrap.current!.getBoundingClientRect();
            const snap = (v: number) => (Math.abs(v - 0.5) < 0.02 ? 0.5 : v);
            onMoveText(drag.current.id, snap(Math.max(0.02, Math.min(0.98, (e.clientX - r.left) / r.width + drag.current.dx))), Math.max(0.03, Math.min(0.97, (e.clientY - r.top) / r.height + drag.current.dy)));
          }}
          onPointerUp={() => { drag.current = null; }} />
        {!project.clips.length && (
          <div className="absolute inset-0 z-[95] grid place-items-center p-6 text-center text-sm text-white/70">Add videos or photos to start your edit.</div>
        )}
      </div>
    </div>
  );
}
