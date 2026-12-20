# Vinterest Store

A fourth Vinterest product, beside the consumer app, Teams and Agency, for vinterest.store (registered and in
Cloudflare, 18 Dec 2026). It is for the person who buys wine for a convenience store, a small wine shop or a grocery
store. It helps them organize what they carry and buy the next wines well from the catalogue they can order from.
It starts in Ontario and is never only Ontario.

The name people see is Vinterest Store. In code it is `retail`: files `retail-*`, modules `Retail*`, purposes
`retail_*`. `Store` is already the storage module and `Shops` the consumer app's partner shops, so neither word is
used for code (Carey, 18 Dec 2026). It is built to `dist/store/` and served at `/store/`.

This is the first cut: the shell, the catalogue with a wine card, and a store's own range kept in the database.

## What was decided (Carey, 18 Dec 2026)

- **Wine only.** The LCBO's sheet holds 4,205 products (1,926 beers, 1,507 wines, 639 ready-to-drink, 133 ciders).
  The first cut is the 1,507 wines.
- **The spreadsheet is free to use.** It is published on the LCBO's trade site, so it is committed to
  `intake/lcbo/` and its wines ship in the build. This covers that spreadsheet. The consumer app's rule of only
  linking to lcbo.com (`docs/lcbo.md`) is unchanged, and nothing here reads lcbo.com.
- **A store's stock is in a database from the start**, even as one demo store. The first way in is ticking wines in
  the catalogue. A POS export, scanning barcodes and reading invoices are all ways we mean to offer later.
- **Sign-in is Agency's**: the same usernames and passwords Carey and Martin use there.
- **Vinny reads every wine once**, and picks out the best of it.
- **No wholesale prices yet** ("Build without prices"). See "Prices" below.

## How it is put together

`RETAIL_ALL` in `scripts/app-sources.mjs` is the consumer app's shared code without its shell, with `retail-store.js`
straight after `pwa-store.js`, then Store's own files. No Teams or Agency file is in it, so the bundle carries no
restaurant's or agency's data. `buildRetail` in `scripts/build.mjs` writes `dist/store/` (`retail.js`, the page from
`retail/index.html`, `version.json`). `scripts/native.mjs` drops it from the phone apps.

| File | What it owns |
|---|---|
| `retail-store.js` | Points the shared `Store` at memory, as Agency does, because `/store/` shares an origin with the consumer app, `/team/` and `/agency/`. `RetailDevice` is the only way to the device (`vstore_*` keys): the sign-in and which cards are folded (`RetailFold`). |
| `retail-market.js` | `RetailMarket`: everything that differs by market. |
| `retail-catalogue.js` | `RetailCatalogue`: the wines, search, filters, counts. |
| `retail-cloud.js` | `RetailCloud`: the sign-in and the calls to `/store-api`. |
| `retail-range.js` | `RetailRange`: what the store carries, margins, the range beside the catalogue. |
| `retail-screens.jsx` | The screens. They only draw. |
| `retail-app.jsx` | The shell: sign-in, two tabs, the wine card. |

Data is compartmentalised, as Agency's is from Teams. Store reads only its own catalogue and what a retailer gives
it. It never reads a Teams restaurant, an agency's prospects or catalogue, or a consumer's wines.
`tests/retail.spec.js` fails if a Store file names a Teams, Agency or consumer module or key.

## The look

Agency's, which is the Teams console's new look: flat black, Poppins 300 headlines with the telling word at 500,
small spaced capitals, squared hollow buttons that fill under the pointer, hairline cards that fold to their title and
a line of what's in them. The accent is blue, `RetailBrand.BLUE` (`#4DA3FF`), where Agency's is gold. `retail-app.jsx`
sets `C.cr` to it so nothing shared draws in crimson. A filled pill, button or tick takes `inkOn` of its fill (near
black on the blue). A test reads every element on the three screens and fails on crimson, gold or a filled control
under 4.5:1.

A wine's kind keeps the consumer app's wine colours (`_TYPE_COLORS`): a rule down the left of its row and card, and
its pill.

## Markets

