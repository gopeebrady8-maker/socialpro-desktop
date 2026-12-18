/**
 * GET ?code=…&state=…  (called by Instagram / Facebook / TikTok / Google / LinkedIn after approval)
 * Exchanges the code for tokens, saves them in a locked table only Edge Functions can read, runs a first sync,
 * then shows a simple "you can go back to SocialPro" page.
 */
import { admin } from '../_shared/supabase.ts';
import { providers, type SocialPlatform } from '../_shared/social.ts';
import { syncAccount } from '../_shared/sync.ts';

// Supabase shows HTML from functions as plain text, so the result is shown on the website instead.
const RESULT_PAGE = Deno.env.get('CONNECT_RESULT_URL') ?? 'https://socialpro.pages.dev/connected.html';
const page = (title: string, msg: string, ok: boolean) => {
  const u = new URL(RESULT_PAGE);
  u.searchParams.set('ok', ok ? '1' : '0');
  u.searchParams.set('title', title);
  u.searchParams.set('msg', msg);
  return new Response(null, { status: 302, headers: { Location: u.toString(), 'Cache-Control': 'no-store' } });
};

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const denied = url.searchParams.get('error');
  if (denied) return page('Not connected', 'You cancelled the connection. You can try again from SocialPro any time.', false);
  if (!code || !state) return page('Something went wrong', 'The sign-in link was incomplete. Please try again.', false);

  const priv = admin;
  const { data: st } = await priv.from('oauth_states').select('*').eq('state', state).maybeSingle();
  if (!st || Date.now() - new Date(st.created_at).getTime() > 15 * 60 * 1000) {
    return page('Link expired', 'That sign-in took too long. Please start again from SocialPro.', false);
  }
  await priv.from('oauth_states').delete().eq('state', state);

  try {
    const accounts = await providers[st.platform as SocialPlatform].exchange(code);
    if (!accounts.length) return page('Nothing to connect', st.platform === 'instagram' ? 'No Instagram account was shared. Try again and pick your Instagram account when asked.' : 'We could not find an account we can read stats from.', false);
    for (const a of accounts) {
      const { data: row, error } = await admin.from('social_accounts').upsert({
        brand_id: st.brand_id, platform: st.platform, external_id: a.external_id, handle: a.handle,
        account_type: a.account_type, scopes: a.scopes, status: 'connected', last_error: null, connected_by: st.user_id,
      }, { onConflict: 'brand_id,platform,external_id' }).select().single();
      if (error) throw error;
      await priv.from('social_tokens').upsert({
        account_id: row.id, access_token: a.access_token, refresh_token: a.refresh_token ?? null,
        expires_at: a.expires_at ?? null, updated_at: new Date().toISOString(),
      });
      // First sync in the background so the page returns quickly.
      // @ts-ignore EdgeRuntime is available in Supabase Edge Functions
      EdgeRuntime.waitUntil(syncAccount(row.id).catch(() => {}));
    }
    const names = accounts.map((a) => a.handle).join(', ');
    return page('Connected', `${names} is now linked. Your videos and stats are loading into SocialPro now.`, true);
  } catch (e) {
    const msg = String((e as Error).message ?? e);
    const hint = st.platform === 'instagram' && /account_type|permission|not.*business|professional/i.test(msg)
      ? 'Instagram only shares stats for Business or Creator accounts. Switch your account type in the Instagram app, then try again.'
      : 'The platform did not accept the connection. Please try again.';
    console.error('social-callback', st.platform, msg);
    return page('Not connected', hint, false);
  }
});
