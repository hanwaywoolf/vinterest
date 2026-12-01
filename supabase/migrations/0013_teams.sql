-- Vinterest Teams for a real team (docs/business.md "Teams as its own app").
-- Until now a restaurant lived in one browser's vbiz_* keys. Here it moves to the server: an
-- organisation (a group) holds sites (a restaurant each), each site has members (a person with a
-- role), and what the app kept on the device becomes documents, either the site's (the list,
-- training, Tonight, the briefing, sales, plans) or one person's (their answers and settings).
-- Row security is by membership: a person reads their own site and nothing else; whoever runs the
-- wine programme (a manager, buyer or sommelier, or anyone given console access) writes the site's
-- documents and the team; everyone writes only their own progress. Nothing here is the consumer
-- app's: Teams is its own app, and an account in one is not an account in the other's data.

create table public.team_orgs (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(name) between 1 and 120),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.team_sites (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.team_orgs(id) on delete cascade,
  name       text not null check (length(name) between 1 and 120),
  city       text check (city is null or length(city) <= 120),
  country    text check (country is null or country ~ '^[A-Z]{2}$'),
  currency   text check (currency is null or currency ~ '^[A-Z]{3}$'),
  active     boolean not null default true,   -- switched by Vinterest (billing), never by the site
  created_at timestamptz not null default now()
);

