# Vinterest Teams in the App Store and Google Play

Vinterest Teams is its own app (docs/business.md, "Teams as its own app"): its own bundle ID
`team.vinterest`, name, icon and listings, with nothing to do with the consumer Vinterest app. The
build is ready in the repo; what's below is done once, by hand, in Apple's and Google's consoles.

## What's in the repo

- `teams-app/capacitor.config.json`: the app's ID (`team.vinterest`), name, black launch colour,
  its plugins (Filesystem, Share, StatusBar, TextZoom: no store billing, rating sheet or push yet)
  and its permission wording (camera for lists, menus, labels and the specials board; microphone for
  answering a practice guest out loud; photos for picking a picture to upload).
- `assets/teams/icon.svg` and `splash.svg`, rendered by `npm run icons -- --teams` into
  `assets/teams/ios/` and `assets/teams/android/`.
- `node scripts/native.mjs ios --teams` (or `android --teams`), after `npm run build`: puts the
  Teams build and the fonts, icons and logo it needs into `teams-app/www/`, writes a package list
  with only its plugins, and generates `teams-app/ios/` and `teams-app/android/` (git-ignored, never
  edited by hand).
- `.github/workflows/teams-testflight.yml` (Actions → Teams TestFlight → Run workflow) and
  `.github/workflows/teams-play.yml` (Actions → Teams Google Play → Run workflow). They use the same
  secrets as the consumer app's workflows: no new keys.

## Apple, once

1. In the Apple Developer site, Certificates, Identifiers & Profiles → Identifiers → +, an App ID
   for `team.vinterest` ("Vinterest Teams"). No capabilities yet; Push Notifications comes later,
   with the briefing's notifications.
2. In App Store Connect, Apps → + → New App: iOS, name "Vinterest Teams", the bundle ID above, SKU
   `vinterest-teams`, primary language English (UK).
3. Run Actions → Teams TestFlight. The first build appears in TestFlight once Apple has processed
   it (about 15 minutes); internal testers get it by themselves.

## Google, once

1. In Play Console, Create app: "Vinterest Teams", App, Free.
2. Play App Signing: when asked for the upload key, use the same one as the consumer app (the
   `.p12` behind `ANDROID_KEYSTORE_BASE64`).
3. Run Actions → Teams Google Play, download the `VinterestTeams-android-release` artifact and
   upload it by hand to Internal testing (Play needs the first upload made in the console).
4. Users and permissions: give the service account behind `PLAY_SERVICE_ACCOUNT_JSON` access to
   Vinterest Teams too. From then on every run uploads by itself, as a draft on the internal track
   (set the variable `TEAMS_PLAY_RELEASE_STATUS` to `completed` to release it straight away).

## Before submitting for review

- The database (`supabase/migrations/0013_teams.sql`) applied to the live project, and a customer
  provisioned (`npm run team:provision`, or `team_provision` in Supabase's SQL editor).
- A review account: a restaurant provisioned for review with a list published, and its manager's
  email set as the reviewer sign-in (`REVIEWER_EMAIL`, `REVIEWER_CODE`, docs/app-review.md). The
  review notes say the app is for restaurants' staff, invited by their manager, with no purchase in
  the app, and give the code and the reviewer sign-in. The Larkspur, the demo offered on the first
  screen, lets a reviewer look round without signing in.
- No purchase or price anywhere in the app: restaurants are billed outside it.
- Privacy: App Privacy (Apple) and Data safety (Google) answers for Teams: email (sign-in), name,
  the person's answers and progress, sales a manager imports (their own, linked to them), voice
  recordings sent for transcription and not kept. A privacy policy and terms for Teams (not yet
  written: docs/business.md, step 9).
- Account deletion in the app, for staff as well as managers (docs/business.md, step 8; not yet
  built).
