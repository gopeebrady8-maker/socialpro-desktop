/** Video editor: list of video projects, and the editing workspace. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Clapperboard, Download, FolderOpen, Loader2, Minus, Pause, Play, Plus, Redo2, Scissors, SkipBack, Trash2, Undo2, ZoomIn, PenLine } from 'lucide-react';
import { Accent, Button, cx, H1, Modal } from '@/components/ui';
import { useApp } from '@/context/app';
import { isTauri } from '@/lib/env';
import { createClock, usePlaying, useTime } from '@/editor/clock';
import { Inspector } from '@/editor/Inspector';
import { fromPaths, mediaUrl, fromFiles, initMedia } from '@/editor/media';
import { addMedia, duplicateSel, removeSel, splitAt } from '@/editor/ops';
import { Panels, TABS, type Tab } from '@/editor/Panels';
import { Player } from '@/editor/Player';
import { deleteProject, listProjects, saveProject, useEditor } from '@/editor/store';
import { Timeline, type Sel } from '@/editor/Timeline';
import { canExport, cancelExport, exportCover, exportVideo } from '@/editor/exporter';
import { ASPECTS, fmtTime, frameSize, newProject, projectDuration, type Aspect, type EditorProject } from '@/editor/types';

export default function Editor() {
  const { id } = useParams();
  const [project, setProject] = useState<EditorProject | null | undefined>(undefined);
  useEffect(() => {
    void initMedia();
    if (!id) { setProject(null); return; }
    void listProjects().then((all) => setProject(all.find((p) => p.id === id) ?? null));
  }, [id]);
  if (!id) return <Projects />;
  if (project === undefined) return <div className="grid h-full place-items-center"><Loader2 className="animate-spin text-mute" /></div>;
  if (project === null) return <Projects missing />;
  return <Workspace key={project.id} initial={project} />;
}

// ---------------------------------------------------------------- projects list

function Projects({ missing }: { missing?: boolean }) {
  const nav = useNavigate();
  const { toast } = useApp();
  const [list, setList] = useState<EditorProject[]>([]);
  const [newOpen, setNewOpen] = useState(false);
  useEffect(() => { void listProjects().then(setList); }, []);
  useEffect(() => { if (missing) toast('That video project was not found on this computer.', 'error'); }, [missing, toast]);

  const create = async (aspect: Aspect) => {
    const p = newProject(`Video ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`);
    p.aspect = aspect;
    await saveProject(p);
    nav(`/editor/${p.id}`);
  };

  return (
    <div className="flex flex-col gap-6 pb-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
        <div>
          <H1>Video <Accent>editor.</Accent></H1>
          <p className="mt-3 max-w-xl text-mute">Cut, caption and resize your videos for every platform, then export an MP4 ready to post.</p>
        </div>
        <Button variant="primary" size="lg" icon={<Plus className="h-4 w-4" />} onClick={() => setNewOpen(true)}>New video</Button>
      </div>
      {!isTauri && <div className="rounded-2xl bg-tint px-4 py-3 text-sm text-mute">You're using SocialPro in a browser. You can edit here, but exporting your video works in the desktop app.</div>}
      {list.length === 0 ? (
        <button type="button" onClick={() => setNewOpen(true)} className="flex flex-col items-center gap-3 rounded-[30px] border-2 border-dashed border-edge px-6 py-16 text-center hover:border-cherry">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-cherry text-white"><Clapperboard className="h-7 w-7" /></span>
          <span className="font-display text-2xl font-extrabold tracking-[-0.03em]">Make your first video</span>
          <span className="max-w-md text-sm text-mute">Bring in your clips and photos, add captions and music, and export for Reels, TikTok, Shorts or YouTube.</span>
        </button>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
          {list.map((p) => (
            <div key={p.id} className="group relative flex flex-col gap-2">
              <button type="button" onClick={() => nav(`/editor/${p.id}`)} className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-[22px] bg-ink">
                {p.clips[0] && (p.clips[0].kind === 'image'
                  ? <img src={mediaUrl(p.clips[0].src)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80" />
                  : <video src={mediaUrl(p.clips[0].src) + '#t=0.5'} muted preload="metadata" className="absolute inset-0 h-full w-full object-cover opacity-80" />)}
                <span className="relative rounded-full bg-black/50 px-2.5 py-1 text-xs font-semibold text-white">{p.aspect} · {fmtTime(projectDuration(p), false)}</span>
              </button>
              <div className="flex items-start justify-between gap-2 px-1">
                <div className="min-w-0"><div className="truncate font-semibold">{p.name}</div><div className="text-xs text-mute">Edited {new Date(p.updatedAt).toLocaleDateString()}</div></div>
                <button type="button" aria-label={`Delete ${p.name}`} className="rounded-full p-1.5 text-mute opacity-0 hover:bg-tint hover:text-cherry group-hover:opacity-100"
                  onClick={async () => { if (!confirm(`Delete "${p.name}"? Your original files are not touched.`)) return; await deleteProject(p.id); setList(await listProjects()); }}><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="New video">
        <p className="-mt-2 mb-4 text-sm text-mute">Pick a format. You can change it later.</p>
        <div className="grid grid-cols-2 gap-3">
          {ASPECTS.map((a) => (
            <button key={a.id} type="button" onClick={() => create(a.id)} className="flex flex-col items-center gap-3 rounded-[20px] border border-edge p-5 hover:border-fg hover:bg-tint">
              <span className="grid h-16 place-items-center"><span className="block rounded-md border-[3px] border-fg" style={{ width: a.id === '16:9' ? 64 : a.id === '1:1' ? 46 : a.id === '4:5' ? 42 : 34, height: a.id === '16:9' ? 36 : a.id === '1:1' ? 46 : a.id === '4:5' ? 52 : 60 }} /></span>
              <span className="font-display text-xl font-extrabold">{a.label}</span>
              <span className="text-center text-xs text-mute">{a.note}</span>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------- workspace

function Workspace({ initial }: { initial: EditorProject }) {
  const nav = useNavigate();
  const { toast, brand } = useApp();
  const brandColor = brand?.colours?.[0] ?? '#E11D48';
  const { project, update, undo, redo, canUndo, canRedo, saved } = useEditor(initial);
  const clock = useMemo(() => createClock(), []);
  const [sel, setSel] = useState<Sel>(null);
  const [tab, setTab] = useState<Tab>(initial.clips.length ? 'text' : 'media');
  const [pps, setPps] = useState(60);
  const [exporting, setExporting] = useState<{ fraction: number; label: string; done?: string; error?: string; cover?: string } | null>(null);
  const [dropping, setDropping] = useState(false);
  const duration = projectDuration(project);
  useEffect(() => { clock.setDuration(duration); }, [clock, duration]);

  // Fit the timeline to the video length when a project opens or the first clips arrive.
  const fitted = useRef(false);
  const tlBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (fitted.current || !duration || !tlBox.current) return;
    fitted.current = true;
    setPps(Math.max(12, Math.min(160, (tlBox.current.clientWidth - 120) / duration)));
  }, [duration]);

  const doSplit = useCallback(() => update((p) => splitAt(p, clock.get(), sel)), [update, clock, sel]);
  const doDelete = useCallback(() => { if (!sel) return; update((p) => removeSel(p, sel)); setSel(null); }, [update, sel]);
  const doDuplicate = useCallback(() => {
    let next: Sel = sel;
    update((p) => { const r = duplicateSel(p, sel); next = r.sel; return r.project; });
    setTimeout(() => setSel(next), 0);
  }, [update, sel]);

  // Keyboard shortcuts.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable]')) return;
      const mod = e.metaKey || e.ctrlKey;
      if (e.code === 'Space') { e.preventDefault(); clock.toggle(); }
      else if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
      else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); doDuplicate(); }
      else if (e.key.toLowerCase() === 's' && !mod) { e.preventDefault(); doSplit(); }
      else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); doDelete(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); clock.set(clock.get() - (e.shiftKey ? 1 : 1 / project.fps)); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); clock.set(clock.get() + (e.shiftKey ? 1 : 1 / project.fps)); }
      else if (e.key === 'Home') clock.set(0);
      else if (e.key === 'End') clock.set(duration);
      else if (e.key === 'Escape') setSel(null);
      else if (e.key === '=' || e.key === '+') setPps((v) => Math.min(400, v * 1.25));
      else if (e.key === '-') setPps((v) => Math.max(8, v / 1.25));
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [clock, undo, redo, doSplit, doDelete, doDuplicate, duration, project.fps]);

  // Drop files from Finder/Explorer onto the editor.
  useEffect(() => {
    if (!isTauri) return;
    let off: (() => void) | undefined;
    void import('@tauri-apps/api/webview').then(({ getCurrentWebview }) => getCurrentWebview().onDragDropEvent(async (ev) => {
      if (ev.payload.type === 'over' || ev.payload.type === 'enter') setDropping(true);
      else if (ev.payload.type === 'leave') setDropping(false);
      else if (ev.payload.type === 'drop') {
        setDropping(false);
        const items = await fromPaths(ev.payload.paths);
        if (items.length) { update((p) => addMedia(p, items, clock.get())); toast(`Added ${items.length} file${items.length > 1 ? 's' : ''}`); }
      }
    })).then((u) => { off = u; });
    return () => off?.();
  }, [update, clock, toast]);

  const runExport = async () => {
    if (!project.clips.length) return toast('Add at least one video or photo first.', 'error');
    clock.pause();
    setExporting({ fraction: 0, label: 'Starting' });
    try {
      const r = await exportVideo(project, (fraction, label) => setExporting((s) => (s ? { ...s, fraction, label } : s)), brandColor);
      let cover: string | undefined;
      try { cover = await exportCover(r.path, Math.min(project.cover, Math.max(0, duration - 0.1))); } catch { /* optional */ }
      setExporting({ fraction: 1, label: 'Done', done: r.path, cover });
    } catch (e) {
      setExporting({ fraction: 0, label: 'Failed', error: e instanceof Error ? e.message : 'Export failed.' });
    }
  };

  const { w, h } = frameSize(project.aspect, project.quality);

  return (
    <div className="relative flex h-full min-h-[640px] flex-col gap-3"
      onDragOver={(e) => { if (!isTauri) { e.preventDefault(); setDropping(true); } }}
      onDragLeave={() => !isTauri && setDropping(false)}
      onDrop={async (e) => {
        if (isTauri) return;
        e.preventDefault(); setDropping(false);
        const items = await fromFiles(Array.from(e.dataTransfer.files));
        if (items.length) update((p) => addMedia(p, items, clock.get()));
      }}>
      {/* top bar */}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => nav('/editor')}>Videos</Button>
        <div className="flex min-w-0 items-center gap-1.5">
          <PenLine className="h-3.5 w-3.5 flex-none text-mute" />
          <input aria-label="Video name" value={project.name} onChange={(e) => update((p) => ({ ...p, name: e.target.value }), { merge: true })}
            className="min-w-0 max-w-[260px] rounded-lg bg-transparent px-1 py-1 font-display text-lg font-extrabold tracking-[-0.02em] outline-none focus:bg-card" />
        </div>
        <span className="flex items-center gap-1 text-xs text-mute">{saved ? <><Check className="h-3.5 w-3.5" />Saved</> : <><Loader2 className="h-3.5 w-3.5 animate-spin" />Saving</>}</span>
        <div className="ml-auto flex items-center gap-1.5">
          <IconBtn label="Undo (⌘Z)" onClick={undo} disabled={!canUndo}><Undo2 className="h-4 w-4" /></IconBtn>
          <IconBtn label="Redo (⇧⌘Z)" onClick={redo} disabled={!canRedo}><Redo2 className="h-4 w-4" /></IconBtn>
          <span className="mx-1 hidden rounded-full bg-tint px-3 py-1.5 text-xs font-semibold sm:inline">{project.aspect} · {w}×{h}</span>
          <Button variant="primary" icon={<Download className="h-4 w-4" />} onClick={runExport} disabled={!canExport} title={canExport ? 'Export MP4' : 'Exporting works in the desktop app'}>Export</Button>
        </div>
      </div>

      {/* middle: panels / preview / inspector */}
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(240px,290px)_minmax(0,1fr)_minmax(260px,310px)] gap-3">
        <div className="flex min-h-0 flex-col overflow-hidden rounded-[22px] border border-edge bg-card">
          <div role="tablist" className="flex gap-1 border-b border-edge p-1.5">
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} type="button" onClick={() => setTab(t.id)}
                className={cx('flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold', tab === t.id ? 'bg-fg text-bg' : 'text-mute hover:bg-tint')}>
                <t.icon className="h-4 w-4" />{t.label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4"><Panels tab={tab} project={project} update={update} clock={clock} sel={sel} setSel={setSel} toast={toast} brandColor={brandColor} /></div>
        </div>

        <div className="flex min-h-0 flex-col gap-2 rounded-[22px] bg-[#18191C] p-3">
          <div className="min-h-0 flex-1"><Player project={project} clock={clock} selected={sel} onSelect={(s) => setSel(s as Sel)} brandColor={brandColor}
            onMoveText={(id, x, y) => update((p) => ({ ...p, texts: p.texts.map((t) => (t.id === id ? { ...t, x, y } : t)) }), { merge: true })}
            onMoveOverlay={(id, patch) => update((p) => ({ ...p, overlays: p.overlays.map((o) => (o.id === id ? { ...o, ...patch } : o)) }), { merge: true })} /></div>
          <Transport clock={clock} duration={duration}
            left={<>
              <DarkBtn label="Split at playhead (S)" onClick={doSplit}><Scissors className="h-4 w-4" /></DarkBtn>
              <DarkBtn label="Delete (⌫)" onClick={doDelete} disabled={!sel}><Trash2 className="h-4 w-4" /></DarkBtn>
            </>}
            right={<>
              <DarkBtn label="Zoom timeline out (-)" onClick={() => setPps((v) => Math.max(8, v / 1.3))}><Minus className="h-4 w-4" /></DarkBtn>
              <input type="range" aria-label="Timeline zoom" min={8} max={400} value={pps} onChange={(e) => setPps(Number(e.target.value))} className="hidden w-20 xl:block" style={{ accentColor: '#E11D48' }} />
              <DarkBtn label="Zoom timeline in (+)" onClick={() => setPps((v) => Math.min(400, v * 1.3))}><ZoomIn className="h-4 w-4" /></DarkBtn>
            </>} />
        </div>

        <div className="min-h-0 overflow-y-auto rounded-[22px] border border-edge bg-card p-4">
          <Inspector project={project} update={update} sel={sel} setSel={setSel} clock={clock} onSplit={doSplit} onDuplicate={doDuplicate} onDelete={doDelete} brandColor={brandColor} />
        </div>
      </div>

      {/* timeline */}
      <div ref={tlBox} className="h-[clamp(178px,29vh,260px)] flex-none">
        <Timeline project={project} update={update} clock={clock} selected={sel} onSelect={setSel} pps={pps} setPps={setPps} />
      </div>

      {dropping && (
        <div className="pointer-events-none absolute inset-0 z-50 grid place-items-center rounded-[30px] border-4 border-dashed border-cherry bg-cherry/10">
          <div className="rounded-2xl bg-card px-6 py-4 font-display text-xl font-extrabold shadow-lift">Drop to add to your video</div>
        </div>
      )}

      <Modal open={!!exporting} onClose={() => { if (!exporting || exporting.done || exporting.error) setExporting(null); }} title={exporting?.done ? 'Your video is ready' : exporting?.error ? 'Export failed' : 'Exporting your video'}>
        {exporting && !exporting.done && !exporting.error && (
          <div className="flex flex-col gap-3">
            <div className="h-3 overflow-hidden rounded-full bg-tint"><div className="h-full rounded-full bg-cherry transition-[width] duration-300" style={{ width: `${Math.round(exporting.fraction * 100)}%` }} /></div>
            <div className="flex justify-between text-sm"><span>{exporting.label}…</span><span className="tabular-nums text-mute">{Math.round(exporting.fraction * 100)}%</span></div>
            <p className="text-xs text-mute">{w}×{h}, {project.fps} fps. Keep SocialPro open until it finishes.</p>
            <Button onClick={async () => { await cancelExport(); setExporting(null); }}>Cancel</Button>
          </div>
        )}
        {exporting?.done && (
          <div className="flex flex-col gap-3">
            <p className="text-sm">Saved to your <b>Downloads</b> folder:</p>
            <code className="break-all rounded-xl bg-tint px-3 py-2 text-xs">{exporting.done}</code>
            {exporting.cover && <p className="text-xs text-mute">The cover image is saved next to it.</p>}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" icon={<FolderOpen className="h-4 w-4" />} onClick={async () => { const { revealItemInDir } = await import('@tauri-apps/plugin-opener'); await revealItemInDir(exporting.done!); }}>Show in folder</Button>
              <Button onClick={async () => {
                const { readFile } = await import('@tauri-apps/plugin-fs');
                const bytes = await readFile(exporting.done!);
                const file = new File([bytes], exporting.done!.split(/[\\/]/).pop()!, { type: 'video/mp4' });
                nav('/create', { state: { videoFile: file } });
              }}>Write a post for it</Button>
            </div>
          </div>
        )}
        {exporting?.error && (
          <div className="flex flex-col gap-3">
            <p className="text-sm">{exporting.error}</p>
            <p className="text-xs text-mute">Check that your clips are still in the same place on your computer, then try again.</p>
            <Button onClick={() => setExporting(null)}>Close</Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Transport({ clock, duration, left, right }: { clock: ReturnType<typeof createClock>; duration: number; left: React.ReactNode; right: React.ReactNode }) {
  const t = useTime(clock);
  const playing = usePlaying(clock);
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-white">
      <div className="flex items-center gap-1">{left}</div>
      <div className="flex items-center justify-center gap-3">
      <span className="w-16 text-right text-xs tabular-nums text-white/70">{fmtTime(t)}</span>
      <button type="button" aria-label="Back to start" onClick={() => clock.set(0)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><SkipBack className="h-4 w-4" /></button>
      <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={() => clock.toggle()} className="grid h-11 w-11 place-items-center rounded-full bg-white text-ink shadow-lg">
        {playing ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
      </button>
      <span className="w-16 text-xs tabular-nums text-white/70">{fmtTime(duration)}</span>
      </div>
      <div className="flex items-center justify-end gap-1">{right}</div>
    </div>
  );
}

function DarkBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return <button type="button" title={label} aria-label={label} onClick={onClick} disabled={disabled} className="grid h-9 w-9 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30">{children}</button>;
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return <button type="button" title={label} aria-label={label} onClick={onClick} disabled={disabled} className="grid h-9 w-9 place-items-center rounded-full hover:bg-tint disabled:opacity-30">{children}</button>;
}
