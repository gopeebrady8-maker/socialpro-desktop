-- The demo brand is a South African café.
create or replace function public.set_demo_country() returns trigger language plpgsql set search_path = public as $$
begin if new.is_demo and new.country is null then new.country := 'ZA'; end if; return new; end $$;
create trigger brands_demo_country before insert on public.brands for each row execute function public.set_demo_country();