Ontario is the first market. What differs by market is in `RetailMarket` (`MARKETS`, `ca-on`) and nowhere else: the
wholesaler's name and its catalogue's name, what a SKU is called, the delivery regions, what a local wine is and the
flag that says so, the words for where a wine ships from, currency and dates, and the two price floors. A test fails
if any other `retail-*` file names Ontario, the LCBO, VQA, HST or Toronto, so a new line takes its wording from the
market. `?market=` or `window.VINTEREST_STORE_MARKET` will show another market once there is one.

## The catalogue

The source is the LCBO's Convenience Product Catalogue, a spreadsheet on its trade site's "Product Catalogue &
Updates" page (`intake/lcbo/source.json` holds the file's name, the date it took effect and its address). The same
page carries three more: Grocery, Grocery Colocate and Grocery Wine Boutique. They aren't read yet.

The sheet is one row per product and delivery region (21,008 rows for 4,205 products over five regions). Each product
has its SKU, UPC, name, units per case, volume, alcohol, units per pack, container, producer, agent, country, VQA and
kosher flags, deposit, case dimensions, category and listing date. It has no price, no stock, and nothing about the
wine itself: no colour, grape, region, vintage or style.

`npm run store:catalogue` (`scripts/retail-catalogue.mjs`) cuts it to `data/retail-lcbo.json`: the wines, one record a
SKU with the regions it is offered in, producers and agents put in ordinary capitals, joined to Vinny's reading. It
reads the `.xlsx` itself with no library (a zip of XML). No network.

### Vinny's reading

`npm run store:read` (`scripts/retail-read.mjs`, billed) sends the wines 40 a call to the deployed Worker's `/claude`
(purpose `retail_read`, `prompts/retail-read.txt`, on the quick model unless `RETAIL_READ_MODEL` is set) and keeps
each one's kind, grapes, region, style figures (body, acidity, tannin, sweetness), three flavours, the best of it in
one sentence, and how sure Vinny is (`sure`: 2 knows the wine, 1 read from its name and kind, 0 the name says
little). `clean` keeps only wines that were asked about, in kinds the app knows, and drops a line with an amount or a
score in it. The readings are kept in `intake/lcbo/written.json`, saved after every call, so a run that stops is
carried on by running it again, and a new catalogue file costs only its new wines.

Every reading is our estimate from a name, and the wine card says so: "Vinny's reading from the wine's name… Our
estimate, not the LCBO's or the producer's." Nothing a customer can open says what a call costs or which model
wrote it.

## Prices

The sheet has none, and the first cut shows none of ours.

What we learned (the LCBO's trade site, read 18 Dec 2026):

- Until 1 April 2026 a store's price was a discount off the LCBO's retail price. That model is gone. "Your purchase
  price will no longer depend on the LCBO retail price… your wholesale price will be determined by adding mark-ups and
  fees to the alcohol supplier's price."
- The formula is in the LCBO's Wholesale Pricing Estimation Tool. For wine, a case: landed cost (the supplier's
  quote, plus duty, federal excise on imports and freight), plus a markup on the landed cost (66% at 7.1% alcohol and
  under, 68% to 18%, 70% above), plus a cost-of-service amount per litre by origin (none for Canada), then HST and
  the deposit. The supplier's quote is private, so the price can't be worked out from outside. LCBO retail is the
  wholesale price plus a discretionary markup that isn't published, so it can't be worked back from the shelf price
  either.
- The same pages call it a uniform wholesale price, "consistent, regardless of the business", and count hospitality
  licensees among the wholesale customers. So an agency's price list for restaurants may be the same price a store
  pays. Not confirmed: one real store invoice would settle it. Until then no supplier's price is shown in Store.

What Store shows instead is the two legal floors, which are published and exact, from the wine's size alone
(`RetailMarket.floorBuy`, `floorSell`):

- the lowest the LCBO may charge a store (Minimum Wholesale Price Guide for wine, Table B, grocery and convenience,
  updated 29 May 2026; fortified wine and wine over 18% take the fortified column), and
- the lowest a store may charge a shopper (Minimum Retail Pricing Guide 2026, Table C, effective January 2026).

