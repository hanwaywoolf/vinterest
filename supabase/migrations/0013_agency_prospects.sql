-- Vinterest Agency's prospects (seller-prospect.js; the Worker's /agency/prospects): each restaurant a rep loaded in,
-- with Agency's reading of it and the brief Vinny wrote, so it is there on any device and for a colleague.
-- For now one shared workspace behind a username and password the Worker checks (AGENCY_USERS): nobody is signed in to
-- Supabase, so rows belong to no user, the Worker reads and writes them with the secret key, and no one else can
-- (row-level security on, no policy for anon or authenticated). `agency` and `added_by` are kept on every row so that
-- real accounts, where an agency sees only its own, are a matter of adding policies, not moving data.
create table public.agency_prospects (
  id         text primary key check (id ~ '^p-[a-z0-9-]{1,80}$'),
  agency     text not null default 'authentic' check (char_length(agency) between 1 and 60),
  name       text not null check (char_length(name) between 1 and 160),
  city       text not null default '' check (char_length(city) <= 120),
  prospect   jsonb not null,              -- the list, menu and cocktails as read, and Agency's analysis of them
  brief      jsonb,                       -- Vinny's brief for it, once written
  added_by   text not null default '' check (char_length(added_by) <= 60),
  updated_by text not null default '' check (char_length(updated_by) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index agency_prospects_agency on public.agency_prospects (agency, updated_at desc);

alter table public.agency_prospects enable row level security;
revoke all on public.agency_prospects from anon, authenticated;
grant select, insert, update, delete on public.agency_prospects to service_role;
