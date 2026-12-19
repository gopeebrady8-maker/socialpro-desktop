/**
 * Social platform connectors: sign-in URL, token exchange, refresh, profile, the full video list, and per-video detail.
 *
 * Official APIs only, read-only scopes. Tokens never leave the server.
 * Each sync: profile → every video with its basic numbers → detailed stats for the newest videos
 * plus a rotating batch of older ones (so big accounts fill in over a few syncs without timing out).
 */
import { SUPABASE_URL } from './supabase.ts';
import { XMLParser } from 'npm:fast-xml-parser@4';

export type SocialPlatform = 'instagram' | 'facebook' | 'tiktok' | 'youtube' | 'podcast';
export const REDIRECT_URI = `${SUPABASE_URL}/functions/v1/social-callback`;
const env = (k: string) => {
  // Keys pasted into the dashboard sometimes carry line breaks, spaces or invisible characters. Keep only printable ASCII.
  const v = (Deno.env.get(k) ?? '').replace(/[^\x21-\x7E]/g, '');
  if (!v) throw new Error(`NOT_CONFIGURED: missing secret ${k}`);
  return v;
};
const GRAPH_VER = Deno.env.get('META_GRAPH_VERSION') ?? 'v21.0';
/** Safety cap so one huge account can't run forever. */
export const MAX_VIDEOS = 2000;

export interface ConnectedAccount {
  external_id: string; handle: string; account_type?: string;
  access_token: string; refresh_token?: string; expires_at?: string; scopes: string[];
}

export interface AccountProfile {
  display_name?: string | null; handle?: string | null; avatar_url?: string | null; profile_url?: string | null; bio?: string | null;
  followers?: number | null; following?: number | null; posts_count?: number | null; total_views?: number | null; total_likes?: number | null;
}

/** Basic row: every key is always present for a given platform, so bulk upserts never blank out detail columns. */
export type BasicVideo = Record<string, unknown> & { external_id: string };
export type VideoDetail = Record<string, unknown>;

const expiresIn = (sec?: number) => (sec ? new Date(Date.now() + sec * 1000).toISOString() : undefined);
const n = (v: unknown) => (v == null || v === '' ? null : Number(v));

async function getJson(url: string, init?: RequestInit) {
  const r = await fetch(url, init);
  const body = await r.json().catch(() => ({}));
  if (!r.ok || body.error) throw new Error(`PLATFORM_ERROR ${r.status}: ${JSON.stringify(body.error ?? body).slice(0, 300)}`);
  return body;
}

/** Follow Graph-style `paging.next` links until done or the cap is hit. */
async function allPages(first: string, cap = MAX_VIDEOS) {
  const out: Record<string, unknown>[] = [];
  let next: string | undefined = first;
  while (next && out.length < cap) {
    const b = await getJson(next);
    out.push(...(b.data ?? []));
    next = b.paging?.next;
  }
  return out;
}

// ============================ Instagram ============================
const IG_VER = Deno.env.get('INSTAGRAM_GRAPH_VERSION') ?? 'v27.0';
const IG_METRICS = ['views', 'reach', 'likes', 'comments', 'shares', 'saved', 'ig_reels_avg_watch_time', 'ig_reels_video_view_total_time', 'follows', 'profile_visits'];

async function igInsights(mediaId: string, token: string): Promise<Record<string, number>> {
  const read = async (metrics: string[]) => {
    const b = await getJson(`https://graph.facebook.com/${IG_VER}/${mediaId}/insights?metric=${metrics.join(',')}&access_token=${token}`);
    const out: Record<string, number> = {};
    for (const m of b.data ?? []) out[m.name] = m.values?.[0]?.value ?? m.total_value?.value ?? 0;
    return out;
  };
  try { return await read(IG_METRICS); } catch {
    const out: Record<string, number> = {};
    for (const m of IG_METRICS) { try { Object.assign(out, await read([m])); } catch { /* not available for this media */ } }
    return out;
  }
}

// ============================ YouTube helpers ============================
function isoDuration(s?: string): number | null {
  if (!s) return null;
  const m = s.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  return m ? (+(m[1] ?? 0)) * 3600 + (+(m[2] ?? 0)) * 60 + (+(m[3] ?? 0)) : null;
}
function prettySource(s: string) {
  const map: Record<string, string> = { SHORTS: 'Shorts feed', YT_SEARCH: 'Search', SUBSCRIBER: 'Subscribers', EXT_URL: 'External links', RELATED_VIDEO: 'Suggested videos', YT_CHANNEL: 'Channel page', BROWSE: 'Home / browse', PLAYLIST: 'Playlists' };
  return map[s] ?? s.toLowerCase().replace(/_/g, ' ');
}

