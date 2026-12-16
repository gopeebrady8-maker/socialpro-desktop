import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Play, RefreshCw, Sparkles } from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import type { Post, SocialAccount, Video, VideoAnalysis } from '@shared/types';
import { PLATFORMS, type Platform } from '@shared/platforms';
import { useApp } from '@/context/app';
import { useTable } from '@/lib/store';
import { ai, ApiError, callFn } from '@/lib/api';
import { onDeepLink, openExternal } from '@/lib/desktop';
import { DEMO_MODE } from '@/lib/env';
import { Accent, Button, Card, cx, Empty, H2, num, PlatformBadge, Segmented, Spinner } from './ui';

const CONNECTABLE: Platform[] = ['instagram', 'tiktok', 'facebook', 'youtube', 'linkedin'];

export function ConnectedAccounts() {
  const { brand, toast } = useApp();
  const accounts = useTable<SocialAccount>('social_accounts', brand?.id);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let off = () => {};
    void onDeepLink((url) => { if (url.startsWith('socialpro://connected')) { void accounts.refresh(); toast('Account connected'); } }).then((f) => (off = f));
    return () => off();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connect = async (platform: Platform) => {
    if (!brand) return;
    if (platform === 'linkedin') return toast('LinkedIn stats need LinkedIn to approve SocialPro first. Coming soon.', 'error');
    setBusy(platform);
    try {
      if (DEMO_MODE) {
        await accounts.insert({ platform, external_id: platform, handle: `@${brand.name.toLowerCase().replace(/[^a-z]/g, '')}`, account_type: null, status: 'connected', last_synced_at: new Date().toISOString(), last_error: null });
        toast(`${PLATFORMS[platform].label} connected (demo)`);
      } else {
        const { url } = await callFn<{ url: string }>('social-connect', { brand_id: brand.id, platform });
        await openExternal(url);
        toast('Finish connecting in your browser, then come back here.');
        // poll for a few minutes in case the deep link doesn't fire (e.g. dev builds)
        let n = 0; const t = setInterval(() => { void accounts.refresh(); if (++n > 30) clearInterval(t); }, 6000);
      }
    } catch (e) { toast((e as ApiError).message, 'error'); }
    setBusy(null);
  };

  return (
    <Card className="p-5">
      <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
        <H2 className="text-xl">Connected accounts</H2>
        <span className="text-xs text-mute">Read-only access to stats. Instagram needs a Business or Creator account.</span>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-3">
        {CONNECTABLE.map((p) => {
          const acc = accounts.rows.find((a) => a.platform === p);
          const on = acc && acc.status !== 'revoked';
          return (
            <div key={p} className={cx('flex flex-col gap-3 rounded-[18px] border border-edge p-3.5', !on && 'bg-tint')}>
              <div className="flex min-w-0 items-center gap-3">
                <PlatformBadge platform={p} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{PLATFORMS[p].label}</div>
                  <div className="truncate text-xs text-mute">
                    {on ? `${acc!.handle ?? ''} · ${acc!.status === 'connected' ? `synced ${acc!.last_synced_at ? formatDistanceToNow(new Date(acc!.last_synced_at)) + ' ago' : 'soon'}` : acc!.status === 'expired' ? 'reconnect needed' : 'sync problem'}` : 'Connect to pull video stats'}
                  </div>
                </div>
              </div>
              {on ? (
                acc!.status === 'connected'
                  ? <Button size="sm" variant="outline" className="w-full" onClick={() => accounts.remove(acc!.id)}>Disconnect</Button>
                  : <Button size="sm" variant="primary" className="w-full" loading={busy === p} onClick={() => connect(p)}>Reconnect</Button>
              ) : <Button size="sm" variant="primary" className="w-full" loading={busy === p} onClick={() => connect(p)}>Connect</Button>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

const RANGES = [{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }] as const;

export function VideoInsights({ compactHeader }: { compactHeader?: boolean }) {
  const { brand, toast, plan } = useApp();
  const videos = useTable<Video>('videos', brand?.id, { orderBy: 'views', ascending: false });
  const posts = useTable<Post>('posts', brand?.id);
  const [range, setRange] = useState<'7' | '30' | '90'>('30');
  const [selId, setSelId] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Record<string, VideoAnalysis>>({});
  const [loadingAi, setLoadingAi] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [added, setAdded] = useState<Record<string, boolean>>({});

  const list = useMemo(() => {
    const from = Date.now() - Number(range) * 86400000;
    return videos.rows.filter((v) => !v.published_at || new Date(v.published_at).getTime() >= from);
  }, [videos.rows, range]);
  const sel = list.find((v) => v.id === selId) ?? list[0];
  const a = sel ? analysis[sel.id] ?? sel.ai_analysis : null;

  useEffect(() => {
    if (!sel || a || !plan.analytics) return;
    setLoadingAi(true);
    ai<VideoAnalysis>('video_insights', brand!.id, { video_id: sel.id })
      .then((r) => setAnalysis((m) => ({ ...m, [sel.id]: r })))
      .catch((e) => toast((e as Error).message, 'error'))
      .finally(() => setLoadingAi(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel?.id]);

  const sync = async () => {
    setSyncing(true);
    try { await callFn('social-sync', { brand_id: brand!.id }); await videos.refresh(); toast('Stats updated'); }
    catch (e) { toast((e as Error).message, 'error'); }
    setSyncing(false);
  };

  const addIdea = async (i: VideoAnalysis['ideas'][number]) => {
    const key = sel!.id + i.title;
    await posts.insert({ title: i.title, caption: `Hook: ${i.hook}`, platform: (i.platform in PLATFORMS ? i.platform : 'instagram') as Platform, status: 'idea', post_type: 'behind the scenes', hashtags: [], media_paths: [], scheduled_at: null });
    setAdded((m) => ({ ...m, [key]: true }));
    toast('Added to your calendar as an idea');
  };

  const regen = async () => {
    if (!sel) return;
    setLoadingAi(true);
    try { const r = await ai<VideoAnalysis>('video_insights', brand!.id, { video_id: sel.id }); setAnalysis((m) => ({ ...m, [sel.id]: r })); }
    catch (e) { toast((e as Error).message, 'error'); }
    setLoadingAi(false);
  };

  const ret = sel?.retention ?? null;
  const curve = ret && ret.length > 1 ? ret.map((p) => [Math.round(p.t * 596 + 2), Math.round(150 - (p.pct / 100) * 130)]) : null;
  const path = curve ? 'M' + curve.map((p) => p.join(' ')).join(' L') : '';
  const drop = curve && ret ? (() => { let best = 1, d = 0; for (let i = 1; i < ret.length; i++) { const x = ret[i - 1].pct - ret[i].pct; if (x > d) { d = x; best = i; } } return { pt: curve[best], at: ret[best].t }; })() : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className={cx('font-display font-extrabold leading-[.92] tracking-[-0.045em]', compactHeader ? 'text-[clamp(36px,4.4vw,64px)]' : 'text-[clamp(40px,5vw,72px)]')}>What got watched.</h2>
        <div className={cx('text-right font-display font-extrabold leading-[.92] tracking-[-0.045em]', compactHeader ? 'text-[clamp(36px,4.4vw,64px)]' : 'text-[clamp(40px,5vw,72px)]')}>What to post <Accent>next.</Accent></div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented value={range} options={[...RANGES]} onChange={setRange} />
        <Button size="sm" variant="outline" icon={<RefreshCw className={cx('h-3.5 w-3.5', syncing && 'animate-spin')} />} onClick={sync}>Refresh stats</Button>
      </div>
      <ConnectedAccounts />

      {videos.loading ? <Spinner /> : !list.length ? (
        <Empty>No videos in this period yet. Connect an account above, or post a video and refresh.</Empty>
      ) : (<>
        <div className="flex gap-3 overflow-x-auto pb-1" role="listbox" aria-label="Your videos">
          {list.map((v, i) => (
            <button key={v.id} role="option" aria-selected={v.id === sel?.id} type="button" onClick={() => setSelId(v.id)}
              className={cx('lift flex w-[236px] flex-none items-center gap-3 rounded-[20px] bg-card p-2.5 text-left', v.id === sel?.id ? 'border-2 border-fg' : 'border border-edge')}>
              <span className="grid h-[72px] w-11 flex-none place-items-center rounded-[10px] bg-[linear-gradient(160deg,#2B2D31,#0F1012_55%,#BE123C)] bg-cover bg-center" style={v.thumbnail_url ? { backgroundImage: `url(${v.thumbnail_url})` } : undefined}>
                <Play className="h-3.5 w-3.5 fill-white text-white" /></span>
              <span className="min-w-0"><span className="block text-[11px] font-bold" style={{ color: PLATFORMS[v.platform].color }}>{PLATFORMS[v.platform].label}</span>
                <span className="line-clamp-2 text-[13px] font-semibold leading-snug">{v.title}</span>
                <span className="mt-1 block text-xs text-mute">{num(v.views)} views · {i === 0 ? 'Top video' : `#${i + 1}`}</span></span>
            </button>
          ))}
        </div>

        {sel && (
          <div className="flex flex-wrap gap-5">
            <section className="lift relative flex aspect-[9/16] max-h-[560px] min-w-[260px] flex-[0_1_300px] flex-col justify-between overflow-hidden rounded-[30px] bg-[linear-gradient(160deg,#2B2D31,#0F1012_55%,#BE123C)] bg-cover bg-center p-5 text-white"
              style={sel.thumbnail_url ? { backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.35),transparent 40%,rgba(0,0,0,.6)),url(${sel.thumbnail_url})` } : undefined}>
              <div className="flex justify-between text-xs font-semibold"><span className="rounded-full bg-black/35 px-2.5 py-1">{PLATFORMS[sel.platform].label}</span>{sel.duration_sec && <span className="rounded-full bg-black/35 px-2.5 py-1">0:{String(Math.round(sel.duration_sec)).padStart(2, '0')}</span>}</div>
              <button type="button" aria-label="Open the video" onClick={() => sel.permalink && openExternal(sel.permalink)} className="grid h-[72px] w-[72px] place-items-center self-center rounded-full bg-white/20 backdrop-blur-md">{sel.permalink ? <ExternalLink /> : <Play className="fill-white" />}</button>
              <div><div className="font-display text-[26px] font-extrabold leading-[1.05]">{sel.title}</div>{sel.published_at && <div className="mt-1.5 text-xs opacity-85">Posted {format(new Date(sel.published_at), 'EEE d MMM, HH:mm')}</div>}</div>
            </section>

            <div className="flex min-w-0 flex-[1_1_560px] flex-col gap-4">
              <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
                {[
                  { l: 'Views', v: num(sel.views), n: sel.non_follower_pct != null ? `${Math.round(sel.non_follower_pct)}% were not followers` : 'all time', cls: 'bg-cherry text-white' },
                  { l: 'Avg. watched', v: sel.avg_watch_pct != null ? Math.round(sel.avg_watch_pct) + '%' : '—', n: sel.avg_watch_pct == null ? `${PLATFORMS[sel.platform].label} doesn’t share this` : `of ${sel.duration_sec ?? '?'}s`, cls: 'bg-ink text-paper' },
                  { l: 'Watch time', v: sel.total_watch_sec != null ? Math.round(sel.total_watch_sec / 3600) + ' h' : '—', n: 'total', cls: 'bg-card' },
                  { l: 'Follows gained', v: sel.follows != null ? '+' + num(sel.follows) : '—', n: 'from this video', cls: 'bg-card' },
                ].map((s) => (
                  <div key={s.l} className={cx('lift rounded-[22px] px-[18px] py-4 shadow-card', s.cls)}>
                    <div className="text-xs opacity-80">{s.l}</div><div className="mt-1.5 font-display text-[34px] font-extrabold tracking-[-0.03em]">{s.v}</div><div className="text-xs opacity-80">{s.n}</div>
                  </div>
                ))}
              </div>

              <Card className="p-5">
                <div className="flex flex-wrap justify-between gap-2"><H2 className="text-xl">Audience retention</H2>
                  <span className="text-xs text-mute">{drop ? `Biggest drop around ${Math.round(drop.at * (sel.duration_sec ?? 0))}s` : `${PLATFORMS[sel.platform].label} doesn’t share second-by-second retention`}</span></div>
                {curve ? (
                  <svg viewBox="0 0 600 170" role="img" aria-label={`Audience retention for ${sel.title}`} className="mt-2.5 block h-[170px] w-full">
                    {[20, 85, 150].map((y) => <line key={y} x1="0" y1={y} x2="600" y2={y} className="stroke-edge" strokeWidth="1" />)}
                    <path d={`${path} L598 150 L2 150 Z`} fill="rgba(225,29,72,.16)" />
                    <path d={path} fill="none" className="stroke-fg" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
                    {drop && <circle cx={drop.pt[0]} cy={drop.pt[1]} r="7" fill="#F5A524" className="stroke-card" strokeWidth="3" />}
                    <text x="4" y="16" fontSize="11" className="fill-mute">100%</text><text x="4" y="146" fontSize="11" className="fill-mute">0%</text>
                  </svg>
                ) : <div className="mt-3 rounded-2xl bg-tint p-4 text-sm text-mute">Retention curves are available for YouTube Shorts. For other platforms we use average watch time.</div>}
              </Card>

              <div className="grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-2.5">
                {[['Likes', sel.likes], ['Comments', sel.comments], ['Shares', sel.shares], ['Saves', sel.saves], ['Profile visits', sel.profile_visits], ['Link clicks', sel.link_clicks]].map(([l, v]) => (
                  <div key={l as string} className="rounded-[18px] border border-edge bg-card px-3.5 py-3"><div className="text-xs text-mute">{l}</div><div className="mt-1 font-display text-[22px] font-extrabold">{num(v as number | null)}</div></div>
                ))}
              </div>

              {!!sel.traffic_sources?.length && (
                <Card className="p-5"><H2 className="mb-3 text-xl">Where the views came from</H2>
                  <div className="flex flex-col gap-2.5">
                    {sel.traffic_sources.map((s, i) => (
                      <div key={s.label} className="flex items-center gap-3 text-[13px]"><span className="w-[120px] flex-none">{s.label}</span>
                        <span className="h-3 flex-1 rounded-md bg-tint"><span className={cx('block h-3 rounded-md', i === 0 ? 'bg-fg' : 'bg-mute/50')} style={{ width: s.pct + '%' }} /></span>
                        <span className="w-10 text-right font-semibold">{s.pct}%</span></div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          </div>
        )}

        {sel && (
          <div className="flex flex-wrap gap-5">
            <section className="flex min-w-0 flex-[1_1_380px] flex-col gap-3.5 rounded-[30px] bg-ink p-6 text-paper">
              <div className="flex items-center gap-2.5"><span className="grid h-9 w-9 place-items-center rounded-xl bg-cherry text-white"><Sparkles className="h-[18px] w-[18px]" /></span>
                <h2 className="font-display text-2xl font-extrabold">{a?.verdict === 'held_back' ? 'What held it back' : 'Why it got views'}</h2></div>
              {!plan.analytics ? <p className="text-sm opacity-75">AI video insights are on the Pro and Agency plans.</p>
                : loadingAi && !a ? <Spinner /> : a?.reasons.map((r, i) => (
                <div key={i} className="flex gap-3 rounded-[18px] bg-white/5 p-3.5">
                  <span className={cx('w-[22px] flex-none font-display text-sm font-extrabold', a.verdict === 'held_back' && i < 2 ? 'text-amber-light' : 'text-cherry-light')}>0{i + 1}</span>
                  <div><div className="text-sm font-semibold">{r.title}</div><div className="mt-1 text-[13px] leading-relaxed opacity-75">{r.body}</div></div>
                </div>
              ))}
            </section>
            <Card className="flex min-w-0 flex-[1.5_1_520px] flex-col gap-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2"><H2>Next video ideas <Accent>from this one</Accent></H2>
                <Button size="sm" variant="outline" loading={loadingAi} onClick={regen} disabled={!plan.analytics}>Generate more</Button></div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3">
                {(a?.ideas ?? []).map((i) => {
                  const on = !!added[sel.id + i.title];
                  return (
                    <div key={i.title} className="lift flex flex-col gap-2 rounded-[20px] border border-edge p-4">
                      <div className="flex justify-between text-[11px] font-bold uppercase tracking-wide"><span className="text-accent">{i.kind}</span><span className="text-mute">{i.platform} · {i.length_sec}s · {i.best_time}</span></div>
                      <div className="font-display text-[17px] font-bold leading-tight">{i.title}</div>
                      <div className="text-[13px] leading-snug text-mute"><strong className="text-fg">Hook:</strong> {i.hook}</div>
                      <div className="text-xs text-mute">Why: {i.why}</div>
                      <div className="mt-auto flex gap-2 pt-1.5">
                        <Button size="sm" variant={on ? 'dark' : 'primary'} className="flex-1" disabled={on} onClick={() => addIdea(i)}>{on ? 'Added to calendar' : 'Add to calendar'}</Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        )}
      </>)}
    </div>
  );
}