Both include HST and the deposit. For a 750 mL bottle they are $9.55 and $10.95. A size the tables lack is priced
from the next smaller size by volume and never above the next larger size's price, which is the retail guide's own
rule; the wholesale guide gives no rule, so the same one is used. A store sets its own price only for wine at 18%
and under, and the card says so for anything stronger. Both tables are re-indexed or reissued by the LCBO; when they
change, the rows in `retail-market.js` change with them.

The buyer can type what they pay and what they charge for a wine they carry. From those Store shows the margin on a
unit (the shelf price less the cost, and as a share of the shelf price) and flags a shelf price under the legal
minimum. The two should be typed on the same footing, both with tax or both without; the card says so.

## My range

A wine is carried once it is ticked, in a catalogue row or on its card. Each carried wine can hold a count, what the
store pays and its shelf price, all optional, each saved as the buyer leaves the box. `RetailRange` holds it in memory
for the visit and sends each change to the server; a change the server refuses is put back and said.

The My range tab shows:

- figures: wines carried, units counted, average margin, out of stock (a count of 0), priced under the minimum;
- What you carry: each wine with its three boxes and its margin or warning. A carried wine the catalogue no longer
  lists is kept and marked, with Take off;
- Your range beside the catalogue: by kind, country or lead grape, how many the store carries of how many it could
  order, what it carries first and then what it carries none of. A row opens the catalogue on the ones not carried.

## The store on the server

`POST /store-api` in `_worker.js` (`handleStore`) keeps a store and its range in Supabase: `retail_stores` and
`retail_range` (migration `0024`, applied 18 Dec 2026). Row-level security is on with no policy, so only the Worker's
server key reaches them. It is behind `AGENCY_USERS`, the same sign-ins as Agency's shared space, HTTP Basic on every
call, a 404 until the secret and the Supabase pair are set. Someone already signed in to Agency in a browser is
signed in to Store there.

Ops: `login` (who, and the store), `range` (the store and every wine it carries), `set` (one wine: carried or not,
its count, cost and shelf price) and `store` (its name, city and delivery region; no screen uses it yet).

There is one store, `demo`. Everyone who can sign in sees and edits it. A retailer's own account, seeing only its own
store (Supabase sign-in, memberships and policies on the same tables), comes before a second store uses it.

## vinterest.store

The Worker lists `https://vinterest.store` among its allowed origins, sends its root to `/store/` and sends `www` to
the bare domain. To put the app on the domain, add `vinterest.store` (and `www`) as custom domains on the vinterest
Pages project in Cloudflare. Until then the app is at `/store/` on the project's own address and on branch previews.

## The store's profile

The signed-in name at the top right opens Profile (`RetailProfileTab`): the store's name, street address, city, postal
code and delivery region, saved to `retail_stores` (migration `0025`, which also adds `lat` and `lng` for the point the
store is placed at). A postal code is the market's own (`RetailMarket.postal`: Ontario's start with K, L, M, N or P), and
one from elsewhere is refused before anything is sent. Sign out is here too. For the demo the address is typed in by
hand; an owner's onboarding will ask for it. More than one person in a store (staff, for wine basics training) is to
come.

The address is what the neighbourhood figures (who lives within a short walk and a short drive, by household income
and age) and the distance to the nearest wholesaler's shop will be worked out from. Neither is built yet.

## The LCBO's shelf price

Carey, 18 Dec 2026: LCBO.dev is dead (0 of 31 of our wines answered, its store list errors), so the price comes from
lcbo.com itself, one wine at a time, and if the LCBO objects we go back to the buyer typing it in. The LCBO's website
terms forbid collecting its data for commercial use; this is Carey's call, kept small on purpose.

- `npm run store:pages` (`scripts/retail-pages.mjs`) reads lcbo.com's public sitemap once and keeps, for the wines in
  our catalogue, the name of each one's product page (`intake/lcbo/pages.json`; 1,288 of 1,507 have one). The catalogue
  cut puts it on the wine as `page`. Search, GraphQL and `/catalog/` are disallowed by the site's robots file and are
  never read; product pages are not disallowed.
