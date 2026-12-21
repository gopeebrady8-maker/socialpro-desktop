import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Lock, Play, RefreshCw, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSetupStatus } from '@/lib/setup';
import { formatDistanceToNow, format } from 'date-fns';
import type { Post, SocialAccount, Video, VideoAnalysis } from '@shared/types';
import { PLATFORMS, type Platform } from '@shared/platforms';
import { useApp } from '@/context/app';
import { useTable } from '@/lib/store';
import { ai, ApiError, callFn } from '@/lib/api';
import { onDeepLink, openExternal } from '@/lib/desktop';
import { DEMO_MODE } from '@/lib/env';
import { Accent, Button, Card, cx, Empty, Field, H2, Input, Modal, num, Pill, PlatformBadge, Segmented, Spinner } from './ui';

/** Shown on "Add another" once one account of that platform is connected. */
const ANOTHER_HINT: Partial<Record<Platform, string>> = {
  tiktok: 'Personal and business both work. On the TikTok page, tap Switch account and log in with the other one.',
  instagram: 'When Meta asks, tick every Instagram account you want (each needs to be Business or Creator).',
  youtube: 'Pick the other Google account or brand channel when Google asks.',
  podcast: 'Paste another show’s RSS link.',
};
// Facebook Pages need their own Meta keys (FACEBOOK_APP_ID/SECRET); add 'facebook' back here once those are set.
const CONNECTABLE: Platform[] = ['instagram', 'tiktok', 'youtube', 'podcast'];

/** What happens when you press Connect, in plain steps. */
const GUIDE: Partial<Record<Platform, { steps: string[]; need?: string; button: string }>> = {
  instagram: {
    steps: ['Log in with your Instagram or Facebook account.', 'Pick your business (for example “Bt Design”) and tick every Instagram account you want in SocialPro.', 'Tap Continue, then come back here. Your Reels and stats load in about a minute.'],
    need: 'Instagram only shares stats for Business or Creator accounts. To switch: Instagram app → Settings → Account type and tools → Switch to professional account. It’s free and your profile looks the same.',
    button: 'Continue to Instagram',
  },
  tiktok: {
    steps: ['Log in to TikTok. Using a different account? Tap “Switch account” on TikTok’s page.', 'Tap Authorize.', 'Come back here. Your videos and stats load in about a minute.'],
    button: 'Continue to TikTok',
  },
  youtube: {
    steps: ['Choose the Google account that owns your channel (or pick the brand channel).', 'Tick both boxes so SocialPro can see your videos and their stats, then tap Continue.', 'Come back here. Your videos load in about a minute.'],
    button: 'Continue to YouTube',
  },
};

const SETUP_HINT: Partial<Record<Platform, string>> = {
  podcast: 'Paste your podcast’s RSS link. Episodes load straight away; RSS doesn’t include play counts.',
};

