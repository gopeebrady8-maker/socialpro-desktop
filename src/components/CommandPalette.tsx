import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import type { HashtagGroup, Idea, Post } from '@shared/types';
import { useApp } from '@/context/app';
import { useTable } from '@/lib/store';
import { NAV } from './Sidebar';
import { cx } from './ui';

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { brand } = useApp();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const posts = useTable<Post>('posts', brand?.id).rows;
  const ideas = useTable<Idea>('ideas', brand?.id).rows;
  const tags = useTable<HashtagGroup>('hashtag_groups', brand?.id).rows;

  useEffect(() => { if (open) { setQ(''); setI(0); setTimeout(() => input.current?.focus(), 10); } }, [open]);

  const results = useMemo(() => {
    const t = q.toLowerCase().trim();
    const m = (s?: string | null) => !t || (s ?? '').toLowerCase().includes(t);
    return [
      ...NAV.filter((n) => m(n.label)).map((n) => ({ kind: 'Go to', label: n.label, go: () => nav(n.to) })),
      ...posts.filter((p) => t && (m(p.title) || m(p.caption))).slice(0, 8).map((p) => ({ kind: 'Post', label: p.title, go: () => nav(`/calendar?post=${p.id}`) })),
      ...ideas.filter((x) => t && !x.is_dismissed && (m(x.title) || m(x.body))).slice(0, 6).map((x) => ({ kind: 'Idea', label: x.title, go: () => nav('/ideas') })),
      ...tags.filter((g) => t && (m(g.name) || g.hashtags.some((h) => m(h)))).slice(0, 4).map((g) => ({ kind: 'Hashtags', label: g.name, go: () => nav('/hashtags') })),
    ];
  }, [q, posts, ideas, tags, nav]);

  if (!open) return null;
  const pick = (k: number) => { results[k]?.go(); onClose(); };
  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/30 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label="Search" className="h-fit w-full max-w-xl overflow-hidden rounded-[24px] bg-card shadow-lift animate-rise">
        <div className="flex items-center gap-3 border-b border-edge px-5">
          <Search className="h-4 w-4 text-mute" />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} placeholder="Search posts, ideas, hashtags or jump to a page"
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, results.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
              if (e.key === 'Enter') pick(i);
            }}
            className="h-14 flex-1 bg-transparent text-[15px] focus:outline-none" />
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {results.map((r, k) => (
            <li key={k} role="option" aria-selected={k === i}>
              <button type="button" onMouseEnter={() => setI(k)} onClick={() => pick(k)}
                className={cx('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm', k === i && 'bg-tint')}>
                <span className="w-16 text-[11px] font-semibold uppercase tracking-wide text-mute">{r.kind}</span>{r.label}
              </button>
            </li>
          ))}
          {!results.length && <li className="p-4 text-sm text-mute">Nothing matches “{q}”.</li>}
        </ul>
      </div>
    </div>
  );
}
