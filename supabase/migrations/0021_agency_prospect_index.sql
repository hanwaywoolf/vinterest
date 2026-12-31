-- Vinterest Agency's prospects as an index (seller-prospect.js, the Worker's /agency-api ops `index` and `get`):
-- the Prospects menu reads names and counts only, and a prospect's lists come down when it is opened, so an agency
-- with dozens of prospects never downloads every list on every device. The Worker fills these on each save; the
-- rows already there are filled here.
alter table public.agency_prospects
  add column wines  integer not null default 0,
  add column dishes integer not null default 0,
  add column briefs jsonb   not null default '[]'::jsonb;  -- whose briefs are written: "" for the main agency, else its id

update public.agency_prospects set
  wines  = case when jsonb_typeof(prospect->'wines')  = 'array' then jsonb_array_length(prospect->'wines')  else 0 end,
  dishes = case when jsonb_typeof(prospect->'dishes') = 'array' then jsonb_array_length(prospect->'dishes') else 0 end,
  briefs = (case when brief ? 'venue' then '[""]'::jsonb else '[]'::jsonb end)
        || coalesce((select jsonb_agg(k) from jsonb_object_keys(case when jsonb_typeof(brief->'others') = 'object' then brief->'others' else '{}'::jsonb end) k), '[]'::jsonb);
