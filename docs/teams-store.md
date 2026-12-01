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

- `docs/teams-store-listing.md`: the listing text for both stores (name, subtitle, keywords, descriptions), each
  checked against its store's limit, and `npm run store:teams:shots` (`scripts/teams-store-shots.mjs`, after
  `npm run build`): the iPhone, iPad and Android screenshots and Play's feature graphic, from the built app on The
  Larkspur, in `assets/teams/store/`. The Teams TestFlight and Google Play workflows are on main (PR #103), so Actions
  offers them; run them with "Use workflow from" set to the branch that holds the Teams app.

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
- A review account (done 1 Dec 2026): a live copy of The Larkspur on the server (group "Vinterest
  App Review", Bristol, GBP), its list, cards, pairings and dish notes as the demo has them, with
  `review@vinterest.app` on it as a manager ("App Review"). That address is the consumer app's
  reviewer sign-in too (`REVIEWER_EMAIL`, `REVIEWER_CODE`, docs/app-review.md), so the same address and
  code work in both apps. The reviewer taps "I'm already on a team", signs in with that address and
  code, and lands on the restaurant: Today, the drill, Vinny, the console. The demo's invented team and
  sales aren't on it (a live restaurant's people come from who has joined), so it's a team of one
  until they invite someone. The review notes say the app is for restaurants' staff, invited by their
  manager, with no purchase in the app, and give the sign-in. The Larkspur demo on the first screen
  lets a reviewer look round the full team and sales without signing in. Keep the reviewer secrets set
  while either app is in review. If a reviewer deletes the account (Apple's reviewers try it), The
  Larkspur and its list stay on the server with nobody on it; the next sign-in as the reviewer lands on
  "You're not on a team yet", and "Join my team" with the manager code (in the review notes, made for
  that address, five uses, until 30 May 2027) puts the account back as its manager.
- No purchase or price anywhere in the app: restaurants are billed outside it.
- Content rights (App Store Connect → App Information): "contains third-party content" Yes, "has the rights" Yes. The
  third-party content is each restaurant's list, menu and logo (theirs, under the terms), wine and producer names
  (facts), Claude's writing and ElevenLabs' voice (their commercial terms), and The Larkspur's two bottle photos
  (`team/labels/`, taken by Carey). The demo staff photos (`team/faces/`) are AI-generated (Carey, 1 Dec 2026), so no
  real person's likeness is used; any replacement must be the same.
- The App Review notes (App Store Connect → the version → App Review Information → Notes; Play Console's
  App access answers say the same). Fill in the two codes from the secrets and the invite, never from
  this file:

  > Vinterest Teams is the staff companion app for the Vinterest Teams platform, which we sell directly
  > to restaurants (guideline 3.1.3(c), Enterprise Services). A restaurant subscribes outside the app; its
  > managers invite their own staff with a six-digit team code, and each person signs in with an emailed
  > code. Staff use the app to train on their restaurant's own wine list and menu; managers follow the
  > team's training from the Vinterest Teams console, on a computer or an iPad, with the key figures on
  > their phone. There is nothing to buy in the app and no price is shown.
  >
  > To review without an account: on the first screen, tap "Open The Larkspur", a demo restaurant with
  > a full team and invented sales.
  >
  > To review signed in: tap "I'm already on a team", enter review@vinterest.app and the sign-in code
  > [REVIEWER_CODE]. This lands on The Larkspur as its manager. On an iPad the manager sees the console.
  >
  > Account deletion: tap your photo at the top right, then Your account → Delete my account. To be
  > put back after deleting, sign in again and tap "Join my team" with the team code [manager code].
- Privacy: App Privacy (Apple) and Data safety (Google) answers for Teams: email (sign-in), name,
  the person's answers and progress, sales a manager imports (their own, linked to them), voice
  recordings sent for transcription and not kept. The privacy policy is https://vinterest.team/privacy
  and the terms https://vinterest.team/terms (`site/teams/privacy.html`, `terms.html`, both linked
  from Your account in the app); give those two addresses in each store's listing.
- Account deletion in the app (done 1 Dec 2026): tap your face on a live restaurant to open Your
  account (`TeamAccount` in `team-account.jsx`): Sign out, Leave the restaurant, Delete my account.
  Deleting calls the Worker's `/account/delete`, the consumer app's route, which now also removes the
  person's own sales and plans at every restaurant they're on. Apple's review asks where it is: Your
  account, from the face at the top right.
