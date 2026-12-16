import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format, isAfter } from 'date-fns';
import { ArrowRight, Check, Heart, Sparkles, X } from 'lucide-react';
import type { Campaign, Idea, Post, PostResult, Video } from '@shared/types';
import { PLATFORMS } from '@shared/platforms';
import { useApp } from '@/context/app';
import { useTable } from '@/lib/store';
import { copyAndDownload } from '@/lib/desktop';
import { planWeek } from '@/lib/planWeek';
import { postsOn, weekDays, weekStart } from '@/lib/week';
import { Accent, Button, Card, cx, H2, num, statusStyle } from '@/components/ui';
import { VideoInsights } from '@/components/VideoInsights';

export default function Dashboard() {
  const { brand, toast } = useApp();
  const posts = useTable<Post>('posts', brand?.id, { orderBy: 'scheduled_at' });
  const ideas = useTable<Idea>('ideas', brand?.id, { orderBy: 'created_at', ascending: false });
  const campaigns = useTable<Campaign>('campaigns', brand?.id);
  const videos = useTable<Video>('videos', brand?.id, { orderBy: 'views', ascending: false });
  const results = useTable<PostResult>('post_results', brand?.id);
  const [planning, setPlanning] = useState(false);

  const start = weekStart();
  const days = weekDays(start);
  const week = days.map((d) => ({ d, posts: postsOn(posts.rows, d) }));
  const empty = week.filter((w) => !w.posts.length);
  const now = new Date();
  const upcoming = posts.rows.filter((p) => p.scheduled_at && isAfter(new Date(p.scheduled_at), now) && p.status !== 'posted');
  const next = upcoming[0];
  const topVideo = videos.rows[0];
  const activeCampaign = campaigns.rows.find((c) => new Date(c.ends_on) >= now) ?? campaigns.rows[0];

  const engagement = useMemo(() => {
    // engagement rate = (likes+comments+shares+saves)/reach over posts with results, per week (last 8 weeks)
    const byPost = new Map(results.rows.map((r) => [r.post_id, r]));
    return Array.from({ length: 8 }, (_, k) => {
      const ws = new Date(start.getTime() - (7 - k) * 7 * 86400000);
      const we = new Date(ws.getTime() + 7 * 86400000);
      const inWeek = posts.rows.filter((p) => p.scheduled_at && new Date(p.scheduled_at) >= ws && new Date(p.scheduled_at) < we);
      let reach = 0, eng = 0;
      for (const p of inWeek) { const r = byPost.get(p.id); if (r?.reach) { reach += r.reach; eng += (r.likes ?? 0) + (r.comments ?? 0) + (r.shares ?? 0) + (r.saves ?? 0); } }
      for (const v of videos.rows) { if (v.published_at && new Date(v.published_at) >= ws && new Date(v.published_at) < we && v.views) { reach += v.views; eng += (v.likes ?? 0) + (v.comments ?? 0) + (v.shares ?? 0) + (v.saves ?? 0); } }
      return { label: format(ws, 'd MMM'), rate: reach ? (eng / reach) * 100 : null };
    });
  }, [results.rows, posts.rows, videos.rows, start]);
  const lastRate = [...engagement].reverse().find((e) => e.rate != null)?.rate ?? null;
  const maxRate = Math.max(5, ...engagement.map((e) => e.rate ?? 0));
  const totalReach = videos.rows.reduce((s, v) => s + (v.views ?? 0), 0) + results.rows.reduce((s, r) => s + (r.reach ?? 0), 0);

  const triage = [
    ...(next ? [{ title: next.title, meta: `${PLATFORMS[next.platform].label} · ${next.status}`, when: format(new Date(next.scheduled_at!), 'EEE HH:mm'), urgent: true }] : []),
    ...(empty.length ? [{ title: `${empty.map((e) => format(e.d, 'EEE')).join(', ')} ${empty.length === 1 ? 'is' : 'are'} empty`, meta: 'Calendar gap this week', when: format(empty[0].d, 'EEE d'), urgent: true }] : []),
    ...upcoming.slice(1).filter((p) => p.status !== 'ready' && !p.caption).slice(0, 2).map((p) => ({ title: `${p.title} has no caption yet`, meta: `${PLATFORMS[p.platform].label} · ${p.status}`, when: format(new Date(p.scheduled_at!), 'EEE HH:mm'), urgent: false })),
  ];

  const doPlan = async () => {
    if (!brand) return;
    setPlanning(true);
    try { const n = await planWeek(brand.id, start, posts.rows, posts.insertMany); toast(n ? `Added ${n} draft post${n > 1 ? 's' : ''} to your week` : 'Your week is already full'); }
    catch (e) { toast((e as Error).message, 'error'); }
    setPlanning(false);
  };

  const copyNext = async () => {
    if (!next) return;
    const saved = await copyAndDownload([next.caption, next.hashtags.join(' ')].filter(Boolean).join('\n\n'), next.media_paths);
    toast(saved.length ? `Caption copied, ${saved.length} file(s) saved to Downloads` : 'Caption copied');
  };

  const visibleIdeas = ideas.rows.filter((i) => !i.is_dismissed).slice(0, 4);

  return (
    <div className="flex flex-col gap-[18px]">
      {/* Hero + Up next */}
      <div className="flex flex-wrap gap-[18px]">
        <section className="relative flex min-h-[340px] min-w-0 flex-[2_1_520px] animate-rise flex-col justify-between overflow-hidden rounded-[30px] bg-card p-8 shadow-card">
          {/* Week at a glance: one bar per day, filled when something is planned */}
          <div aria-hidden className="pointer-events-none absolute bottom-8 right-8 top-8 hidden items-end gap-2 [@media(min-width:1280px)]:flex">
            {week.map((w, i) => (
              <div key={i} className="flex h-full flex-col items-center justify-end gap-2">
                <div className={cx('w-[26px] rounded-full transition-all duration-700', w.posts.length ? 'bg-cherry shadow-[0_12px_24px_rgba(225,29,72,.28)]' : 'stripe border border-edge')}
                  style={{ height: `${w.posts.length ? 38 + Math.min(w.posts.length, 3) * 18 : 30}%`, transitionDelay: `${i * 60}ms` }} />
                <span className="text-[11px] font-semibold text-mute">{format(days[i], 'EEEEE')}</span>
              </div>
            ))}
          </div>
          <div className="relative max-w-[560px]">
            <div className="text-[13px] uppercase tracking-[.1em] text-mute">{format(now, 'EEEE d MMMM')}</div>
            <h1 className="mt-3.5 font-display text-[clamp(44px,5.4vw,80px)] font-extrabold leading-[.92] tracking-[-0.045em]">Your week,<br /><Accent>triaged.</Accent></h1>
            <p className="mt-4 max-w-[400px] text-[15px] leading-relaxed text-mute">
              {7 - empty.length} of 7 days are planned.{next ? ` Next post: ${format(new Date(next.scheduled_at!), 'EEE HH:mm')}.` : ''}{empty.length ? ` ${empty.length} gap${empty.length > 1 ? 's' : ''} left.` : ''}
            </p>
          </div>
          <div className="relative mt-6 flex flex-wrap items-center gap-3">
            <Button variant="primary" size="lg" icon={<Sparkles className="h-4 w-4" />} loading={planning} onClick={doPlan}>{empty.length ? 'Plan my week' : 'Week planned'}</Button>
            <span className="flex min-h-10 items-center gap-2 rounded-full bg-tint px-3.5 text-[13px] font-medium">
              <span className={cx('h-2 w-2 animate-pulse rounded-full', empty.length ? 'bg-amber' : 'bg-[#28C840]')} />{empty.length ? `${empty.length} gap${empty.length > 1 ? 's' : ''} this week` : 'Week is full'}
            </span>
          </div>
        </section>

        <section className="lift flex min-w-0 flex-[1_1_300px] flex-col gap-3.5 rounded-[30px] bg-ink p-6 text-paper">
          <div className="flex items-center justify-between text-xs"><span className="uppercase tracking-[.1em] opacity-65">Up next</span>
            {next && <span className="rounded-full bg-amber px-2.5 py-1 font-semibold text-ink">{format(new Date(next.scheduled_at!), 'EEE HH:mm')}</span>}</div>
          {next ? (<>
            <div className="font-display text-[22px] font-bold leading-tight">{next.title}</div>
            <div className="text-xs opacity-65">{PLATFORMS[next.platform].label} · {next.post_type ?? 'post'} · {next.status}</div>
            <div className="selectable line-clamp-5 text-sm leading-relaxed opacity-90">{next.caption || 'No caption yet.'}</div>
            {!!next.hashtags.length && <div className="text-xs opacity-60">{next.hashtags.join(' ')}</div>}
            <div className="mt-auto flex gap-2">
              <button type="button" onClick={copyNext} className="min-h-11 flex-1 rounded-full bg-paper px-3.5 text-[13px] font-semibold text-ink">Copy caption + media</button>
              <button type="button" aria-label="Mark as posted" onClick={() => posts.update(next.id, { status: 'posted' })} className="grid h-11 w-11 place-items-center rounded-full border border-paper/30"><Check className="h-4 w-4" /></button>
            </div>
          </>) : <p className="text-sm opacity-75">Nothing scheduled. <Link to="/create" className="underline">Create a post</Link>.</p>}
        </section>
      </div>

      {/* KPIs */}
      <section aria-label="Key numbers" className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-[18px]">
        {[
          { l: 'Engagement rate', v: lastRate != null ? lastRate.toFixed(1) + '%' : '—', n: 'latest week with results', cls: 'bg-cherry text-white' },
          { l: 'Reach tracked', v: num(totalReach), n: 'views + reach', cls: 'bg-card' },
          { l: 'Posts this week', v: `${7 - empty.length}/7`, n: empty.length ? `${empty.length} gap${empty.length > 1 ? 's' : ''}` : 'balanced mix', cls: 'bg-ink text-paper' },
          { l: 'Ideas saved', v: String(ideas.rows.filter((i) => i.is_saved).length), n: `${visibleIdeas.length} new`, cls: 'bg-card' },
        ].map((k) => (
          <div key={k.l} className={cx('lift flex flex-col gap-2.5 rounded-[26px] px-[22px] py-5 shadow-card', k.cls)}>
            <span className="text-[13px] opacity-80">{k.l}</span>
            <span className="font-display text-[42px] font-extrabold tracking-[-0.035em]">{k.v}</span>
            <span className="text-xs opacity-75">{k.n}</span>
          </div>
        ))}
      </section>

      {/* Top video */}
      {topVideo && (
        <Card className="lift flex flex-wrap items-center gap-5 p-5">
          <div className="grid h-[140px] w-[84px] flex-none place-items-center rounded-2xl bg-[linear-gradient(160deg,#2B2D31,#0F1012_55%,#BE123C)] bg-cover bg-center" style={topVideo.thumbnail_url ? { backgroundImage: `url(${topVideo.thumbnail_url})` } : undefined} />
          <div className="min-w-0 flex-[1_1_260px]">
            <div className="text-xs uppercase tracking-[.1em] text-mute">Top video · {PLATFORMS[topVideo.platform].label}</div>
            <div className="mt-1.5 font-display text-[28px] font-extrabold leading-[1.05] tracking-[-0.03em]">{topVideo.title}</div>
            <div className="mt-2.5 flex flex-wrap gap-4 text-[13px] text-mute">
              <span><strong className="text-[15px] text-fg">{num(topVideo.views)}</strong> views</span>
              {topVideo.avg_watch_pct != null && <span><strong className="text-[15px] text-fg">{Math.round(topVideo.avg_watch_pct)}%</strong> avg. watched</span>}
              <span><strong className="text-[15px] text-fg">{num(topVideo.shares)}</strong> shares</span>
              {topVideo.follows != null && <span><strong className="text-[15px] text-fg">+{num(topVideo.follows)}</strong> follows</span>}
            </div>
          </div>
          <a href="#video-insights" className="flex min-h-12 items-center gap-2 rounded-full bg-cherry px-5 text-sm font-semibold text-white">See video insights <ArrowRight className="h-3.5 w-3.5" /></a>
        </Card>
      )}

      {/* Triage + chart */}
      <div className="flex flex-wrap gap-[18px]">
        <Card className="flex min-w-0 flex-[1_1_360px] flex-col gap-1.5">
          <div className="mb-2 flex items-baseline justify-between"><H2>Needs attention</H2><span className="text-xs text-mute">Sorted by due time</span></div>
          {triage.length ? triage.map((t, i) => (
            <div key={i} className="flex items-center gap-3 border-t border-edge py-3">
              <span className={cx('h-2.5 w-2.5 flex-none rounded-full', t.urgent ? 'bg-amber' : 'bg-mute')} />
              <div className="min-w-0 flex-1"><div className="text-sm font-semibold">{t.title}</div><div className="mt-0.5 text-xs text-mute">{t.meta}</div></div>
              <span className={cx('whitespace-nowrap text-xs font-semibold', t.urgent ? 'text-attention' : 'text-mute')}>{t.when}</span>
            </div>
          )) : <p className="border-t border-edge py-4 text-sm text-mute">All clear. Nothing needs you right now.</p>}
        </Card>
        <Card className="min-w-0 flex-[1.4_1_440px]">
          <div className="flex flex-wrap items-baseline justify-between gap-2.5"><H2>Engagement</H2><span className="text-xs text-mute">Last 8 weeks</span></div>
          <div role="img" aria-label="Weekly engagement rate over the last 8 weeks" className="mt-5 flex h-[210px] items-end gap-3.5">
            {engagement.map((e, i) => {
              const last = i === engagement.length - 1;
              return (
                <div key={e.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <span className={cx('rounded-full px-1.5 py-0.5 text-[11px] font-semibold', last ? 'bg-fg text-bg' : 'text-mute')}>{e.rate != null ? e.rate.toFixed(1) + '%' : '–'}</span>
                  <div className={cx('w-full max-w-[44px] rounded-full', last ? 'bg-cherry' : 'stripe bg-tint')} style={{ height: e.rate != null ? Math.max(8, (e.rate / maxRate) * 150) : 8 }} />
                  <span className="text-[11px] text-mute">{e.label}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-4 rounded-2xl bg-tint px-3.5 py-3 text-[13px] text-mute">Add results under <Link className="font-semibold text-accent" to="/analytics">Analytics</Link> or connect accounts to fill this chart.</p>
        </Card>
      </div>

      {/* Week */}
      <Card>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3"><H2>This week</H2><Link to="/calendar" className="text-sm font-semibold text-accent">Open calendar</Link></div>
        <div className="overflow-x-auto"><div className="grid min-w-[920px] grid-cols-7 gap-2.5">
          {week.map(({ d, posts: ps }) => {
            const today = format(d, 'yyyy-MM-dd') === format(now, 'yyyy-MM-dd');
            return (
              <div key={d.toISOString()} className={cx('flex min-h-[176px] flex-col gap-2 rounded-[20px] p-3', today && 'bg-tint')}>
                <div className="flex items-baseline justify-between"><span className="text-[11px] uppercase tracking-[.08em] text-mute">{format(d, 'EEE')}</span><span className={cx('font-display text-[22px] font-extrabold', today && 'text-accent')}>{format(d, 'd')}</span></div>
                {ps.map((p) => (
                  <Link to={`/calendar?post=${p.id}`} key={p.id} className={cx('lift flex flex-col gap-1 rounded-[14px] p-2.5', statusStyle[p.status])}>
                    <div className="flex justify-between text-[11px]"><span className="font-bold">{PLATFORMS[p.platform].label}</span><span className="opacity-70">{format(new Date(p.scheduled_at!), 'HH:mm')}</span></div>
                    <div className="text-[13px] font-semibold leading-snug">{p.title}</div>
                    <div className="text-[11px] capitalize opacity-75">{p.post_type ?? 'post'} · {p.status}</div>
                  </Link>
                ))}
                {!ps.length && <button type="button" onClick={doPlan} className="min-h-20 flex-1 rounded-[14px] border-[1.5px] border-dashed border-edge text-xs text-mute">+ Fill with AI</button>}
              </div>
            );
          })}
        </div></div>
      </Card>

      {/* Ideas + Campaign */}
      <div className="flex flex-wrap gap-[18px]">
        <Card className="flex min-w-0 flex-[1.4_1_420px] flex-col gap-2.5">
          <div className="flex items-baseline justify-between"><H2>AI ideas <Accent>for you</Accent></H2><Link to="/ideas" className="text-sm font-semibold text-accent">All ideas</Link></div>
          {visibleIdeas.map((i) => (
            <div key={i.id} className="flex items-center gap-2.5 rounded-[18px] border border-edge px-3.5 py-3">
              <div className="min-w-0 flex-1">
                {i.moment && <div className="text-[11px] font-bold uppercase tracking-wide text-accent">{i.moment}</div>}
                <div className="mt-0.5 text-sm font-semibold leading-snug">{i.title}</div>
                <div className="mt-0.5 text-xs text-mute">{[i.platform && PLATFORMS[i.platform].label, i.goal, i.format].filter(Boolean).join(' · ')}</div>
              </div>
              <button type="button" aria-label={i.is_saved ? 'Remove from saved' : 'Save idea'} onClick={() => ideas.update(i.id, { is_saved: !i.is_saved })}
                className={cx('grid h-11 w-11 flex-none place-items-center rounded-full border border-edge', i.is_saved ? 'bg-cherry text-white' : 'text-mute')}><Heart className="h-4 w-4" fill="currentColor" /></button>
              <button type="button" aria-label="Dismiss idea" onClick={() => ideas.update(i.id, { is_dismissed: true })} className="grid h-11 w-11 flex-none place-items-center rounded-full border border-edge text-mute"><X className="h-3.5 w-3.5" /></button>
            </div>
          ))}
          {!visibleIdeas.length && <Link to="/ideas" className="rounded-[18px] border-[1.5px] border-dashed border-edge p-5 text-center text-sm text-mute">Generate fresh ideas</Link>}
        </Card>
        {activeCampaign && <CampaignCard c={activeCampaign} posts={posts.rows.filter((p) => p.campaign_id === activeCampaign.id)} />}
      </div>

      <section id="video-insights" aria-label="Video insights" className="mt-3"><VideoInsights compactHeader /></section>
    </div>
  );
}

function CampaignCard({ c, posts }: { c: Campaign; posts: Post[] }) {
  const stages = ['teaser', 'launch', 'reminder', 'last_chance'] as const;
  const names = { teaser: 'Teaser', launch: 'Launch', reminder: 'Reminder', last_chance: 'Last chance' };
  const done = posts.filter((p) => p.status === 'posted').length;
  const pct = posts.length ? Math.round((done / posts.length) * 100) : 0;
  return (
    <section className="lift relative flex min-w-0 flex-[1_1_320px] flex-col gap-3.5 overflow-hidden rounded-[30px] bg-cherry p-6 text-white">
      <div aria-hidden className="absolute -bottom-16 -right-16 h-[220px] w-[220px] animate-[spin_18s_linear_infinite] rounded-full border-[26px] border-white/15 border-l-transparent" />
      <div className="text-xs uppercase tracking-[.1em] opacity-85">Campaign · {format(new Date(c.starts_on), 'd MMM')} to {format(new Date(c.ends_on), 'd MMM')}</div>
      <h2 className="font-display text-[34px] font-extrabold leading-none tracking-[-0.035em]">{c.name}</h2>
      <div className="text-[13px] opacity-90">{[c.goal && `Goal: ${c.goal}`, c.offer].filter(Boolean).join(' · ')}</div>
      <div className="h-2 rounded bg-white/30"><div className="h-2 rounded bg-white" style={{ width: pct + '%' }} /></div>
      {stages.map((s) => {
        const ps = posts.filter((p) => p.campaign_stage === s);
        const posted = ps.length && ps.every((p) => p.status === 'posted');
        return (
          <div key={s} className="relative flex items-center gap-3 text-sm">
            <span className={cx('h-5 w-5 flex-none rounded-full border-2 border-white', posted && 'bg-white')} />
            <span className="flex-1 font-semibold">{names[s]}</span>
            <span className="text-xs opacity-85">{ps[0]?.scheduled_at ? format(new Date(ps[0].scheduled_at), 'EEE d MMM') : 'Not planned'}</span>
          </div>
        );
      })}
      <Link to={`/campaigns?id=${c.id}`} className="relative mt-auto rounded-full bg-ink py-3 text-center text-sm font-semibold text-white">Open campaign</Link>
    </section>
  );
}
