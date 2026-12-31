-- Vinterest Store (docs/store.md): a retailer's store and the wines it carries. One demo store to start, reached only
-- through the Worker's POST /store-api with its server key: row-level security is on with no policy, so the
-- publishable key reads nothing. `zone` is the wholesaler's delivery region the store is in (Z1 to Z5 in Ontario).
-- A range row is one wine the store carries, keyed by the wholesale catalogue's SKU: how many it has, what it pays
-- and what it charges, each typed by the buyer and each optional. A retailer's own account, with policies on these
-- same tables, comes before a second store uses it.
create table if not exists public.retail_stores (
  id text primary key,
  name text not null,
  city text not null default '',
  zone text not null default 'Z1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.retail_range (
  store_id text not null references public.retail_stores(id) on delete cascade,
  sku text not null,
  count integer check (count is null or count >= 0),
  cost numeric(8,2) check (cost is null or cost >= 0),
  shelf numeric(8,2) check (shelf is null or shelf >= 0),
  updated_by text not null default '',
  updated_at timestamptz not null default now(),
  primary key (store_id, sku)
);
alter table public.retail_stores enable row level security;
alter table public.retail_range enable row level security;
insert into public.retail_stores (id, name, city, zone) values ('demo', 'Demo Store', 'Toronto', 'Z1') on conflict (id) do nothing;
