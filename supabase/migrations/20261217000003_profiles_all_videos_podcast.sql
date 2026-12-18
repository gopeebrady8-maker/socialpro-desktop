-- Connected account profiles, full video libraries, podcasts, brand website, logo rules.
alter table public.social_accounts
  add column if not exists display_name text, add column if not exists avatar_url text,
  add column if not exists profile_url text, add column if not exists bio text,
  add column if not exists followers bigint, add column if not exists following bigint,
  add column if not exists posts_count bigint, add column if not exists total_views bigint,
  add column if not exists total_likes bigint;
alter table public.videos add column if not exists media_type text, add column if not exists detail_synced_at timestamptz;
alter table public.brands add column if not exists website text check (website is null or website ~* '^https?://');
create index if not exists videos_account_detail_idx on public.videos(account_id, detail_synced_at nulls first);
alter type public.platform add value if not exists 'podcast';
update storage.buckets set allowed_mime_types = array['image/png','image/jpeg','image/webp'], file_size_limit = 5242880 where id = 'logos';
