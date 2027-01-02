-- How the app is used (Track in pwa-track.js, the Worker's POST /e). One row an event: a screen opened and how
-- long it was up, a scan saved, a wine rated, a quiz answer, the Pro sheet shown. `install` is a random id made
-- on the phone: no account, email or address is stored, so a row can't be tied to a person. Server-only:
-- row-level security on with no policy, and nothing granted to the app's own roles.
create table if not exists public.app_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  install text not null,
  visit text,
  name text not null,
  props jsonb not null default '{}'::jsonb,
  os text,
  version text,
  country text
);
create index if not exists app_events_at on public.app_events (at);
create index if not exists app_events_name_at on public.app_events (name, at);
create index if not exists app_events_install on public.app_events (install);
alter table public.app_events enable row level security;
revoke all on public.app_events from anon, authenticated;
