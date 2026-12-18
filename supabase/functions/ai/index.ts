/**
 * POST /functions/v1/ai   { action, brand_id, ...input }
 *
 * Every AI feature in SocialPro goes through here, so:
 *  - the AI key never ships inside the desktop app
 *  - plan limits (e.g. Starter = 30 captions/month) are enforced in one place
 *  - every call is logged in ai_usage for the admin screen
 */
import { corsHeaders, errorJson, json } from '../_shared/cors.ts';
import { admin, getCaller, planFor, roleOn } from '../_shared/supabase.ts';
import { askJson, image, text } from '../_shared/claude.ts';
import { countryName, momentsBetween } from '../_shared/moments.ts';
import { PLATFORMS, type Platform } from '../_shared/platforms.ts';

type Action =
  | 'ideas' | 'captions' | 'rewrite' | 'image_caption' | 'hashtags'
  | 'plan_week' | 'campaign_plan' | 'monthly_summary' | 'video_insights';

const CAPTION_ACTIONS: Action[] = ['captions', 'rewrite', 'image_caption'];
const NEEDS_CAMPAIGNS: Action[] = ['campaign_plan'];
const NEEDS_ANALYTICS: Action[] = ['monthly_summary', 'video_insights'];
const WRITES: Action[] = ['ideas', 'captions', 'rewrite', 'image_caption', 'hashtags', 'plan_week', 'campaign_plan', 'monthly_summary', 'video_insights'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return errorJson('METHOD', 'Use POST', 405);

  const caller = await getCaller(req);
  if (!caller) return errorJson('AUTH', 'Please sign in again.', 401);
  const { user } = caller;

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return errorJson('BAD_JSON', 'Invalid request body'); }
  const action = body.action as Action;
  const brandId = body.brand_id as string;
  if (!action || !brandId) return errorJson('BAD_INPUT', 'action and brand_id are required');

  // Access + plan checks
  const role = await roleOn(brandId, user.id);
  if (!role) return errorJson('FORBIDDEN', 'You are not a member of this brand.', 403);
  if (WRITES.includes(action) && role === 'viewer') return errorJson('FORBIDDEN', 'Viewers can comment but not create content.', 403);

  const { data: brand } = await admin.from('brands').select('*').eq('id', brandId).single();
  const plan = await planFor(brand.owner_id); // the brand owner's plan applies to the whole team
  if (NEEDS_CAMPAIGNS.includes(action) && !plan.campaigns) return errorJson('PLAN', 'Campaigns are on the Pro and Agency plans.', 402);
  if (NEEDS_ANALYTICS.includes(action) && !plan.analytics) return errorJson('PLAN', 'Analytics are on the Pro and Agency plans.', 402);
  if (CAPTION_ACTIONS.includes(action) && plan.ai_captions_per_month !== null) {
    const { data: used } = await admin.rpc('captions_used_this_month', { uid: brand.owner_id });
    if ((used ?? 0) >= plan.ai_captions_per_month) {
      return errorJson('LIMIT', `You've used all ${plan.ai_captions_per_month} AI captions this month. Upgrade to Pro for unlimited.`, 402);
    }
  }

  const brandContext = describeBrand(brand);
  try {
    const result = await run(action, body, brand, brandContext);
    await admin.from('ai_usage').insert({
      user_id: brand.owner_id, brand_id: brandId, action,
      counts_as_caption: CAPTION_ACTIONS.includes(action),
      tokens_in: result.tokensIn, tokens_out: result.tokensOut,
    });
    return json({ data: result.data });
  } catch (e) {
    const msg = String((e as Error).message ?? e);
    const code = msg.split(':')[0];
    return errorJson(code.startsWith('AI_') ? code : 'AI_ERROR', msg, code === 'AI_NOT_CONFIGURED' ? 503 : 500);
  }
});

// ---------------------------------------------------------------------

// deno-lint-ignore no-explicit-any
function describeBrand(b: any): string {
  return [
    `Business: ${b.name}`,
    b.industry && `Industry: ${b.industry}`,
    b.location && `Location: ${b.location}`,
    `Country: ${countryName(b.country)}`,
    b.website && `Website: ${b.website}`,
    b.target_audience && `Target audience: ${b.target_audience}`,
    `Brand voice: ${b.voice}`,
    b.products && `Products/services: ${b.products}`,
    b.words_to_avoid?.length && `NEVER use these words: ${b.words_to_avoid.join(', ')}`,
  ].filter(Boolean).join('\n');
}

const BASE = `You are SocialPro, a social media strategist for small businesses anywhere in the world.
Write in the English used in the business's country (US spelling for the US, British spelling elsewhere) and its local currency. Be specific to the business, never generic.
Respect the brand voice and never use the brand's banned words. Never invent facts about the business (prices, awards, dates) that weren't given; use [PLACEHOLDER] instead.`;

