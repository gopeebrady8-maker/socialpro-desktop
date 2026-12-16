/**
 * GET ?code=…&state=…  (called by Instagram / Facebook / TikTok / Google after approval)
 * Exchanges the code for tokens, saves them in a locked table only Edge Functions can read, runs a first sync,
 * then shows a simple "you can go back to SocialPro" page.
 */
import { admin } from '../_shared/supabase.ts';
import { providers, type SocialPlatform } from '../_shared/social.ts';
import { syncAccount } from '../_shared/sync.ts';

const page = (title: string, msg: string, ok: boolean) => new Response(
  `<!doctype html><meta charset="utf-8"><title>SocialPro</title>
  <body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F3F3F0;font-family:system-ui,sans-serif;color:#0F1012">
  <div style="max-width:420px;padding:40px;border-radius:28px;background:#fff;box-shadow:0 20px 50px rgba(0,0,0,.08);text-align:center">
  <div style="width:56px;height:56px;margin:0 auto 16px;border-radius:16px;background:${ok ? '#E11D48' : '#F5A524'};color:#fff;display:flex;align-items:center;justify-content:center;font:800 24px system-ui">${ok ? '✓' : '!'}</div>
  <h1 style="margin:0 0 8px;font-size:26px">${title}</h1><p style="margin:0 0 20px;color:#5B5E66;line-height:1.5">${msg}</p>
  <a href="socialpro://connected" style="display:inline-block;background:#0F1012;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600">Back to SocialPro</a>
  </div></body>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' }, status: ok ? 200 : 400 });

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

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
    if (!accounts.length) return page('Nothing to connect', 'We could not find an account we can read stats from.', false);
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
    const names = accounts.map((a) => escape(a.handle)).join(', ');
    return page('Connected', `${names} is now linked. Your video stats will appear in SocialPro in a minute.`, true);
  } catch (e) {
    const msg = String((e as Error).message ?? e);
    const hint = st.platform === 'instagram' && /account_type|permission|not.*business/i.test(msg)
      ? 'Instagram only shares stats for Business or Creator accounts. Switch your account type in the Instagram app, then try again.'
      : 'The platform did not accept the connection. Please try again.';
    console.error('social-callback', st.platform, msg);
    return page('Not connected', hint, false);
  }
});
