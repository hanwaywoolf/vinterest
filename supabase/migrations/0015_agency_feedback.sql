-- Vinterest Agency's own feedback (seller-feedback.js; the Worker's /agency-api, ops feedback_add, feedback_list and
-- feedback_set): a note someone on Vinterest's team leaves on a part of the interface, signed in to the shared space,
-- by a right click or a long hold. Each row says where it was left (the page, the part of it, the words under the
-- pointer, the prospect, agency and market open) so it can be found again and acted on.
-- The Worker reads and writes them with the secret key behind the AGENCY_USERS sign-in; no one else can
-- (row-level security on, no policy for anon or authenticated).
create table public.agency_feedback (
  id         uuid primary key default gen_random_uuid(),
  note       text not null check (char_length(note) between 1 and 6000),
  status     text not null default 'open' check (status in ('open', 'done')),
  tab        text not null default '' check (char_length(tab) <= 40),
  target     text not null default '' check (char_length(target) <= 400),   -- the test ids from the element outwards
  snippet    text not null default '' check (char_length(snippet) <= 400),  -- the words under the pointer
  context    jsonb not null default '{}'::jsonb,                            -- prospect, agency, market, wine card, screen size, address
  added_by   text not null default '' check (char_length(added_by) <= 60),
  done_by    text not null default '' check (char_length(done_by) <= 60),
  created_at timestamptz not null default now(),
  done_at    timestamptz
);

create index agency_feedback_open on public.agency_feedback (status, created_at desc);

alter table public.agency_feedback enable row level security;
revoke all on public.agency_feedback from anon, authenticated;
grant select, insert, update, delete on public.agency_feedback to service_role;
