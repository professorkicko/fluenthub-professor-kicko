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

-- Lesson Graphic Materials table (PDFs, images, Canva/Drive slides)
create table if not exists public.lesson_materials (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  kind text not null check (kind in ('pdf', 'image', 'slides', 'link')) default 'pdf',
  storage_path text,
  external_url text,
  student_id uuid references public.profiles(id) on delete cascade,
  track_id text,
  lesson_code text,
  created_at timestamptz not null default now()
);

alter table public.lesson_materials enable row level security;

create policy "Teacher manages all lesson materials"
  on public.lesson_materials for all
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'teacher'
    )
  );

create policy "Students view only their own or assigned track materials"
  on public.lesson_materials for select
  using (
    student_id = auth.uid()
    or (
      student_id is null
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid()
          and lesson_materials.track_id = any(p.assigned_track_ids)
      )
    )
  );

-- Editable PDF Worksheet Submissions & In-Site Teacher Grading
create table if not exists public.worksheet_submissions (
  id text primary key,
  student_id uuid not null references public.profiles(id) on delete cascade,
  material_id text not null,
  material_title text not null,
  lesson_code text,
  status text not null check (status in ('rascunho', 'enviado', 'corrigido')) default 'rascunho',
  annotations jsonb not null default '[]'::jsonb,
  strokes jsonb not null default '[]'::jsonb,
  notebook_text text not null default '',
  teacher_grade text,
  teacher_feedback text,
  submitted_at timestamptz,
  graded_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.worksheet_submissions enable row level security;

create policy "Students manage their own worksheet submissions"
  on public.worksheet_submissions for all
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

create policy "Teacher can view and grade all worksheet submissions"
  on public.worksheet_submissions for all
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'teacher'
    )
  );

-- Real-time Live Google Meet Links (per student, per group, or 'default' fixed room)
create table if not exists public.live_meeting_links (
  target_key text primary key,
  meeting_url text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.live_meeting_links enable row level security;

create policy "Anyone with portal access can read live meeting links"
  on public.live_meeting_links for select
  using (true);

create policy "Portal can upsert live meeting links"
  on public.live_meeting_links for all
  using (true)
  with check (true);
