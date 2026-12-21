import { useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import type { Post } from '@shared/types';
import { useApp } from '@/context/app';
import { flushQueue, useTable } from '@/lib/store';
import { checkForUpdates, notify } from '@/lib/desktop';
import { DEMO_MODE } from '@/lib/env';
import { Sidebar } from './Sidebar';
import { TitleBar } from './TitleBar';
import { CommandPalette } from './CommandPalette';
import { cx } from './ui';
import { MobileNav } from './MobileNav';
import { useMobile } from '@/lib/useMobile';

export function Layout() {
  const { toasts, brand } = useApp();
  const nav = useNavigate();
  const [search, setSearch] = useState(false);
  const mobile = useMobile();
  const posts = useTable<Post>('posts', brand?.id).rows;

  // Keyboard shortcuts: Cmd/Ctrl+N new post, Cmd/Ctrl+K search.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'k') { e.preventDefault(); setSearch(true); }
      if (key === 'n') { e.preventDefault(); nav('/create'); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [nav]);

  // Desktop reminder 15 minutes before a post is due (each post once).
  useEffect(() => {
    const check = () => {
      const done = new Set<string>(JSON.parse(localStorage.getItem('sp:reminded') ?? '[]'));
      const soon = posts.filter((p) => p.scheduled_at && p.status !== 'posted' && !done.has(p.id)).filter((p) => {
        const ms = new Date(p.scheduled_at!).getTime() - Date.now();
        return ms > 0 && ms <= 15 * 60 * 1000;
      });
      for (const p of soon) {
        void notify(`Post due soon: ${p.title}`, `${p.platform} at ${new Date(p.scheduled_at!).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}. Open SocialPro to copy the caption.`);
        done.add(p.id);
      }
      localStorage.setItem('sp:reminded', JSON.stringify([...done].slice(-500)));
    };
    check();
    const t = setInterval(check, 60 * 1000);
    return () => clearInterval(t);
  }, [posts]);

  useEffect(() => {
    void flushQueue();
    void checkForUpdates(async (v) => window.confirm(`SocialPro ${v} is available. Install it now? The app will restart.`));
  }, []);

  return (
    <div className="flex h-full flex-col">
      <TitleBar onSearch={() => setSearch(true)} />
      {DEMO_MODE && (
        <div className="mx-5 mb-2 rounded-full bg-tint px-4 py-1.5 text-center text-xs text-mute">
          Demo mode: you’re exploring with sample data, saved only on this computer.
        </div>
      )}
      {mobile ? (
        <>
          <main className="scroll-area min-h-0 min-w-0 flex-1 px-3" style={{ paddingBottom: 'calc(100px + env(safe-area-inset-bottom))' }}><Outlet /></main>
          <MobileNav />
        </>
      ) : (
        <div className="flex min-h-0 flex-1 gap-5 px-5 pb-5">
          <div className="relative flex min-h-0 pt-1"><Sidebar /></div>
          <main className="scroll-area min-w-0 flex-1 rounded-[30px] pb-10 pr-1"><Outlet /></main>
        </div>
      )}
      <CommandPalette open={search} onClose={() => setSearch(false)} />
      <div className={cx('pointer-events-none fixed z-[60] flex flex-col gap-2', mobile ? 'inset-x-3' : 'bottom-5 right-5')} style={mobile ? { bottom: 'calc(96px + env(safe-area-inset-bottom))' } : undefined} aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cx('flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium shadow-lift animate-rise', t.tone === 'ok' ? 'bg-ink text-paper' : 'bg-amber text-ink')}>
            {t.tone === 'ok' ? <CheckCircle2 className="h-4 w-4 text-cherry-light" /> : <AlertCircle className="h-4 w-4" />}{t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
