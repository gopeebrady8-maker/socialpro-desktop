import { Fragment, useMemo, useRef, useState } from 'react';
import { format, startOfMonth, subMonths } from 'date-fns';
import { FileUp, FileDown } from 'lucide-react';
import type { Post, PostResult, Video } from '@shared/types';
import { PLATFORMS } from '@shared/platforms';
import { useApp } from '@/context/app';
import { useTable } from '@/lib/store';
import { ai } from '@/lib/api';
import { exportMonthlyReport, parseResultsCsv, type MonthlySummary } from '@/lib/exporters';
import { AiButton, Button, Card, cx, Empty, H1, H2, num, Segmented, Select } from '@/components/ui';
import { VideoInsights } from '@/components/VideoInsights';

const METRICS = ['reach', 'likes', 'comments', 'shares', 'saves', 'clicks', 'sales'] as const;
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Analytics() {
  const [tab, setTab] = useState<'videos' | 'posts'>('videos');
  const { plan } = useApp();
  return (
    <div className="flex flex-col gap-[22px]">
      <div className="flex flex-wrap items-end justify-between gap-4"><H1>Analytics</H1>
        <Segmented value={tab} onChange={setTab} options={[{ value: 'videos', label: 'Video insights' }, { value: 'posts', label: 'Post results & reports' }]} /></div>
      {!plan.analytics ? <Empty>Analytics are on the Pro and Agency plans.</Empty> : tab === 'videos' ? <VideoInsights compactHeader /> : <PostResults />}
    </div>
  );
}

