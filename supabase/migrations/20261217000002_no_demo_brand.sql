-- New accounts start empty (no sample "Salt & Ember Café" brand).
create or replace function public.handle_new_user()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  insert into profiles(id, full_name, avatar_url)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), new.raw_user_meta_data->>'avatar_url')
  on conflict do nothing;
  insert into brand_members(brand_id, user_id, role)
    select brand_id, new.id, role from brand_invites where lower(email) = lower(new.email) and accepted_at is null
  on conflict do nothing;
  update brand_invites set accepted_at = now() where lower(email) = lower(new.email) and accepted_at is null;
  return new;
end $function$;
