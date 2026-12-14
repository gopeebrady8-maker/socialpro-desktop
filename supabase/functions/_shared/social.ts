/**
 * Social platform connectors: sign-in URL, token exchange, refresh, and video stats.
 *
 * All official APIs, read-only scopes. Each platform must approve the SocialPro app
 * before real customers can connect (Meta App Review, TikTok app review, Google OAuth verification).
 * Platform APIs change often: metric names are requested defensively and missing ones are skipped.
 */
import { SUPABASE_URL } from './supabase.ts';

export type SocialPlatform = 'instagram' | 'facebook' | 'tiktok' | 'youtube';
export const REDIRECT_URI = `${SUPABASE_URL}/functions/v1/social-callback`;
const env = (k: string) => {
  const v = Deno.env.get(k);
  if (!v) throw new Error(`NOT_CONFIGURED: missing secret ${k}`);
  return v;
};
const GRAPH_VER = Deno.env.get('META_GRAPH_VERSION') ?? 'v21.0';

export interface ConnectedAccount {
  external_id: string;
  handle: string;
  account_type?: string;
  access_token: string;
  refresh_token?: string;
  expires_at?: string;
  scopes: string[];
}

export interface VideoRow {
  external_id: string;
  title: string | null;
  permalink: string | null;
  thumbnail_url: string | null;
  duration_sec: number | null;
  published_at: string | null;
  views?: number | null; reach?: number | null; likes?: number | null; comments?: number | null;
  shares?: number | null; saves?: number | null; follows?: number | null; profile_visits?: number | null;
  avg_watch_sec?: number | null; avg_watch_pct?: number | null; total_watch_sec?: number | null;
  retention?: { t: number; pct: number }[] | null;
  traffic_sources?: { label: string; pct: number }[] | null;
  raw?: unknown;
}

const expiresIn = (sec?: number) => (sec ? new Date(Date.now() + sec * 1000).toISOString() : undefined);

async function getJson(url: string, init?: RequestInit) {
  const r = await fetch(url, init);
  const body = await r.json().catch(() => ({}));
  if (!r.ok || body.error) throw new Error(`PLATFORM_ERROR ${r.status}: ${JSON.stringify(body.error ?? body).slice(0, 300)}`);
  return body;
}

// ============================ Instagram ============================
// "Instagram API with Instagram Login" — needs a Business or Creator account (no Facebook Page required).
const IG_SCOPES = ['instagram_business_basic', 'instagram_business_manage_insights'];
const IG_METRICS = ['views', 'reach', 'likes', 'comments', 'shares', 'saved', 'ig_reels_avg_watch_time', 'ig_reels_video_view_total_time', 'follows', 'profile_visits'];

async function igInsights(mediaId: string, token: string): Promise<Record<string, number>> {
  const read = async (metrics: string[]) => {
    const b = await getJson(`https://graph.instagram.com/${GRAPH_VER}/${mediaId}/insights?metric=${metrics.join(',')}&access_token=${token}`);
    const out: Record<string, number> = {};
    for (const m of b.data ?? []) out[m.name] = m.values?.[0]?.value ?? m.total_value?.value ?? 0;
    return out;
  };
  try { return await read(IG_METRICS); } catch {
    // Some metrics don't apply to every media type; fall back one at a time.
    const out: Record<string, number> = {};
    for (const m of IG_METRICS) { try { Object.assign(out, await read([m])); } catch { /* not available */ } }
    return out;
  }
}

