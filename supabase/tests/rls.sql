-- Row-level security: user A can't read or write user B's rows; nobody signed in can write Pro or
-- usage; signed-out requests see nothing; the service role (the Worker) can do what it needs.
\set ON_ERROR_STOP 1
\set A '''aaaaaaaa-0000-0000-0000-00000000000a'''
\set B '''bbbbbbbb-0000-0000-0000-00000000000b'''
insert into auth.users values (:A), (:B);

-- A helper: run `sql` as `role` for user `uid`, and say whether it was refused.
create function pg_temp.refused(role text, uid text, sql text) returns boolean language plpgsql as $$
begin
  perform set_config('role', role, true);
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
  begin execute sql; exception when insufficient_privilege or check_violation or with_check_option_violation then
    perform set_config('role', 'postgres', true); return true; end;
  perform set_config('role', 'postgres', true);
  return false;
end $$;
create function pg_temp.count_as(role text, uid text, sql text) returns int language plpgsql as $$
declare n int;
begin
  perform set_config('role', role, true);
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
  execute sql into n;
  perform set_config('role', 'postgres', true);
  return n;
end $$;
create function pg_temp.result(role text, uid text, sql text) returns text language plpgsql as $$
declare r text;
begin
  perform set_config('role', role, true);
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
  execute sql into r;
  perform set_config('role', 'postgres', true);
  return r;
end $$;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not ok then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;

begin;
-- Each user saves their own wine and XP.
select pg_temp.check(not pg_temp.refused('authenticated', :A, $q$insert into public.wines (user_id, wine_key, data) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'rioja|2019', '{}')$q$), 'A saves a wine');
select pg_temp.check(not pg_temp.refused('authenticated', :B, $q$insert into public.wines (user_id, wine_key, data) values ('bbbbbbbb-0000-0000-0000-00000000000b', 'barolo|2016', '{}')$q$), 'B saves a wine');
select pg_temp.check(not pg_temp.refused('authenticated', :A, $q$insert into public.user_docs (user_id, doc_key, data) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'xp', '{"total":10}')$q$), 'A saves XP');

-- A can't write rows as B, or into B's rows.
select pg_temp.check(pg_temp.refused('authenticated', :A, $q$insert into public.wines (user_id, wine_key, data) values ('bbbbbbbb-0000-0000-0000-00000000000b', 'sneaky|nv', '{}')$q$), 'A cannot add a wine to B');
select pg_temp.check(pg_temp.refused('authenticated', :A, $q$insert into public.user_docs (user_id, doc_key, data) values ('bbbbbbbb-0000-0000-0000-00000000000b', 'xp', '{}')$q$), 'A cannot write B''s XP');
select pg_temp.check(pg_temp.count_as('authenticated', :A, $q$with u as (update public.wines set rating = 1 where wine_key = 'barolo|2016' returning 1) select count(*)::int from u$q$) = 0, 'A''s update of B''s wine changes nothing');
select pg_temp.check(pg_temp.count_as('authenticated', :A, $q$with d as (delete from public.wines where wine_key = 'barolo|2016' returning 1) select count(*)::int from d$q$) = 0, 'A''s delete of B''s wine removes nothing');
select pg_temp.check(pg_temp.refused('authenticated', :A, $q$update public.wines set user_id = 'bbbbbbbb-0000-0000-0000-00000000000b' where wine_key = 'rioja|2019'$q$), 'A cannot hand a wine to B');

-- Each sees only their own.
select pg_temp.check(pg_temp.count_as('authenticated', :A, 'select count(*)::int from public.wines') = 1, 'A sees only A''s wine');
select pg_temp.check(pg_temp.count_as('authenticated', :B, 'select count(*)::int from public.wines') = 1, 'B sees only B''s wine');
select pg_temp.check(pg_temp.count_as('authenticated', :B, 'select count(*)::int from public.user_docs') = 0, 'B cannot see A''s XP');

