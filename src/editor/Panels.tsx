/** Left-hand panel: add media, text styles, captions and audio. */
import { useEffect, useRef, useState } from 'react';
import { AudioLines, Captions as CapIcon, Download, FileUp, Film, Layers, Mic, Music, Plus, Scissors, Smile, Sparkles, Square, Trash2, Type, Upload, Wand2, Zap } from 'lucide-react';
import { Button, cx } from '@/components/ui';
import { DEMO_MODE, isTauri } from '@/lib/env';
import { saveFile } from '@/lib/desktop';
import type { Clock } from './clock';
import { chunkWords, fromSrt, toSrt, transcribe } from './captions';
import { detectSilences, extractSpeech, saveRecording } from './exporter';
import { fromPaths, pickMedia, type Imported } from './media';
import { fontStack } from './textRender';
import { addMedia, addOverlays, cutSilences } from './ops';
import { Chip, ColorRow, Slider } from './Inspector';
import { CAPTION_PRESETS, EFFECTS, effectAt, fmtTime, newText, STICKERS, TEXT_PRESETS, uid, type EditorProject } from './types';
import type { Sel } from './Timeline';

type Update = (fn: (p: EditorProject) => EditorProject, o?: { merge?: boolean }) => void;
export type Tab = 'media' | 'text' | 'effects' | 'captions' | 'audio';

export const TABS: { id: Tab; label: string; icon: typeof Film }[] = [
  { id: 'media', label: 'Media', icon: Film },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'effects', label: 'Effects', icon: Zap },
  { id: 'captions', label: 'Captions', icon: CapIcon },
  { id: 'audio', label: 'Audio', icon: Music },
];

