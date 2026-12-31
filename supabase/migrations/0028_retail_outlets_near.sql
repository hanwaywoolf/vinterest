-- Vinterest Store: the wholesaler's shops near a point, for the map on Your area (docs/store.md "Your area").
-- retail_around gives the nearest three for the list; the map draws every one in view, so this returns all of them
-- within p_km, nearest first. Server-only, like the rest.
create or replace function public.retail_outlets_near(p_lat double precision, p_lng double precision, p_km numeric default 60, p_market text default 'ca-on')
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.km), '[]'::jsonb) from (
    select t.id, t.name, t.kind, t.city, t.address, t.lat, t.lng, round(public.retail_km(p_lat, p_lng, t.lat, t.lng)::numeric, 2) as km
    from public.retail_outlets t where t.market = p_market and public.retail_km(p_lat, p_lng, t.lat, t.lng) <= p_km
    order by km limit 400) x
$$;
revoke execute on function public.retail_outlets_near(double precision, double precision, numeric, text) from public, anon, authenticated;
