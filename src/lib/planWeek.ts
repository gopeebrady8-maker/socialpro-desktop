import { addDays } from 'date-fns';
import type { Post, Platform } from '@shared/types';
import { ai } from './api';
import { postsOn, weekDays, ymd } from './week';

interface PlannedPost { date: string; time: string; platform: Platform; post_type: string; title: string; caption: string; hashtags: string[] }

/** AI fills the empty days of a week with a balanced mix; results are saved as drafts. */
export async function planWeek(brandId: string, start: Date, posts: Post[], insertMany: (rows: Partial<Post>[]) => Promise<Post[]>) {
  const days = weekDays(start);
  const existing = days.flatMap((d) => postsOn(posts, d).map((p) => ({ date: ymd(d), title: p.title })));
  const platforms = [...new Set(posts.map((p) => p.platform))];
  const res = await ai<{ posts: PlannedPost[] }>('plan_week', brandId, { week_start: ymd(start), existing, platforms: platforms.length ? platforms : ['instagram', 'facebook'] });
  const taken = new Set(existing.map((e) => e.date));
  const rows = (res.posts ?? []).filter((p) => !taken.has(p.date) && p.date >= ymd(start) && p.date <= ymd(addDays(start, 6))).map((p) => ({
    platform: p.platform, title: p.title, caption: p.caption, hashtags: p.hashtags ?? [], post_type: p.post_type, status: 'draft' as const,
    scheduled_at: new Date(`${p.date}T${p.time || '12:00'}:00`).toISOString(), media_paths: [],
  }));
  await insertMany(rows);
  return rows.length;
}