-- Pro and usage: the server writes, users only read their own, and no user can write them.
select pg_temp.check(not pg_temp.refused('service_role', null, $q$insert into public.entitlements (user_id, tier, source) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'pro', 'manual')$q$), 'the server grants Pro');
select pg_temp.check(not pg_temp.refused('service_role', null, $q$insert into public.usage_counters (user_id, kind, period_start, count) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'label_scan', '2026-09-21', 3)$q$), 'the server meters usage');
select pg_temp.check(pg_temp.count_as('authenticated', :A, 'select count(*)::int from public.entitlements') = 1, 'A reads their own Pro');
select pg_temp.check(pg_temp.count_as('authenticated', :B, 'select count(*)::int from public.entitlements') = 0, 'B cannot see A''s Pro');
select pg_temp.check(pg_temp.refused('authenticated', :B, $q$insert into public.entitlements (user_id, tier) values ('bbbbbbbb-0000-0000-0000-00000000000b', 'pro')$q$), 'B cannot give themselves Pro');
select pg_temp.check(pg_temp.refused('authenticated', :A, $q$update public.entitlements set expires_at = '2099-01-01'$q$), 'A cannot extend their own Pro');
select pg_temp.check(pg_temp.refused('authenticated', :A, $q$update public.usage_counters set count = 0$q$), 'A cannot reset their usage');
select pg_temp.check(pg_temp.refused('authenticated', :A, $q$delete from public.usage_counters$q$), 'A cannot delete their usage');

-- Promo codes: only the server reaches the table or redeems; a code grants Pro for its months,
-- extends Pro that hasn't run out, and stops at its use count.
select pg_temp.check(not pg_temp.refused('service_role', null, $q$insert into public.promo_codes (code, months, max_uses, note) values ('WELCOME3', 3, 2, 'test')$q$), 'the server makes a promo code');
select pg_temp.check(pg_temp.refused('authenticated', :A, 'select count(*) from public.promo_codes'), 'A cannot read promo codes');
select pg_temp.check(pg_temp.refused('authenticated', :A, $q$select public.redeem_promo('aaaaaaaa-0000-0000-0000-00000000000a', 'WELCOME3')$q$), 'A cannot redeem a code directly');
select pg_temp.check(pg_temp.refused('anon', null, $q$select public.redeem_promo('aaaaaaaa-0000-0000-0000-00000000000a', 'WELCOME3')$q$), 'signed-out cannot redeem a code');
select pg_temp.check((pg_temp.result('service_role', null, $q$select public.redeem_promo('bbbbbbbb-0000-0000-0000-00000000000b', ' welcome3 ')$q$)::jsonb)->>'ok' = 'true', 'the server redeems a code for B (spaces and case forgiven)');
select pg_temp.check(pg_temp.count_as('authenticated', :B, $q$select count(*)::int from public.entitlements where tier = 'pro' and source = 'promo' and expires_at between now() + interval '89 days' and now() + interval '93 days'$q$) = 1, 'B has Pro for three months');
select pg_temp.check((pg_temp.result('service_role', null, $q$select public.redeem_promo('bbbbbbbb-0000-0000-0000-00000000000b', 'WELCOME3')$q$)::jsonb)->>'ok' = 'true', 'B redeems it again');
select pg_temp.check(pg_temp.count_as('authenticated', :B, $q$select count(*)::int from public.entitlements where expires_at > now() + interval '175 days'$q$) = 1, 'the second code extends from the end of the first');
select pg_temp.check((pg_temp.result('service_role', null, $q$select public.redeem_promo('aaaaaaaa-0000-0000-0000-00000000000a', 'WELCOME3')$q$)::jsonb)->>'error' = 'used_up', 'a code stops at its use count');
select pg_temp.check((pg_temp.result('service_role', null, $q$select public.redeem_promo('aaaaaaaa-0000-0000-0000-00000000000a', 'NOPE')$q$)::jsonb)->>'error' = 'invalid', 'an unknown code is invalid');
select pg_temp.check(not pg_temp.refused('service_role', null, $q$insert into public.promo_codes (code, months, expires_at) values ('OLD', 1, now() - interval '1 day')$q$), 'the server makes an expired code');
select pg_temp.check((pg_temp.result('service_role', null, $q$select public.redeem_promo('aaaaaaaa-0000-0000-0000-00000000000a', 'OLD')$q$)::jsonb)->>'error' = 'expired', 'an expired code says so');

-- Signed out: nothing at all.
select pg_temp.check(pg_temp.refused('anon', null, 'select count(*) from public.wines'), 'signed-out cannot read wines');
select pg_temp.check(pg_temp.refused('anon', null, $q$insert into public.user_docs (user_id, doc_key, data) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'xp', '{}')$q$), 'signed-out cannot write');
select pg_temp.check(pg_temp.refused('anon', null, 'select count(*) from public.entitlements'), 'signed-out cannot read Pro');

