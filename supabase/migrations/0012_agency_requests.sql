-- The Vinterest Agency website's "Talk to us" form (site/agency/_worker.js, POST /api/talk). Nobody is signed in
-- when they fill it in, so rows belong to no user: the Worker writes them with the secret key, and no one else
-- can read or write them (row-level security on, and no policy for anon or authenticated). The choices are the
-- form's own lists; the Worker refuses anything else before it gets here. An agency can ask more than once, so
-- the email isn't unique.
create table public.agency_requests (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  first_name  text not null check (char_length(first_name) between 1 and 80),
  last_name   text not null check (char_length(last_name) between 1 and 80),
  email       text not null check (email = lower(email) and char_length(email) between 3 and 254 and position('@' in email) > 1),
  company     text not null check (char_length(company) between 1 and 120),
  role        text not null check (role in ('owner','manager','rep','other')),
  seats       text not null check (char_length(seats) <= 20),
  market      text not null check (char_length(market) between 1 and 120),
  message     text check (char_length(message) <= 2000),
  status      text not null default 'new' check (status in ('new','contacted','piloting','declined'))
);

alter table public.agency_requests enable row level security;
revoke all on public.agency_requests from anon, authenticated;
grant select, insert, update on public.agency_requests to service_role;
