# Vinterest Agency

The product was Vinterest Seller until 28 Nov 2026, when Carey registered vinterest.agency and renamed it. The name people see is Vinterest Agency (the logo's word, the page title, the internal page, anything written for a customer); the code keeps its first name, since "agency" in the code already means the customer: files `seller-*`, modules `Seller*`, purposes `seller_*`, and "Seller" as shorthand for the product in this file and in `CLAUDE.md`.
Its address is vinterest.agency (registered, not yet pointed at anything).

A third Vinterest product, for agencies that sell wine to restaurants. It prepares a rep for a visit: what the
restaurant's list and menu leave room for, which of the agency's bottles answer that, where each would sit on
the list, and what to say. Priced per seat, well above Teams.

This is a prototype of the first piece, the visit brief. It opens at `/agency/` on one prospect (Eloise,
Toronto, the Teams install) and one agency (Authentic Wines & Spirits, Ontario).

## What's built

- **The catalogue.** `intake/awsm/catalogue-on.json` is AWSM's Ontario catalogue as its public site gave it on
  27 Nov 2026: 110 listings (102 wines, 8 spirits), each with the product sheet's fields and its stock counts.
  `npm run seller:catalogue` writes `data/seller-awsm.json` from it.
- **The matching** (`SellerMatch` in `seller-match.js`), with no Claude call: openings on the list and menu,
  where each bottle would land at the restaurant's own multiple, the dishes it suits by the restaurant's own
  pairings, a fit score made of counted reasons, a shortlist spread over houses and openings, and a pitch for
  each bottle (where it goes, better together, lines from the sheet, objections, the case's sums).
- **The words** (`data/seller-brief-eloise.json`): one thing to say to the buyer, the pitch, a line for every
  dish and the buyer's objections, written per bottle for this restaurant. See below.
- **The screens** (`seller-screens.jsx`): Brief (openings filtered by kind), Shortlist, Catalogue and a
  printable Cheat sheet. Any bottle opens its wine card: picture, product sheet, taste profile, how to talk
  about it, and its fit and pitch at this restaurant.

## Two agencies in one workspace

Charton Hobbs, Authentic's parent, was loaded beside Authentic on 3 Dec 2026 (Carey: the same workspace and
sign-in, a switcher that changes the logo and shows only the catalogue loaded for each). `SellerAgency` in
`seller-match.js` holds which is open (`vagency_agency_v1` on the device, `?agency=awsm|charton` from a link); the
Switch button beside the agency's logo, or the Prospects menu on a phone, changes it and reloads the page.

- Charton Hobbs's Ontario catalogue is 297 listings (210 wines, 87 spirits), read from chartonhobbs.com's public
  catalogue with the availability filter Carey linked: the list by scrolling the page in a browser, then each
  product page for its record. None of the 297 is among Authentic's 110 (no shared product number, brand or
  listing), so nothing was reused bottle for bottle; the reading, the cut and the app are the same.
- The file in the build is now Ontario's cut of the all-markets read ("The catalogue on the server" below): 271
  listings, with our own style, grapes, region and flavours written by Vinny for every product where the sheet
  has none.
- Prospects are shared. A brief, shortlist changes, the leave-behind and a visit's outcome belong to the agency
  that was open: the first agency's stay where they always were, the second's are kept beside them.
- No brief has been written for Charton Hobbs yet, on Eloise or anywhere: the Brief says so and offers to have
  Vinny write it.

The national list (over 7,000 listings) is not loaded. It is too large to ship inside the app: it needs the
catalogue on the server, read a market at a time.

## Alliance Wine, a UK agency from its price list (9 Dec 2026)

Carey wanted a UK agency with prices on its catalogue for a demo. Hallgarten & Novum's site shows no prices (they're
behind its trade login), so the third agency is Alliance Wine, read from the Spring 2026 price list it publishes as a
PDF on alliancewine.com (`?agency=alliance`).

- `intake/alliance/pricelist.json` is every priced line as printed: code, the producer heading, name, vintage, ABV,
  case size, the size and residual sugar where the name prints them, the delivered price and the 30 to 55 and 56+
  case rates, and the house's paragraph. Lines on POA, the large formats and the euro warehouse tables are left out.
- `intake/alliance/written.txt` is ours for each of its 1,070 wines (producer as it really is, type, region, place,
  grapes, body, acidity, tannin, sweetness, flavours), estimates written by the quicker model from the line and the
  house's paragraph, every one marked `estimate` in `basis`.
- `npm run seller:catalogue -- alliance` (`cutPriceList`) makes `data/seller-alliance.json`: 1,263 listings (a wine
  in two sizes or vintages is two), market `United Kingdom`, so prices are trade, duty paid, before VAT, in pounds.
- Its one tier is the price list itself (`agency.tiers`), so the Pricing tab shows no sample tiers, and the two case
  rates are each bottle's own volume breaks (`breaks` on the item, read by `SellerPrices.breaks`, labelled on the
  leave-behind and the Pricing tab through `agency.breakRules`).
- A price list gives no stock. Every bottle carries `stock: {unknown: true}`: it says "Stock to confirm", and counts
  neither for nor against a fit (`SellerCatalogue.supply` kind `unknown`, `SellerFit`).
- No photos, tasting notes or logos: the site is a brochure, so the list is all there is.
- The website's demo swaps the file for the invented portfolio, and its name is in `REAL` in `scripts/site-agency.mjs`.

## Martin's first notes (4 Dec 2026)

Three changes from Martin's first read of Canoe, with the rest of his notes still to do (a rep's own pick and team incentives, reading what kind of list it is, swaps as well as gaps, points and awards, cross-sell).

A bottle past its drinking window is no longer an opening or a reason for a fit: no buyer drops a wine to make room for ours.

The retail general list can be left out for a prospect. Higher-end restaurants lean away from what the shops carry, so `SellerRetail` (on the Brief and the Shortlist, shown only where the catalogue has such wines) switches the market's general list in or out: `SellerMarket.retail()` names it and its listing codes (Ontario: General List and Vintages Essentials), `SellerMatch.retail()` counts ours on it, and `setRetail` keeps the choice with the prospect (`note('retail')`, each agency's own). Left out, those wines are ruled out with the reason said, so none is on the shortlist, answers an opening or can be added. Spirits stay, since a spirit on the shelf still belongs on a back bar. Another province's board has its own codes, which we don't hold yet, so there is no switch there.

What they already carry of ours is its own section (`SellerCarry`, `seller-ours`), straight under the Brief's headline and on the phone's Meeting screen, shown only when there is something in it. A card each: a wine with their price, ours and the multiple that isn't an estimate, and what else that house makes; a spirit (`SellerBar.carried`) with where it is on their bar or in which cocktail, its price from us and what a pour costs them. It loads no bottle pictures, so the Brief asks nothing of another host.

## Martin's answers of 11 December

Martin answered the questions in the 11 December release notes. Each was acted on, built 14 December 2026.

- **A primary and a secondary profile** (Q1). One line isn't enough: a steakhouse is Prestige and still needs names
  guests know. `SellerDNA.profile()` carries a `second`: the rep's pick (or None), Vinny's read, the figures' own
  blend between two stops, or what the list's make-up clearly shows (two thirds names guests know is Consumer Led; a
  majority of finds, emerging countries or alternative styles is Quality & Discovery; age or a long top end is
  Prestige; plenty by the glass at an easy price is Value & Volume). It is weighed 30% (`SECOND_W`).
- **Consumer Led** (Q2) replaces Consumer Driven. The five stay; their meanings are in What these mean.
- **How they buy** (Q4): his three groups, on the DNA card's full read. Price structure (entry bottle and glass, where
  most sit, entry to top, a bottle against its glasses), producers and provenance (who they buy from and whether a
  guest could find the wines in a shop are Vinny's judgement; grape or appellation, established or emerging are
  counted), and the list's make-up (Old and New World, local wine, depth by region, alternative styles, the glass
  list against the bottle list).
- **By the glass first** (Q3): a glass-capable bottle moves up the order by up to `GLASS_LEAN` points on every aim but
  One wine. **A reserve list** only for Prestige, or where the rep switches it on, starting where the rep says, or at
  their most expensive tenth until they do.
- **Rebuilding the list** (Q16): a visit aim where swaps come first and a same-style glass can go beside theirs.
- **The numbers** (Q5, Q17): the rep sets the glass (4 to 9oz). Pour cost and bottle cost are worked out apart, wine
  only, against usual ranges by profile that are our estimates until Martin's figures from the trade replace them.
- **After the visit** (Q6): the rep's own notes (up to 20,000 characters), what to send as a list of items the rep adds one at a time and can edit, and a follow-up email put together from what was
  recorded. The buyer types stay as they are.

## Martin's notes of 18 December

Martin read Ki's shortlist and left eighteen notes. What changed:

- A glass swap keeps the list as whoever built it meant it. It replaces only a pour of the same style (`SellerFit.styleOf`:
  the grape for a still wine, the named kind or region for a sparkling one) from a place like it (`SellerFit.placeNear`:
  1 the same region, 0.7 the same country, 0.4 the same side of the Old and New World, else never), closest place first.
  Where they pour nothing of the grape, the bottle is an addition (`POUR_NEW`), never a swap. The bottle swap already
  needed the same grape and place.
- A region they already have `REGION_FULL` (4) or more wines from, while it is under `REGION_CORE` (a third) of the list,
  costs an addition `REGION_PTS` (8), on the list fit and the glass fit alike; a swap within it costs nothing. Both
  figures are ours until Martin answers.
- No glass over their most expensive glass of that kind (`GLASS_STRETCH` 1). The prices say "By the glass: Not offered"
  with why, in place of a glass price, for a fit 2.0 bottle with no glass fit (`seller-price-noglass`).
- The suggested shortlist stops at `SHORT_MAX` (7; it was 12), and What to bring is the shortlist itself.
- Summary or Full pitch on a shortlist bottle is kept on the device (`SellerFold`, `bottle-<id>`).
- A wine on the liquor board's shelves (`SellerCatalogue.onShelf`: the market's retail codes and releases) has its cases
  said to be in the board's warehouse (`supply().where`), and its price is said to be the board's shelf price, with the
  licensee price to confirm. What a licensee pays for those wines is a question for Martin.
- American wines can be left out for a prospect (`SellerMatch.usa()`, `setUsa`, `note('nous')`, part of `_retailKey`),
  beside the board's switch, in any market but the US.
- Vinny's brief never argues against a wine for being local, and the buyer in Practise says plainly what is missing
  rather than "that's general".
- Leave out on the board's shelves was checked on a list like Ki's and leaves the specialty wines out everywhere; we
  could not reproduce Masianco showing with it on.

## Vinny's walkthroughs

Carey, 14 Dec 2026: when Martin signs in, Vinny should say what has changed and offer to walk him through it, drawing
his attention to what to review; when Carey signs in, Vinny should show where Martin left feedback and what it said.

`SellerTour` (`seller-tour.js`) runs both for anyone signed in to the shared space. What's new is offered when
`UPDATES` holds a release (`rel`) newer than the person last saw: each step names a tab and a test id to light up, what
changed and what to look at. Notes left is offered when someone else's open feedback is newer than the newest the
person has looked at: each note is opened where it was left (its agency, which reloads the page, its prospect and
tab), its part lit up by `SellerFeedback.find`, with the note, who wrote it and Done. Notes on the internal page are
shown with where on that page they were left. Finishing or closing a walkthrough marks it seen, on the device and on the
server (`seen_get`, `seen_set`; agency_notes kind `seen`, key the username). Every release adds its steps to `UPDATES`.

## Martin's notes of 10 December

Five notes from Martin's testing on Fat Rabbit and Canoe, all acted on.

A bottle we can't deliver is never presented. With nothing in our warehouse and nothing on the way (nothing at all, or only on the LCBO's store shelves), `SellerMatch.ruledOut` rules it out with the reason said, so it reaches no opening, shortlist or brief. It was a Batasiolo Barolo Riserva with no stock, sitting in an opening. This holds for every scoring, the sample's included, where it took the Domaines Ott rosé off Eloise's shortlist.

A glass pour needs 30 cases behind it. `SellerFit.POUR_MIN` (30) cases in the warehouse and on the way together (`SellerFit.available`), or the wine has no glass fit at all and How it scores says why (`noGlass.stock`). A price list with no stock figures is neither held back nor counted for.

Leave out means everything on the LCBO's shelves. The switch once took only the General List and Vintages Essentials, so Vintages, seasonal and specialty releases still showed. `SellerMatch.retail().shelf` is now all six listing codes; consignment, private orders and spirits stay. The exclusivity line in the fit still tells the General List from a limited release.

