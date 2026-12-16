import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameMonth, isToday, startOfMonth } from 'date-fns';
import { ChevronLeft, ChevronRight, Download, Trash2 } from 'lucide-react';
import type { Post, PostComment, PostStatus } from '@shared/types';
import { PLATFORMS } from '@shared/platforms';
import { momentsBetween } from '@shared/moments';
import { useApp } from '@/context/app';
import { useTable } from '@/lib/store';
import { copyAndDownload } from '@/lib/desktop';
import { exportCalendarCsv, exportCalendarPdf } from '@/lib/exporters';
import { planWeek } from '@/lib/planWeek';
import { postsOn, weekDays, weekStart } from '@/lib/week';
import { Accent, AiButton, Button, cx, Field, H1, Input, Segmented, Textarea, statusStyle } from '@/components/ui';

const STATUSES: PostStatus[] = ['idea', 'draft', 'ready', 'posted'];

export default function Calendar() {
  const { brand, toast, user } = useApp();
  const [params] = useSearchParams();
  const posts = useTable<Post>('posts', brand?.id, { orderBy: 'scheduled_at' });
  const comments = useTable<PostComment>('post_comments', brand?.id, { orderBy: 'created_at' });
  const [view, setView] = useState<'week' | 'month'>('week');
  const [cursor, setCursor] = useState(new Date());
  const [selId, setSelId] = useState<string | null>(params.get('post'));
  const [busy, setBusy] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);

  const days = useMemo(() => {
    if (view === 'week') return weekDays(weekStart(cursor));
    const s = weekStart(startOfMonth(cursor)); const e = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
    const out: Date[] = []; for (let d = s; d <= e; d = addDays(d, 1)) out.push(d); return out;
  }, [view, cursor]);
  const moments = useMemo(() => {
    const m = new Map<string, string>();
    for (const x of momentsBetween(days[0], days[days.length - 1], brand?.country)) m.set(x.date, m.has(x.date) ? m.get(x.date) + ' · ' + x.name : x.name);
    return m;
  }, [days]);
  const unscheduled = posts.rows.filter((p) => !p.scheduled_at && p.status !== 'posted');
  const sel = posts.rows.find((p) => p.id === selId) ?? null;
  useEffect(() => { if (sel?.scheduled_at) setCursor(new Date(sel.scheduled_at)); /* jump to a post opened from elsewhere */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.get('post')]);

  const move = async (id: string, day: Date) => {
    const p = posts.rows.find((x) => x.id === id); if (!p) return;
    const old = p.scheduled_at ? new Date(p.scheduled_at) : new Date(day.getTime() + 9 * 3600000);
    const d = new Date(day); d.setHours(old.getHours(), old.getMinutes(), 0, 0);
    await posts.update(id, { scheduled_at: d.toISOString() });
  };

  const doPlan = async () => {
    if (!brand) return;
    setBusy(true);
    try { const n = await planWeek(brand.id, weekStart(cursor), posts.rows, posts.insertMany); toast(n ? `Added ${n} drafts` : 'That week is already full'); }
    catch (e) { toast((e as Error).message, 'error'); }
    setBusy(false);
  };

  const label = view === 'week' ? `${format(days[0], 'd MMM')} – ${format(days[6], 'd MMM yyyy')}` : format(cursor, 'MMMM yyyy');
  const inRange = posts.rows.filter((p) => p.scheduled_at && new Date(p.scheduled_at) >= days[0] && new Date(p.scheduled_at) < addDays(days[days.length - 1], 1));

  return (
    <div className="flex flex-col gap-[22px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <H1>{format(cursor, 'MMMM')} <Accent>{format(cursor, 'yyyy')}</Accent></H1>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented value={view} onChange={setView} options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
          <Button size="sm" icon={<Download className="h-3.5 w-3.5" />} onClick={async () => brand && toast('Saved to ' + (await exportCalendarCsv(brand, inRange)))}>CSV</Button>
          <Button size="sm" icon={<Download className="h-3.5 w-3.5" />} onClick={async () => brand && toast('Saved to ' + (await exportCalendarPdf(brand, inRange, label)))}>PDF for client</Button>
          <AiButton loading={busy} onClick={doPlan}>Plan my week</AiButton>
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <section className="min-w-0 flex-[3_1_640px] overflow-x-auto rounded-card bg-card p-[18px] shadow-card">
          <div className="mb-3 flex items-center gap-2">
            <button type="button" aria-label="Previous" onClick={() => setCursor(view === 'week' ? addDays(cursor, -7) : addMonths(cursor, -1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-tint"><ChevronLeft className="h-4 w-4" /></button>
            <button type="button" aria-label="Next" onClick={() => setCursor(view === 'week' ? addDays(cursor, 7) : addMonths(cursor, 1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-tint"><ChevronRight className="h-4 w-4" /></button>
            <span className="text-sm font-semibold">{label}</span>
            <button type="button" onClick={() => setCursor(new Date())} className="ml-auto text-xs font-semibold text-accent">Today</button>
          </div>
          <div className="min-w-[760px]">
            <div className="mb-1.5 grid grid-cols-7 gap-1.5">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="px-2 py-1 text-[11px] font-bold uppercase tracking-[.08em] text-mute">{d}</div>)}</div>
            <div className="grid grid-cols-7 gap-1.5">
              {days.map((d) => {
                const key = format(d, 'yyyy-MM-dd');
                const dim = view === 'month' && !isSameMonth(d, cursor);
                return (
                  <div key={key} onDragOver={(e) => e.preventDefault()} onDrop={() => dragId && move(dragId, d)}
                    className={cx('flex flex-col gap-1 rounded-2xl p-2', view === 'week' ? 'min-h-[360px]' : 'min-h-[112px]', isToday(d) ? 'bg-cherry-soft dark:bg-cherry/20' : 'bg-tint/60', dim && 'opacity-45')}>
                    <div className="flex items-start justify-between gap-1"><span className={cx('font-display text-[15px] font-extrabold', isToday(d) && 'text-accent')}>{format(d, 'd')}</span>
                      {moments.get(key) && <span className="text-right text-[9px] font-bold leading-tight text-accent">{moments.get(key)}</span>}</div>
                    {postsOn(posts.rows, d).map((p) => (
                      <button key={p.id} type="button" draggable onDragStart={() => setDragId(p.id)} onDragEnd={() => setDragId(null)} onClick={() => setSelId(p.id)}
                        className={cx('min-h-8 cursor-grab rounded-[10px] px-2 py-1.5 text-left text-[11px] font-semibold leading-tight transition hover:-translate-y-px', statusStyle[p.status], selId === p.id && 'ring-2 ring-cherry ring-offset-1')}>
                        <span className="block text-[10px] font-medium opacity-75">{PLATFORMS[p.platform].short} · {format(new Date(p.scheduled_at!), 'HH:mm')}</span>{p.title}
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-3.5 flex flex-wrap gap-3.5 text-xs text-mute">
            {STATUSES.map((s) => <span key={s} className="flex items-center gap-1.5 capitalize"><span className={cx('h-3.5 w-3.5 rounded', statusStyle[s])} />{s}</span>)}
            <span>Drag posts between days to reschedule.</span>
          </div>
          {!!unscheduled.length && (
            <div className="mt-4 border-t border-edge pt-3"><div className="mb-2 text-xs font-semibold text-mute">Not scheduled yet (drag onto a day)</div>
              <div className="flex flex-wrap gap-1.5">{unscheduled.map((p) => (
                <button key={p.id} type="button" draggable onDragStart={() => setDragId(p.id)} onClick={() => setSelId(p.id)} className={cx('rounded-[10px] px-2.5 py-1.5 text-xs font-semibold', statusStyle[p.status])}>{p.title}</button>
              ))}</div></div>
          )}
        </section>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5 rounded-card bg-ink p-[22px] text-paper">
          {sel ? <PostPanel key={sel.id} post={sel} onChange={(patch) => posts.update(sel.id, patch)} onDelete={async () => { await posts.remove(sel.id); setSelId(null); }}
            comments={comments.rows.filter((c) => c.post_id === sel.id)} addComment={(body) => comments.insert({ post_id: sel.id, author_id: user!.id, body } as Partial<PostComment>)} />
            : <p className="text-sm opacity-75">Select a post to see and edit it.</p>}
        </aside>
      </div>
    </div>
  );
}

function PostPanel({ post, onChange, onDelete, comments, addComment }: { post: Post; onChange: (p: Partial<Post>) => Promise<void>; onDelete: () => Promise<void>; comments: PostComment[]; addComment: (b: string) => Promise<unknown> }) {
  const { toast, user } = useApp();
  const [caption, setCaption] = useState(post.caption);
  const [title, setTitle] = useState(post.title);
  const [note, setNote] = useState('');
  const dt = post.scheduled_at ? new Date(post.scheduled_at) : null;
  return (
    <>
      <div className="text-xs uppercase tracking-[.1em] opacity-65">{PLATFORMS[post.platform].label}{dt ? ` · ${format(dt, 'EEE d MMM · HH:mm')}` : ''}</div>
      <input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => title !== post.title && onChange({ title })} aria-label="Title"
        className="bg-transparent font-display text-[26px] font-extrabold leading-tight tracking-[-0.02em] focus:outline-none" />
      <div className="flex flex-wrap gap-1.5">{STATUSES.map((s) => (
        <button key={s} type="button" onClick={() => onChange({ status: s })} className={cx('min-h-[34px] rounded-full px-3 text-xs font-semibold capitalize', post.status === s ? 'bg-cherry text-white' : 'border border-white/20')}>{s}</button>
      ))}</div>
      <div className="grid grid-cols-2 gap-2 [&_input]:border-white/15 [&_input]:bg-white/5 [&_input]:text-paper [&_label]:text-paper/70">
        <Field label="Date"><Input type="date" value={dt ? format(dt, 'yyyy-MM-dd') : ''} onChange={(e) => { const t = dt ? format(dt, 'HH:mm') : '09:00'; void onChange({ scheduled_at: new Date(`${e.target.value}T${t}:00`).toISOString() }); }} /></Field>
        <Field label="Time"><Input type="time" value={dt ? format(dt, 'HH:mm') : ''} onChange={(e) => { const d = dt ? format(dt, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'); void onChange({ scheduled_at: new Date(`${d}T${e.target.value}:00`).toISOString() }); }} /></Field>
      </div>
      <Textarea rows={6} value={caption} onChange={(e) => setCaption(e.target.value)} onBlur={() => caption !== post.caption && onChange({ caption })} aria-label="Caption"
        className="border-white/15 bg-white/5 text-sm text-paper" />
      {!!post.hashtags.length && <div className="text-xs opacity-60">{post.hashtags.join(' ')}</div>}
      <Button variant="primary" onClick={async () => { const s = await copyAndDownload([caption, post.hashtags.join(' ')].filter(Boolean).join('\n\n'), post.media_paths); toast(s.length ? `Caption copied, ${s.length} file(s) saved to Downloads` : 'Caption copied'); }}>Copy caption + download media</Button>
      <div className="flex gap-2">
        {post.approved_at ? <span className="flex-1 text-xs opacity-70">Approved {format(new Date(post.approved_at), 'd MMM HH:mm')}</span>
          : <Button size="sm" variant="ghost" className="flex-1 border border-white/20 text-paper hover:bg-white/10" onClick={() => onChange({ approved_by: user!.id, approved_at: new Date().toISOString() })}>Approve</Button>}
        <Button size="sm" variant="ghost" aria-label="Delete post" className="border border-white/20 text-paper hover:bg-white/10" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => window.confirm('Delete this post?') && onDelete()} />
      </div>
      <div className="mt-1 border-t border-white/10 pt-3">
        <div className="mb-2 text-xs font-semibold opacity-70">Comments</div>
        {comments.map((c) => <div key={c.id} className="mb-2 rounded-xl bg-white/5 p-2.5 text-[13px]"><span className="text-xs opacity-60">{format(new Date(c.created_at), 'd MMM HH:mm')}</span><div>{c.body}</div></div>)}
        <form onSubmit={async (e) => { e.preventDefault(); if (note.trim()) { await addComment(note.trim()); setNote(''); } }} className="flex gap-2">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a comment" aria-label="Add a comment" className="min-h-10 flex-1 rounded-full border border-white/15 bg-white/5 px-3.5 text-sm text-paper focus:outline-none" />
          <Button size="sm" variant="primary" type="submit">Send</Button>
        </form>
      </div>
    </>
  );
}
