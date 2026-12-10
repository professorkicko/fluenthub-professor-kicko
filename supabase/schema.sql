-- FluentHub — Professor Kicko
-- Ready-to-run Supabase PostgreSQL schema with Row Level Security (RLS)
-- Use this when activating cloud authentication and cross-device progress sync.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('teacher', 'student')) default 'student',
  display_name text not null,
  cefr_level text not null default 'A2',
  goal text not null default '',
  next_class text not null default 'A combinar',
  notes text not null default '',
  assigned_track_ids text[] not null default '{}',
  access_code text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_progress (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  completed_lesson_ids text[] not null default '{}',
  completed_catalog_lesson_ids text[] not null default '{}',
  mastered_flashcard_ids text[] not null default '{}',
  quiz_best_score integer,
  quiz_attempts integer not null default 0,
  total_xp integer not null default 0,
  study_days_completed text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.student_progress enable row level security;

-- Students can read/update only their own profile; teacher can manage all profiles
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Teacher can manage all profiles"
  on public.profiles for all
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'teacher'
    )
  );

-- Students manage their own progress; teacher can view all student progress
create policy "Users manage own progress"
  on public.student_progress for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Teacher can read all progress"
  on public.student_progress for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'teacher'
    )
  );
