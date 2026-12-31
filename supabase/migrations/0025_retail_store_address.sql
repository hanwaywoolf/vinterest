-- Vinterest Store (docs/store.md "The store's profile"): where the store is. The street address and postal code are
-- typed on the Profile tab; `lat` and `lng` are the point the Worker places it at, once it can, for the
-- neighbourhood figures and the distance to the nearest wholesaler's shop. Reached only through the Worker.
alter table public.retail_stores add column if not exists address text not null default '';
alter table public.retail_stores add column if not exists postal text not null default '';
alter table public.retail_stores add column if not exists lat double precision;
alter table public.retail_stores add column if not exists lng double precision;
