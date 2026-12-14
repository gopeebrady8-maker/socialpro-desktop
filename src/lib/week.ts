import { addDays, format, isSameDay, startOfWeek } from 'date-fns';
import type { Post } from '@shared/types';
export const weekStart = (d = new Date()) => startOfWeek(d, { weekStartsOn: 1 });
export const weekDays = (start: Date) => Array.from({ length: 7 }, (_, i) => addDays(start, i));
export const postsOn = (posts: Post[], day: Date) => posts.filter((p) => p.scheduled_at && isSameDay(new Date(p.scheduled_at), day)).sort((a, b) => a.scheduled_at!.localeCompare(b.scheduled_at!));
export const ymd = (d: Date) => format(d, 'yyyy-MM-dd');
export const POST_TYPES = ['promo', 'value tip', 'behind the scenes', 'testimonial', 'engagement'];
