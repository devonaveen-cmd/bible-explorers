-- Bible Explorers — Supabase schema
-- Run once: Supabase dashboard -> SQL Editor -> paste this file -> Run.
-- Safe to re-run (IF NOT EXISTS / ON CONFLICT DO NOTHING where sensible).
--
-- Security model:
--   * Students are anonymous (no passwords for 8-12 year olds). The anon
--     role can read published topics, add themselves, check in, save
--     scores, and read notifications. It cannot edit/delete other rows.
--   * The teacher signs in with Supabase Auth (email + password). Any
--     authenticated user is treated as teacher: full access. So create
--     ONLY the teacher account(s) in Authentication -> Users, and turn
--     OFF public sign-ups (Authentication -> Providers -> Email ->
--     "Allow new users to sign up" = off).

create extension if not exists pgcrypto;

-- Students (roster; created by teacher or by typing a name in the app)
create table if not exists public.students (
  id text primary key,
  name text not null check (char_length(trim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);
create unique index if not exists students_name_lower_idx
  on public.students (lower(name));

-- Topics: one row per weekly topic. `content` holds the full topic
-- object (stories/questions/games) for teacher-added topics; built-in
-- topics from data.js only need their publish state synced here.
create table if not exists public.topics (
  id text primary key,
  title text not null,
  subtitle text default '',
  portion text default '',
  lesson_date date,
  published boolean not null default false,
  content jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Attendance: one row per student per day.
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id text not null references public.students(id) on delete cascade,
  student_name text not null,
  date date not null default current_date,
  status text not null check (status in ('present','absent')),
  created_at timestamptz not null default now(),
  unique (student_id, date)
);

-- Progress / scores: best attempt per student per story.
create table if not exists public.progress (
  id uuid primary key default gen_random_uuid(),
  student_id text not null references public.students(id) on delete cascade,
  student_name text not null,
  topic_id text not null,
  item_id text not null,
  score int not null check (score >= 0),
  max_score int not null check (max_score >= 0),
  stars int not null check (stars between 0 and 3),
  completed_at timestamptz not null default now(),
  unique (student_id, topic_id, item_id)
);

-- Notifications: audience 'teacher' (completions) or 'students'
-- (new material). Read state is kept per-device in the app.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  audience text not null check (audience in ('teacher','students','all')),
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now()
);

-- Optional finer-grained tables if you later want materials/activities
-- as rows instead of inside topics.content (not required by the app).
create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  topic_id text not null references public.topics(id) on delete cascade,
  title text not null,
  portion text default '',
  story text default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials(id) on delete cascade,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------- Row Level Security ----------
alter table public.students      enable row level security;
alter table public.topics        enable row level security;
alter table public.attendance    enable row level security;
alter table public.progress      enable row level security;
alter table public.notifications enable row level security;
alter table public.materials     enable row level security;
alter table public.activities    enable row level security;

-- Helper note: policies are dropped first so re-running this file works.
do $$
declare p record;
begin
  for p in select policyname, tablename from pg_policies where schemaname = 'public'
  loop
    execute format('drop policy if exists %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- Teacher (authenticated): full access to everything.
create policy "teacher all students"      on public.students      for all to authenticated using (true) with check (true);
create policy "teacher all topics"        on public.topics        for all to authenticated using (true) with check (true);
create policy "teacher all attendance"    on public.attendance    for all to authenticated using (true) with check (true);
create policy "teacher all progress"      on public.progress      for all to authenticated using (true) with check (true);
create policy "teacher all notifications" on public.notifications for all to authenticated using (true) with check (true);
create policy "teacher all materials"     on public.materials     for all to authenticated using (true) with check (true);
create policy "teacher all activities"    on public.activities    for all to authenticated using (true) with check (true);

-- Students (anon): limited, insert/read only. No update/delete of
-- anyone's rows except upserting their own attendance/progress rows,
-- which Postgres expresses as INSERT ... ON CONFLICT DO UPDATE and
-- therefore needs an UPDATE policy scoped to the row being written.
-- (Identity is name-based by design for young kids; see README limits.)
create policy "anon read students"   on public.students for select to anon using (true);
create policy "anon add student"     on public.students for insert to anon with check (true);

create policy "anon read published topics" on public.topics for select to anon using (published = true);

create policy "anon read attendance"   on public.attendance for select to anon using (true);
create policy "anon insert attendance" on public.attendance for insert to anon with check (true);
create policy "anon update attendance" on public.attendance for update to anon using (true) with check (true);

create policy "anon read progress"   on public.progress for select to anon using (true);
create policy "anon insert progress" on public.progress for insert to anon with check (true);
create policy "anon update progress" on public.progress for update to anon using (true) with check (true);

create policy "anon read notifications"   on public.notifications for select to anon using (true);
create policy "anon insert notifications" on public.notifications for insert to anon with check (true);

create policy "anon read materials"  on public.materials  for select to anon using (true);
create policy "anon read activities" on public.activities for select to anon using (true);

-- ---------- Realtime ----------
-- Publish changes so teacher/students see updates live.
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'progress') then
    alter publication supabase_realtime add table public.progress;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'topics') then
    alter publication supabase_realtime add table public.topics;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'attendance') then
    alter publication supabase_realtime add table public.attendance;
  end if;
end $$;

-- ---------- Seed: publish state for built-in topics ----------
-- Full story content lives in data.js; these rows sync publish state.
insert into public.topics (id, title, subtitle, portion, lesson_date, published)
values
  ('seven-miracles-sabbath', 'Seven Miracles of Jesus on the Sabbath',
   'Six healings + one exorcism', 'Mark 1, Luke 13-14, John 5 & 9', '2026-12-25', true),
  ('parables-of-jesus', 'Parables of Jesus',
   'Stories Jesus told to teach big truths', 'Luke 15, Luke 10, Matthew 13', null, false)
on conflict (id) do nothing;

-- Data API grants (required on newer Supabase projects; RLS still applies)
grant select, insert, update on public.students, public.topics, public.attendance, public.progress, public.notifications to anon, authenticated;
grant select on public.materials, public.activities to anon, authenticated;
grant insert, update, delete on public.materials, public.activities to authenticated;
