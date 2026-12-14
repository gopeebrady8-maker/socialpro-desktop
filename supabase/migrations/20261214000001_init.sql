-- =====================================================================
-- SocialPro – core schema
-- One Supabase project serves the desktop app now and web/mobile later.
-- Every table has Row Level Security. Secrets (social tokens) live in a
-- private schema that the client API cannot reach at all.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Enums ----------
create type public.platform as enum ('instagram','facebook','tiktok','linkedin','x','youtube');
create type public.post_status as enum ('idea','draft','ready','posted');
create type public.brand_role as enum ('owner','editor','viewer');
create type public.plan_tier as enum ('starter','pro','agency');
create type public.brand_voice as enum ('friendly','professional','playful','bold');
create type public.content_goal as enum ('sales','awareness','engagement','launch');

-- ---------- Plans (limits enforced on the backend) ----------
create table public.plans (
  tier            public.plan_tier primary key,
  name            text not null,
  price_zar_cents int  not null,
  max_brands      int  not null,
  ai_captions_per_month int,            -- null = unlimited
  campaigns       boolean not null,
  analytics       boolean not null,
  client_reports  boolean not null,
  team_members    boolean not null
);
insert into public.plans values
  ('starter','Starter', 9900,  1, 30,   false, false, false, false),
  ('pro',    'Pro',     24900, 3, null, true,  true,  false, false),
  ('agency', 'Agency',  39900, 10, null, true, true,  true,  true);

-- ---------- Profiles ----------
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  full_name     text,
  avatar_url    text,
  is_admin      boolean not null default false,
  trial_ends_at timestamptz not null default (now() + interval '7 days'),
  created_at    timestamptz not null default now()
);

-- ---------- Subscriptions (PayFast / Paystack fill these via webhook) ----------
create table public.subscriptions (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  tier           public.plan_tier not null,
  status         text not null default 'inactive' check (status in ('active','past_due','cancelled','inactive')),
  provider       text check (provider in ('payfast','paystack')),
  provider_ref   text,
  current_period_end timestamptz,
  updated_at     timestamptz not null default now()
);

-- Effective plan: paid subscription, else Pro during the 7-day trial, else Starter.
create or replace function public.effective_tier(uid uuid)
returns public.plan_tier language sql stable security definer set search_path = public as $$
  select coalesce(
    (select s.tier from subscriptions s where s.user_id = uid and s.status = 'active'
       and (s.current_period_end is null or s.current_period_end > now())),
    (select 'pro'::plan_tier from profiles p where p.id = uid and p.trial_ends_at > now()),
    'starter'::plan_tier);
$$;

-- ---------- Brands & team ----------
create table public.brands (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references public.profiles(id) on delete cascade,
  name          text not null,
  logo_path     text,
  industry      text,
  location      text,
  target_audience text,
  voice         public.brand_voice not null default 'friendly',
  colours       text[] not null default '{}',
  products      text,
  words_to_avoid text[] not null default '{}',
  is_demo       boolean not null default false,
  created_at    timestamptz not null default now()
);

