/** Right-hand panel: settings for the selected clip, transition, text, caption or audio, or the whole project. */
import { Copy, Scissors, Trash2, Volume2, VolumeX, AlignLeft, AlignCenter, AlignRight, ImageDown } from 'lucide-react';
import { cx, Input, Select, Textarea, Toggle } from '@/components/ui';
import type { Clock } from './clock';
import { FONTS, fontStack } from './textRender';
import { ASPECTS, clipLen, EFFECTS, FILTERS, fmtTime, TEXT_PRESETS, TRANSITIONS, type Clip, type EditorProject, type FilterPreset, type OverlayItem, type TextItem, type TextStyle } from './types';
import type { Sel } from './Timeline';

type Update = (fn: (p: EditorProject) => EditorProject, o?: { merge?: boolean }) => void;

export const SWATCHES = ['#FFFFFF', '#0F1012', '#E11D48', '#F5A524', '#22C55E', '#3B82F6', '#A855F7', '#F472B6'];

export function Inspector({ project, update, sel, setSel, clock, onSplit, onDuplicate, onDelete, brandColor }: {
  project: EditorProject; update: Update; sel: Sel; setSel: (s: Sel) => void; clock: Clock;
  onSplit: () => void; onDuplicate: () => void; onDelete: () => void; brandColor: string;
}) {
  const clip = sel?.kind === 'clip' || sel?.kind === 'transition' ? project.clips.find((c) => c.id === sel.id) : undefined;
  const text = sel?.kind === 'text' ? project.texts.find((x) => x.id === sel.id) : undefined;
  const cap = sel?.kind === 'caption' ? project.captions.find((x) => x.id === sel.id) : undefined;
  const audio = sel?.kind === 'audio' ? project.audio.find((x) => x.id === sel.id) : undefined;
  const ov = sel?.kind === 'overlay' ? project.overlays.find((x) => x.id === sel.id) : undefined;

  const setClip = (patch: Partial<Clip>, merge = false) => update((p) => ({ ...p, clips: p.clips.map((c) => (c.id === clip!.id ? { ...c, ...patch } : c)) }), { merge });
  const setText = (patch: Partial<TextItem>, merge = false) => update((p) => ({ ...p, texts: p.texts.map((x) => (x.id === text!.id ? { ...x, ...patch } : x)) }), { merge });
  const setStyle = (patch: Partial<TextStyle>, merge = false) => setText({ style: { ...text!.style, ...patch } }, merge);

  const actions = (canSplit = true) => (
    <div className="flex gap-1.5">
      {canSplit && <IconBtn label="Split at playhead (S)" onClick={onSplit}><Scissors className="h-4 w-4" /></IconBtn>}
      <IconBtn label="Duplicate (⌘D)" onClick={onDuplicate}><Copy className="h-4 w-4" /></IconBtn>
      <IconBtn label="Delete (⌫)" onClick={onDelete} danger><Trash2 className="h-4 w-4" /></IconBtn>
    </div>
  );

  if (sel?.kind === 'transition' && clip) {
    const i = project.clips.indexOf(clip);
    return (
      <Panel title="Transition" sub={`${project.clips[i - 1]?.name ?? ''} → ${clip.name}`}>
        <div className="grid grid-cols-3 gap-1.5">
          {TRANSITIONS.map((t) => (
            <button key={t.id} type="button" onClick={() => setClip({ transition: { ...clip.transition, type: t.id } })}
              className={cx('rounded-xl border px-2 py-2.5 text-xs font-semibold', clip.transition.type === t.id ? 'border-fg bg-fg text-bg' : 'border-edge hover:bg-tint')}>{t.label}</button>
          ))}
        </div>
        {clip.transition.type !== 'none' && <Slider label="Length" value={clip.transition.duration} min={0.2} max={1.5} step={0.05} fmt={(v) => v.toFixed(2) + 's'} onChange={(v) => setClip({ transition: { ...clip.transition, duration: v } }, true)} />}
        <button type="button" className="text-left text-xs font-semibold text-accent underline" onClick={() => update((p) => ({ ...p, clips: p.clips.map((c, k) => (k > 0 ? { ...c, transition: { ...clip.transition } } : c)) }))}>Use this transition between every clip</button>
      </Panel>
    );
  }

  if (clip) {
    return (
      <Panel title={clip.kind === 'image' ? 'Photo' : 'Clip'} sub={clip.name} actions={actions()}>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <Stat label="Length" value={fmtTime(clipLen(clip))} />
          {clip.kind === 'video' && <Stat label="Starts at" value={fmtTime(clip.in)} />}
          {clip.kind === 'video' && <Stat label="Ends at" value={fmtTime(clip.out)} />}
        </div>
        {clip.kind === 'image' && <Slider label="Show for" value={clip.out - clip.in} min={0.5} max={15} step={0.1} fmt={(v) => v.toFixed(1) + 's'} onChange={(v) => setClip({ out: clip.in + v }, true)} />}
        {clip.kind === 'video' && (
          <>
            <Label>Speed</Label>
            <div className="flex flex-wrap gap-1.5">
              {[0.25, 0.5, 1, 1.5, 2, 3].map((s) => <Chip key={s} on={clip.speed === s} onClick={() => setClip({ speed: s })}>{s}×</Chip>)}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" aria-label={clip.muted ? 'Unmute' : 'Mute'} onClick={() => setClip({ muted: !clip.muted })} className="grid h-9 w-9 flex-none place-items-center rounded-full bg-tint">{clip.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}</button>
              <div className="flex-1"><Slider label="Volume" value={clip.volume} min={0} max={2} step={0.05} fmt={(v) => Math.round(v * 100) + '%'} onChange={(v) => setClip({ volume: v, muted: false }, true)} /></div>
            </div>
          </>
        )}
        <Label>Frame</Label>
        <div className="grid grid-cols-2 gap-1.5">
          <Chip on={clip.fit === 'fill'} onClick={() => setClip({ fit: 'fill' })}>Fill (crop)</Chip>
          <Chip on={clip.fit === 'fit'} onClick={() => setClip({ fit: 'fit' })}>Fit (show all)</Chip>
        </div>
        <Label>Motion effect</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {EFFECTS.map((fx) => <Chip key={fx.id} on={(clip.effect ?? 'none') === fx.id} onClick={() => setClip({ effect: fx.id })}>{fx.label}</Chip>)}
        </div>
        {clip.kind === 'image' && <Toggle checked={clip.kenBurns} onChange={(v) => setClip({ kenBurns: v })} label="Slow zoom" note="Gentle movement on photos" />}
        <Label>Filter</Label>
        <div className="grid grid-cols-4 gap-1.5">
          {(Object.keys(FILTERS) as FilterPreset[]).map((f) => (
            <button key={f} type="button" onClick={() => setClip({ filter: f })} className={cx('flex flex-col items-center gap-1 rounded-xl p-1 text-[10px] font-semibold', clip.filter === f ? 'bg-fg text-bg' : 'hover:bg-tint')}>
              <span className="h-9 w-full rounded-lg bg-[linear-gradient(135deg,#F5A524,#E11D48_45%,#3B82F6)]" style={{ filter: `saturate(${1 + FILTERS[f].adjust.saturation}) contrast(${1 + FILTERS[f].adjust.contrast}) brightness(${1 + FILTERS[f].adjust.brightness})${FILTERS[f].tint ? (FILTERS[f].tint![0] > 1 ? ' sepia(.3)' : ' hue-rotate(-15deg)') : ''}` }} />
              {FILTERS[f].label}
            </button>
          ))}
        </div>
        <Label>Adjust</Label>
        {(['brightness', 'contrast', 'saturation'] as const).map((k) => (
          <Slider key={k} label={k[0].toUpperCase() + k.slice(1)} value={clip.adjust[k]} min={-1} max={1} step={0.02} fmt={(v) => (v > 0 ? '+' : '') + Math.round(v * 100)} onChange={(v) => setClip({ adjust: { ...clip.adjust, [k]: v } }, true)} />
        ))}
        <button type="button" className="text-left text-xs font-semibold text-accent underline" onClick={() => update((p) => ({ ...p, clips: p.clips.map((c) => ({ ...c, filter: clip.filter, adjust: { ...clip.adjust } })) }))}>Apply this look to every clip</button>
      </Panel>
    );
  }

  if (text) {
    return (
      <Panel title="Text" actions={actions()}>
        <Textarea rows={3} value={text.text} onChange={(e) => setText({ text: e.target.value }, true)} aria-label="Text" />
        <div className="grid grid-cols-4 gap-1.5">
          {TEXT_PRESETS.map((p) => (
            <button key={p.id} type="button" onClick={() => setStyle({ ...p.style, size: text.style.size })} className={cx('rounded-xl px-1 py-2 text-[11px] font-bold', text.style.preset === p.id ? 'ring-2 ring-fg' : '')}
              style={{ background: p.style.bg ?? '#3A3C42', color: p.style.color, WebkitTextStroke: p.style.stroke ? `0.6px ${p.style.stroke}` : undefined, fontFamily: fontStack(p.style.font) }}>{p.label}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Select aria-label="Font" value={text.style.font} onChange={(e) => setStyle({ font: e.target.value })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</Select>
          <div className="flex items-center justify-around rounded-[16px] bg-tint">
            {(['left', 'center', 'right'] as const).map((a) => (
              <button key={a} type="button" aria-label={`Align ${a}`} onClick={() => setStyle({ align: a })} className={cx('grid h-9 w-9 place-items-center rounded-full', text.style.align === a && 'bg-card shadow')}>
                {a === 'left' ? <AlignLeft className="h-4 w-4" /> : a === 'center' ? <AlignCenter className="h-4 w-4" /> : <AlignRight className="h-4 w-4" />}
              </button>
            ))}
          </div>
        </div>
        <Slider label="Size" value={text.style.size} min={2.5} max={16} step={0.1} fmt={(v) => v.toFixed(1)} onChange={(v) => setStyle({ size: v }, true)} />
        <ColorRow label="Colour" value={text.style.color} onChange={(c) => setStyle({ color: c ?? '#FFFFFF' })} />
        <ColorRow label="Outline" value={text.style.stroke} onChange={(c) => setStyle({ stroke: c })} allowNone />
        <ColorRow label="Box" value={text.style.bg} onChange={(c) => setStyle({ bg: c })} allowNone extra={brandColor} />
        <div className="grid grid-cols-2 gap-2">
          <Toggle checked={text.style.uppercase} onChange={(v) => setStyle({ uppercase: v })} label="CAPITALS" />
          <Toggle checked={text.style.shadow} onChange={(v) => setStyle({ shadow: v })} label="Shadow" />
        </div>
        <Label>Position</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {[['Top', 0.16], ['Middle', 0.5], ['Bottom', 0.8]].map(([l, y]) => <Chip key={l as string} on={Math.abs(text.y - (y as number)) < 0.02} onClick={() => setText({ x: 0.5, y: y as number })}>{l}</Chip>)}
        </div>
        <p className="text-[11px] text-mute">Or drag the text on the preview.</p>
        <Label>Animation</Label>
        <div className="grid grid-cols-4 gap-1.5">
          {([['none', 'None'], ['pop', 'Pop'], ['fade', 'Fade'], ['slideup', 'Rise']] as const).map(([v, l]) => <Chip key={v} on={text.anim === v} onClick={() => setText({ anim: v })}>{l}</Chip>)}
        </div>
        <TimeRow start={text.start} end={text.end} clock={clock} onChange={(s, e) => setText({ start: s, end: e })} />
      </Panel>
    );
  }

  if (cap) {
    return (
      <Panel title="Caption" actions={actions(false)}>
        <Textarea rows={2} value={cap.text} onChange={(e) => update((p) => ({ ...p, captions: p.captions.map((x) => (x.id === cap.id ? { ...x, text: e.target.value } : x)) }), { merge: true })} aria-label="Caption text" />
        <TimeRow start={cap.start} end={cap.end} clock={clock} onChange={(s, e) => update((p) => ({ ...p, captions: p.captions.map((x) => (x.id === cap.id ? { ...x, start: s, end: e } : x)) }))} />
        <p className="text-xs text-mute">The look and position of all captions is set in the <b>Captions</b> panel on the left.</p>
      </Panel>
    );
  }

  if (ov) {
    const setO = (patch: Partial<OverlayItem>, merge = false) => update((p) => ({ ...p, overlays: p.overlays.map((o) => (o.id === ov.id ? { ...o, ...patch } : o)) }), { merge });
    return (
      <Panel title="Overlay" sub={ov.name} actions={actions()}>
        <p className="text-xs text-mute">Drag it on the preview to move it. Drag the red corner dot to resize.</p>
        <Slider label="Size" value={ov.w} min={0.08} max={1} step={0.01} fmt={(v) => Math.round(v * 100) + '%'} onChange={(v) => setO({ w: v }, true)} />
        <Slider label="Opacity" value={ov.opacity} min={0.1} max={1} step={0.01} fmt={(v) => Math.round(v * 100) + '%'} onChange={(v) => setO({ opacity: v }, true)} />
        <Label>Position</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {([['Top left', 0.28, 0.2], ['Top right', 0.72, 0.2], ['Centre', 0.5, 0.5], ['Bottom left', 0.28, 0.8], ['Bottom right', 0.72, 0.8], ['Full', 0.5, 0.5]] as const).map(([l, x, y]) => (
            <Chip key={l} on={Math.abs(ov.x - x) < 0.02 && Math.abs(ov.y - y) < 0.02 && (l === 'Full') === (ov.w > 0.99)} onClick={() => setO(l === 'Full' ? { x, y, w: 1, round: false } : { x, y, w: ov.w > 0.99 ? 0.4 : ov.w })}>{l}</Chip>
          ))}
        </div>
        <Toggle checked={ov.round} onChange={(v) => setO({ round: v })} label="Rounded corners" />
        {ov.kind === 'video' && (
          <div className="flex items-center gap-2">
            <button type="button" aria-label={ov.muted ? 'Unmute' : 'Mute'} onClick={() => setO({ muted: !ov.muted })} className="grid h-9 w-9 flex-none place-items-center rounded-full bg-tint">{ov.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}</button>
            <div className="flex-1"><Slider label="Volume" value={ov.volume} min={0} max={2} step={0.05} fmt={(v) => Math.round(v * 100) + '%'} onChange={(v) => setO({ volume: v, muted: false }, true)} /></div>
          </div>
        )}
        {ov.kind === 'image' && <Slider label="Show for" value={ov.out - ov.in} min={0.3} max={60} step={0.1} fmt={(v) => v.toFixed(1) + 's'} onChange={(v) => setO({ out: ov.in + v }, true)} />}
        <Label>Animation</Label>
        <div className="grid grid-cols-4 gap-1.5">
          {([['none', 'None'], ['pop', 'Pop'], ['fade', 'Fade'], ['slideup', 'Rise']] as const).map(([v, l]) => <Chip key={v} on={ov.anim === v} onClick={() => setO({ anim: v })}>{l}</Chip>)}
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs"><Stat label="Starts" value={fmtTime(ov.start)} /><Stat label="Length" value={fmtTime(ov.out - ov.in)} /></div>
      </Panel>
    );
  }

  if (audio) {
    const setA = (patch: Partial<typeof audio>, merge = false) => update((p) => ({ ...p, audio: p.audio.map((a) => (a.id === audio.id ? { ...a, ...patch } : a)) }), { merge });
    return (
      <Panel title="Audio" sub={audio.name} actions={actions()}>
        <div className="grid grid-cols-3 gap-1.5">
          {([['music', 'Music'], ['voice', 'Voice-over'], ['sfx', 'Sound effect']] as const).map(([v, l]) => <Chip key={v} on={audio.role === v} onClick={() => setA({ role: v })}>{l}</Chip>)}
        </div>
        <Slider label="Volume" value={audio.volume} min={0} max={2} step={0.05} fmt={(v) => Math.round(v * 100) + '%'} onChange={(v) => setA({ volume: v }, true)} />
        <Slider label="Fade in" value={audio.fadeIn} min={0} max={5} step={0.1} fmt={(v) => v.toFixed(1) + 's'} onChange={(v) => setA({ fadeIn: v }, true)} />
        <Slider label="Fade out" value={audio.fadeOut} min={0} max={5} step={0.1} fmt={(v) => v.toFixed(1) + 's'} onChange={(v) => setA({ fadeOut: v }, true)} />
        <div className="grid grid-cols-2 gap-2 text-xs"><Stat label="Starts" value={fmtTime(audio.start)} /><Stat label="Length" value={fmtTime(audio.out - audio.in)} /></div>
      </Panel>
    );
  }

  // Nothing selected: the project.
  return (
    <Panel title="Video settings">
      <Input aria-label="Video name" value={project.name} onChange={(e) => update((p) => ({ ...p, name: e.target.value }), { merge: true })} />
      <Label>Format</Label>
      <div className="grid grid-cols-2 gap-1.5">
        {ASPECTS.map((a) => (
          <button key={a.id} type="button" onClick={() => update((p) => ({ ...p, aspect: a.id }))} className={cx('flex items-center gap-2 rounded-xl border p-2 text-left', project.aspect === a.id ? 'border-fg bg-fg text-bg' : 'border-edge hover:bg-tint')}>
            <span className="grid h-8 w-8 flex-none place-items-center"><span className="block rounded-[3px] border-2 border-current" style={{ width: a.id === '16:9' ? 28 : a.id === '1:1' ? 22 : a.id === '4:5' ? 20 : 16, height: a.id === '16:9' ? 16 : a.id === '1:1' ? 22 : a.id === '4:5' ? 25 : 28 }} /></span>
            <span><span className="block text-sm font-bold">{a.label}</span><span className="block text-[10px] leading-tight opacity-70">{a.note}</span></span>
          </button>
        ))}
      </div>
      <Label>Background (for “Fit” clips)</Label>
      <div className="grid grid-cols-4 gap-1.5">
        {([['blur', 'Blur'], ['black', 'Black'], ['white', 'White'], ['brand', 'Brand']] as const).map(([v, l]) => <Chip key={v} on={project.background === v} onClick={() => update((p) => ({ ...p, background: v }))}>{l}</Chip>)}
      </div>
      <Label>Export quality</Label>
      <div className="grid grid-cols-3 gap-1.5">
        {(['720p', '1080p', '4k'] as const).map((q) => <Chip key={q} on={project.quality === q} onClick={() => update((p) => ({ ...p, quality: q }))}>{q === '4k' ? '4K' : q}</Chip>)}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {([24, 30, 60] as const).map((f) => <Chip key={f} on={project.fps === f} onClick={() => update((p) => ({ ...p, fps: f }))}>{f} fps</Chip>)}
      </div>
      <Toggle checked={project.duckMusic} onChange={(v) => update((p) => ({ ...p, duckMusic: v }))} label="Lower music when people talk" note="Music gets quieter while your clips have sound" />
      <div className="flex items-center justify-between gap-2 rounded-2xl bg-tint p-3">
        <div><div className="text-sm font-semibold">Cover frame</div><div className="text-xs text-mute">At {fmtTime(project.cover)}. Saved next to your video on export.</div></div>
        <button type="button" onClick={() => update((p) => ({ ...p, cover: clock.get() }))} className="flex flex-none items-center gap-1.5 rounded-full bg-card px-3 py-2 text-xs font-semibold shadow-sm"><ImageDown className="h-3.5 w-3.5" />Use this frame</button>
      </div>
      <p className="text-[11px] text-mute">Tip: select anything on the timeline or the preview to edit it. Space plays, S splits, ⌘Z undoes.</p>
      <button type="button" className="sr-only" onClick={() => setSel(null)}>Deselect</button>
    </Panel>
  );
}

// ---------- small building blocks

function Panel({ title, sub, actions, children }: { title: string; sub?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><h3 className="font-display text-lg font-extrabold tracking-[-0.02em]">{title}</h3>{sub && <p className="truncate text-xs text-mute">{sub}</p>}</div>
        {actions}
      </div>
      {children}
    </div>
  );
}
const Label = ({ children }: { children: React.ReactNode }) => <div className="mt-1 text-[11px] font-bold uppercase tracking-wide text-mute">{children}</div>;
const Stat = ({ label, value }: { label: string; value: string }) => <div className="rounded-xl bg-tint px-2.5 py-2"><div className="text-[10px] text-mute">{label}</div><div className="font-semibold tabular-nums">{value}</div></div>;
export const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" onClick={onClick} aria-pressed={on} className={cx('rounded-full border px-3 py-1.5 text-xs font-semibold', on ? 'border-fg bg-fg text-bg' : 'border-edge hover:bg-tint')}>{children}</button>
);
function IconBtn({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return <button type="button" title={label} aria-label={label} onClick={onClick} className={cx('grid h-9 w-9 place-items-center rounded-full bg-tint', danger ? 'hover:bg-cherry hover:text-white' : 'hover:bg-fg hover:text-bg')}>{children}</button>;
}
export function Slider({ label, value, min, max, step, fmt, onChange }: { label: string; value: number; min: number; max: number; step: number; fmt: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="flex justify-between text-xs"><span className="font-semibold">{label}</span><span className="tabular-nums text-mute">{fmt(value)}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="accent-[var(--accent,#E11D48)]" style={{ accentColor: '#E11D48' }} />
    </label>
  );
}
export function ColorRow({ label, value, onChange, allowNone, extra }: { label: string; value: string | null; onChange: (c: string | null) => void; allowNone?: boolean; extra?: string }) {
  const list = extra && !SWATCHES.includes(extra) ? [...SWATCHES, extra] : SWATCHES;
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 flex-none text-xs font-semibold">{label}</span>
      <div className="flex flex-wrap items-center gap-1">
        {allowNone && <button type="button" aria-label="None" onClick={() => onChange(null)} className={cx('h-6 w-6 rounded-full border border-edge bg-[linear-gradient(135deg,transparent_45%,#E11D48_45%,#E11D48_55%,transparent_55%)]', value === null && 'ring-2 ring-fg ring-offset-1')} />}
        {list.map((c) => <button key={c} type="button" aria-label={c} onClick={() => onChange(c)} className={cx('h-6 w-6 rounded-full border border-edge', value?.toLowerCase() === c.toLowerCase() && 'ring-2 ring-fg ring-offset-1')} style={{ background: c }} />)}
        <input type="color" aria-label={`Custom ${label.toLowerCase()} colour`} value={value && value.startsWith('#') ? value : '#ffffff'} onChange={(e) => onChange(e.target.value)} className="h-6 w-6 cursor-pointer rounded-full border-0 bg-transparent p-0" />
      </div>
    </div>
  );
}
function TimeRow({ start, end, clock, onChange }: { start: number; end: number; clock: Clock; onChange: (s: number, e: number) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 text-xs">
      <div className="rounded-xl bg-tint p-2"><div className="text-[10px] text-mute">Shows from</div><div className="flex items-center justify-between font-semibold tabular-nums">{fmtTime(start)}<button type="button" className="text-[10px] font-semibold text-accent underline" onClick={() => onChange(Math.min(clock.get(), end - 0.1), end)}>Set to playhead</button></div></div>
      <div className="rounded-xl bg-tint p-2"><div className="text-[10px] text-mute">Until</div><div className="flex items-center justify-between font-semibold tabular-nums">{fmtTime(end)}<button type="button" className="text-[10px] font-semibold text-accent underline" onClick={() => onChange(start, Math.max(clock.get(), start + 0.1))}>Set to playhead</button></div></div>
    </div>
  );
}
