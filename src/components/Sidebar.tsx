import { NavLink, useLocation } from 'react-router-dom';
import { BarChart3, CalendarDays, Clapperboard, ChevronRight, Flag, Hash, LayoutGrid, Layers, Lightbulb, PenLine, Shield, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '@/context/app';
import { cx, DesignedBy } from './ui';
import { LogoMark } from './Logo';

export const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid },
  { to: '/ideas', label: 'Ideas', icon: Lightbulb },
  { to: '/create', label: 'Create', icon: PenLine },
  { to: '/editor', label: 'Video editor', icon: Clapperboard },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/campaigns', label: 'Campaigns', icon: Flag },
  { to: '/hashtags', label: 'Hashtags', icon: Hash },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/brands', label: 'Brands', icon: Layers },
  { to: '/settings', label: 'Settings', icon: SlidersHorizontal },
];

export function Sidebar() {
  const { trialDaysLeft, plan, user } = useApp();
  const [openPref, setOpen] = useState<boolean>(() => localStorage.getItem('sp:sideOpen') !== 'false');
  const loc = useLocation();
  // Inside a video project the menu shrinks to icons, so the editor gets the room.
  const inEditor = /^\/editor\/.+/.test(loc.pathname);
  const open = openPref && !inEditor;
  const items = user?.isAdmin ? [...NAV, { to: '/admin', label: 'Admin', icon: Shield }] : NAV;
  const activeIndex = Math.max(0, items.findIndex((n) => (n.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(n.to))));
  const toggle = () => { if (inEditor) return; setOpen(!openPref); localStorage.setItem('sp:sideOpen', String(!openPref)); };

  return (
    <nav aria-label="Main" className={cx('glass relative z-20 flex h-full flex-none flex-col gap-3.5 rounded-[30px] px-3 py-3.5 shadow-[0_20px_50px_rgba(0,0,0,.08)] transition-[width] duration-300', open ? 'w-[236px]' : 'w-[72px]')}>
      <div className="flex items-center gap-2.5 px-1.5 py-1">
        <LogoMark size={38} />
        {open && <span className="whitespace-nowrap font-display text-[17px] font-extrabold tracking-[-0.02em]">Social<span className="text-accent">Pro</span></span>}
      </div>
      <button type="button" onClick={toggle} aria-label={open ? 'Collapse menu' : 'Expand menu'}
        className="absolute -right-3.5 top-[22px] grid h-7 w-7 place-items-center rounded-full border border-edge bg-card shadow">
        <ChevronRight className={cx('h-3 w-3 transition-transform', open && 'rotate-180')} strokeWidth={2.5} />
      </button>

      {/* The menu scrolls on its own if the window is short, so the plan card and credit always stay visible */}
      <div className={cx('-mx-1 min-h-0 flex-1 px-1', open && 'overflow-y-auto')}>
      <div className="relative flex flex-col gap-1">
        <div aria-hidden className="absolute inset-x-0 h-11 rounded-[14px] bg-fg transition-[top] duration-[400ms] [transition-timing-function:cubic-bezier(.3,1.4,.5,1)]" style={{ top: activeIndex * 48 }} />
        {items.map((n, i) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} aria-label={n.label}
            className={cx('group relative z-[1] flex h-11 items-center gap-3 rounded-[14px] px-3 text-sm font-medium transition-colors', i === activeIndex ? 'text-bg' : 'text-mute hover:text-fg')}>
            <n.icon className="h-5 w-5 flex-none" strokeWidth={1.8} />
            {open && <span className="flex-1 whitespace-nowrap">{n.label}</span>}
            {!open && <span className="tip">{n.label}</span>}
          </NavLink>
        ))}
      </div>
      </div>
      {open && (
        <div className="relative flex flex-none flex-col gap-2 overflow-hidden rounded-[20px] bg-ink p-4 text-paper [@media(max-height:760px)]:gap-1.5 [@media(max-height:760px)]:p-3">
          <div aria-hidden className="absolute -right-8 -top-8 h-[90px] w-[90px] animate-[spin_18s_linear_infinite] rounded-full border-[10px] border-cherry/60 border-r-transparent" />
          <div className="relative font-display text-base font-bold leading-tight">
            {trialDaysLeft != null ? <>{plan.name} trial<br />{trialDaysLeft} day{trialDaysLeft === 1 ? '' : 's'} left</> : <>{plan.name} plan</>}
          </div>
          <div className="text-xs opacity-75 [@media(max-height:760px)]:hidden">{plan.max_brands} brand{plan.max_brands > 1 ? 's' : ''} · {plan.ai_captions_per_month ?? 'Unlimited'} AI captions</div>
          <NavLink to="/settings?tab=billing" className="rounded-xl bg-cherry py-2.5 text-center text-[13px] font-semibold text-white">Choose a plan</NavLink>
        </div>
      )}

      <DesignedBy compact={!open} className="flex-none justify-center pb-0.5" />
    </nav>
  );
}
