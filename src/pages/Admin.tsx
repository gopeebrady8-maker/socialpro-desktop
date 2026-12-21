import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { DEMO_MODE } from '@/lib/env';
import { Card, H1, H2, Toggle } from '@/components/ui';
import { SetupCheck } from '@/components/SetupCheck';

interface Row { id: string; full_name: string | null; created_at: string; trial_ends_at: string; tier: string; brands: number; ai_calls_this_month: number }
interface Flag { key: string; enabled: boolean; description: string | null }

/** Role-protected (profiles.is_admin + RLS): users, subscriptions, AI usage, feature flags. */
export default function Admin() {
  const [rows, setRows] = useState<Row[]>([]);
  const [flags, setFlags] = useState<Flag[]>([]);
  useEffect(() => {
    if (DEMO_MODE || !supabase) {
      setRows([{ id: '1', full_name: 'Demo user', created_at: new Date().toISOString(), trial_ends_at: new Date(Date.now() + 5 * 86400000).toISOString(), tier: 'pro', brands: 1, ai_calls_this_month: 42 }]);
      setFlags([{ key: 'social_connect', enabled: true, description: 'Connect social accounts and pull video stats' }, { key: 'direct_publish', enabled: false, description: 'Phase 2: publish posts straight to platforms' }, { key: 'payments', enabled: false, description: 'Turn on PayFast / Paystack checkout' }]);
      return;
    }
    void supabase.from('admin_overview').select('*').order('created_at', { ascending: false }).then(({ data }) => setRows((data as Row[]) ?? []));
    void supabase.from('feature_flags').select('*').then(({ data }) => setFlags((data as Flag[]) ?? []));
  }, []);
  const setFlag = async (k: string, v: boolean) => {
    setFlags((f) => f.map((x) => (x.key === k ? { ...x, enabled: v } : x)));
    if (supabase) await supabase.from('feature_flags').update({ enabled: v, updated_at: new Date().toISOString() }).eq('key', k);
  };
  return (
    <div className="flex flex-col gap-[22px]">
      <H1>Admin</H1>
      <SetupCheck />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4">
        {[['Users', rows.length], ['Paying or trial', rows.filter((r) => r.tier !== 'starter').length], ['AI calls this month', rows.reduce((s, r) => s + r.ai_calls_this_month, 0)], ['Brands', rows.reduce((s, r) => s + r.brands, 0)]].map(([l, v]) => (
          <Card key={l as string} className="p-5"><div className="text-xs text-mute">{l}</div><div className="mt-1 font-display text-4xl font-extrabold">{v}</div></Card>
        ))}
      </div>
      <Card className="overflow-x-auto"><H2 className="mb-3">Users</H2>
        <table className="w-full min-w-[640px] text-sm"><thead><tr className="text-left text-xs text-mute"><th className="py-2">Name</th><th>Plan</th><th>Brands</th><th>AI calls (month)</th><th>Joined</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id} className="border-t border-edge"><td className="py-2.5 font-semibold">{r.full_name ?? r.id.slice(0, 8)}</td><td className="capitalize">{r.tier}</td><td>{r.brands}</td><td>{r.ai_calls_this_month}</td><td>{new Date(r.created_at).toLocaleDateString('en-ZA')}</td></tr>)}</tbody></table>
      </Card>
      <Card className="flex flex-col divide-y divide-edge"><H2 className="pb-3">Feature flags</H2>
        {flags.map((f) => <Toggle key={f.key} checked={f.enabled} onChange={(v) => setFlag(f.key, v)} label={f.key} note={f.description ?? undefined} />)}
      </Card>
    </div>
  );
}