function PostResults() {
  const { brand, toast, plan } = useApp();
  const posts = useTable<Post>('posts', brand?.id, { orderBy: 'scheduled_at', ascending: false });
  const results = useTable<PostResult>('post_results', brand?.id);
  const videos = useTable<Video>('videos', brand?.id);
  const [month, setMonth] = useState(format(startOfMonth(new Date()), 'yyyy-MM'));
  const [summary, setSummary] = useState<MonthlySummary | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const byPost = useMemo(() => new Map(results.rows.map((r) => [r.post_id, r])), [results.rows]);
  const posted = posts.rows.filter((p) => p.status === 'posted' && p.scheduled_at?.startsWith(month));
  const months = Array.from({ length: 6 }, (_, i) => format(subMonths(startOfMonth(new Date()), i), 'yyyy-MM'));

  const setMetric = async (postId: string, k: (typeof METRICS)[number], v: string) => {
    const val = v === '' ? null : Number(v);
    if (byPost.has(postId)) await results.update(postId, { [k]: val, source: 'manual' } as Partial<PostResult>);
    else await results.insert({ post_id: postId, [k]: val, source: 'manual' } as Partial<PostResult>);
  };

  // Best days & times (engagement per reach across everything with results)
  const heat = useMemo(() => {
    const cells = new Map<string, { eng: number; reach: number }>();
    for (const p of posts.rows) {
      const r = byPost.get(p.id); if (!r?.reach || !p.scheduled_at) continue;
      const d = new Date(p.scheduled_at); const k = `${(d.getDay() + 6) % 7}-${Math.floor(d.getHours() / 4)}`;
      const c = cells.get(k) ?? { eng: 0, reach: 0 }; c.reach += r.reach; c.eng += (r.likes ?? 0) + (r.comments ?? 0) + (r.shares ?? 0) + (r.saves ?? 0); cells.set(k, c);
    }
    let best = { k: '', rate: 0 };
    for (const [k, c] of cells) { const rate = c.eng / c.reach; if (rate > best.rate) best = { k, rate }; }
    return { cells, best };
  }, [posts.rows, byPost]);
  const maxRate = Math.max(0.0001, ...[...heat.cells.values()].map((c) => c.eng / c.reach));

  const importCsv = async (f: File) => {
    const rows = parseResultsCsv(await f.text());
    let matched = 0;
    for (const r of rows) {
      const p = posts.rows.find((x) => r.title && (x.title.toLowerCase().includes(r.title.toLowerCase().slice(0, 30)) || x.caption.toLowerCase().startsWith(r.title.toLowerCase().slice(0, 30))));
      if (!p) continue;
      matched++;
      const patch = { reach: r.reach ?? null, likes: r.likes ?? null, comments: r.comments ?? null, shares: r.shares ?? null, saves: r.saves ?? null, clicks: r.clicks ?? null, source: 'csv' };
      if (byPost.has(p.id)) await results.update(p.id, patch); else await results.insert({ post_id: p.id, ...patch });
    }
    toast(`Imported ${matched} of ${rows.length} rows (matched by post title)`);
  };

  const makeSummary = async () => {
    if (!brand) return;
    setBusy('ai');
    try { setSummary(await ai<MonthlySummary>('monthly_summary', brand.id, { month })); } catch (e) { toast((e as Error).message, 'error'); }
    setBusy(null);
  };
  const report = async () => {
    if (!brand || !summary) return;
    setBusy('pdf');
    const vids = videos.rows.filter((v) => v.published_at?.startsWith(month));
    const where = await exportMonthlyReport(brand, new Date(month + '-01'), summary, posted.map((p) => ({ ...p, result: byPost.get(p.id) })), vids);
    toast('Report saved to ' + where); setBusy(null);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={month} onChange={(e) => { setMonth(e.target.value); setSummary(null); }} className="w-auto" aria-label="Month">
          {months.map((m) => <option key={m} value={m}>{format(new Date(m + '-01'), 'MMMM yyyy')}</option>)}</Select>
        <input ref={fileRef} type="file" accept=".csv" hidden onChange={(e) => e.target.files?.[0] && importCsv(e.target.files[0])} />
        <Button icon={<FileUp className="h-4 w-4" />} onClick={() => fileRef.current?.click()}>Import CSV (Meta / TikTok)</Button>
      </div>

      <Card className="overflow-x-auto">
        <H2 className="mb-3">Results per post</H2>
        {posted.length ? (
          <table className="w-full min-w-[820px] text-sm">
            <thead><tr className="text-left text-xs text-mute"><th className="py-2 font-semibold">Post</th>{METRICS.map((m) => <th key={m} className="py-2 font-semibold capitalize">{m}</th>)}<th className="py-2 font-semibold">Eng. rate</th></tr></thead>
            <tbody>{posted.map((p) => {
              const r = byPost.get(p.id);
              const rate = r?.reach ? (((r.likes ?? 0) + (r.comments ?? 0) + (r.shares ?? 0) + (r.saves ?? 0)) / r.reach) * 100 : null;
              return (
                <tr key={p.id} className="border-t border-edge">
                  <td className="py-2 pr-3"><div className="font-semibold">{p.title}</div><div className="text-xs text-mute">{PLATFORMS[p.platform].label} · {format(new Date(p.scheduled_at!), 'd MMM HH:mm')}</div></td>
                  {METRICS.map((m) => (
                    <td key={m} className="py-2 pr-2"><input type="number" min="0" aria-label={`${m} for ${p.title}`} defaultValue={(r?.[m] as number | null) ?? ''} onBlur={(e) => setMetric(p.id, m, e.target.value)}
                      className="h-9 w-20 rounded-lg border border-edge bg-tint/50 px-2 text-sm focus:border-fg focus:outline-none" /></td>
                  ))}
                  <td className="py-2 font-semibold">{rate != null ? rate.toFixed(1) + '%' : '—'}</td>
                </tr>
              );
            })}</tbody>
          </table>
        ) : <p className="text-sm text-mute">No posts marked as posted in {format(new Date(month + '-01'), 'MMMM')}. Mark posts as Posted in the calendar, then add their numbers here.</p>}
      </Card>

      <div className="flex flex-wrap gap-5">
        <Card className="min-w-0 flex-[1_1_420px]">
          <div className="mb-3 flex items-baseline justify-between"><H2>Best days and times</H2>
            {heat.best.k && <span className="text-xs text-mute">Best: <strong className="text-fg">{DAYS[+heat.best.k.split('-')[0]]} {String(+heat.best.k.split('-')[1] * 4).padStart(2, '0')}:00–{String(+heat.best.k.split('-')[1] * 4 + 4).padStart(2, '0')}:00</strong></span>}</div>
          <div className="grid grid-cols-[48px_repeat(6,1fr)] gap-1 text-[11px] text-mute">
            <span />{['00', '04', '08', '12', '16', '20'].map((h) => <span key={h} className="text-center">{h}:00</span>)}
            {DAYS.map((d, di) => (<Fragment key={d}>
              <span className="flex items-center">{d}</span>
              {Array.from({ length: 6 }, (_, hi) => {
                const c = heat.cells.get(`${di}-${hi}`); const v = c ? c.eng / c.reach / maxRate : 0;
                return <span key={hi} title={c ? `${((c.eng / c.reach) * 100).toFixed(1)}% engagement` : 'No posts'} className={cx('h-7 rounded-md', !c && 'bg-tint')} style={c ? { background: `rgba(225,29,72,${0.15 + v * 0.85})` } : undefined} />;
              })}
            </Fragment>))}
          </div>
        </Card>
        <section className="flex min-w-0 flex-[1_1_420px] flex-col gap-3 rounded-card bg-ink p-6 text-paper">
          <div className="flex items-center justify-between gap-2"><h2 className="font-display text-2xl font-extrabold">AI monthly summary</h2><AiButton size="sm" loading={busy === 'ai'} onClick={makeSummary}>{summary ? 'Redo' : 'Write summary'}</AiButton></div>
          {summary ? (<>
            <p className="font-display text-lg font-bold">{summary.headline}</p>
            {([['What worked', summary.worked], ['What didn’t', summary.didnt], ['What to post next month', summary.next_month]] as const).map(([t, items]) => (
              <div key={t}><div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-cherry-light">{t}</div><ul className="list-disc space-y-1 pl-4 text-[13px] opacity-90">{items.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
            ))}
            <Button variant="primary" icon={<FileDown className="h-4 w-4" />} loading={busy === 'pdf'} disabled={!plan.client_reports} onClick={report}>
              {plan.client_reports ? 'Download client PDF report' : 'Client PDF reports are on the Agency plan'}</Button>
          </>) : <p className="text-sm opacity-75">The AI reads this month’s results and video stats, then tells you what worked, what didn’t, and what to post next month.</p>}
        </section>
      </div>
      <p className="text-xs text-mute">Total tracked reach this month: {num(posted.reduce((s, p) => s + (byPost.get(p.id)?.reach ?? 0), 0))}</p>
    </div>
  );
}
