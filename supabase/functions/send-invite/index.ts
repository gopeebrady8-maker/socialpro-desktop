/**
 * POST { brand_id, email, role } → creates the invite (RLS + plan checks run as the caller)
 * and emails a sign-up link through Supabase Auth.
 */
import { corsHeaders, errorJson, json } from '../_shared/cors.ts';
import { admin, getCaller } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const caller = await getCaller(req);
  if (!caller) return errorJson('AUTH', 'Please sign in again.', 401);
  const { brand_id, email, role } = await req.json().catch(() => ({}));
  if (!brand_id || !email || !['editor', 'viewer'].includes(role)) return errorJson('BAD_INPUT', 'brand_id, email and role (editor|viewer) are required');

  // Insert as the caller so RLS (owner only) and the Agency-plan trigger apply.
  const { error } = await caller.db.from('brand_invites').insert({ brand_id, email: String(email).toLowerCase(), role, invited_by: caller.user.id });
  if (error) return errorJson(error.message.startsWith('PLAN_FEATURE') ? 'PLAN' : 'INVITE_FAILED', error.message.replace(/^PLAN_FEATURE: /, ''), 400);

  // Existing users get added straight away; new users get an invite email.
  const { data: existing } = await admin.from('profiles').select('id').eq('id',
    (await admin.auth.admin.listUsers()).data.users.find((u) => u.email?.toLowerCase() === String(email).toLowerCase())?.id ?? '00000000-0000-0000-0000-000000000000').maybeSingle();
  if (existing) {
    await admin.from('brand_members').upsert({ brand_id, user_id: existing.id, role });
    await admin.from('brand_invites').update({ accepted_at: new Date().toISOString() }).eq('brand_id', brand_id).eq('email', String(email).toLowerCase());
    return json({ added: true });
  }
  const { error: mailErr } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: 'socialpro://auth-callback' });
  if (mailErr) return errorJson('EMAIL_FAILED', mailErr.message, 500);
  return json({ invited: true });
});
