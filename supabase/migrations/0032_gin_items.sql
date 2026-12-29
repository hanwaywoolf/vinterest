-- Ginterest accounts and sync (docs/ginterest.md "Accounts and sync"): a signed-in drinker's own things, one row each, so
-- their shelf, ratings and progress follow them between devices. The device stays the working copy (gin-shelf.js) and
-- GinSync (gin-sync.js) keeps these rows in step with it, with the user's own token: row-level security keeps every row
-- to its owner. `kind` is what the row is and `item` which one: a bottle on the shelf, a rating, a wishlist gin, a gin
-- kept only by them, a barcode they confirmed, a quiz question answered, or their plan. `changed_at` is when the device
-- changed it (the later change wins between two devices); `updated_at` is the database's own clock, which "changed
-- since I last looked" is asked from (touch_updated_at, 0003). A delete travels as `deleted`, so it reaches the others.
create table if not exists public.gin_items (
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null check (kind in ('shelf', 'rating', 'wish', 'custom', 'barcode', 'learn', 'plan')),
  item       text not null check (length(item) between 1 and 120),
  data       jsonb not null default '{}'::jsonb check (pg_column_size(data) < 200000),
  changed_at timestamptz not null default now(),
  deleted    boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, item)
);
create index if not exists gin_items_user_updated on public.gin_items (user_id, updated_at);
alter table public.gin_items enable row level security;
drop policy if exists "own gin items" on public.gin_items;
create policy "own gin items" on public.gin_items
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.gin_items from anon;
grant select, insert, update, delete on public.gin_items to authenticated;
drop trigger if exists gin_items_touch on public.gin_items;
create trigger gin_items_touch before insert or update on public.gin_items
  for each row execute function public.touch_updated_at();
