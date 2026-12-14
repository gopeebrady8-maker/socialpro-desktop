-- =====================================================================
-- Row Level Security: on for every public table.
-- Rule of thumb: you see a brand's data if you're a member; owners/editors
-- can change it; viewers can read and comment.
-- =====================================================================

alter table public.plans            enable row level security;
alter table public.profiles         enable row level security;
alter table public.subscriptions    enable row level security;
alter table public.brands           enable row level security;
alter table public.brand_members    enable row level security;
alter table public.brand_invites    enable row level security;
alter table public.campaigns        enable row level security;
alter table public.ideas            enable row level security;
alter table public.posts            enable row level security;
alter table public.post_comments    enable row level security;
alter table public.post_results     enable row level security;
alter table public.hashtag_groups   enable row level security;
alter table public.social_accounts  enable row level security;
alter table public.videos           enable row level security;
alter table public.ai_usage         enable row level security;
alter table public.monthly_reports  enable row level security;
alter table public.feature_flags    enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false);
$$;

-- plans & flags: readable by everyone signed in, admin can change flags
create policy plans_read on public.plans for select to authenticated using (true);
create policy flags_read on public.feature_flags for select to authenticated using (true);
create policy flags_admin on public.feature_flags for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- profiles
create policy profiles_self_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin()
         or exists (select 1 from brand_members m1 join brand_members m2 on m1.brand_id = m2.brand_id
                    where m1.user_id = auth.uid() and m2.user_id = profiles.id));
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and is_admin = (select p.is_admin from profiles p where p.id = auth.uid()));

-- subscriptions: read own; only the billing webhook (service role) writes
create policy subs_read on public.subscriptions for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- brands
create policy brands_read   on public.brands for select to authenticated using (public.can_view_brand(id));
create policy brands_insert on public.brands for insert to authenticated with check (owner_id = auth.uid());
create policy brands_update on public.brands for update to authenticated using (public.can_edit_brand(id)) with check (public.can_edit_brand(id));
create policy brands_delete on public.brands for delete to authenticated using (owner_id = auth.uid());

-- members & invites: owners manage, members read
create policy members_read on public.brand_members for select to authenticated using (public.can_view_brand(brand_id));
create policy members_owner_write on public.brand_members for all to authenticated
  using (public.brand_role_of(brand_id) = 'owner') with check (public.brand_role_of(brand_id) = 'owner');
create policy invites_owner on public.brand_invites for all to authenticated
  using (public.brand_role_of(brand_id) = 'owner') with check (public.brand_role_of(brand_id) = 'owner' and invited_by = auth.uid());

-- Brand-scoped content tables share one pattern.
do $$
declare t text;
begin
  foreach t in array array['campaigns','ideas','posts','hashtag_groups','videos','monthly_reports'] loop
    execute format('create policy %1$s_read on public.%1$s for select to authenticated using (public.can_view_brand(brand_id))', t);
    execute format('create policy %1$s_insert on public.%1$s for insert to authenticated with check (public.can_edit_brand(brand_id))', t);
    execute format('create policy %1$s_update on public.%1$s for update to authenticated using (public.can_edit_brand(brand_id)) with check (public.can_edit_brand(brand_id))', t);
    execute format('create policy %1$s_delete on public.%1$s for delete to authenticated using (public.can_edit_brand(brand_id))', t);
  end loop;
end $$;

-- social accounts: members read, owners/editors disconnect. Connecting happens in the Edge Function.
create policy social_read on public.social_accounts for select to authenticated using (public.can_view_brand(brand_id));
create policy social_delete on public.social_accounts for delete to authenticated using (public.can_edit_brand(brand_id));

-- comments: any member (viewers included) can comment; authors edit their own
create policy comments_read on public.post_comments for select to authenticated
  using (exists (select 1 from posts p where p.id = post_id and public.can_view_brand(p.brand_id)));
create policy comments_insert on public.post_comments for insert to authenticated
  with check (author_id = auth.uid() and exists (select 1 from posts p where p.id = post_id and public.can_view_brand(p.brand_id)));
create policy comments_own on public.post_comments for delete to authenticated using (author_id = auth.uid());

-- results
create policy results_read on public.post_results for select to authenticated
  using (exists (select 1 from posts p where p.id = post_id and public.can_view_brand(p.brand_id)));
create policy results_write on public.post_results for all to authenticated
  using (exists (select 1 from posts p where p.id = post_id and public.can_edit_brand(p.brand_id)))
  with check (exists (select 1 from posts p where p.id = post_id and public.can_edit_brand(p.brand_id)));

-- ai usage: users read their own; inserts come from the Edge Function (service role)
create policy ai_usage_read on public.ai_usage for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- Admin overview (read-only aggregate for the admin screen)
create or replace view public.admin_overview with (security_invoker = true) as
  select p.id, p.full_name, p.created_at, p.trial_ends_at, public.effective_tier(p.id) as tier,
         (select count(*) from brands b where b.owner_id = p.id and not b.is_demo) as brands,
         (select count(*) from ai_usage a where a.user_id = p.id and a.created_at >= date_trunc('month', now())) as ai_calls_this_month
  from profiles p
  where public.is_admin();
