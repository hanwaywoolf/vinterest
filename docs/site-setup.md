# The website (vinterest.app): setup

The site lives in `site/` and builds to `site-dist/` with `npm run site:build`. It is separate from
the app (`npm run build` -> `dist/`): its own Cloudflare Pages project, its own deploy.

## Cloudflare Pages project

The project is `vinterest-site`. Every push of a branch builds a preview of the site, and Cloudflare posts
its address on the branch's pull request ("Deploying vinterest-site", Preview URL:
`https://<deploy id>.vinterest-site.pages.dev`). The address changes with each push, so read it from the pull
request (or its `Cloudflare Pages: vinterest-site` check) rather than building it from the branch name.
vinterest.app changes only when something is merged to `main`.

| Setting | Value |
| --- | --- |
| Framework preset | None |
| Build command | `npm ci && npm run site:build` |
| Build output directory | `site-dist` |
| Custom domain | `vinterest.app` (and `www`, redirected to it) |

Build variables (all optional):

- `CF_ANALYTICS_TOKEN`: the token from Cloudflare -> Web Analytics -> Add a site. Without it no analytics script is added. Web Analytics sets no cookies, so the site needs no cookie banner.
- `SITE_ORIGIN`: the public address for the share card and sitemap. Default `https://vinterest.app`.

Runtime variables (Settings -> Variables and secrets), for the beta sign-up:

- `SUPABASE_URL`: the same project as the app.
- `SUPABASE_SECRET_KEY` (secret): the server key. Without both, the form answers "Beta sign-ups aren't open just yet" and nothing else breaks.

## Database

Run `supabase/migrations/0004_beta_signups.sql`, `0010_beta_platform.sql` (the iPhone/Android answer) and `0011_beta_source.sql` (where each sign-up came from) once in the Supabase SQL editor (same steps as the
earlier migrations in `supabase/README.md`). The table has row-level security on and no policy for
anyone, so only the Worker (secret key) can read or write it. `npm run test:db` proves that.

Read the list in the Supabase dashboard (Table editor -> `beta_signups`), or export it as CSV.

## Where sign-ups come from

Each sign-up keeps the site that linked to the page (`referrer`, its host only, e.g. `google.com`;
empty when someone typed the address or the browser withheld it) and the UTM tags on the link they
followed. Tag every link you share so it can be counted, lower case, one word per value:

```
https://vinterest.app/?utm_source=instagram&utm_medium=social&utm_campaign=beta
https://vinterest.app/?utm_source=newsletter&utm_medium=email&utm_campaign=launch
```

`utm_source` is where (instagram, reddit, a friend's name), `utm_medium` the kind (social, email,
ad, qr) and `utm_campaign` what for (beta, launch). A QR code on a printed card can carry
`utm_medium=qr`. Count sign-ups by channel in the SQL editor:

```sql
select coalesce(utm_source, referrer, 'direct') as came_from, count(*)
from beta_signups group by 1 order by 2 desc;
```

The notification email says the same in its "Came from" line.

## /test: the web app moves

The app is currently served from the root of its own project (`vinterest.pages.dev`), and its
`index.html`, `manifest.json`, service worker and API calls use root-relative paths (`/claude`,
`/manifest.json`, `/sw.js`, `/icons/...`). Serving it at `vinterest.app/test` therefore needs a
small change in the app first (a base path for those, and a service-worker scope of `/test/`), then
a route that sends `vinterest.app/test*` to the app's project. The site itself no longer links to
the web app (beta users get the native apps), so this only matters for anyone who uses the URL directly.

## Demos

The phones on the page are the app's own screens (Home, WineDNA, Learn, My Wines, the scan result)
running from `demo.js`, which `scripts/site.mjs` builds from the app's sources (all of
`scripts/app-sources.mjs` except `pwa-app.jsx`) plus `site/demo/`. The demo user is the imaginary
Rioja-loving red drinker from `data/onboarding-sample.json`, held in memory only (`site/demo/store.js`
points `Store` at a memory area, so nothing touches the visitor's own storage, which on
`vinterest.app` is the same origin as the web app).

Text that Claude writes on those screens (the WineDNA summary, the sommelier script) is captured
once into `site/demo/captured.json` with `npm run site:build && npm run site:capture` and shipped as
data; Vinny's answer is the one in `data/onboarding-sample.json`. Rerun the captures after changing
the sample user or their prompts. `npm run site:og` remakes the share card (`site/og.png`).

## Copy and legal

Copy is in `site/index.html`. `site/privacy.html` and `site/terms.html` are drafts written from how the
app works today; they say so on the page, hold `[bracketed]` gaps (company name and address,
jurisdiction, legal bases) and need a lawyer's review before launch. `hello@vinterest.app` is a
placeholder contact address.

## Confirmation emails (Resend)

