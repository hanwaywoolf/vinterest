-- Vinterest Store (docs/store.md "Training"): the shared bank of training questions. One bank for every store and
-- every person, so writing a question is paid for once. A row is one question of one course at one depth (1 the
-- basics, 5 the hardest); the first of `options` is the right answer and the app shuffles them. Written and checked
-- by scripts/retail-questions.mjs, loaded by scripts/retail-questions-load.mjs. Only the Worker's server key reads it.
create table if not exists public.retail_questions (
  course text not null,
  id text not null,
  depth int not null check (depth between 1 and 5),
  q text not null,
  options jsonb not null,
  why text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (course, id)
);
create index if not exists retail_questions_course_depth on public.retail_questions (course, depth) where active;
alter table public.retail_questions enable row level security;