create table public.brand_members (
  brand_id   uuid not null references public.brands(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  role       public.brand_role not null,
  created_at timestamptz not null default now(),
  primary key (brand_id, user_id)
);

create table public.brand_invites (
  id         uuid primary key default gen_random_uuid(),
  brand_id   uuid not null references public.brands(id) on delete cascade,
  email      text not null,
  role       public.brand_role not null check (role <> 'owner'),
  token      text not null default encode(gen_random_bytes(24),'hex'),
  invited_by uuid not null references public.profiles(id) on delete cascade,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (brand_id, email)
);

-- Membership helper used by every RLS policy.
create or replace function public.brand_role_of(b uuid, uid uuid default auth.uid())
returns public.brand_role language sql stable security definer set search_path = public as $$
  select role from brand_members where brand_id = b and user_id = uid;
$$;

create or replace function public.can_edit_brand(b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(brand_role_of(b) in ('owner','editor'), false);
$$;

create or replace function public.can_view_brand(b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select brand_role_of(b) is not null;
$$;

-- Enforce brand limits per plan (demo brand doesn't count).
create or replace function public.enforce_brand_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare lim int; cnt int;
begin
  if new.is_demo then return new; end if;
  select max_brands into lim from plans where tier = effective_tier(new.owner_id);
  select count(*) into cnt from brands where owner_id = new.owner_id and not is_demo;
  if cnt >= lim then
    raise exception 'BRAND_LIMIT: your plan allows % brand(s). Upgrade to add more.', lim using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger brands_limit before insert on public.brands
  for each row execute function public.enforce_brand_limit();

-- Owner becomes a member automatically.
create or replace function public.add_owner_membership()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into brand_members(brand_id, user_id, role) values (new.id, new.owner_id, 'owner')
  on conflict do nothing;
  return new;
end $$;
create trigger brands_owner_member after insert on public.brands
  for each row execute function public.add_owner_membership();

-- Team members are an Agency feature.
create or replace function public.enforce_team_feature()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select owner_id into owner from brands where id = new.brand_id;
  if not (select team_members from plans where tier = effective_tier(owner)) then
    raise exception 'PLAN_FEATURE: team members need the Agency plan.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger invites_team_feature before insert on public.brand_invites
  for each row execute function public.enforce_team_feature();

-- ---------- Content ----------
create table public.campaigns (
  id         uuid primary key default gen_random_uuid(),
  brand_id   uuid not null references public.brands(id) on delete cascade,
  name       text not null,
  goal       text,
  offer      text,
  starts_on  date not null,
  ends_on    date not null,
  platforms  public.platform[] not null default '{}',
  budget_zar_cents int,
  result_note text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);

create table public.ideas (
  id         uuid primary key default gen_random_uuid(),
  brand_id   uuid not null references public.brands(id) on delete cascade,
  title      text not null,
  body       text,
  platform   public.platform,
  goal       public.content_goal,
  format     text,
  moment     text,               -- e.g. Heritage Day, payday weekend
  suggested_date date,
  source_video_id uuid,          -- set when the idea came from a video's insights
  is_saved   boolean not null default false,
  is_dismissed boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.posts (
  id           uuid primary key default gen_random_uuid(),
  brand_id     uuid not null references public.brands(id) on delete cascade,
  campaign_id  uuid references public.campaigns(id) on delete set null,
  idea_id      uuid references public.ideas(id) on delete set null,
  platform     public.platform not null,
  scheduled_at timestamptz,
  title        text not null,
  caption      text not null default '',
  hashtags     text[] not null default '{}',
  media_paths  text[] not null default '{}',   -- objects in the private "media" bucket
  post_type    text,                           -- promo, value tip, behind the scenes, testimonial, engagement
  campaign_stage text check (campaign_stage in ('teaser','launch','reminder','last_chance')),
  status       public.post_status not null default 'idea',
  approved_by  uuid references public.profiles(id) on delete set null,
  approved_at  timestamptz,
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index posts_brand_schedule on public.posts(brand_id, scheduled_at);

create table public.post_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts(id) on delete cascade,
  author_id  uuid not null references public.profiles(id) on delete cascade,
  body       text not null,
  created_at timestamptz not null default now()
);

-- Manual results (Phase 1) or CSV import from Meta Business Suite / TikTok.
create table public.post_results (
  post_id   uuid primary key references public.posts(id) on delete cascade,
  reach     int, likes int, comments int, shares int, saves int, clicks int, sales int,
  source    text not null default 'manual' check (source in ('manual','csv','api')),
  updated_at timestamptz not null default now()
);

create table public.hashtag_groups (
  id        uuid primary key default gen_random_uuid(),
  brand_id  uuid not null references public.brands(id) on delete cascade,
  name      text not null,
  hashtags  text[] not null,
  created_at timestamptz not null default now()
);

-- ---------- Connected social accounts & video stats ----------
-- Public part (safe to show in the app).
create table public.social_accounts (
  id           uuid primary key default gen_random_uuid(),
  brand_id     uuid not null references public.brands(id) on delete cascade,
  platform     public.platform not null,
  external_id  text not null,
  handle       text,
  account_type text,                -- e.g. BUSINESS / CREATOR for Instagram
  scopes       text[] not null default '{}',
  status       text not null default 'connected' check (status in ('connected','expired','revoked','error')),
  last_synced_at timestamptz,
  last_error   text,
  connected_by uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  unique (brand_id, platform, external_id)
);

-- Secret part: tokens. RLS on with NO policies + privileges revoked, so the app's
-- API keys can never read them. Only Edge Functions (service role) can.
create table public.social_tokens (
  account_id    uuid primary key references public.social_accounts(id) on delete cascade,
  access_token  text not null,
  refresh_token text,
  expires_at    timestamptz,
  updated_at    timestamptz not null default now()
);
create table public.oauth_states (
  state       text primary key,
  user_id     uuid not null,
  brand_id    uuid not null,
  platform    public.platform not null,
  created_at  timestamptz not null default now()
);
alter table public.social_tokens enable row level security;
alter table public.oauth_states  enable row level security;
revoke all on public.social_tokens from anon, authenticated;
revoke all on public.oauth_states  from anon, authenticated;

create table public.videos (
  id            uuid primary key default gen_random_uuid(),
  brand_id      uuid not null references public.brands(id) on delete cascade,
  account_id    uuid references public.social_accounts(id) on delete cascade,
  platform      public.platform not null,
  external_id   text not null,
  post_id       uuid references public.posts(id) on delete set null,
  title         text,
  permalink     text,
  thumbnail_url text,
  duration_sec  numeric,
  published_at  timestamptz,
  -- latest totals
  views int, reach int, likes int, comments int, shares int, saves int,
  follows int, profile_visits int, link_clicks int,
  avg_watch_sec numeric, avg_watch_pct numeric, total_watch_sec numeric,
  non_follower_pct numeric,
  retention     jsonb,          -- [{t:0..1, pct:0..100}] when the platform provides it (YouTube)
  traffic_sources jsonb,        -- [{label, pct}]
  raw           jsonb,
  ai_analysis   jsonb,          -- cached "why it got views" + next ideas
  synced_at     timestamptz not null default now(),
  unique (platform, external_id)
);
create index videos_brand_views on public.videos(brand_id, views desc);

-- ---------- AI usage (limits enforced by the ai Edge Function) ----------
create table public.ai_usage (
  id        bigserial primary key,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  brand_id  uuid references public.brands(id) on delete set null,
  action    text not null,
  counts_as_caption boolean not null default false,
  tokens_in int, tokens_out int,
  created_at timestamptz not null default now()
);
create index ai_usage_user_month on public.ai_usage(user_id, created_at);

create or replace function public.captions_used_this_month(uid uuid)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from ai_usage
  where user_id = uid and counts_as_caption and created_at >= date_trunc('month', now());
$$;

-- ---------- Reports & admin ----------
create table public.monthly_reports (
  id        uuid primary key default gen_random_uuid(),
  brand_id  uuid not null references public.brands(id) on delete cascade,
  month     date not null,
  summary   jsonb not null,        -- AI: what worked, what didn't, what to post next
  pdf_path  text,
  created_at timestamptz not null default now(),
  unique (brand_id, month)
);

create table public.feature_flags (
  key        text primary key,
  enabled    boolean not null default false,
  description text,
  updated_at timestamptz not null default now()
);
insert into public.feature_flags(key, enabled, description) values
  ('social_connect', true,  'Connect Instagram, Facebook, TikTok, YouTube and pull video stats'),
  ('direct_publish', false, 'Phase 2: publish posts straight to platforms'),
  ('payments',       false, 'Turn on PayFast / Paystack checkout');

-- ---------- updated_at ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger posts_touch before update on public.posts for each row execute function public.touch_updated_at();
