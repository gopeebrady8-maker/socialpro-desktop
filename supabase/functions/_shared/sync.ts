import { admin } from './supabase.ts';
import { providers, type SocialPlatform } from './social.ts';

/** How long one sync may spend on per-video detail before stopping (Edge Functions have a time limit). */
const DETAIL_BUDGET_MS = 90_000;
const NEWEST = 25; // always refresh detail for the newest videos
const ROTATE = 25; // plus this many older ones per sync, oldest-refreshed first

/**
 * Refresh the token if needed, then: profile → every video (basic numbers) → detailed stats for a batch.
 * Basic and detail are saved separately so a basic refresh never wipes detailed numbers.
 */
export async function syncAccount(accountId: string) {
  const started = Date.now();
  const { data: acc } = await admin.from('social_accounts').select('*').eq('id', accountId).single();
  const { data: tok } = await admin.from('social_tokens').select('*').eq('account_id', accountId).single();
  if (!acc || !tok) return { synced: 0 };
  const p = providers[acc.platform as SocialPlatform];
  if (!p) return { synced: 0 };

  let token = tok.access_token as string;
  try {
    const soon = tok.expires_at && new Date(tok.expires_at).getTime() - Date.now() < 3 * 86400000;
    if (soon && p.refresh) {
      const r = await p.refresh({ access_token: tok.access_token, refresh_token: tok.refresh_token });
      token = r.access_token;
      await admin.from('social_tokens').update({ access_token: r.access_token, refresh_token: r.refresh_token ?? tok.refresh_token, expires_at: r.expires_at ?? null, updated_at: new Date().toISOString() }).eq('account_id', accountId);
    }
    const a = { external_id: acc.external_id as string, access_token: token };

    // 1. Profile
    const prof = await p.profile(a).catch(() => null);
    if (prof) {
      const { handle, ...rest } = prof;
      await admin.from('social_accounts').update({ ...rest, ...(handle ? { handle } : {}) }).eq('id', accountId);
    }

    // 2. Every video, basic numbers
    const list = await p.list(a);
    const now = new Date().toISOString();
    for (let i = 0; i < list.length; i += 200) {
      const rows = list.slice(i, i + 200).map((v) => ({ ...v, brand_id: acc.brand_id, account_id: acc.id, platform: acc.platform, synced_at: now }));
      const { error } = await admin.from('videos').upsert(rows, { onConflict: 'platform,external_id' });
      if (error) throw error;
    }

    // 3. Detailed stats: newest first, then the ones refreshed longest ago
    let detailed = 0;
    if (p.detail && list.length) {
      const { data: newest } = await admin.from('videos').select('external_id,duration_sec').eq('account_id', accountId).order('published_at', { ascending: false, nullsFirst: false }).limit(NEWEST);
      const { data: stale } = await admin.from('videos').select('external_id,duration_sec').eq('account_id', accountId).order('detail_synced_at', { ascending: true, nullsFirst: true }).limit(ROTATE + NEWEST);
      const seen = new Set<string>();
      const batch = [...(newest ?? []), ...(stale ?? [])].filter((v) => !seen.has(v.external_id) && seen.add(v.external_id)).slice(0, NEWEST + ROTATE);
      for (const v of batch) {
        if (Date.now() - started > DETAIL_BUDGET_MS) break;
        try {
          const d = await p.detail(a, v);
          await admin.from('videos').update({ ...d, detail_synced_at: new Date().toISOString() }).eq('platform', acc.platform).eq('external_id', v.external_id);
          detailed++;
        } catch { /* one video failing shouldn't stop the rest */ }
      }
    }

    await admin.from('social_accounts').update({ status: 'connected', last_synced_at: new Date().toISOString(), last_error: null }).eq('id', accountId);
    return { synced: list.length, detailed };
  } catch (e) {
    const msg = String((e as Error).message ?? e).slice(0, 500);
    const expired = /expired|invalid.*token|OAuthException|401/i.test(msg);
    await admin.from('social_accounts').update({ status: expired ? 'expired' : 'error', last_error: msg }).eq('id', accountId);
    return { synced: 0, error: msg };
  }
}
