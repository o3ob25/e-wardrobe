-- =========================================================
-- E-WARDROBE — Supabase Database & Storage Setup SQL
-- Run this once in your Supabase Dashboard -> SQL Editor
-- =========================================================

-- 1. Create or upgrade `wardrobe_sync` table
create table if not exists public.wardrobe_sync (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Ensure columns exist even if the table was created earlier
alter table public.wardrobe_sync
  add column if not exists payload jsonb not null default '{}'::jsonb;
alter table public.wardrobe_sync
  add column if not exists updated_at timestamptz not null default now();

-- Grant role privileges so Supabase Publishable/Anon key can read & sync
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.wardrobe_sync to anon, authenticated;

-- Enable Row Level Security (RLS)
alter table public.wardrobe_sync enable row level security;

-- Allow anon client (protected by VITE_APP_PASSWORD lock screen) to access `samuel_main_wardrobe`
drop policy if exists "Allow anon read samuel_main_wardrobe" on public.wardrobe_sync;
create policy "Allow anon read samuel_main_wardrobe"
  on public.wardrobe_sync
  for select
  to anon, authenticated
  using (id = 'samuel_main_wardrobe');

drop policy if exists "Allow anon insert samuel_main_wardrobe" on public.wardrobe_sync;
create policy "Allow anon insert samuel_main_wardrobe"
  on public.wardrobe_sync
  for insert
  to anon, authenticated
  with check (id = 'samuel_main_wardrobe');

drop policy if exists "Allow anon update samuel_main_wardrobe" on public.wardrobe_sync;
create policy "Allow anon update samuel_main_wardrobe"
  on public.wardrobe_sync
  for update
  to anon, authenticated
  using (id = 'samuel_main_wardrobe')
  with check (id = 'samuel_main_wardrobe');

-- 2. Ensure public Storage bucket `wardrobe-images` and upload/read policies
insert into storage.buckets (id, name, public)
values ('wardrobe-images', 'wardrobe-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read wardrobe-images" on storage.objects;
create policy "Public read wardrobe-images"
  on storage.objects
  for select
  to public
  using (bucket_id = 'wardrobe-images');

drop policy if exists "Anon upload wardrobe-images" on storage.objects;
create policy "Anon upload wardrobe-images"
  on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id = 'wardrobe-images');

drop policy if exists "Anon update wardrobe-images" on storage.objects;
create policy "Anon update wardrobe-images"
  on storage.objects
  for update
  to anon, authenticated
  using (bucket_id = 'wardrobe-images')
  with check (bucket_id = 'wardrobe-images');