export function Panels({ tab, project, update, clock, sel, setSel, toast, brandColor }: {
  tab: Tab; project: EditorProject; update: Update; clock: Clock; sel: Sel; setSel: (s: Sel) => void; toast: (m: string, tone?: 'ok' | 'error') => void; brandColor: string;
}) {
  const [busy, setBusy] = useState('');
  const [rec, setRec] = useState<{ start: number; since: number } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  const addLayer = async () => {
    const items = await pickMedia(['video', 'image']);
    if (!items.length) return;
    let ids: string[] = [];
    update((p) => { const r = addOverlays(p, items, clock.get()); ids = r.ids; return r.project; });
    setTimeout(() => ids[0] && setSel({ kind: 'overlay', id: ids[0] }), 0);
    toast(`Added ${items.length} overlay${items.length > 1 ? 's' : ''}. Drag it on the preview to move it, and the corner dot to resize.`);
  };

  const removeSilences = async (all: boolean) => {
    if (!isTauri) return toast('Remove silences works in the desktop app.', 'error');
    const targets = project.clips.filter((c) => c.kind === 'video' && (all || (sel?.kind === 'clip' && sel.id === c.id)));
    if (!targets.length) return toast(all ? 'Add a video with talking first.' : 'Select a video clip on the timeline first.', 'error');
    setBusy('silence');
    try {
      let removed = 0;
      const found: { id: string; s: [number, number][] }[] = [];
      for (const c of targets) found.push({ id: c.id, s: await detectSilences(c.src, c.in, c.out) });
      update((p) => {
        let next = p;
        for (const f of found) { const r = cutSilences(next, f.id, f.s); next = r.project; removed += r.removed; }
        return next;
      });
      setTimeout(() => toast(removed > 0.2 ? `Removed ${removed.toFixed(1)}s of silence. ⌘Z to undo.` : 'No long pauses found.'), 0);
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not check the sound.', 'error'); }
    setBusy('');
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ?? '';
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      const start = clock.get();
      mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        clock.pause();
        const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
        const ext = blob.type.includes('mp4') ? 'm4a' : 'webm';
        try {
          let item: Imported[];
          if (isTauri) item = await fromPaths([await saveRecording(new Uint8Array(await blob.arrayBuffer()), ext)]);
          else { const url = URL.createObjectURL(blob); item = [{ kind: 'audio', src: url, name: 'Voice-over', duration: 0 }]; }
          const dur = (Date.now() - startedAt) / 1000;
          const it = item.map((m) => ({ ...m, name: `Voice-over ${fmtTime(start, false)}`, duration: m.duration || dur }));
          update((p) => addMedia(p, it, start, 'voice'));
          toast('Voice-over added. Music will dip under your voice.');
        } catch (e) { toast(e instanceof Error ? e.message : 'Could not save the recording.', 'error'); }
        setRec(null);
      };
      const startedAt = Date.now();
      mr.start(250);
      recorder.current = mr;
      setRec({ start, since: startedAt });
      if (project.clips.length) clock.play();
    } catch {
      toast('SocialPro could not use your microphone. Allow microphone access for SocialPro in your system settings and try again.', 'error');
    }
  };
  const stopRecording = () => { recorder.current?.stop(); recorder.current = null; };

  const importMedia = async (kinds: ('video' | 'image' | 'audio')[], role: 'music' | 'voice' | 'sfx' = 'music') => {
    const items = await pickMedia(kinds);
    if (!items.length) return;
    update((p) => addMedia(p, items, clock.get(), role));
    toast(`Added ${items.length} file${items.length > 1 ? 's' : ''}`);
  };

  if (tab === 'media') {
    return (
      <Section title="Media" sub="Videos and photos go on the timeline in order. Drag them to reorder.">
        <button type="button" onClick={() => importMedia(['video', 'image'])}
          className="flex flex-col items-center gap-2 rounded-[20px] border-2 border-dashed border-edge px-4 py-7 text-center hover:border-cherry hover:bg-tint">
          <Upload className="h-6 w-6 text-accent" />
          <span className="text-sm font-semibold">Add videos and photos</span>
          <span className="text-xs text-mute">Or drop files anywhere on the editor</span>
        </button>
        <button type="button" onClick={addLayer} className="flex items-center gap-3 rounded-[18px] border border-edge p-3 text-left hover:bg-tint">
          <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-[#7C3AED] text-white"><Layers className="h-5 w-5" /></span>
          <span><span className="block text-sm font-semibold">Add overlay</span><span className="block text-xs text-mute">Picture-in-picture: a video, photo or PNG on top of your video</span></span>
        </button>
        <div className="flex flex-col gap-1.5">
          {project.clips.map((c, i) => (
            <button key={c.id} type="button" onClick={() => setSel({ kind: 'clip', id: c.id })} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-left hover:bg-tint">
              <span className="grid h-7 w-7 flex-none place-items-center rounded-lg bg-ink text-[11px] font-bold text-white">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-sm">{c.name}</span>
              <span className="text-xs tabular-nums text-mute">{fmtTime((c.out - c.in) / (c.kind === 'video' ? c.speed : 1))}</span>
            </button>
          ))}
        </div>
      </Section>
    );
  }

  if (tab === 'text') {
    return (
      <Section title="Text" sub="Click a style to add it at the playhead.">
        <div className="grid grid-cols-2 gap-2">
          {TEXT_PRESETS.map((p) => (
            <button key={p.id} type="button" onClick={() => {
              const t = newText(clock.get(), p.id, p.id === 'loud' ? 'WAIT FOR IT' : p.id === 'note' ? 'Pro tip:' : p.label === 'Editorial' ? 'A little story' : 'Your text');
              if (p.id === 'brand') t.style.bg = brandColor;
              update((x) => ({ ...x, texts: [...x.texts, t] }));
              setSel({ kind: 'text', id: t.id });
            }} className="grid h-20 place-items-center rounded-[16px] bg-[#2A2C31] px-2 transition hover:scale-[1.03]">
              <span className="max-w-full truncate rounded-md px-1.5 py-0.5" style={{
                fontFamily: fontStack(p.style.font), fontWeight: p.style.weight, fontSize: 17, color: p.style.color, background: p.id === 'brand' ? brandColor : p.style.bg ?? undefined,
                WebkitTextStroke: p.style.stroke ? `0.8px ${p.style.stroke}` : undefined, textTransform: p.style.uppercase ? 'uppercase' : undefined,
              }}>{p.label}</span>
            </button>
          ))}
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-mute"><Smile className="h-3.5 w-3.5" />Stickers</div>
        <div className="grid grid-cols-6 gap-1">
          {STICKERS.map((e) => (
            <button key={e} type="button" aria-label={`Add ${e} sticker`} className="grid h-10 place-items-center rounded-xl text-2xl transition hover:scale-110 hover:bg-tint" onClick={() => {
              const t = newText(clock.get(), 'clean', e);
              t.style = { ...t.style, size: 20, shadow: false };
              t.x = 0.5; t.y = 0.45; t.anim = 'pop';
              update((x) => ({ ...x, texts: [...x.texts, t] }));
              setSel({ kind: 'text', id: t.id });
            }}>{e}</button>
          ))}
        </div>
        <p className="text-xs text-mute">Hook ideas: “Wait for the end”, “3 things nobody tells you”, “POV:”, “Save this for later”.</p>
      </Section>
    );
  }

  if (tab === 'effects') {
    const clip = sel?.kind === 'clip' ? project.clips.find((c) => c.id === sel.id) : undefined;
    return (
      <Section title="Effects" sub={clip ? `Motion for “${clip.name}”.` : 'Select a clip on the timeline, then pick an effect.'}>
        <div className="grid grid-cols-2 gap-2">
          {EFFECTS.map((fx) => (
            <button key={fx.id} type="button" disabled={!clip}
              onClick={() => clip && update((p) => ({ ...p, clips: p.clips.map((c) => (c.id === clip.id ? { ...c, effect: fx.id } : c)) }))}
              className={cx('group flex flex-col items-start gap-1.5 rounded-[16px] border p-2 text-left disabled:opacity-40', clip?.effect === fx.id || (!clip?.effect && fx.id === 'none' && clip) ? 'border-cherry ring-2 ring-cherry/30' : 'border-edge hover:bg-tint')}>
              <EffectThumb id={fx.id} />
              <span className="text-xs font-bold">{fx.label}</span>
              {fx.note && <span className="text-[10px] leading-tight text-mute">{fx.note}</span>}
            </button>
          ))}
        </div>
        {clip && <button type="button" className="text-left text-xs font-semibold text-accent underline" onClick={() => update((p) => ({ ...p, clips: p.clips.map((c) => ({ ...c, effect: clip.effect ?? 'none' })) }))}>Use this effect on every clip</button>}

        <div className="mt-2 text-[11px] font-bold uppercase tracking-wide text-mute">Smart cut</div>
        <Button variant="primary" icon={<Scissors className="h-4 w-4" />} loading={busy === 'silence'} onClick={() => removeSilences(true)}>Remove silences</Button>
        <Button size="sm" disabled={!clip || clip.kind !== 'video' || busy === 'silence'} onClick={() => removeSilences(false)}>Only the selected clip</Button>
        <p className="text-xs text-mute">Cuts the pauses out of talking videos so they feel fast, like a jump-cut edit. You can undo with ⌘Z.</p>
      </Section>
    );
  }

  if (tab === 'captions') {
    const cs = project.captionStyle;
    const setCS = (patch: Partial<typeof cs>, merge = false) => update((p) => ({ ...p, captionStyle: { ...p.captionStyle, ...patch } }), { merge });
    const auto = async () => {
      if (!isTauri) return toast('Auto captions work in the desktop app.', 'error');
      if (DEMO_MODE) return toast('Auto captions need your account to be online. You can import an .srt file or add captions by hand.', 'error');
      if (!project.clips.length) return toast('Add a video with speech first.', 'error');
      setBusy('auto');
      try {
        const audio = await extractSpeech(project);
        const words = await transcribe(audio);
        const caps = chunkWords(words, cs.maxWords);
        update((p) => ({ ...p, captions: caps }));
        toast(`Added ${caps.length} captions. Check the spelling before you export.`);
      } catch (e) { toast(e instanceof Error ? e.message : 'Auto captions failed.', 'error'); }
      setBusy('');
    };
    const importSrt = () => {
      const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.srt,.vtt,text/plain' });
      input.onchange = async () => {
        const f = input.files?.[0]; if (!f) return;
        const caps = fromSrt(await f.text());
        if (!caps.length) return toast('No captions found in that file.', 'error');
        update((p) => ({ ...p, captions: caps }));
        toast(`Imported ${caps.length} captions`);
      };
      input.click();
    };
    return (
      <Section title="Captions" sub="Most people watch with the sound off. Captions keep them watching.">
        <Button variant="primary" icon={<Wand2 className="h-4 w-4" />} loading={busy === 'auto'} onClick={auto}>Auto captions</Button>
        <div className="grid grid-cols-2 gap-2">
          <Button size="sm" icon={<FileUp className="h-3.5 w-3.5" />} onClick={importSrt}>Import .srt</Button>
          <Button size="sm" icon={<Download className="h-3.5 w-3.5" />} disabled={!project.captions.length} onClick={async () => toast(`Saved to ${await saveFile(`${project.name || 'captions'}.srt`, toSrt(project.captions))}`)}>Export .srt</Button>
        </div>
        <Button size="sm" variant="soft" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => {
          const t = clock.get(), id = uid();
          update((p) => ({ ...p, captions: [...p.captions, { id, start: t, end: t + 2, text: 'New caption' }].sort((a, b) => a.start - b.start) }));
          setSel({ kind: 'caption', id });
        }}>Add caption at playhead</Button>

        <div className="mt-1 text-[11px] font-bold uppercase tracking-wide text-mute">Style</div>
        <div className="grid grid-cols-5 gap-1.5">
          {CAPTION_PRESETS.map((p) => (
            <button key={p.id} type="button" onClick={() => setCS({ ...p.style, bg: p.id === 'brand' ? brandColor : p.style.bg, size: cs.size })}
              className={cx('grid h-11 place-items-center rounded-xl bg-[#2A2C31] text-[11px] font-extrabold', cs.preset === p.id && 'ring-2 ring-cherry')}>
              <span className="rounded px-1" style={{ color: p.style.color, background: p.id === 'brand' ? brandColor : p.style.bg ?? undefined, WebkitTextStroke: p.style.stroke ? `0.6px ${p.style.stroke}` : undefined }}>Aa</span>
            </button>
          ))}
        </div>
        <ColorRow label="Colour" value={cs.color} onChange={(c) => setCS({ color: c ?? '#FFFFFF' })} />
        <Slider label="Size" value={cs.size} min={3} max={12} step={0.1} fmt={(v) => v.toFixed(1)} onChange={(v) => setCS({ size: v }, true)} />
        <Slider label="Position" value={cs.y} min={0.1} max={0.92} step={0.01} fmt={(v) => (v < 0.35 ? 'Top' : v < 0.65 ? 'Middle' : 'Bottom')} onChange={(v) => setCS({ y: v }, true)} />
        <div className="flex items-center gap-1.5 text-xs font-semibold">Words per caption
          {[2, 3, 4, 6].map((n) => <Chip key={n} on={cs.maxWords === n} onClick={() => setCS({ maxWords: n })}>{n}</Chip>)}
        </div>
        <Chip on={cs.uppercase} onClick={() => setCS({ uppercase: !cs.uppercase })}>CAPITALS</Chip>

        {project.captions.length > 0 && (
          <div className="mt-1 flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-mute">{project.captions.length} captions
              <button type="button" className="flex items-center gap-1 normal-case text-mute hover:text-cherry" onClick={() => update((p) => ({ ...p, captions: [] }))}><Trash2 className="h-3 w-3" />Clear all</button>
            </div>
            {project.captions.map((c) => (
              <div key={c.id} className="flex items-center gap-2 rounded-xl px-1.5 py-1 hover:bg-tint">
                <button type="button" onClick={() => { clock.set(c.start); setSel({ kind: 'caption', id: c.id }); }} className="w-10 flex-none text-left text-[11px] tabular-nums text-mute">{fmtTime(c.start)}</button>
                <input aria-label={`Caption at ${fmtTime(c.start)}`} value={c.text} onChange={(e) => update((p) => ({ ...p, captions: p.captions.map((x) => (x.id === c.id ? { ...x, text: e.target.value } : x)) }), { merge: true })}
                  className="min-w-0 flex-1 rounded-lg bg-transparent px-1.5 py-1 text-sm outline-none focus:bg-card" />
              </div>
            ))}
          </div>
        )}
      </Section>
    );
  }

  return (
    <Section title="Audio" sub="Music, voice-overs and sound effects. Music fades in and out automatically.">
      {rec ? (
        <button type="button" onClick={stopRecording} className="flex items-center gap-3 rounded-[18px] bg-cherry p-3 text-left text-white">
          <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-white/20"><Square className="h-4 w-4 fill-current" /></span>
          <span><span className="flex items-center gap-2 text-sm font-semibold"><span className="h-2 w-2 animate-pulse rounded-full bg-white" />Recording… tap to stop</span><span className="block text-xs opacity-80"><RecTimer since={rec.since} /></span></span>
        </button>
      ) : (
        <AudioBtn icon={<Mic className="h-5 w-5" />} title="Record voice-over" note="Talk over your video from the playhead. Headphones help." onClick={startRecording} />
      )}
      <div className="mt-1 text-[11px] font-bold uppercase tracking-wide text-mute">Import audio</div>
      <div className="grid gap-2">
        <AudioBtn icon={<Music className="h-5 w-5" />} title="Music" note="MP3, M4A, WAV… trimmed to your video" onClick={() => importMedia(['audio'], 'music')} />
        <AudioBtn icon={<Upload className="h-5 w-5" />} title="Voice-over file" note="Placed at the playhead" onClick={() => importMedia(['audio'], 'voice')} />
        <AudioBtn icon={<Sparkles className="h-5 w-5" />} title="Sound effect" note="Whoosh, pop, ding…" onClick={() => importMedia(['audio'], 'sfx')} />
        <AudioBtn icon={<AudioLines className="h-5 w-5" />} title="Extract sound from a video" note="Use the audio of any video file" onClick={async () => {
          let items = await pickMedia(['video']);
          if (!items.length) return;
          if (isTauri) {
            const { hasAudio } = await import('./exporter');
            const ok = await Promise.all(items.map((m) => hasAudio(m.src)));
            if (ok.some((x) => !x)) toast('One of those videos has no sound, so it was skipped.', 'error');
            items = items.filter((_, i) => ok[i]);
            if (!items.length) return;
          }
          update((p) => addMedia(p, items.map((m) => ({ ...m, kind: 'audio' as const, name: `Sound · ${m.name}` })), clock.get(), 'music'));
          toast('Sound added to your audio track.');
        }} />
      </div>
      <p className="text-xs text-mute">Use music you have the rights to. Instagram and TikTok can mute videos that use copyrighted songs.</p>
      {project.audio.map((a) => (
        <button key={a.id} type="button" onClick={() => setSel({ kind: 'audio', id: a.id })} className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-left hover:bg-tint">
          {a.role === 'voice' ? <Mic className="h-4 w-4 text-accent" /> : <Music className="h-4 w-4 text-accent" />}
          <span className="min-w-0 flex-1 truncate text-sm">{a.name}</span>
          <span className="text-xs tabular-nums text-mute">{fmtTime(a.start)}</span>
        </button>
      ))}
    </Section>
  );
}