- On a wine's card, "Look up the LCBO price" calls `/store-api` op `shelf` with the SKU and the page. The Worker only
  opens `https://www.lcbo.com/en/<page>` where the page ends in that SKU, reads the price from the page's own
  `product:price:amount`, and keeps it in `retail_shelf_prices` (migration `0026`).
- A reading is kept a week for everyone (`STORE_SHELF_KEEP_MS`), and a store gets `STORE_SHELF_DAILY` (10) new
  readings in any 24 hours; past that the Worker answers 429 `lookup_limit` and the button is off.
- The card shows the price with its date and, for a carried wine with a shelf price, how far the store's price is
  above or below it. A wine with no page says so. "See it on lcbo.com" opens the page, or a search of the site, in the
  buyer's own browser.

The wording and addresses are the market's (`RetailMarket.get().shop`, `shopUrl`).


Once a price has been read it shows wherever the wine is listed (Carey, 19 Dec 2026): on its catalogue row, and on its
row in My range under "LCBO price" with how far the store's own shelf price sits from it. A wine in the range that
hasn't been looked up has the lookup in its row, against the same daily allowance.

## Your area

The Your area tab (`RetailAreaTab` over `RetailAround`, `retail-around.js`) shows who lives round the store and how far
the nearest LCBO is, from the address on the Profile tab.

- **Placing the store.** When an address or postal code is saved, the Worker asks OpenStreetMap's geocoder
  (Nominatim) once: the whole address first, the postal code alone if that finds nothing, and keeps `lat` and `lng`
  on the store. An address it can't find leaves the store unplaced and the Profile says so.
- **The figures.** `retail_areas` (migration `0027`) is one row a 2021 Census dissemination area at its representative
  point: people, households, land area, median and average household income, households in six income bands and people
  in five age groups. Supabase's `retail_around(lat, lng)` adds up the areas whose point is inside each ring (500 m,
  2 km, 5 km, 15 km: `RetailMarket.get().rings`), gives the nearest area, the whole province for comparison, the three
  nearest LCBO stores and how many are inside each ring. The Worker's op `around` returns it.
- **A ring with no area's point in it** (a short walk in the country) is estimated from the area the store is in, by
  how densely it is lived in, and the screen says it is an estimate (`RetailAround.ring`, `est`).
- **Typical household income** is the areas' medians weighted by their households, an approximation of the ring's
  median, set against the same figure for all of Ontario. Incomes are for 2020, before tax.
- **The screen**: a headline (how many LCBO stores within the ring and the nearest, or, with none within 5 km, how far
  the nearest is and how many people live in the widest ring with none), ring pills, the rings as a picture with the
  people in each and the LCBO stores in their direction, four figures, household income bands and adult age groups as
  bars with Ontario's share as a tick, the nearest stores, and the store's own shelf prices in bands beside a sentence
  on what the households around it earn. It states figures and never tells the buyer what to stock.
- **LCBO stores** are `retail_outlets`, from OpenStreetMap (731 in Ontario, 32 named as agency stores or outlets).
  Distances are straight lines. OpenStreetMap is credited on the screen, as its licence asks.

`scripts/retail-areas-load.mjs` loads both tables from the Store areas workflow (`.github/workflows/store-areas.yml`:
Run workflow, or a `claude/` commit with `[store-areas]`, or `[store-areas-report]` to load nothing). Statistics Canada
turns automated downloads away with a security check, from GitHub's runners as from here, so its two files are
downloaded by a person and attached to a GitHub release tagged `store`, which the workflow reads:

1. The Census Profile, dissemination areas, Ontario (catalogue 98-401-X2021006, the CSV download for Ontario).
2. The 2021 Geographic Attribute File (catalogue 92-151-X, `2021_92-151_X.zip`).

Until they are in, the tab shows the nearest LCBO stores alone.


### The map

