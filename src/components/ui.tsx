import { forwardRef, useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import { PLATFORMS, type Platform } from '@shared/platforms';
import { PLATFORM_BG, PLATFORM_ICON } from '@shared/platformIcons';
import type { PostStatus } from '@shared/types';
import btCherry from '@/assets/bt-logo-cherry.png';
import btCherryLight from '@/assets/bt-logo-cherry-light.png';
import { useApp } from '@/context/app';
import { openExternal } from '@/lib/desktop';

export const cx = (...c: unknown[]) => c.filter((x): x is string => typeof x === 'string' && x.length > 0).join(' ');

type BtnVariant = 'primary' | 'dark' | 'outline' | 'ghost' | 'soft';
const btn: Record<BtnVariant, string> = {
  primary: 'bg-cherry text-white shadow-[0_12px_26px_rgba(225,29,72,.28)] hover:brightness-110',
  dark: 'bg-fg text-bg hover:opacity-90',
  outline: 'border border-edge bg-transparent text-fg hover:bg-tint',
  ghost: 'bg-transparent text-fg hover:bg-tint',
  soft: 'bg-tint text-fg hover:brightness-95',
};
export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' | 'lg'; loading?: boolean; icon?: ReactNode }>(
  ({ variant = 'outline', size = 'md', loading, icon, className, children, disabled, ...p }, ref) => (
    <button ref={ref} type="button" disabled={disabled || loading} {...p}
      className={cx('inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'min-h-9 px-3.5 text-xs' : size === 'lg' ? 'min-h-12 px-6 text-[15px]' : 'min-h-11 px-5 text-sm', btn[variant], className)}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}{children}
    </button>
  ));

export const AiButton = (p: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; size?: 'sm' | 'md' | 'lg' }) =>
  <Button variant="primary" icon={<Sparkles className="h-4 w-4" />} {...p} />;

export function Card({ className, children, as: As = 'section', ...p }: { className?: string; children: ReactNode; as?: 'section' | 'div' | 'aside' | 'article' } & Record<string, unknown>) {
  return <As className={cx('rounded-card bg-card p-6 shadow-card', className)} {...p}>{children}</As>;
}

export const H1 = ({ children, className }: { children: ReactNode; className?: string }) =>
  <h1 className={cx('font-display text-[clamp(40px,5vw,72px)] font-extrabold leading-[.92] tracking-[-0.045em] [word-spacing:.1em]', className)}>{children}</h1>;
export const Accent = ({ children }: { children: ReactNode }) =>
  <span className="font-serif font-normal italic tracking-[-0.02em] text-accent">{children}</span>;
export const H2 = ({ children, className }: { children: ReactNode; className?: string }) =>
  <h2 className={cx('font-display text-2xl font-extrabold tracking-[-0.02em]', className)}>{children}</h2>;

export function Pill({ active, children, onClick, className }: { active?: boolean; children: ReactNode; onClick?: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cx('min-h-9 rounded-full px-3.5 text-[13px] font-semibold transition', active ? 'bg-fg text-bg' : 'border border-edge text-fg hover:bg-tint', className)}>
      {children}
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1 rounded-full bg-tint p-1" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} type="button" onClick={() => onChange(o.value)}
          className={cx('min-h-9 rounded-full px-4 text-[13px] font-semibold transition', value === o.value ? 'bg-card shadow' : 'text-mute hover:text-fg')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, note }: { checked: boolean; onChange: (v: boolean) => void; label: string; note?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className="flex min-h-[52px] w-full items-center justify-between gap-3 text-left">
      <span><span className="block text-sm font-semibold">{label}</span>{note && <span className="mt-0.5 block text-xs text-mute">{note}</span>}</span>
      <span className={cx('relative h-[26px] w-11 flex-none rounded-full transition', checked ? 'bg-fg' : 'bg-edge')}>
        <span className={cx('absolute top-[3px] h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[21px]' : 'left-[3px]')} />
      </span>
    </button>
  );
}

const fieldCls = 'w-full rounded-[14px] border border-edge bg-tint/50 px-3.5 text-[15px] text-fg placeholder:text-mute/70 focus:border-fg focus:outline-none';
export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="flex flex-col gap-2 text-xs font-semibold text-mute">{label}{children}{hint && <span className="font-normal">{hint}</span>}</label>
);
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>((p, ref) => <input ref={ref} {...p} className={cx(fieldCls, 'min-h-[46px]', p.className)} />);
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>((p, ref) => <textarea ref={ref} {...p} className={cx(fieldCls, 'resize-y py-3 leading-relaxed', p.className)} />);
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(fieldCls, 'min-h-[46px]', p.className)} />;

export function PlatformIcon({ platform, className = 'h-4 w-4' }: { platform: Platform; className?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor"><path d={PLATFORM_ICON[platform]} /></svg>;
}

export function PlatformBadge({ platform, size = 'sm' }: { platform: Platform; size?: 'sm' | 'md' }) {
  const p = PLATFORMS[platform];
  return (
    <span title={p.label} role="img" aria-label={p.label}
      className={cx('inline-flex flex-none items-center justify-center text-white ring-1 ring-white/10', size === 'sm' ? 'h-6 w-6 rounded-[8px]' : 'h-10 w-10 rounded-xl')}
      style={{ background: PLATFORM_BG[platform] }}>
      <PlatformIcon platform={platform} className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-5 w-5'} />
    </span>
  );
}

export const statusStyle: Record<PostStatus, string> = {
  idea: 'border-[1.5px] border-dashed border-mute/70 bg-transparent text-fg',
  draft: 'border-[1.5px] border-fg bg-card text-fg',
  ready: 'bg-fg text-bg',
  posted: 'bg-cherry text-white',
};
export const StatusPill = ({ status }: { status: PostStatus }) =>
  <span className={cx('rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize', statusStyle[status])}>{status}</span>;

export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="flex flex-col items-center gap-3 rounded-card border-[1.5px] border-dashed border-edge p-10 text-center text-sm text-mute">{children}{action}</div>
);

export const Spinner = () => <Loader2 className="h-5 w-5 animate-spin text-mute" />;

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cx('max-h-[88vh] w-full overflow-y-auto rounded-card bg-card p-6 shadow-lift animate-rise', wide ? 'max-w-3xl' : 'max-w-lg')}>
        <div className="mb-4 flex items-center justify-between gap-4"><H2>{title}</H2>
          <button type="button" aria-label="Close" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-tint"><X className="h-4 w-4" /></button></div>
        {children}
      </div>
    </div>
  );
}

/** "Designed by" + the BT Design logo in the app's cherry red (lighter cherry in dark mode). */
export function DesignedBy({ compact, className, tone }: { compact?: boolean; className?: string; tone?: 'light' | 'dark' }) {
  const { dark: appDark } = useApp();
  const dark = tone ? tone === 'dark' : appDark;
  return (
    <button type="button" onClick={() => openExternal('https://btdesign.co.za')} aria-label="Designed by BT Design"
      className={cx('flex items-center gap-2 text-[11px] font-medium tracking-wide text-mute hover:text-fg', className)}>
      {!compact && <span>Designed by</span>}
      <img src={dark ? btCherryLight : btCherry} alt="BT Design" className="h-[18px] w-auto opacity-85" draggable={false} />
    </button>
  );
}

export const num = (n?: number | null) => (n == null ? '—' : n >= 10000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : n.toLocaleString('en-ZA'));
