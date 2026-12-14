-- Optional: refresh every connected account's video stats every 6 hours.
-- Run once in the Supabase SQL editor after deploying the functions.
-- Replace <PROJECT-REF> and <CRON_SECRET> (the same value you set with `supabase secrets set CRON_SECRET=...`).
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('socialpro-sync', '0 */6 * * *', $$
  select net.http_post(
    url := 'https://<PROJECT-REF>.supabase.co/functions/v1/social-sync',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret','<CRON_SECRET>'),
    body := '{"all": true}'::jsonb
  );
$$);
