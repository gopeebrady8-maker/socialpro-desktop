/**
 * POST {} → permanently deletes the caller's account and everything they own (POPIA right to erasure).
 * Brands they own, posts, media files, connected accounts and tokens all go.
 */
import { corsHeaders, errorJson, json } from '../_shared/cors.ts';
import { admin, getCaller } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const caller = await getCaller(req);
  if (!caller) return errorJson('AUTH', 'Please sign in again.', 401);
  const body = await req.json().catch(() => ({}));
  if (body.confirm !== 'DELETE') return errorJson('CONFIRM', 'Send { "confirm": "DELETE" } to confirm.');

  const uid = caller.user.id;
  const { data: brands } = await admin.from('brands').select('id').eq('owner_id', uid);
  for (const b of brands ?? []) {
    for (const bucket of ['media', 'logos']) {
      // Remove every file under "<brand_id>/" (one level of folders deep is enough for our layout).
      const { data: files } = await admin.storage.from(bucket).list(b.id, { limit: 1000 });
      const paths = (files ?? []).map((f) => `${b.id}/${f.name}`);
      if (paths.length) await admin.storage.from(bucket).remove(paths);
    }
  }
  // Deleting the auth user cascades to profiles → brands → everything else.
  const { error } = await admin.auth.admin.deleteUser(uid);
  if (error) return errorJson('DELETE_FAILED', error.message, 500);
  return json({ deleted: true });
});
