/** Calls to Supabase Edge Functions. In demo mode, returns realistic sample answers. */
import { supabase } from './supabase';
import { DEMO_MODE } from './env';
import { demoAi } from './demoAi';

export class ApiError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

export async function callFn<T = unknown>(name: string, body: Record<string, unknown>): Promise<T> {
  if (DEMO_MODE || !supabase) {
    await new Promise((r) => setTimeout(r, 700));
    return demoAi(name, body) as T;
  }
  if (!navigator.onLine) throw new ApiError('OFFLINE', 'You’re offline. AI features need an internet connection.');
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    // FunctionsHttpError carries the response; our functions always return { error: { code, message } }
    let code = 'ERROR', message = error.message;
    try {
      const ctx = (error as unknown as { context?: Response }).context;
      const j = ctx ? await ctx.json() : null;
      if (j?.error) { code = j.error.code; message = j.error.message; }
    } catch { /* keep default */ }
    throw new ApiError(code, message);
  }
  return (data?.data ?? data) as T;
}

export const ai = <T = unknown>(action: string, brandId: string, input: Record<string, unknown> = {}) =>
  callFn<T>('ai', { action, brand_id: brandId, ...input });
