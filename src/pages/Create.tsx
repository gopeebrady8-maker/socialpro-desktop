import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ImagePlus, Loader2 } from 'lucide-react';
import type { HashtagGroup, Idea, Platform, Post } from '@shared/types';
import { PLATFORMS, charCount } from '@shared/platforms';
import { useApp } from '@/context/app';
import { useTable } from '@/lib/store';
import { ai, ApiError } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { DEMO_MODE } from '@/lib/env';
import { copyText } from '@/lib/desktop';
import { POST_TYPES } from '@/lib/week';
import { Accent, AiButton, Button, Card, cx, Field, H1, H2, Input, Modal, Pill, Select, Textarea, Toggle } from '@/components/ui';

type Version = { text: string; hashtags: string[] };
const CREATE_PLATFORMS: Platform[] = ['instagram', 'facebook', 'tiktok', 'linkedin', 'x'];

export default function Create() {
  const { brand, toast, plan } = useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const ideas = useTable<Idea>('ideas', brand?.id);
  const posts = useTable<Post>('posts', brand?.id);
  const groups = useTable<HashtagGroup>('hashtag_groups', brand?.id);

  const [platform, setPlatform] = useState<Platform>('instagram');
  const [topic, setTopic] = useState('');
  const [tone, setTone] = useState<string>(brand?.voice ?? 'friendly');
  const [length, setLength] = useState('medium');
  const [cta, setCta] = useState('Book a table');
  const [slang, setSlang] = useState(false);
  const [emoji, setEmoji] = useState(true);
  const [media, setMedia] = useState<{ path: string; preview: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [versions, setVersions] = useState<Version[]>([]);
  const [pick, setPick] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const ideaId = params.get('idea');

  useEffect(() => {
    const i = ideas.rows.find((x) => x.id === ideaId);
    if (i) { setTopic([i.title, i.body].filter(Boolean).join('. ')); if (i.platform && i.platform !== 'youtube') setPlatform(i.platform); }
  }, [ideaId, ideas.rows]);

  const limit = PLATFORMS[platform].captionLimit;
  const full = (v: Version) => [v.text, v.hashtags.join(' ')].filter(Boolean).join('\n\n');

  const generate = async () => {
    if (!brand || (!topic.trim() && !media)) return toast('Tell the AI what the post is about, or add an image.', 'error');
    setBusy('gen');
    try {
      const r = media
        ? await ai<{ versions: Version[]; description?: string }>('image_caption', brand.id, { platform, media_path: media.path, topic })
        : await ai<{ versions: Version[] }>('captions', brand.id, { platform, topic, tone, length, cta, slang, emoji });
      setVersions(r.versions ?? []); setPick(0);
    } catch (e) { toast((e as ApiError).message, 'error'); }
    setBusy(null);
  };

  const rewrite = async (mode: string, idx: number) => {
    if (!brand) return;
    setBusy(mode + idx);
    try {
      const r = await ai<{ text: string }>('rewrite', brand.id, { platform, mode, text: versions[idx].text });
      setVersions((vs) => vs.map((v, i) => (i === idx ? { ...v, text: r.text } : v)));
    } catch (e) { toast((e as ApiError).message, 'error'); }
    setBusy(null);
  };

  const upload = async (f: File) => {
    if (!brand) return;
    setUploading(true);
    const preview = URL.createObjectURL(f);
    try {
      if (DEMO_MODE || !supabase) { setMedia({ path: `${brand.id}/${f.name}`, preview }); }
      else {
        const path = `${brand.id}/${crypto.randomUUID()}-${f.name.replace(/[^\w.-]/g, '_')}`;
        const { error } = await supabase.storage.from('media').upload(path, f, { contentType: f.type });
        if (error) throw error;
        setMedia({ path, preview });
      }
    } catch (e) { toast((e as Error).message, 'error'); }
    setUploading(false);
  };

  // A video handed over from the video editor ("Write a post for it").
  const loc = useLocation();
  useEffect(() => {
    const f = (loc.state as { videoFile?: File } | null)?.videoFile;
    if (f && brand) { void upload(f); nav('.', { replace: true, state: null }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.state, brand]);

  const sel = versions[pick];

  return (
    <div className="flex flex-col gap-[22px]">
      <H1>Write it <Accent>once.</Accent> Post it everywhere.</H1>
      <div className="flex flex-wrap items-start gap-5">
        <Card className="flex min-w-0 flex-[1_1_380px] flex-col gap-[18px]">
          <div className="flex flex-col gap-2"><span className="text-xs font-semibold text-mute">Platform</span>
            <div className="flex flex-wrap gap-1.5">{CREATE_PLATFORMS.map((p) => <Pill key={p} active={platform === p} onClick={() => setPlatform(p)}>{PLATFORMS[p].label}</Pill>)}</div></div>
          <Field label="What is the post about?"><Textarea rows={3} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Festive menu launch on Friday: slow-roasted lamb, gingerbread milkshakes, sea views. Want bookings." /></Field>
          <input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          <button type="button" onClick={() => fileRef.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) void upload(f); }}
            className="relative grid aspect-[16/7] w-full place-items-center overflow-hidden rounded-[18px] border-[1.5px] border-dashed border-edge bg-tint/50 text-[13px] text-mute">
            {media ? (/\.(mp4|mov|m4v|webm)$/i.test(media.path)
              ? <video src={media.preview} muted loop autoPlay playsInline className="absolute inset-0 h-full w-full object-cover" />
              : <img src={media.preview} alt="Uploaded media" className="absolute inset-0 h-full w-full object-cover" />)
              : uploading ? <Loader2 className="animate-spin" /> : <span className="flex items-center gap-2"><ImagePlus className="h-4 w-4" />Drop an image or video and AI suggests a caption for it</span>}
          </button>
          {media && <button type="button" className="-mt-3 self-start text-xs text-mute underline" onClick={() => setMedia(null)}>Remove media</button>}
          <div className="grid grid-cols-2 gap-3.5">
            <Field label="Tone"><Select value={tone} onChange={(e) => setTone(e.target.value)}>{['friendly', 'professional', 'playful', 'bold'].map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}</Select></Field>
            <Field label="Length"><Select value={length} onChange={(e) => setLength(e.target.value)}><option value="short">Short</option><option value="medium">Medium</option><option value="long">Long</option></Select></Field>
            <Field label="Call to action"><Select value={cta} onChange={(e) => setCta(e.target.value)}>{['Book a table', 'Shop now', 'Send us a DM', 'Link in bio', 'Call us', 'None'].map((c) => <option key={c}>{c}</option>)}</Select></Field>
            <Field label="Language"><Select value={slang ? 'slang' : 'en'} onChange={(e) => setSlang(e.target.value === 'slang')}><option value="en">English</option><option value="slang">English + local slang</option></Select></Field>
          </div>
          <div className="rounded-[14px] border border-edge px-3"><Toggle checked={emoji} onChange={setEmoji} label="Use emoji" /></div>
          <AiButton size="lg" loading={busy === 'gen'} onClick={generate}>{media ? 'Suggest captions for this image' : 'Generate 3 versions'}</AiButton>
          {plan.ai_captions_per_month != null && <p className="text-center text-xs text-mute">Starter plan: {plan.ai_captions_per_month} AI captions a month.</p>}
        </Card>

        <section className="flex min-w-0 flex-[1.4_1_520px] flex-col gap-3.5">
          <div className="flex items-baseline justify-between"><H2>{PLATFORMS[platform].label} versions</H2><span className="text-xs text-mute">Limit {limit.toLocaleString('en-ZA')} characters · voice: {brand?.voice}</span></div>
          {!versions.length && <div className="rounded-[24px] border-[1.5px] border-dashed border-edge p-10 text-center text-sm text-mute">Your 3 caption versions will appear here.</div>}
          {versions.map((v, i) => {
            const on = pick === i;
            const n = charCount(full(v));
            const over = n > limit;
            return (
              <article key={i} className={cx('flex flex-col gap-3 rounded-[24px] p-5 shadow-card transition', on ? 'bg-cherry text-white' : 'border border-edge bg-card')}>
                <div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wide">Version {i + 1}</span>
                  <span className={cx('rounded-full px-2.5 py-0.5 text-xs font-semibold', over ? 'bg-amber text-ink' : on ? 'bg-white/20' : 'bg-tint')}>{n.toLocaleString('en-ZA')} / {limit.toLocaleString('en-ZA')}</span></div>
                <textarea value={v.text} onChange={(e) => setVersions((vs) => vs.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)))} rows={Math.max(3, v.text.split('\n').length + 1)}
                  className="resize-none bg-transparent text-[15px] leading-relaxed focus:outline-none" aria-label={`Version ${i + 1} caption`} />
                {!!v.hashtags.length && <div className="text-[13px] opacity-70">{v.hashtags.join(' ')}</div>}
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setPick(i)} className={cx('min-h-9 rounded-full px-3.5 text-xs font-semibold', on ? 'bg-ink text-white' : 'bg-tint')}>{on ? 'Selected' : 'Use this'}</button>
                  {[['rewrite', 'Rewrite'], ['shorten', 'Shorten'], ['fun', 'More fun'], ['professional', 'More professional']].map(([m, l]) => (
                    <button key={m} type="button" disabled={!!busy} onClick={() => rewrite(m, i)} className={cx('inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium', on ? 'border-white/40' : 'border-edge')}>
                      {busy === m + i && <Loader2 className="h-3 w-3 animate-spin" />}{l}</button>
                  ))}
                  <button type="button" onClick={() => { void copyText(full(v)); toast('Caption copied'); }} className={cx('min-h-9 rounded-full border px-3 text-xs font-medium', on ? 'border-white/40' : 'border-edge')}>Copy</button>
                </div>
              </article>
            );
          })}
          {sel && (
            <div className="flex flex-wrap items-center gap-2.5 rounded-[22px] bg-ink px-[18px] py-4 text-paper">
              <span className="flex-1 text-sm">Version {pick + 1} selected for {PLATFORMS[platform].label}.</span>
              <Button size="sm" variant="ghost" className="border border-white/25 text-paper hover:bg-white/10" onClick={() => setTagsOpen(true)}>Insert hashtag group</Button>
              <Button size="sm" variant="primary" onClick={() => setSaveOpen(true)}>Add to calendar</Button>
            </div>
          )}
        </section>
      </div>

      <Modal open={tagsOpen} onClose={() => setTagsOpen(false)} title="Insert a hashtag group">
        <div className="flex flex-col gap-2">
          {groups.rows.map((g) => (
            <button key={g.id} type="button" onClick={() => { setVersions((vs) => vs.map((v, i) => (i === pick ? { ...v, hashtags: [...new Set([...v.hashtags, ...g.hashtags])] } : v))); setTagsOpen(false); }}
              className="rounded-2xl border border-edge p-3 text-left hover:bg-tint"><div className="text-sm font-semibold">{g.name}</div><div className="text-xs text-mute">{g.hashtags.join(' ')}</div></button>
          ))}
          {!groups.rows.length && <p className="text-sm text-mute">No saved groups yet. Make one on the Hashtags page.</p>}
        </div>
      </Modal>

      {sel && <SaveModal open={saveOpen} onClose={() => setSaveOpen(false)} onSave={async (when, status, type) => {
        await posts.insert({ platform, title: (topic || sel.text).split(/[.\n]/)[0].slice(0, 80), caption: sel.text, hashtags: sel.hashtags, media_paths: media ? [media.path] : [],
          scheduled_at: when, status, post_type: type, idea_id: ideaId, campaign_id: null, campaign_stage: null });
        if (ideaId) await ideas.update(ideaId, { is_saved: true });
        toast('Saved to your calendar'); setSaveOpen(false); nav('/calendar');
      }} />}
    </div>
  );
}

function SaveModal({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (when: string, status: 'draft' | 'ready', type: string) => Promise<void> }) {
  const [date, setDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [time, setTime] = useState('09:00');
  const [status, setStatus] = useState<'draft' | 'ready'>('ready');
  const [type, setType] = useState('promo');
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title="Add to calendar">
      <div className="grid grid-cols-2 gap-3.5">
        <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Time"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        <Field label="Status"><Select value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'ready')}><option value="draft">Draft</option><option value="ready">Ready</option></Select></Field>
        <Field label="Post type"><Select value={type} onChange={(e) => setType(e.target.value)}>{POST_TYPES.map((t) => <option key={t}>{t}</option>)}</Select></Field>
      </div>
      <div className="mt-5 flex justify-end gap-2"><Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" loading={busy} onClick={async () => { setBusy(true); await onSave(new Date(`${date}T${time}:00`).toISOString(), status, type); setBusy(false); }}>Save</Button></div>
    </Modal>
  );
}