Never a second pour of one style. Where they already pour a wine of the same style by the glass (`SellerFit.alike`, by `styleOf`: the grape for a still wine; for a sparkling wine its named kind, Cava, Prosecco, Champagne, Crémant, pét-nat and so on, or else its region), ours can only go in that pour's place: it's the only pour it can replace, no glass opening or new pour is offered beside it, and when it can't replace it (more expensive, or too far off in style) the placement line says so. At Fat Rabbit the Poema Cava was set against the Mason pét-nat and now replaces the Pares Balta Cava. Vinny's brief prompt says the same.

One file can be every list. On New prospect, "One file holds everything" takes one PDF and reads it for the wines, the dishes, the cocktails and the spirits and beer. A file read for more than one list (that, or the same file put in two boxes, `SellerIntake.shared`) isn't called empty page by page on the check screen, since a page of wines has no cocktails on it as a matter of course; only a kind that found nothing in the whole file is said (`review().none`).

## By the glass first (4 Dec 2026, ahead of fit 2.0)

Martin's note on Canoe, where a Dom Pérignon P2 led the shortlist for filling a price gap: a list might sell one such bottle a year, the money is by the glass, and that is where a visit should lead. He is writing criteria for the next fit; until then three rules, in `SellerMatch.fit`:

- A bottle whose glass would sit inside the glasses they already pour is a pour to offer, whether or not their glass list has a named gap for it (`POUR_PTS`, a fill of kind `glass` with `pour`, keyed by colour so the shortlist takes one a colour).
- A price gap counts for what sells there: in full up to the middle of that colour's prices, less the further above it, never under `GAP_MIN` of its points. A bottle landing above nine in ten of their bottles loses `TOP_PTS`.
- Only a wine that can be poured by the glass (or a sweet one) is one to lead with, where they pour by the glass at all: anything else stops one short of `LEAD`, and the ledger says why.

The glass range is the prospect's own, not a fixed figure. It is on for a prospect a rep loaded (`glassFirst()`), whose words Vinny writes live. The built-in sample and the website's demo keep the earlier scoring until their written briefs are redone for fit 2.0, since moving their scores would leave shortlisted bottles with no words; `GLASS_FIRST` forces it either way for a test.

## The story

Martin, 4 Dec 2026: learning should be fuller, as the restaurants' training is. For a list like Canoe's the harvest, the terroir and how a wine is made are selling points, and a good story sells a bottle.

A wine's lesson has a card, The story (`SellerStoryCard`), written once when the rep asks (`SellerStory` in `seller-practice.js`, purpose `seller_story`, `prompts/seller-story.txt`, on the writing model, kept on the device per wine and year as `vagency_story_v1`): three things that sell it, the house, the season for its year, the place, how it's made, and a question a sommelier might ask with its answer.

It is written from what the model knows of the house and the year, beside the listing's own fields and the knowledge base's checked lines, and told to give null for anything it wouldn't stake a rep's reputation on. `clean` shows only whole pieces that don't hedge, name a source, or state a score, a medal, an award or an amount; a wine with no year gets no season. These are not checked facts and the card says so. Points and awards need a checked source and are not written from memory. A winemaker's own stories, the kind an agency hears first hand, have nowhere to go yet: a field for the agency's own notes per wine is the next step, with spirits and questions built from the story.

## Feedback

For Vinterest's own team, and only while signed in to the shared space. A right click on any part of Agency (a hold of about two thirds of a second on a phone) opens a large box asking what should change there; Save keeps the note on the server. Signed out nothing happens and the browser's own menu shows. A field being typed in keeps the browser's menu (paste, spelling), and Shift with a right click always does.

Each note is a row of `agency_feedback` (`supabase/migrations/0015_agency_feedback.sql`; row-level security on with no policy, so only the Worker's server key reaches it) with what's needed to find the place again: the tab, the test ids from the element outwards (`target`), the words under the pointer (`snippet`; a click on a word or two takes the line it sits in), and in `context` the bottle a row or card is about, the prospect, the agency and market open, the screen's size and the address. The Worker's `/agency-api` writes and reads them behind the same sign-in (`feedback_add`, `feedback_list`, `feedback_set`), stamping who left it and who marked it done.

Every note says where it belongs in three labelled parts, Tab (by its name on screen, `tabName`), Prospect and Agency with its market (`SellerFeedback.place`): on the box as it's written, on each row of the list and in the copied text.

An open note also shows on the page as a small gold mark where it was left (`SellerFeedbackMarks`; `SellerFeedback.here`, `find`, `spot`), only while the same tab, prospect and agency are open. The mark sits where the pointer was inside the element (`fx`, `fy` in the note's context; the element's top right corner for a note older than that), follows it as the page scrolls, hides while something covers it, and notes left close together share one mark with their count. A tap shows the notes there with Done, which removes the mark. The list has a switch to hide the marks, kept on the device (`vagency_feedback_marks_v1`).

Feedback in the Prospects menu opens the list: open notes newest first, Done on each (and Reopen), and "Copy the open ones", which puts them on the clipboard as numbered text. `SellerFeedback` (`seller-feedback.js`) decides what a note holds; `seller-feedback.jsx` draws the box and the list.

The release notes on the internal page take notes the same way (7 Dec 2026): a right click or a hold on a line, a picture or one of the questions for Martin opens the same kind of box, and the note goes into `agency_feedback` under tab `release-notes` through the Teams site's Worker (`POST /api/internal-notes`, behind the internal page's sign-in), filed by where it was left (`n-martin li 7` is the seventh question). Open ones show on the page with who wrote them. Reading the open rows of the table brings up both kinds.

## The catalogue on the server

An agency read across several markets has one catalogue per market, kept in Supabase, and the app shows the market the prospect is in. Charton Hobbs is the first: eight provinces with prices (Quebec 464 listings, Alberta 443, British Columbia 396, Ontario 271, Manitoba 143, Nova Scotia 118, Newfoundland and Labrador 73, New Brunswick 63).

**The source.** `intake/charton/catalogue-nat.json` is Charton Hobbs's whole public catalogue as chartonhobbs.com showed it on 3 Dec 2026, read from its public pages (the all-markets list, each province's list for prices, one product page per product and vintage).

- `listings`: 7,049, one per product, vintage, size and province. 2,215 are current, the rest marked unavailable. A price is there for 1,990: the site shows one only for a current listing, and none for Saskatchewan or PEI, so those two have no catalogue.
- `products`: 2,166, each with the sheet's own fields and its `vintages` (a tasting note for 245 wines, grapes for 451).
- `written` on each product is Vinterest's own estimate, never Charton Hobbs's data, written by the stronger model through the Worker (purpose `seller_prospect`, 15 products a call, 145 calls, about $10.50 in all): for a wine its type, body, acidity, tannin and sweetness, grapes, region at the level the region guide uses with the appellation as `place`, flavours and how the grapes are known; for a spirit its category, style and flavours. 1,605 wines, 545 spirits, 16 other (left out of every catalogue).
- `houses`: each producer's own short text and logo, once.

**The cut.** `cutMarket(agency, market)` in `scripts/seller-catalogue.mjs` makes one market's catalogue in the shape the app reads: a listing with a price that isn't duty free, its product's sheet fields, the estimates where the sheet has none (each field's `basis` says which), that market's price and stock, and the LCBO link in Ontario only. `npm run seller:catalogue -- charton` writes the home market's (Ontario) to `data/seller-charton.json`, the file in the build, so signed out and signed in show the same Ontario catalogue.

**Every market together.** Beside the provinces is a national catalogue (market code `ALL`, "National (all)", `cutAll`): each product, year and size once, 1,130 of them, whichever provinces list it. One figure has to stand as its price, so the app leads with the open prospect's own province where that lists the bottle (`SellerAgency._led`: its price, code, status and stock there), else the home market's, else the largest market's that does, and `where` on the item names every province listing it with its price there; the wine card shows that as "Listed in" and says whose price is shown. Its Catalogue tab opens on All. It is the last choice in the switch and only ever the rep's pick for a prospect: a prospect is never placed in it by where it is. An agency's listing count leaves it out, since it holds the same bottles once.

**The tables** (`supabase/migrations/0014_agency_catalogue.sql`, applied 3 Dec 2026; row-level security on with no policy, so only the Worker's and the loader's server key reach them):

- `agency_catalogues`: a row per agency and market, with the market's name, the catalogue's `agency` block as `meta`, and its counts.
- `agency_catalogue_items`: a row per listing in a market, `item` being the listing exactly as the app reads it, with its kind, producer, name, price and status beside it for queries.

**Loading them.** `scripts/agency-catalogue-load.mjs --sync` cuts every market and upserts it, then removes the rows that load didn't have, and removes a market the agency no longer has. It runs in the Agency catalogue workflow (Actions, Run workflow, or a commit on a `claude/` branch with `[agency-catalogue]` in its message; `[agency-catalogue-report]` only says what would be loaded), with the `SUPABASE_URL` and `SUPABASE_FEEDS_KEY` secrets the feed jobs use, and posts what it loaded on the commit. A live feed from an agency would write the same rows.

**The Worker.** `/agency-api`, behind the same sign-in as prospects: `op: "markets"` lists the catalogues loaded, `op: "catalogue"` with an `agency` and a `market` returns that market's `{agency, items}`, read a thousand rows at a time; a market that isn't loaded is a 404 with `code: "no_catalogue"`.

**The app** (`SellerAgency` in `seller-match.js`). Signed in, `refresh` asks which markets are loaded (kept on the device as `vagency_markets_v1`, so the menu has them at once next time) and `ensure` puts the wanted market's catalogue in place: the one the rep picked for this prospect (`note('market')`, kept with the prospect), else the prospect's own province (`SellerMarket.area`: its province as written, the abbreviation, or a city in it), else the market in the build. A market's catalogue is fetched once a visit and held in memory, never on the device. While it loads the page says so; if it can't be loaded the build's catalogue shows with a line saying which. The switch beside the agency's logo names the market and lists the others under "Market for this prospect". Signed out, or for an agency with nothing on the server (Authentic), it is the file in the build. In another province `SellerMarket.get()` keeps Ontario's settings and changes the name said, whose wine is local and the board that sets the price (`PROVINCES`).

Not done: an agency's own account (everyone who signs in sees every market), a catalogue outside Canada, and stock for a listing the province's public page doesn't show.

## How the catalogue was read

awsm.ca is a front end on CH Group's platform (`api.chgroup.ca`); the "product sheet" PDF is drawn in the
browser from the same record. The list view gives 25 listings a page with stock counts. Each product page
(`/en/catalogue/on/<brand slug>/<product slug>/<vintage or 0>/<cspc>`) is rendered on the server with the whole
record in a `__pageData` script variable. A real install takes a feed or an API key from the agency or the
platform, and the same connector serves every agency on it.

What the sheet covers, of 110: price, pack and listing type 110; alcohol 107; colour 104; tasting notes 74;
grapes with shares 73; region 73; pairing notes 67; sugar 50; acidity and pH 31; ageing potential 30 (free
text); vintage 16. It never gives body or tannin. `intake/awsm/enrich.txt` fills style for every wine, and
grapes and region where missing, as estimates; each item's `basis` says which is which, and the screens mark
every reason with what it rests on (their list, the product sheet, our estimate).

The listing-type labels in `scripts/seller-catalogue.mjs` (`LISTING`: Core, Vint, CONS and so on) are read
from the abbreviations and need checking with the agency. Prices look like LCBO shelf prices
(`price_type: price_retail`); what a licensee pays, and consignment terms, are the agency's to supply.

## Where the words come from

The words of a pitch are written, not assembled. An earlier version built each sentence by filling a wine's
name and figures into a phrase, and every bottle read the same. Now the engine supplies only facts and
figures, and `data/seller-brief-eloise.json` holds the writing for this restaurant: a line about each
opening and, for each shortlisted bottle, one thing to say, the pitch, a line for every dish it suits and
what the buyer will say back.

