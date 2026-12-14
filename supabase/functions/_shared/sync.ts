import { admin } from './supabase.ts';
import { providers, type SocialPlatform } from './social.ts';

/** Refresh the token if needed, pull the latest videos + stats, upsert into public.videos. */
export async function syncAccount(accountId: string) {
  const priv = admin;
  const { data: acc } = await admin.from('social_accounts').select('*').eq('id', accountId).single();
  const { data: tok } = await priv.from('social_tokens').select('*').eq('account_id', accountId).single();
  if (!acc || !tok) return { synced: 0 };
  const p = providers[acc.platform as SocialPlatform];
  if (!p) return { synced: 0 };

  let token = tok.access_token as string;
  try {
    const soon = tok.expires_at && new Date(tok.expires_at).getTime() - Date.now() < 3 * 86400000;
    if (soon && p.refresh) {
      const r = await p.refresh({ access_token: tok.access_token, refresh_token: tok.refresh_token });
      token = r.access_token;
      await priv.from('social_tokens').update({ access_token: r.access_token, refresh_token: r.refresh_token ?? tok.refresh_token, expires_at: r.expires_at ?? null, updated_at: new Date().toISOString() }).eq('account_id', accountId);
    }
    const videos = await p.videos({ external_id: acc.external_id, access_token: token });
    if (videos.length) {
      const rows = videos.map((v) => ({
        ...v,
        avg_watch_pct: v.avg_watch_pct ?? (v.avg_watch_sec && v.duration_sec ? Math.min(100, (v.avg_watch_sec / v.duration_sec) * 100) : null),
        brand_id: acc.brand_id, account_id: acc.id, platform: acc.platform, synced_at: new Date().toISOString(),
      }));
      const { error } = await admin.from('videos').upsert(rows, { onConflict: 'platform,external_id' });
      if (error) throw error;
    }
    await admin.from('social_accounts').update({ status: 'connected', last_synced_at: new Date().toISOString(), last_error: null }).eq('id', accountId);
    return { synced: videos.length };
  } catch (e) {
    const msg = String((e as Error).message ?? e).slice(0, 500);
    const expired = /expired|invalid.*token|OAuthException|401/i.test(msg);
    await admin.from('social_accounts').update({ status: expired ? 'expired' : 'error', last_error: msg }).eq('id', accountId);
    return { synced: 0, error: msg };
  }
}
