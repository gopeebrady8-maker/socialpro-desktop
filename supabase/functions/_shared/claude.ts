/**
 * Thin wrapper around the Anthropic Messages API.
 * The key lives only in Supabase secrets: `supabase secrets set ANTHROPIC_API_KEY=...`
 */
const API_KEY = Deno.env.get('ANTHROPIC_API_KEY');
const MODEL = Deno.env.get('AI_MODEL') ?? 'claude-sonnet-5-5';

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
  if (!API_KEY) throw new Error('AI_NOT_CONFIGURED: set the ANTHROPIC_API_KEY secret in Supabase.');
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