For the prototype that file was written by hand against the engine's figures. The product version is one
call per prospect, in which Vinny is given the same facts (the openings, each bottle's landing price and
dishes, the restaurant's list and menu, the product sheets) and writes the brief; a rep or the agency then
reads it before it's used. Two guards are already in place for that: each bottle's writing records the
figures it was written against and is held back if matching later lands the bottle elsewhere, and a test
fails if any run of six words appears twice anywhere in the brief.

A bottle with no writing shows its figures, dishes and score, and says no pitch has been written.

Each line on screen is still marked with what it rests on: the restaurant's list, the agency's product
sheet, Vinterest's checked grape and region notes (`data/knowledge.json`), or an estimate.

Pictures are loaded from the agency platform's own image host; 84 of 110 listings have one.

## The fit score

It is the reasons added up, never a chance of a sale. There are no outcomes behind it: the weights are set by
hand and judged by reading the brief. An agency's sales history is what would let them be fitted, the way
`npm run match:backtest` judges the consumer match.

## Decided, and why

- The prospect lives in memory (`seller-store.js`). `/agency/` shares an origin with `/team/`, and an agency's
  prices, stock and customers belong on a server behind a sign-in, never on a device.
- A bottle is priced onto their list at their own multiple for a bottle of that cost, since lists mark up
  cheap bottles more than expensive ones. One wine of AWSM's is already on Eloise's list, which gives one exact
  multiple; the rest come from the buyer review's shop-price estimates.
- A wine that would need more than the most they put on any bottle to reach their cheapest bottle is ruled
  out as too cheap, and the Catalogue tab says so. Ruling out is as useful to a rep as recommending.

## Not built

Vinny's written brief (positioning and selling tips in prose), the two-way practice conversation with the
buyer, quizzes and objection drills, volume discounts and terms, accounts and per-seat billing, an inventory
feed, sales history with an existing customer, who supplies each wine on a prospect's list, and ingesting a
new prospect from its PDFs (Teams' `npm run team:intake` already does the reading).

## What to bring

What to bring (`SellerMatch.bring(min)`, `SellerBring`) is the bottles to carry in for tasting: the shortlist as the rep left it (Martin, 18 Dec 2026), filtered by fit only when a pill asks (`BRING_DEFAULT` 0, pills over `BRING_STEPS`), best first, one bottle per wine (a magnum or half is tasted from its 750ml), each with its fit score, what it answers, whether to chill it (`CHILL`), whether the warehouse has it, and a tick for packed (kept for the visit only), over tiles for how many to carry and chill, the samples' list cost and what isn't to hand.

## Vinny writes the brief

Vinny writes the brief (`SellerVinny` in `seller-vinny.js`, purpose `seller_brief`, `prompts/seller-brief.txt`, `SELLER_MODEL` else `TEAM_MODEL` in `_worker.js`): the same words in the same shape for whichever restaurant is open (`/agency/?venue=<Teams seed>`, Eloise by default), from the engine's facts alone (their list and menu, each opening with its facts, each shortlisted bottle's sheet, landing, neighbours on their list and the dishes it suits, a field that is our estimate said to be one). It is a few calls, never one: the restaurant and its openings sit above `[[cache-above]]` and the first call writes the openings alone, so the rest read its cache and losing it never loses a bottle, then each call writes `PER_CALL` (2) bottles; a call that fails is tried once more; the openings written about are those the shortlist answers and then the weightiest, `OPENS_MAX` (16) at most, since a real 636-wine list had over a hundred and the call that asked for a line on each returned nothing, leaving two bottles and every opening unwritten; `missing()` and `write({rest:true})` write only what a kept brief lacks (the Brief's "Write the N missing") (one call for all eight ran Opus to its 24,576-token cap twice and returned nothing). `clean` never trusts the answer: only the openings, bottles and dishes asked about are kept, `against` is stamped from the engine, a piece stating an amount of money the facts never gave is dropped, and so is one repeating six words of phrasing from an earlier piece (runs holding a figure or mostly a wine's or dish's name don't count, nor does the price paragraph); a bottle whose one thing to say was dropped stays unwritten. The answer may hold no double quotation marks inside a string (the first run came back as broken JSON), so an objection's quotes are added here. The brief written in a visit is kept in memory only; `npm run seller:brief -- <seed>` (`scripts/seller-brief.mjs`, billed, `--prompt` to print the prompt with no call, `SELLER_RAW=file` to keep the raw answer and `--check file` to put one through the checks again for nothing) writes it to `data/seller-brief-<seed>-vinny.json` and prints the tokens and cost. Eloise has both (`SellerMatch.briefs()`, `writer()`, `pick()`): the hand-written one shows first and `SellerWriter` on the Brief page switches between By hand and Vinny and has Vinny write it again; nothing a customer can open says what a call costs. Measured on Eloise, 28 Nov 2026, Opus 5.5: four calls, about 60,000 tokens in (49,000 of them read from the cache) and 28,000 out, two and a half minutes, about $0.62 to $0.85.

## What the brief may use

The brief is written from what a rep actually has, the prospect's wine list, cocktail list and menu as printed, and nothing else (Carey, 28 Nov 2026): never sales (Teams' demo restaurants carry invented sales, and `TeamBuyer._lines` includes them, so `SellerVinny._list` writes its own list lines; the first Opus brief quoted "60 glasses" of a wine from those invented figures), and never what is poured with which dish, since the pairings are ours (the prompt says so, and calls the wine beside a dish "the nearest on their list"). `SellerVinny.SALES` drops a piece that states a sales figure or says what they pour somewhere today. `SellerMatch` itself reads no sales. Compared on Eloise on that footing: Opus 5.5 wrote everything asked with nothing dropped for about $0.74 in three minutes; Sonnet 5.5 (`--draft`, kept as `data/seller-brief-eloise-draft.json`, the "Vinny, faster" pill) for $0.16 in 43 seconds, with four pieces dropped for repeating itself or inventing a figure, plainer objections and a habit of arguing against its own price.

## No sourcing in a pitch

A pitch never says where a fact came from or that one is missing (Carey, 28 Nov 2026): no "the sheet", "the producer doesn't say", "our estimate"; the sheet has been read and worked out, a grape tells you what a wine tastes of, and the rep states it plainly. The prompt says so, its facts call inferred fields "inferred" and leave out what's missing, `SellerVinny.SOURCE` drops a piece that names the sheet or a missing note, and the hand-written brief follows it; `basis` stays as a tag for the screens only.

## Said to the buyer

Everything a rep would say is said to the buyer, in the second person (Carey, 28 Nov 2026: "your list", "your three Chardonnays", "you pay"; never "their list" or "they pay"): the openings' lines, the one thing to say, the pitch paragraphs, dish lines and answers to objections, by hand or by Vinny, and the engine's own opening lines. The prompt says so, `SellerVinny.voice` drops a piece that talks about the buyer, and the screens' own labels for the rep ("What their list leaves open", "on their list") stay in the third person, since those are said to the rep.

## Ask Vinny

Ask Vinny (`SellerAsk` in `seller-ask.js`, `SellerAskVinny` bottom right on every page and over the wine card, purpose `seller_ask`, `prompts/seller-ask.txt`, on the quick model: `SELLER_ASK_MODEL`, else Sonnet 5.5): the rep types a question about the restaurant, a bottle or wine at large and gets two or three sentences to say to the buyer, from what Vinterest holds and general wine knowledge, never the web and no voice yet. What it holds is every body of knowledge the three apps carry, as units (`units()`): the consumer app's `knowledge.json` grapes and regions, Wine Skills guides, the facts behind the quiz questions, Explore Next styles and tidbits; Teams' cards and pairings for the restaurant open; the agency's catalogue. A question pulls the `TOP` (8) units that share its words (a title word counts three; the bottle whose card is open always comes), shown under the answer as "From …"; the list, menu, cocktails, catalogue and the visit so far sit above `[[cache-above]]`. An answer stating an amount the facts never gave, or what the restaurant sells, isn't shown: Vinny says he doesn't have it. The last `TURNS` (2) questions go with a follow-up, in memory only. The bottles of ours an answer is about come back as `wines` and show under it as pills that open each one's wine card (`SellerAsk.wines`, twelve at most); "what magnums do we have?" gets a sentence and a pill for each. The units are built from the files in the build, so it grows when they do; nothing an answer says is written back yet (a shared store that learns from use needs a server and accounts).

## The prospect is the seller's own

Seller and Teams are compartmentalised (Carey, 28 Nov 2026). A seller has what it uploads: a prospect's wine list, cocktail list and menu. Nothing else comes from us, and anything else (past sales, say) comes from the seller. A restaurant's Teams data, its training cards, pairings, buyer review, team and sales, is never read by Seller, even where the restaurant is a Teams customer.

Until then the prototype loaded Eloise through `TeamSample.load('eloise')`, which brought Eloise's Teams training with it: the style figures on its cards, its pairings and the shop prices from its buyer review all fed Seller's matching, and Ask Vinny read its cards. That is gone. `SellerProspect` (`seller-prospect.js`) loads `data/seller-prospect-eloise.json`: the printed list, menu and cocktails, and Seller's own analysis of them (`npm run seller:prospect`). Seller shares Teams' code for reading a list, never a restaurant's data.

The numbers moved when the source did: with Seller's own shop prices (28 of 76 wines, since it gives none rather than guess) Eloise's mark-up reads a little higher, two bottles on the shortlist changed, and the brief was written again. The hand-written brief and the cheaper model's draft were retired with it.

## Uploading a prospect

