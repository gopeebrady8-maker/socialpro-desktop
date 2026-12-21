import { useMemo, useState, type FormEvent } from 'react';
import { Check, Eye, EyeOff, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { DEMO_MODE, isTauri } from '@/lib/env';
import { openExternal } from '@/lib/desktop';
import { useApp } from '@/context/app';
import { cx, DesignedBy } from '@/components/ui';
import { LogoMark } from '@/components/Logo';

function strength(pw: string) {
  if (!pw) return null;
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return [['Weak', 'bg-amber', '25%'], ['Weak', 'bg-amber', '25%'], ['Fair', 'bg-amber', '50%'], ['Good', 'bg-[#3B7DD8]', '75%'], ['Strong', 'bg-[#1E7A3C]', '100%']][s];
}

function Floating({ id, label, type, value, onChange, right, autoComplete }: { id: string; label: string; type: string; value: string; onChange: (v: string) => void; right?: React.ReactNode; autoComplete?: string }) {
  const [focus, setFocus] = useState(false);
  const up = focus || value.length > 0;
  return (
    <div className="relative">
      <label htmlFor={id} className={cx('pointer-events-none absolute left-4 transition-all', up ? 'top-2 text-[11px]' : 'top-[19px] text-[15px]', focus ? 'text-accent' : 'text-mute')}>{label}</label>
      <input id={id} type={type} value={value} autoComplete={autoComplete} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onChange={(e) => onChange(e.target.value)}
        className={cx('h-[58px] w-full rounded-[14px] border-[1.5px] bg-white/75 px-4 pb-1.5 pt-[22px] text-[15px] font-medium text-ink transition-colors focus:outline-none', right && 'pr-14', focus ? 'border-ink' : 'border-ink/15')} />
      {right}
    </div>
  );
}

export default function Login() {
  const { enterDemo } = useApp();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [eye, setEye] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'loading' | 'done'>('idle');
  const [err, setErr] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);
  const st = useMemo(() => strength(pw), [pw]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (DEMO_MODE) { setPhase('loading'); setTimeout(() => setPhase('done'), 900); setTimeout(enterDemo, 1500); return; }
    setPhase('loading');
    const { error, data } = mode === 'in'
      ? await supabase!.auth.signInWithPassword({ email, password: pw })
      : await supabase!.auth.signUp({ email, password: pw, options: { emailRedirectTo: isTauri ? 'socialpro://auth-callback' : window.location.origin + window.location.pathname } });
    if (error) { setPhase('idle'); setErr(error.message); return; }
    if (mode === 'up' && !data.session) { setPhase('idle'); setCheckEmail(true); return; }
    setPhase('done');
  };

  const google = async () => {
    if (DEMO_MODE) return enterDemo();
    const { data, error } = await supabase!.auth.signInWithOAuth({
      provider: 'google',
      // Desktop: open the browser and come back by deep link. Web/phone: just go to Google and back to this page.
      options: { redirectTo: isTauri ? 'socialpro://auth-callback' : window.location.origin + window.location.pathname, skipBrowserRedirect: isTauri },
    });
    if (error) return setErr(error.message);
    if (!data.url || !isTauri) return;
    try {
      await openExternal(data.url); // the deep link brings the code back to the app
    } catch (e) {
      setErr('Could not open your browser for Google sign-in. ' + (e instanceof Error ? e.message : String(e)));
    }
  };

  return (
    <div className="relative flex h-full flex-col overflow-y-auto overflow-x-hidden bg-paper text-ink md:flex-row md:overflow-hidden" data-tauri-drag-region>
      <div aria-hidden className="absolute left-1/2 top-[15%] h-[520px] w-[520px] animate-[pulse_10s_ease-in-out_infinite] rounded-full bg-[radial-gradient(circle_at_35%_30%,#FFC2CC,#E11D48_45%,transparent_72%)] blur-[10px]" />
      <div aria-hidden className="absolute bottom-[-60px] right-[8%] h-[300px] w-[300px] rounded-full bg-[radial-gradient(circle,rgba(15,16,18,.5),transparent_70%)] blur-[14px]" />

      <div className="relative z-[1] flex flex-none flex-col justify-between gap-6 p-6 pt-[calc(24px+env(safe-area-inset-top))] md:flex-1 md:gap-0 md:p-16" data-tauri-drag-region>
        <div className="flex items-center gap-2.5">
          <LogoMark size={40} />
          <span className="font-display text-[19px] font-extrabold tracking-[-0.02em]">Social<span className="text-cherry-ink">Pro</span></span>
        </div>
        <div>
          <h1 className="font-display text-[clamp(40px,7vw,92px)] font-extrabold leading-[.9] tracking-[-0.05em]">Welcome to<br />Social<span className="text-cherry-ink">Pro</span></h1>
          <p className="mt-4 max-w-[420px] text-[15px] leading-relaxed text-muted md:mt-6 md:text-[17px]">Ideas, captions, a weekly calendar and results for every brand you run. Made for small businesses everywhere.</p>
        </div>
        <div className="hidden items-center justify-between gap-4 text-[13px] text-muted md:flex">
          <span>Privacy-first · Your data stays yours</span>
          <DesignedBy tone="light" />
        </div>
      </div>

      <div className="relative z-[1] flex w-full items-center justify-center px-4 pb-[calc(24px+env(safe-area-inset-bottom))] md:w-[520px] md:px-0 md:pb-0">
        <form onSubmit={submit} className="glass flex w-full max-w-[420px] flex-col gap-4 rounded-[28px] p-6 shadow-[0_30px_70px_rgba(0,0,0,.12)] md:rounded-[32px] md:p-9">
          {checkEmail ? (
            <div className="flex flex-col gap-3 py-10 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-cherry text-white"><Check /></div>
              <div className="font-display text-3xl font-extrabold">Check your email</div>
              <p className="text-sm text-muted">We sent a link to {email}. Open it on this device to finish signing up.</p>
            </div>
          ) : (<>
            <div>
              <div className="font-display text-[30px] font-extrabold tracking-[-0.03em]">{mode === 'in' ? 'Sign in' : 'Start your free trial'}</div>
              <div className="mt-1.5 text-sm text-muted">{mode === 'in' ? 'Sign in to plan this week’s posts.' : '7 days of Pro, no card needed.'}</div>
            </div>
            <button type="button" onClick={google} className="flex min-h-12 items-center justify-center gap-2.5 rounded-[14px] border border-ink/15 bg-white/80 text-sm font-semibold">
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.6a4.8 4.8 0 0 1-2.1 3.1v2.6h3.4c2-1.8 3.1-4.5 3.1-7.5z" /><path fill="#34A853" d="M12 22c2.8 0 5.2-.9 6.9-2.5l-3.4-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.7v2.7A10 10 0 0 0 12 22z" /><path fill="#FBBC05" d="M6.2 13.6a6 6 0 0 1 0-3.8V7.1H2.7a10 10 0 0 0 0 9.2z" /><path fill="#EA4335" d="M12 5.9c1.5 0 2.9.5 4 1.6l3-3A10 10 0 0 0 2.7 7.1l3.5 2.7C7 7.7 9.3 5.9 12 5.9z" /></svg>
              Continue with Google
            </button>
            <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-ink/10" />or with email<span className="h-px flex-1 bg-ink/10" /></div>
            <Floating id="email" label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
            <Floating id="pw" label="Password" type={eye ? 'text' : 'password'} value={pw} onChange={setPw} autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              right={<button type="button" aria-label={eye ? 'Hide password' : 'Show password'} onClick={() => setEye(!eye)} className="absolute right-2 top-2 grid h-11 w-11 place-items-center text-muted">{eye ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}</button>} />
            {mode === 'up' && (
              <div className="flex items-center gap-2.5">
                <div className="h-1.5 flex-1 overflow-hidden rounded bg-ink/10"><div className={cx('h-1.5 rounded transition-all', st?.[1])} style={{ width: st?.[2] ?? '0%' }} /></div>
                <span className="w-14 text-right text-xs text-muted">{st?.[0]}</span>
              </div>
            )}
            {err && <div role="alert" className="rounded-xl bg-amber/20 px-3 py-2 text-sm text-ink">{err}</div>}
            <button type="submit" disabled={phase !== 'idle'}
              className={cx('mx-auto mt-2 flex h-[52px] items-center justify-center rounded-full font-semibold text-white shadow-[0_12px_26px_rgba(225,29,72,.28)] transition-all duration-300', phase === 'idle' ? 'w-full bg-cherry' : 'w-[52px]', phase === 'done' ? 'bg-[#1E7A3C]' : 'bg-cherry')}>
              {phase === 'idle' && (mode === 'in' ? 'Sign in' : 'Create account')}
              {phase === 'loading' && <Loader2 className="h-5 w-5 animate-spin" aria-label="Signing in" />}
              {phase === 'done' && <Check className="h-5 w-5" strokeWidth={3} aria-label="Signed in" />}
            </button>
            <div className="text-center text-[13px] text-muted">
              {mode === 'in' ? <>New here? <button type="button" className="font-semibold text-cherry-ink" onClick={() => setMode('up')}>Start your 7-day free trial</button></>
                : <>Have an account? <button type="button" className="font-semibold text-cherry-ink" onClick={() => setMode('in')}>Sign in</button></>}
            </div>
            {DEMO_MODE && <button type="button" onClick={enterDemo} className="text-xs text-muted underline">Explore the demo without signing in</button>}
          </>)}
        </form>
      </div>
    </div>
  );
}
