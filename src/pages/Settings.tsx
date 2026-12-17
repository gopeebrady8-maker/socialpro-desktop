import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useApp, PLANS, USD_PRICE } from '@/context/app';
import { callFn } from '@/lib/api';
import { resetDemo } from '@/lib/store';
import { DEMO_MODE } from '@/lib/env';
import { openExternal } from '@/lib/desktop';
import { Button, Card, cx, DesignedBy, H1, H2, Input, Toggle } from '@/components/ui';

const TABS = [['account', 'Account'], ['billing', 'Plan & billing'], ['notifications', 'Notifications'], ['appearance', 'Appearance'], ['privacy', 'Privacy & data']] as const;
type Tab = (typeof TABS)[number][0];

export default function Settings() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) ?? 'billing';
  const { user, signOut, plan, trialDaysLeft, dark, setDark, reduceMotion, setReduceMotion, toast } = useApp();
  const [notif, setNotif] = useState(() => localStorage.getItem('sp:notify') !== 'false');
  const [confirm, setConfirm] = useState('');

  return (
    <div className="flex flex-col gap-[22px]">
      <H1>Settings</H1>
      <div className="flex flex-wrap items-start gap-5">
        <aside className="flex min-w-0 flex-[1_1_220px] flex-col gap-1">
          {TABS.map(([k, l]) => (
            <button key={k} type="button" onClick={() => setParams({ tab: k })} className={cx('min-h-[46px] rounded-[14px] px-4 text-left text-sm', tab === k ? 'bg-fg font-semibold text-bg' : 'font-medium hover:bg-tint')}>{l}</button>
          ))}
          <div className="mt-5 flex flex-col gap-1.5 rounded-[18px] border border-edge p-4 text-xs text-mute">SocialPro {__APP_VERSION__}<DesignedBy /></div>
        </aside>
        <section className="flex min-w-0 flex-[4_1_700px] flex-col gap-4">
          {tab === 'billing' && (<>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-ink px-[22px] py-[18px] text-paper">
              <span className="text-[15px]"><strong className="text-cherry-light">{trialDaysLeft != null ? `${plan.name} free trial` : `${plan.name} plan`}</strong>{trialDaysLeft != null ? ` · ${trialDaysLeft} days left. No card needed until you choose a plan.` : ''}</span>
              <span className="text-[13px] opacity-70">Card payments open soon</span>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(250px,1fr))] gap-4">
              {PLANS.map((p) => {
                const hl = p.tier === plan.tier;
                const items = [`${p.max_brands} brand${p.max_brands > 1 ? 's' : ''}`, p.ai_captions_per_month ? `${p.ai_captions_per_month} AI captions a month` : 'Unlimited AI captions', 'Content calendar + hashtags', p.campaigns && 'Campaigns', p.analytics && 'Analytics and video insights', p.client_reports && 'Client PDF reports with your logo', p.team_members && 'Team members'].filter(Boolean) as string[];
                return (
                  <div key={p.tier} className={cx('lift flex flex-col gap-3.5 rounded-card p-6', hl ? 'bg-cherry text-white' : 'border border-edge bg-card')}>
                    <div className="flex items-center justify-between"><span className="font-display text-[22px] font-extrabold">{p.name}</span>{hl && <span className="text-[11px] font-bold uppercase tracking-wide">Current</span>}</div>
                    <div><span className="font-display text-5xl font-extrabold tracking-[-0.04em]">${USD_PRICE[p.tier]}</span><span className="text-sm opacity-70"> / month</span>
                      <div className="mt-1 text-xs opacity-70">R{p.price_zar_cents / 100} / month in South Africa</div></div>
                    <ul className="flex flex-col gap-2">{items.map((it) => <li key={it} className="flex gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 flex-none" strokeWidth={2.4} />{it}</li>)}</ul>
                    <Button variant="dark" className="mt-auto" onClick={() => toast('Payments open soon. You keep Pro during your trial.')}>{hl ? 'Keep ' + p.name : 'Choose ' + p.name}</Button>
                  </div>
                );
              })}
            </div>
          </>)}

          {tab === 'account' && (
            <Card className="flex flex-col gap-3">
              <H2>Account</H2>
              <div className="text-sm"><span className="text-mute">Signed in as</span> <strong>{user?.email}</strong></div>
              <div className="flex gap-2"><Button variant="dark" onClick={signOut}>Sign out</Button>
                {DEMO_MODE && <Button onClick={async () => { await resetDemo(); toast('Demo data reset'); }}>Reset demo data</Button>}</div>
            </Card>
          )}

          {tab === 'notifications' && (
            <Card className="flex flex-col divide-y divide-edge">
              <H2 className="pb-3">Notifications</H2>
              <Toggle checked={notif} onChange={(v) => { setNotif(v); localStorage.setItem('sp:notify', String(v)); }} label="Post due reminders" note="Desktop notification 15 minutes before a post is due" />
            </Card>
          )}

          {tab === 'appearance' && (
            <Card className="flex flex-col gap-4">
              <H2>Appearance</H2>
              <div className="text-sm font-semibold">Theme</div>
              <div role="radiogroup" aria-label="Theme" className="grid max-w-[560px] grid-cols-2 gap-3">
                {([[false, 'Light', 'Off-white, best in daylight'], [true, 'Dark', 'Graphite, easy on the eyes next to video editors']] as const).map(([isDark, label, note]) => (
                  <button key={label} type="button" role="radio" aria-checked={dark === isDark} onClick={() => setDark(isDark)}
                    className={cx('flex flex-col gap-2.5 rounded-[20px] border-2 p-3 text-left transition', dark === isDark ? 'border-fg' : 'border-edge hover:border-mute')}>
                    <span className={cx('flex h-[84px] gap-1.5 rounded-[14px] p-2', isDark ? 'bg-[#0F1012]' : 'bg-[#F3F3F0]')}>
                      <span className={cx('w-1/4 rounded-[8px]', isDark ? 'bg-[#282A30]' : 'bg-white')} />
                      <span className="flex flex-1 flex-col gap-1.5">
                        <span className={cx('h-3 w-2/3 rounded-full', isDark ? 'bg-[#3A3C42]' : 'bg-[#E3E3DE]')} />
                        <span className={cx('flex-1 rounded-[8px]', isDark ? 'bg-[#1A1B1E]' : 'bg-white')} />
                        <span className="h-3 w-1/3 rounded-full bg-cherry" />
                      </span>
                    </span>
                    <span><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-mute">{note}</span></span>
                  </button>
                ))}
              </div>
              <div className="divide-y divide-edge border-t border-edge pt-1">
                <Toggle checked={reduceMotion} onChange={setReduceMotion} label="Reduce motion" note="Fewer animations" />
              </div>
            </Card>
          )}

          {tab === 'privacy' && (
            <Card className="flex flex-col gap-3.5">
              <H2>Privacy and your data</H2>
              <p className="max-w-[640px] text-sm leading-relaxed text-mute">Your posts, media and stats are private to you and the team members you invite. Social accounts are connected with read-only access to stats, and you can disconnect them at any time.</p>
              <div className="flex flex-wrap gap-2.5">
                <Button onClick={() => openExternal('https://btdesign.co.za/socialpro/privacy')}>Privacy policy</Button>
                <Button onClick={() => openExternal('https://btdesign.co.za/socialpro/terms')}>Terms of service</Button>
              </div>
              <div className="mt-2 flex flex-wrap items-end justify-between gap-3 rounded-[20px] bg-amber/15 p-[18px]">
                <div><div className="font-bold">Delete account and data</div><div className="mt-1 text-[13px] text-mute">Removes your brands, posts, media and connected accounts permanently. Type DELETE to confirm.</div>
                  <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} className="mt-2 max-w-[200px]" aria-label="Type DELETE to confirm" /></div>
                <Button variant="dark" disabled={confirm !== 'DELETE'} onClick={async () => { try { await callFn('delete-account', { confirm: 'DELETE' }); await signOut(); } catch (e) { toast((e as Error).message, 'error'); } }}>Delete my account</Button>
              </div>
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
