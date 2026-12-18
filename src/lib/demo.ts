/**
 * Demo data: used when no Supabase project is configured, so the app runs straight away.
 * Mirrors what the database seeds for every new user.
 */
import { addDays, startOfWeek, formatISO, setHours, setMinutes } from 'date-fns';
import type { Brand, Campaign, HashtagGroup, Idea, Post, SocialAccount, Video } from '@shared/types';

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));
export const DEMO_USER = { id: 'demo-user', email: 'you@yourbusiness.co.za', name: 'Demo user' };
export const DEMO_BRAND_ID = 'demo-brand';

const now = new Date();
const monday = startOfWeek(now, { weekStartsOn: 1 });
const at = (dayOffset: number, h: number, m = 0) => formatISO(setMinutes(setHours(addDays(monday, dayOffset), h), m));
const iso = () => now.toISOString();

export function demoData() {
  const brand: Brand = {
    id: DEMO_BRAND_ID, owner_id: DEMO_USER.id, name: 'Salt & Ember Café', logo_path: null, industry: 'Café and restaurant',
    location: 'Amanzimtoti, KwaZulu-Natal', country: 'ZA', target_audience: 'Locals, families and Durban day-trippers, 25–55', voice: 'friendly',
    colours: ['#1F3A34', '#E9B872', '#F6EFE4'], products: 'Breakfast, brunch, coffee, milkshakes, festive menu, gift vouchers',
    words_to_avoid: ['cheap', 'guys', 'best in the world'], is_demo: true, created_at: iso(),
  };
  const campaign: Campaign = {
    id: 'demo-campaign', brand_id: DEMO_BRAND_ID, name: 'Festive Feast', goal: 'Festive table bookings', offer: '15% off groups of 6+',
    starts_on: formatISO(addDays(monday, -4), { representation: 'date' }), ends_on: formatISO(addDays(monday, 10), { representation: 'date' }),
    platforms: ['instagram', 'facebook', 'tiktok'], budget_zar_cents: 150000, result_note: '41 bookings so far', created_at: iso(),
  };
  const P = (o: Partial<Post>): Post => ({
    id: uid(), brand_id: DEMO_BRAND_ID, campaign_id: null, idea_id: null, platform: 'instagram', scheduled_at: null, title: '', caption: '',
    hashtags: [], media_paths: [], post_type: null, campaign_stage: null, status: 'idea', approved_by: null, approved_at: null,
    created_at: iso(), updated_at: iso(), ...o,
  });
  const posts: Post[] = [
    P({ platform: 'instagram', scheduled_at: at(0, 9), title: 'Festive menu teaser', status: 'ready', post_type: 'promo', campaign_id: campaign.id, campaign_stage: 'teaser',
        caption: 'Our festive menu lands this Friday. Slow-roasted lamb, gingerbread milkshakes and sea views. Book your table now, link in bio.', hashtags: ['#Amanzimtoti', '#DurbanEats', '#FestiveSeason'] }),
    P({ platform: 'facebook', scheduled_at: at(1, 12, 30), title: 'How we pack a beach picnic', status: 'draft', post_type: 'value tip',
        caption: 'Heading to the beach this weekend? Here is how we pack a picnic that survives the Toti sun.' }),
    P({ platform: 'tiktok', scheduled_at: at(2, 18), title: 'Kitchen prep at 5am', status: 'idea', post_type: 'behind the scenes' }),
    P({ platform: 'facebook', scheduled_at: at(3, 8), title: 'Thandi’s 5-star review', status: 'ready', post_type: 'testimonial', caption: '“I drive from Durban for this breakfast.” Thank you, Thandi.' }),
    P({ platform: 'instagram', scheduled_at: at(4, 17), title: 'Festive menu is live', status: 'draft', post_type: 'promo', campaign_id: campaign.id, campaign_stage: 'launch',
        caption: 'It’s here. The festive menu is on from today. Book your table, link in bio.' }),
    P({ platform: 'tiktok', scheduled_at: at(-5, 18), title: '5am kitchen prep', status: 'posted', post_type: 'behind the scenes' }),
    P({ platform: 'instagram', scheduled_at: at(-9, 10), title: 'Gingerbread milkshake pour', status: 'posted', post_type: 'promo' }),
  ];
  const I = (o: Partial<Idea>): Idea => ({ id: uid(), brand_id: DEMO_BRAND_ID, title: '', body: null, platform: null, goal: null, format: null, moment: null, suggested_date: null, source_video_id: null, is_saved: false, is_dismissed: false, created_at: iso(), ...o });
  const ideas: Idea[] = [
    I({ title: 'Story about the regulars who made the café a community', body: 'Two regulars who met at the café share what it means to them.', platform: 'facebook', goal: 'awareness', format: 'Story post', moment: 'Day of Reconciliation' }),
    I({ title: '“Treat yourself” brunch combo', body: 'Plate the combo on camera, price on screen at second three.', platform: 'instagram', goal: 'sales', format: 'Reel', moment: 'Payday weekend', is_saved: true }),
    I({ title: '12 days of festive specials', body: 'One special a day; followers vote for tomorrow’s pick.', platform: 'instagram', goal: 'engagement', format: 'Carousel', moment: 'Festive season' }),
    I({ title: 'Christmas opening hours', body: 'Clear hours card for Christmas Eve, Day and Boxing Day.', platform: 'facebook', goal: 'awareness', format: 'Graphic', moment: 'Christmas' }),
  ];
  const hashtag_groups: HashtagGroup[] = [
    { id: uid(), brand_id: DEMO_BRAND_ID, name: 'Every post (local)', hashtags: ['#Amanzimtoti', '#Toti', '#SouthCoastEats', '#KZNFood'], created_at: iso() },
    { id: uid(), brand_id: DEMO_BRAND_ID, name: 'Festive menu', hashtags: ['#FestiveSeason', '#ChristmasFood', '#DurbanEats', '#Amanzimtoti'], created_at: iso() },
  ];
  const social_accounts: SocialAccount[] = [
    { id: 'acc-ig', brand_id: DEMO_BRAND_ID, platform: 'instagram', external_id: '1', handle: '@saltandember.toti', account_type: 'BUSINESS', status: 'connected', last_synced_at: iso(), last_error: null },
    { id: 'acc-tt', brand_id: DEMO_BRAND_ID, platform: 'tiktok', external_id: '2', handle: '@saltandember', account_type: null, status: 'connected', last_synced_at: iso(), last_error: null },
    { id: 'acc-fb', brand_id: DEMO_BRAND_ID, platform: 'facebook', external_id: '3', handle: 'Salt & Ember Café', account_type: 'PAGE', status: 'connected', last_synced_at: iso(), last_error: null },
  ];
  const V = (o: Partial<Video>): Video => ({
    id: uid(), brand_id: DEMO_BRAND_ID, platform: 'tiktok', external_id: uid(), title: null, permalink: null, thumbnail_url: null, duration_sec: null, published_at: null,
    views: null, reach: null, likes: null, comments: null, shares: null, saves: null, follows: null, profile_visits: null, link_clicks: null,
    avg_watch_sec: null, avg_watch_pct: null, total_watch_sec: null, non_follower_pct: null, retention: null, traffic_sources: null, ai_analysis: null, synced_at: iso(), ...o,
  });
  const curve = (pts: number[]) => pts.map((pct, i) => ({ t: i / (pts.length - 1), pct }));
  const videos: Video[] = [
    V({ platform: 'tiktok', title: '5am kitchen prep', duration_sec: 18, published_at: at(-5, 18), views: 48200, likes: 3900, comments: 212, shares: 1100, saves: 860, follows: 340, profile_visits: 1400, link_clicks: 96,
        avg_watch_pct: 72, total_watch_sec: 61 * 3600, non_follower_pct: 81, retention: curve([100, 92, 86, 82, 79, 77, 74, 66, 63, 61, 60, 58]),
        traffic_sources: [{ label: 'For You feed', pct: 74 }, { label: 'Shares', pct: 11 }, { label: 'Profile', pct: 9 }, { label: 'Search', pct: 6 }] }),
    V({ platform: 'instagram', title: 'Gingerbread milkshake pour', duration_sec: 12, published_at: at(-9, 10), views: 21700, likes: 2100, comments: 96, shares: 410, saves: 1300, follows: 120, profile_visits: 620, link_clicks: 41,
        avg_watch_pct: 64, total_watch_sec: 22 * 3600, non_follower_pct: 68, retention: curve([100, 90, 84, 78, 74, 70, 67, 65, 64, 63, 62, 61]),
        traffic_sources: [{ label: 'Reels feed', pct: 61 }, { label: 'Explore', pct: 18 }, { label: 'Hashtags', pct: 12 }, { label: 'Profile', pct: 9 }] }),
    V({ platform: 'facebook', title: 'Thandi’s 5-star review', duration_sec: 30, published_at: at(-11, 8), views: 6100, likes: 540, comments: 61, shares: 88, follows: 38, profile_visits: 310, link_clicks: 33,
        avg_watch_pct: 41, total_watch_sec: 9 * 3600, non_follower_pct: 44, retention: curve([100, 80, 66, 58, 52, 48, 45, 43, 41, 40, 39, 38]),
        traffic_sources: [{ label: 'News feed', pct: 58 }, { label: 'Page', pct: 22 }, { label: 'Shares', pct: 14 }, { label: 'Groups', pct: 6 }] }),
  ];
  return { brands: [brand], posts, ideas, campaigns: [campaign], hashtag_groups, social_accounts, videos, post_results: [], post_comments: [] };
}