The picture on Your area is a real map, not a diagram (Carey, 19 Dec 2026). `RetailAround.view(store, km, W, H)`
works out the zoom at which the picked ring fills most of the box, the tiles that cover it and where each sits, and
gives the screen `at(lat, lng)` and `px(km)` so pins and rings land on the same map. `_RMap` draws it: the store's pin
at the centre, the picked ring to scale with the smaller rings inside it, and a pin on each of the wholesaler's shops
in view. Picking a distance is what zooms; the map does not pan.

The shops come from `retail_outlets_near` (migration `0028`): every one within 60 km, nearest first, which the Worker
adds to the `around` answer as `outlets_map`. The nearest three in `outlets` still feed the list beside the map.

The tiles are OpenStreetMap's own (`tile.openstreetmap.org`), drawn dark and grey by a CSS filter so streets, district
names and landmarks read quietly behind the pins. Its tile server is run by volunteers for light use and asks for the
credit the map carries. Before real stores use Store, move to a paid tile host; `RetailAround.TILES` is the one line.

## Training

Carey, 19 Dec 2026: the people buying and selling wine in these stores are new to it, and it isn't their main job. Training is how to answer the customer in front of them: a wine for an occasion, a wine for a meal. It belongs to the person signed in, never to the store.

Two layers, both on the Training tab (`RetailTrainTab` in `retail-train.jsx`, over `RetailLearn` in `retail-learn.js`):

**The basics** (`data/retail-training.json`) are fixed, checked text with no call: red, white, sparkling and rosé first (`tier: first`), then fortified, dessert and orange (`second`), and At the counter (`counter`: how many bottles for a dinner, screw caps, a gift, the year on the label, how long an open bottle keeps). A course is two or three short lessons and four to seven questions, each written as something a customer says. The first option in the file is the right one and the app shuffles them (`deal`). They are not about the wines a store carries and name no market, wholesaler or price. The right answer is never much longer than the wrong ones, and is the longest about as often as chance (a test holds both: the first draft could be passed by picking the longest answer).

**How to sell each wine** is built with no call from Vinny's reading of the catalogue. `RetailLearn.bucket(w)` puts a wine in one of 16 styles (`BUCKETS`: light, medium, full and sweet reds and whites, dry and sweet rosé and sparkling, dessert, sweet and dry fortified, orange) from its kind, body and sweetness. Each style carries what a customer asking for it says (`ask`), who it suits, what to eat with it and three occasions. `card(w)` is the selling card: Vinny's line to say, what it is in one sentence (`describe`), who it is for, what they might say, food, occasions, and the other wines of that style on the store's own shelf. `wineQs(w)` is up to four questions: which description is this wine, which wine answers a customer asking for its style (against wines of other styles, the store's own first), what to eat with it, and where it is from (left out when the name says it). The card is on every wine's card in the catalogue, so it helps with a wine they are only considering; practice opens once a wine is carried. Both say the reading is our estimate.

A question counts once answered right; a miss costs nothing and the next round of five asks what is left first. A course is finished with every lesson read and every question right; a wine is learned with every question right.

Progress is `retail_training` (migration `0029`: store, username, key, state; row-level security on with no policy), a row per `course:<id>` or `wine:<sku>` holding the lesson and question ids done. The Worker's `/store-api` ops are `learn` (the signed-in person's rows) and `learn_save` (one key; only known-shaped ids are kept). Nothing is kept on the device.

The buying tools to come read the same table of styles: `RetailLearn.cover()` is which customers the range can answer today, so a gap in the range is a customer the store can't serve, and the training for a style and the reason to stock it are one thing.

### Levels and the question bank

Carey, 19 Dec 2026: a course had six questions asked five at a time, so a second round was one new question and four repeats. A course now never runs out, and what a person knows is a level.

