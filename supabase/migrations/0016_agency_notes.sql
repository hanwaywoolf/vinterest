-- What Vinterest Agency's people add about an agency's own wines and houses, shared through the Worker's
-- /agency-api (ops notes_list and notes_save; seller-cloud.js, SellerShared): a wine's story written on its lesson
-- (kind 'story', key the wine's id and year) and a producer's positioning corrected on a wine card (kind 'position',
-- key the producer's name as the app keys it). One row per agency, kind and key; the later save wins, and a
-- correction taken back is kept as a row with a null value, so it is taken back on every device.
-- The Worker reads and writes them with the secret key behind the AGENCY_USERS sign-in; no one else can
-- (row-level security on, no policy for anon or authenticated).
create table public.agency_notes (
  agency     text not null check (agency ~ '^[a-z0-9-]{1,40}$'),
  kind       text not null check (kind in ('story', 'position')),
  key        text not null check (char_length(key) between 1 and 200),
  value      jsonb,
  updated_by text not null default '' check (char_length(updated_by) <= 60),
  updated_at timestamptz not null default now(),
  primary key (agency, kind, key)
);

alter table public.agency_notes enable row level security;
revoke all on public.agency_notes from anon, authenticated;
grant select, insert, update, delete on public.agency_notes to service_role;