A new sign-up gets a short "Thank you for registering for the Vinterest beta" email (download links and updates on release and acceptance to follow), sent by the Worker through Resend. It is optional:
without `RESEND_API_KEY` nothing is sent and the form works as before. A failed email never fails the
sign-up, and someone who signs up twice is emailed once.

1. Create a Resend account and open Domains -> Add Domain -> `vinterest.app`.
2. Add the DNS records Resend shows (SPF `TXT`, DKIM `TXT`, and the return-path `MX`/`TXT`) in
   Cloudflare DNS for vinterest.app. Set them to "DNS only" (grey cloud). Wait for the domain to read
   Verified. Without this Resend only sends to your own address.
3. API Keys -> Create API Key, "Sending access" for that domain. Copy it once.
4. In the site's Pages project -> Settings -> Variables and secrets (Production), add
   `RESEND_API_KEY` (as a Secret) and, if you want a different sender than
   `Vinterest <hello@vinterest.app>`, `RESEND_FROM`. The sender's domain must be the verified one.
5. Redeploy (Deployments -> Retry deployment), then sign up with your own address to check it arrives.

Replies go to `hello@vinterest.app`, so that mailbox has to exist (Cloudflare Email Routing can forward it).

To be told about every new sign-up, add `BETA_NOTIFY_TO` (your own address) beside `RESEND_API_KEY`.
Each new sign-up then also sends you "Beta sign-up: <name> (<phone>, <country>)" with the name, email,
country, iPhone or Android and the time; replying to it replies to the person. A repeat sign-up sends
nothing, like the confirmation.
Legal pages mention that email is used only for the beta; keep the email's wording in step with them.


## Vinterest Teams (vinterest.team)

The teams website is `site/teams/` and builds to `site-teams-dist/` with `npm run site:teams:build`
(`scripts/site-teams.mjs`). It is its own Cloudflare Pages project, separate from the consumer
site above and from the app, so it can carry its own domain.

| Setting | Value |
| --- | --- |
| Framework preset | None |
| Build command | `npm ci && npm run site:teams:build` |
| Build output directory | `site-teams-dist` |
| Production branch | `main` |
| Preview branches | All non-Production branches (Settings → Build → Branch control), so a branch's changes can be seen before they're merged |
| Custom domain | `vinterest.team` (and `www`, redirected to it) |

Setup, once: Workers & Pages → Create → Pages → Connect to Git → the vinterest repository (a second
project on the same repository is fine) → the settings above. Then Custom domains → Set up a custom
domain → `vinterest.team`. With the domain's DNS on Cloudflare the records are added for you;
otherwise add the CNAME it shows at the registrar. Add `www.vinterest.team` the same way, as a custom
domain on this project and not only a DNS record (a DNS record alone gives a 522); the site's
Worker then sends it to the apex (Cloudflare ignores `_redirects` once a site has a `_worker.js`).

Pages: `index.html` (/), `restaurants.html`, `groups.html`, `wineries.html`, `pricing.html`, each
served without `.html`. They share `site.css`, `site.js` (the pilot form) and three parts
filled in at build time: `_nav.html`, `_pilot.html`, `_footer.html`. A new page is a new `.html` file
in `site/teams/`: the build picks it up, adds it to the sitemap, and `tests/teams-site.spec.js`
should list it in `PAGES`.

The project is `vinterest-teams`: production at https://vinterest-teams.pages.dev, and every push of a branch deploys a preview at `https://<branch with / as ->.vinterest-teams.pages.dev` (only with preview branches switched on, as above; without it the address answers "Deployment Not Found"). The production branch is `main`, so vinterest.team changes only when something is merged.

Build variables (all optional):

- The restaurant demo buttons open the teams app from the same branch as the site:
  `https://demo.vinterest.team` from `main`, `https://<branch>.vinterest.pages.dev/team/` from any
  other branch (from `CF_PAGES_BRANCH`, which Cloudflare sets). `TEAM_DEMO_URL` overrides it. The
  old `DEMO_ORIGIN` variable is ignored and can be deleted.

  `demo.vinterest.team` is a custom domain on the **app** project (`vinterest`), not this one: Workers
  & Pages → vinterest → Custom domains → Set up a custom domain → `demo.vinterest.team`. The app's
  Worker (`serveTeamDemo` in `_worker.js`) serves the team app at that address's root and seeds The
  Larkspur on a first visit; `https://vinterest.pages.dev/` stays the consumer app.
- `CF_ANALYTICS_TOKEN`: as for the consumer site; a separate Web Analytics site for this domain.
- `SITE_ORIGIN`: the public address for the sitemap. Default `https://vinterest.team`.

### Pilot requests