// ============================ Providers ============================
type Acc = { external_id: string; access_token: string };
export const providers: Record<SocialPlatform, {
  authUrl: (state: string) => string;
  exchange: (code: string) => Promise<ConnectedAccount[]>;
  refresh?: (a: { access_token: string; refresh_token?: string }) => Promise<{ access_token: string; refresh_token?: string; expires_at?: string }>;
  profile: (a: Acc) => Promise<AccountProfile>;
  list: (a: Acc) => Promise<BasicVideo[]>;
  detail?: (a: Acc, v: { external_id: string; duration_sec: number | null }) => Promise<VideoDetail>;
}> = {
  // Instagram API with Unified Login (Meta's method for new apps, Nov 2026): the person logs in with Instagram or
  // Facebook, picks a business portfolio and the Instagram account(s) to share. Calls go to graph.facebook.com.
  instagram: {
    authUrl: (state) => {
      // INSTAGRAM_LOGIN_URL is the "Login URL" copied from the App Dashboard (it carries the config_id).
      const u = new URL(env('INSTAGRAM_LOGIN_URL'));
      u.searchParams.set('redirect_uri', REDIRECT_URI);
      u.searchParams.set('state', state);
      u.searchParams.set('response_type', 'code');
      if (!u.searchParams.get('client_id')) u.searchParams.set('client_id', env('META_APP_ID'));
      return u.toString();
    },
    async exchange(code) {
      const t = await getJson(`https://graph.facebook.com/${IG_VER}/oauth/access_token?${new URLSearchParams({ client_id: env('META_APP_ID'), client_secret: env('META_APP_SECRET'), redirect_uri: REDIRECT_URI, code })}`);
      const list = await allPages(`https://graph.facebook.com/${IG_VER}/me/assigned_instagram_accounts?fields=id,username,name&access_token=${t.access_token}`, 100)
        .catch(async () => (await getJson(`https://graph.facebook.com/${IG_VER}/me/assigned_instagram_accounts?access_token=${t.access_token}`)).data ?? []);
      return list.map((a) => ({
        external_id: String(a.id), handle: a.username ? '@' + a.username : String(a.name ?? 'Instagram'), account_type: 'PROFESSIONAL',
        access_token: t.access_token, expires_at: expiresIn(t.expires_in), scopes: ['instagram_basic', 'instagram_manage_insights'],
      }));
    },
    async profile(a) {
      const base = 'username,name,profile_picture_url,followers_count,follows_count,media_count';
      const me = await getJson(`https://graph.facebook.com/${IG_VER}/${a.external_id}?fields=${base},biography&access_token=${a.access_token}`)
        .catch(() => getJson(`https://graph.facebook.com/${IG_VER}/${a.external_id}?fields=${base}&access_token=${a.access_token}`));
      return {
        display_name: me.name ?? me.username, handle: '@' + me.username, avatar_url: me.profile_picture_url ?? null,
        profile_url: `https://instagram.com/${me.username}`, bio: me.biography ?? null,
        followers: n(me.followers_count), following: n(me.follows_count), posts_count: n(me.media_count),
      };
    },
    async list(a) {
      const all = await allPages(`https://graph.facebook.com/${IG_VER}/${a.external_id}/media?fields=id,caption,media_type,media_product_type,permalink,thumbnail_url,timestamp,like_count,comments_count&limit=100&access_token=${a.access_token}`);
      return all.filter((m) => m.media_type === 'VIDEO').map((m) => ({
        external_id: String(m.id), title: String(m.caption ?? '').split('\n')[0].slice(0, 120) || 'Instagram video',
        permalink: (m.permalink as string) ?? null, thumbnail_url: (m.thumbnail_url as string) ?? null, published_at: (m.timestamp as string) ?? null,
        media_type: m.media_product_type === 'REELS' ? 'reel' : 'video',
        likes: n(m.like_count), comments: n(m.comments_count),
      }));
    },
    async detail(a, v) {
      const i = await igInsights(v.external_id, a.access_token);
      return {
        views: i.views ?? null, reach: i.reach ?? null, shares: i.shares ?? null, saves: i.saved ?? null,
        follows: i.follows ?? null, profile_visits: i.profile_visits ?? null,
        ...(i.likes != null ? { likes: i.likes } : {}), ...(i.comments != null ? { comments: i.comments } : {}),
        avg_watch_sec: i.ig_reels_avg_watch_time != null ? i.ig_reels_avg_watch_time / 1000 : null,
        total_watch_sec: i.ig_reels_video_view_total_time != null ? i.ig_reels_video_view_total_time / 1000 : null,
      };
    },
  },

  facebook: {
    authUrl: (state) => `https://www.facebook.com/${GRAPH_VER}/dialog/oauth?${new URLSearchParams({
      client_id: env('FACEBOOK_APP_ID'), redirect_uri: REDIRECT_URI, state, scope: 'pages_show_list,pages_read_engagement,read_insights',
    })}`,
    async exchange(code) {
      const t = await getJson(`https://graph.facebook.com/${GRAPH_VER}/oauth/access_token?${new URLSearchParams({ client_id: env('FACEBOOK_APP_ID'), client_secret: env('FACEBOOK_APP_SECRET'), redirect_uri: REDIRECT_URI, code })}`);
      const long = await getJson(`https://graph.facebook.com/${GRAPH_VER}/oauth/access_token?${new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: env('FACEBOOK_APP_ID'), client_secret: env('FACEBOOK_APP_SECRET'), fb_exchange_token: t.access_token })}`);
      const pages = await allPages(`https://graph.facebook.com/${GRAPH_VER}/me/accounts?fields=id,name,access_token&limit=100&access_token=${long.access_token}`, 200);
      // Page tokens from a long-lived user token don't expire.
      return pages.map((p) => ({
        external_id: String(p.id), handle: String(p.name), account_type: 'PAGE', access_token: String(p.access_token), scopes: ['pages_read_engagement', 'read_insights'],
      }));
    },
    async profile(a) {
      const p = await getJson(`https://graph.facebook.com/${GRAPH_VER}/${a.external_id}?fields=name,link,picture.type(large){url},followers_count,fan_count,about&access_token=${a.access_token}`);
      return { display_name: p.name, handle: p.name, avatar_url: p.picture?.data?.url ?? null, profile_url: p.link ?? null, bio: p.about ?? null, followers: n(p.followers_count ?? p.fan_count) };
    },
    async list(a) {
      const fields = 'id,title,description,permalink_url,picture,created_time,length';
      const vids = await allPages(`https://graph.facebook.com/${GRAPH_VER}/${a.external_id}/videos?fields=${fields}&limit=100&access_token=${a.access_token}`);
      const reels = await allPages(`https://graph.facebook.com/${GRAPH_VER}/${a.external_id}/video_reels?fields=${fields}&limit=100&access_token=${a.access_token}`).catch(() => []);
      const seen = new Set<string>();
      return [...reels.map((r) => ({ ...r, _reel: true })), ...vids].filter((v) => !seen.has(String(v.id)) && seen.add(String(v.id))).map((v) => ({
        external_id: String(v.id), title: (v.title as string) || String(v.description ?? '').slice(0, 120) || 'Facebook video',
        permalink: v.permalink_url ? `https://www.facebook.com${v.permalink_url}` : null, thumbnail_url: (v.picture as string) ?? null,
        duration_sec: n(v.length), published_at: (v.created_time as string) ?? null, media_type: v._reel ? 'reel' : 'video',
      }));
    },
    async detail(a, v) {
      const b = await getJson(`https://graph.facebook.com/${GRAPH_VER}/${v.external_id}/video_insights?metric=total_video_views,total_video_impressions_unique,total_video_avg_time_watched,total_video_view_total_time&access_token=${a.access_token}`);
      const ins: Record<string, number> = {};
      for (const m of b.data ?? []) ins[m.name] = m.values?.[0]?.value ?? 0;
      const avg = ins.total_video_avg_time_watched != null ? ins.total_video_avg_time_watched / 1000 : null;
      return {
        views: ins.total_video_views ?? null, reach: ins.total_video_impressions_unique ?? null, avg_watch_sec: avg,
        avg_watch_pct: avg && v.duration_sec ? Math.min(100, (avg / v.duration_sec) * 100) : null,
        total_watch_sec: ins.total_video_view_total_time != null ? ins.total_video_view_total_time / 1000 : null,
      };
    },
  },

  tiktok: {
    authUrl: (state) => `https://www.tiktok.com/v2/auth/authorize/?${new URLSearchParams({
      client_key: env('TIKTOK_CLIENT_KEY'), scope: 'user.info.basic,user.info.profile,user.info.stats,video.list', response_type: 'code', redirect_uri: REDIRECT_URI, state,
      // Always show TikTok's approve page (with "Switch account"), so a second account can be added.
      disable_auto_auth: '1',
    })}`,
    async exchange(code) {
      const t = await getJson('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_key: env('TIKTOK_CLIENT_KEY'), client_secret: env('TIKTOK_CLIENT_SECRET'), code, grant_type: 'authorization_code', redirect_uri: REDIRECT_URI }),
      });
      const me = await getJson('https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name', { headers: { Authorization: `Bearer ${t.access_token}` } });
      return [{ external_id: t.open_id, handle: me.data?.user?.display_name ?? 'TikTok', access_token: t.access_token, refresh_token: t.refresh_token, expires_at: expiresIn(t.expires_in), scopes: String(t.scope ?? '').split(',') }];
    },
    async refresh(a) {
      const t = await getJson('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_key: env('TIKTOK_CLIENT_KEY'), client_secret: env('TIKTOK_CLIENT_SECRET'), grant_type: 'refresh_token', refresh_token: a.refresh_token ?? '' }),
      });
      return { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: expiresIn(t.expires_in) };
    },
    async profile(a) {
      const f = 'open_id,display_name,avatar_url,bio_description,profile_deep_link,username,follower_count,following_count,likes_count,video_count';
      const b = await getJson(`https://open.tiktokapis.com/v2/user/info/?fields=${f}`, { headers: { Authorization: `Bearer ${a.access_token}` } });
      const u = b.data?.user ?? {};
      return {
        display_name: u.display_name ?? null, handle: u.username ? '@' + u.username : u.display_name ?? null, avatar_url: u.avatar_url ?? null,
        profile_url: u.profile_deep_link ?? null, bio: u.bio_description ?? null,
        followers: n(u.follower_count), following: n(u.following_count), total_likes: n(u.likes_count), posts_count: n(u.video_count),
      };
    },
    async list(a) {
      // TikTok shares totals (views, likes, comments, shares) for every video, but no watch time or retention.
      const fields = 'id,title,video_description,duration,cover_image_url,share_url,create_time,view_count,like_count,comment_count,share_count';
      const out: BasicVideo[] = [];
      let cursor: number | undefined; let more = true;
      while (more && out.length < MAX_VIDEOS) {
        const b = await getJson(`https://open.tiktokapis.com/v2/video/list/?fields=${fields}`, {
          method: 'POST', headers: { Authorization: `Bearer ${a.access_token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(cursor ? { max_count: 20, cursor } : { max_count: 20 }),
        });
        for (const v of b.data?.videos ?? []) out.push({
          external_id: String(v.id), title: v.title || String(v.video_description ?? '').slice(0, 120) || 'TikTok video',
          permalink: v.share_url ?? null, thumbnail_url: v.cover_image_url ?? null, duration_sec: n(v.duration),
          published_at: v.create_time ? new Date(v.create_time * 1000).toISOString() : null, media_type: 'video',
          views: n(v.view_count), likes: n(v.like_count), comments: n(v.comment_count), shares: n(v.share_count),
        });
        more = !!b.data?.has_more; cursor = b.data?.cursor;
      }
      return out;
    },
  },

  youtube: {
    authUrl: (state) => `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: env('GOOGLE_OAUTH_CLIENT_ID'), redirect_uri: REDIRECT_URI, response_type: 'code', access_type: 'offline', prompt: 'select_account consent', state,
      scope: 'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly',
    })}`,
    async exchange(code) {
      const t = await getJson('https://oauth2.googleapis.com/token', {
        method: 'POST', body: new URLSearchParams({ code, client_id: env('GOOGLE_OAUTH_CLIENT_ID'), client_secret: env('GOOGLE_OAUTH_CLIENT_SECRET'), redirect_uri: REDIRECT_URI, grant_type: 'authorization_code' }),
      });
      const ch = await getJson('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { Authorization: `Bearer ${t.access_token}` } });
      const c = ch.items?.[0];
      if (!c) throw new Error('PLATFORM_ERROR: this Google account has no YouTube channel');
      return [{ external_id: c.id, handle: c.snippet.title, access_token: t.access_token, refresh_token: t.refresh_token, expires_at: expiresIn(t.expires_in), scopes: String(t.scope).split(' ') }];
    },
    async refresh(a) {
      const t = await getJson('https://oauth2.googleapis.com/token', {
        method: 'POST', body: new URLSearchParams({ client_id: env('GOOGLE_OAUTH_CLIENT_ID'), client_secret: env('GOOGLE_OAUTH_CLIENT_SECRET'), refresh_token: a.refresh_token ?? '', grant_type: 'refresh_token' }),
      });
      return { access_token: t.access_token, refresh_token: a.refresh_token, expires_at: expiresIn(t.expires_in) };
    },
    async profile(a) {
      const ch = await getJson('https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true', { headers: { Authorization: `Bearer ${a.access_token}` } });
      const c = ch.items?.[0] ?? {};
      return {
        display_name: c.snippet?.title ?? null, handle: c.snippet?.customUrl ?? c.snippet?.title ?? null,
        avatar_url: c.snippet?.thumbnails?.high?.url ?? c.snippet?.thumbnails?.default?.url ?? null,
        profile_url: c.snippet?.customUrl ? `https://youtube.com/${c.snippet.customUrl}` : `https://youtube.com/channel/${c.id}`,
        bio: c.snippet?.description || null,
        followers: c.statistics?.hiddenSubscriberCount ? null : n(c.statistics?.subscriberCount),
        posts_count: n(c.statistics?.videoCount), total_views: n(c.statistics?.viewCount),
      };
    },
    async list(a) {
      const H = { headers: { Authorization: `Bearer ${a.access_token}` } };
      const ch = await getJson('https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true', H);
      const uploads = ch.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
      if (!uploads) return [];
      const ids: string[] = [];
      let page: string | undefined = '';
      while (page !== undefined && ids.length < MAX_VIDEOS) {
        const pl = await getJson(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${uploads}${page ? `&pageToken=${page}` : ''}`, H);
        ids.push(...(pl.items ?? []).map((i: { contentDetails: { videoId: string } }) => i.contentDetails.videoId));
        page = pl.nextPageToken;
      }
      const out: BasicVideo[] = [];
      for (let i = 0; i < ids.length; i += 50) {
        const vs = await getJson(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${ids.slice(i, i + 50).join(',')}`, H);
        for (const v of vs.items ?? []) {
          const dur = isoDuration(v.contentDetails?.duration);
          const short = dur != null && dur <= 180;
          out.push({
            external_id: v.id, title: v.snippet?.title ?? 'YouTube video',
            permalink: short ? `https://youtube.com/shorts/${v.id}` : `https://youtube.com/watch?v=${v.id}`,
            thumbnail_url: v.snippet?.thumbnails?.high?.url ?? v.snippet?.thumbnails?.default?.url ?? null,
            duration_sec: dur, published_at: v.snippet?.publishedAt ?? null, media_type: short ? 'short' : 'video',
            views: n(v.statistics?.viewCount), likes: n(v.statistics?.likeCount), comments: n(v.statistics?.commentCount),
          });
        }
      }
      return out;
    },
    async detail(a, v) {
      const H = { headers: { Authorization: `Bearer ${a.access_token}` } };
      const today = new Date().toISOString().slice(0, 10);
      const report = (q: Record<string, string>) => getJson(`https://youtubeanalytics.googleapis.com/v2/reports?${new URLSearchParams({ ids: 'channel==MINE', startDate: '2005-01-01', endDate: today, filters: `video==${v.external_id}`, ...q })}`, H).catch(() => null);
      const totals = await report({ metrics: 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,shares,subscribersGained' });
      const row = totals?.rows?.[0] ?? [];
      const ret = await report({ metrics: 'audienceWatchRatio', dimensions: 'elapsedVideoTimeRatio' });
      const src = await report({ metrics: 'views', dimensions: 'insightTrafficSourceType' });
      const srcTotal = (src?.rows ?? []).reduce((s: number, r: [string, number]) => s + r[1], 0) || 1;
      return {
        ...(row[0] != null ? { views: row[0] } : {}),
        total_watch_sec: row[1] != null ? row[1] * 60 : null, avg_watch_sec: row[2] ?? null, avg_watch_pct: row[3] ?? null,
        shares: row[4] ?? null, follows: row[5] ?? null,
        retention: ret?.rows?.length ? ret.rows.map((r: [number, number]) => ({ t: r[0], pct: Math.round(r[1] * 100) })) : null,
        traffic_sources: src?.rows?.length ? src.rows.sort((x: [string, number], y: [string, number]) => y[1] - x[1]).slice(0, 5)
          .map((r: [string, number]) => ({ label: prettySource(r[0]), pct: Math.round((r[1] / srcTotal) * 100) })) : null,
      };
    },
  },

  // Podcasts: any public RSS feed (Spotify for Creators, Apple, Anchor, Buzzsprout, Podbean…). No login needed;
  // RSS shares episodes but not play counts, so stats stay blank and you can add results by hand.
  podcast: {
    authUrl: () => { throw new Error('BAD_INPUT: podcasts connect with their RSS link'); },
    exchange: async () => [],
    async profile(a) { return (await readFeed(a.external_id)).profile; },
    async list(a) { return (await readFeed(a.external_id)).episodes; },
  },
};

