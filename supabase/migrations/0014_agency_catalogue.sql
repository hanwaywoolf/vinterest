-- Vinterest Agency's catalogues (seller-match.js SellerAgency; the Worker's /agency-api ops `markets` and `catalogue`):
-- an agency's listings, one catalogue per market (a province, a state, a country), so the app loads the market a
-- prospect is in rather than carrying every market in its build. scripts/agency-catalogue-load.mjs fills both tables
-- from the agency's file (intake/<agency>/catalogue-nat.json) through scripts/seller-catalogue.mjs's cutMarket, so a
-- row's `item` is exactly what the app reads; a live feed would write the same rows.
-- Read and written by the Worker and the loader with a secret key only (row-level security on, no policy), as
-- agency_prospects is.
create table public.agency_catalogues (
  agency     text not null check (agency ~ '^[a-z0-9-]{1,40}$'),
  market     text not null check (market ~ '^[A-Z0-9-]{1,12}$'),
  name       text not null check (char_length(name) between 1 and 80),   -- the market's name: "British Columbia"
  meta       jsonb not null,                                             -- the catalogue's `agency` block: name, logo, currency, source, fetched
  items      integer not null default 0,
  wines      integer not null default 0,
  spirits    integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (agency, market)
);

create table public.agency_catalogue_items (
  agency     text not null,
  market     text not null,
  id         text not null check (char_length(id) between 1 and 60),     -- the item's id in the app: "c-12345"
  kind       text not null check (kind in ('wine', 'spirit', 'beer')),
  producer   text not null default '',
  name       text not null default '',
  price      numeric,
  status     text not null default '',
  item       jsonb not null,                                             -- the listing as the app reads it
  seen_at    timestamptz not null default now(),                         -- the load that last had it: older rows are removed
  primary key (agency, market, id),
  foreign key (agency, market) references public.agency_catalogues (agency, market) on delete cascade
);

alter table public.agency_catalogues enable row level security;
alter table public.agency_catalogue_items enable row level security;
revoke all on public.agency_catalogues, public.agency_catalogue_items from anon, authenticated;
grant select, insert, update, delete on public.agency_catalogues, public.agency_catalogue_items to service_role;
