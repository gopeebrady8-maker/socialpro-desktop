import { useCallback, useEffect, useState } from 'react';
import { callFn } from './api';
import { DEMO_MODE } from './env';

export interface SetupCheck { key: string; label: string; ok: boolean; problem?: string; note?: string }
export interface SetupGroup { id: string; label: string; where: string; link: string; ready: boolean; checks: SetupCheck[] }
export interface SetupStatus { platforms: Record<string, boolean>; groups?: SetupGroup[]; checked_at?: string }

const DEMO: SetupStatus = {
  platforms: { instagram: true, tiktok: true, youtube: true },
  checked_at: new Date().toISOString(),
  groups: [
    { id: 'tiktok', label: 'TikTok', where: 'developers.tiktok.com → your app → Credentials', link: 'https://developers.tiktok.com/apps/', ready: true, checks: [{ key: 'TIKTOK_CLIENT_KEY', label: 'Client key', ok: true }, { key: 'TIKTOK_CLIENT_SECRET', label: 'Client secret', ok: true }] },
    { id: 'instagram', label: 'Instagram (Meta)', where: 'developers.facebook.com → your app → App settings → Basic', link: 'https://developers.facebook.com/apps/', ready: true, checks: [{ key: 'META_APP_ID', label: 'App ID', ok: true }, { key: 'META_APP_SECRET', label: 'App secret', ok: true }, { key: 'INSTAGRAM_LOGIN_URL', label: 'Login link', ok: true }] },
    { id: 'youtube', label: 'YouTube (Google)', where: 'console.cloud.google.com → Credentials', link: 'https://console.cloud.google.com/apis/credentials', ready: true, checks: [{ key: 'GOOGLE_OAUTH_CLIENT_ID', label: 'Client ID', ok: true }, { key: 'GOOGLE_OAUTH_CLIENT_SECRET', label: 'Client secret', ok: true }] },
  ],
};
let cache: Promise<SetupStatus> | null = null;

/** Which platforms are ready to connect (and, for admins, every key's status). Fetched once per session. */
export function useSetupStatus() {
  const [status, setStatus] = useState<SetupStatus | null>(DEMO_MODE ? DEMO : null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const load = useCallback(async (fresh = false) => {
    if (DEMO_MODE) return;
    if (fresh || !cache) cache = callFn<SetupStatus>('setup-status', {});
    setLoading(true);
    try { setStatus(await cache); setError(null); } catch (e) { cache = null; setError(e instanceof Error ? e.message : String(e)); }
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { status, error, loading, refresh: () => load(true) };
}
