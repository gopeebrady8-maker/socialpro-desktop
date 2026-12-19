/**
 * Live preview: plays the edit with transitions, filters, fit/blur backgrounds, text, captions and music.
 * Text and captions are drawn with the same code the export uses.
 */
import { useEffect, useMemo, useRef } from 'react';
import { usePlaying, useTime, type Clock } from './clock';
import { mediaUrl } from './media';
import { animState, drawText, type Box } from './textRender';
import { ensureProxy, previewSrc, proxyStatus, useProxies } from './proxy';
import { cssFilter, effectAt, frameSize, layout, type EditorProject } from './types';

type Sel = { kind: string; id: string } | null;

export function Player({ project, clock, selected, onSelect, onMoveText, onMoveOverlay, brandColor }: {
  project: EditorProject; clock: Clock; selected: Sel;
  onSelect: (s: Sel) => void; onMoveText: (id: string, x: number, y: number) => void;
  onMoveOverlay: (id: string, patch: { x?: number; y?: number; w?: number }) => void; brandColor: string;
}) {
  const pipVids = useRef(new Map<string, HTMLVideoElement>());
  useProxies();
  useEffect(() => {
    project.clips.forEach((c) => c.kind === 'video' && ensureProxy(c.src));
    project.overlays.forEach((o) => o.kind === 'video' && ensureProxy(o.src));
  }, [project.clips, project.overlays]);
  const px = proxyStatus();
  const pipDrag = useRef(new Map<string, (e: React.PointerEvent, mode: 'move' | 'size') => void>());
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
    project.overlays.forEach((o) => {
      const el = pipVids.current.get(o.id);
      if (!el || o.kind !== 'video') return;
      const local = t - o.start, on = local >= 0 && local < o.out - o.in;
      el.muted = o.muted || !on; el.volume = Math.min(1, o.volume);
      if (!on) { if (!el.paused) el.pause(); return; }
      const want = o.in + local;
      if (playing) { if (el.paused) void el.play().catch(() => {}); if (Math.abs(el.currentTime - want) > 0.3) el.currentTime = want; }
      else { if (!el.paused) el.pause(); if (Math.abs(el.currentTime - want) > 0.04) el.currentTime = want; }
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
      const st = animState(playing ? o.anim : 'none', t - o.start, o.end - o.start);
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

  // The clock follows the video on screen while it plays (no drift, so no stutter from catch-up jumps).
  const activeRef = useRef(active);
  activeRef.current = active;
  useEffect(() => {
    clock.setMaster(() => {
      const cur = activeRef.current[activeRef.current.length - 1];
      if (!cur) return null;
      const c = project.clips[cur.i];
      if (c.kind !== 'video') return null;
      const el = vids.current.get(c.id);
      if (!el || el.paused || el.seeking || el.readyState < 3) return null;
      return cur.l.start + (el.currentTime - c.in) / c.speed;
    });
    return () => clock.setMaster(null);
  }, [clock, project.clips]);

  // Blurred copy of the current frame behind "fit" clips: a tiny canvas scaled up is the blur (cheap), ~12 times a second.
  const curKey = active.length ? project.clips[active[active.length - 1].i]?.id : '';
  useEffect(() => {
    if (project.background !== 'blur') return;
    let raf = 0, lastDraw = 0;
    const draw = (now: number) => {
      if (now - lastDraw > 80 || !playing) {
        lastDraw = now;
        const cv = bgCanvas.current;
        const cur = activeRef.current[activeRef.current.length - 1];
        if (cv && cur) {
          const c = project.clips[cur.i];
          const el = c.kind === 'video' ? vids.current.get(c.id) : (document.getElementById('img-' + c.id) as HTMLImageElement | null);
          const ctx = cv.getContext('2d');
          try { if (el && ctx) ctx.drawImage(el, 0, 0, cv.width, cv.height); } catch { /* not ready */ }
        }
      }
      if (playing) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const again = setTimeout(() => requestAnimationFrame(draw), 250); // after a seek lands
    return () => { cancelAnimationFrame(raf); clearTimeout(again); };
  }, [project.background, project.clips, curKey, playing, playing ? 0 : t]); // eslint-disable-line react-hooks/exhaustive-deps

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
    <div className="relative flex h-full w-full items-center justify-center">
      {px.making > 0 && (
        <div className="absolute left-2 top-2 z-[100] flex items-center gap-2 rounded-full bg-black/70 px-3 py-1.5 text-[11px] font-semibold text-white" title="Heavy clips (4K, 60fps, HEVC) get a light copy for smooth editing. Your export still uses the full-quality original.">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cherry" />Making smooth preview… {px.pct}%
        </div>
      )}
      <div ref={wrap} className="relative overflow-hidden rounded-[14px] shadow-[0_24px_60px_rgba(0,0,0,.25)]"
        style={{ aspectRatio: `${FW} / ${FH}`, height: FW >= FH ? 'auto' : '100%', width: FW >= FH ? '100%' : 'auto', maxHeight: '100%', maxWidth: '100%', background: bg }}>
        {project.background === 'blur' && fitAny && (
          <canvas ref={bgCanvas} width={12} height={Math.max(8, Math.round((12 * FH) / FW))} aria-hidden className="absolute inset-0 h-full w-full scale-110 opacity-90 brightness-[.85]" />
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
          const kk = Math.min(1, Math.max(0, (t - l.start) / l.len));
          const fx = c.effect && c.effect !== 'none' ? effectAt(c.effect, kk, Math.max(0, t - l.start)) : null;
          const kb = fx ? ` translate(${(fx.dx * 100).toFixed(2)}%, ${(fx.dy * 100).toFixed(2)}%) scale(${fx.z.toFixed(4)})`
            : c.kind === 'image' && c.kenBurns ? ` scale(${1 + 0.08 * kk})` : '';
          const style: React.CSSProperties = { opacity, transform: (transform + kb) || undefined, filter: cssFilter(c), objectFit: c.fit === 'fill' ? 'cover' : 'contain', zIndex: i + 1 };
          return c.kind === 'video'
            ? <video key={c.id} ref={(el) => { if (el) vids.current.set(c.id, el); else vids.current.delete(c.id); }} src={mediaUrl(previewSrc(c.src))} preload="auto" playsInline
                className="absolute inset-0 h-full w-full" style={style} />
            : <img key={c.id} id={'img-' + c.id} src={mediaUrl(c.src)} alt="" className="absolute inset-0 h-full w-full" style={style} />;
        })}
        {project.clips.length > 1 && curClip && project.clips[curClip.i].transition.type === 'fadewhite' && lay[curClip.i].overlap > 0 && t < lay[curClip.i].start + lay[curClip.i].overlap && (
          <div aria-hidden className="absolute inset-0 z-[80] bg-white" style={{ opacity: 1 - Math.abs(((t - lay[curClip.i].start) / lay[curClip.i].overlap) * 2 - 1) }} />
        )}
        {project.overlays.map((o, k) => {
          const local = t - o.start, len = o.out - o.in;
          const on = local >= 0 && local < len;
          const near = local > -2 && local < len + 1;
          if (!near) return null;
          const pop = o.anim === 'none' || !playing ? 1 : Math.min(1, Math.max(0, local / (o.anim === 'pop' ? 0.15 : 0.3)));
          const isSel = selected?.kind === 'overlay' && selected.id === o.id;
          const style: React.CSSProperties = {
            left: `${(o.x - o.w / 2) * 100}%`, width: `${o.w * 100}%`, aspectRatio: String(o.aspect || 1),
            top: `calc(${o.y * 100}% - ${(o.w / 2) * (FW / FH) / (o.aspect || 1) * 100}%)`,
            opacity: on ? o.opacity * pop : 0, zIndex: 60 + k, borderRadius: o.round ? '8%' : 0,
            transform: o.anim === 'pop' ? `scale(${0.85 + 0.15 * pop})` : o.anim === 'slideup' ? `translateY(${(1 - pop) * 20}%)` : undefined,
            outline: isSel ? '2px dashed #E11D48' : undefined, outlineOffset: 4,
          };
          const drag = (e: React.PointerEvent, mode: 'move' | 'size') => {
            e.stopPropagation(); onSelect({ kind: 'overlay', id: o.id });
            const r = wrap.current!.getBoundingClientRect();
            const x0 = e.clientX, y0 = e.clientY, ox = o.x, oy = o.y, ow = o.w;
            const mv = (ev: PointerEvent) => {
              const dx = (ev.clientX - x0) / r.width, dy = (ev.clientY - y0) / r.height;
              if (mode === 'move') {
                const snap = (v: number) => (Math.abs(v - 0.5) < 0.015 ? 0.5 : v);
                onMoveOverlay(o.id, { x: snap(Math.max(0, Math.min(1, ox + dx))), y: snap(Math.max(0, Math.min(1, oy + dy))) });
              } else onMoveOverlay(o.id, { w: Math.max(0.08, Math.min(1, ow + dx * 2)) });
            };
            const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
            window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
          };
          pipDrag.current.set(o.id, drag);
          return (
            <div key={o.id} data-pip={o.id} className="absolute touch-none" style={{ ...style, pointerEvents: on ? 'auto' : 'none' }} onPointerDown={(e) => drag(e, 'move')}>
              <div className="h-full w-full overflow-hidden" style={{ borderRadius: o.round ? '8%' : 0 }}>
                {o.kind === 'video'
                  ? <video ref={(el) => { if (el) pipVids.current.set(o.id, el); else pipVids.current.delete(o.id); }} src={mediaUrl(previewSrc(o.src))} preload="auto" playsInline className="h-full w-full object-cover" />
                  : <img src={mediaUrl(o.src)} alt="" draggable={false} className="h-full w-full object-cover" />}
              </div>
              {isSel && <span aria-label="Resize" data-pip-size={o.id} onPointerDown={(e) => drag(e, 'size')} className="absolute -bottom-2 -right-2 h-4 w-4 cursor-nwse-resize rounded-full border-2 border-white bg-cherry" />}
            </div>
          );
        })}
        {project.audio.map((a) => (
          <audio key={a.id} ref={(el) => { if (el) auds.current.set(a.id, el); else auds.current.delete(a.id); }} src={mediaUrl(a.src)} preload="auto" />
        ))}
        <canvas ref={overlay} className="absolute inset-0 z-[90] h-full w-full touch-none"
          onPointerDown={(e) => {
            const h = hit(e);
            if (!h.id) {
              // Not on text: maybe on a picture-in-picture layer underneath.
              const els = document.elementsFromPoint(e.clientX, e.clientY) as HTMLElement[];
              const sizeEl = els.find((el) => el.dataset?.pipSize);
              const under = sizeEl?.dataset.pipSize ?? els.map((el) => el.closest?.('[data-pip]')?.getAttribute('data-pip')).find(Boolean);
              if (under && pipDrag.current.get(under)) { pipDrag.current.get(under)!(e, sizeEl ? 'size' : 'move'); return; }
              onSelect(null); return;
            }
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