export function ConnectedAccounts() {
  const { brand, toast, user } = useApp();
  const navTo = useNavigate();
  const accounts = useTable<SocialAccount>('social_accounts', brand?.id);
  const { status: setup } = useSetupStatus();
  const ready = (p: Platform) => p === 'podcast' || !setup || setup.platforms[p] !== false;
  const [guide, setGuide] = useState<Platform | null>(null);
  const [waiting, setWaiting] = useState<{ platform: Platform; url: string } | null>(null);
  const waitTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const countOf = (p: Platform) => accounts.rows.filter((a) => a.platform === p && a.status === 'connected').length;
  const before = useRef(0);

  // While waiting, watch for the new account to appear, then celebrate and stop.
  useEffect(() => {
    if (!waiting) return;
    if (countOf(waiting.platform) > before.current) {
      toast(`${PLATFORMS[waiting.platform].label} connected. Loading your videos…`);
      setWaiting(null);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accounts.rows, waiting]);
  useEffect(() => () => { if (waitTimer.current) clearInterval(waitTimer.current); }, []);
  const [busy, setBusy] = useState<string | null>(null);
  const [badImg, setBadImg] = useState<Record<string, boolean>>({});
  const [rssOpen, setRssOpen] = useState(false);
  const [rss, setRss] = useState('');

  useEffect(() => {
    let off = () => {};
    void onDeepLink((url) => { if (url.startsWith('socialpro://connected')) { void accounts.refresh(); toast('Account connected. Loading your videos…'); } }).then((f) => (off = f));
    return () => off();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connect = (platform: Platform) => {
    if (!brand) return;
    if (platform === 'podcast' && !DEMO_MODE) { setRssOpen(true); return; }
    if (!ready(platform)) { if (user?.isAdmin) navTo('/admin'); return; }
    setGuide(platform);
  };

  const go = async (platform: Platform) => {
    if (!brand) return;
    setGuide(null);
    setBusy(platform);
    try {
      if (DEMO_MODE) {
        await accounts.insert({ platform, external_id: platform, handle: `@${brand.name.toLowerCase().replace(/[^a-z]/g, '')}`, account_type: null, status: 'connected', last_synced_at: new Date().toISOString(), last_error: null });
        toast(`${PLATFORMS[platform].label} connected (demo)`);
      } else {
        const { url } = await callFn<{ url: string }>('social-connect', { brand_id: brand.id, platform });
        before.current = countOf(platform);
        await openExternal(url);
        setWaiting({ platform, url });
        // Check every few seconds for 4 minutes, in case "Back to SocialPro" isn't tapped.
        if (waitTimer.current) clearInterval(waitTimer.current);
        let n = 0;
        waitTimer.current = setInterval(() => {
          void accounts.refresh();
          if (++n > 60) {
            clearInterval(waitTimer.current!); waitTimer.current = null;
            setWaiting((w) => {
              if (w) toast(`Didn’t see ${PLATFORMS[w.platform].label} connect. If you closed the page early, press Connect again.`, 'error');
              return null;
            });
          }
        }, 4000);
      }
    } catch (e) { toast(friendly((e as ApiError).message, platform, !!user?.isAdmin), 'error'); }
    setBusy(null);
  };

  const addPodcast = async () => {
    if (!brand) return;
    setBusy('podcast');
    try {
      const r = await callFn<{ episodes: number }>('social-connect', { brand_id: brand.id, platform: 'podcast', feed_url: rss.trim() });
      await accounts.refresh();
      toast(`Podcast connected · ${r.episodes} episode${r.episodes === 1 ? '' : 's'} loaded`);
      setRssOpen(false); setRss('');
    } catch (e) { toast((e as ApiError).message, 'error'); }
    setBusy(null);
  };

  const disconnect = async (acc: SocialAccount) => {
    if (!window.confirm(`Disconnect ${acc.display_name ?? acc.handle ?? PLATFORMS[acc.platform].label}? Its videos are removed from SocialPro (nothing changes on ${PLATFORMS[acc.platform].label}).`)) return;
    await accounts.remove(acc.id);
    toast('Disconnected');
  };

  return (
    <Card className="p-5">
      <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
        <H2 className="text-xl">Connected accounts</H2>
        <span className="text-xs text-mute">Read-only: SocialPro can read your stats but never posts or deletes. Instagram needs a Business or Creator account.</span>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3">
        {CONNECTABLE.flatMap((p) => {
          const accs = accounts.rows.filter((a) => a.platform === p && a.status !== 'revoked');
          const cards = accs.map((acc) => (
            <div key={acc.id} className="flex flex-col gap-3 rounded-[18px] border border-edge p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="relative flex-none">
                  {acc.avatar_url && !badImg[acc.id] ? <img src={acc.avatar_url} alt="" className="h-10 w-10 rounded-xl object-cover" referrerPolicy="no-referrer" onError={() => setBadImg((m) => ({ ...m, [acc.id]: true }))} /> : <PlatformBadge platform={p} size="md" />}
                  {acc.avatar_url && !badImg[acc.id] && <span className="absolute -bottom-1 -right-1"><PlatformBadge platform={p} /></span>}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{acc.display_name ?? acc.handle ?? PLATFORMS[p].label}</div>
                  <div className="truncate text-xs text-mute">
                    {acc.status === 'connected' ? `${acc.handle && acc.handle !== acc.display_name ? acc.handle + ' · ' : ''}synced ${acc.last_synced_at ? formatDistanceToNow(new Date(acc.last_synced_at)) + ' ago' : 'now…'}` : acc.status === 'expired' ? 'Reconnect needed' : 'Sync problem: try Refresh stats'}
                  </div>
                </div>
              </div>
              {(acc.followers != null || acc.posts_count != null || acc.total_views != null || acc.total_likes != null) && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  {acc.followers != null && <span><b className="text-sm">{num(acc.followers)}</b> <span className="text-mute">{p === 'youtube' ? 'subscribers' : 'followers'}</span></span>}
                  {acc.posts_count != null && <span><b className="text-sm">{num(acc.posts_count)}</b> <span className="text-mute">{p === 'podcast' ? 'episodes' : 'posts'}</span></span>}
                  {acc.total_views != null && <span><b className="text-sm">{num(acc.total_views)}</b> <span className="text-mute">views</span></span>}
                  {acc.total_likes != null && <span><b className="text-sm">{num(acc.total_likes)}</b> <span className="text-mute">likes</span></span>}
                </div>
              )}
              <div className="mt-auto flex gap-2">
                {acc.status === 'connected' || p === 'podcast'
                  ? <Button size="sm" variant="outline" className="flex-1" onClick={() => disconnect(acc)}>Disconnect</Button>
                  : <Button size="sm" variant="primary" className="flex-1" loading={busy === p} onClick={() => connect(p)}>Reconnect</Button>}
                {acc.profile_url && <Button size="sm" variant="ghost" aria-label="Open profile" icon={<ExternalLink className="h-3.5 w-3.5" />} onClick={() => openExternal(acc.profile_url!)} />}
              </div>
            </div>
          ));
          const add = (
            <div key={p + '-add'} className={cx('flex flex-col gap-3 rounded-[18px] border border-edge p-3.5', 'bg-tint')}>
              <div className="flex min-w-0 items-center gap-3">
                <PlatformBadge platform={p} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{PLATFORMS[p].label}</div>
                  <div className="line-clamp-3 text-xs text-mute">{accs.length ? (ANOTHER_HINT[p] ?? 'Connect another account') : SETUP_HINT[p] ?? 'Connect to load all your videos and stats'}</div>
                </div>
              </div>
              {waiting?.platform === p ? (
                <div className="mt-auto flex flex-col gap-2 rounded-xl bg-card p-2.5 text-xs" aria-live="polite">
                  <span className="flex items-center gap-2 font-semibold"><Spinner />Finish in your browser…</span>
                  <span className="text-mute">We’ll show your account here as soon as you’re done.</span>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => openExternal(waiting.url)}>Open again</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setWaiting(null); if (waitTimer.current) clearInterval(waitTimer.current); }}>Cancel</Button>
                  </div>
                </div>
              ) : !ready(p) ? (
                user?.isAdmin
                  ? <Button size="sm" variant="outline" className="mt-auto w-full" icon={<Lock className="h-3.5 w-3.5" />} onClick={() => navTo('/admin')}>Set up keys first</Button>
                  : <Button size="sm" variant="outline" className="mt-auto w-full" disabled>Coming soon</Button>
              ) : (
                <Button size="sm" variant={accs.length ? 'outline' : 'primary'} className="mt-auto w-full" loading={busy === p} onClick={() => connect(p)}>{accs.length ? 'Add another' : p === 'podcast' ? 'Add podcast' : 'Connect'}</Button>
              )}
            </div>
          );
          return [...cards, add];
        })}
      </div>

      <Modal open={!!guide} onClose={() => setGuide(null)} title={guide ? `Connect ${PLATFORMS[guide].label}` : ''}>
        {guide && GUIDE[guide] && (
          <div className="flex flex-col gap-4">
            <ol className="flex flex-col gap-3">
              {GUIDE[guide]!.steps.map((step, i) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed">
                  <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-cherry text-xs font-bold text-white">{i + 1}</span>{step}
                </li>
              ))}
            </ol>
            {GUIDE[guide]!.need && <p className="rounded-xl bg-amber/15 p-3 text-xs leading-relaxed text-ink">{GUIDE[guide]!.need}</p>}
            <p className="flex items-start gap-2 text-xs leading-relaxed text-mute"><Lock className="mt-0.5 h-3.5 w-3.5 flex-none" /><span>SocialPro can only <b className="text-fg">read</b> your stats. It can’t post, delete, comment or message, and you can disconnect any time.</span></p>
            <div className="flex justify-end gap-2">
              <Button onClick={() => setGuide(null)}>Cancel</Button>
              <Button variant="primary" loading={busy === guide} onClick={() => go(guide)}>{GUIDE[guide]!.button}</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={rssOpen} onClose={() => setRssOpen(false)} title="Add your podcast">
        <form className="flex flex-col gap-3.5" onSubmit={(e) => { e.preventDefault(); if (rss.trim()) void addPodcast(); }}>
          <Field label="RSS feed link"><Input autoFocus inputMode="url" placeholder="https://anchor.fm/s/…/podcast/rss" value={rss} onChange={(e) => setRss(e.target.value)} /></Field>
          <p className="text-xs leading-relaxed text-mute">Where to find it: Spotify for Creators → Settings → Availability → RSS feed. Apple Podcasts Connect, Buzzsprout, Podbean and others show it in their settings too.</p>
          <div className="flex justify-end gap-2"><Button type="button" onClick={() => setRssOpen(false)}>Cancel</Button><Button type="submit" variant="primary" loading={busy === 'podcast'} disabled={!rss.trim().startsWith('https://')}>Add podcast</Button></div>
        </form>
      </Modal>
    </Card>
  );
}