Added 29 Nov 2026, as a demonstration on real lists.
A rep makes a new prospect from their own files (`SellerIntake` in `seller-intake.js`, `SellerIntakeScreen`, the New prospect button beside whose visit it is; Carey, 29 Nov 2026: demonstrate what we can build, on a real prospect's lists, never a Teams source): the restaurant's name, city and currency, then its wine list (needed), menu and cocktail list as PDFs or photos. `read(kind, files)` reads each (purpose `seller_read`, on the quick model: `SELLER_READ_MODEL`, else Sonnet 5.5; the list and menu through Teams' own reader prompts, `prompts/team-list.txt` and `team-menu.txt`, the cocktails through `prompts/seller-read-cocktails.txt`), a PDF two pages a call (`jobs`), `AT_ONCE` (3) calls at a time, each part tried `TRIES` times; `prospect()` joins a wine read twice (its glass on the by-the-glass page, its bottle in its section), gives everything an id and writes `about` from the counts; the rep then checks what was read on one screen (`review()`: wines, by the glass, dishes, cocktails, what has no price, any part that failed or came back empty, the whole list as a table) before Build the brief, which loads it (`SellerProspect.put`, seed `upload`), runs `SellerProspect.analyse()` and opens the Brief with Vinny already writing (`SellerVinny.write`, `writing()`). It is kept on this device once built, with the brief Vinny writes for it (Carey, 29 Nov 2026: a prospect loaded in stays; `SellerProspect.keep`, `keepBrief`, `open`, `forget`, `saved`, key `vagency_prospects_v1`, through `SellerDevice` in `seller-store.js`, the one place Agency reaches the device and never through `Store`, which stays in memory so the Teams restaurant on the same browser is untouched): the one open last comes back when the page opens unless the link names a venue, the Prospects button beside whose visit it is (`SellerProspects`) lists them with the sample and New prospect, and one is removed there after a second tap. It is a stand-in for the agency's account: this browser only, not shared with a colleague, gone if the site's data is cleared, and `unsaved` says so in the header when the browser won't take it. Signed in, prospects are on the server (Carey, 29 Nov 2026: any device, and Martin sees them; `SellerCloud` in `seller-cloud.js`, the Worker's `POST /agency-api`, `handleAgency`, `docs/seller.md` "Prospects on the server"): one shared workspace behind a username and password, the `AGENCY_USERS` Cloudflare secret on the vinterest project (a JSON object of `{"username": "password"}`, Production and Preview, never in the repo; a 404 until it and the Supabase pair are set), HTTP Basic on every call, `op` login, list, save or remove. Each prospect is a row of `agency_prospects` (`supabase/migrations/0013_agency_prospects.sql`, applied 29 Nov 2026: the prospect and Agency's reading of it as `prospect`, Vinny's brief as `brief`, `agency`, `added_by`, `updated_by`; row-level security on with no policy, so only the Worker's server key reaches it). Sign in is in the Prospects menu (`seller-shared-*`), kept on the device (`vagency_login_v1`). The device copy stays the working one: `keep` and `keepBrief` send it up (`_up`), `forget` removes it there, and `sync` (when the page opens, on sign-in and each time the menu opens) brings down what is new or newer, sends up what was kept here and never sent, and drops what someone else removed; a row says who added it; the later save wins when two people save one prospect. `shared` (`off`, `ok`, `saving`, `failed`) is the menu's status line, and a prospect the server couldn't take stays on the device and goes up at the next sync. Everyone who can sign in sees every prospect: an agency's own account seeing only its own (Supabase sign-in, memberships and policies on the same table) is the next step, before a second agency uses it. A PDF is cut into two-page files as it's picked (`cut`, `prepare`: pdf-lib, bundled into Agency's build alone as `VinterestPDF`), so each call carries only the pages it reads and no reader has to count pages (told to read some pages of a whole file, a reader lost count on a long list in the Teams intake); only a part over `MAX_FILE` (4.2MB, under the Worker's 6MB body: a photo, or two pages of heavy scans) is refused on the form, and a PDF that can't be opened goes whole, as before. A web address isn't taken yet (the Worker would have to fetch it). The Worker's limit of 40 calls in five minutes from one address covers a list of about 30 pages with its brief.

## Prospects on the server

Set up once, in Cloudflare → Pages → vinterest → Settings → Variables and secrets, for Production and for Preview:

- `AGENCY_USERS` (secret): who may sign in, as JSON, for example `{"carey": "a long password", "martin": "another long password"}`. Usernames are matched without regard to case. Until it is set the shared space answers 404 and the app keeps prospects in the browser only.
- `SUPABASE_URL` and `SUPABASE_SECRET_KEY` are already there for the consumer app.

Then redeploy (any push does). In the app: Prospects → Sign in to share. To add or remove a person, or change a password, edit the secret and redeploy; a changed password signs that person out everywhere at their next save.

The password is kept in the browser that signed in, so sign out on a shared computer.

### The server holds them; the device keeps an index and a cache (9 Dec 2026)

A browser gives a site about 5MB, shared on vinterest.pages.dev with the consumer app and Teams. Six prospects filled it (BlueBlood's 956 wines and Langdon Hall's 1,898 came to 2.6MB of text, twice that as stored), the save was refused, and because what went to the server was read back from the device, the server was left behind too. An agency with dozens of prospects would hit it on day one. So:

- The Worker's `index` op gives the Prospects menu names and counts only (`wines`, `dishes`, and `briefs`, whose briefs are written: `""` for the main agency, else its id; columns filled on every save, migration `0021`), never the lists. `get` gives one prospect in full when it's opened. `list` (everything in full) stays only for devices from before; take it out once they've all updated.
- On the device, `vagency_prospects_v2` is the index and each prospect is cached under its own key, `vagency_p_<id>`, so one long list never blocks another's save. A device with the old single entry (`vagency_prospects_v1`) is split on first open, the old entry removed first to make room.
- What goes up is the copy in memory, so a save the browser refused still reaches the server. A full browser drops the cached copies of prospects the server already holds, the longest unopened first; a dropped one comes down again when it's opened, with "opening …" in the header while it does.
- A change the server hasn't taken yet (`local`, with a version so a save in flight doesn't clear a newer change) stays in memory and goes up at the next sync, where it wins over the server's copy (the later save).
- The header's warning is now only for a prospect kept nowhere: signed out with a full browser ("Sign in to keep it on the server"), or signed in when both the browser and the server refused it.
- The Worker takes a prospect up to 6MB (it was 1.5MB, and Langdon Hall was 0.9MB).

## The shortlist is the rep's to change

The engine suggests the shortlist (`SellerMatch._auto`: best fit first, no more than two from one house, one bottle for
each opening). From there it's the rep's. On the Shortlist tab every bottle has "Take off the shortlist", what was taken
off waits under Taken off with Put back, and Add a bottle lists the next best fits or, with a name typed, any wine in the
catalogue that can go on this prospect's list. A wine card anywhere has the same switch. "Back to the suggested
shortlist" undoes it all.

The changes are kept with the prospect as `short` {add, drop} (`SellerProspect.note`), so they follow it to another
device and to a colleague. `SellerMatch.shortlist()` is the suggestion less `drop` plus `add`, still best fit first,
`SHORT_CAP` (20) at most. A bottle the list rules out (too cheap for it, already ours, a spirit) can't be added. Everything
that reads the shortlist follows: the brief Vinny writes, What to bring, the cheat sheet, practice, Ask Vinny, the visit's
outcome and the leave-behind.

An added bottle has no pitch until Vinny writes one. The Shortlist says how many are waiting and has Vinny write only
those (`SellerVinny.write({rest:true})`, which now keeps what's already written for any prospect, the sample too). An
added bottle that answers no opening still gets its prices, the dishes it suits and its fit score.

## The leave-behind

The page a rep hands or sends the buyer after the visit (`SellerLeave` in `seller-leave.js`, the Leave-behind tab). It exists because the document is where a buyer compares us with anyone else: a competitor's export is a slide per wine with a generic sentence and one flat margin. Ours is three or four bottles, each tied to the opening on the buyer's own list it answers, where it would sit on that list at the markup the list already uses (with the wines either side of it), what the buyer pays, the dishes on their menu it pours with, and a grid of those bottles against the menu.

- Every bottle on the shortlist goes on it; one with no written pitch yet shows its facts and prices and no line to say. Every sentence is the brief's own (the opening's line, the one thing to say, a dish's reason), already said to the buyer; nothing is assembled for the page.
- It never shows the fit score, an objection, stock, or anything meant for the rep.
- It opens on the whole shortlist; the rep takes bottles off or adds others, adds their name, how to reach them and a note in their own words, and can leave off what the buyer pays. The name and contact are kept on the device (`vagency_rep_v1`).
- Print or save as PDF from the browser. Editable Word and PowerPoint exports are not built.

The Brief opens on the steps of a visit (`SellerNext`): read the pitches, pack the bottles, print the cheat sheet, leave the page with the buyer. Each opens its tab and says where it stands.

It features everything on the shortlist. The rep takes a bottle off this page alone, or adds one that isn't on the
shortlist (the next best fits, or a search of the catalogue), kept with the prospect as `leave` {add, drop}; a bottle
taken off the shortlist leaves the page with it. A bottle nobody has written about yet goes on with what it is, where it
lands, what they pay and the dishes it pours with, and no line to say; the setup card says how many and sends the rep to
the Shortlist to have Vinny write them. With more than six bottles the menu grid turns its column names on their side.

The page is portrait unless the rep picks Landscape on the setup card (`SellerLeave.wide`, `leaveWide` kept with the
prospect): each bottle reads across the wider page (what it is and where it goes, then what to say and its dishes, then the price), the grid's names stay upright up to ten bottles, and the print page is set to
match, so the PDF comes out the right way round. It never switches by itself.

## Accounts and catalogue sync, as previews

Both are given (Carey, 29 Nov 2026): each agency will have its own space, users and database, and its catalogue will come in by a live feed, a saved export or by hand. Neither is built. They are drawn so they can be shown (`SellerAdmin` in `seller-admin.js`, `SellerAccountScreen`, opened from the agency's logo top right), and every screen of them carries a Preview note that says so.

- Team and access: the agency's space, its people with a role and a territory, an invite by email, and who sees what (owner, manager, rep). The people are samples and nothing is saved. What works today is the shared sign-in ("Prospects on the server").
- Catalogue: the three ways in, the column matching for an export, and "Check for changes", which lists a handful of changes taken from the real catalogue (a price up, a price down, a bottle out of stock, a new vintage, a delisting). Each says what it does to the prospect that's open, and a price change's effect is true: the landing price is the engine's own at the new cost. Accept or hold; nothing is changed either way.

To build them for real: Supabase sign-in with an `agency` per user and policies on `agency_prospects` (the column is already there); a catalogue table per agency in place of `data/seller-awsm.json`; and a change log that a brief checks before it shows a bottle's words, which `SellerMatch.writtenFor` already does for a moved figure.

## Markets

Agency is one product for every market (Carey, 29 Nov 2026: Ontario is an example, not the standard; the first three are Canada, the UK and the US). What differs by market lives in `SellerMarket` (`seller-market.js`) and nowhere else. A test fails if the matching, Vinny's facts, the leave-behind or the screens name Ontario, the LCBO, a CSPC, an ounce or a Canadian date format.

A market sets:

- how money and dates are written (`locale`, `currency`, `date`);
- what local wine means (`local`: the countries, and the words: "An Ontario wine by the glass", "An English wine", "A domestic wine"), asked only of a prospect that prices in the market's currency;
- the sweet or fortified pour and how it's said (`pour`: 2oz in Canada and the US, 50ml in the UK), which the pours per bottle and the cost of a pour follow;
- what a menu price includes (`menuTax`: 20% VAT in the UK), said beside the multiple and on the leave-behind;
- `shopToTrade`, what the trade pays as a share of the shop price. It is used only to estimate a restaurant's multiple from shop prices. In Ontario the LCBO's licensee price is about the shelf price, so it is 1. The UK's 0.6 and the US's 0.67 are our estimates, to be replaced by an agency's own bottles on real lists;
- how a list price is rounded (`round`);
- what the agency's own fields are called (`sku`, `stock`, `price`) and whether a liquor board lists the wine (`board`).

The market is the agency's (`agency.market` in its catalogue). `/agency/?market=uk` (or `us`) shows the product as that market would see it, for a demo: the catalogue is still the one loaded, so its prices are still Ontario's. The account screen's Market tab shows which is set and the three side by side.

Still tied to one market, and to do before a second agency goes live:

- one catalogue is built in (`data/seller-awsm.json`), with one price per bottle. Price tiers, volume breaks and per-account deals, which UK and US agencies have, aren't modelled;
- the wines guests ask for by name (`CALLS`) are one list for all three markets, and "New World" is coded as not France or Italy;
- everything is in English.

### Asked for by name, per market

The wines a guest asks for by name (`SellerMatch.CALLS`) are filtered by the market's `calls` (`SellerMatch.calls()`): Icewine is Ontario's alone, Picpoul and Chablis are the UK's, Sancerre the US's, and the rest are shared. The lists are our judgment of each market, not data, and are one line each to change. "New World" is every country outside `SellerMatch.OLD` (Europe's classic wine countries), where it used to mean anything not French or Italian.

## Connections, as a preview

Agency is not a CRM and keeps no accounts, orders, invoices or pipeline (Carey, 29 Nov 2026). It sits beside whatever the agency runs, and three things move: customers and what each has bought come in, the visit goes back, and the catalogue comes in ("Accounts and catalogue sync, as previews"). The account screen's Connections tab draws this (`SellerAdmin.connectors`, `accounts`, `visit`; `SellerConnections`): the systems to connect, a sample customer list from which "Prepare a visit" opens New prospect with the name and city filled in, and the activity that would be written back, which is the open prospect's own visit.

The order to build them in comes from the market research of 29 Nov 2026 (search summaries, not vendor pages; no market-share data exists): Xero and QuickBooks Online first, since many importers have no CRM and the ledger is their customer list; then Business Central, which the wine trade systems in three regions are built on (Bevica, Drink-IT, 365WineTrade); then Salesforce (GreatVines and Ohanafy are built on it); then a file import for systems with no API (Vinosmith, Ezfocus, Vintner). An agency's sales to a restaurant, from its own ledger, are the agency's to use; the rule that a brief never uses the restaurant's sales stands.

### Local wine by state or province

Local wine is a province's or a state's, never the whole country's (Carey, 29 Nov 2026: Ontario is local in Ontario, and the west coast has its own): Niagara in Toronto, Okanagan in Vancouver, Oregon in Portland. `SellerMarket.local(venue)` reads the market's `regions` (Canada: Ontario, British Columbia, Quebec, Nova Scotia; the US: California, Oregon, Washington, New York, Virginia, Texas, Michigan; each with the places that mark its wines) and finds the prospect's from its "State or province" (`venue.region`, a field on New prospect) or its city ("Portland, OR"). A market's `home` is assumed when a prospect doesn't say (Ontario, for the first agency). A US prospect we can't place falls back to "domestic". The UK goes by country.

## Price tiers

Where a market allows it (`tiers` on the market: the UK and US, not Ontario, where the LCBO sets one price for every licensee), a prospect is put on a tier and the tier's price is the price everywhere (`SellerPrices` in `seller-outcome.js`). `SellerCatalogue.items()` hands the engine the catalogue at the open prospect's tier, each item keeping `list`, so the landing price, the case, the pour and the leave-behind all follow; the catalogue itself is never changed. Volume breaks (`breaks(i)`) are shown to the buyer on the leave-behind. A pitch written at another tier's prices is held back, as any pitch is when its figures move. The tiers (List, Key account 5%, Group 8%) and breaks (3 and 5 cases) are samples until an agency's own come with its catalogue (`agency.tiers`, `agency.breaks`). Not modelled: a deal on one wine for one account, and in-bond against duty-paid prices. The account screen's Pricing tab sets the tier.

## The visit's outcome

After the meeting the rep says what happened to each shortlist bottle in one tap (`SellerOutcome`, the After the visit tab, step 5 on the Brief): listing it, pouring by the glass, thinking it over, no (with a reason: the price, not their style, has one like it, no room, not now), or not shown; plus a follow-up date and a note. It is kept with the prospect (`SellerProspect.note('visit')`: part of an uploaded prospect, so it reaches the shared space; on the sample, on the device), and `summary(B).lines` is what would be written to the agency's CRM (`SellerAdmin.visit`). It is a visit's result, not a pipeline: Agency holds no opportunity, stage or forecast. `tally()` counts bottles shown and taken across the device's prospects. Nothing is fitted to it yet; it is what the fit score will be checked against once there are enough.

## Stories and positioning, shared

On screen the lesson's card is "Vinny's background" (renamed 6 Dec 2026); "the story" is only ever the product sheet's own text in a pitch. The code keeps `SellerStory`.

Carey, 6 Dec 2026: what a rep adds about the agency's own wines should reach a colleague, as a prospect's brief does. Two things were on the device only: a wine's story from its lesson (`SellerStory`) and a producer's positioning corrected on a wine card (`SellerPosition`). Neither belongs to a prospect, so they don't travel in a prospect's row; they have a table of their own, `agency_notes` (`supabase/migrations/0016_agency_notes.sql`, applied 6 Dec 2026): one row per agency, kind (`story` or `position`) and key (the wine's id and year, or the producer's name as the app keys it), with who saved it. Row-level security is on with no policy, so only the Worker reaches it, behind the same sign-in as the prospects (`/agency-api` ops `notes_list` and `notes_save`, which checks the kind, the tier and the size).

`SellerShared` (`seller-cloud.js`) is the device's side. The device copy stays the working one, and everything works signed out. Signed in, a story or a correction goes up as it is made (`changed`), and `sync` runs with the prospects' own (when the page opens, on sign-in, each time the Prospects menu opens): it brings down what a colleague added or changed, then sends up what was made here before sharing existed or while signed out. The later save wins. A correction taken back is saved as a null, so it is taken back on every device. `vagency_shared_v1` is the device's ledger (`seen`: the server's stamp of each row as last in step here; `dirty`: changed here and not yet sent), so a change made offline is never overwritten by the older row it replaces. A story kept before sharing has no agency on it; `SellerStory.adopt` gives it the open agency's when its wine is in that catalogue.

Still on the device only: practice results and what a rep has learned (they are one person's), the DNA card's summary or full view, and the rep's own name and contact for the leave-behind.

## Scores and awards

**Switched off for now.** The web search runs only while the `ACCLAIM_SEARCH` Cloudflare variable on the vinterest project is `1` (Carey, 6 Dec 2026: held while testing). Without it the Worker answers `{off:true}`, nothing is searched or stored, records already found are still served, and scores quoted on a product sheet are read as before.

Carey, 6 Dec 2026. `SellerAcclaim` (`seller-acclaim.js`) holds a wine's critics' scores and competition awards from two sources, each line saying which it is. Nothing is ever written by a model from memory.

**The sheet.** There is no scores field on either catalogue; about ten products quote one in the tasting note ("92 Points, Vinous Magazine", "90 Points, IWSC 2019"). `fromSheet` reads those and keeps only a critic or competition on `KNOWN`, so a shop's own "95 points" or a range never counts.

**The web.** While a brief is written (`SellerVinny.write`), each shortlisted wine with no record is looked up once (`findFor`, three at a time, started with the first call so it rarely adds to the wait; a brief never waits more than 15 seconds on it). The Worker's `/agency-api` op `acclaim_find` answers from the shared record when there is one; otherwise it runs one web search (`acclaimSearch`: the prompt written by the Worker from the wine's fields, the basic search tool, two searches at most, `ACCLAIM_MODEL` else `PRICE_MODEL`), and `acclaimClean` keeps a line only when it names a known critic or competition, is for this wine's year, and points at a page the search really returned. The answer is stored in `agency_notes` as kind `acclaim` (migration `0017`), found or not, so no wine is searched twice; a record is good for 180 days. Every device brings the rows down with the prospects' sync (`SellerShared`), so the next rep's brief has them with no call. Only the Worker writes this kind (`notes_save` refuses it). Signed out, nothing is searched. Spirits and beer are not searched.

What a search used (tokens and searches) is kept in the row as `usage` for Vinterest's own costing and never leaves the Worker.

**Where it shows.** "Scores and awards" on a wine card and in a full pitch (`_SAcclaim`): the score, who gave it, Product sheet or Found online, and for one found online "Check the source", the page it came from. In fit 2.0 the best one (an award, or 90 points and up) is a selling-point line. Vinny is given them as a bottle's "Critics and awards" and may quote one exactly as written with its name; he still never states any other.

## Practice

The Practise tab, step 2 on the Brief. Two things, both kept on the device.

**Play the buyer** (`SellerPractice` in `seller-practice.js`, `prompts/seller-buyer.txt`, purpose `seller_buyer` on the quick model: `SELLER_ASK_MODEL`, else Sonnet 5.5). The rep pitches one shortlisted bottle to the prospect's buyer, played by Vinny. The buyer has the list and menu as printed (above `[[cache-above]]`, so a round reads them from the cache after its first call) and pushes back with the objections the brief already wrote for that bottle, or one that follows from their own list. The rep gets `TURNS` (3) replies, then a mark against the brief's own facts (the opening it answers, where it lands, a dish, the objection answered), what worked, what was missing and a line they could have said. The buyer's first line is one of four written openers and costs no call. A buyer's line or a "could have said" that states an amount the prompt never gave is never shown. Only a bottle with a written pitch can be practised, since the marking is against the brief. No voice yet; Teams' voice for the guest at the table would carry over.

**Know the wines** (`SellerLearn`, no Claude call). A lesson and questions for any wine in the catalogue, a new listing or an old one: what it is (`SellerMatch.about`), what it's made from, what it costs them, how to talk about it (`talk`), then up to five questions built from the sheet's own fields: where it's from, what it's made from, what it tastes of, which description is it, what a bottle costs. Every wrong answer is another wine's real answer of the same kind (price aside), a question needs three of them to be asked, and one the wine's own name would answer isn't asked. A wine is learned once every question has been right at least once. This visit's bottles come first, and a learned bottle on the shortlist offers "Now pitch it to the buyer".

There is no "new to the catalogue" list yet, because the catalogue has no dates: when the sync is real, new listings will land there by themselves. Until then "Not learned" is every wine the rep hasn't done.

## A web address

New prospect takes the restaurant's website in place of files (`SellerIntake.web`, the Worker's `POST /agency-fetch`, `handleAgencyFetch`). A competitor has this and it is the fastest way in: Eloise's wine list, menu and cocktails are found in under a second.

- The Worker reads one public page or file per call and nothing else: http(s) on the default port to a named public host (never an IP address, localhost or an internal name), each redirect checked the same way, the site's robots.txt honoured, 1.5MB a page and 12MB a file, twelve seconds, and the caller's origin and rate checked as for `/claude`. It says who it is (`AGENCY_UA`). A page comes back as its title, its visible text line by line and its links; a PDF or picture as the file. Nothing is stored.
- The app finds the three things from the site's links (`sort`: the link's words and its address, a PDF before a page, never brunch, events, reservations or social links), follows one level (the menu page is usually where the wine list's PDF is linked), and brings each back as a file for the reader that uploads use: a PDF cut two pages a call, a page as its text in pieces (`pieces`, a `text` file). A page only counts as a menu when it holds prices (`MIN_PRICES`). A link that says it is both ("Full Wine List" pointing at a drink menu) is read for wine and for cocktails. With no wine list of its own, the wines are read from the drinks list or the menu, and the form says so.
- What it couldn't find it names, and the rep adds that file. The site's title fills in the restaurant's name.

Tried on real sites on 29 Nov 2026, with no reading cost: Eloise, Canoe, Noble Rot and St. John were found in one to four seconds; The Barbary and Alo returned a page with no links to follow, which is what a site built by script in the browser looks like to a plain fetch. Those need the page rendered first. Built 8 Dec 2026, after BlueBlood Steakhouse's menu page came back empty: with `CF_ACCOUNT_ID` and the secret `CF_BROWSER_TOKEN` (a Cloudflare API token with Browser Rendering - Edit) set on the vinterest Pages project, the Worker opens a page that came back with nothing but scripts in Cloudflare's headless browser (`renderPage`, the REST `/browser-rendering/content` endpoint, waiting for the network to settle, pictures and fonts not loaded) and reads what was drawn. It is a fallback only, so an ordinary site never uses browser time; robots.txt is asked first as ever; without the pair, or if the browser fails, the rep is told to print the page to a PDF. Browser time is billed by Cloudflare beyond its free allowance and isn't yet on the Costs tab. Menus posted as pictures inside a page aren't looked for either.

Once the wine list is found and the site gives a name, the app goes straight on to reading; there is nothing to press.
The name is the part of the page's title that is the site's own (`siteName`: "Canoe Restaurant" from "Menus — … |
Canoe Restaurant | Toronto", never "Menus" or "Home"), and the city and province or state are filled from an address
the page prints (`place`). Each file found links to where it came from.

A restaurant's menu page often holds several menus and its drinks. The menu read is told to read food only and to say
which menu each dish sits under (`menu` on a dish). The check screen then lists the menus (`SellerIntake.menus`) with
how many dishes each has, and the rep keeps or leaves out each one; a holiday or group menu starts left out
(`SEASONAL`). The brief is built from the dishes kept (`without`). A file with one menu shows no choice.


BlueBlood (14 Dec 2026): its home page, drawn in the browser, carries no links, so the reader also reads the site's sitemap; "à la carte" no longer matches the skip list's "cart"; a slideshow's numbered dots no longer count as prices; and a drawn page that comes back empty is tried again, by the Worker when Cloudflare's browser is busy and by the app after a pause.

## Spirits and beer

Wine earns the meeting; the rest of a portfolio rides on the relationship (Carey, 29 Nov 2026). Larger agencies carry spirits and beer, spirits carry the best margin, and a competitor built on pairing wine to dishes can't follow there. So this is plainer than the wine matching and makes no call beyond the reading: no fit score and no dish pairing.

**Reading.** The prospect's drinks list is read once more for its spirits and beer (`SellerIntake.read('bar')`, `prompts/seller-read-bar.txt`, the same `seller_read` purpose): each spirit or beer sold on its own, with its category, pour or pack size and price as printed, never a cocktail's ingredient. It is kept on the prospect as `bar: {spirits, beers}` (`SellerIntake.bar`, one entry a name). The form's third box is now "Drinks list", and a website's drinks PDF is read for cocktails and for this. Eloise's, read from its own site on 29 Nov 2026: 84 spirits in 12 categories and 3 beers from an 8-part PDF, 22 seconds, about 35,000 tokens in and 7,000 out on the quick model.

**Where ours fit** (`SellerBar` in `seller-bar.js`). Every spirit in the catalogue gets one of these, the surest first:

- `ours`: already on their bar (`sameBottle`: the same telling words once category and trade words are set aside, so Hine Rare VSOP is theirs and H by Hine VSOP is not), with what they charge for it.
- `missing`: they list nothing in its category ("You list no bourbon among your 84 spirits.").
- `cocktail`: a cocktail on their list is made with its category (only said when the bar hasn't been read).
- `swap`: they pour others in its category; ours is shown beside the three cheapest with how many more.
- `unread`: their bar hasn't been read and no cocktail uses it.

Each carries what a bottle costs them and what a pour does at the market's measure (`spiritPour` on the market: 1oz in Ontario, 25ml in the UK, 1.5oz in the US). The Brief's "Beyond the wine" card draws it; the leave-behind lists up to `LEAVE` (3) with a clear place (missing, or in a cocktail) as rows with no sentences, and the rep can leave them off; Ask Vinny is given their spirits and beer as printed.

**Beer** is read and counted for every prospect (how many, how many on draft, how many breweries when every beer names one) and matched only when the catalogue carries beer, which the first agency's doesn't. With beer in a catalogue the card adds what the list shows (every tap from one brewery, no non-alcoholic beer, no IPA or pale ale).

Not built: a like-for-like swap ranked by price, since we don't know what the restaurant pays for the bottle it pours now, and that margin is the whole argument for a swap; Vinny writing a line for a spirit; spirits in the role-play; beer matched to anything.

### Vinny's line for each spirit

One thing to say to the buyer for every spirit with a place (`SellerBar.write`, `prompts/seller-bar.txt`, purpose `seller_brief`, one call): what the facts allow depends on the place. Already on their bar: say so and name the next bottle from the same house. Nothing like it: what the list has around it and what this adds. Like for like: what this bottle is beside the ones they pour, never that it is better than a brand they list, never what they pay for theirs. The lines are kept in the brief as `spirits: {id: {say, against}}` and held back when the bottle's place or price moves (`lineFor`). `clean` drops a line that talks about the buyer (`ABOUT`, which also catches a sentence opening on They, which the wine brief's rule misses), names a source, states a sale or an amount the facts never gave, runs past `WORDS`, or repeats six words of another line's phrasing once every bottle's name is set aside. The Brief's card shows each line under its bottle with a button for any unwritten, a new prospect has them written after its brief, and the leave-behind carries the line for the spirits it lists.

Eloise, 1 Dec 2026, Opus 5.5: all eight written and none dropped in one call of 21 seconds, about 7,500 tokens in and 2,300 out. Saved in `data/seller-brief-eloise-vinny.json`.

## Stock, food only and long dish lists

From Carey's read of Canoe, 5 Dec 2026.

A listing needs cases behind it. A last case in the warehouse takes 12 points off a fit and can't be a bottle to lead with unless more is on the way; under four cases (six for a glass pour) takes 6. Deep stock earns nothing: supply only counts against until Agency Priority.

A prospect's dishes are food only. A menu read can return the cocktail page as dishes, so `SellerProspect.food` leaves out anything named on the cocktail list, under a drinks heading (spirit forward, spirit free), with two spirits in it or a spirit as its first ingredient. Bar bites stay. A holiday menu read as a section (Christmas Eve, NYE) is left out as a holiday menu is. A set menu's price ("115. per person (three courses)") is the menu's, so it is never shown as a dish's price.

Dish by dish opens on the best three pairings, names the next four, and Show all N dishes opens the rest.

## On the home screen

Agency installs to a phone's home screen (Carey, 10 Dec 2026, to demo it): `seller/manifest.webmanifest` (start and
scope `/agency/`, full screen, black) with its own icon, the Vinterest mark on black with AGENCY in gold
(`seller/icon.svg`, drawn into `seller/icons/` by `npm run agency:icons` after a build; committed, copied by the
build). Opened from the icon it always shows the latest deploy of the address it was added from: the Worker serves
the page, manifest and version under `/agency/` with `no-store`, so a fresh open loads what is live, and the bundle,
named by its hash (`seller.js?v=`), as immutable, so it downloads once per build (sent no-store it was 2.3MB on every
open and the app crawled); and an app left open in
the background checks `/agency/version.json` (the bundle's hash, written by `buildSeller`) each time it comes back on
screen and reloads when a newer build is out. It never reloads while something runs in the tab (`SellerWork.jobs()`: a
prospect being built, a reading finished, a brief written); it checks again the next time. Added from
`vinterest.pages.dev/agency/` it is `main`; added from a branch's preview it follows that branch.

## On a phone

The fit score is a button on a phone. A tap on it, on Meeting or on a Shortlist summary, opens How it scores under the bottle's name (the six weighed parts for a prospect a rep loaded, the plain ledger for the sample) and a second tap closes it, so the working is one tap from the number on any prospect.


A rep on a phone is minutes from the meeting, so under 768px Agency is four screens and no more (`SELLER_PHONE` in
`seller-app.jsx`):

- **Meeting** (`SellerMeeting` in `seller-extra.jsx`), where the phone opens: their list in three lines, the first five
  openings, then each shortlisted bottle as a card with what it costs them, where it lands, the one thing to say and
  what to pour it with. It is the cheat sheet's content as cards. "Full pitch" opens that bottle on the Shortlist.
- **Shortlist**: every bottle a summary, the full pitch a tap away with each paragraph's label over it. Take off, put
  back and add still work.
- **Practise** and **After** (the visit's outcome), as on a computer.

The header is one row (the logo, the prospect's name as the Prospects menu, Ask Vinny) over four equal tabs, about 100px
against 150 before, and Ask Vinny no longer floats over the page. Pills wrap and take a thumb's height, as does every
button. The foot of each screen says the full brief, the catalogue, what to bring, the leave-behind and the account are
on a larger screen; a link that asks for one of those tabs lands on Meeting. `tests/seller.spec.js` ("on a phone")
fails if anything runs off the side, a button is under 36px high or the header grows.

On Meeting the openings are sorted by the fit of the best bottle we have for each, with that score beside the title.
Tapping one opens its part of the brief in place: the line to say about it, what their list has there today, and up to
three bottles we'd bring, each opening its full pitch (if it's on the shortlist) or its wine card. Five show, with
"Show all N".

## Podglass

The brief to listen to (`SellerPod` in `seller-podglass.js`, the phone only): a rep hears the key points of each pitch
on the way to the meeting. A bottle's running order is what it is, the opening it answers, the one thing to say, why it
sells, how it shows at the table, the numbers, its best dish, the first thing a buyer says back, and the one thing to
say once more. Every sentence is the brief's own or the engine's own line; Podglass adds only a spoken label and the
figures, so only a bottle with a written pitch can be played. A bottle runs about two minutes.

Meeting has "Play all" for the written shortlist in order, and each bottle's card has Listen. The player
(`SellerPodBar`) sits at the foot of all four phone screens while something is queued: which bottle and part, a mark
per part, back, pause, next and close, and a tap on the title shows the words being said.

It is spoken by the Worker's `/tts` (the same voice route as Teams, one line a call so each is cached and can be
skipped, the next line fetched while this one plays), else the phone's own voice. Each line is under the route's
600-character limit. Podglass asks as `for: "agency"`, and the Worker then uses the `AGENCY_TTS_MODEL` Cloudflare
variable when it's set (else `ELEVENLABS_MODEL`, as Teams does), so its narration can run on a cheaper ElevenLabs
model without changing the guest's voice in Teams; the answer's `x-tts-model` header says which spoke. Not built: playing on with the screen locked (a browser may stop between clips), and a single
downloadable file.


## Fit 2.0 (from 5 Dec 2026)

Martin's criteria (5 Dec 2026): the restaurant's existing list drives the pitch, not its gaps. Vinny first establishes the
restaurant's DNA from its producers, appellations, price points, styles, exclusivity, sophistication and menu, and that says
what it is likely to buy. His weighting, to be hand-set until outcomes can fit it: list alignment 30%, price and
profitability 25%, placement or replacement 20% (gaps, swaps, glass substitutions, trade-ups, growing existing business; never
ruled out for carrying the style already), style and food 10%, exclusivity and retail availability 10% (adjustable,
different for spirits), selling attributes 5%. Weights shift with the kind of restaurant. A separate Agency Priority score
(stock, brand priorities, profitability, incentives, the rep's own picks) is 15% of the recommendation against 85% fit,
above a minimum fit. Selling objectives: pitch one wine, find a glass replacement, grow existing business, target a
competitor's placement, agency incentives. The score stays explainable and the same every time: Vinny reads and judges
once, the engine does the arithmetic.

Built in steps so Martin can check each:

1. **The restaurant's DNA** (built). `SellerDNA` in `seller-dna.js`, the card on the Brief. `read()` is counted from the list
   and menu with no call. The kind of restaurant is an index from the median bottle against the median main, the list's
   size, the share of dated wines eight or more years old, the share by the glass and how far the top of the list runs
   above its middle; the rep's pick overrides it, and so does Vinny's read. Vinny's read is one call (`seller_dna`) kept
   with the prospect. No score moves.
   The card opens as a summary (the kind of place, one sentence, six figures with their ranges, the colour mix, the top
   countries, regions and grapes, the houses they go deep with, and yes and no labels each with a few words of why) with the full read one tap away; the choice is kept on the device. A phone has a shorter summary of its own (one line a fact, the top two colours, countries and grapes, yes and no as pills with no reasons) and always opens on it. In the full read Vinny's paragraphs are "The longer read", closed until tapped, under his one sentence and the yes and no labels: everything shown must be easy to take in and act on at a glance.
2. **The six components** (built). `SellerFit` in `seller-fit.js` scores a bottle for a prospect a rep loaded
   (`SellerMatch.v2()`; the sample and the website's demo keep the earlier `fit1` until step 4, since their written briefs
   are pinned to its figures). Each component earns up to its weight and the six add to 100; the weights follow the kind
   of restaurant (`WEIGHTS`: Martin's 30/25/20/10/10/5 for contemporary, price heavier for casual, alignment and
   exclusivity heavier for fine dining).
   - List alignment: wines on their list from the same country, region and lead grape (against their most common), a house
     already on the list, and the producer's positioning against the kind of restaurant.
   - Price and profit: where it lands in that colour's prices (the middle half scores in full, above nine in ten of their
     bottles hardly at all), whether its glass sits inside the glasses they pour, and what a bottle earns them against
     their middle bottle.
   - Placement: the best of an opening it answers, a swap (the same grape and place within a quarter of the price), a glass
     swap (one of their pours of the same kind and style, at their price or under), a step up from a house wine, or more of
     a house they list; anything else is an addition. A second reason adds a little. Carrying the style already never
     counts against a bottle, so "Doubles up", "already listed" and "Crowded price" are gone.
   - Style and food: the dishes it would be poured with, eight for full marks.
   - Exclusivity: not on the shop shelves in full, limited releases half, the retail general list a tenth; a market with
     no retail list to check gives a middling mark.
   - Selling points: certifications, a story and the producer's own tasting note on the sheet.
   Supply only ever counts against and sits outside the six until Agency Priority takes it. Only a wine that can be
   poured by the glass leads, as before. Worth showing starts at 62 in this scoring (`SHOW2`), since most bottles that fit
   the prices earn a middling mark. The ledger on a bottle shows the six as rows (earned out of weight, a bar, the
   strongest line), each opening to its lines on a tap.
   Producer positioning is `SellerPosition`: five steps beside the five kinds of restaurant (big brand, everyday, estate,
   premium, icon). The agency's correction comes first (on the wine card, kept on the device per agency until agencies
   have accounts, applying to every wine from that producer), then the classification written once in
   `data/seller-positions.json` (about 140 houses across both catalogues, an estimate), then the middle price of the
   producer's wines against the market's cuts (`position` in `SellerMarket`). The website's bundle swaps that file for an
   empty one, so no real producer list is public.
   Still open in this step for Martin to check: the weights by kind, the positions file, and whether a vermouth belongs
   beside dessert (it no longer answers the Port or sweet-pour openings).
3. **Agency Priority and the aim of the visit** (built, 6 Dec 2026; `seller-priority.js`). Neither moves a fit score:
   they put the shortlist in order, among bottles that already fit (the shortlist's own minimum).
   - `SellerPriority` is a wine's priority out of 100: brand priority 30 (every wine from that producer), on incentive
     25, strong margin for us 15, the rep's own pick 15, and stock to move 15 (cases in the warehouse, full at 20). The
     first four are switches on a wine card, since Agency holds none of them; stock is counted. Brand priorities,
     incentives and margins are shared with colleagues when signed in (`agency_notes` kind `priority`, migration
     `0018`: `b:<producer>` true, `w:<wine id>` `{incentive, margin}`); a rep's picks stay on their device.
   - The order is 85% fit and 15% priority (`SHARE`).
   - `SellerAim` is what the visit is for, chosen per prospect on the Brief and the Shortlist (`note('aim')`, each
     agency's own): Best fit; A glass pour (a glass swap +15, a possible pour +10); Grow what they buy (a house they
     buy from us +15, a house on their list +10); Our priorities (priority counts 40%); One wine (the rep's choice from
     a wine card, else the top bottle, with two in reserve).
   - A shortlisted bottle carries tags for why it is where it is (Brand priority, On incentive, A glass swap). None of
     it is on the leave-behind.
   - The supply penalties stay in the fit as they were, so a last case still can't lead.
   Still open for Martin: the five weights, the 15% and 40% shares, the bonuses, and whether profitability should be a
   figure from the agency's own costs once a catalogue feed carries them. Vinny's words follow the aim (`SellerVinny._aim`,
   `prompts/seller-brief.txt`): each call is told what the visit is for and which of its bottles that bears on, below
   the cache mark so the cached part never changes. A glass pour: a marked bottle's one thing to say and its price
   paragraph lead with the glass. Grow what they buy: a marked bottle starts from the wine of that house already on
   the list. One wine: the marked bottle's line is the ask, its objections the ways the buyer says no, and the reserve
   never mentions it. Our priorities changes the order only, so its words are best fit's, and the prompt forbids
   saying the aim, an incentive or a priority to the buyer. A brief keeps the aim it was written for (`aim`); when the
   visit's aim is another, the pitches still show (the figures haven't moved) and the aim card says so with "Rewrite
   for this visit" (`SellerVinny.stale`, `seller-aim-stale`). That rewrite is narrow (`write({aim:true})`,
   `touched`): only the list pieces (the one thing to say, why it sells, the price, the objections) of the bottles the
   old aim or the new one marks, plus any bottle the aim brought in; the openings, the wine, at the table and the dish
   lines are kept, and an aim that marks nothing costs no call. Measured on Eloise, 6 Dec 2026, after the two-writer
   split: 9 calls, about $0.57 for seven bottles ($0.45 on Opus 5.5 for the list pieces, $0.12 on Sonnet 5.5 for the
   wine and food pieces). About three quarters of the Opus output is its thinking at medium effort, not the words
   kept; the dish lines cost about a cent, and are now written for a bottle's best `DISH_MAX` (5) dishes only. A bottle whose one thing to say the checks leave out is asked for that line alone again, once, told why the first
   failed (`pieces: 'say'`, `report.retried`): a low-effort run of Eloise lost a whole pitch to six repeated words. Reset the brief (`SellerVinny.reset`, `seller-writer-reset` on
   the Brief's writer line, two taps) clears every pitch, opening line and spirit line Vinny wrote for the open
   restaurant and this agency, on the device and in the shared space, so it can be written fresh after the engine
   or the prompt has changed; the figures, the shortlist's changes, the DNA and the visit's outcome stay.
4. Rewrite the Eloise and website-demo briefs, retake the site's pictures; by-the-glass-first folds into 2.

Not possible from what Agency holds: targeting a competitor's placement (who supplies each wine on a list), seasonal
placements (no dates), points and awards (no checked source).

## Vinny's notices

Carey, 5 Dec 2026: when the pitches are written, a list is imported, or anything else the rep had to wait for
finishes, Vinny says so in a message that pops up, then goes by itself or is dismissed.

`SellerNotice` (`seller-notice.js`) holds them in memory for the visit and owns every word. Each process calls it
when it ends, so it doesn't matter which screen started the work or where the rep has gone since:

| Process | Says |
| --- | --- |
| The lists read (`SellerIntakeScreen`'s read) | how many wines, by the glass, dishes and cocktails, and any part that failed |
| A prospect built (`SellerIntake.build`) | it's read and scored, and the pitches are being written |
| The pitches (`SellerVinny.write`) | how many bottles are written and any still to write, with a link to the Shortlist |
| The spirits' lines (`SellerBar.write`) | how many are written |
| The restaurant's DNA (`SellerDNA.write`) | the read is ready |
| A wine's story (`SellerStory.write`) | the story is written |
| A market's catalogue on a switch (`SellerAgency.ensure`) | which market and how many listings |

A failure is said in the error's own words, in amber, and stays longer. `SellerNotices` (`seller-screens.jsx`) draws
up to three at once: bottom right above Ask Vinny on a computer, down from the top on a phone, over the intake form
and the account screen too. A notice goes after 9 seconds (14 for a failure), a pointer or a finger on it keeps it
up, and its × dismisses it. The last few are at the head of the Ask Vinny chat until Clear. Nothing is written to
the device, and no notice says what a call cost.

Not done: a notice when the rep is on another browser tab or the phone is locked (that needs push), and one for a
prospect another person added to the shared space.

## A region that is only a country's name

Carey, 5 Dec 2026, on Canoe: the Brief said "French list, no red from France" and "no white from France" for a list
with plenty of both. The region opening compares the regions on their list with the regions in the catalogue, and a
catalogue wine sold as a Vin de France has "France" as its region (Charton Hobbs's Ontario cut has nine, with Italy,
Spain and Portugal the same way, and "Sud-Est"). `SellerMatch.vague(region, country)` now leaves those out: a region
that is the country's own name, any Old World country's name, or a catch-all (`VAGUE`: Sud-Est, South Eastern
Australia, Vin de France and the like) is never a region a list can be missing. Those bottles still score on price,
by the glass and the dishes they suit.

## The story behind a fit's story line

Carey, 5 Dec 2026: "+2 A story on the sheet: the house and how it is made. Where is the story?" The selling-points
part gave points for a product sheet that has something to tell and never showed it. The line now names what there
is ("A story to tell: the house and how it is made") and carries the words (`more` on the line, from `i.house`,
`notes.made` and `notes.vines`), which How it scores opens under Read it. A house field under `STORY_MIN` (40)
characters is a producer's name, not a story, and earns nothing.

The same day: "just show the story, don't make me click on it, it should also be part of the brief, in its own
section, when available." So there is no Read it: the words sit under the line in How it scores, and every bottle's
pitch has The story as its own section after The pitch (`SellerMatch.story(i)`, `seller-sheet-story`), in the sheet's
own words and in full, only when the sheet has one. Vinny's facts for a bottle now include the house as well as how
it's made and the vineyard, so a pitch written from here on can draw on it.

What else the sheets hold, as of that day (Charton Hobbs Ontario, 271 listings / Authentic, 110):

| Field | Filled | Used today | Could do |
| --- | --- | --- | --- |
| Producer's food and serving note | 82 / 67 | Vinny's facts, the wine card | show the producer's own pairing beside Dish by dish |
| Measured sugar, acidity, pH | 26, 6, 6 / 50, 31, 31 | shown on the wine card only | ground the style figures (ours are estimates), which feeds pairing and fit |
| Ageing potential | 34 / 30 | Vinny's facts, lessons | a "drink from, hold until" line in the pitch |
| Serving temperature | 21 / 54 | the wine card | on the cheat sheet and What to bring, beside Chill |
| Designation (classification) | 140 / 79 | the wine card | a selling point where it is a real classification |
| The house's logo | 224 / 93 | nowhere | the wine card and the leave-behind |
| Certifications | 16 / 10 | fit and Vinny | nothing more |
| Vintage | 27 / 16 | everywhere | mostly missing from the sheets themselves |

## What the sheets hold, put to use

Carey, 5 Dec 2026, on the table above: "build all of them."

- **The producer's pairing.** A pitch has The producer pours it with (`SellerMatch.producerFood`, the sheet's food
  note, two sentences) just above Dish by dish, so the rep has the producer's word beside ours.
- **Measured sugar and pH** (`SellerMeasure` in `seller-match.js`). A wine's style figures are our estimate. Where
  the sheet gives sugar in g/L, sweetness follows it outright (dry to 5 g/L, 12 for a sparkling wine; off-dry to 12;
  then 45 and 120). Where it gives pH, acidity moves one step at most towards what the pH implies, since a lab figure
  isn't how a wine tastes. Total acidity is left out: producers report it as tartaric or as sulphuric acid and the
  sheet doesn't say which. The item carries `measured` and `estimated`, and the wine card's taste profile says which
  traits were measured. This moves pairings and scores, so it applies where fit 2.0 does (a prospect a rep loaded);
  the sample and the website's demo keep the estimates their briefs were written against until those are rewritten.
- **Ageing and serving.** `SellerMatch.keep(i)` puts the sheet's ageing note in a few words ("Drink now, or keep 6
  years from the vintage", "Keeps 2 to 3 years") and `serve(i)` joins it with the temperature. It is Serving and
  keeping in the pitch, a line under the bottle on the cheat sheet and a line on the phone's Meeting card. What to
  bring already showed the temperature.
- **Classification.** `SellerMatch.classed(i)` reads the designation by its country (`CLASS_BY`), since the same
  letters mean different things: France's AOC/AOP, Italy's DOCG, Spain's DOCa (Rioja and Priorat, whatever the sheet
  prints), Portugal's DOC, a Greek or UK PDO and Canada's VQA are the country's highest classification; Italy's DOC
  and Spain's DO are protected appellations one step under it and earn a little less. An IGP, IGT, Vin de France, a
  US AVA, a Chilean DO or a table wine only says where the grapes grew and earns nothing; nothing is ever counted
  against a wine for its designation (plenty of serious wines are IGT). The line says what the tier is ("AOC
  Champagne: France's highest classification"), never what the wine isn't (Carey, 6 Dec 2026). It is a line in a
  fit's selling points (fit 2.0 only).
- **The step above the appellation.** `SellerMatch.step(i)` reads the wine's name and appellation for a word the
  country's law defines (`STEP_BY`), only on a wine `classed` already counts: in France a Cru Classé or Grand Cru
  (+2) and a Premier Cru (+1); in Italy Gran Selezione (+2), Classico, Superiore and Riserva (+1); in Spain Gran
  Reserva (+2) and Reserva (+1); in Portugal Grande Reserva (+2) and Reserva (+1); in Greece Grande Reserve (+2) and
  Reserve (+1). It is its own line under the classification, saying what the word means ("Riserva:
  aged longer than the appellation asks, by law"). "Réserve" in France, "Reserva" in Chile or Argentina and
  "Reserve" anywhere else are the producer's own word and earn nothing.
- **The producer's logo** (`houseLogo`) is on the wine card's paper head and over each bottle's name on the
  leave-behind, hidden if the picture doesn't load or is the same file as the bottle shot. Not checked by eye: the
  agency's image host can't be reached from the build environment.

## Beverage Program Profile (proposed, 8 Dec 2026)

Martin's note of 8 December: classify how a restaurant's beverage program buys, not what kind of restaurant it is. Five
profiles replace the five kinds: Value & Volume Driven, Consumer Driven (Consumer Led from 14 Dec 2026), Balanced & Curated, Quality & Discovery Driven,
Prestige & Exclusivity Driven. A restaurant can sit between two, and by the glass, the list and a reserve list can each
sit somewhere different with their own weights. Carey's design: one horizontal bar, copper to gold, the five named from
left to right and a marker where the restaurant sits, never red to green, since no profile is worse than another.

The profiles and the two fits below are built; the rest of the proposal isn't. The proposal, with how a buyer buys and where that goes across Agency, is on the internal page
(`site/teams/_internal-buying.html`), where Martin answers its six questions; his answers are rows of `agency_feedback`
under tab `release-notes` with targets `b-ask li 1` to `b-ask li 6`.

## Two fits: the bottle list and by the glass (8 Dec 2026)

From Martin's "BTG – Buying Strategy, Profiles & Fit Scoring". Carey: the glass program doesn't sit on the bottle
list's bar, so the two are scored and drawn apart. Fit 2.0 prospects only (`SellerMatch.v2()`).

- **Profiles.** `SellerDNA.KINDS` keeps its ids and takes Martin's names (Value & Volume Driven, Consumer Driven (Consumer Led from 14 Dec 2026),
  Balanced & Curated, Quality & Discovery Driven, Prestige & Exclusivity Driven). `SellerDNA.profile()` places the
  bottle list between two (`at`, `mix`) and `SellerFit.weights()` blends the two weight rows by that mix.
- **Glass strategies.** `SellerDNA.BTG`: value, familiar, balanced, discovery, premium. `SellerDNA.btg()` reads shares
  of each from the pours alone (`pours()`, each with a `purpose`: house, core, discovery, premium, sparkling), a
  hand-set formula; the rep's pick (`setBtg`, `note('btg')`) replaces it. `SellerFit.btgWeights()` blends
  `BTG_WEIGHTS` (Martin's five rows, eight parts adding to 100) by those shares.
- **Two scores.** `fit(i)` returns `list` (the six-part bottle score, with no glass points in it) and `btg`
  (`score`, eight `parts`, `minus`, `replaces`, `sums`), and `score` is the better of the two with `by` saying which.
  A sweet or fortified wine, or a size other than 750ml, has no glass fit. A pour of the same kind already on their
  list is what ours would replace and never a penalty (`REPLACE`, `POUR_NEW`).
- **The glass maths.** `btg.sums`: cost, glass price, glasses per bottle (`SellerMarket.get().glass`: five 5oz, four
  175ml in the UK), gross profit per glass and per bottle, margin. Estimates, and labelled so.
- **Screens.** `_SScore` shows List and Glass tiles; `_SProfiles` on the DNA card draws the bottle list as a lit point
  on a copper-to-gold range and the glass program as five nodes sized by share; How it scores has a block for each fit
  and `_SGlassSums`. Under the aim A glass pour the shortlist ranks by the glass score.

Not built: data confidence as a fourth measurement, Vinny's DNA read choosing the glass strategy, pitches written
from the glass fit, seasonal, tasting-menu and preservation purposes, and the website's pictures (still the old labels).


**What the categories mean.** Under the two profiles, "What these mean" (closed until tapped) gives every bottle list
profile, glass strategy and pour purpose a sentence a rep can say, marks the one this restaurant has, and says how each
is worked out: the bottle list from a 0 to 100 figure over the middle bottle against the middle main, list length, aged
wines, glass share and how far the top runs (cuts at 15, 30, 50 and 70), the glass program as shares from its pours.
The text is fixed in `SellerDNA` (`MEANS`, `BTG_MEANS`, `PURPOSE_MEANS`, `HOW_LIST`, `HOW_GLASS`), and Ask Vinny is
given it as Agency terms with this restaurant's own reading and figures (`SellerDNA.explain()`), so "what does Balanced
& Curated mean?" and "why is this list that?" get the same answer the screen gives.

## A reading that stopped short

Ki (8 Dec 2026) came in with 272 wines, 79 dishes and 9 cocktails read from its files, and then looked as if its menu had never been picked up. The files were read in full. What failed was our own reading of them straight after: 7 calls for the wines' styles and 9 for the dishes' pours went out together, on top of the calls that had just read a long list, and the Worker's limit of 40 calls in five minutes refused most of them. A refused call was dropped without a word, so the prospect was kept with a style for 80 of its wines and a pour for none of its dishes.

Now `SellerProspect.analyse` sends three calls at a time, tries a failed one again (waiting half a minute, then longer, when the refusal was the limit), and records what still failed in `analysis.unread`. The Brief and the phone's Meeting show "The reading of this list and menu stopped short" with the counts and Finish the reading, which reads only what was left and keeps the rest. A prospect read before this has no `unread`, so there every wine with no style and dish with no pour counts, which is how Ki is put right: open it and press the button.

## Their lists

BlueBlood Steakhouse (8 Dec 2026) came in with 956 wines and no dishes or cocktails. The reader read the wine list first, about 25 calls or more for a list that long, and when the menu's turn came the Worker's limit of 40 calls in five minutes refused its parts. The reader gave up on a refused part at once, so the menu read as nothing; the check screen listed the failed parts, and the prospect could still be built.

Three changes. The reader waits out the limit (30 seconds, then 75, up to four times a part) and tries again. A prospect keeps what each file yielded (`source.read`: parts, rows, each failed part and why), never the files themselves. And every prospect has a Their lists tab: the wine list with search and a filter by kind, the menu by menu and section, cocktails, spirits and beer, each exactly as read, with a line where a file lost parts. On a prospect a rep loaded, each list has "Add their menu" or "Add more of their wine list": the new rows join what is there, a row read twice only fills what the first reading lacked, and only the new wines and dishes are read for style and pours. The sample's lists are fixed. The tab is on larger screens only for now.

A prospect read before this has no record of what its files yielded, so the tab can show what is there but can't say whether pages were lost.

## Costs per prospect

Vinterest's own ledger of what each prospect has cost to run, for internal testing (Carey, 8 Dec 2026). It is never for a
customer: the Costs tab shows only to someone signed in to the shared space, and setting the Cloudflare variable
`AGENCY_COSTS` to `0` on the vinterest project takes it away for everyone (the Worker stops serving cost rows and a
search's usage). Set that before an agency's own people can sign in. Recording carries on either way, so the rows can
still be read in Supabase.

What is counted, each booked to the prospect it was for (`SellerCosts` in `seller-costs.js`):

- every Claude call Agency makes, by purpose and by the model that answered, with its tokens in, from cache and out
  (reading the lists, styles and pours, both brief writers, the DNA, Ask Vinny, Play the buyer, Vinny's background);
- each line Podglass has the cloud voice say, in characters, at $0.04 per 1,000, what Vinterest pays (a clip the server already
  had cost nothing, so this is the most it can be);
- each web search for scores and awards, its tokens plus an assumed $0.01 a search;
- pages fetched from a restaurant's site, counted and free.

A list read for a prospect that doesn't exist yet waits as "Lists read, prospect not built yet" and becomes the
prospect's when it is kept. Claude calls are priced at `TeamCosts.PRICES`, the same table the Teams console uses.

The ledger is on the device and, signed in, in `agency_notes` as kind `cost` (migration `0020`): one row per prospect and
device, so no two devices write one row and a prospect's cost is the sum of its rows, with who spent it. Counting began
when this shipped; nothing before it was recorded, so BlueBlood's and Ki's first readings aren't in it.

### A menu on a page called Dine

Langdon Hall (8 Dec 2026) came in with its wine list and no menu: its menus are printed on one page linked as "DINE"
(`/dine`), and "dine" wasn't one of the words that mark a link as a menu (`SellerIntake.WORDS`), so the page was never
opened. "Dine" and "restaurant" are now menu words. The Worker's page reader also keeps the words of a second link to a
page it has already listed (a "Menus" link to a part of the Dine page), since the words are how a page is told apart.

### A list that is a web page

A menu is often a page, not a file (Langdon Hall's, 8 Dec 2026), so everywhere a list can be added by file it can be
added by the address of its page (`SellerIntake.fromWeb`: the page as its text, or the PDF or picture the address is;
the rep chose it, so it's read whatever its prices, and a page with nothing on it is said to be empty): each box of the
New prospect form, each list on Their lists, and the check screen, where a menu or cocktail list that didn't come in
is added before the prospect is built (`seller-intake-more`) and read alone; the wine list isn't read again.

## By the glass follows their pours

Martin, 8 Dec 2026: by the glass leads with the lower-priced wines, because that is where the volume is, and their
current pours are the guide to where a glass of ours can land. So the glass fit's price line is scored on where our
glass sits in their own range for that kind of wine (their pours of any kind where they pour fewer than two of it):
best at the low end, less the higher it sits. A glass may not go past their most expensive pour (`GLASS_STRETCH` is 1 since Martin's note of 18 Dec 2026; it was 15%): above that the bottle has no glass fit at all, How it scores says why ("it would be about $100 a glass,
and their most expensive pour is $30"), and it stands on its list fit. A glass in the top quarter of their range, or in the
stretch, is never the pour to lead with. Sweet and fortified pours, sold by the small glass, are left out of this.

## A long list

Building a prospect is a call per 40 wines and per 9 dishes, three at a time, under the Worker's limit of 40 calls in
five minutes, so a 1,900-wine list takes about eleven minutes where a short one takes under one. The building line
says how long from what was read (`SellerIntake.eta`) and how many parts are done. Over about a minute it offers
"Carry on, Vinny will tell me": the screen closes on the prospect that was open, the build carries on in the tab (it
stops if the tab is closed), and Vinny's notice opens the new prospect and starts its brief when it is ready.

## Pairing from the dish (8 Dec 2026)

Carey asked how confident we are in the food pairings and how they could get better without the team's input. Four
things, all on for a prospect a rep loaded (`SellerMatch.v2()`); the sample and the website's demo keep the earlier
pairing until their briefs are rewritten.

- Rules from the dish, not only the restaurant's own picks (`SellerPair` in `seller-pair.js`). A dish is read from its
  name, description and main ingredient into a family (oyster, raw fish, shellfish, oily fish, beef, lamb, game, pork,
  poultry, cheese, dessert and so on) and features (charred, braised, fried, creamy, sharp, umami, spicy, salty). A
  wine is set against it on weight, tannin, colour, acidity, sweetness and bubbles, with the classic clashes ruled out
  (tannin with raw fish or with miso, a sweet wine with a savoury main, a dessert sweeter than the wine). A pair scores
  out of 100 from `BASE` (60), passes at `PASS` (55) and is capped at 30 by any clash. A lean cut (a filet) takes a
  red of good acidity a step lighter, so Pinot Noir reaches it.
- Evidence from what we already hold: the grape's checked food line in `data/knowledge.json` and the producer's own
  food note on the sheet, each worth a few points where it names the dish's family (`SellerPair.evidence`).
- A textbook test set (`tests/fixtures/pairing-gold.json`): 22 archetype wines, 22 dishes, 53 classic pairs that must
  pass, 34 clashes that must fail and 10 orderings (the better wine scores higher). A change to the rules has to keep
  all of it right.
- Vinny as a second opinion (`SellerPairCheck`, purpose `seller_pairing`, `prompts/seller-pairing.txt`): while a brief
  is written, the pairs Vinny will write dish lines for go to a head sommelier in batches (`PER` 8 a call, `BATCH` 48
  at most), who calls each good, fair, poor or a clash with a reason. A pair he calls poor or a clash is neither shown
  nor written for (`HIDE`); the verdicts are kept with the prospect (`note('pairs')`) so no pair is asked twice.

A dish counts towards a fit by how good the pair is: nothing at `SellerFit.PAIR_FROM` (70), in full at `PAIR_FULL`
(95), for both the list fit and the glass fit. Counting every dish that passed in full lifted most of Eloise's list to
Worth showing (leads 26 of 65 against 15 before); weighted, it is 10.

How confident to be: the rules are a sommelier's rules of thumb, the test set is textbook, and Vinny's verdict is a
model's. None of it has been checked against a sommelier reading a real menu. That is the next measure.

Each dish in a pitch's Dish by dish shows how sure we are of the pair (Carey, 9 Dec 2026; `_SPairScore` in
`seller-screens.jsx`, `seller-pair-score`): the rules' score out of 100 in the fit score's colours, a band for it
(`_S_PAIR_BANDS`: 55 Works, 70 Strong, 85 Classic), Vinny's verdict with his reason once he has read the pair (else "Not
yet checked by Vinny"), and the rules' best two reasons for and one against (`pitch` carries `pair`, `pairFor`,
`pairAgainst`). The names under "Also suits" carry their score in brackets. The sample and the website's demo use the
earlier pairing, which has no score, and show none. On Eloise run as a loaded prospect the scores spread from 55 to 100
(most between 70 and 85), so the figure tells pairs apart.

## Reading a wine by its label (10 Dec 2026)

Carey caught The Barbary told it had no Chablis while it listed four, printed under Burgundy. Everything that decides what a list has now reads the wine as the trade does (`SellerMatch.shape`):

- **The label beats the heading.** A name that is a region in the wine's own country is where it's from (Chablis, Morgon); a Champagne house with no region printed is Champagne (`HOUSES`, the guide's classic producers).
- **Protected names belong to their country** (`_from`): Gallo's Chablis, Korbel's California Champagne and an Australian Tawny are not Chablis, Champagne or Port; a region from the guide in another country is not the wine's region.
- **Sparkling rosé is sparkling.** Pinot Grigio is the Italian style (an Alsace Pinot Gris doesn't fill that gap). Port is never Sherry, Madeira, Moscatel or vermouth; a Fino or vermouth is never a dessert pour.
- **White Burgundy is not Chablis**, and a generic white Burgundy whose grape was only guessed has none (it may be Pinot Blanc). A list with three or more white Burgundies and no Chablis is a stronger Chablis opening (`CHABLIS_DEEP`).
- **Spellings:** St. and Ste. are Saint and Sainte (`Regions._norm`, shared with the consumer app); local grape names group with their variety (`WineDNA.GRAPE_SYNONYMS`: Viura is Macabeo, Rolle is Vermentino, Kékfrankos is Blaufränkisch and so on).

### One grape, two wines

Grouping keeps one name per grape (`WineDNA.grape`), but what a rep reads names a bottle as it is sold
(`SellerMatch.said`, a shape's `said`): an Alsace, Loire, Oregon or German bottle is Pinot Gris, an Italian one or one
labelled Grigio is Pinot Grigio, the label's own word first. The fit's list alignment counts by that name and the
bottle's colour (`SellerFit.stats().gs`), so The Barbary's three white Pinot Gris and one orange Friulian Grigio read as
"3 Pinot Gris on their list: the same grape in a richer style" beside "No Pinot Grigio on the list", never "5 wines
led by Pinot Grigio" (Carey, 10 Dec 2026). A wine guests ask for by name whose list has it only in another colour says
the colour in its title: "No red Rioja on the list" for a list with only a white one.

Where a finding has a catch a buyer would raise, it carries a note (Carey, 10 Dec 2026: "include them as a note around
any recommendations or findings"): an opening's `note` (`SellerMatch._callNote`: the same grape in another style, the
name in another colour, white Burgundies that aren't Chablis) and a fit line's `note` (the alignment line when their
bottles are the grape in another style), drawn as "Note" under it on the Brief, the phone's Meeting and How it scores
(`_SNote`). A new opening or check asks what the buyer might say back and writes that as its note. Notes are for the
rep: never on the leave-behind.

### The place table

The consumer guide holds about 60 regions, each with a map pin, places and label terms, so it stays the size Learn needs. Agency reads `data/wine-places.json` beside it: 264 places (217 regions and 47 wide areas) across 27 countries, each with its country and the spellings lists and product sheets use (`SellerMatch.places`, `place`). Spain is at DO level, as the guide is (Bierzo, Toro, Montsant, Manchuela); France adds South West France, Jura, Savoie and Corsica; Italy adds Umbria, Marche, Sardinia, Lombardy and the other regions; Chile, Australia, South Africa, the US and Canada add their valleys and GIs. An area that is a state, a zone or a whole country (South Australia, Valle Central, Castilla-La Mancha, California, Delle Venezie) is marked `wide`: it's treated as vague and never makes a region opening. A real place anywhere on the wine beats a wide one ("Nemea" in the name over "Peloponnese"); a catalogue appellation that is a known place is never lifted to the sheet's broader region. `OWN` lists appellations the guide folds into a neighbour for its map that a buyer lists apart (Montsant, Eden Valley).

On 10 Dec 2026 every wine in the three catalogues resolved to a guide region, a table region or a known wide area, and `tests/seller.spec.js` fails if one doesn't. A new catalogue's unplaced wines go into the table, not into code: `npm run seller:places` (`scripts/seller-places.mjs`, no network) reports, for each catalogue and each prospect list in the build, what the guide places, what the table places, what is only a wide area, what nothing places, where the two disagree, and grape names no synonym covers. Run it whenever an agency, market or prospect list comes in. With `SUPABASE_URL` and `SUPABASE_FEEDS_KEY` it also reads every prospect in the shared space (`agency_prospects`); the Agency places workflow (`.github/workflows/agency-places.yml`, on demand or a `claude/` commit with `[agency-places]`) runs it that way and posts the report on the commit. The table's `in` names the region a place sits inside (Napa Valley in California), so a list with a Napa red has a California red.
