/** Sample AI answers for demo mode (same shapes as the real ai Edge Function). */
import { addDays, format, startOfWeek } from 'date-fns';

export function demoAi(name: string, b: Record<string, any>): unknown {
  if (name === 'social-connect') return { url: 'https://example.com/demo-connect' };
  if (name === 'social-sync') return { results: [] };
  if (name === 'delete-account') return { deleted: true };
  if (name === 'send-invite') return { invited: true };
  if (name !== 'ai') return {};
  const emoji = b.emoji !== false;
  switch (b.action) {
    case 'ideas':
      return { ideas: [
        { title: 'Heritage of the café', body: 'Two regulars who met here share what the place means to them.', platform: 'facebook', goal: 'awareness', format: 'Story post', moment: 'Day of Reconciliation', suggested_date: null },
        { title: 'Payday brunch combo', body: 'Plate it on camera, price on screen at second three.', platform: 'instagram', goal: 'sales', format: 'Reel', moment: 'Payday weekend', suggested_date: null },
        { title: '5am bake, part 2', body: 'Follow-up to your top video: from dough to first customer.', platform: 'tiktok', goal: 'engagement', format: 'Video', moment: null, suggested_date: null },
        { title: 'Why locals pick us', body: 'Owner’s note on sourcing from South Coast suppliers.', platform: 'facebook', goal: 'awareness', format: 'Text post', moment: null, suggested_date: null },
        { title: 'Back to School breakfast deal', body: 'Coffee and muffin for parents after drop-off.', platform: 'instagram', goal: 'launch', format: 'Reel', moment: 'Back to School', suggested_date: null },
      ] };
    case 'captions':
    case 'image_caption':
      return {
        description: b.action === 'image_caption' ? 'A plated breakfast on a wooden table with the sea behind it.' : undefined,
        versions: [
          { text: `${emoji ? '🎄 ' : ''}The festive menu lands this Friday.\nSlow-roasted lamb, gingerbread milkshakes and that sea view you love.\nTables go fast in December. Book now, link in bio.`, hashtags: ['#Amanzimtoti', '#DurbanEats', '#FestiveSeason'] },
          { text: `Friday. Lamb. Gingerbread milkshakes. Sea views${emoji ? ' 🌊' : ''}.\nOur festive menu is almost here and Toti is invited.\nTap the link in bio to book your table.`, hashtags: ['#SouthCoastEats', '#FestiveSeason'] },
          { text: `${b.slang ? 'Lekker news, Toti' : 'Good news, Toti'}${emoji ? ' ✨' : ''}\nFrom Friday the festive menu is on: slow-roasted lamb and gingerbread shakes with a view.\nBook early, December fills up fast.`, hashtags: ['#Amanzimtoti', '#KZNFood'] },
        ],
      };
    case 'rewrite': {
      const t = String(b.text ?? '');
      if (b.mode === 'shorten') return { text: t.split('\n').slice(0, 2).join('\n') };
      if (b.mode === 'fun') return { text: t.replace(/\.$/, '') + (emoji ? ' 🥳' : '!') };
      if (b.mode === 'professional') return { text: t.replace(/lekker/gi, 'great') };
      return { text: 'Fresh take: ' + t };
    }
    case 'hashtags':
      return { popular: ['#FoodieSA', '#Brunch', '#FestiveSeason', '#CoffeeTime', '#SouthAfrica'], niche: ['#BrunchGoals', '#GingerbreadShake', '#SeaViewCafe', '#BakeryMornings'], local: ['#Amanzimtoti', '#Durban', '#DurbanEats', '#SouthCoastEats', '#KZNFood', '#Toti'] };
    case 'plan_week': {
      const ws = b.week_start ? new Date(b.week_start) : startOfWeek(new Date(), { weekStartsOn: 1 });
      const taken = new Set((b.existing ?? []).map((e: { date: string }) => e.date));
      const mix = [
        ['instagram', 'promo', 'Weekend special is on', 'Weekend special: two brunch plates and two coffees for one price. Book a table, link in bio.'],
        ['facebook', 'value tip', 'How to pick the best beach spot', 'Our 3 favourite Toti beach spots for a calm morning.'],
        ['tiktok', 'behind the scenes', 'Coffee art practice', 'We practise every morning. Some days go better than others.'],
        ['instagram', 'testimonial', 'Customer of the week', '“Best breakfast on the South Coast.” Thank you!'],
        ['instagram', 'engagement', 'Poll: best festive shake?', 'Gingerbread or peppermint? Vote in our stories.'],
        ['facebook', 'behind the scenes', 'Sunset table, sea view', 'This view, every evening this week.'],
        ['instagram', 'promo', 'Sunday roast is back', 'Sunday roast is back from 12:00. Bookings open.'],
      ];
      const posts = [];
      for (let i = 0; i < 7; i++) {
        const d = format(addDays(ws, i), 'yyyy-MM-dd');
        if (taken.has(d)) continue;
        const m = mix[i];
        posts.push({ date: d, time: i >= 5 ? '10:00' : '17:00', platform: m[0], post_type: m[1], title: m[2], caption: m[3], hashtags: ['#Amanzimtoti'] });
      }
      return { posts };
    }
    case 'campaign_plan': {
      const s = new Date(b.starts_on), e = new Date(b.ends_on);
      const span = Math.max(1, (e.getTime() - s.getTime()) / 86400000);
      const day = (f: number) => format(addDays(s, Math.round(span * f)), 'yyyy-MM-dd');
      return { posts: [
        { stage: 'teaser', date: day(0), time: '18:00', platform: 'instagram', title: 'Something’s coming…', caption: `Something good is coming to ${b.name}. Watch this space.`, hashtags: [] },
        { stage: 'launch', date: day(0.2), time: '09:00', platform: 'instagram', title: `${b.name} is live`, caption: `It’s here: ${b.offer ?? 'our new offer'}.`, hashtags: [] },
        { stage: 'reminder', date: day(0.6), time: '12:00', platform: 'facebook', title: 'Have you seen this yet?', caption: `Reminder: ${b.offer ?? 'the offer'} is on until ${format(e, 'd MMM')}.`, hashtags: [] },
        { stage: 'last_chance', date: day(0.95), time: '17:00', platform: 'instagram', title: 'Last chance', caption: 'Final day. Don’t miss it.', hashtags: [] },
      ] };
    }
    case 'monthly_summary':
      return { headline: 'Behind-the-scenes video carried the month.', worked: ['The 5am kitchen prep TikTok reached 48.2k views, 4x your usual.', 'Saves on the milkshake Reel (1.3k) show people want to come back.', 'Thursday 18:00 was your best slot.'], didnt: ['Promos averaged half the engagement of behind-the-scenes posts.', 'The 30-second review video lost most viewers in the first 3 seconds.'], next_month: ['Post 2 behind-the-scenes clips a week.', 'Keep videos under 20 seconds.', 'Plan Back to School content for mid-January.'] };
    case 'video_insights':
      return { verdict: 'worked', reasons: [
        { title: 'Strong hook', body: 'Most viewers stayed past the first 2 seconds.' },
        { title: 'Real, not ad-like', body: 'Behind-the-scenes clips got twice the shares of your promos.' },
        { title: 'Good timing', body: 'Posted close to your best slot, and most viewers didn’t follow you yet.' },
      ], ideas: [
        { kind: 'Part 2', title: 'The 5am bake: from dough to first customer', hook: 'Oven door opens on a full tray.', platform: 'tiktok', length_sec: 20, best_time: 'Thu 18:00', why: 'Comments asked what happens next.' },
        { kind: 'Answer a comment', title: '“What goes in the gingerbread milkshake?”', hook: 'Reply sticker, then the pour.', platform: 'instagram', length_sec: 15, best_time: 'Sat 10:00', why: 'Your top comment.' },
        { kind: 'Same format, new star', title: '5am prep, festive menu edition', hook: 'Same flour-drop opening, lamb this time.', platform: 'instagram', length_sec: 18, best_time: 'Fri 17:00', why: 'Reuse a hook that already works.' },
        { kind: 'Fix the drop', title: 'Re-cut with shorter text', hook: 'Fewer than 6 words per screen after 0:10.', platform: 'tiktok', length_sec: 15, best_time: 'Wed 18:00', why: 'Viewers left at 0:11.' },
      ] };
  }
  return {};
}
