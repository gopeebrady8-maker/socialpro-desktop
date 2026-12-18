/**
 * POST { brand_id }            → sync that brand's accounts (called from the app's "Refresh" button)
 * POST { all: true } + cron key → sync everything (schedule with pg_cron, see README)
 */
import { corsHeaders, errorJson, json } from '../_shared/cors.ts';
import { admin, getCaller, roleOn } from '../_shared/supabase.ts';
import { syncAccount } from '../_shared/sync.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const body = await req.json().catch(() => ({}));

  if (body.all) {
    const key = Deno.env.get('CRON_SECRET');
    if (!key || req.headers.get('x-cron-secret') !== key) return errorJson('FORBIDDEN', 'Bad cron secret', 403);
    const { data: accs } = await admin.from('social_accounts').select('id').in('status', ['connected', 'error']);
    let n = 0;
    for (const a of accs ?? []) n += (await syncAccount(a.id)).synced;
    return json({ synced: n });
  }

  const caller = await getCaller(req);
  if (!caller) return errorJson('AUTH', 'Please sign in again.', 401);
  if (typeof body.brand_id !== 'string' || !(await roleOn(body.brand_id, caller.user.id))) return errorJson('FORBIDDEN', 'Not your brand.', 403);
  const { data: accs } = await admin.from('social_accounts').select('id').eq('brand_id', body.brand_id);
  const results = [];
  for (const a of accs ?? []) results.push({ id: a.id, ...(await syncAccount(a.id)) });
  return json({ results });
});
