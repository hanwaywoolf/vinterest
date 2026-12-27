# Ginterest in the App Store and Google Play

Ginterest ships as its own phone app, `app.ginterest`, built from the same code as the web app at gintrest.com. The
lifetime unlock is a one-time purchase sold through the stores with RevenueCat. This page is the setup, in order, and
the sums behind the price.

## How it fits together

- `gin/native/capacitor.config.json` is the app: its id, name, camera wording and the native plugins it is built with
  (the status bar and RevenueCat; no push).
- `node scripts/native.mjs ios|android --gin` (after `npm run build`) makes the Capacitor project in `gin-app/`, which is
  generated and never committed. Its web folder is `dist/gin/` and the fonts, with Ginterest's page as the start page.
  Icons and launch screens are in `gin/native/ios` and `gin/native/android`, drawn from `gin/icon.svg` by
  `npm run gin:icons`.
- In the app there is no server behind the page, so `/gin-api` is called on `https://gintrest.com` (`GinPlatform` in
  `gin-store.js`). The scan prompts, the catalogue and sign-in all stay on the server: most changes reach the app with
  a web deploy only when they are in the Worker. A change to the screens needs a new build in the stores.
- `gin-billing.js` (`GinBilling`) sells the unlock. It asks `/gin-api` (`op: "config"`) for the stores' public RevenueCat
  keys, shows the store's own price, buys the Lifetime package, and turns the unlock on when RevenueCat says the
  `unlock` entitlement is active. Restore purchase brings it back on a new phone. Signed in, RevenueCat's user is the
  account id, and the unlock also follows the account through sync.
- The web app sells nothing. Until the keys are set it keeps the prototype's free unlock; once they are set it points at
  the two stores instead.

## Setup, once

The Apple and Google developer accounts, the App Store Connect API key, the Android upload key and the Play service
account are the ones Vinterest already uses (`docs/testflight.md`, `docs/google-play.md`). Nothing new goes in GitHub's
secrets.

### 1. App Store Connect

1. developer.apple.com → Identifiers → add an App ID with the bundle id `app.ginterest`. No capabilities beyond the
   default (in-app purchase is on by default).
2. App Store Connect → Apps → New App: iOS, name "Ginterest", bundle id `app.ginterest`, SKU `ginterest`.
3. Actions → **Ginterest TestFlight** → Run workflow. The build appears in TestFlight in about 15 minutes.
4. Monetization → In-App Purchases → create a **Non-Consumable**: reference name "Lifetime access", product id
   `ginterest_lifetime`. Set the price (see below), add the display name and description, and a screenshot of the
   unlock screen for review. Agreements, tax and banking must be signed for paid apps (already done if Vinterest sells).
5. App Review will ask for Restore purchase (it is on the unlock screen) and, because the app is about alcohol, an age
   rating of 17+ ("Frequent/Intense Alcohol, Tobacco, or Drug Use or References").

### 2. Play Console

1. Create app: "Ginterest", app, free (the purchase is inside it).
2. Actions → **Ginterest Google Play** → Run workflow. Download the `Ginterest-android-release` artifact and upload it
   by hand to Internal testing: Play needs the first upload by hand, and it is what fixes the package name
   `app.ginterest`. Accept Play App Signing with the existing upload key.
3. Users and permissions → the service account Vinterest's uploads use → add the Ginterest app with release
   permission. From then on the workflow uploads by itself, as a draft. Set the repository variable
   `GIN_PLAY_RELEASE_STATUS` to `completed` once the first release has been rolled out by hand. `GIN_PLAY_TRACK`
   changes the track (default internal).
4. Monetize → Products → In-app products → create `ginterest_lifetime`, a one-time product, and set its price.
5. Content rating: answer the questionnaire with references to alcohol. Target audience 18+.

### 3. RevenueCat

