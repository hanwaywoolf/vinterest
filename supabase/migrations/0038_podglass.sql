-- PodGlass: a Pro person's weekly episodes, kept so they can listen again. One row a week; the audio
-- is in the private storage bucket "podglass" at <user id>/<period>.mp3 (the sample everyone gets is
-- at sample/<hash>.mp3 and has no row). Written and read only by the Worker (POST /podglass): row-level security
-- is on with no policy, and the bucket is private, so the phone gets a short-lived signed link.
create table if not exists public.podglass_episodes (
  user_id    uuid not null references auth.users(id) on delete cascade,
  period     text not null,             -- 'w-2026-12-21' (the Monday)
  title      text not null default '',
  summary    jsonb not null default '[]'::jsonb,  -- what the episode holds, a line each
  script     text not null default '',
  chars      integer not null default 0,
  seconds    integer not null default 0,          -- estimated from the words
  created_at timestamptz not null default now(),
  primary key (user_id, period)
);
alter table public.podglass_episodes enable row level security;
create index if not exists podglass_episodes_user_created on public.podglass_episodes (user_id, created_at desc);

-- (The local test database has no storage schema, so the bucket is made only where there is one.)
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public) values ('podglass', 'podglass', false) on conflict (id) do nothing;
  end if;
end $$;
