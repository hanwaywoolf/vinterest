-- The download-link form for ad campaigns (site/app-link.html, POST /api/app-link on the site's Worker):
-- a first name and an email address, used to send one email with the app's store links, plus where the
-- person came from (the UTM tags on the ad's link) so requests can be counted by campaign. Nobody is
-- signed in, so rows belong to no user: the Worker writes them with the secret key, and no one else can
-- read or write them (row-level security on, no policy for anon or authenticated). The email is stored
-- lower-cased and is unique, so asking twice is one row and one email. The Worker deletes rows older
-- than 90 days whenever the form is used (the privacy notice says so).
create table public.app_link_requests (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  first_name   text not null check (char_length(first_name) between 1 and 80),
  email        text not null unique check (email = lower(email) and char_length(email) between 3 and 254 and position('@' in email) > 1),
  referrer     text check (char_length(referrer) <= 100),
  utm_source   text check (char_length(utm_source) <= 100),
  utm_medium   text check (char_length(utm_medium) <= 100),
  utm_campaign text check (char_length(utm_campaign) <= 100)
);

alter table public.app_link_requests enable row level security;
revoke all on public.app_link_requests from anon, authenticated;
grant select, insert, delete on public.app_link_requests to service_role;