- **One bank for everyone.** `retail_questions` (migration `0030`, row-level security on with no policy) holds every question of every course, the same for all stores and people, so a question is written and paid for once. The Worker's `questions` op hands a course's questions to the app; `learn` also returns how many each course has at each depth. The few questions written by hand in `data/retail-training.json` are depth 1 and are what a course asks if the bank can't be reached.
- **Five depths a course.** For a kind of wine: the basics, grapes and styles, places and labels, food and occasions, telling wines apart. At the counter has its own five. A banked question's id starts with its depth (`3-1x9k2f`), so a level can be read from progress alone.
- **Six levels**: Newcomer, Learner, Confident, Advisor, Expert, Wine Master (`RetailLearn.LEVELS`). A depth is passed with `PASS` (10) questions there right first time, or every question there right. A course's level is the depths passed in a row. A person's level overall is the lowest of red, white, sparkling and rosé, so a Wine Master is one in all four.
- **Rounds of five, never padded** (`RetailLearn.round`): up to `MISSED` (2) questions they missed before, then new ones at the depth they are working on, then deeper. A question already right is never asked again, so a short round is only what is left, and with nothing left the course says new ones are being added. A miss is saved (`miss`) so it comes back; right with no miss before it is `first`, which is what a level counts.
- **Writing the bank** (`npm run store:questions`, `scripts/retail-questions.mjs`, billed): for each course and depth it asks for a batch (`prompts/retail-questions.txt`), drops any that repeat one already held, give the answer away by length, name a market or a price (`fair`), then has a second reader answer each blind with the options reordered (`prompts/retail-qcheck.txt`) and keeps only those it gets right and calls sound. Kept in `intake/store-training/questions.json`, saved after every batch. `--top-up` adds 20 wherever someone is within 10 of the end of a depth. `npm run store:questions:load` puts the file and the hand-written questions in the database; the Store questions workflow does the same from a `claude/` commit with `[store-questions]`, and tops up when run by hand with `top_up`. Both purposes run on the quick model unless `RETAIL_QUESTIONS_MODEL` is set. Measured: about half a cent a question with its check.
- Not yet read by a person: Martin should read a sample of each course before a store relies on it. A question found wrong is switched off with `active = false`, never deleted, since progress points at its id.

### Lessons for every step

Carey, 19 and 20 Dec 2026: a course opens on its questions (What a customer would ask, with Start the questions), and under them only the lessons of the step being worked on that aren't yet marked Got it (`RetailLearn.lessonStep`). Once each is marked, the course shows nothing but its questions; reaching the next level brings up that step's lessons. Step 1's lessons are the hand-written ones in `data/retail-training.json`; steps 2 to 5 are in `data/retail-lessons.json` (`lessonsAt`), written once by Vinny from each step's own questions so they teach what those questions test (`npm run store:lessons`, `scripts/retail-lessons.mjs`, purpose `retail_lessons`, `prompts/retail-lessons.txt`; `fit` keeps two to four lessons of three to six plain points, nothing about a price or market; `--course`, `--depth`, `--again`). They ship in the app as fixed text, no call when read. Written 19 Dec 2026: 3 lessons a step for all eight courses, about $0.50 in all. Martin should read them beside the questions.

### Answering a question

As in the consumer app's quiz (Carey, 20 Dec 2026, after the why and Next fell below a phone's screen): a tap turns the pick green or red and shows the right one, the options slide away one after another, and in their place rise the verdict with a ring (Right. or Not quite.), "You said" struck through and "The answer" when it was missed, then the why and Next, all on one screen of a phone. `_RQuiz`'s `phase` (`q`, `reveal`, `leave`, `done`), sped up by `VINTEREST_QUIZ_SPEED` in tests; reduced motion goes straight to the answer.

### On a laptop

Carey, 20 Dec 2026, after a round left most of a laptop's screen empty: from 1024px wide a round keeps the question in its own column and sets a panel beside it (`_RQuizSide`) that teaches from the question on screen. At the top, the step's ring, filling as the round goes. Before answering, Words in this question: plain meanings of the wine words in the question (`RetailLearn.termsIn` over `data/retail-glossary.json`, 48 checked terms, three at most, common words such as Dry last), read from the question only so a meaning never gives an answer away. After answering, the store's own bottles of that kind and the customer each is for (`RetailLearn.inRange`), or with nothing carried the customers who ask for that kind; for one of the store's wines, its selling card. Under them, the step's lessons folded as a refresher. The end of a course's round takes two columns too, the result on the left and the four courses, Next and its buttons on the right. A phone and a tablet upright keep one column.

### The end of a round

