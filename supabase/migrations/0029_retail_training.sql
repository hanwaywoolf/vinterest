-- Vinterest Store: training progress (docs/store.md "Training"). Progress belongs to one person, never the store as
-- a whole: a row per person and key, the key a basics course ('course:red') or one wine ('wine:<sku>'), the state
-- which lessons were read and which questions have been answered right. Server only: row-level security on with no
-- policy, so only the Worker's server key reaches it.
create table if not exists public.retail_training (
  store_id text not null references public.retail_stores(id) on delete cascade,
  username text not null,
  key text not null,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (store_id, username, key)
);
alter table public.retail_training enable row level security;
