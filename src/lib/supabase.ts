import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DEMO_MODE, isTauri, SUPABASE_ANON_KEY, SUPABASE_URL } from './env';

/** null in demo mode. Only the public anon key is used here; RLS protects all data. */
export const supabase: SupabaseClient | null = DEMO_MODE
  ? null
  : createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: !isTauri /* web: Google and email links come back to this page with ?code= */ },
    });
