-- Team codes are six digits, like the sign-in code in the email (Carey, 1 Dec 2026): someone joining
-- types numbers only. A million codes can be guessed where eight letters and digits couldn't, so a
-- signed-in person gets TRIES_PER_HOUR (10) wrong codes an hour; past that team_join answers
-- 'too_many'. Codes already made (eight characters) still work: the column takes both.

create table public.team_join_tries (
  user_id uuid not null references auth.users(id) on delete cascade,
  at      timestamptz not null default now()
);
create index team_join_tries_user_at on public.team_join_tries (user_id, at);
alter table public.team_join_tries enable row level security;
revoke all on public.team_join_tries from anon, authenticated;

create or replace function public.team_provision(org_name text, site_name text, manager_email text,
  site_city text default null, site_country text default null, site_currency text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o uuid; s uuid; c text;
begin
  if length(trim(coalesce(site_name, ''))) = 0 then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  if position('@' in coalesce(manager_email, '')) < 2 then return jsonb_build_object('ok', false, 'error', 'email'); end if;
  insert into public.team_orgs (name) values (coalesce(nullif(trim(org_name), ''), trim(site_name))) returning id into o;
  insert into public.team_sites (org_id, name, city, country, currency)
    values (o, trim(site_name), nullif(trim(site_city), ''), upper(nullif(trim(site_country), '')), upper(nullif(trim(site_currency), ''))) returning id into s;
  loop
    c := lpad(floor(random() * 1000000)::int::text, 6, '0');
    exit when not exists (select 1 from public.team_invites where code = c);
  end loop;
  insert into public.team_invites (code, site_id, role, email, max_uses, expires_at)
    values (c, s, 'manager', lower(trim(manager_email)), 1, now() + interval '30 days');
  return jsonb_build_object('ok', true, 'site', s, 'code', c);
end $$;
revoke all on function public.team_provision(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.team_provision(text, text, text, text, text, text) to service_role;

create or replace function public.team_join(invite text, my_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); i public.team_invites; me text; m public.team_members; active_site boolean; had boolean; tries int;
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'sign_in'); end if;
  delete from public.team_join_tries where user_id = uid and at < now() - interval '1 day';
  select count(*) into tries from public.team_join_tries where user_id = uid and at > now() - interval '1 hour';
  if tries >= 10 then return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
  select * into i from public.team_invites where code = upper(regexp_replace(coalesce(invite, ''), '[^A-Za-z0-9]', '', 'g')) for update;
  if not found or i.revoked_at is not null then
    insert into public.team_join_tries (user_id) values (uid);
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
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
revoke all on function public.team_join(text, text) from public, anon;
grant execute on function public.team_join(text, text) to authenticated;
