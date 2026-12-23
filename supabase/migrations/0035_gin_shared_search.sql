-- Ginterest (docs/ginterest.md "The shared catalogue"): a gin found by typing its name is shared too once the drinker
-- keeps it (Carey, 23 Dec 2026), so `source` can be 'search'.
alter table public.gin_shared drop constraint if exists gin_shared_source_check;
alter table public.gin_shared add constraint gin_shared_source_check check (source is null or source in ('label', 'shelf', 'barcode', 'search'));
