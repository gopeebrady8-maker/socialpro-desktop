/** Left-hand panel: add media, text styles, captions and audio. */
import { useState } from 'react';
import { Captions as CapIcon, Download, FileUp, Film, Mic, Music, Plus, Sparkles, Trash2, Type, Upload, Wand2 } from 'lucide-react';
import { Button, cx } from '@/components/ui';
import { DEMO_MODE, isTauri } from '@/lib/env';
import { saveFile } from '@/lib/desktop';
import type { Clock } from './clock';
import { chunkWords, fromSrt, toSrt, transcribe } from './captions';
import { extractSpeech } from './exporter';
import { pickMedia } from './media';
import { fontStack } from './textRender';
import { addMedia } from './ops';
import { Chip, ColorRow, Slider } from './Inspector';
import { CAPTION_PRESETS, fmtTime, newText, TEXT_PRESETS, uid, type EditorProject } from './types';
import type { Sel } from './Timeline';

type Update = (fn: (p: EditorProject) => EditorProject, o?: { merge?: boolean }) => void;
export type Tab = 'media' | 'text' | 'captions' | 'audio';

export const TABS: { id: Tab; label: string; icon: typeof Film }[] = [
  { id: 'media', label: 'Media', icon: Film },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'captions', label: 'Captions', icon: CapIcon },
  { id: 'audio', label: 'Audio', icon: Music },
];

export function Panels({ tab, project, update, clock, setSel, toast, brandColor }: {
  tab: Tab; project: EditorProject; update: Update; clock: Clock; setSel: (s: Sel) => void; toast: (m: string, tone?: 'ok' | 'error') => void; brandColor: string;
}) {
  const [busy, setBusy] = useState('');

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
        <p className="text-xs text-mute">Hook ideas: “Wait for the end”, “3 things nobody tells you”, “POV:”, “Save this for later”.</p>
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
      <div className="grid gap-2">
        <AudioBtn icon={<Music className="h-5 w-5" />} title="Add music" note="Trimmed to your video's length" onClick={() => importMedia(['audio'], 'music')} />
        <AudioBtn icon={<Mic className="h-5 w-5" />} title="Add a voice-over" note="Placed at the playhead" onClick={() => importMedia(['audio'], 'voice')} />
        <AudioBtn icon={<Sparkles className="h-5 w-5" />} title="Add a sound effect" note="Whoosh, pop, ding…" onClick={() => importMedia(['audio'], 'sfx')} />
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
