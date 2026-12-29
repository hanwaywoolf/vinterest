-- Ginterest (docs/ginterest.md "The shared catalogue"): gins that people's scans added for everyone, and the barcodes
-- confirmed scans have tied to a gin. Written only by the Worker's POST /gin-api, after Claude identified a gin from one
-- scan with high confidence (GIN_SHARE_CONFIDENCE in _worker.js) and the gin wasn't already in the catalogue. Row-level
-- security is on with no policy, so the publishable key reads nothing; everyone reads them through /gin-api's
-- `catalogue`. `status` is 'live' when shared; 'hidden' takes one out of everyone's catalogue without deleting it.
create table if not exists public.gin_shared (
  id text primary key check (id ~ '^x-[a-z0-9-]{1,80}$'),
  name text not null,
  distillery text not null default '',
  country text not null default '',
  style text not null,
  abv numeric(4,1) check (abv is null or (abv > 0 and abv < 80)),
  botanicals jsonb not null default '[]'::jsonb,
  profile jsonb not null,
  sweet numeric(3,1) not null default 1,
  note text not null default '',
  serve jsonb not null,
  confidence integer not null check (confidence between 0 and 100),
  scans integer not null default 1 check (scans >= 1),
  status text not null default 'live' check (status in ('live', 'hidden')),
  first_seen timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.gin_barcodes (
  code text primary key check (code ~ '^[0-9]{8,14}$'),
  gin_id text not null check (gin_id ~ '^[a-z0-9-]{1,90}$'),
  scans integer not null default 1 check (scans >= 1),
  first_seen timestamptz not null default now()
);
create index if not exists gin_shared_live on public.gin_shared (status, updated_at desc);
alter table public.gin_shared enable row level security;
alter table public.gin_barcodes enable row level security;
revoke all on public.gin_shared from anon, authenticated;
revoke all on public.gin_barcodes from anon, authenticated;