/** Turn server errors into a next step the person can act on. */
function friendly(msg: string, p: Platform, isAdmin = false) {
  const name = PLATFORMS[p].label;
  if (/NOT_CONFIGURED|missing secret/i.test(msg)) return isAdmin ? `${name} needs its keys fixed. Open Admin → Setup check.` : `${name} isn’t available yet. Please try again later.`;
  if (/DISABLED/i.test(msg)) return 'Connecting accounts is paused right now. Please try again later.';
  if (/FORBIDDEN|owners and editors/i.test(msg)) return 'Only the brand’s owner or an editor can connect accounts.';
  if (/offline|Failed to fetch|NetworkError/i.test(msg)) return 'You’re offline. Check your internet and try again.';
  return `Couldn’t start connecting ${name}. Please try again.`;
}

const RANGES = [{ value: 'all', label: 'All time' }, { value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: '365', label: '12 months' }] as const;
const PAGE = 60;
const dur = (sec: number) => { const t = Math.round(sec); const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = String(t % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };

export function VideoInsights({ compactHeader }: { compactHeader?: boolean }) {
  const { brand, toast, plan } = useApp();
  const videos = useTable<Video>('videos', brand?.id, { orderBy: 'views', ascending: false });
  const accs = useTable<SocialAccount>('social_accounts', brand?.id);
  // Videos arrive in the background after an account connects or syncs: reload the list whenever an account finishes a sync.
  const syncKey = accs.rows.map((x) => `${x.id}:${x.last_synced_at ?? ''}`).sort().join('|');
  const firstKey = useRef(syncKey);
  useEffect(() => { if (syncKey !== firstKey.current) { firstKey.current = syncKey; void videos.refresh(); } }, [syncKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // Coming back to the app (e.g. after connecting in the browser): fetch fresh numbers.
  useEffect(() => {
    let last = 0;
    const on = () => { if (Date.now() - last < 10_000) return; last = Date.now(); void accs.refresh(); void videos.refresh(); };
    window.addEventListener('focus', on);
    return () => window.removeEventListener('focus', on);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const posts = useTable<Post>('posts', brand?.id);
  const [range, setRange] = useState<(typeof RANGES)[number]['value']>('all');
  const [plat, setPlat] = useState<Platform | 'all'>('all');
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [sort, setSort] = useState<'views' | 'newest'>('views');
  const [selId, setSelId] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Record<string, VideoAnalysis>>({});
  const [loadingAi, setLoadingAi] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [added, setAdded] = useState<Record<string, boolean>>({});

  const platformsHere = useMemo(() => [...new Set(videos.rows.map((v) => v.platform))], [videos.rows]);
  const list = useMemo(() => {
    const from = range === 'all' ? 0 : Date.now() - Number(range) * 86400000;
    const needle = q.trim().toLowerCase();
    const out = videos.rows.filter((v) => (range === 'all' || !v.published_at || new Date(v.published_at).getTime() >= from)
      && (plat === 'all' || v.platform === plat) && (!needle || (v.title ?? '').toLowerCase().includes(needle)));
    return sort === 'newest' ? [...out].sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? '')) : out;
  }, [videos.rows, range, plat, q, sort]);
  useEffect(() => setShown(PAGE), [range, plat, q, sort]);
  const totals = useMemo(() => list.reduce((t, v) => ({ views: t.views + (v.views ?? 0), likes: t.likes + (v.likes ?? 0), comments: t.comments + (v.comments ?? 0) }), { views: 0, likes: 0, comments: 0 }), [list]);
  const sel = list.find((v) => v.id === selId) ?? list[0];
  const a = sel ? analysis[sel.id] ?? sel.ai_analysis : null;

  useEffect(() => {
    if (!sel || a || !plan.analytics || sel.platform === 'podcast') return;
    setLoadingAi(true);
    ai<VideoAnalysis>('video_insights', brand!.id, { video_id: sel.id })
      .then((r) => setAnalysis((m) => ({ ...m, [sel.id]: r })))
      .catch((e) => toast((e as Error).message, 'error'))
      .finally(() => setLoadingAi(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel?.id]);

  const sync = async () => {
    setSyncing(true);
    try {
      const r = await callFn<{ results: { synced: number; error?: string }[] }>('social-sync', { brand_id: brand!.id });
      await videos.refresh();
      const n = (r.results ?? []).reduce((t, x) => t + (x.synced ?? 0), 0);
      const bad = (r.results ?? []).filter((x) => x.error).length;
      toast(bad ? `Updated ${n} videos · ${bad} account${bad > 1 ? 's' : ''} need attention` : `Updated ${n} videos`, bad ? 'error' : undefined);
    }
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
      <ConnectedAccounts />
      <div className="flex flex-wrap items-center gap-3">
        <Segmented value={range} options={[...RANGES]} onChange={setRange} />
        <Button size="sm" variant="outline" icon={<RefreshCw className={cx('h-3.5 w-3.5', syncing && 'animate-spin')} />} onClick={sync} loading={syncing}>Refresh stats</Button>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your videos…" aria-label="Search your videos" className="min-h-9 min-w-[200px] flex-1 rounded-full border border-edge bg-card px-4 text-sm focus:outline-none focus:ring-2 focus:ring-cherry/40" />
      </div>
      {platformsHere.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <Pill active={plat === 'all'} onClick={() => setPlat('all')}>All platforms</Pill>
          {platformsHere.map((p) => <Pill key={p} active={plat === p} onClick={() => setPlat(p)}>{PLATFORMS[p].label}</Pill>)}
        </div>
      )}

      {videos.loading ? <Spinner /> : !list.length ? (
        <Empty>No videos here yet. Connect an account above and your videos load in automatically.</Empty>
      ) : (<>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-sm"><b>{num(list.length)}</b> <span className="text-mute">{list.length === 1 ? 'video' : 'videos'} · {num(totals.views)} views · {num(totals.likes)} likes · {num(totals.comments)} comments</span></div>
          <Segmented value={sort} options={[{ value: 'views', label: 'Most viewed' }, { value: 'newest', label: 'Newest' }]} onChange={setSort} />
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3" role="listbox" aria-label="Your videos">
          {list.slice(0, shown).map((v, i) => (
            <button key={v.id} role="option" aria-selected={v.id === sel?.id} type="button" onClick={() => setSelId(v.id)}
              className={cx('lift flex items-center gap-3 rounded-[20px] bg-card p-2.5 text-left', v.id === sel?.id ? 'border-2 border-fg' : 'border border-edge')}>
              <span className={cx('grid flex-none place-items-center rounded-[10px] bg-[linear-gradient(160deg,#2B2D31,#0F1012_55%,#BE123C)] bg-cover bg-center', v.platform === 'podcast' ? 'h-14 w-14' : 'h-[72px] w-11')} style={v.thumbnail_url ? { backgroundImage: `url(${v.thumbnail_url})` } : undefined}>
                <Play className="h-3.5 w-3.5 fill-white text-white drop-shadow" /></span>
              <span className="min-w-0"><span className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: PLATFORMS[v.platform].color }}>{PLATFORMS[v.platform].label}{v.media_type && v.media_type !== 'video' && <span className="font-semibold capitalize text-mute">· {v.media_type}</span>}</span>
                <span className="line-clamp-2 text-[13px] font-semibold leading-snug">{v.title}</span>
                <span className="mt-1 block text-xs text-mute">{v.views != null ? `${num(v.views)} views` : v.published_at ? format(new Date(v.published_at), 'd MMM yyyy') : ''}{sort === 'views' && v.views != null ? ` · #${i + 1}` : ''}</span></span>
            </button>
          ))}
        </div>
        {list.length > shown && <div className="flex justify-center"><Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>Show more ({num(list.length - shown)} left)</Button></div>}

        {sel && (
          <div className="flex flex-wrap gap-5">
            <section className="lift relative flex aspect-[9/16] max-h-[560px] min-w-[260px] flex-[0_1_300px] flex-col justify-between overflow-hidden rounded-[30px] bg-[linear-gradient(160deg,#2B2D31,#0F1012_55%,#BE123C)] bg-cover bg-center p-5 text-white"
              style={sel.thumbnail_url ? { backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.35),transparent 40%,rgba(0,0,0,.6)),url(${sel.thumbnail_url})` } : undefined}>
              <div className="flex justify-between text-xs font-semibold"><span className="rounded-full bg-black/35 px-2.5 py-1">{PLATFORMS[sel.platform].label}</span>{sel.duration_sec && <span className="rounded-full bg-black/35 px-2.5 py-1">{dur(sel.duration_sec)}</span>}</div>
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
