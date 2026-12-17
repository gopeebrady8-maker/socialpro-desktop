-- Security hardening (from Supabase's security advisor).
-- Trigger functions and internal helpers can't be called through the API at all.
-- The helpers that RLS policies use stay callable by signed-in users only.

alter function public.touch_updated_at() set search_path = public;

-- Nobody signed out can call any of our functions.
revoke execute on function
  public.add_owner_membership(), public.enforce_brand_limit(), public.enforce_team_feature(), public.handle_new_user(),
  public.set_demo_country(), public.touch_updated_at(), public.create_demo_brand(uuid), public.captions_used_this_month(uuid),
  public.brand_role_of(uuid, uuid), public.can_edit_brand(uuid), public.can_view_brand(uuid), public.effective_tier(uuid), public.is_admin()
  from public, anon;

-- Triggers and server-only helpers: not callable by signed-in users either (Edge Functions use the service role).
revoke execute on function
  public.add_owner_membership(), public.enforce_brand_limit(), public.enforce_team_feature(), public.handle_new_user(),
  public.set_demo_country(), public.touch_updated_at(), public.create_demo_brand(uuid), public.captions_used_this_month(uuid)
  from authenticated;

-- Used inside RLS policies and by the app: signed-in users only.
grant execute on function public.brand_role_of(uuid, uuid), public.can_edit_brand(uuid), public.can_view_brand(uuid),
  public.effective_tier(uuid), public.is_admin() to authenticated;
grant execute on function public.captions_used_this_month(uuid), public.create_demo_brand(uuid) to service_role;
