-- ============================================================================
-- AWS Cloud Practitioner (CLF-C02) Practice Portal - PostgreSQL / Supabase Schema
-- Migration: 001_initial_schema.sql
-- ============================================================================

-- Enable UUID generation
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  last_visited_question_id text,
  last_visited_global_number integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- 2. QUESTIONS (Immutable Question Bank)
-- ----------------------------------------------------------------------------
create table if not exists public.questions (
  id text primary key,                           -- e.g., 'PDF1-Q001', 'PDF2-Q001'
  global_number integer unique not null,         -- Global navigation sequence: 1..N
  source text not null,                          -- 'PDF1' | 'PDF2'
  source_name text not null,                     -- Original PDF file / document title
  original_number integer not null,              -- Original question # inside source PDF
  domain text not null check (domain in (
    'Cloud Concepts',
    'Security and Compliance',
    'Cloud Technology and Services',
    'Billing, Pricing and Support'
  )),
  domain_confidence text not null default 'high' check (domain_confidence in ('high', 'medium', 'needs_review')),
  needs_domain_review boolean not null default false,
  type text not null check (type in ('single', 'multiple')),
  required_answers_count integer not null default 1 check (required_answers_count >= 1),
  question_text text not null,
  options jsonb not null,                        -- { "A": "...", "B": "...", ... }
  correct_answers text[] not null,               -- e.g. '{B}' or '{A,C}'
  explanation text,
  reference_urls text[] not null default '{}',
  needs_manual_verification boolean not null default false,
  verification_reason text,
  duplicate_group_id text,
  duplicate_of_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  constraint uq_questions_source_original unique (source, original_number)
);

-- Indexes for fast filtering & direct jump
create index if not exists idx_questions_global_number on public.questions (global_number);
create index if not exists idx_questions_domain on public.questions (domain);
create index if not exists idx_questions_source on public.questions (source);
create index if not exists idx_questions_type on public.questions (type);
create index if not exists idx_questions_verification on public.questions (needs_manual_verification);

alter table public.questions enable row level security;

-- Questions catalog is read-only for clients; mutations require service role / migrations
create policy "Anyone can read questions"
  on public.questions for select
  using (true);

-- Add FK on profiles now that questions table exists
alter table public.profiles
  drop constraint if exists fk_profiles_last_visited_question;
alter table public.profiles
  add constraint fk_profiles_last_visited_question
  foreign key (last_visited_question_id) references public.questions(id) on delete set null;

-- ----------------------------------------------------------------------------
-- 3. QUESTION OPTIONS (Normalized option view/storage)
-- ----------------------------------------------------------------------------
create table if not exists public.question_options (
  id bigserial primary key,
  question_id text not null references public.questions(id) on delete cascade,
  option_key text not null,
  option_text text not null,
  is_correct boolean not null default false,
  constraint uq_question_option unique (question_id, option_key)
);

create index if not exists idx_question_options_question_id on public.question_options (question_id);

alter table public.question_options enable row level security;

create policy "Anyone can read question options"
  on public.question_options for select
  using (true);

-- ----------------------------------------------------------------------------
-- 4. USER PROGRESS (Per-user private question attempt history)
-- ----------------------------------------------------------------------------
create table if not exists public.user_progress (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  selected_answers text[] not null default '{}',
  is_checked boolean not null default false,
  is_correct boolean,
  attempts_count integer not null default 0,
  incorrect_attempts_count integer not null default 0,
  marked_for_revision boolean not null default false,
  last_attempted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_user_progress unique (user_id, question_id)
);

create index if not exists idx_user_progress_user_id on public.user_progress (user_id);
create index if not exists idx_user_progress_user_correct on public.user_progress (user_id, is_correct);
create index if not exists idx_user_progress_user_revision on public.user_progress (user_id, marked_for_revision);

alter table public.user_progress enable row level security;

create policy "Users can view their own progress"
  on public.user_progress for select
  using (auth.uid() = user_id);

create policy "Users can insert their own progress"
  on public.user_progress for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own progress"
  on public.user_progress for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own progress"
  on public.user_progress for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. BOOKMARKS
-- ----------------------------------------------------------------------------
create table if not exists public.bookmarks (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint uq_bookmarks_user_question unique (user_id, question_id)
);

create index if not exists idx_bookmarks_user_id on public.bookmarks (user_id);

alter table public.bookmarks enable row level security;

create policy "Users can view their own bookmarks"
  on public.bookmarks for select
  using (auth.uid() = user_id);

create policy "Users can insert their own bookmarks"
  on public.bookmarks for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their own bookmarks"
  on public.bookmarks for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 6. MOCK TESTS
-- ----------------------------------------------------------------------------
create table if not exists public.mock_tests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'timed_out')),
  total_questions integer not null default 65,
  answered_count integer not null default 0,
  correct_count integer not null default 0,
  incorrect_count integer not null default 0,
  unanswered_count integer not null default 0,
  raw_percentage numeric(5,2),
  estimated_scaled_score integer check (estimated_scaled_score between 100 and 1000),
  time_limit_seconds integer not null default 5400,
  time_consumed_seconds integer not null default 0,
  domain_breakdown jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_mock_tests_user_id on public.mock_tests (user_id, created_at desc);

alter table public.mock_tests enable row level security;

create policy "Users can view their own mock tests"
  on public.mock_tests for select
  using (auth.uid() = user_id);

create policy "Users can insert their own mock tests"
  on public.mock_tests for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own mock tests"
  on public.mock_tests for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own mock tests"
  on public.mock_tests for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 7. MOCK TEST ANSWERS
-- ----------------------------------------------------------------------------
create table if not exists public.mock_test_answers (
  id bigserial primary key,
  mock_test_id uuid not null references public.mock_tests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  question_order integer not null,
  option_order text[] not null,                 -- Displayed option shuffle mapping e.g. '{C,A,D,B}'
  selected_answers text[] not null default '{}',
  is_correct boolean,
  marked_for_review boolean not null default false,
  constraint uq_mock_test_question unique (mock_test_id, question_id)
);

create index if not exists idx_mock_test_answers_mock_id on public.mock_test_answers (mock_test_id, question_order);
create index if not exists idx_mock_test_answers_user_id on public.mock_test_answers (user_id);

alter table public.mock_test_answers enable row level security;

create policy "Users can view their own mock test answers"
  on public.mock_test_answers for select
  using (auth.uid() = user_id);

create policy "Users can insert their own mock test answers"
  on public.mock_test_answers for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own mock test answers"
  on public.mock_test_answers for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own mock test answers"
  on public.mock_test_answers for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 8. DAILY PRACTICE ACTIVITY (Analytics)
-- ----------------------------------------------------------------------------
create table if not exists public.practice_activity (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_date date not null,
  questions_answered integer not null default 0,
  correct_count integer not null default 0,
  constraint uq_practice_activity unique (user_id, activity_date)
);

create index if not exists idx_practice_activity_user_date on public.practice_activity (user_id, activity_date desc);

alter table public.practice_activity enable row level security;

create policy "Users can view their own activity"
  on public.practice_activity for select
  using (auth.uid() = user_id);

create policy "Users can insert their own activity"
  on public.practice_activity for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own activity"
  on public.practice_activity for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- TRIGGERS & HELPERS
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

drop trigger if exists trg_user_progress_updated_at on public.user_progress;
create trigger trg_user_progress_updated_at
  before update on public.user_progress
  for each row execute procedure public.set_updated_at();
