-- Ginterest (docs/ginterest.md "The shared catalogue"): what added each shared gin, for Carey's review. `source` is the
-- kind of scan (label, shelf, barcode); `how` is 'auto' when one confident reading shared it, 'confirmed' when a
-- drinker said the reading was right by keeping it; `confirms` counts drinkers who did; `added_by` is the email of the
-- signed-in drinker who first confirmed it, null when they weren't signed in or it was automatic. Read only by the
-- review screen (never sent with the catalogue).
alter table public.gin_shared add column if not exists source text check (source is null or source in ('label', 'shelf', 'barcode'));
alter table public.gin_shared add column if not exists how text not null default 'auto' check (how in ('auto', 'confirmed'));
alter table public.gin_shared add column if not exists confirms integer not null default 0 check (confirms >= 0);
alter table public.gin_shared add column if not exists added_by text;
