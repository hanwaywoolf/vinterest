-- Ginterest (docs/ginterest-store.md "Counting and caps"): one row for every reading Claude does for a drinker, so the
-- Worker can count a month's readings per account or device and refuse past the plan, and so the model mix can be
-- judged from real scans (which model answered, how sure, whether the backup was needed). No photo, gin or text is
-- kept. `who` is u:<account id>, d:<device id> or i:<hashed address>; `ip` is a keyed hash of the address, never the
-- address. Only the Worker reads or writes it (the secret key); nobody else has a policy.
create table if not exists public.gin_reads (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  who text not null,
  ip text,
  plan text not null default 'free' check (plan in ('free', 'unlocked')),
  kind text not null check (kind in ('label', 'shelf', 'menu', 'search', 'barcode')),
  grp text not null check (grp in ('light', 'heavy')),
  model text,
  by text,
  confidence integer,
  known boolean
);
create index if not exists gin_reads_who_at on public.gin_reads (who, at desc);
create index if not exists gin_reads_ip_at on public.gin_reads (ip, at desc);
alter table public.gin_reads enable row level security;