function Section({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return <div className="flex flex-col gap-3"><div><h3 className="font-display text-lg font-extrabold tracking-[-0.02em]">{title}</h3><p className="text-xs text-mute">{sub}</p></div>{children}</div>;
}
function AudioBtn({ icon, title, note, onClick }: { icon: React.ReactNode; title: string; note: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-3 rounded-[18px] border border-edge p-3 text-left hover:bg-tint">
      <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-cherry text-white">{icon}</span>
      <span><span className="block text-sm font-semibold">{title}</span><span className="block text-xs text-mute">{note}</span></span>
    </button>
  );
}

function RecTimer({ since }: { since: number }) {
  const [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(i); }, []);
  const s = (Date.now() - since) / 1000;
  return <>{fmtTime(s, false)}</>;
}

/** Small animated preview of a motion effect. */
function EffectThumb({ id }: { id: (typeof EFFECTS)[number]['id'] }) {
  const ref = useRef<HTMLSpanElement>(null);
  const raf = useRef(0);
  const run = () => {
    const t0 = performance.now();
    const step = () => {
      const s = ((performance.now() - t0) / 1000) % 1.6;
      const fx = effectAt(id, s / 1.6, s);
      if (ref.current) ref.current.style.transform = `translate(${fx.dx * 300}%, ${fx.dy * 300}%) scale(${1 + (fx.z - 1) * 1.6})`;
      raf.current = requestAnimationFrame(step);
    };
    cancelAnimationFrame(raf.current); step();
  };
  const stop = () => { cancelAnimationFrame(raf.current); if (ref.current) ref.current.style.transform = ''; };
  return (
    <span className="relative block h-14 w-full overflow-hidden rounded-xl bg-[#1B1C20]" onMouseEnter={run} onMouseLeave={stop}>
      <span ref={ref} className="absolute inset-0 bg-[radial-gradient(circle_at_35%_40%,#F5A524,transparent_45%),radial-gradient(circle_at_70%_65%,#E11D48,transparent_50%),linear-gradient(135deg,#3B82F6,#111)]" />
    </span>
  );
}
