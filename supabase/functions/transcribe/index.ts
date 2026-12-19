// Auto captions for the video editor: speech → timed words.
// Uses Whisper through Groq (secret GROQ_API_KEY, free tier) or OpenAI (secret OPENAI_API_KEY, paid).
// Signed-in users only; 25 MB max (about 50 minutes of mono MP3).
import { corsHeaders, json } from '../_shared/cors.ts';
import { getCaller } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const caller = await getCaller(req);
    if (!caller) return json({ error: 'Please sign in again.' }, 401);

    const groq = Deno.env.get('GROQ_API_KEY')?.replace(/[^\x21-\x7E]/g, '') || undefined;
    const key = groq ?? Deno.env.get('OPENAI_API_KEY');
    if (!key) return json({ error: 'Auto captions are not set up yet (add GROQ_API_KEY in Supabase).' }, 503);
    const endpoint = groq ? 'https://api.groq.com/openai/v1/audio/transcriptions' : 'https://api.openai.com/v1/audio/transcriptions';

    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return json({ error: 'No audio received.' }, 400);
    if (file.size > 25 * 1024 * 1024) return json({ error: 'That video is too long for auto captions (max about 50 minutes).' }, 413);

    const out = new FormData();
    out.append('file', file, 'speech.mp3');
    out.append('model', groq ? 'whisper-large-v3-turbo' : 'whisper-1');
    out.append('response_format', 'verbose_json');
    out.append('timestamp_granularities[]', 'word');
    const lang = form.get('language');
    if (typeof lang === 'string' && /^[a-z]{2}$/.test(lang)) out.append('language', lang);

    const r = await fetch(endpoint, { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: out });
    if (r.status === 429) return json({ error: 'The free captions limit was reached for now. Try again in a few minutes.' }, 429);
    if (!r.ok) return json({ error: 'Auto captions failed. Please try again.' }, 502);
    const data = await r.json();
    const words = (data.words ?? []).map((w: { word: string; start: number; end: number }) => ({ word: w.word, start: w.start, end: w.end }));
    return json({ words, language: data.language, text: data.text });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Something went wrong.' }, 500);
  }
});
