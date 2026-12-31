-- Ginterest (docs/ginterest.md "The story"): where a shared gin is distilled, as a scan read it: {name, lat, lng}, the
-- town or district and its position, so the story's map can close in on it and not only on the country. Null when the
-- reading didn't know.
alter table public.gin_shared add column if not exists place jsonb;
