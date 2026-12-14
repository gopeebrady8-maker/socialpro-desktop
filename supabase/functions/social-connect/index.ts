/**
 * POST { brand_id, platform } → { url }
 * The app opens `url` in the system browser. After the person approves, the platform
 * redirects to social-callback, which stores the tokens server-side.
 */
import { corsHeaders, errorJson, json } from '../_shared/cors.ts';
import { admin, getCaller, roleOn } from '../_shared/supabase.ts';
import { providers, type SocialPlatform } from '../_shared/social.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const caller = await getCaller(req);
  if (!caller) return errorJson('AUTH', 'Please sign in again.', 401);
  const { brand_id, platform } = await req.json().catch(() => ({}));
  const p = providers[platform as SocialPlatform];
  if (!p) return errorJson('BAD_INPUT', 'Supported: instagram, facebook, tiktok, youtube. LinkedIn needs extra approval from LinkedIn first.');
  const role = await roleOn(brand_id, caller.user.id);
  if (role !== 'owner' && role !== 'editor') return errorJson('FORBIDDEN', 'Only owners and editors can connect accounts.', 403);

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
