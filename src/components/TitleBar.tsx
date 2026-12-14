import { useEffect, useState } from 'react';
import { Minus, Search, Square, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/context/app';
import { useOnline } from '@/lib/store';
import { isMac, isTauri } from '@/lib/env';
import { windowControls } from '@/lib/desktop';
import { cx } from './ui';

/** Custom title bar: drag region, brand switcher, search (⌘K), sync status, Windows window buttons. */
export function TitleBar({ onSearch }: { onSearch: () => void }) {
  const { brands, brand, setBrandId, user } = useApp();
  const status = useOnline();
  const nav = useNavigate();
  const [ctl, setCtl] = useState<Awaited<ReturnType<typeof windowControls>> | null>(null);
  const showWinButtons = isTauri && !isMac;
  useEffect(() => { if (showWinButtons) void windowControls().then(setCtl); }, [showWinButtons]);

  return (
    <header data-tauri-drag-region className={cx('flex h-14 flex-none items-center gap-3 pr-3', isMac && isTauri ? 'pl-[88px]' : 'pl-4')}>
      <label className="flex min-h-10 items-center gap-2 rounded-full border border-edge bg-card px-2 py-1">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-[10px] font-bold text-paper">
          {(brand?.name ?? '?').split(/\s|&/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}
        </span>
        <span className="sr-only">Brand</span>
        <select value={brand?.id ?? ''} onChange={(e) => e.target.value === '__new' ? nav('/brands?new=1') : setBrandId(e.target.value)}
          className="max-w-[220px] cursor-pointer bg-transparent pr-1 text-sm font-semibold focus:outline-none">
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}{b.is_demo ? ' (demo)' : ''}</option>)}
          <option value="__new">+ Add a brand…</option>
        </select>
      </label>
      <button type="button" onClick={onSearch} className="mx-auto flex min-h-10 w-full max-w-[520px] items-center gap-2.5 rounded-full border border-edge bg-card px-4 text-sm text-mute hover:text-fg">
        <Search className="h-4 w-4" /><span className="flex-1 text-left">Search posts, ideas, hashtags…</span>
        <kbd className="rounded-md border border-edge px-1.5 text-xs">{isMac ? '⌘' : 'Ctrl'} K</kbd>
      </button>
      <span className="flex items-center gap-1.5 whitespace-nowrap text-xs text-mute" aria-live="polite">
        <span className={cx('h-2 w-2 rounded-full', status === 'online' ? 'bg-[#28C840]' : status === 'syncing' ? 'animate-pulse bg-amber' : 'bg-mute')} />
        {status === 'online' ? 'Synced' : status === 'syncing' ? 'Syncing…' : 'Offline – changes saved here'}
      </span>
      <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-fg text-xs font-semibold text-bg" title={user?.email}>
        {(user?.name || user?.email || '?').slice(0, 2).toUpperCase()}
      </span>
      {ctl && (
        <div className="ml-1 flex">
          <button type="button" aria-label="Minimise" onClick={ctl.minimize} className="grid h-10 w-11 place-items-center rounded-lg hover:bg-tint"><Minus className="h-4 w-4" /></button>
          <button type="button" aria-label="Maximise" onClick={ctl.toggleMaximize} className="grid h-10 w-11 place-items-center rounded-lg hover:bg-tint"><Square className="h-3.5 w-3.5" /></button>
          <button type="button" aria-label="Close" onClick={ctl.close} className="grid h-10 w-11 place-items-center rounded-lg hover:bg-cherry hover:text-white"><X className="h-4 w-4" /></button>
        </div>
      )}
    </header>
  );
}
