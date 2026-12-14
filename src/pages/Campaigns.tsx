import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import type { Campaign, Platform, Post } from '@shared/types';
import { PLATFORMS } from '@shared/platforms';
import { useApp } from '@/context/app';
import { useTable } from '@/lib/store';
import { ai } from '@/lib/api';
import { Accent, AiButton, Button, Card, cx, Empty, Field, H1, H2, Input, Modal, Pill, statusStyle } from '@/components/ui';

const STAGES = [['teaser', 'Teaser'], ['launch', 'Launch'], ['reminder', 'Reminder'], ['last_chance', 'Last chance']] as const;
type Planned = { stage: Post['campaign_stage']; date: string; time: string; platform: Platform; title: string; caption: string; hashtags: string[] };

export default function Campaigns() {
  const { brand, toast, plan } = useApp();
  const [params, setParams] = useSearchParams();
  const campaigns = useTable<Campaign>('campaigns', brand?.id, { orderBy: 'starts_on', ascending: false });
  const posts = useTable<Post>('posts', brand?.id, { orderBy: 'scheduled_at' });
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const c = campaigns.rows.find((x) => x.id === params.get('id')) ?? campaigns.rows[0];
  const cPosts = c ? posts.rows.filter((p) => p.campaign_id === c.id) : [];
  const pct = cPosts.length ? Math.round((cPosts.filter((p) => p.status === 'posted').length / cPosts.length) * 100) : 0;

  const buildPlan = async (camp: Campaign) => {
    if (!brand) return;
    setBusy(true);
    try {
      const r = await ai<{ posts: Planned[] }>('campaign_plan', brand.id, { ...camp, budget: camp.budget_zar_cents ? `R${camp.budget_zar_cents / 100}` : undefined });
      await posts.insertMany((r.posts ?? []).map((p) => ({ campaign_id: camp.id, campaign_stage: p.stage, platform: p.platform in PLATFORMS ? p.platform : 'instagram', title: p.title, caption: p.caption, hashtags: p.hashtags ?? [], status: 'draft', post_type: 'promo', media_paths: [], scheduled_at: new Date(`${p.date}T${p.time || '12:00'}:00`).toISOString() })));
      toast(`Plan added: ${r.posts?.length ?? 0} posts`);
    } catch (e) { toast((e as Error).message, 'error'); }
    setBusy(false);
  };

  if (!plan.campaigns) return (
    <div className="flex flex-col gap-6"><H1>Campaigns</H1>
      <Empty action={<Button variant="primary" onClick={() => (window.location.hash = '#/settings?tab=billing')}>See plans</Button>}>Campaigns are on the Pro and Agency plans.</Empty></div>
  );

  return (
    <div className="flex flex-col gap-[22px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <H1>Teaser. Launch.<br />Reminder. <Accent>Last chance.</Accent></H1>
        <Button variant="dark" size="lg" onClick={() => setCreating(true)}>New campaign</Button>
      </div>
      {!c ? <Empty action={<Button variant="primary" onClick={() => setCreating(true)}>Create your first campaign</Button>}>No campaigns yet.</Empty> : (
        <div className="flex flex-wrap items-start gap-5">
          <aside className="flex min-w-0 flex-[1_1_280px] flex-col gap-2.5">
            {campaigns.rows.map((x) => {
              const on = x.id === c.id;
              const xp = posts.rows.filter((p) => p.campaign_id === x.id);
              const xpct = xp.length ? Math.round((xp.filter((p) => p.status === 'posted').length / xp.length) * 100) : 0;
              const state = new Date(x.ends_on) < new Date() ? 'Done' : new Date(x.starts_on) > new Date() ? 'Planned' : 'Live';
              return (
                <button key={x.id} type="button" onClick={() => setParams({ id: x.id })} className={cx('lift flex flex-col gap-2 rounded-[22px] p-4 text-left', on ? 'bg-ink text-paper' : 'border border-edge bg-card')}>
                  <span className="text-[11px] font-bold uppercase tracking-[.08em] opacity-75">{state} · {format(new Date(x.starts_on), 'd MMM')} – {format(new Date(x.ends_on), 'd MMM')}</span>
                  <span className="font-display text-xl font-extrabold">{x.name}</span>
                  <span className={cx('h-1.5 rounded', on ? 'bg-white/20' : 'bg-tint')}><span className={cx('block h-1.5 rounded', on ? 'bg-cherry' : 'bg-fg')} style={{ width: xpct + '%' }} /></span>
                </button>
              );
            })}
          </aside>
          <section className="flex min-w-0 flex-[3_1_640px] flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-5 rounded-card bg-cherry p-6 text-white">
              <div><div className="text-xs font-bold uppercase tracking-[.1em] opacity-80">{format(new Date(c.starts_on), 'd MMM')} – {format(new Date(c.ends_on), 'd MMM yyyy')}</div>
                <div className="mt-2 font-display text-[44px] font-extrabold leading-none tracking-[-0.04em]">{c.name}</div></div>
              <div className="font-display text-[56px] font-extrabold tracking-[-0.04em]">{pct}%</div>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
              {[['Goal', c.goal], ['Offer', c.offer], ['Platforms', c.platforms.map((p) => PLATFORMS[p].label).join(', ')], ['Budget', c.budget_zar_cents ? `R${(c.budget_zar_cents / 100).toLocaleString('en-ZA')}` : '—'], ['Result', c.result_note]].map(([l, v]) => (
                <div key={l} className="rounded-[20px] bg-card px-4 py-3.5 shadow-card"><div className="text-xs text-mute">{l}</div><div className="mt-1 font-display text-base font-bold leading-snug">{v || '—'}</div></div>
              ))}
            </div>
            <Card>
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2.5"><H2>AI campaign plan</H2><AiButton size="sm" loading={busy} onClick={() => buildPlan(c)}>{cPosts.length ? 'Add more posts' : 'Build the plan'}</AiButton></div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3.5">
                {STAGES.map(([key, label], i) => {
                  const ps = cPosts.filter((p) => p.campaign_stage === key);
                  return (
                    <div key={key} className="flex flex-col gap-2 rounded-[22px] border-[1.5px] border-dashed border-edge p-3.5">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-mute">0{i + 1} {label}</div>
                      {ps.map((p) => (
                        <div key={p.id} className={cx('rounded-2xl p-3', statusStyle[p.status])}>
                          <div className="text-[11px] opacity-75">{PLATFORMS[p.platform].label}{p.scheduled_at ? ' · ' + format(new Date(p.scheduled_at), 'EEE d MMM HH:mm') : ''}</div>
                          <div className="font-display text-[15px] font-bold leading-tight">{p.title}</div>
                          {p.caption && <div className="mt-1 line-clamp-3 text-xs opacity-80">{p.caption}</div>}
                        </div>
                      ))}
                      {!ps.length && <div className="text-xs text-mute">Nothing planned yet.</div>}
                    </div>
                  );
                })}
              </div>
            </Card>
          </section>
        </div>
      )}
      <NewCampaign open={creating} onClose={() => setCreating(false)} onCreate={async (row, withPlan) => {
        const created = await campaigns.insert(row);
        setParams({ id: created.id }); setCreating(false);
        if (withPlan) await buildPlan(created);
      }} />
    </div>
  );
}

