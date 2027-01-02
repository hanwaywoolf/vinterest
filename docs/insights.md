# Insights: how the app is used

A dashboard for Carey alone, at `/insights` on the app's own site (`https://vinterest.pages.dev/insights`, and on
a branch's preview). Code: `insights.html` (the page, plain JavaScript and SVG, no library), `handleInsights` in
`_worker.js`, the `insights_summary` database function (migration `0040`), and the events `Track` sends
(`pwa-track.js`, `POST /e`, the `app_events` table, migration `0039`).

## Turning it on

Set one Cloudflare secret on the **vinterest** Pages project, for Production (and Preview, to see it on a branch):

    INSIGHTS_USERS = {"carey": "a long password"}

Until it is set the page is a 404. It is its own sign-in: not `AGENCY_USERS` and not `INTERNAL_USERS`, which other
people hold. The browser asks for the name and password once and remembers them. To change the password, change the
secret.

## What it shows

Pick 7, 30, 90 days or a year.

- **Tiles**: installs active, active this week, the share who came back on a second day, accounts, paying, push
  on, wines saved.
- **Each day**: installs active and new installs.
- **Where people drop off**: opened, finished onboarding, scanned, rated, rated three (where the match starts),
  signed in, push on, Pro.
- **Where time goes**: total time a screen, and how many installs opened it.
- **What people do**, **how wines come in** (label, shelf, list, search), **quizzes** (answers and the share
  right, by kind), **what opens the Pro sheet**, **Pro by how it was got**, phones, looks, countries and builds.

Every figure is a total. An install is a random id made on the phone; nothing ties it to an account.

## Wine trends

Which wines get scanned and rated is counted with nothing that says whose. The app sends each wine by itself,
with no install id, visit or account (`Track.tally`); the server keeps the day, not the time (`wine_tally`,
migration `0041`). So a row can't be tied to a person, a phone, or another wine from the same phone. That is also
its limit: it can't say what else people who scan Rioja scan.

- Regions, grapes, countries, types and price bands scanned in the period.
- The most-scanned wines and producers, each shown only once scanned five times.
- Where the high ratings are: the share of ratings of 90 or more a region.
- Among signed-in people (the wines already saved to accounts): how many people have a wine from each region,
  grape, country and type. Counted as people, not bottles, and shown only from five people, so one person's
  collection never makes a line. These use the label's own words, so Chablis and Burgundy are separate.

The unlinked count starts with the release that carries it; the signed-in figures are live now.

## What it can't show yet

- Usage starts with the first release that carries `Track` (the one after 2.0.0). Before that only the account
  figures are live.
- Installs are the ones that opened the app since then. Store install totals (and installs never opened) live in
  App Store Connect and Play Console; pulling them in is a later step.
- Revenue: it counts who is Pro and how. RevenueCat's events (trial, purchase, renewal, cancel) aren't stored as a
  history yet, so there is no revenue line.

## Adding a figure

A new thing to count is a `Track.event` in the app with a plain name; then add it to `insights_summary` (a new
migration) and a card in `insights.html`. Keep it a total: the function must never return a row about one person.