-- The roles are TeamLearn.ROLES. person_id is the id the app's progress is keyed by (TeamLearn's
-- people), so a person's answers keep their shape when they move from one device to the server.
-- console: null follows the role (TeamLearn.canConsole), true or false overrides it.
create table public.team_members (
  site_id    uuid not null references public.team_sites(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  person_id  text not null check (person_id ~ '^[A-Za-z0-9_-]{2,40}$'),
  name       text not null check (length(name) between 1 and 80),
  role       text not null check (role in ('server','bartender','sommelier','buyer','manager')),
  console    boolean,
  status     text not null default 'active' check (status in ('active','removed')),
  joined_at  timestamptz not null default now(),
  removed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (site_id, user_id),
  unique (site_id, person_id)
);

-- An invite is a code a manager hands out: on a card in the back of house for anyone (no email,
-- several uses), or for one person's email. Redeemed only through team_join.
create table public.team_invites (
  code       text primary key check (code ~ '^[A-Z0-9]{6,12}$'),
  site_id    uuid not null references public.team_sites(id) on delete cascade,
  role       text not null check (role in ('server','bartender','sommelier','buyer','manager')),
  console    boolean,
  email      text check (email is null or position('@' in email) > 1),
  max_uses   int not null default 1 check (max_uses between 1 and 200),
  uses       int not null default 0 check (uses >= 0),
  expires_at timestamptz not null default now() + interval '14 days',
  revoked_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- The site's documents: what the app kept under one vbiz_* key each (venue: the list, menu, cards,
-- pairings and reviews; team: levels, minimums, assignments; tonight; shift: specials and the
-- briefing). Bespoke plans are rows of their own (team_plans). Sales are split three ways (Carey, 30 Nov 2026: each person sees their own
-- sales and nobody else's): `sales` is every row with who sold it and the POS item map, for
-- managers only; `sells` is each wine's totals with no names, for everyone, since the drill teaches
-- what sells first; each person's own rows are theirs in team_person_sales. `buyer` (the buyer
-- review, markups and shop prices) is for managers only too.
create table public.team_site_docs (
  site_id    uuid not null references public.team_sites(id) on delete cascade,
  doc_key    text not null check (doc_key in ('venue','team','tonight','shift','sales','sells','buyer')),
  data       jsonb not null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (site_id, doc_key)
);

-- One person's documents at a site: progress (their answers and recall dates), acks (the
-- briefings they've accepted, which the manager's register reads), vinny (their tables and
-- delivery coaching), voice (their settings).
create table public.team_person_docs (
  site_id    uuid not null references public.team_sites(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  doc_key    text not null check (doc_key in ('progress','acks','vinny','voice')),
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (site_id, user_id, doc_key)
);

-- Bespoke training plans (Carey, 30 Nov 2026: a plan is read and used only by the person it's for).
-- Written by managers, who read them all; the person it's for reads it once it's pushed to them,
-- never as a draft; nobody else on the team sees it. Their progress on it is their own answers.
create table public.team_plans (
  site_id    uuid not null references public.team_sites(id) on delete cascade,
  plan_id    text not null check (plan_id ~ '^[A-Za-z0-9_-]{2,40}$'),
  person_id  text not null,
  status     text not null check (status in ('draft','pushed')),
  data       jsonb not null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (site_id, plan_id)
);

-- One person's sales at a site (the POS rows they rang up), written by a manager when sales come
-- in, read by that person and by managers: never by anyone else on the team.
create table public.team_person_sales (
  site_id    uuid not null references public.team_sites(id) on delete cascade,
  person_id  text not null,
  data       jsonb not null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (site_id, person_id)
);

-- Claude calls a site makes, per week: written only by the server, for fair use and for what a
-- site costs to run (TeamCosts moves here). Never shown to the restaurant.
create table public.team_usage (
  site_id      uuid not null references public.team_sites(id) on delete cascade,
  kind         text not null,
  period_start date not null,
  count        int not null default 0 check (count >= 0),
  tokens_in    bigint not null default 0,
  tokens_out   bigint not null default 0,
  primary key (site_id, kind, period_start)
);

create trigger team_members_touch before insert or update on public.team_members
  for each row execute function public.touch_updated_at();
create trigger team_site_docs_touch before insert or update on public.team_site_docs
  for each row execute function public.touch_updated_at();
create trigger team_plans_touch before insert or update on public.team_plans
  for each row execute function public.touch_updated_at();
create trigger team_person_sales_touch before insert or update on public.team_person_sales
  for each row execute function public.touch_updated_at();
create trigger team_person_docs_touch before insert or update on public.team_person_docs
  for each row execute function public.touch_updated_at();

-- Who is who. Security definer so the policies can ask without reading through their own rules.
create function public.team_is_member(site uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team_members m join public.team_sites s on s.id = m.site_id
                 where m.site_id = site and m.user_id = auth.uid() and m.status = 'active' and s.active)
$$;
create function public.team_is_manager(site uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team_members m join public.team_sites s on s.id = m.site_id
                 where m.site_id = site and m.user_id = auth.uid() and m.status = 'active' and s.active
                   and coalesce(m.console, m.role in ('manager','buyer','sommelier')))
$$;
revoke all on function public.team_is_member(uuid), public.team_is_manager(uuid) from public, anon;
grant execute on function public.team_is_member(uuid), public.team_is_manager(uuid) to authenticated, service_role;

alter table public.team_orgs        enable row level security;
alter table public.team_sites       enable row level security;
alter table public.team_members     enable row level security;
alter table public.team_invites     enable row level security;
alter table public.team_site_docs   enable row level security;
alter table public.team_person_docs enable row level security;
alter table public.team_person_sales enable row level security;
alter table public.team_plans enable row level security;
alter table public.team_usage       enable row level security;

-- Signed out sees none of it.
revoke all on public.team_orgs, public.team_sites, public.team_members, public.team_invites,
  public.team_site_docs, public.team_person_docs, public.team_person_sales, public.team_plans, public.team_usage from anon;

create policy "orgs of my sites" on public.team_orgs for select to authenticated
  using (exists (select 1 from public.team_sites s where s.org_id = team_orgs.id and public.team_is_member(s.id)));
create policy "my sites" on public.team_sites for select to authenticated
  using (public.team_is_member(id));
-- Orgs and sites are made by the server (team_provision) and changed only by it (active, billing).
revoke insert, update, delete on public.team_orgs, public.team_sites from authenticated;

-- The team sees each other's names and roles (the briefing register, who's trained on what).
create policy "my team" on public.team_members for select to authenticated
  using (public.team_is_member(site_id));
-- A manager changes a person's name, role, console access and status; nobody changes who a row is.
create policy "managers run the team" on public.team_members for update to authenticated
  using (public.team_is_manager(site_id)) with check (public.team_is_manager(site_id));
revoke insert, delete, update on public.team_members from authenticated;
grant update (name, role, console, status, removed_at) on public.team_members to authenticated;

create policy "managers see invites" on public.team_invites for select to authenticated
  using (public.team_is_manager(site_id));
create policy "managers make invites" on public.team_invites for insert to authenticated
  with check (public.team_is_manager(site_id) and created_by = auth.uid() and uses = 0 and revoked_at is null);
create policy "managers revoke invites" on public.team_invites for update to authenticated
  using (public.team_is_manager(site_id)) with check (public.team_is_manager(site_id));
revoke update, delete on public.team_invites from authenticated;
grant update (revoked_at) on public.team_invites to authenticated;

create policy "the team reads the site" on public.team_site_docs for select to authenticated
  using (case when doc_key in ('sales','buyer') then public.team_is_manager(site_id) else public.team_is_member(site_id) end);
create policy "managers write the site" on public.team_site_docs for insert to authenticated
  with check (public.team_is_manager(site_id) and updated_by = auth.uid());
create policy "managers update the site" on public.team_site_docs for update to authenticated
  using (public.team_is_manager(site_id)) with check (public.team_is_manager(site_id) and updated_by = auth.uid());
revoke delete on public.team_site_docs from authenticated;

-- Your own progress, read and written while you're on the team; a manager reads everyone's
-- (readiness, the register), never writes it.
create policy "my progress" on public.team_person_docs for all to authenticated
  using (user_id = auth.uid() and public.team_is_member(site_id))
  with check (user_id = auth.uid() and public.team_is_member(site_id));
create policy "managers read progress" on public.team_person_docs for select to authenticated
  using (public.team_is_manager(site_id));

create policy "my own plans" on public.team_plans for select to authenticated
  using (public.team_is_manager(site_id) or (status = 'pushed' and public.team_is_member(site_id) and exists (
    select 1 from public.team_members m where m.site_id = team_plans.site_id
      and m.user_id = auth.uid() and m.person_id = team_plans.person_id)));
create policy "managers write plans" on public.team_plans for insert to authenticated
  with check (public.team_is_manager(site_id) and updated_by = auth.uid());
create policy "managers update plans" on public.team_plans for update to authenticated
  using (public.team_is_manager(site_id)) with check (public.team_is_manager(site_id) and updated_by = auth.uid());
create policy "managers discard plans" on public.team_plans for delete to authenticated
  using (public.team_is_manager(site_id));

create policy "my own sales" on public.team_person_sales for select to authenticated
  using (public.team_is_manager(site_id) or (public.team_is_member(site_id) and exists (
    select 1 from public.team_members m where m.site_id = team_person_sales.site_id
      and m.user_id = auth.uid() and m.person_id = team_person_sales.person_id)));
create policy "managers write sales" on public.team_person_sales for insert to authenticated
  with check (public.team_is_manager(site_id) and updated_by = auth.uid());
create policy "managers update sales" on public.team_person_sales for update to authenticated
  using (public.team_is_manager(site_id)) with check (public.team_is_manager(site_id) and updated_by = auth.uid());
revoke delete on public.team_person_sales from authenticated;

-- Running costs are Vinterest's business, never the restaurant's: no policy, no grant.
revoke all on public.team_usage from authenticated;

-- A site always keeps someone who can run it: the last active member with console access can't
-- be demoted or removed (the restaurant would be locked out of its own list).
create function public.team_keep_a_manager() returns trigger
language plpgsql security definer set search_path = public as $$
declare was boolean; now_is boolean;
begin
  was := old.status = 'active' and coalesce(old.console, old.role in ('manager','buyer','sommelier'));
  now_is := new.status = 'active' and coalesce(new.console, new.role in ('manager','buyer','sommelier'));
  if was and not now_is and not exists (
    select 1 from public.team_members m where m.site_id = old.site_id and m.user_id <> old.user_id
      and m.status = 'active' and coalesce(m.console, m.role in ('manager','buyer','sommelier'))) then
    raise exception 'last_manager' using errcode = 'check_violation';
  end if;
  if new.status = 'removed' and old.status = 'active' then new.removed_at := coalesce(new.removed_at, now()); end if;
  if new.status = 'active' then new.removed_at := null; end if;
  return new;
end $$;
create trigger team_members_keep_manager before update on public.team_members
  for each row execute function public.team_keep_a_manager();

-- A restaurant exists only once it's a customer (Carey, 30 Nov 2026: nobody sets up a restaurant
-- in the app). Vinterest provisions it from the server (POST /team-admin/site, behind TEAM_SUPER_KEY;
-- scripts/team-provision.mjs): the group, the site, and a one-use invite for the manager's email,
-- good for 30 days, which they redeem in the app like anyone else. Service role only.
create function public.team_provision(org_name text, site_name text, manager_email text,
  site_city text default null, site_country text default null, site_currency text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o uuid; s uuid; c text; chars text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; i int;
begin
  if length(trim(coalesce(site_name, ''))) = 0 then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  if position('@' in coalesce(manager_email, '')) < 2 then return jsonb_build_object('ok', false, 'error', 'email'); end if;
  insert into public.team_orgs (name) values (coalesce(nullif(trim(org_name), ''), trim(site_name))) returning id into o;
  insert into public.team_sites (org_id, name, city, country, currency)
    values (o, trim(site_name), nullif(trim(site_city), ''), upper(nullif(trim(site_country), '')), upper(nullif(trim(site_currency), ''))) returning id into s;
  loop
    c := ''; for i in 1..8 loop c := c || substr(chars, 1 + floor(random() * length(chars))::int, 1); end loop;
    exit when not exists (select 1 from public.team_invites where code = c);
  end loop;
  insert into public.team_invites (code, site_id, role, email, max_uses, expires_at)
    values (c, s, 'manager', lower(trim(manager_email)), 1, now() + interval '30 days');
  return jsonb_build_object('ok', true, 'site', s, 'code', c);
end $$;
revoke all on function public.team_provision(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.team_provision(text, text, text, text, text, text) to service_role;

-- Joining with a code: checks it's live, for this email if it names one, not used up, then adds
-- the person (or brings back someone removed) with the code's role. Returns the site and person.
create function public.team_join(invite text, my_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); i public.team_invites; me text; m public.team_members; active_site boolean; had boolean;
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'sign_in'); end if;
  select * into i from public.team_invites where code = upper(regexp_replace(coalesce(invite, ''), '[^A-Za-z0-9]', '', 'g')) for update;
  if not found or i.revoked_at is not null then return jsonb_build_object('ok', false, 'error', 'invalid'); end if;
  if i.expires_at < now() then return jsonb_build_object('ok', false, 'error', 'expired'); end if;
  select s.active into active_site from public.team_sites s where s.id = i.site_id;
  if not active_site then return jsonb_build_object('ok', false, 'error', 'invalid'); end if;
  select * into m from public.team_members where site_id = i.site_id and user_id = uid;
  had := found;
  if had and m.status = 'active' then
    return jsonb_build_object('ok', true, 'site', i.site_id, 'person', m.person_id, 'already', true);
  end if;
  if i.uses >= i.max_uses then return jsonb_build_object('ok', false, 'error', 'used_up'); end if;
  if i.email is not null then
    select email into me from auth.users where id = uid;
    if lower(coalesce(me, '')) <> lower(i.email) then return jsonb_build_object('ok', false, 'error', 'other_email'); end if;
  end if;
  if length(trim(coalesce(my_name, ''))) = 0 then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  if had then
    update public.team_members set status = 'active', role = i.role, console = i.console, name = trim(my_name)
      where site_id = i.site_id and user_id = uid returning * into m;
  else
    insert into public.team_members (site_id, user_id, person_id, name, role, console)
      values (i.site_id, uid, 'p_' || substr(md5(gen_random_uuid()::text), 1, 12), trim(my_name), i.role, i.console) returning * into m;
  end if;
  update public.team_invites set uses = uses + 1 where code = i.code;
  return jsonb_build_object('ok', true, 'site', i.site_id, 'person', m.person_id);
end $$;

-- Leaving a site yourself (a person moves on): your membership ends and your progress there goes.
-- The last manager can't leave this way (team_keep_a_manager).
create function public.team_leave(site uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.team_members set status = 'removed' where site_id = site and user_id = auth.uid() and status = 'active';
  if not found then return false; end if;
  delete from public.team_person_docs where site_id = site and user_id = auth.uid();
  return true;
end $$;

revoke all on function public.team_join(text, text), public.team_leave(uuid) from public, anon;
grant execute on function public.team_join(text, text), public.team_leave(uuid) to authenticated;

-- The Worker's check before a team call (gateTeam in _worker.js): the caller is an active member of
-- an active site, with console access when the call writes the restaurant's training, and the site
-- is under its weekly allowance. Counts the call. Service role only.
create function public.team_use(p_site uuid, p_user uuid, p_kind text, p_cap int, p_manager boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare m public.team_members; ok_site boolean; wk date := date_trunc('week', now())::date; n int;
begin
  select s.active into ok_site from public.team_sites s where s.id = p_site;
  if not coalesce(ok_site, false) then return jsonb_build_object('ok', false, 'error', 'not_on_team'); end if;
  select * into m from public.team_members where site_id = p_site and user_id = p_user and status = 'active';
  if not found then return jsonb_build_object('ok', false, 'error', 'not_on_team'); end if;
  if p_manager and not coalesce(m.console, m.role in ('manager','buyer','sommelier')) then return jsonb_build_object('ok', false, 'error', 'manager_only'); end if;
  insert into public.team_usage (site_id, kind, period_start, count) values (p_site, '_all', wk, 0) on conflict do nothing;
  update public.team_usage set count = count + 1 where site_id = p_site and kind = '_all' and period_start = wk and count < p_cap returning count into n;
  if n is null then return jsonb_build_object('ok', false, 'error', 'fair_use'); end if;
  insert into public.team_usage (site_id, kind, period_start, count) values (p_site, p_kind, wk, 1)
    on conflict (site_id, kind, period_start) do update set count = public.team_usage.count + 1;
  return jsonb_build_object('ok', true);
end $$;
-- What a call cost in tokens, added once the answer is in.
create function public.team_tokens(p_site uuid, p_kind text, p_in bigint, p_out bigint) returns void
language sql security definer set search_path = public as $$
  update public.team_usage set tokens_in = tokens_in + greatest(0, p_in), tokens_out = tokens_out + greatest(0, p_out)
   where site_id = p_site and kind = p_kind and period_start = date_trunc('week', now())::date
$$;
revoke all on function public.team_use(uuid, uuid, text, int, boolean), public.team_tokens(uuid, text, bigint, bigint) from public, anon, authenticated;
grant execute on function public.team_use(uuid, uuid, text, int, boolean), public.team_tokens(uuid, text, bigint, bigint) to service_role;
