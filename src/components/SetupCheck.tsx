import { CheckCircle2, ExternalLink, RefreshCw, XCircle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useSetupStatus } from '@/lib/setup';
import { openExternal } from '@/lib/desktop';
import { Button, Card, H2 } from './ui';
import { cx } from './ui';

const SECRETS_URL = 'https://supabase.com/dashboard/project/qxohmpnqlwsnezrrrqee/functions/secrets';

/** Admin: is every key in place? Shows ✓ / ✗ per key with a plain fix, never the key itself. */
export function SetupCheck() {
  const { status, error, loading, refresh } = useSetupStatus();
  const groups = status?.groups ?? [];
  const bad = groups.reduce((n, g) => n + g.checks.filter((c) => !c.ok).length, 0);

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <H2>Setup check</H2>
          <p className="mt-1 text-sm text-mute">
            {error ? 'Couldn’t run the check. Try again in a moment.'
              : !status ? 'Checking your keys…'
              : !groups.length ? 'Your keys are checked automatically. (Details show for admins only.)'
              : bad === 0 ? 'Everything is set up. All platforms can connect.'
              : `${bad} key${bad === 1 ? '' : 's'} need${bad === 1 ? 's' : ''} fixing. Customers see “Coming soon” for those platforms until then.`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" icon={<ExternalLink className="h-3.5 w-3.5" />} onClick={() => openExternal(SECRETS_URL)}>Open Supabase secrets</Button>
          <Button size="sm" variant="primary" loading={loading} icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={refresh}>Check again</Button>
        </div>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-3">
        {groups.map((g) => (
          <div key={g.id} className={cx('flex flex-col gap-2.5 rounded-[18px] border p-4', g.ready ? 'border-edge' : 'border-cherry/40 bg-cherry/5')}>
            <div className="flex items-center gap-2">
              {g.ready ? <CheckCircle2 className="h-5 w-5 text-[#1E7A3C]" /> : <XCircle className="h-5 w-5 text-cherry" />}
              <span className="font-semibold">{g.label}</span>
              <span className={cx('ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold', g.ready ? 'bg-[#1E7A3C]/10 text-[#1E7A3C]' : 'bg-cherry/10 text-cherry-ink')}>{g.ready ? 'Ready' : 'Needs fixing'}</span>
            </div>
            <ul className="flex flex-col gap-1.5">
              {g.checks.map((c) => (
                <li key={c.key} className="text-sm">
                  <div className="flex items-center gap-2">
                    <span aria-hidden className={c.ok ? 'text-[#1E7A3C]' : 'text-cherry'}>{c.ok ? '✓' : '✗'}</span>
                    <span>{c.label}</span>
                    <code className="ml-auto truncate text-[10px] text-mute">{c.key}</code>
                  </div>
                  {!c.ok && c.problem && <p className="ml-5 mt-0.5 text-xs text-cherry-ink">{c.problem}</p>}
                  {c.ok && c.note && <p className="ml-5 mt-0.5 text-xs text-mute">{c.note}</p>}
                </li>
              ))}
            </ul>
            {!g.ready && (
              <div className="mt-auto rounded-xl bg-tint p-2.5 text-xs leading-relaxed text-mute">
                <b className="text-fg">Where to get it:</b> {g.where}.
                <button type="button" className="ml-1 font-semibold text-accent underline" onClick={() => openExternal(g.link)}>Open</button>
                <br />Copy the real key (letters and numbers, not ••••), then paste it into the matching secret in Supabase and press Check again.
              </div>
            )}
          </div>
        ))}
      </div>
      {status?.checked_at && <p className="text-[11px] text-mute">Checked {formatDistanceToNow(new Date(status.checked_at))} ago. Keys are never shown here.</p>}
    </Card>
  );
}
