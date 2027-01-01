-- The figures behind Vinterest's own dashboard (the Worker's GET /insights-api, behind INSIGHTS_USERS): totals and
-- counts only, never a row about one person. Usage comes from app_events (random install ids), accounts from the
-- tables the app already keeps. Only the server's key may call it.
create or replace function public.insights_summary(days int default 30) returns jsonb
language sql security definer set search_path = public, auth as $$
with w as (select greatest(1, least(coalesce(days, 30), 365)) as d),
ev as (select e.* from app_events e, w where e.at > now() - make_interval(days => w.d)),
firsts as (select install, min(at) as first_at from app_events group by install),
per as (select install,
    bool_or(name = 'onboarded' or (name = 'open' and props->>'onboarded' = 'true')) as onboarded,
    bool_or(name = 'scan_saved' or (name = 'open' and coalesce((props->>'wines')::int, 0) > 0)) as scanned,
    bool_or(name = 'rated' or (name = 'open' and coalesce((props->>'rated')::int, 0) > 0)) as rated,
    (count(*) filter (where name = 'rated') >= 3 or coalesce(max((props->>'rated')::int) filter (where name = 'open'), 0) >= 3) as rated3,
    bool_or(name = 'open' and props->>'signed_in' = 'true') as signed_in,
    bool_or(name = 'open' and props->>'pro' = 'true') as pro,
    bool_or(name = 'open' and props->>'push' = 'true') as push,
    count(distinct at::date) as days_active
  from ev group by install),
wn as (select user_id, count(*) n, count(rating) rated, max(last_scanned) last_scan from wines where deleted_at is null group by user_id)
select jsonb_build_object(
  'days', (select d from w), 'at', now(),
  'usage', jsonb_build_object(
    'installs', (select count(*) from per), 'installs_ever', (select count(*) from firsts),
    'new_installs', (select count(*) from firsts, w where first_at > now() - make_interval(days => w.d)),
    'active_7d', (select count(distinct install) from app_events where at > now() - interval '7 days'),
    'active_1d', (select count(distinct install) from app_events where at > now() - interval '1 day'),
    'visits', (select count(distinct visit) from ev), 'events', (select count(*) from ev),
    'back_2_days', (select count(*) from per where days_active >= 2)),
  'funnel', (select jsonb_build_array(
    jsonb_build_object('step', 'Opened the app', 'n', count(*)),
    jsonb_build_object('step', 'Finished onboarding', 'n', count(*) filter (where onboarded)),
    jsonb_build_object('step', 'Scanned a wine', 'n', count(*) filter (where scanned)),
    jsonb_build_object('step', 'Rated a wine', 'n', count(*) filter (where rated)),
    jsonb_build_object('step', 'Rated three (match works)', 'n', count(*) filter (where rated3)),
    jsonb_build_object('step', 'Signed in', 'n', count(*) filter (where signed_in)),
    jsonb_build_object('step', 'Push on', 'n', count(*) filter (where push)),
    jsonb_build_object('step', 'Pro', 'n', count(*) filter (where pro))) from per),
  'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'active', active, 'new', fresh, 'scans', scans, 'rated', rated) order by day), '[]'::jsonb) from (
    select g.day::date as day,
      (select count(distinct install) from ev where at::date = g.day::date) active,
      (select count(*) from firsts where first_at::date = g.day::date) fresh,
      (select count(*) from ev where name = 'scan_saved' and at::date = g.day::date) scans,
      (select count(*) from ev where name = 'rated' and at::date = g.day::date) rated
    from w, generate_series((now() - make_interval(days => w.d - 1))::date, now()::date, interval '1 day') as g(day)) x),
  'screens', (select coalesce(jsonb_agg(s order by (s->>'ms')::bigint desc), '[]'::jsonb) from (
    select jsonb_build_object('name', props->>'name', 'visits', count(*), 'installs', count(distinct install), 'ms', sum(coalesce((props->>'ms')::bigint, 0))) s
    from ev where name = 'screen' and props->>'name' is not null and props->>'name' <> '(away)' group by props->>'name') x),
  'actions', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'n', n, 'installs', i) order by n desc), '[]'::jsonb) from (
    select name, count(*) n, count(distinct install) i from ev where name not in ('screen', 'open') group by name) x),
  'scan_sources', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(props->>'source', 'label') k, count(*) n from ev where name = 'scan_saved' group by 1) x),
  'pro_sheet', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(props->>'feature', 'other') k, count(*) n from ev where name = 'pro_sheet' group by 1) x),
  'quiz', (select coalesce(jsonb_agg(jsonb_build_object('set', k, 'n', n, 'right', r, 'installs', i) order by n desc), '[]'::jsonb) from (
    select coalesce(props->>'set', 'other') k, count(*) n, count(*) filter (where props->>'right' = 'true') r, count(distinct install) i from ev where name = 'quiz_answer' group by 1) x),
  'os', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(os, 'unknown') k, count(distinct install) n from ev group by 1) x),
  'versions', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(version, 'unknown') k, count(distinct install) n from ev group by 1 order by 2 desc limit 8) x),
  'countries', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(country, '??') k, count(distinct install) n from ev group by 1 order by 2 desc limit 10) x),
  'looks', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(props->>'look', 'unknown') k, count(distinct install) n from ev where name = 'open' group by 1) x),
  'accounts', jsonb_build_object(
    'total', (select count(*) from auth.users),
    'new', (select count(*) from auth.users u, w where u.created_at > now() - make_interval(days => w.d)),
    'with_wine', (select count(*) from wn where n > 0), 'rated3', (select count(*) from wn where rated >= 3),
    'wines', (select coalesce(sum(n), 0) from wn), 'rated', (select coalesce(sum(rated), 0) from wn),
    'scanned_7d', (select count(*) from wn where last_scan > now() - interval '7 days'),
    'push', (select count(distinct user_id) from push_devices),
    'pro', (select count(*) from entitlements where tier = 'pro' and (expires_at is null or expires_at > now())),
    'pro_by_source', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(source, 'none') k, count(*) n from entitlements where tier = 'pro' and (expires_at is null or expires_at > now()) group by 1) x),
    'podglass', (select count(*) from podglass_episodes)));
$$;
revoke all on function public.insights_summary(int) from public, anon, authenticated;
grant execute on function public.insights_summary(int) to service_role;
