-- Vinterest Store (docs/store.md "The LCBO's shelf price"): what a wine sells for at the wholesaler's own shops, read
-- from its public product page one wine at a time when a buyer asks (the Worker's /store-api op `shelf`), kept so the
-- same wine isn't read again within a week, and counted per store against a daily cap. One row a SKU, the latest
-- reading; reached only through the Worker.
create table if not exists public.retail_shelf_prices (
  sku text primary key,
  price numeric(8,2) not null check (price >= 0),
  url text not null default '',
  store_id text not null default '',
  fetched_by text not null default '',
  fetched_at timestamptz not null default now()
);
create index if not exists retail_shelf_prices_store_at on public.retail_shelf_prices (store_id, fetched_at desc);
alter table public.retail_shelf_prices enable row level security;
