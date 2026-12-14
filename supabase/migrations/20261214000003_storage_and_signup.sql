-- =====================================================================
-- Private media storage + new-user setup (profile + demo brand + sample week)
-- =====================================================================

-- Private bucket. Object paths are "<brand_id>/<anything>".
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 524288000)          -- 500 MB per file (videos)
on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit)
values ('logos', 'logos', false, 5242880)
on conflict (id) do nothing;

create policy media_read on storage.objects for select to authenticated
  using (bucket_id in ('media','logos') and public.can_view_brand(((storage.foldername(name))[1])::uuid));
create policy media_write on storage.objects for insert to authenticated
  with check (bucket_id in ('media','logos') and public.can_edit_brand(((storage.foldername(name))[1])::uuid));
create policy media_update on storage.objects for update to authenticated
  using (bucket_id in ('media','logos') and public.can_edit_brand(((storage.foldername(name))[1])::uuid));
create policy media_delete on storage.objects for delete to authenticated
  using (bucket_id in ('media','logos') and public.can_edit_brand(((storage.foldername(name))[1])::uuid));

-- Demo brand + a sample week, created for every new user.
create or replace function public.create_demo_brand(uid uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare b uuid; c uuid; wk date := date_trunc('week', now())::date; -- Monday
begin
  insert into brands(owner_id, name, industry, location, target_audience, voice, colours, products, words_to_avoid, is_demo)
  values (uid, 'Salt & Ember Café', 'Café and restaurant', 'Amanzimtoti, KwaZulu-Natal',
          'Locals, families and Durban day-trippers, 25–55', 'friendly',
          array['#1F3A34','#E9B872','#F6EFE4'], 'Breakfast, brunch, coffee, milkshakes, festive menu, gift vouchers',
          array['cheap','guys','best in the world'], true)
  returning id into b;

  insert into campaigns(brand_id, name, goal, offer, starts_on, ends_on, platforms, budget_zar_cents, created_by)
  values (b, 'Festive Feast', 'Festive table bookings', '15% off groups of 6+', wk - 4, wk + 10,
          array['instagram','facebook','tiktok']::platform[], 150000, uid)
  returning id into c;

  insert into posts(brand_id, campaign_id, platform, scheduled_at, title, caption, hashtags, post_type, status, created_by) values
   (b, c, 'instagram', wk + time '09:00', 'Festive menu teaser',
      'Our festive menu lands this Friday. Slow-roasted lamb, gingerbread milkshakes and sea views. Book your table now, link in bio.',
      array['#Amanzimtoti','#DurbanEats','#FestiveSeason'], 'promo', 'ready', uid),
   (b, null, 'facebook', wk + 1 + time '12:30', 'How we pack a beach picnic',
      'Heading to the beach this weekend? Here is how we pack a picnic that survives the Toti sun.', '{}', 'value tip', 'draft', uid),
   (b, null, 'tiktok', wk + 2 + time '18:00', 'Kitchen prep at 5am', '', '{}', 'behind the scenes', 'idea', uid),
   (b, null, 'linkedin', wk + 3 + time '08:00', 'Thandi''s 5-star review',
      '"I drive from Durban for this breakfast." Thank you, Thandi.', '{}', 'testimonial', 'ready', uid),
   (b, c, 'instagram', wk + 4 + time '17:00', 'Festive menu is live',
      'It''s here. The festive menu is on from today. Book your table, link in bio.', '{}', 'promo', 'draft', uid);

  insert into ideas(brand_id, title, body, platform, goal, format, moment) values
   (b, 'Story about the regulars who made the café a community', 'Two regulars who met at the café share what it means to them.', 'facebook', 'awareness', 'Story post', 'Day of Reconciliation'),
   (b, '"Treat yourself" brunch combo', 'Plate the combo on camera, price on screen at second three.', 'instagram', 'sales', 'Reel', 'Payday weekend'),
   (b, '12 days of festive specials', 'One special a day; followers vote for tomorrow''s pick.', 'instagram', 'engagement', 'Carousel', 'Festive season');

  insert into hashtag_groups(brand_id, name, hashtags) values
   (b, 'Every post (local)', array['#Amanzimtoti','#Toti','#SouthCoastEats','#KZNFood']),
   (b, 'Festive menu', array['#FestiveSeason','#ChristmasFood','#DurbanEats','#Amanzimtoti']);
  return b;
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, full_name, avatar_url)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), new.raw_user_meta_data->>'avatar_url')
  on conflict do nothing;
  -- Accept any pending team invites for this email.
  insert into brand_members(brand_id, user_id, role)
    select brand_id, new.id, role from brand_invites where lower(email) = lower(new.email) and accepted_at is null
  on conflict do nothing;
  update brand_invites set accepted_at = now() where lower(email) = lower(new.email) and accepted_at is null;
  perform create_demo_brand(new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
