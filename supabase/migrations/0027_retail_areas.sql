-- Vinterest Store (docs/store.md "Your area"): who lives around a store and how far the wholesaler's own shops are.
-- `retail_areas` is one row a census small area (Ontario: a 2021 Census dissemination area) at its representative
-- point, with its people, households, household income and age groups, loaded by scripts/retail-areas-load.mjs from
-- Statistics Canada's open data. `retail_outlets` is the wholesaler's shops (Ontario: LCBO stores from OpenStreetMap).
-- `retail_around` adds up the areas whose point falls inside each ring round a store and finds the nearest shops.
-- All of it is public reference data, reached only through the Worker: row-level security on, no policy.
create table if not exists public.retail_areas (
  id text primary key,
  market text not null default 'ca-on',
  lat double precision not null,
  lng double precision not null,
  pop integer, households integer, land_km2 numeric,
  income_median integer, income_avg integer,
  h_u40 integer, h_40 integer, h_70 integer, h_100 integer, h_150 integer, h_200 integer,
  a_u20 integer, a_20 integer, a_35 integer, a_50 integer, a_65 integer
);
create index if not exists retail_areas_market on public.retail_areas (market);
create table if not exists public.retail_outlets (
  id text primary key,
  market text not null default 'ca-on',
  name text not null default '',
  kind text not null default 'store',
  city text not null default '',
  address text not null default '',
  lat double precision not null,
  lng double precision not null
);
alter table public.retail_areas enable row level security;
alter table public.retail_outlets enable row level security;

create or replace function public.retail_km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371 * asin(least(1, sqrt(power(sin(radians(lat2 - lat1) / 2), 2) + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2))))
$$;

create or replace function public.retail_around(p_lat double precision, p_lng double precision, p_market text default 'ca-on')
returns jsonb language sql stable as $$
  with a as (select r.*, public.retail_km(p_lat, p_lng, r.lat, r.lng) as km from public.retail_areas r where r.market = p_market),
  rings as (select unnest(array[0.5, 2, 5, 15]::numeric[]) as r),
  agg as (
    select g.r, count(a.id) as areas, coalesce(sum(a.pop), 0) as pop, coalesce(sum(a.households), 0) as households,
      round(sum(a.income_median::numeric * a.households) filter (where a.income_median is not null and a.households > 0)
        / nullif(sum(a.households) filter (where a.income_median is not null and a.households > 0), 0)) as income,
      coalesce(sum(a.h_u40), 0) as h_u40, coalesce(sum(a.h_40), 0) as h_40, coalesce(sum(a.h_70), 0) as h_70,
      coalesce(sum(a.h_100), 0) as h_100, coalesce(sum(a.h_150), 0) as h_150, coalesce(sum(a.h_200), 0) as h_200,
      coalesce(sum(a.a_u20), 0) as a_u20, coalesce(sum(a.a_20), 0) as a_20, coalesce(sum(a.a_35), 0) as a_35,
      coalesce(sum(a.a_50), 0) as a_50, coalesce(sum(a.a_65), 0) as a_65
    from rings g left join a on a.km <= g.r group by g.r),
  near as (select id, km, pop, households, land_km2, income_median as income, h_u40, h_40, h_70, h_100, h_150, h_200, a_u20, a_20, a_35, a_50, a_65 from a order by km limit 1),
  prov as (
    select coalesce(sum(pop), 0) as pop, coalesce(sum(households), 0) as households,
      round(sum(income_median::numeric * households) filter (where income_median is not null and households > 0)
        / nullif(sum(households) filter (where income_median is not null and households > 0), 0)) as income,
      coalesce(sum(h_u40), 0) as h_u40, coalesce(sum(h_40), 0) as h_40, coalesce(sum(h_70), 0) as h_70,
      coalesce(sum(h_100), 0) as h_100, coalesce(sum(h_150), 0) as h_150, coalesce(sum(h_200), 0) as h_200,
      coalesce(sum(a_u20), 0) as a_u20, coalesce(sum(a_20), 0) as a_20, coalesce(sum(a_35), 0) as a_35,
      coalesce(sum(a_50), 0) as a_50, coalesce(sum(a_65), 0) as a_65
    from a),
  o as (select t.id, t.name, t.kind, t.city, t.address, t.lat, t.lng, public.retail_km(p_lat, p_lng, t.lat, t.lng) as km from public.retail_outlets t where t.market = p_market),
  oc as (select g.r, count(o.id) as n from rings g left join o on o.km <= g.r group by g.r)
  select jsonb_build_object(
    'rings', (select coalesce(jsonb_agg(to_jsonb(agg) order by agg.r), '[]'::jsonb) from agg),
    'nearest', (select to_jsonb(near) from near),
    'province', (select to_jsonb(prov) from prov),
    'outlets', (select coalesce(jsonb_agg(to_jsonb(x) order by x.km), '[]'::jsonb) from (select * from o order by km limit 3) x),
    'outlet_counts', (select coalesce(jsonb_agg(to_jsonb(oc) order by oc.r), '[]'::jsonb) from oc),
    'outlets_known', (select count(*) from o))
$$;
revoke execute on function public.retail_around(double precision, double precision, text) from public, anon, authenticated;
