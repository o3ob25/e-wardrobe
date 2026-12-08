-- =========================================================
-- E-WARDROBE — Supabase Multi-Profile Database & Storage SQL
-- Run this in Supabase Dashboard -> SQL Editor to enable
-- multi-profile sync (`samuel_main_wardrobe`, `e_wardrobe_profiles_registry`,
-- and all custom `profile_*` wardrobes + isolated image folders).
-- =========================================================

-- 1. Create or upgrade `wardrobe_sync` table
create table if not exists public.wardrobe_sync (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.wardrobe_sync
  add column if not exists payload jsonb not null default '{}'::jsonb;
alter table public.wardrobe_sync
  add column if not exists updated_at timestamptz not null default now();

-- Grant role privileges so Publishable/Anon key can read, sync & delete custom profiles
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.wardrobe_sync to anon, authenticated;

-- Enable Row Level Security (RLS)
alter table public.wardrobe_sync enable row level security;

-- Drop old single-profile policies if present
drop policy if exists "Allow anon read samuel_main_wardrobe" on public.wardrobe_sync;
drop policy if exists "Allow anon insert samuel_main_wardrobe" on public.wardrobe_sync;
drop policy if exists "Allow anon update samuel_main_wardrobe" on public.wardrobe_sync;

-- Multi-profile policies (Main wardrobe + Profiles registry + Custom `profile_*` rows)
drop policy if exists "Allow anon read e_wardrobe profiles" on public.wardrobe_sync;
create policy "Allow anon read e_wardrobe profiles"
  on public.wardrobe_sync
  for select
  to anon, authenticated
  using (
    id = 'samuel_main_wardrobe'
    or id = 'e_wardrobe_profiles_registry'
    or id like 'profile_%'
  );

drop policy if exists "Allow anon insert e_wardrobe profiles" on public.wardrobe_sync;
create policy "Allow anon insert e_wardrobe profiles"
  on public.wardrobe_sync
  for insert
  to anon, authenticated
  with check (
    id = 'samuel_main_wardrobe'
    or id = 'e_wardrobe_profiles_registry'
    or id like 'profile_%'
  );

drop policy if exists "Allow anon update e_wardrobe profiles" on public.wardrobe_sync;
create policy "Allow anon update e_wardrobe profiles"
  on public.wardrobe_sync
  for update
  to anon, authenticated
  using (
    id = 'samuel_main_wardrobe'
    or id = 'e_wardrobe_profiles_registry'
    or id like 'profile_%'
  )
  with check (
    id = 'samuel_main_wardrobe'
    or id = 'e_wardrobe_profiles_registry'
    or id like 'profile_%'
  );

drop policy if exists "Allow anon delete custom profiles" on public.wardrobe_sync;
create policy "Allow anon delete custom profiles"
  on public.wardrobe_sync
  for delete
  to anon, authenticated
  using (id like 'profile_%');

-- 2. Ensure public Storage bucket `wardrobe-images` (subfolders per Profile ID)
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