// ============================ Providers ============================
export const providers: Record<SocialPlatform, {
  authUrl: (state: string) => string;
  exchange: (code: string) => Promise<ConnectedAccount[]>;
  refresh?: (a: { access_token: string; refresh_token?: string }) => Promise<{ access_token: string; refresh_token?: string; expires_at?: string }>;
  videos: (a: { external_id: string; access_token: string }) => Promise<VideoRow[]>;
}> = {
  instagram: {
    authUrl: (state) => `https://www.instagram.com/oauth/authorize?${new URLSearchParams({
      client_id: env('INSTAGRAM_APP_ID'), redirect_uri: REDIRECT_URI, response_type: 'code', scope: IG_SCOPES.join(','), state,
    })}`,
    async exchange(code) {
      const short = await getJson('https://api.instagram.com/oauth/access_token', {
        method: 'POST',
        body: new URLSearchParams({ client_id: env('INSTAGRAM_APP_ID'), client_secret: env('INSTAGRAM_APP_SECRET'), grant_type: 'authorization_code', redirect_uri: REDIRECT_URI, code }),
      });
      const long = await getJson(`https://graph.instagram.com/access_token?${new URLSearchParams({ grant_type: 'ig_exchange_token', client_secret: env('INSTAGRAM_APP_SECRET'), access_token: short.access_token })}`);
      const me = await getJson(`https://graph.instagram.com/${GRAPH_VER}/me?fields=user_id,username,account_type&access_token=${long.access_token}`);
      return [{ external_id: String(me.user_id ?? me.id), handle: '@' + me.username, account_type: me.account_type, access_token: long.access_token, expires_at: expiresIn(long.expires_in), scopes: IG_SCOPES }];
    },
    async refresh(a) {
      const r = await getJson(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${a.access_token}`);
      return { access_token: r.access_token, expires_at: expiresIn(r.expires_in) };
    },
    async videos(a) {
      const list = await getJson(`https://graph.instagram.com/${GRAPH_VER}/me/media?fields=id,caption,media_type,media_product_type,permalink,thumbnail_url,timestamp&limit=40&access_token=${a.access_token}`);
      const vids = (list.data ?? []).filter((m: { media_type: string }) => m.media_type === 'VIDEO');
      const out: VideoRow[] = [];
      for (const m of vids) {
        const i = await igInsights(m.id, a.access_token);
        const views = i.views ?? null;
        out.push({
          external_id: m.id, title: (m.caption ?? '').split('\n')[0].slice(0, 120) || 'Instagram video',
          permalink: m.permalink, thumbnail_url: m.thumbnail_url ?? null, duration_sec: null, published_at: m.timestamp,
          views, reach: i.reach ?? null, likes: i.likes ?? null, comments: i.comments ?? null, shares: i.shares ?? null,
          saves: i.saved ?? null, follows: i.follows ?? null, profile_visits: i.profile_visits ?? null,
          avg_watch_sec: i.ig_reels_avg_watch_time != null ? i.ig_reels_avg_watch_time / 1000 : null,
          total_watch_sec: i.ig_reels_video_view_total_time != null ? i.ig_reels_video_view_total_time / 1000 : null,
          raw: { media: m, insights: i },
        });
      }
      return out;
    },
  },

  facebook: {
    authUrl: (state) => `https://www.facebook.com/${GRAPH_VER}/dialog/oauth?${new URLSearchParams({
      client_id: env('FACEBOOK_APP_ID'), redirect_uri: REDIRECT_URI, state, scope: 'pages_show_list,pages_read_engagement,read_insights',
    })}`,
    async exchange(code) {
      const t = await getJson(`https://graph.facebook.com/${GRAPH_VER}/oauth/access_token?${new URLSearchParams({ client_id: env('FACEBOOK_APP_ID'), client_secret: env('FACEBOOK_APP_SECRET'), redirect_uri: REDIRECT_URI, code })}`);
      const long = await getJson(`https://graph.facebook.com/${GRAPH_VER}/oauth/access_token?${new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: env('FACEBOOK_APP_ID'), client_secret: env('FACEBOOK_APP_SECRET'), fb_exchange_token: t.access_token })}`);
      const pages = await getJson(`https://graph.facebook.com/${GRAPH_VER}/me/accounts?fields=id,name,access_token&access_token=${long.access_token}`);
      // Page tokens from a long-lived user token don't expire.
      return (pages.data ?? []).map((p: { id: string; name: string; access_token: string }) => ({
        external_id: p.id, handle: p.name, account_type: 'PAGE', access_token: p.access_token, scopes: ['pages_read_engagement', 'read_insights'],
      }));
    },
    async videos(a) {
      const list = await getJson(`https://graph.facebook.com/${GRAPH_VER}/${a.external_id}/videos?fields=id,title,description,permalink_url,picture,created_time,length&limit=25&access_token=${a.access_token}`);
      const out: VideoRow[] = [];
      for (const v of list.data ?? []) {
        let ins: Record<string, number> = {};
        try {
          const b = await getJson(`https://graph.facebook.com/${GRAPH_VER}/${v.id}/video_insights?metric=total_video_views,total_video_impressions_unique,total_video_avg_time_watched,total_video_view_total_time&access_token=${a.access_token}`);
          for (const m of b.data ?? []) ins[m.name] = m.values?.[0]?.value ?? 0;
        } catch { ins = {}; }
        const len = v.length ?? null;
        const avg = ins.total_video_avg_time_watched != null ? ins.total_video_avg_time_watched / 1000 : null;
        out.push({
          external_id: v.id, title: v.title || (v.description ?? '').slice(0, 120) || 'Facebook video',
          permalink: v.permalink_url ? `https://www.facebook.com${v.permalink_url}` : null, thumbnail_url: v.picture ?? null,
          duration_sec: len, published_at: v.created_time,
          views: ins.total_video_views ?? null, reach: ins.total_video_impressions_unique ?? null,
          avg_watch_sec: avg, avg_watch_pct: avg && len ? Math.min(100, (avg / len) * 100) : null,
          total_watch_sec: ins.total_video_view_total_time != null ? ins.total_video_view_total_time / 1000 : null,
          raw: { video: v, insights: ins },
        });
      }
      return out;
    },
  },

  tiktok: {
    authUrl: (state) => `https://www.tiktok.com/v2/auth/authorize/?${new URLSearchParams({
      client_key: env('TIKTOK_CLIENT_KEY'), scope: 'user.info.basic,video.list', response_type: 'code', redirect_uri: REDIRECT_URI, state,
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
    async videos(a) {
      // TikTok's public API gives totals (views, likes, comments, shares) but not watch time or retention.
      const fields = 'id,title,video_description,duration,cover_image_url,share_url,create_time,view_count,like_count,comment_count,share_count';
      const b = await getJson(`https://open.tiktokapis.com/v2/video/list/?fields=${fields}`, {
        method: 'POST', headers: { Authorization: `Bearer ${a.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ max_count: 20 }),
      });
      return (b.data?.videos ?? []).map((v: Record<string, unknown>) => ({
        external_id: String(v.id), title: (v.title || v.video_description || 'TikTok video') as string,
        permalink: (v.share_url as string) ?? null, thumbnail_url: (v.cover_image_url as string) ?? null,
        duration_sec: (v.duration as number) ?? null, published_at: v.create_time ? new Date((v.create_time as number) * 1000).toISOString() : null,
        views: v.view_count as number, likes: v.like_count as number, comments: v.comment_count as number, shares: v.share_count as number,
        raw: v,
      }));
    },
  },

  youtube: {
    authUrl: (state) => `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: env('GOOGLE_OAUTH_CLIENT_ID'), redirect_uri: REDIRECT_URI, response_type: 'code', access_type: 'offline', prompt: 'consent', state,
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
    async videos(a) {
      const H = { headers: { Authorization: `Bearer ${a.access_token}` } };
      const ch = await getJson('https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true', H);
      const uploads = ch.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
      if (!uploads) return [];
      const pl = await getJson(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=20&playlistId=${uploads}`, H);
      const ids = (pl.items ?? []).map((i: { contentDetails: { videoId: string } }) => i.contentDetails.videoId);
      if (!ids.length) return [];
      const vs = await getJson(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${ids.join(',')}`, H);
      const today = new Date().toISOString().slice(0, 10);
      const report = async (q: Record<string, string>) => getJson(`https://youtubeanalytics.googleapis.com/v2/reports?${new URLSearchParams({ ids: 'channel==MINE', startDate: '2005-01-01', endDate: today, ...q })}`, H).catch(() => null);
      const out: VideoRow[] = [];
      for (const v of vs.items ?? []) {
        const dur = isoDuration(v.contentDetails?.duration);
        const totals = await report({ metrics: 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,comments,shares,subscribersGained', filters: `video==${v.id}` });
        const row = totals?.rows?.[0] ?? [];
        const ret = await report({ metrics: 'audienceWatchRatio', dimensions: 'elapsedVideoTimeRatio', filters: `video==${v.id}` });
        const src = await report({ metrics: 'views', dimensions: 'insightTrafficSourceType', filters: `video==${v.id}` });
        const srcTotal = (src?.rows ?? []).reduce((s: number, r: [string, number]) => s + r[1], 0) || 1;
        out.push({
          external_id: v.id, title: v.snippet?.title ?? 'YouTube video', permalink: `https://youtube.com/shorts/${v.id}`,
          thumbnail_url: v.snippet?.thumbnails?.high?.url ?? null, duration_sec: dur, published_at: v.snippet?.publishedAt ?? null,
          views: row[0] ?? Number(v.statistics?.viewCount ?? 0), total_watch_sec: row[1] != null ? row[1] * 60 : null,
          avg_watch_sec: row[2] ?? null, avg_watch_pct: row[3] ?? null,
          likes: row[4] ?? Number(v.statistics?.likeCount ?? 0), comments: row[5] ?? Number(v.statistics?.commentCount ?? 0),
          shares: row[6] ?? null, follows: row[7] ?? null,
          retention: (ret?.rows ?? []).map((r: [number, number]) => ({ t: r[0], pct: Math.round(r[1] * 100) })),
          traffic_sources: (src?.rows ?? []).sort((x: [string, number], y: [string, number]) => y[1] - x[1]).slice(0, 5)
            .map((r: [string, number]) => ({ label: prettySource(r[0]), pct: Math.round((r[1] / srcTotal) * 100) })),
          raw: { snippet: v.snippet, statistics: v.statistics },
        });
      }
      return out;
    },
  },
};

function isoDuration(s?: string): number | null {
  if (!s) return null;
  const m = s.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  return m ? (+(m[1] ?? 0)) * 3600 + (+(m[2] ?? 0)) * 60 + (+(m[3] ?? 0)) : null;
}

function prettySource(s: string) {
  const map: Record<string, string> = { SHORTS: 'Shorts feed', YT_SEARCH: 'Search', SUBSCRIBER: 'Subscribers', EXT_URL: 'External links', RELATED_VIDEO: 'Suggested videos', YT_CHANNEL: 'Channel page', BROWSE: 'Home / browse', PLAYLIST: 'Playlists' };
  return map[s] ?? s.toLowerCase().replace(/_/g, ' ');
}
