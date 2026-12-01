# Vinterest Teams: store listing text

The words for the App Store and Google Play listings (docs/teams-store.md has the steps). Each has the store's limit
beside it, checked when this was written. Nothing here claims a result the app hasn't measured: no "sell more wine",
no figures. If the app changes what it does, change this with it.

## Both stores

Name (30): **Vinterest Teams: Wine Training**

Name under the icon: Vinterest Teams (set in the build, not here).

## App Store

Subtitle (30): Staff training for restaurants

Promotional text (170, can change without a new version; this one is 159):
> The staff app for Vinterest Teams. Train your floor on your own wine list and menu: a card for every wine, pairings for every dish, and a guest to practise on.

Keywords (100, comma-separated, no spaces after commas; the name and subtitle already count, so their words aren't repeated):
> sommelier,server,menu,pairing,hospitality,front of house,wine list,quiz,learn,bar,allergen

Category: Business. Secondary: Education.

Description (4,000): the shared description below.

## Google Play

Short description (80; this one is 78):
> The staff app for Vinterest Teams: learn your restaurant’s wine list and menu.

Full description (4,000): the shared description below.

Category: Business. Tags: Education, Productivity.

## The shared description

Vinterest Teams is the staff app for restaurants on the Vinterest Teams platform. Your restaurant subscribes, your manager invites you with a code, and the app trains you on your own wine list and menu, a few minutes a day, while your manager follows how the team is doing from the Vinterest Teams console.

Every wine on your list gets a staff card: how it tastes, a line to say to a guest, the dishes it goes with and what to offer instead. Every dish gets its pairings. Your team learns them in a short daily drill that brings back what each person is starting to forget, and moves on once they know it.

PRACTISE WITH VINNY
Ask Vinny about the list mid-shift and get a quick answer in plain words. Or practise with a guest at the table: Vinny plays the guest, you answer out loud or in writing, and you're marked on what you suggested and why.

BEFORE SERVICE
Managers read the chef's specials from a photo of the board, confirm the allergens with the kitchen, pick the wine to pour with each, and send the pre-shift briefing. Everyone reads it before they start, and the manager can see who has.

FOR MANAGERS
Managers run the programme from the Vinterest Teams console, on a computer or an iPad, with the key figures on their phone. The console shows who's ready for the floor, which wines your team is trained on and which ones they sell, and where training is thinnest. Bring in sales from your POS, set the minimum each role needs, and ask Vinny for a training plan for one person in your own words.

ALLERGENS
The app only shows allergens your kitchen has confirmed, and trains everyone on them.

YOUR TEAM, YOUR DATA
Each person sees their own progress and their own sales. Managers see the team's training. Practice out loud stays private to the person who did it.

WHO IT'S FOR
Vinterest Teams is sold to restaurants, not to individuals, so you'll need to work at a restaurant with a Vinterest Teams subscription. Your manager invites you with a six-digit code, and you sign in with your email: no password to remember. There's nothing to buy in the app. To bring Vinterest Teams to your restaurant, visit vinterest.team.

Want to look first? Open The Larkspur, a demo restaurant, from the first screen. No sign-in needed.

## Privacy answers

Worked out from what the app sends and keeps (1 Dec 2026): Supabase holds the sign-in (email, user ID), the person's
name and role on the restaurant (`team_members`), their answers and progress, briefing acknowledgements, Vinny's record
of their practice tables (level, mark, delivery figures, never the words) and recent questions (`team_person_docs`),
their own sales as imported from the POS (`team_person_sales`) and plans written for them (`team_plans`). Photos a
manager uploads (lists, menus, labels, the specials board) go to Anthropic to be read, and a spoken reply goes to
ElevenLabs to be written down; neither is kept by us. There's no analytics, crash reporting, advertising or tracking
SDK in the app. Change these answers when any of that changes.

### Apple: App Privacy

Data collected: yes. Tracking: no, for every type. Purpose: App Functionality only, for every type.

| Type | Linked to the person | What it is |
|---|---|---|
| Contact Info → Name | Yes | The name they join the team with |
| Contact Info → Email Address | Yes | Sign-in |
| Identifiers → User ID | Yes | The account ID their records hang off |
| User Content → Photos or Videos | Yes | Managers' uploads of the list, menu, labels and specials board, sent to be read |
| User Content → Audio Data | No | A spoken reply at the practice table, sent to be written down, never kept |
| User Content → Other User Content | Yes | Drill answers, questions to Vinny, typed practice replies, training plans |
| Usage Data → Product Interaction | Yes | Training progress, readiness, briefings acknowledged, practice results |
| Other Data → Other Data Types | Yes | Their own sales, imported by the manager from the POS |

Not collected: location, contacts, health and fitness, financial info, sensitive info, browsing history, search
history, device ID, purchases, advertising data, diagnostics.

### Google Play: Data safety

Collected: yes. Shared: no (Supabase, Anthropic and ElevenLabs process it for us as service providers, which Google
doesn't count as sharing). Encrypted in transit: yes. Deletion: yes, in the app (Your account → Delete my account),
and the deletion URL is https://vinterest.team/privacy.

| Category → type | Required or optional | Processed ephemerally | Purposes |
|---|---|---|---|
| Personal info → Name | Required | No | App functionality, Account management |
| Personal info → Email address | Required | No | App functionality, Account management |
| Personal info → User IDs | Required | No | App functionality, Account management |
| Personal info → Other info | Optional (only where the manager imports sales) | No | App functionality |
| Photos and videos → Photos | Optional (managers' uploads) | Yes | App functionality |
| Audio → Voice or sound recordings | Optional (Voice on) | Yes | App functionality |
| App activity → App interactions | Required | No | App functionality |
| App activity → Other user-generated content | Required | No | App functionality |

## Pictures

All from `npm run store:teams:shots` (`scripts/teams-store-shots.mjs`, after `npm run build`), on The Larkspur:

- App Store, iPhone 6.9-inch (1320 × 2868): `assets/teams/store/iphone/`
- App Store, iPhone 6.1-inch or 6.3-inch (1206 × 2622): `assets/teams/store/iphone-6.3/`, for App Store Connect's 6.1"/6.3" slot, which takes only 1179 × 2556 or 1206 × 2622
- App Store, iPad 13-inch (2064 × 2752): `assets/teams/store/ipad/`
- Google Play phone (1080 × 2160): `assets/teams/store/android/`
- Google Play feature graphic (1024 × 500): `assets/teams/store/play-feature-graphic.png`
- Google Play icon (512 × 512): `assets/teams/android/play-icon-512.png`

Nine of each. Upload them in their numbered order: the special read from the chef's board, the briefing, Today, a wine's
card, a dish's card (the braised lamb, its allergens confirmed by the kitchen for the picture), a drill question, its
answer, a guest at the table, and Ask Vinny. The iPad set opens on the manager's console instead of the special.

The App preview (30 seconds, 886 × 1920, H.264 with a silent track, the file App Store Connect takes for every iPhone
slot) is `npm run store:teams:preview` (`scripts/teams-preview.mjs`, after `npm run build`), written to
`video/teams-preview.mp4` (git-ignored) where a full ffmpeg is installed: a server's phone at The Larkspur, from tonight's
briefing through Today, a wine's card, a dish's card, a drill question answered and Ask Vinny to a guest at the table, a
line over the foot of each part. Vinny's words are written in the script, never fetched.