// ============================ Podcast RSS ============================
/** Only public https feeds on normal hostnames (no IP addresses or local names), 15 s, 15 MB max. */
export function checkFeedUrl(raw: string): string {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { throw new Error('BAD_INPUT: that is not a valid link'); }
  if (u.protocol !== 'https:') throw new Error('BAD_INPUT: the RSS link must start with https://');
  const h = u.hostname.toLowerCase();
  if (/^[\d.]+$/.test(h) || h.includes(':') || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || !h.includes('.')) {
    throw new Error('BAD_INPUT: that RSS link is not allowed');
  }
  return u.toString();
}

const feedCache = new Map<string, Promise<{ profile: AccountProfile; episodes: BasicVideo[] }>>();
function readFeed(url: string) {
  if (!feedCache.has(url)) feedCache.set(url, fetchFeed(url).finally(() => setTimeout(() => feedCache.delete(url), 60_000)));
  return feedCache.get(url)!;
}

const txt = (v: unknown): string | null => {
  if (v == null) return null;
  if (typeof v === 'object') return txt((v as Record<string, unknown>)['#text'] ?? null);
  return String(v).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || null;
};
function hms(v: unknown): number | null {
  const s = txt(v); if (!s) return null;
  if (/^\d+$/.test(s)) return Number(s);
  const parts = s.split(':').map(Number); if (parts.some(isNaN)) return null;
  return parts.reduce((t, x) => t * 60 + x, 0);
}