-- Metering: only the server can count a call, and the count stops at the cap.
select pg_temp.check(pg_temp.refused('authenticated', :A, $q$select public.use_quota('aaaaaaaa-0000-0000-0000-00000000000a', 'label_scan', 100)$q$), 'A cannot run the meter');
select pg_temp.check(pg_temp.refused('anon', null, $q$select public.use_quota('aaaaaaaa-0000-0000-0000-00000000000a', 'label_scan', 100)$q$), 'signed-out cannot run the meter');
select pg_temp.check(pg_temp.count_as('service_role', null, $q$select public.use_quota('bbbbbbbb-0000-0000-0000-00000000000b', 'wine_qa', 2)$q$) = 1, 'the meter counts the first call');
select pg_temp.check(pg_temp.count_as('service_role', null, $q$select public.use_quota('bbbbbbbb-0000-0000-0000-00000000000b', 'wine_qa', 2)$q$) = 2, 'and the second');
select pg_temp.check(pg_temp.count_as('service_role', null, $q$select coalesce(public.use_quota('bbbbbbbb-0000-0000-0000-00000000000b', 'wine_qa', 2), -1)$q$) = -1, 'the third is over the cap');
-- The free plan's monthly scan meter (0009) is server-only too and stops at its cap.
select pg_temp.check(pg_temp.refused('authenticated', :A, $q$select public.use_quota_month('aaaaaaaa-0000-0000-0000-00000000000a', 'label_scan:month', 10)$q$), 'A cannot run the monthly meter');
select pg_temp.check(pg_temp.refused('anon', null, $q$select public.use_quota_month('aaaaaaaa-0000-0000-0000-00000000000a', 'label_scan:month', 10)$q$), 'signed-out cannot run the monthly meter');
select pg_temp.check(pg_temp.count_as('service_role', null, $q$select public.use_quota_month('bbbbbbbb-0000-0000-0000-00000000000b', 'label_scan:month', 1)$q$) = 1, 'the monthly meter counts the first scan');
select pg_temp.check(pg_temp.count_as('service_role', null, $q$select coalesce(public.use_quota_month('bbbbbbbb-0000-0000-0000-00000000000b', 'label_scan:month', 1), -1)$q$) = -1, 'and refuses past the month''s cap');
select pg_temp.check((select count from public.usage_counters where user_id = :B and kind = 'wine_qa') = 2, 'a refused call is not counted');
select pg_temp.check(pg_temp.count_as('service_role', null, $q$select coalesce(public.use_quota('bbbbbbbb-0000-0000-0000-00000000000b', 'list_scan', 0), -1)$q$) = -1, 'a cap of 0 refuses outright');
select pg_temp.check(pg_temp.count_as('authenticated', :B, $q$select count::int from public.usage_counters where kind = 'wine_qa'$q$) = 2, 'B can read their own usage');

-- Sync: the database stamps updated_at itself, whatever time a phone sends (0003).
select pg_temp.check(not pg_temp.refused('authenticated', :B, $q$insert into public.wines (user_id, wine_key, data, updated_at) values ('bbbbbbbb-0000-0000-0000-00000000000b', 'stamped|2020', '{}', '2000-01-01') on conflict (user_id, wine_key) do update set data = excluded.data, updated_at = excluded.updated_at$q$), 'B saves a wine with an old time');
select pg_temp.check((select updated_at from public.wines where wine_key = 'stamped|2020') > '2020-01-01', 'the database stamps it with its own time');
update public.user_docs set updated_at = '2000-01-01' where user_id = :A and doc_key = 'xp';
select pg_temp.check((select updated_at from public.user_docs where user_id = :A and doc_key = 'xp') > '2020-01-01', 'and documents too');

-- Only the three document kinds, and a deleted account takes its rows with it.
select pg_temp.check(pg_temp.refused('authenticated', :A, $q$insert into public.user_docs (user_id, doc_key, data) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'anything', '{}')$q$), 'unknown document kinds are refused');
delete from auth.users where id = :A;
select pg_temp.check((select count(*) from public.wines where user_id = :A) = 0 and (select count(*) from public.entitlements where user_id = :A) = 0, 'deleting an account deletes its rows');

