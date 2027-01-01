-- Which wines are scanned and rated, counted with nothing that says whose (Track.tally in pwa-track.js, the
-- Worker's POST /e). One row a scan or a rating: the wine and how it came in, and the DAY only. There is no
-- install, visit, account, address or country of the person, so a row can't be tied to anyone or to another row.
-- Server-only. The dashboard shows a named wine or producer only once it has been counted MIN times.
create table if not exists public.wine_tally (
  id bigint generated always as identity primary key,
  day date not null default current_date,
  kind text not null,
  name text not null,
  producer text, region text, country text, type text, grape text,
  vintage int, price text, source text, band text
);
create index if not exists wine_tally_day on public.wine_tally (day);
alter table public.wine_tally enable row level security;
revoke all on public.wine_tally from anon, authenticated;

-- Totals for the dashboard's wine trends. `tally` is every install since the release that counts them; `accounts`
-- is the wines signed-in people have saved, counted as PEOPLE and shown only from MIN people, so nobody's own
-- bottle is ever a line of its own.
create or replace function public.insights_wines(days int default 30, floor_n int default 5) returns jsonb
language sql security definer set search_path = public as $$
with w as (select greatest(1, least(coalesce(days, 30), 365)) as d, greatest(3, coalesce(floor_n, 5)) as f),
t as (select x.* from wine_tally x, w where x.day > current_date - w.d),
sc as (select * from t where kind = 'scan'), ra as (select * from t where kind = 'rated'),
uw as (select user_id, lower(nullif(trim(data->>'region'), '')) region, lower(nullif(trim(data->>'country'), '')) country,
    lower(nullif(trim(data->>'type'), '')) typ, lower(nullif(trim(data->'grapes'->>0), '')) grape, rating from wines where deleted_at is null)
select jsonb_build_object(
  'floor', (select f from w), 'scans', (select count(*) from sc), 'ratings', (select count(*) from ra),
  'regions', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]'::jsonb) from (select region k, count(*) n from sc where region is not null group by 1 order by 2 desc limit 15) x),
  'grapes', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]'::jsonb) from (select grape k, count(*) n from sc where grape is not null group by 1 order by 2 desc limit 15) x),
  'countries', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]'::jsonb) from (select country k, count(*) n from sc where country is not null group by 1 order by 2 desc limit 12) x),
  'types', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]'::jsonb) from (select type k, count(*) n from sc where type is not null group by 1 order by 2 desc limit 8) x),
  'prices', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select price k, count(*) n from sc where price is not null group by 1) x),
  'producers', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]'::jsonb) from (select producer k, count(*) n from sc, w where producer is not null group by 1, w.f having count(*) >= w.f order by 2 desc limit 15) x),
  'wines', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]'::jsonb) from (select name || coalesce(' · ' || producer, '') k, count(*) n from sc, w group by 1, w.f having count(*) >= w.f order by 2 desc limit 15) x),
  'loved', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n, 'hi', hi) order by (hi::float / n) desc, n desc), '[]'::jsonb) from (select region k, count(*) n, count(*) filter (where band in ('90-95', '96+')) hi from ra, w where region is not null group by 1, w.f having count(*) >= w.f limit 15) x),
  'accounts', jsonb_build_object(
    'people', (select count(distinct user_id) from uw),
    'regions', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]'::jsonb) from (select region k, count(distinct user_id) n from uw, w where region is not null group by 1, w.f having count(distinct user_id) >= w.f order by 2 desc limit 12) x),
    'grapes', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]'::jsonb) from (select grape k, count(distinct user_id) n from uw, w where grape is not null group by 1, w.f having count(distinct user_id) >= w.f order by 2 desc limit 12) x),
    'countries', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]'::jsonb) from (select country k, count(distinct user_id) n from uw, w where country is not null group by 1, w.f having count(distinct user_id) >= w.f order by 2 desc limit 12) x),
    'types', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]'::jsonb) from (select typ k, count(distinct user_id) n from uw, w where typ is not null group by 1, w.f having count(distinct user_id) >= w.f order by 2 desc limit 8) x)));
$$;
revoke all on function public.insights_wines(int, int) from public, anon, authenticated;
grant execute on function public.insights_wines(int, int) to service_role;
