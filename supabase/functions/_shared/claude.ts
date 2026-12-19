/**
 * AI for SocialPro. Works with either provider; keys live only in Supabase secrets:
 *  - GEMINI_API_KEY  (Google Gemini, has a free tier; used when set)
 *  - ANTHROPIC_API_KEY (Claude, paid)
 * If both are set, Claude is used unless AI_PROVIDER=gemini.
 */
const clean = (v?: string) => v?.replace(/[^\x21-\x7E]/g, '') || undefined;
const API_KEY = clean(Deno.env.get('ANTHROPIC_API_KEY'));
const MODEL = Deno.env.get('AI_MODEL') ?? 'claude-sonnet-5-5';
const GEMINI_KEY = clean(Deno.env.get('GEMINI_API_KEY'));
const GEMINI_MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-flash-latest';
const useGemini = !!GEMINI_KEY && (!API_KEY || Deno.env.get('AI_PROVIDER') === 'gemini');

type Block =
  | { type: 'text'; text: string }
  | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } };

export interface AiResult<T> {
  data: T;
  tokensIn: number;
  tokensOut: number;
}

/** Ask the model for JSON matching the described shape. Retries once if the JSON is malformed. */
export async function askJson<T>(system: string, content: Block[], maxTokens = 2000): Promise<AiResult<T>> {
  if (useGemini) return askGemini<T>(system, content, maxTokens);
  if (!API_KEY) throw new Error('AI_NOT_CONFIGURED: set the GEMINI_API_KEY (free) or ANTHROPIC_API_KEY secret in Supabase.');
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: maxTokens,
        system: system + '\n\nReply with ONLY valid JSON. No markdown fences, no commentary.',
        messages: [{ role: 'user', content }],
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`AI_ERROR ${res.status}: ${body.slice(0, 300)}`);
    }
    const out = await res.json();
    const text: string = (out.content ?? [])
      .filter((b: { type: string }) => b.type === 'text')
      .map((b: { text: string }) => b.text)
      .join('');
    try {
      const cleaned = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
      return {
        data: JSON.parse(cleaned) as T,
        tokensIn: out.usage?.input_tokens ?? 0,
        tokensOut: out.usage?.output_tokens ?? 0,
      };
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error('AI_BAD_JSON: ' + String(lastErr));
}

export const text = (t: string): Block => ({ type: 'text', text: t });
export const image = (mediaType: string, base64: string): Block => ({
  type: 'image',
  source: { type: 'base64', media_type: mediaType, data: base64 },
});

const parse = <T>(raw: string): T => JSON.parse(raw.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()) as T;

/** Google Gemini (generateContent) with JSON output. */
async function askGemini<T>(system: string, content: Block[], maxTokens: number): Promise<AiResult<T>> {
  const parts = content.map((b) => (b.type === 'text' ? { text: b.text } : { inline_data: { mime_type: b.source.media_type, data: b.source.data } }));
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': GEMINI_KEY! },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system + '\n\nReply with ONLY valid JSON.' }] },
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json', maxOutputTokens: Math.max(maxTokens, 4000), temperature: 0.9 },
      }),
    });
    if (res.status === 429) throw new Error('AI_BUSY: the free AI limit was reached for now. Try again in a minute.');
    if (!res.ok) throw new Error(`AI_ERROR ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const out = await res.json();
    const text: string = (out.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
    try {
      return { data: parse<T>(text), tokensIn: out.usageMetadata?.promptTokenCount ?? 0, tokensOut: out.usageMetadata?.candidatesTokenCount ?? 0 };
    } catch (e) { lastErr = e; }
  }
  throw new Error('AI_BAD_JSON: ' + String(lastErr));
}
