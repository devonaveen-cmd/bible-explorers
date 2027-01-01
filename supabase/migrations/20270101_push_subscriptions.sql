-- Bible Explorers Web Push subscriptions.
-- Run once: Supabase dashboard -> SQL Editor -> paste -> Run. Safe to re-run.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  audience text not null default 'students' check (audience in ('teacher','students','all')),
  student_id text,
  student_name text,
  user_agent text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "anon add push subscription" on public.push_subscriptions;
drop policy if exists "anon update push subscription" on public.push_subscriptions;
drop policy if exists "teacher all push subscriptions" on public.push_subscriptions;
-- Students/parents (anon) may register/refresh ONLY their own device row
-- (upsert by endpoint). No anon SELECT: endpoints are not readable back.
create policy "anon add push subscription" on public.push_subscriptions
  for insert to anon with check (char_length(endpoint) between 20 and 2000);
create policy "anon update push subscription" on public.push_subscriptions
  for update to anon using (true) with check (char_length(endpoint) between 20 and 2000);
create policy "teacher all push subscriptions" on public.push_subscriptions
  for all to authenticated using (true) with check (true);
grant insert, update on public.push_subscriptions to anon;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
-- service_role (Edge Function sender) bypasses RLS automatically.
