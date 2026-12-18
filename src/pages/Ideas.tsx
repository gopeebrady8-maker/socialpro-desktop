import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, X } from 'lucide-react';
import type { Goal, Idea, Platform } from '@shared/types';
import { PLATFORMS } from '@shared/platforms';
import { useApp } from '@/context/app';
import { useTable } from '@/lib/store';
import { ai } from '@/lib/api';
import { Accent, AiButton, Card, cx, Empty, H1, Pill, Segmented } from '@/components/ui';

const GOALS: Goal[] = ['sales', 'awareness', 'engagement', 'launch'];

export default function Ideas() {
  const { brand, toast } = useApp();
  const nav = useNavigate();
  const ideas = useTable<Idea>('ideas', brand?.id, { orderBy: 'created_at', ascending: false });
  const [plat, setPlat] = useState<Platform | 'all'>('all');
  const [goal, setGoal] = useState<Goal | 'all'>('all');
  const [tab, setTab] = useState<'all' | 'saved'>('all');
  const [busy, setBusy] = useState(false);

  const generate = async () => {
    if (!brand) return;
    setBusy(true);
    try {
      const r = await ai<{ ideas: Partial<Idea>[] }>('ideas', brand.id, { platform: plat === 'all' ? undefined : plat, goal: goal === 'all' ? undefined : goal, count: 8 });
      await ideas.insertMany((r.ideas ?? []).map((i) => ({ title: i.title, body: i.body, platform: i.platform, goal: i.goal, format: i.format, moment: i.moment, suggested_date: i.suggested_date ?? null, is_saved: false, is_dismissed: false })));
      toast(`${r.ideas?.length ?? 0} new ideas`);
    } catch (e) { toast((e as Error).message, 'error'); }
    setBusy(false);
  };

  const list = ideas.rows.filter((i) => !i.is_dismissed && (plat === 'all' || i.platform === plat) && (goal === 'all' || i.goal === goal) && (tab === 'all' || i.is_saved));

  return (
    <div className="flex flex-col gap-[22px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <H1>Never run out<br />of <Accent>ideas.</Accent></H1>
        <p className="max-w-[380px] text-[15px] leading-relaxed text-mute">Ideas written for your brand voice, your platforms and the dates that matter where your customers are.</p>
      </div>
      <Card className="flex flex-wrap items-end gap-[18px] p-5">
        <div className="flex flex-col gap-2"><span className="text-xs font-semibold text-mute">Platform</span>
          <div className="flex flex-wrap gap-1.5"><Pill active={plat === 'all'} onClick={() => setPlat('all')}>All</Pill>
            {(Object.keys(PLATFORMS) as Platform[]).filter((p) => p !== 'youtube' && p !== 'podcast' && p !== 'linkedin').map((p) => <Pill key={p} active={plat === p} onClick={() => setPlat(p)}>{PLATFORMS[p].label}</Pill>)}</div></div>
        <div className="flex flex-col gap-2"><span className="text-xs font-semibold text-mute">Goal</span>
          <div className="flex flex-wrap gap-1.5"><Pill active={goal === 'all'} onClick={() => setGoal('all')}>All</Pill>
            {GOALS.map((g) => <Pill key={g} active={goal === g} onClick={() => setGoal(g)} className="capitalize">{g}</Pill>)}</div></div>
        <AiButton size="lg" className="ml-auto" loading={busy} onClick={generate}>Generate ideas</AiButton>
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Segmented value={tab} onChange={setTab} options={[{ value: 'all', label: 'All ideas' }, { value: 'saved', label: 'Saved' }]} />
        <span className="text-[13px] text-mute">{list.length} ideas</span>
      </div>
      {list.length ? (
        <section className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
          {list.map((i, n) => {
            const hero = n === 0, dark = n === 1;
            return (
              <article key={i.id} className={cx('lift flex min-h-[210px] flex-col gap-2.5 rounded-[24px] p-5 shadow-card', hero ? 'bg-cherry text-white' : dark ? 'bg-ink text-paper' : 'bg-card')}>
                <div className="flex items-center justify-between gap-2">
                  {i.moment ? <span className={cx('rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide', hero || dark ? 'bg-white/15' : 'bg-tint')}>{i.moment}</span> : <span />}
                  {i.suggested_date && <span className="text-xs opacity-75">{i.suggested_date}</span>}
                </div>
                <div className="font-display text-xl font-bold leading-tight tracking-[-0.015em]">{i.title}</div>
                {i.body && <div className="text-[13px] leading-relaxed opacity-80">{i.body}</div>}
                <div className="text-xs capitalize opacity-70">{[i.platform && PLATFORMS[i.platform].label, i.goal, i.format].filter(Boolean).join(' · ')}</div>
                <div className="mt-auto flex gap-2">
                  <button type="button" onClick={() => nav(`/create?idea=${i.id}`)} className={cx('min-h-10 flex-1 rounded-full text-[13px] font-semibold', dark ? 'bg-cherry text-white' : hero ? 'bg-ink text-white' : 'bg-fg text-bg')}>Write caption</button>
                  <button type="button" aria-label={i.is_saved ? 'Remove from saved' : 'Save idea'} onClick={() => ideas.update(i.id, { is_saved: !i.is_saved })}
                    className={cx('grid h-10 w-10 place-items-center rounded-full border', hero || dark ? 'border-white/30' : 'border-edge', i.is_saved && 'border-0 bg-amber text-ink')}><Heart className="h-4 w-4" fill="currentColor" /></button>
                  <button type="button" aria-label="Dismiss idea" onClick={() => ideas.update(i.id, { is_dismissed: true })} className={cx('grid h-10 w-10 place-items-center rounded-full border', hero || dark ? 'border-white/30' : 'border-edge')}><X className="h-3.5 w-3.5" /></button>
                </div>
              </article>
            );
          })}
        </section>
      ) : <Empty action={<AiButton loading={busy} onClick={generate}>Generate ideas</AiButton>}>Nothing here yet. Generate ideas or change the filters.</Empty>}
    </div>
  );
}
