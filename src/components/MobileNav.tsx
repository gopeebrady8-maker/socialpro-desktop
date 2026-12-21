import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, LayoutGrid, Lightbulb, MoreHorizontal, PenLine, Shield, X } from 'lucide-react';
import { useApp } from '@/context/app';
import { NAV } from './Sidebar';
import { cx, DesignedBy } from './ui';

const TABS = [
  { to: '/', label: 'Home', icon: LayoutGrid },
  { to: '/ideas', label: 'Ideas', icon: Lightbulb },
  { to: '/create', label: 'Create', icon: PenLine },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
];

/** Phone menu: four tabs along the bottom, everything else under More. */
export function MobileNav() {
  const { trialDaysLeft, plan, user } = useApp();
  const [more, setMore] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  const rest = [...NAV.filter((n) => !TABS.some((t) => t.to === n.to)), ...(user?.isAdmin ? [{ to: '/admin', label: 'Admin', icon: Shield }] : [])];
  const inRest = rest.some((n) => loc.pathname.startsWith(n.to));
  useEffect(() => setMore(false), [loc.pathname]);
  const go = (to: string) => { setMore(false); nav(to); };

  return (
    <>
      <nav aria-label="Main" className="glass fixed inset-x-3 z-40 flex !bg-card/95 items-stretch justify-around rounded-[24px] px-1 py-1.5 shadow-[0_12px_40px_rgba(0,0,0,.14)]" style={{ bottom: 'calc(10px + env(safe-area-inset-bottom))' }}>
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'} onClick={() => setMore(false)}
            className={({ isActive }) => cx('flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-[18px] py-1.5 text-[11px] font-medium', isActive && !more ? 'bg-fg text-bg' : 'text-mute')}>
            <t.icon className="h-5 w-5" strokeWidth={1.8} />{t.label}
          </NavLink>
        ))}
        <button type="button" onClick={() => setMore(!more)} aria-expanded={more}
          className={cx('flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-[18px] py-1.5 text-[11px] font-medium', more || inRest ? 'bg-fg text-bg' : 'text-mute')}>
          {more ? <X className="h-5 w-5" strokeWidth={1.8} /> : <MoreHorizontal className="h-5 w-5" strokeWidth={1.8} />}More
        </button>
      </nav>
      {more && (
        <div className="fixed inset-0 z-30 bg-black/30" onClick={() => setMore(false)}>
          <div className="glass absolute inset-x-3 flex flex-col gap-1 rounded-[24px] !bg-card p-3 shadow-lift" style={{ bottom: 'calc(84px + env(safe-area-inset-bottom))' }} onClick={(e) => e.stopPropagation()}>
            {rest.map((n) => (
              <button key={n.to} type="button" onClick={() => go(n.to)}
                className={cx('flex h-12 items-center gap-3 rounded-[14px] px-3 text-left text-sm font-medium', loc.pathname.startsWith(n.to) ? 'bg-fg text-bg' : 'hover:bg-tint')}>
                <n.icon className="h-5 w-5 flex-none" strokeWidth={1.8} />
                <span className="flex-1">{n.label}</span>
                {n.to === '/editor' && <span className="text-[11px] opacity-60">Best on the desktop app</span>}
              </button>
            ))}
            <button type="button" onClick={() => go('/settings?tab=billing')} className="mt-1 rounded-[14px] bg-ink px-4 py-3 text-left text-paper">
              <span className="block font-display text-sm font-bold">{trialDaysLeft != null ? `${plan.name} trial · ${trialDaysLeft} day${trialDaysLeft === 1 ? '' : 's'} left` : `${plan.name} plan`}</span>
              <span className="text-xs opacity-75">Choose a plan</span>
            </button>
            <DesignedBy compact className="justify-center pt-1" />
          </div>
        </div>
      )}
    </>
  );
}
