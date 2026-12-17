/**
 * SocialPro's live backend (Supabase project "SocialPro", London). These two values are PUBLIC by design:
 * they ship inside every copy of the app and Row Level Security protects all data. Never put secret keys here.
 * A .env file (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) overrides them, e.g. for a test project.
 * Set VITE_DEMO=1 to run with local sample data instead.
 */
const LIVE_URL = 'https://qxohmpnqlwsnezrrrqee.supabase.co';
const LIVE_KEY = 'sb_publishable_Z3ibSSMX3E27BV4WzH8GkQ_G1hAFHe-';
const forceDemo = import.meta.env.VITE_DEMO === '1';
export const SUPABASE_URL = forceDemo ? undefined : ((import.meta.env.VITE_SUPABASE_URL as string | undefined) || LIVE_URL);
export const SUPABASE_ANON_KEY = forceDemo ? undefined : ((import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || LIVE_KEY);
/** No Supabase settings → the app runs in demo mode with local sample data. */
export const DEMO_MODE = !SUPABASE_URL || !SUPABASE_ANON_KEY || SUPABASE_URL.includes('YOUR-PROJECT');
export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
export const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform || navigator.userAgent);