Every page ends on "Sign up for a pilot" (`_pilot.html`; every pilot button links to `#pilot`): name,
work email, business, role, city, country, type of business (restaurant, fine dining, wine bar, group,
winery, or other with a box to say what), locations, front-of-house team, POS (Square, Toast, Clover,
Lightspeed, Zonal, Tevalis, Epos Now, Oracle Micros Simphony, NCR Aloha, other with a box, or none),
wines on the list and notes. `site.js` posts it to `/api/pilot`, handled by `site/teams/_worker.js`
(copied into the build), which checks it, writes a row to Supabase's `pilot_requests` with the server
key, then sends two emails through Resend: a confirmation to the person, and the request to us with
reply-to set to them. The same Supabase project and Resend account as the consumer site's beta list.

Once:

1. Run `supabase/migrations/0008_pilot_requests.sql` in the Supabase SQL editor (or `supabase db push`).
   The table has row-level security on and no policies, so only the server key reaches it; read the
   requests in Table editor → `pilot_requests` (a `status` column, `new` by default, is there to mark
   them contacted, piloting or declined).
2. In Cloudflare → Workers & Pages → vinterest-teams → Settings → Variables and secrets, for both
   Production and Preview:
   - `SUPABASE_URL`: the same value as on the consumer site project.
   - `SUPABASE_SECRET_KEY` (secret): the same server key.
   - `RESEND_API_KEY` (secret): the same Resend key. Without it the request is still saved, with no emails.
   - `PILOT_NOTIFY`: where requests go, a comma list (default `hello@vinterest.app`).
   - `RESEND_FROM`: optional, default `Vinterest Teams <hello@vinterest.app>`. To send from
     `@vinterest.team`, verify that domain in Resend first (Domains → Add, then the DNS records it
     shows, added in Cloudflare's DNS for vinterest.team).
3. Redeploy (Deployments → the latest → Retry) so the variables take effect.

Without the Supabase pair the form answers "Pilot requests aren't open just yet" with the email
address, and nothing else breaks.

## When the apps are in the stores

The page asks for beta sign-ups until it is told where the apps are. Set these on the site's Cloudflare
Pages project (Settings → Environment variables, Production) and redeploy:

- `APP_STORE_URL`: the App Store page, e.g. `https://apps.apple.com/app/id…`
- `PLAY_STORE_URL`: the Google Play page, e.g. `https://play.google.com/store/apps/details?id=app.vinterest`

With either set, the sign-up form gives way to the store buttons, every main button says to download and
goes to the visitor's own store on a phone (to both buttons on a computer), and the headline and small
print change with it. With one set, only that store's button shows. Remove both to go back to sign-ups.

The two store buttons are plain buttons. Apple and Google each require their own badge artwork on a
marketing page: download them from Apple's Marketing Resources and Google Play's badge generator and
replace the buttons in `site/index.html` (`#store-ios`, `#store-android`) before launch.

## Comparing by name

The front page's "Vinterest and Vivino, side by side" block names a competitor, so every line about it has
to be a fact someone can check, and it must stay true. What the page says about Vivino, and where it comes from:

| The page says | Source |
| --- | --- |
| A star rating, averaged from everyone who has rated the bottle | Vivino's wine pages and store listing: a 1 to 5 star community average with its count of ratings |
| A marketplace that sells wine through its app and website | vivino.com sells wine directly and through merchants |
| Reviews and tasting notes from its community | Vivino's wine pages |

What the page must never say, because it isn't true: that Vivino has no personal match or doesn't learn your
taste. It has "Match for You" (a percentage from your own ratings, once you've rated five wines:
https://www.vivino.com/wine-news/introducing-match-for-you) and a Taste Profile
(https://www.vivino.com/wine-news/your-unique-taste-visualized).

The tabs headed "More in Vinterest" (quizzes, Mastery, Blind Call, the palate) say what Vinterest does and stop there. They don't
say Vivino lacks these: nobody has checked its app for them, and it changes. If someone has checked and wants "Only in Vinterest",
write down here what was checked, in which version and on what date, before the page says it.

Rules for the block: no Vivino logo, screenshot or lookalike of its screens (its side is drawn, and the
footnote says so); "Vivino is a trademark of Vivino ApS"; a date in the footnote, moved on when the claims
are rechecked; claims about intent ("only wants to sell") stay out, since only what it does can be shown.
Have the block read by whoever reviews the legal pages before an ad campaign points at it.

## The Santa tracker (/santa/)

`site/santa/` is a self-contained page: Santa's sleigh over a globe, and the time he lands in any town for a
named child. It has its own look and none of the site's scripts. The build copies the folder and fills in
`%%ORIGIN%%`. The route, `R` in `index.html`, is made up and set by UTC, so it runs again every Christmas Eve.
The name and town stay in the visitor's browser (`santa-house` in local storage) and are never sent.
Imagery is NASA's (Blue Marble, night lights); `cities.js` is GeoNames data (CC BY 4.0, credited on the page).
