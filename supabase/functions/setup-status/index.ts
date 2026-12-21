/**
 * POST {} → which integrations are set up.
 * Admins get every key's status and a plain-English problem (never the value). Everyone else only gets
 * which platforms are ready, so the app can show "Coming soon" instead of a failing button.
 */
import { corsHeaders, errorJson, json } from '../_shared/cors.ts';
import { admin, getCaller } from '../_shared/supabase.ts';

type Check = { key: string; label: string; test: (v: string) => boolean; hint: string; optional?: boolean };
type Group = { id: string; label: string; platform?: string; where: string; link: string; checks: Check[] };

const GROUPS: Group[] = [
  { id: 'tiktok', label: 'TikTok', platform: 'tiktok', where: 'developers.tiktok.com → Social Pro → Sandbox (or Production once approved) → Credentials', link: 'https://developers.tiktok.com/apps/',
    checks: [
      { key: 'TIKTOK_CLIENT_KEY', label: 'Client key', test: (v) => /^[A-Za-z0-9]{12,24}$/.test(v), hint: 'About 16–20 letters and numbers.' },
      { key: 'TIKTOK_CLIENT_SECRET', label: 'Client secret', test: (v) => /^[A-Za-z0-9]{24,64}$/.test(v), hint: 'About 32 letters and numbers.' },
    ] },
  { id: 'instagram', label: 'Instagram (Meta)', platform: 'instagram', where: 'developers.facebook.com → SocialPro → App settings → Basic, and Facebook Login for Business → Configurations', link: 'https://developers.facebook.com/apps/',
    checks: [
      { key: 'META_APP_ID', label: 'App ID', test: (v) => /^\d{10,20}$/.test(v), hint: 'Only numbers, about 15–16 digits.' },
      { key: 'META_APP_SECRET', label: 'App secret', test: (v) => /^[0-9a-f]{32}$/i.test(v), hint: '32 letters (a–f) and numbers. Click Show first.' },
      { key: 'INSTAGRAM_LOGIN_URL', label: 'Login link', test: (v) => { try { const u = new URL(v); return u.protocol === 'https:' && /facebook\.com|instagram\.com/.test(u.hostname) && (u.searchParams.has('config_id') || u.searchParams.has('client_id')); } catch { return false; } }, hint: 'The full Login URL from your configuration, starting with https://' },
    ] },
  { id: 'youtube', label: 'YouTube (Google)', platform: 'youtube', where: 'console.cloud.google.com → APIs & Services → Credentials → your OAuth client', link: 'https://console.cloud.google.com/apis/credentials',
    checks: [
      { key: 'GOOGLE_OAUTH_CLIENT_ID', label: 'Client ID', test: (v) => /\.apps\.googleusercontent\.com$/.test(v), hint: 'Ends with .apps.googleusercontent.com' },
      { key: 'GOOGLE_OAUTH_CLIENT_SECRET', label: 'Client secret', test: (v) => /^GOCSPX-[\w-]{20,}$/.test(v), hint: 'Starts with GOCSPX-' },
    ] },
  { id: 'ai', label: 'AI (ideas, captions, auto captions)', where: 'aistudio.google.com → Get API key, and console.groq.com → API Keys', link: 'https://aistudio.google.com/app/apikey',
    checks: [
      { key: 'GEMINI_API_KEY', label: 'Gemini key', test: (v) => /^AIza[\w-]{30,}$/.test(v), hint: 'Starts with AIza' },
      { key: 'GROQ_API_KEY', label: 'Groq key (auto captions)', test: (v) => /^gsk_\w{20,}$/.test(v), hint: 'Starts with gsk_' },
    ] },
];

function inspect(c: Check) {
  const raw = Deno.env.get(c.key);
  if (raw == null || raw === '') return { ok: false, problem: 'Missing. Add it in Supabase → Edge Functions → Secrets.' };
  const clean = raw.replace(/[^\x21-\x7E]/g, '');
  if (!clean) return { ok: false, problem: 'It holds hidden dots (••••), not the real key. Click Show / the eye icon first, then copy.' };
  if (clean !== raw.trim()) return { ok: c.test(clean), problem: c.test(clean) ? undefined : 'Has odd characters in it. Paste it again.', note: 'Had extra spaces or line breaks (handled automatically).' };
  return c.test(clean) ? { ok: true } : { ok: false, problem: `Doesn’t look right. ${c.hint}` };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const caller = await getCaller(req);
  if (!caller) return errorJson('AUTH', 'Please sign in again.', 401);
  const groups = GROUPS.map((g) => {
    const checks = g.checks.map((c) => ({ key: c.key, label: c.label, ...inspect(c) }));
    return { ...g, checks, ready: checks.every((c) => c.ok) };
  });
  const platforms = Object.fromEntries(groups.filter((g) => g.platform).map((g) => [g.platform, g.ready]));
  const { data: prof } = await admin.from('profiles').select('is_admin').eq('id', caller.user.id).maybeSingle();
  if (!prof?.is_admin) return json({ platforms });
  return json({
    platforms,
    groups: groups.map(({ id, label, where, link, checks, ready }) => ({ id, label, where, link, ready, checks: checks.map(({ key, label, ok, problem, note }) => ({ key, label, ok, problem, note })) })),
    checked_at: new Date().toISOString(),
  });
});