-- The website's beta list (0004): only the server reads or writes it, one row per email.
select pg_temp.check(not pg_temp.refused('service_role', null, $q$insert into public.beta_signups (first_name, last_name, country, email) values ('Ada', 'Lovelace', 'GB', 'ada@example.com')$q$), 'the server adds a beta sign-up');
insert into public.beta_signups (first_name, last_name, country, email) values ('Ada', 'L', 'GB', 'ada@example.com') on conflict (email) do nothing;
select pg_temp.check((select count(*) from public.beta_signups where email = 'ada@example.com') = 1, 'the same email is one row');
select pg_temp.check(pg_temp.refused('service_role', null, $q$insert into public.beta_signups (first_name, last_name, country, email) values ('Bo', 'Peep', 'GB', 'Bo@Example.com')$q$), 'emails are stored lower-cased');
select pg_temp.check(pg_temp.refused('service_role', null, $q$insert into public.beta_signups (first_name, last_name, country, email) values ('Bo', 'Peep', 'Britain', 'bo@example.com')$q$), 'a country is an ISO code');
select pg_temp.check(pg_temp.refused('anon', null, $q$insert into public.beta_signups (first_name, last_name, country, email) values ('Eve', 'Hacker', 'GB', 'eve@example.com')$q$), 'signed-out cannot join the list directly');
select pg_temp.check(pg_temp.refused('anon', null, 'select count(*) from public.beta_signups'), 'signed-out cannot read the list');
select pg_temp.check(pg_temp.refused('authenticated', :B, 'select count(*) from public.beta_signups'), 'a signed-in user cannot read the list');
select pg_temp.check(pg_temp.refused('authenticated', :B, $q$insert into public.beta_signups (first_name, last_name, country, email) values ('Eve', 'Hacker', 'GB', 'eve@example.com')$q$), 'a signed-in user cannot write the list');
-- The Teams website's pilot requests: written only by the server, read by no one else.
select pg_temp.check(not pg_temp.refused('service_role', null, $q$insert into public.pilot_requests (first_name, last_name, email, company, city, country, venue_type, sites, team_size, pos, list_size) values ('Ada', 'L', 'ada@example.com', 'The Larkspur', 'Bristol', 'GB', 'restaurant', '1', '10–25', 'square', '50–150')$q$), 'the server adds a pilot request');
select pg_temp.check(pg_temp.refused('service_role', null, $q$insert into public.pilot_requests (first_name, last_name, email, company, city, country, venue_type, sites, team_size, pos, list_size) values ('Ada', 'L', 'ada@example.com', 'X', 'Bristol', 'GB', 'pub', '1', '10–25', 'square', '50–150')$q$), 'a business type is one of the form''s');
select pg_temp.check(pg_temp.refused('service_role', null, $q$insert into public.pilot_requests (first_name, last_name, email, company, city, country, venue_type, sites, team_size, pos, list_size) values ('Ada', 'L', 'ada@example.com', 'X', 'Bristol', 'GB', 'restaurant', '1', '10–25', 'other', '50–150')$q$), 'another POS says which');
select pg_temp.check(pg_temp.refused('anon', null, $q$insert into public.pilot_requests (first_name, last_name, email, company, city, country, venue_type, sites, team_size, pos, list_size) values ('Eve', 'H', 'eve@example.com', 'X', 'Y', 'GB', 'restaurant', '1', '10–25', 'square', '50–150')$q$), 'signed-out cannot add a request directly');
select pg_temp.check(pg_temp.refused('anon', null, 'select count(*) from public.pilot_requests'), 'signed-out cannot read the requests');
select pg_temp.check(pg_temp.refused('authenticated', :B, 'select count(*) from public.pilot_requests'), 'a signed-in user cannot read the requests');
-- The Agency website's requests (0012): written only by the server, read by no one else.
select pg_temp.check(not pg_temp.refused('service_role', null, $q$insert into public.agency_requests (first_name, last_name, email, company, role, seats, market) values ('Ada', 'L', 'ada@example.com', 'Copperline', 'manager', '4–10', 'Ontario')$q$), 'the server adds an agency request');
select pg_temp.check(pg_temp.refused('service_role', null, $q$insert into public.agency_requests (first_name, last_name, email, company, role, seats, market) values ('Ada', 'L', 'ada@example.com', 'Copperline', 'buyer', '4–10', 'Ontario')$q$), 'a role is one of the form''s');
select pg_temp.check(pg_temp.refused('anon', null, $q$insert into public.agency_requests (first_name, last_name, email, company, role, seats, market) values ('Eve', 'H', 'eve@example.com', 'X', 'rep', '1–3', 'Ontario')$q$), 'signed-out cannot add an agency request');
select pg_temp.check(pg_temp.refused('anon', null, 'select count(*) from public.agency_requests'), 'signed-out cannot read the agency requests');
select pg_temp.check(pg_temp.refused('authenticated', :B, 'select count(*) from public.agency_requests'), 'a signed-in user cannot read the agency requests');
-- Partner shops' products (0005): the server writes and reads them; nobody else.
select pg_temp.check(not pg_temp.refused('service_role', null, $q$insert into public.shop_products (shop, product_id, name, words, vintage, price, currency, url) values ('winebuyers', 'p1', '2021 Antinori, Tignanello, IGT', '{2021,antinori,tignanello,igt}', 2021, 159, 'GBP', 'https://winebuyers.com/x')$q$), 'the feed job adds a shop product');
insert into public.shop_products (shop, product_id, name, words, vintage, pack, price, currency, url) values ('winebuyers', 'p2', 'Antinori Tignanello (case of 3)', '{antinori,tignanello,case,of,3}', null, 3, 450, 'GBP', 'https://winebuyers.com/y'), ('winebuyers', 'p3', '2024 Muga Rosado', '{2024,muga,rosado}', 2024, 1, 17, 'GBP', 'https://winebuyers.com/z');
select pg_temp.check((select array_agg(product_id order by product_id) from public.shop_candidates('winebuyers', '{antinori,tignanello}', 10)) = '{p1,p2}', 'shop_candidates finds the listings sharing words, not the others');
select pg_temp.check((select product_id from public.shop_candidates('winebuyers', '{tignanello,2021}', 1)) = 'p1', 'the listing sharing the most words comes first');
select pg_temp.check(pg_temp.refused('anon', null, 'select count(*) from public.shop_products'), 'signed-out cannot read shop products');
select pg_temp.check(pg_temp.refused('authenticated', :B, 'select count(*) from public.shop_products'), 'a signed-in user cannot read shop products');
select pg_temp.check(pg_temp.refused('authenticated', :B, $q$select * from public.shop_candidates('winebuyers', '{muga}', 5)$q$), 'a signed-in user cannot call shop_candidates');
select pg_temp.check(pg_temp.refused('anon', null, $q$delete from public.shop_products$q$), 'signed-out cannot change shop products');
-- Ginterest's shared catalogue (0031): written only by the server, read by no one else (everyone reads it through /gin-api).
select pg_temp.check(not pg_temp.refused('service_role', null, $q$insert into public.gin_shared (id, name, style, profile, serve, confidence) values ('x-hedgerow-dry', 'Hedgerow Dry', 'Contemporary', '{"juniper":5}', '{"tonic":"Light"}', 92)$q$), 'the server shares a gin');
select pg_temp.check(pg_temp.refused('service_role', null, $q$insert into public.gin_shared (id, name, style, profile, serve, confidence) values ('hendricks', 'Hendrick''s', 'Contemporary', '{}', '{}', 92)$q$), 'a shared gin never takes a catalogue id');
select pg_temp.check(not pg_temp.refused('service_role', null, $q$insert into public.gin_barcodes (code, gin_id) values ('5010327705217', 'roku')$q$), 'the server ties a barcode to a gin');
select pg_temp.check(pg_temp.refused('service_role', null, $q$insert into public.gin_barcodes (code, gin_id) values ('12ab', 'roku')$q$), 'a barcode is 8 to 14 digits');
select pg_temp.check(pg_temp.refused('anon', null, 'select count(*) from public.gin_shared'), 'signed-out cannot read the shared gins directly');
select pg_temp.check(pg_temp.refused('authenticated', :B, 'select count(*) from public.gin_barcodes'), 'a signed-in user cannot read the barcodes directly');
select pg_temp.check(pg_temp.refused('anon', null, $q$insert into public.gin_shared (id, name, style, profile, serve, confidence) values ('x-junk', 'Junk', 'Contemporary', '{}', '{}', 99)$q$), 'signed-out cannot add a gin');
-- Ginterest's own things (0032): each signed-in drinker reads and writes only their own rows.
insert into auth.users values (:A), (:B) on conflict do nothing;
select pg_temp.check(not pg_temp.refused('authenticated', :A, $q$insert into public.gin_items (user_id, kind, item, data) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'shelf', 'hendricks', '{"fill":1}')$q$), 'A keeps a gin on their shelf');
select pg_temp.check(pg_temp.refused('authenticated', :A, $q$insert into public.gin_items (user_id, kind, item) values ('bbbbbbbb-0000-0000-0000-00000000000b', 'shelf', 'roku')$q$), 'A cannot add to B''s shelf');
select pg_temp.check(pg_temp.refused('authenticated', :A, $q$insert into public.gin_items (user_id, kind, item) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'nonsense', 'x')$q$), 'a gin item is one of the known kinds');
select pg_temp.check(pg_temp.count_as('authenticated', :A, 'select count(*)::int from public.gin_items') = 1, 'A sees their own gin items');
select pg_temp.check(pg_temp.count_as('authenticated', :B, 'select count(*)::int from public.gin_items') = 0, 'B sees none of A''s gin items');
select pg_temp.check(pg_temp.refused('anon', null, 'select count(*) from public.gin_items'), 'signed-out cannot read gin items');
rollback;
