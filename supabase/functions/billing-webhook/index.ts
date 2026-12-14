/**
 * Payment webhook for PayFast (ITN) and Paystack. Payments are switched off until you
 * set the secrets and turn on the "payments" feature flag.
 *
 *  Paystack: set PAYSTACK_SECRET_KEY. Webhook URL: <project>/functions/v1/billing-webhook?provider=paystack
 *            Put { user_id, tier } in the transaction/subscription metadata when starting checkout.
 *  PayFast:  set PAYFAST_PASSPHRASE (+ PAYFAST_SANDBOX=true while testing). Notify URL: …?provider=payfast
 *            Send custom_str1=user_id and custom_str2=tier with the checkout form.
 */
import { crypto } from 'jsr:@std/crypto@1';
import { encodeHex } from 'jsr:@std/encoding@1/hex';
import { admin } from '../_shared/supabase.ts';

const TIERS = ['starter', 'pro', 'agency'];
const plus30 = () => new Date(Date.now() + 31 * 86400000).toISOString();

async function upsertSub(userId: string, tier: string, status: string, provider: string, ref: string) {
  if (!TIERS.includes(tier)) throw new Error('bad tier');
  await admin.from('subscriptions').upsert({
    user_id: userId, tier, status, provider, provider_ref: ref,
    current_period_end: status === 'active' ? plus30() : null, updated_at: new Date().toISOString(),
  });
}

Deno.serve(async (req) => {
  const provider = new URL(req.url).searchParams.get('provider');
  const raw = await req.text();

  if (provider === 'paystack') {
    const secret = Deno.env.get('PAYSTACK_SECRET_KEY');
    if (!secret) return new Response('not configured', { status: 503 });
    const key = await globalThis.crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
    const sig = encodeHex(new Uint8Array(await globalThis.crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw))));
    if (sig !== req.headers.get('x-paystack-signature')) return new Response('bad signature', { status: 401 });
    const evt = JSON.parse(raw);
    const meta = evt.data?.metadata ?? {};
    if (!meta.user_id) return new Response('ok');
    const status = ['charge.success', 'subscription.create', 'invoice.update'].includes(evt.event) ? 'active'
      : ['subscription.disable', 'subscription.not_renew'].includes(evt.event) ? 'cancelled'
      : evt.event === 'invoice.payment_failed' ? 'past_due' : null;
    if (status) await upsertSub(meta.user_id, meta.tier ?? 'pro', status, 'paystack', evt.data?.subscription_code ?? evt.data?.reference ?? '');
    return new Response('ok');
  }

  if (provider === 'payfast') {
    // 1) signature check. PayFast also recommends confirming the ITN with their server and checking
    //    the source IP; do both before going live (see README → Payments).
    const params = new URLSearchParams(raw);
    const received = params.get('signature');
    params.delete('signature');
    let str = [...params.entries()].map(([k, v]) => `${k}=${encodeURIComponent(v.trim()).replace(/%20/g, '+')}`).join('&');
    const pass = Deno.env.get('PAYFAST_PASSPHRASE');
    if (pass) str += `&passphrase=${encodeURIComponent(pass.trim()).replace(/%20/g, '+')}`;
    const md5 = encodeHex(new Uint8Array(await crypto.subtle.digest('MD5', new TextEncoder().encode(str))));
    if (md5 !== received) return new Response('bad signature', { status: 401 });
    const host = Deno.env.get('PAYFAST_SANDBOX') === 'true' ? 'sandbox.payfast.co.za' : 'www.payfast.co.za';
    const check = await fetch(`https://${host}/eng/query/validate`, { method: 'POST', body: raw, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    if ((await check.text()).trim() !== 'VALID') return new Response('not valid', { status: 400 });
    const userId = params.get('custom_str1');
    const tier = params.get('custom_str2') ?? 'pro';
    const st = params.get('payment_status');
    if (userId) await upsertSub(userId, tier, st === 'COMPLETE' ? 'active' : st === 'CANCELLED' ? 'cancelled' : 'past_due', 'payfast', params.get('token') ?? params.get('pf_payment_id') ?? '');
    return new Response('ok');
  }

  return new Response('unknown provider', { status: 400 });
});
