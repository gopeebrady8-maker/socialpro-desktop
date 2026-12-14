import { useState } from 'react';
import { Copy, Trash2 } from 'lucide-react';
import type { HashtagGroup, Platform } from '@shared/types';
import { PLATFORMS } from '@shared/platforms';
import { useApp } from '@/context/app';
import { useTable } from '@/lib/store';
import { ai } from '@/lib/api';
import { copyText } from '@/lib/desktop';
import { Accent, AiButton, Button, Card, cx, Field, H1, H2, Input, Select } from '@/components/ui';

export default function Hashtags() {
  const { brand, toast } = useApp();
  const groups = useTable<HashtagGroup>('hashtag_groups', brand?.id, { orderBy: 'created_at' });
  const [topic, setTopic] = useState('');
  const [location, setLocation] = useState(brand?.location ?? '');
  const [platform, setPlatform] = useState<Platform>('instagram');
  const [res, setRes] = useState<{ popular: string[]; niche: string[]; local: string[] } | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const limit = PLATFORMS[platform].hashtagLimit;

  const suggest = async () => {
    if (!brand || !topic.trim()) return toast('Add a topic first', 'error');
    setBusy(true);
    try { setRes(await ai('hashtags', brand.id, { topic, location, platform })); } catch (e) { toast((e as Error).message, 'error'); }
    setBusy(false);
  };
  const toggle = (t: string) => setSel(sel.includes(t) ? sel.filter((x) => x !== t) : [...sel, t]);

  return (
    <div className="flex flex-col gap-[22px]">
      <H1>#Popular. #Niche. <Accent>#Local.</Accent></H1>
      <Card className="flex flex-wrap items-end gap-3.5 p-5">
        <div className="flex-[2_1_260px]"><Field label="Topic"><Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Festive menu, café, breakfast" /></Field></div>
        <div className="flex-[1_1_180px]"><Field label="Location"><Input value={location} onChange={(e) => setLocation(e.target.value)} /></Field></div>
        <div className="flex-[1_1_160px]"><Field label="Platform"><Select value={platform} onChange={(e) => setPlatform(e.target.value as Platform)}>{(['instagram', 'tiktok', 'facebook', 'linkedin', 'x'] as Platform[]).map((p) => <option key={p} value={p}>{PLATFORMS[p].label}</option>)}</Select></Field></div>
        <AiButton size="lg" loading={busy} onClick={suggest}>Suggest hashtags</AiButton>
      </Card>
      <div className="flex flex-wrap items-start gap-5">
        <section className="flex min-w-0 flex-[2_1_560px] flex-col gap-3.5">
          {res ? ([['Popular', 'Big reach, more competition', res.popular], ['Niche', 'Smaller, more engaged', res.niche], ['Local', 'People nearby who can visit', res.local]] as const).map(([name, note, tags]) => (
            <Card key={name} className="p-5">
              <div className="mb-3 flex items-baseline justify-between"><H2 className="text-xl">{name}</H2><span className="text-xs text-mute">{note}</span></div>
              <div className="flex flex-wrap gap-2">{tags.map((t) => (
                <button key={t} type="button" aria-pressed={sel.includes(t)} onClick={() => toggle(t)}
                  className={cx('min-h-[38px] rounded-full px-3.5 text-[13px] font-semibold transition hover:-translate-y-px', sel.includes(t) ? 'bg-cherry text-white' : 'border border-edge bg-tint/50')}>{t}</button>))}</div>
            </Card>
          )) : <div className="rounded-card border-[1.5px] border-dashed border-edge p-10 text-center text-sm text-mute">Suggestions will appear here, grouped into popular, niche and local.</div>}
        </section>
        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5">
          <div className="flex flex-col gap-3 rounded-[24px] bg-ink p-5 text-paper">
            <div className="flex justify-between text-xs"><span className="uppercase tracking-[.1em] opacity-65">Selected</span><span className={cx('font-semibold', sel.length > limit ? 'text-amber-light' : 'text-cherry-light')}>{sel.length} / {limit} on {PLATFORMS[platform].label}</span></div>
            <div className="selectable break-words text-sm leading-7">{sel.join(' ') || 'Tap hashtags to add them'}</div>
            <div className="flex gap-2">
              <Button variant="primary" size="sm" className="flex-1" disabled={!sel.length} onClick={async () => { const name = window.prompt('Name this group', topic || 'New group'); if (name) { await groups.insert({ name, hashtags: sel }); toast('Group saved'); } }}>Save as group</Button>
              <Button size="sm" variant="ghost" className="border border-white/25 text-paper hover:bg-white/10" disabled={!sel.length} icon={<Copy className="h-3.5 w-3.5" />} onClick={() => { void copyText(sel.join(' ')); toast('Copied'); }}>Copy</Button>
            </div>
          </div>
          <Card className="flex flex-col gap-2.5 p-5">
            <H2 className="text-xl">Saved groups</H2>
            {groups.rows.map((g) => (
              <div key={g.id} className="flex items-center gap-2.5 border-t border-edge py-2.5">
                <div className="min-w-0 flex-1"><div className="text-sm font-semibold">{g.name}</div><div className="truncate text-xs text-mute">{g.hashtags.join(' ')}</div></div>
                <Button size="sm" onClick={() => { void copyText(g.hashtags.join(' ')); toast('Copied'); }}>Copy</Button>
                <button type="button" aria-label={`Delete ${g.name}`} onClick={() => groups.remove(g.id)} className="grid h-9 w-9 place-items-center rounded-full text-mute hover:bg-tint"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            ))}
            {!groups.rows.length && <p className="text-sm text-mute">No groups yet.</p>}
          </Card>
        </aside>
      </div>
    </div>
  );
}