function NewCampaign({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (c: Partial<Campaign>, plan: boolean) => Promise<void> }) {
  const [f, setF] = useState({ name: '', goal: '', offer: '', starts_on: format(new Date(), 'yyyy-MM-dd'), ends_on: format(new Date(Date.now() + 14 * 86400000), 'yyyy-MM-dd'), budget: '' });
  const [plats, setPlats] = useState<Platform[]>(['instagram', 'facebook']);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal open={open} onClose={onClose} title="New campaign" wide>
      <div className="grid grid-cols-2 gap-3.5">
        <Field label="Name"><Input value={f.name} onChange={set('name')} placeholder="e.g. Back to School 2027" /></Field>
        <Field label="Goal"><Input value={f.goal} onChange={set('goal')} placeholder="e.g. Weekday breakfast traffic" /></Field>
        <Field label="Offer"><Input value={f.offer} onChange={set('offer')} placeholder="e.g. Coffee + muffin R49" /></Field>
        <Field label="Budget (R)"><Input type="number" min="0" value={f.budget} onChange={set('budget')} /></Field>
        <Field label="Starts"><Input type="date" value={f.starts_on} onChange={set('starts_on')} /></Field>
        <Field label="Ends"><Input type="date" value={f.ends_on} onChange={set('ends_on')} /></Field>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">{(['instagram', 'facebook', 'tiktok', 'linkedin', 'x'] as Platform[]).map((p) => (
        <Pill key={p} active={plats.includes(p)} onClick={() => setPlats(plats.includes(p) ? plats.filter((x) => x !== p) : [...plats, p])}>{PLATFORMS[p].label}</Pill>))}</div>
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <AiButton loading={busy} disabled={!f.name} onClick={async () => { setBusy(true); await onCreate({ name: f.name, goal: f.goal, offer: f.offer, starts_on: f.starts_on, ends_on: f.ends_on, platforms: plats, budget_zar_cents: f.budget ? Math.round(Number(f.budget) * 100) : null, result_note: null }, true); setBusy(false); }}>Create and build plan</AiButton>
      </div>
    </Modal>
  );
}