1. A new **project**, "Ginterest" (separate from Vinterest's, so the customers and the revenue don't mix).
2. Add the App Store app (bundle id `app.ginterest`, with the in-app purchase key from App Store Connect) and the Play
   Store app (package `app.ginterest`, with the service account's JSON).
3. Products: import `ginterest_lifetime` from both stores.
4. Entitlements: one, with the identifier `unlock`, containing both products.
5. Offerings: one, marked current, with a **Lifetime** package containing both products.
6. Copy the public SDK keys (`appl_…`, `goog_…`).

### 4. Cloudflare variables (Pages project `vinterest`, Production and Preview)

| Variable | What |
|---|---|
| `GIN_REVENUECAT_IOS_KEY` | RevenueCat's public iOS key. Setting either key turns selling on. |
| `GIN_REVENUECAT_ANDROID_KEY` | RevenueCat's public Android key. |
| `GIN_APP_STORE_URL` | The App Store page, once live. The web's unlock screen links to it. |
| `GIN_PLAY_URL` | The Play page, once live. |
| `GIN_MODEL` and the per-function ones | Optional: which model reads what ("Which model reads what" below). Default: `CLAUDE_MODEL`. |

Public keys, so ordinary variables. They reach the app through `/gin-api`, so changing them needs no app update.

Carey set `GIN_REVENUECAT_IOS_KEY` and `GIN_REVENUECAT_SECRET_KEY` on 26 Dec 2026, from the RevenueCat project
"Ginterest - Apple". Cloudflare applies a new variable only at the next deployment, so one was made for them.

### The stores' screenshots

`npm run gin:store:shots` (after `npm run build`) makes ten captioned pictures for each of the iPhone 6.9", iPhone
6.3" and iPad 13" slots, the way `npm run store:shots` does for Vinterest: the real app with a sample drinker's shelf
and ratings, each screen under a headline on the app's dark stage. `scripts/gin-store-shots.mjs` holds the headlines
(`SHOTS`); the first one's line is the store subtitle. They are written to `gin-store-shots/`, which is not committed.

The same run makes Apple's two wide pictures, the product page header (3840 x 1646) and the search result picture
(3840 x 2560), and Google Play's feature graphic (1024 x 500). A phone shows only the middle of the wide ones, so the
wordmark, the headline and three phones sit inside Apple's safe area, with fainter phones either side for wider
screens. `GIN_STORE_SAFE=1` outlines the safe area; `GIN_STORE_ONLY=creative` makes these three alone.

### 5. Test a purchase

- iPhone: a sandbox Apple ID on the TestFlight build. Buy, delete the app, reinstall, Restore purchase.
- Android: a licence tester on the internal track. The same.
- RevenueCat's customer page should show the purchase and the `unlock` entitlement.

## Which model reads what

Each function can run on its own model, so the cheap model does the easy reading and the stronger one is kept for
where a wrong answer hurts. A function uses its own variable, else `GIN_MODEL`, else the built-in mix in the table
(`GIN_MODEL_DEFAULTS` in `_worker.js`; Carey, 24 Dec 2026, to try it on the live site). To go back to one model for
everything, set `GIN_MODEL`.

| Variable | Function | Built-in | Why |
|---|---|---|---|
| `GIN_SEARCH_MODEL` | A typed search, a new barcode | `claude-haiku-5-5` | Text only, and the drinker confirms it |
| `GIN_BOTTLE_MODEL` | A bottle sketch | `claude-haiku-5-5` | Low stakes, once per gin, redrawn from the review screen |
| `GIN_LABEL_MODEL` | A label | `claude-haiku-5-5`, with the backup below | Usually one clear label |
| `GIN_MENU_MODEL` | A bar menu | `claude-sonnet-5-5` | Two jobs since cocktails (27 Dec 2026): on a live test the Haiku read seven cocktails, listed a vodka one, missed two gin ones and missed the gin list entirely |
| `GIN_SHELF_MODEL` | A shelf of bottles | `claude-sonnet-5-5` | Small, angled, half-hidden labels; also the rarest scan |

The mix is judgement, not test results: watch real label, shelf and menu scans, and move a function to the stronger
model with its variable if it slips.

**The label's second look.** The backup model is `claude-sonnet-5-5` unless `GIN_LABEL_BACKUP_MODEL` names another
(`off` for none; setting `GIN_MODEL` alone also means none). A label is read again by it when
the first reading's confidence is under `GIN_LABEL_BACKUP_BELOW` (default 85), or when the gin is one nobody has
catalogued yet, since its flavour profile and serve are about to be shared with everyone. The second answer is the one
used; if the second reading fails, the first stands. As the shared catalogue fills, fewer labels need it. Each second
look writes a line to the Worker's log (`"gin":"label_backup"`, both models, both confidences), and the answer says
`by: "first"` or `"backup"`. Cloudflare keeps those logs only while they are being watched, so counting how often it
happens over a week needs a table, which goes with counting readings per account.

With labels on Haiku and perhaps one in five read twice, shelves on a Sonnet and the rest on Haiku, a keen drinker's
year is roughly US$0.80, against US$3.90 all on Sonnet 5.x and US$0.19 all on Haiku.

## Counting and caps

Every reading Claude does for a drinker is a row in `gin_reads` (migration 0036): who, the plan, the kind, the model
that answered, whether the label's second look was used, and the confidence. No photo, gin or text is kept. The
Worker (`ginMeter` in `_worker.js`) counts a calendar month's rows (UTC) before each reading and refuses past the plan
with a 429 and `code: "cap_reached"`.

| | Light: a label, a typed search, a new barcode | Heavy: a shelf, a bar menu |
|---|---|---|
| Free | 10 a month (`GIN_CAP_FREE_LIGHT`) | 3 a month (`GIN_CAP_FREE_HEAVY`) |
| Unlocked | 150 a month (`GIN_CAP_LIGHT`) | 20 a month (`GIN_CAP_HEAVY`) |

- **Never counted:** a barcode Ginterest already knows, a barcode nobody lists, the catalogue, bottle sketches.
- **Who:** the account when signed in (the app sends its token), else the device's own random id, else a keyed hash of
  the address. The free plan is also held to three times the cap per address, so clearing the app's storage doesn't
  start a fresh month. "Delete everything" in the app lets go of the rows (`op: "forget"`).
- **Plan:** the app says whether it is unlocked. With the secret `GIN_REVENUECAT_SECRET_KEY` (a RevenueCat v1 secret
  key for the Ginterest project) the Worker checks that with RevenueCat: the account id when signed in, else the
  app's RevenueCat id. Without it the app's word is taken, which is fine before launch: the unlocked caps still bound
  what anyone can cost. Set the key before the apps go on sale. `GIN_REVENUECAT_ENTITLEMENT` if it isn't `unlock`.
- **Failing open:** if the count can't be read, or the table isn't there, the reading goes ahead.
- **Off:** `GIN_CAPS=off` keeps counting and stops refusing.
- The unlock screen shows the numbers the Worker is using (`config` returns `caps`).

How often the backup model is needed, by day:

```sql
select date_trunc('day', at) as day, count(*) as labels, count(*) filter (where by <> 'first') as second_looks
from gin_reads where kind = 'label' group by 1 order by 1 desc;
```

## The price

The app shows the store's own price in the buyer's currency, so the price is set in App Store Connect and Play Console,
not in the code. `data/gin-guide.json` `plan.price` is only the wording the web shows before the stores are live: keep
it the same as the stores.

## What a drinker costs

Estimates from the prompts and photo sizes in the code, at Anthropic's list prices in December 2026. Nothing here was
measured from real traffic; measure a week of it before trusting the third decimal.

What is left from a sale: Apple and Google keep 15% under their small-business programs (30% above US$1M a year).
RevenueCat is free below US$2,500 of tracked revenue a month, then 1%. So US$6.99 leaves about **US$5.90**, US$9.99
about US$8.45, US$12.99 about US$11.00.

What one reading costs, in US cents:

| Reading | Tokens in / out | Sonnet 4.6 ($3/$15) | Sonnet 5.x ($2/$10) | Haiku 5.5 ($0.10/$0.50) |
|---|---|---|---|---|
| A label | 3,200 / 600 | 1.9 | 1.2 | 0.06 |
| A shelf of bottles | 4,700 / 3,000 | 5.9 | 3.9 | 0.2 |
| A bar menu | 4,700 / 4,500 | 8.2 | 5.4 | 0.3 |
| A typed search or new barcode | 1,700 / 600 | 1.4 | 0.9 | 0.05 |
| A bottle sketch (once per new gin, for everyone) | 1,000 / 250 | 0.7 | 0.45 | 0.02 |

A barcode or a gin already in the shared catalogue costs nothing. Supabase and Cloudflare are a fraction of a cent a
drinker.

What a year of a drinker costs:

| Drinker | A year of use | Sonnet 4.6 | Sonnet 5.x | Haiku 5.5 |
|---|---|---|---|---|
| Casual | 25 labels, 3 shelves, 4 menus, 15 searches | $1.20 | $0.80 | $0.04 |
| Keen | 120 labels, 12 shelves, 25 menus, 60 searches | $5.80 | $3.90 | $0.19 |
| Works a bar | 600 labels, 50 shelves, 150 menus, 200 searches | $29 | $19 | $1 |

So on a Sonnet model, US$6.99 for life does not hold. A keen drinker has used up the US$5.90 in 12 to 18 months and
costs money every year after; someone behind a bar does it in a season. "Lifetime" has no end and the cost per reading
does.

Three more things eat the margin:

- **Free drinkers** are held to 10 light and 3 heavy readings a month: about 15 to 25 cents a month at most.
- **The limits are the Worker's now** ("Counting and caps" above), so the worst case is bounded: 150 light and 20
  heavy readings a month is about US$1.50 a month on the current mix.
- **The prompt grows with the shared catalogue.** Every reading is sent the list of known gins, so input tokens rise
  as the catalogue fills. At a few hundred gins it wants a lookup instead of a list.

What makes it work, in order of effect:

1. **Run the readings on Haiku 5.5** (`GIN_MODEL=claude-haiku-5-5`). About twenty times cheaper: the keen drinker costs
   20 cents a year, and US$6.99 is a sound price for many years. This needs a side-by-side trial on real label, shelf
   and menu photos first, since reading small print on a curved bottle is where a smaller model may slip.
2. **Price at US$9.99 to US$12.99** if the readings stay on Sonnet. Gin drinkers pay US$40 for a bottle; US$9.99 for
   the app is not a stretch, and it buys roughly two and a half years of a keen drinker.
3. **A fair-use ceiling for unlocked accounts** (say 300 readings a month) so one bar can't cost US$30 a year, and a
   cap on free label scans (say 10) so trying the app costs cents, not dollars.

Shop commissions are on top of all this and are not counted: a few percent of a US$40 bottle is more than a year of
readings, once the affiliate links are real.
