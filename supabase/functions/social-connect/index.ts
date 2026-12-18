/**
 * POST { brand_id, platform } → { url }
 * The app opens `url` in the system browser. After the person approves, the platform
 * redirects to social-callback, which stores the tokens server-side.
 */
import { corsHeaders, errorJson, json } from '../_shared/cors.ts';
import { admin, getCaller, roleOn } from '../_shared/supabase.ts';
import { checkFeedUrl, providers, type SocialPlatform } from '../_shared/social.ts';
import { syncAccount } from '../_shared/sync.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const caller = await getCaller(req);
  if (!caller) return errorJson('AUTH', 'Please sign in again.', 401);
  const { brand_id, platform, feed_url } = await req.json().catch(() => ({}));
  const p = providers[platform as SocialPlatform];
  if (!p) return errorJson('BAD_INPUT', 'Supported: Instagram, Facebook, TikTok, YouTube and podcasts.');
  if (typeof brand_id !== 'string') return errorJson('BAD_INPUT', 'brand_id is required');
  const role = await roleOn(brand_id, caller.user.id);
  if (role !== 'owner' && role !== 'editor') return errorJson('FORBIDDEN', 'Only owners and editors can connect accounts.', 403);

  // Podcasts: no sign-in, just a public RSS link. Read it once to check it really is a podcast, then save it.
  if (platform === 'podcast') {
    let url: string;
    try { url = checkFeedUrl(String(feed_url ?? '')); } catch (e) { return errorJson('BAD_INPUT', String((e as Error).message).replace(/^BAD_INPUT: /, ''), 400); }
    let prof;
    try { prof = await p.profile({ external_id: url, access_token: '' }); } catch (e) { return errorJson('PLATFORM', String((e as Error).message).replace(/^PLATFORM_ERROR( \d+)?: /, ''), 400); }
    const { data: row, error } = await admin.from('social_accounts').upsert({
      brand_id, platform: 'podcast', external_id: url, handle: prof.handle ?? 'Podcast', account_type: 'RSS', scopes: [],
      status: 'connected', last_error: null, connected_by: caller.user.id,
    }, { onConflict: 'brand_id,platform,external_id' }).select().single();
    if (error) return errorJson('DB', error.message, 500);
    await admin.from('social_tokens').upsert({ account_id: row.id, access_token: 'rss', refresh_token: null, expires_at: null, updated_at: new Date().toISOString() });
    const r = await syncAccount(row.id);
    return json({ connected: true, account_id: row.id, episodes: r.synced });
  }

  const { data: flag } = await admin.from('feature_flags').select('enabled').eq('key', 'social_connect').maybeSingle();
  if (flag && !flag.enabled) return errorJson('DISABLED', 'Connecting accounts is switched off right now.', 403);

  const state = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, '');
  await admin.from('oauth_states').insert({ state, user_id: caller.user.id, brand_id, platform });
  try {
    return json({ url: p.authUrl(state) });
  } catch (e) {
    return errorJson('NOT_CONFIGURED', String((e as Error).message), 503);
  }
});