async function fetchFeed(url: string) {
  const r = await fetch(checkFeedUrl(url), { headers: { 'User-Agent': 'SocialPro/1.0 (+https://socialpro.pages.dev)' }, signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`PLATFORM_ERROR ${r.status}: the podcast feed could not be loaded`);
  const xml = await r.text();
  if (xml.length > 15_000_000) throw new Error('PLATFORM_ERROR: that feed is too large');
  const doc = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', processEntities: true }).parse(xml);
  const ch = doc?.rss?.channel;
  if (!ch) throw new Error('PLATFORM_ERROR: that link is not a podcast RSS feed');
  const items: Record<string, unknown>[] = Array.isArray(ch.item) ? ch.item : ch.item ? [ch.item] : [];
  const cover = (ch['itunes:image'] as Record<string, string>)?.['@href'] ?? (ch.image as Record<string, string>)?.url ?? null;
  const profile: AccountProfile = {
    display_name: txt(ch.title), handle: txt(ch.title), avatar_url: cover, profile_url: txt(ch.link), bio: txt(ch.description)?.slice(0, 500) ?? null,
    posts_count: items.length,
  };
  const episodes: BasicVideo[] = items.slice(0, MAX_VIDEOS).map((it, i) => {
    const guid = txt(it.guid) ?? txt(it.link) ?? (it.enclosure as Record<string, string>)?.['@url'] ?? `${url}#${i}`;
    const date = txt(it.pubDate);
    return {
      external_id: `${url}::${guid}`.slice(0, 900), title: txt(it.title) ?? 'Episode',
      permalink: txt(it.link) ?? (it.enclosure as Record<string, string>)?.['@url'] ?? null,
      thumbnail_url: (it['itunes:image'] as Record<string, string>)?.['@href'] ?? cover,
      duration_sec: hms(it['itunes:duration']), published_at: date && !isNaN(Date.parse(date)) ? new Date(date).toISOString() : null,
      media_type: 'episode',
    };
  });
  return { profile, episodes };
}