function platformRules(p: Platform) {
  const r = PLATFORMS[p];
  return `${r.label}: max ${r.captionLimit} characters, max ${r.hashtagLimit} hashtags. Style: ${r.style}`;
}

// deno-lint-ignore no-explicit-any
async function run(action: Action, input: any, brand: any, ctx: string) {
  const today = new Date();
  const in60 = new Date(today.getTime() + 60 * 86400000);
  const moments = momentsBetween(today, in60, brand.country).map((m) => `${m.date} ${m.name}`).join('\n');

  switch (action) {
    case 'ideas': {
      const n = Math.min(Number(input.count ?? 8), 20);
      return askJson<{ ideas: unknown[] }>(
        `${BASE}\n\n${ctx}`,
        [text(`Give ${n} post ideas.
Platform: ${input.platform ?? 'any of Instagram, Facebook, TikTok, X'}
Goal: ${input.goal ?? 'mix of sales, awareness, engagement, launch'}
Upcoming moments for ${countryName(brand.country)} (use the relevant ones; also consider local school holidays, paydays and moving dates such as Diwali, Eid or Lunar New Year if they matter to this audience):
${moments}
Return {"ideas":[{"title":string,"body":string (1-2 sentences on what to show/say),"platform":"instagram|facebook|tiktok|x","goal":"sales|awareness|engagement|launch","format":"Reel|Carousel|Story|Photo|Video|Text post|Graphic","moment":string|null,"suggested_date":"YYYY-MM-DD"|null}]}`)],
        3000);
    }

    case 'captions': {
      const p = (input.platform ?? 'instagram') as Platform;
      return askJson<{ versions: { text: string; hashtags: string[] }[] }>(
        `${BASE}\n\n${ctx}\n\n${platformRules(p)}`,
        [text(`Write 3 different caption versions for ${PLATFORMS[p].label}.
Topic: ${input.topic}
Tone: ${input.tone ?? brand.voice}. Length: ${input.length ?? 'medium'}.
Emoji: ${input.emoji === false ? 'none at all' : 'a few, where natural'}.
Call to action: ${input.cta ?? 'choose a fitting one'}.
Language: ${input.slang ? `English with light, natural local slang from ${brand.location ?? countryName(brand.country)} — never forced` : 'plain English'}.
Each version must fit the platform limit including hashtags.
Return {"versions":[{"text":string,"hashtags":[string]}]}`)]);
    }

    case 'rewrite': {
      const how: Record<string, string> = {
        rewrite: 'Rewrite it with a fresh angle, same message.',
        shorten: 'Make it about half as long, keep the call to action.',
        fun: 'Make it more fun and playful.',
        professional: 'Make it more professional and polished.',
      };
      const p = (input.platform ?? 'instagram') as Platform;
      return askJson<{ text: string }>(`${BASE}\n\n${ctx}\n\n${platformRules(p)}`,
        [text(`${how[input.mode] ?? how.rewrite}\n\nCaption:\n${input.text}\n\nReturn {"text":string}`)]);
    }

    case 'image_caption': {
      // input.media_path = object path in the private "media" bucket
      if (typeof input.media_path !== 'string' || !input.media_path.startsWith(brand.id + '/')) {
        throw new Error('AI_ERROR: file belongs to another brand');
      }
      const { data: file, error } = await admin.storage.from('media').download(input.media_path);
      if (error || !file) throw new Error('AI_ERROR: could not read the uploaded image');
      const buf = new Uint8Array(await file.arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      const p = (input.platform ?? 'instagram') as Platform;
      return askJson<{ description: string; versions: { text: string; hashtags: string[] }[] }>(
        `${BASE}\n\n${ctx}\n\n${platformRules(p)}`,
        [image(file.type || 'image/jpeg', btoa(bin)),
         text(`Look at this image and write 3 caption versions for ${PLATFORMS[p].label}. ${input.topic ? 'Context: ' + input.topic : ''}
Return {"description":string (what you see, one line),"versions":[{"text":string,"hashtags":[string]}]}`)]);
    }

    case 'hashtags': {
      const p = (input.platform ?? 'instagram') as Platform;
      return askJson<{ popular: string[]; niche: string[]; local: string[] }>(
        `${BASE}\n\n${ctx}`,
        [text(`Suggest hashtags for ${PLATFORMS[p].label}.
Topic: ${input.topic}
Location: ${input.location ?? brand.location ?? countryName(brand.country)}
Give 6–8 in each group: popular (broad, high volume), niche (specific to the topic), local (town, city, region of the business, e.g. #Austin #ATX #Texas).
Only real, commonly used hashtags. No banned or spammy tags.
Return {"popular":[string],"niche":[string],"local":[string]}`)]);
    }

    case 'plan_week': {
      // input.week_start (YYYY-MM-DD), input.platforms[], input.existing:[{date,title}]
      return askJson<{ posts: unknown[] }>(
        `${BASE}\n\n${ctx}`,
        [text(`Plan the week starting ${input.week_start} for these platforms: ${(input.platforms ?? ['instagram', 'facebook']).join(', ')}.
Fill ONLY days that are empty. Already planned: ${JSON.stringify(input.existing ?? [])}
Use a balanced mix across the week: promo, value tip, behind the scenes, testimonial, engagement post.
Consider these upcoming moments: ${moments}
Pick good local posting times for the business's own time zone.
Return {"posts":[{"date":"YYYY-MM-DD","time":"HH:MM","platform":string,"post_type":"promo|value tip|behind the scenes|testimonial|engagement","title":string,"caption":string,"hashtags":[string]}]}`)],
        3500);
    }

    case 'campaign_plan': {
      return askJson<{ posts: unknown[] }>(
        `${BASE}\n\n${ctx}`,
        [text(`Build a campaign plan.
Name: ${input.name}. Goal: ${input.goal}. Offer: ${input.offer ?? 'none'}.
Dates: ${input.starts_on} to ${input.ends_on}. Platforms: ${(input.platforms ?? []).join(', ')}. Budget: ${input.budget ?? 'not set'}.
Structure: teaser → launch → reminder → last chance (more than one post per stage is fine for longer campaigns).
Return {"posts":[{"stage":"teaser|launch|reminder|last_chance","date":"YYYY-MM-DD","time":"HH:MM","platform":string,"title":string,"caption":string,"hashtags":[string]}]}`)],
        3500);
    }

    case 'monthly_summary': {
      // input.month 'YYYY-MM'; we gather results server-side so numbers can't be faked by the client.
      const from = `${input.month}-01`;
      const to = new Date(new Date(from).getTime() + 32 * 86400000).toISOString().slice(0, 7) + '-01';
      const { data: posts } = await admin.from('posts')
        .select('title,platform,post_type,scheduled_at,post_results(reach,likes,comments,shares,saves,clicks,sales)')
        .eq('brand_id', brand.id).gte('scheduled_at', from).lt('scheduled_at', to);
      const { data: videos } = await admin.from('videos')
        .select('title,platform,published_at,views,likes,comments,shares,saves,avg_watch_pct,follows')
        .eq('brand_id', brand.id).gte('published_at', from).lt('published_at', to);
      return askJson<{ worked: string[]; didnt: string[]; next_month: string[]; headline: string }>(
        `${BASE}\n\n${ctx}`,
        [text(`Monthly summary for ${input.month}. Base everything on these numbers only.
Posts: ${JSON.stringify(posts ?? [])}
Videos: ${JSON.stringify(videos ?? [])}
Return {"headline":string,"worked":[string],"didnt":[string],"next_month":[string]} (3-5 bullets each, specific, cite numbers).`)]);
    }

    case 'video_insights': {
      const { data: v } = await admin.from('videos').select('*').eq('id', input.video_id).eq('brand_id', brand.id).single();
      if (!v) throw new Error('AI_ERROR: video not found');
      const { data: others } = await admin.from('videos')
        .select('title,platform,views,avg_watch_pct,shares,saves,published_at')
        .eq('brand_id', brand.id).neq('id', v.id).order('published_at', { ascending: false }).limit(15);
      const r = await askJson<{ verdict: 'worked' | 'held_back'; reasons: { title: string; body: string }[]; ideas: unknown[] }>(
        `${BASE}\n\n${ctx}`,
        [text(`Analyse this ${v.platform} video and suggest what to post next.
Video: ${JSON.stringify({ title: v.title, duration_sec: v.duration_sec, published_at: v.published_at, views: v.views, reach: v.reach, likes: v.likes, comments: v.comments, shares: v.shares, saves: v.saves, follows: v.follows, avg_watch_pct: v.avg_watch_pct, non_follower_pct: v.non_follower_pct, retention: v.retention, traffic_sources: v.traffic_sources })}
Their other recent videos for comparison: ${JSON.stringify(others ?? [])}
Explain why it got (or didn't get) views using ONLY these numbers. Then give 4 next-video ideas that build on it: a follow-up/part 2, a reply to audience interest, the same winning format with a new subject, and a fix for its weakest point.
Return {"verdict":"worked|held_back","reasons":[{"title":string,"body":string}] (3 items),"ideas":[{"kind":string,"title":string,"hook":string (what happens in the first 2 seconds),"platform":string,"length_sec":number,"best_time":string,"why":string}]}`)]);
      await admin.from('videos').update({ ai_analysis: r.data }).eq('id', v.id);
      return r;
    }
  }
}
