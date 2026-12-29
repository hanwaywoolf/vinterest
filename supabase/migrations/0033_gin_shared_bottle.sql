-- Ginterest (docs/ginterest.md "Bottle pictures"): how a shared gin's own bottle looks, so the app draws that bottle
-- rather than a generic one: its shape (one the app can draw) and the colours of its glass, label, cap, lettering and,
-- when it isn't clear, its liquid. Read by Claude from the scan's photo, or from what it knows of the bottle when a gin
-- was named by a barcode. Null draws the plain bottle.
alter table public.gin_shared add column if not exists bottle jsonb;
