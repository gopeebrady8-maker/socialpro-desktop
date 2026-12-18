/** Platform rules shared by the app and (copied into) the AI function. */
export type Platform = 'instagram' | 'facebook' | 'tiktok' | 'linkedin' | 'x' | 'youtube' | 'podcast';

export const PLATFORMS: Record<Platform, { label: string; short: string; captionLimit: number; hashtagLimit: number; style: string; color: string }> = {
  instagram: { label: 'Instagram', short: 'IG', captionLimit: 2200, hashtagLimit: 30, style: 'Hook in the first line, short paragraphs, call to action, hashtags at the end (3–10 work best).', color: '#C13584' },
  facebook:  { label: 'Facebook',  short: 'FB', captionLimit: 63206, hashtagLimit: 5, style: 'Conversational, 1–3 short paragraphs, a question invites comments, 0–3 hashtags.', color: '#1877F2' },
  tiktok:    { label: 'TikTok',    short: 'TT', captionLimit: 2200, hashtagLimit: 8, style: 'Very short, punchy, playful; 3–5 hashtags; caption supports the video rather than explaining it.', color: '#0F1012' },
  linkedin:  { label: 'LinkedIn',  short: 'IN', captionLimit: 3000, hashtagLimit: 5, style: 'Professional and human, first two lines must earn the "see more", short lines, 3 hashtags max.', color: '#0A66C2' },
  x:         { label: 'X',         short: 'X',  captionLimit: 280, hashtagLimit: 2, style: 'One or two sentences, under 280 characters including hashtags, 0–2 hashtags.', color: '#0F1012' },
  youtube:   { label: 'YouTube', short: 'YT', captionLimit: 100, hashtagLimit: 3, style: 'Title under 100 characters, curiosity-driven, #Shorts optional.', color: '#D90000' },
  podcast:   { label: 'Podcast', short: 'POD', captionLimit: 4000, hashtagLimit: 0, style: 'Episode title plus a short, punchy show-notes summary with what listeners will learn.', color: '#8B5CF6' },
};

/** Platforms you can write posts for (podcasts are connected for stats, not posted to). */
export const POST_PLATFORMS: Platform[] = ['instagram', 'facebook', 'tiktok', 'x', 'youtube'];

/** Characters as people see them (emoji count once). */
export const charCount = (s: string) => Array.from(s).length;
