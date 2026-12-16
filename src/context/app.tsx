import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { Brand, PlanRow, PlanTier } from '@shared/types';
import { supabase } from '@/lib/supabase';
import { DEMO_MODE } from '@/lib/env';
import { DEMO_USER } from '@/lib/demo';
import { useTable } from '@/lib/store';
import { onDeepLink } from '@/lib/desktop';

/** US dollar price shown worldwide; South Africa sees and pays the rand price. */
export const USD_PRICE: Record<string, number> = { starter: 6, pro: 14, agency: 22 };
export const PLANS: PlanRow[] = [
  { tier: 'starter', name: 'Starter', price_zar_cents: 9900, max_brands: 1, ai_captions_per_month: 30, campaigns: false, analytics: false, client_reports: false, team_members: false },
  { tier: 'pro', name: 'Pro', price_zar_cents: 24900, max_brands: 3, ai_captions_per_month: null, campaigns: true, analytics: true, client_reports: false, team_members: false },
  { tier: 'agency', name: 'Agency', price_zar_cents: 39900, max_brands: 10, ai_captions_per_month: null, campaigns: true, analytics: true, client_reports: true, team_members: true },
];

interface User { id: string; email: string; name: string; isAdmin: boolean }
interface Toast { id: number; text: string; tone: 'ok' | 'error' }
interface AppCtx {
  ready: boolean;
  user: User | null;
  signOut: () => Promise<void>;
  enterDemo: () => void;
  brands: Brand[];
  brand: Brand | null;
  setBrandId: (id: string) => void;
  brandsApi: ReturnType<typeof useTable<Brand>>;
  plan: PlanRow;
  trialDaysLeft: number | null;
  dark: boolean;
  setDark: (v: boolean) => void;
  reduceMotion: boolean;
  setReduceMotion: (v: boolean) => void;
  toast: (text: string, tone?: 'ok' | 'error') => void;
  toasts: Toast[];
}

const Ctx = createContext<AppCtx | null>(null);
export const useApp = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp outside provider');
  return c;
};

const pref = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const savePref = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [demoIn, setDemoIn] = useState<boolean>(() => DEMO_MODE && pref('sp:demoSignedIn', false));
  const [ready, setReady] = useState(DEMO_MODE);
  const [profile, setProfile] = useState<{ is_admin: boolean; trial_ends_at: string; full_name: string | null } | null>(null);
  const [tier, setTier] = useState<PlanTier>('pro');
  const [dark, setDarkState] = useState<boolean>(() => pref('sp:dark', false));
  const [reduceMotion, setRM] = useState<boolean>(() => pref('sp:reduceMotion', false));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [brandId, setBrandIdState] = useState<string | null>(() => pref('sp:brand', null));

  // ---- auth ----
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    // Google sign-in returns to socialpro://auth-callback?code=…
    let off = () => {};
    void onDeepLink(async (url) => {
      const u = new URL(url);
      const code = u.searchParams.get('code');
      if (u.host === 'auth-callback' && code) await supabase!.auth.exchangeCodeForSession(code);
    }).then((f) => (off = f));
    return () => { sub.subscription.unsubscribe(); off(); };
  }, []);

  useEffect(() => {
    if (!supabase || !session) { setProfile(null); return; }
    void (async () => {
      const { data } = await supabase!.from('profiles').select('is_admin,trial_ends_at,full_name').eq('id', session.user.id).maybeSingle();
      setProfile(data);
      const { data: t } = await supabase!.rpc('effective_tier', { uid: session.user.id });
      if (t) setTier(t as PlanTier);
    })();
  }, [session]);

  const user: User | null = DEMO_MODE
    ? (demoIn ? { id: DEMO_USER.id, email: DEMO_USER.email, name: DEMO_USER.name, isAdmin: true } : null)
    : session ? { id: session.user.id, email: session.user.email ?? '', name: profile?.full_name ?? session.user.user_metadata?.full_name ?? session.user.email ?? '', isAdmin: !!profile?.is_admin } : null;

  // ---- brands ----
  const brandsApi = useTable<Brand>('brands', user ? 'all' : null, { orderBy: 'created_at' });
  const brands = brandsApi.rows;
  const brand = brands.find((b) => b.id === brandId) ?? brands[0] ?? null;
  const setBrandId = (id: string) => { setBrandIdState(id); savePref('sp:brand', id); };

  // ---- theme ----
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); }, [dark]);
  useEffect(() => { document.documentElement.classList.toggle('reduce-motion', reduceMotion); }, [reduceMotion]);

  const toast = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const trialEnds = DEMO_MODE ? new Date(Date.now() + 5 * 86400000) : profile ? new Date(profile.trial_ends_at) : null;
  const trialDaysLeft = trialEnds && trialEnds > new Date() ? Math.ceil((trialEnds.getTime() - Date.now()) / 86400000) : null;

  const value = useMemo<AppCtx>(() => ({
    ready, user,
    signOut: async () => { if (supabase) await supabase.auth.signOut(); setDemoIn(false); savePref('sp:demoSignedIn', false); },
    enterDemo: () => { setDemoIn(true); savePref('sp:demoSignedIn', true); },
    brands, brand, setBrandId, brandsApi,
    plan: PLANS.find((p) => p.tier === tier)!,
    trialDaysLeft,
    dark, setDark: (v) => { setDarkState(v); savePref('sp:dark', v); },
    reduceMotion, setReduceMotion: (v) => { setRM(v); savePref('sp:reduceMotion', v); },
    toast, toasts,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [ready, user?.id, user?.isAdmin, brands, brand, tier, trialDaysLeft, dark, reduceMotion, toasts, brandsApi]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
