-- Worldwide: each brand picks its country (ISO code like 'US', 'GB', 'ZA') for local moments and spelling.
alter table public.brands add column if not exists country text check (country is null or country ~ '^[A-Z]{2}$');