Every round ends on a ring of a segment per question, filling green or red in the order answered. A perfect round (Carey, 19 Dec 2026: acing a section should feel like it) is called one: the ring glows, a tick pops, sparks burst, and "5 for 5. Every one right." For a course the step's bar moves from where the round began to where it ends ("+3"). Reduced motion shows it still. A carried wine's card says when it's known ("You know this wine · 4 of 4 right", `RetailCardLearn`).

A course's round ends on mockup C with B's ring (Carey, 20 Dec 2026): a banner with the step's own ring (a segment for each answer the step needs right first time, those held before dim, this round's lighting up in turn, "+5" inside; `_RStepRing`), Perfect round or Round complete and the count; one line on what the step still needs ("3 more right first time at the basics and Rosé reaches Learner."); then Your level with the four first courses as small rings, the one just played marked with what it gained; then Next: the next level, saying which course to practice for it (`RetailLearn.afterRound`: the course furthest to go among those at their level, so a perfect round can move the work to another course, "Rosé is 3 away. Red and White are now furthest to go (5 of 10), so Red next."), with Practice Red first, Another Rosé round and Finish. A wine's round keeps the ring of its answers.

A wine's own questions never offer the wine's name as an answer (Carey, 19 Dec 2026: the page is about it, so it gives the answer away): the customer question asks which customer you'd hand it to, from four customers' words. A test holds it for the whole catalogue. Store copy says "Practice" and "Completed".

### The dashboard

Carey, 19 Dec 2026, picked from three mockups (steps, rings, a road): the Training tab opens on rings. The head says the level and the next one ("You're a Learner. Confident is next.") over a meter of how many of red, white, sparkling and rosé are already at the next level. Each of the four has a ring in its wine's colour, a segment a step, each filled to its share of `PASS`, with a white dot where they are; under it the step they're on and how far ("Grapes and styles · 4 of 10"). A tap on a segment says how that step stands instead, without opening the course. The ring holding the level back (`RetailLearn.board().gate`: among the four at the person's level, the one furthest from the next) is outlined in its colour and tagged Start here (Carey, 20 Dec 2026: "Holding your level" read two ways and blamed one course when every course at the level is needed). The card under the rings says what the next level takes, every course still at theirs ("Pass the basics in Red, White and Rosé to reach Learner."), then why that one first ("Rosé is furthest to go (2 of 10 right first time), so start there."), with its Practice button. The other courses are one line each under Then these, then four figures (questions right, right first time, to get right, wines you can sell) and the wines carried. Rings sweep in from what the tab last showed in this visit (`_rShown`, in memory only), so the segment a round earned fills while they watch; with reduced motion they're drawn still. On a phone the four rings are two by two so the next card is on the first screen.

## On the internal page

Vinterest Store has its own page on the internal site (Carey, 20 Dec 2026): `internal.vinterest.team/store`, behind the same sign-in as Agency and Teams, the third tab in its navigation. It is counted when the Teams site is built (`scripts/site-teams.mjs`): wines in the catalogue and how many Vinny has read, wines with a shelf-price page, courses, lessons, questions written by hand and in the shared bank, and the glossary, with Live and Preview links to the app. `STORE_BRANCH` in the same script names the branch Preview opens.

## Not built yet

- Buying suggestions and a fit score. With no sales, the likely first drivers are the range's gaps against the
  catalogue (a kind, country or grape the store carries little of), new listings, and local wines.
- Wholesale prices, once there is a source.
- The daily check of the LCBO's page for a new catalogue file: fetch it, cut it, and say what was added and removed.
  The catalogue would then move from the build to the database. Before it runs on a schedule, confirm with the LCBO's
  grocery and convenience contact that fetching the files by script is fine: the trade site's terms link to
  lcbo.com's own.
- The other three catalogues (grocery, grocery colocate, wine boutique), and beer, ready-to-drink and cider.
- Stock from a POS export, barcode scanning (the sheet has every UPC) and invoices.
- A store's own account, and more than one store.
- Ask Vinny, Vinny's notices, feedback by right click, a phone layout of its own. (The internal page has Store's own page since 20 Dec 2026.)
