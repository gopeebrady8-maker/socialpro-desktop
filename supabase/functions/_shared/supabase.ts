import { createClient, SupabaseClient, User } from 'npm:@supabase/supabase-js@2';

export const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;

/** Service-role client: bypasses RLS. Only use after checking the caller's rights. */
export const admin: SupabaseClient = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false },
});

/** Client acting as the caller (RLS applies) + the caller's user record. */
export async function getCaller(req: Request): Promise<{ user: User; db: SupabaseClient } | null> {
  const auth = req.headers.get('Authorization');
  if (!auth) return null;
  const db = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data, error } = await db.auth.getUser();
  if (error || !data.user) return null;
  return { user: data.user, db };
}

export type Role = 'owner' | 'editor' | 'viewer';

export async function roleOn(brandId: string, userId: string): Promise<Role | null> {
  const { data } = await admin
    .from('brand_members')
    .select('role')
    .eq('brand_id', brandId)
    .eq('user_id', userId)
    .maybeSingle();
  return (data?.role as Role) ?? null;
}

export async function planFor(userId: string) {
  const { data: tier } = await admin.rpc('effective_tier', { uid: userId });
  const { data: plan } = await admin.from('plans').select('*').eq('tier', tier).single();
  return plan as {
    tier: 'starter' | 'pro' | 'agency';
    max_brands: number;
    ai_captions_per_month: number | null;
    campaigns: boolean;
    analytics: boolean;
    client_reports: boolean;
    team_members: boolean;
  };
}
