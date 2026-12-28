# Ginterest

A fifth app in this repo, beside the consumer app, Teams, Agency and Store: a companion for gin drinkers. Built to
`dist/gin/` and served at `/gin/`. First cut 20 Dec 2026; second round (Carey's feedback) 21 Dec 2026.

The name people see and the name in code are the same: files `gin-*`, modules `Gin*`, purposes `gin_*`.

## The tabs

- **Home.** A shelf of five bottles with a hand that reaches in, lifts one out and sets another in its place. Until
  the drinker owns five gins it shows five well-known ones and swaps in others from the catalogue; with exactly five
  it shows theirs, still; with more than five it shows five of theirs and swaps in the rest. Then a card for each tab:
  a GinDNA summary (opens GinDNA), Discover (some to try, some to buy), Learn (level, next quiz, reads picked for
  them) and the shelf (what they have, what they could be missing).
- **Discover.** Finding gins. Search by name, botanical or country; filter by flavour (with its drawing) and style.
  Otherwise: gins like one they love (picked from their shelf, standing on a wooden shelf), For you (ranked for their
  palate once they've rated enough, with "you lean" shown as pictures), Round out your shelf (a flavour the shelf is
  missing, kept to gins that still suit them) and Something completely different. What was Match lives here.
- **GinDNA.** Scan a gin comes first. Until three gins are rated it asks for ratings, with stars on each unrated bottle
  on the shelf. Then, as WineDNA does: how well we know you, Your Ginsights (three things to do next time), your portrait
  (a sentence, a row per flavour that opens to the gins strongest in it, the chart, dry to sweet), what you love and
  what didn't work, your style, the botanicals in your favourites, and what to ask for at a bar. Then the shelf, on
  wooden shelves, with its flavour coverage, and the wishlist.
- **Learn.** The level (Curious, Sipper, Enthusiast, Connoisseur, Gin Expert, Master Distiller) and the next quiz;
  seven courses, each with study cards and a quiz (what makes a gin, flavour profiles, botanicals, styles, tonic and
  mixer pairings, garnish glass and serve, and perfect serves built from the catalogue); reads picked from their GinDNA;
  the flavour wheel (tap a flavour for the gins that lead with it); the style picker; a drawing of where each botanical
  grows (trees, shrubs, vines, herbs, flowers, underground, the sea, grain), each plant tappable; and tonics and mixers,
  each opening to its leading brands, how they differ, and the gins served with it.

## What a scan found

`GinFound` opens on what Ginterest already knows (Carey, 28 Dec 2026: a rescan of a rated gin only set the photo beside
the drawing): "You rated it", "On your shelf" or the wishlist, the match and why (`GinFit`, shared with the gin's page),
and their tasting note. The stars start at their rating, and saving is offered only once it changes. The photo is shown
beside the drawing only for a gin new to Ginterest, to check the reading. Signing out or deleting the account also
forgets which stories have played (`GinStory.forget`).

## The story

A gin's story (Carey, 23 Dec 2026) plays the first time it comes into a drinker's world: after a label or barcode scan
(before the result), or on adding it to the shelf. Rating never starts it (25 Dec 2026: it played before the rating
could be set to a tenth). It is Ginterest's version of Vinterest's reveal, about three things: how it tastes, where it's from and how to
serve it. Scenes, each only if its facts are there (`GinStory.scenes`, `gin-story.js`): the bottle; how it tastes (the
flavours it leads with, the chart, dry to sweet); the botanicals you'll notice (the ones fewest gins have first, each
with what it tastes of and how it grows); where it's from (a world map closing in on its pin, `data/gin-map.json` from
`npm run gin:map`, with the catalogue's `place` and a line about it; a gin with no place shows its country's middle,
or no map); and the perfect serve (the glass drawn with its garnish, mixer, glass, ratio). How it should suit them
is always the second scene, straight after the bottle, so someone who skips early has still seen it: the palate match
with why, or, with no GinDNA yet, an empty dashed ring with a question mark (never a made-up score) and how many gins
to rate first. No Claude call. It plays by itself (`GinStoryScreen`,
`gin-story.jsx`): a tap moves on, a tap on the left goes back, pause holds it, Skip ends it; reduced motion shows each
scene finished and waits. Each gin's story plays by itself once (`gin_story_seen`, on the device) and "Play its story"
on the gin's screen plays it again. A shelf scan adds several gins at once, so it plays none; each plays when that gin
is first rated. Tests turn it off (`window.GIN_STORY = 'off'`) unless they test it.

## Cocktails on a bar's menu

A menu scan reads two things (`prompts/gin-menu.txt`): the gins offered as a pour, and every cocktail made with gin
(Carey, 27 Dec 2026: at a bar people shoot the cocktail list as often as the gin list; until then a cocktail was
skipped unless it named its gin, and then only the gin was listed). A cocktail comes back with its name and price as
printed, what is in it, the gin the menu names for it (matched to the catalogue when it is one), how strong it drinks,
a line on its taste, and a profile on the ten flavours of **the drink in the glass**, not its gin: a Negroni is bitter
and herbal, a Bramble berry and citrus. The Worker cleans each one (`ginCocktail`), at most twenty.

The result screen (`GinMenu`) has two lists when the menu has both, Gins and Cocktails, each ranked for the drinker
and each with its own "Order this". A cocktail is scored on flavour alone (`GinMatch.fitDrink`: which way it leans
and how strongly), since it has no style or botanicals of its own; the mood chips re-rank both lists. It is one
reading of one photo, so it costs what a menu scan cost before. The profile is the model's judgement of a mixed
drink and has not been checked against real menus at any scale: watch it.

## Shelf scanning

The camera's second mode (Bottle, Shelf, Barcode, Menu; Carey, 22 Dec 2026): one photo of a home shelf or back bar.
The server lists each different gin whose label it can read, never one guessed from a bottle's shape, and counts the
rest as unread. The result (`GinShelfScan` in `gin-camera.jsx`) lists them ticked, says which are already on the shelf,
and adds the ticked ones in one tap; the free plan's limit still applies. An empty shelf offers "Scan my whole shelf".

## How it is put together

`GIN_ALL` in `scripts/app-sources.mjs` is Ginterest's own files, in load order:

| File | What it holds |
|---|---|
| `gin-store.js` | Loaders for the inlined data, a plain `_h`, `GinDevice` (the device, `gin_*` keys), `_ginFill` |
| `gin-match.js` | `GinGuide` (`data/gin-guide.json`), `GinMatch` (vectors, palate, neighbours, complements, different, search), `GinBotanicals` |
| `gin-scan.js` | `GinScan`: `clean` (every gin from the server checked again), barcode lookup order, live barcodes, `shrink` |
| `gin-cloud.js` | `GinCloud`: the Worker's `/gin-api`, and the shared gins and barcodes kept on the device (`gin_shared_v1`) |
| `gin-shelf.js` | `GinCatalogue` (shipped + shared + this device's own) and `GinShelf` (everything personal, `gin_state_v1`) |
| `gin-dna.js` | `GinDNA`: the palate (three ratings first), portrait, rules, loves, styles, botanicals, the bar order, the shelf's gap |
| `gin-learn.js` | `GinLearn`: courses, rounds of five, XP and levels, mastery, what to suggest, reads |
| `gin-bottle.js` | `GinBottle.svg`: the drawn bottle for a gin |
| `gin-logo.js` | The wordmark's outlines (generated by `scripts/gin-logo.py`) |
| `gin-ui.jsx` | Shared pieces: the logo, flavour icons, bottles, the wooden shelf and its hand, chart, stars, tiles, rows |
| `gin-home.jsx`, `gin-discover.jsx`, `gin-dnatab.jsx`, `gin-learnscreens.jsx`, `gin-camera.jsx` | The screens |
| `gin-app.jsx` | The shell: hash routes, tabs, toast, the shared catalogue's sync |

Data: `data/gin-catalogue.json` (45 gins), `data/gin-guide.json` (axes, styles, tonics with brands, botanicals with how
they grow, the plan, shop links) and `data/gin-learn.json` (levels, courses, lessons, questions).

## Your shelf, and ratings to a tenth

`#/shelf` (`GinShelfScreen` in `gin-dnatab.jsx`) is the shelf bottle by bottle, opened from Home's shelf card and from
the top of GinDNA: the bottles standing on shelves or as a list, newest first, top rated or A to Z. The view and order
are remembered on the device.

A rating runs from 1.0 to 5.0 in tenths (Carey, 25 Dec 2026: more room to tell gins apart). A tap on a star gives the
whole number; the − and + beside the number move it a tenth, and the last star fills by the part (`GinStars`). It is
shown as "4.2 ★". The palate already weighs a rating by how far it is from 2.5, so tenths count there too.

## Home: the next best thing to do

Home leads with one thing, chosen for where the drinker is (`GinNext.pick` in `gin-home.jsx`; Carey, 26 Dec 2026). The
first that applies: nothing scanned or rated, **scan your first gin**; too few stars for a GinDNA, **rate** the bottles
on the shelf there and then (or scan one they've tried); the GinDNA just worked out and not yet opened, **meet it**; a
GinDNA and no bottles, **scan your shelf**; bottles without stars, **rate them**; all that done, **the next course**;
every course mastered, **a gin to try**. Opening GinDNA is what counts as having met it (`gin_dna_seen` on the device).

Rating from Home is one bottle at a time (`GinHomeRater`): the bottle drawn large, the same control as a gin's page
(a star for the whole number, then − and + a tenth), and nothing saved until "Save"; "Haven't tasted it" moves on.
The first version was three small rows of bare stars, which Carey found gave no way to say 4.2 and bottles too small
to recognise.

It had led with "your best match" even when that was a gin already rated, and carried a Scan button the tab bar has.
So: a gin already rated or kept is never suggested, on Home or in Discover's "For you"; the hero has a scan button only
for someone new. Under the hero, once each and never what the hero is about: GinDNA (first, marked "Open", because it
has no tab of its own), "At a bar?", gins to try, the shelf, Learn. "At a bar?" can be put away, and comes back only
after 14 days in which no menu was scanned (`GinNext.barShown`).

The shelf screen follows the same thinking: bottles first, no scan buttons (scanning has its tab), and how they are
shown and ordered is behind one "Sort & view" button. Buttons that stand side by side share their row equally,
whatever they say.

## Screens, as released

Carey, 25 Dec 2026, after a review of every screen before the stores. Ginterest ships as a phone app only; the web
build is for testing.

- **Tabs:** Home, Discover, Scan, Shelf, Learn. The shelf is what a drinker owns, so it has the tab. GinDNA (their
  taste) is a page that opens from Home and from the Shelf.
- **Age:** the first thing on a device is "Are you of legal drinking age?" (`GinAgeGate`, `gin_age_ok`). Privacy and
  Terms (`#/privacy`, `#/terms`, `gin-legal.jsx`) can be read before answering. Who runs Ginterest and how to reach
  them are `legal` in `data/gin-guide.json`.
- **Home:** someone new sees three steps, one Scan button and what is free. Someone with ratings sees their best match
  first. Then: at a bar (the menu scan), GinDNA, three more for them, the shelf and its missing flavour, one line for
  Learn. No list appears twice.
- **Discover:** search and filters, then gins similar to one they own, "For you", "Round out your shelf" (only gins
  that add a flavour the shelf lacks, and none already in "For you"), something different, and the catalogue as eight
  rows that open to all.
- **Percentages** say what they are: "match" is the gin against the drinker's taste, "similar" is one gin against
  another.
- **A gin's page:** the match and one line of why; add or buy; the bottle's level and "remove" straight after, if it
  is theirs; the serve; the flavour; botanicals; their rating; "Similar gins"; where to buy.
- **GinDNA:** taste only. An insight about a style needs two rated gins of it. The bars are the portrait (the radar
  beside them said the same thing).
- **Shelf:** scan one or scan the lot, the bottles as shelves or a list, the counts, a door to GinDNA, the flavours
  the shelf covers, and the wishlist.
- **Learn:** two views, Courses and Guide.
- **Account:** scans used this month, lifetime access, Vinterest, About (privacy, terms, help, the version).

## Country

The drinker says where they are at the age check (Carey, 26 Dec 2026); it is never looked up from their address. The
picker starts on a guess from the phone's language and time zone. `markets` in `data/gin-guide.json` gives each
country its legal age ("Are you 21 or over?") and its shops; "Somewhere else" asks about the legal drinking age where
they live and offers a web search. A gin's "Find & buy" opens each shop's own search for the gin, with no affiliate
tag (a tag on a shop brings the commission line back). The country can be changed on the Account screen. The shop
search addresses were written from memory and want a tap each before launch.

## The story's last words

Halfway through "How it tastes", someone with a GinDNA sees their own chart laid over the gin's and the match said
("80% match. You both lean floral."). The glass drawn in the serve is the one recommended: anything on a stem (a
copa, a wine glass, a coupe) is the bowl on a stem. The last scene asks for a rating, unless they've given one: after
a scan it is carried to the result, otherwise it is saved at once. On a gin's page the rating sits straight after the
buttons.
## The website

ginterest.app is Ginterest's website: one page, `gin/site/` (`index.html`, `site.css`, `site.js`), built to
`dist/ginterest/` by `buildGinSite` in `scripts/build.mjs`, which draws the wordmark from `gin-logo.js`. It is part of
the vinterest Pages project: the Worker serves it at the root of ginterest.app, and a branch's preview has it at
`/ginterest/`. gintrest.com's root is the website too (Carey, 27 Dec 2026; it opened the app until then), so the
app for testing is at gintrest.com/gin/. The Cloudflare variable `GIN_SITE_HOST` names one of the two domains as the
site's home, and the other's root then goes to it.

It was rebuilt on 27 Dec 2026 (Carey: build it like Vinterest's site, but with the app's own, newer look, around
what makes the app worth having). The first one was screenshots sliding up and down, a day out of date. Now **the
phones are the app itself**: each `.phone.live` gets a frame holding `/gin/?demo=1#/…` when it nears the screen
(`site.js`) and loses it when it is far off, so a long scroll holds two or three copies at most. The picture under a
phone (`gin/site/shots/`, made by `npm run gin:site:shots` from the same demo) shows until the app has drawn. The
order is the app's value: the store's headline over a scan's story playing, six things it does, then the match, the
bar menu, the shelf, GinDNA and the wheel each live, how the match works, pricing, questions, and the store (iPhone
first; no iPad claimed).

**The demo** (`GIN_DEMO` in `gin-store.js`) is the real app with three differences: everything is kept in memory
(the site and the app share an address, so a demo that wrote to storage would write over a visitor's real shelf),
nothing calls the server (`GinCloud.call`), and it starts as a sample drinker with eight bottles, seven rated
(`?demo=new` is someone who has just opened it). There is no camera in a picture of a phone, so Scan plays a gin's
story, and `#/demo/menu` opens a bar's list as read.

Each phone shows itself off while most of it is on screen and nobody is touching it (`TOURS` in `site.js`; Carey:
"we're only showing the top of good content"): `data-tour="scroll"` reads slowly down the screen and back, and
`data-tour="wheel"` turns the flavour wheel slice by slice and then opens a botanical. A touch or a scroll inside a
phone hands it to the visitor for good. The hero's scan is Empress 1908, a bottle worth looking at and the sample
drinker's best match.

The hero's big number is 2,160 kinds of gin told apart: eight styles x ninety ordered pairs of leading flavours (ten
flavours, which leads and which follows) x three levels of sweetness. It is the count from the ten-flavour work (1,344
on the old eight), and a test recomputes it from `data/gin-guide.json` so the page can't drift from the app.

## iPad

**The first release is for iPhone only** (Carey, 26 Dec 2026). `devices: "iphone"` in `gin/native/capacitor.config.json`
sets the Xcode project's device family (`patchDeviceFamily`), so the App Store lists it for iPhone and asks for no
iPad screenshots; on an iPad it runs as the phone app in a phone-sized window. Apple lets an app gain iPad later but
never lose it, so iPad is added (remove that line) only when its layout below has been designed properly, screen by
screen, and checked in Safari on a real iPad. What follows is the first pass, which Carey found to be the phone
layout in two columns and not an iPad design.

Upright, an iPad shows the phone's single column, wider, with more tiles to a row (720px and up in `gin.css`). On its
side (1000px and up, landscape), which is how it is mostly used, the tabs are a rail down the left edge and a screen
has two columns; a gin's page keeps the bottle on the left while its details scroll on the right. The camera and the
story stay full screen.

The two columns are real ones. A screen wraps its blocks in `.cols > .col` (Home, Discover, Shelf, GinDNA, Learn, the
Guide, Account); on a phone and an upright tablet the wrappers are `display: contents` and vanish. The first try let
the browser flow one list of blocks into two columns (`column-count`), and on Carey's iPad (26 Dec 2026) Safari drew
headings twice, boxes had different widths and the right side jumped whenever the left changed height. In the wide
layout every block's phone-sized side margin is taken off by name, so all boxes share their column's edges, and a
column's blocks are spaced by one gap.

**Test it in Safari on an iPad before making a build.** The layout is the same code on the web: open a branch's
Cloudflare preview (`/gin/`) in Safari on the iPad and turn it. A TestFlight build takes most of an hour and shows
nothing the preview doesn't, bar the safe areas and the store. The tests measure the edges (`tabletFaults` in
`tests/gin.spec.js`: every box on its column's edges, no heading twice, nothing under the rail, the right column still
when the left changes), in Chromium; they would not have caught Safari drawing a heading twice, which is why the
preview on a real iPad comes first. The rail is a flex column with fixed gaps for the same reason: Safari stretched
the earlier grid from top to bottom where Chromium did not.

The age check follows suit (`GinAgeGate`, Carey: on an iPad it was "just a huge form field"): from 720px it is a panel
in the middle with the countries as tiles, each showing its legal age, and Yes and No side by side; on its side the
panel stands beside a shelf of bottles. A phone keeps the one column and the menu of countries.

## Finish before launch (26 Dec 2026)

From Carey's test of the preview. The Shelf tab has two halves switched at its top, **Shelf | GinDNA**
(`GinShelfTabs`), the way Learn has Courses | Guide: GinDNA had been a card far down the shelf and was "almost
impossible to see". A lesson (`GinLesson`) is a card with its number or, for a flavour, that flavour's drawing and
colour, and the gins it names to tap; the flavours course has one lesson for each of the ten. Words wrap between
words and balance (`text-wrap` in `gin.css`), and the name under a shelf bottle is the gin's short name or its name
without "Gin", never a 14-letter cut (`ginShelfName`). The shelf's count says "6 of them rated" beside "rated in all",
which also counts gins rated but not kept.

## The ten flavours

Every gin is placed on ten flavour directions, 0-10 each, plus sweetness (Carey asked for the structure to be settled
"before we have a larger catalogue" and left the call to Claude, 26 Dec 2026). In chart order: **juniper** (piney,
resinous; the conifers count here), **citrus**, **fruit** (crisp or juicy tree fruit: apple, pear, peach), **berry**
(tangy or jammy: sloe, raspberry, cherry, rhubarb, grape), **floral**, **green** (cool and leafy: cucumber, mint,
green tea, fennel), **herbal** (warm woody herbs: rosemary, thyme, basil, sage, bay), **savoury** (olive, seaweed),
**earthy** (roots, nuts, malt) and **spice**. `GIN_AXES` in `_worker.js` and `axes` in `data/gin-guide.json` hold the
same list in the same order.

There were eight until then. Berry was split out of fruit because pink, sloe and flavoured gins are a large share of
what people scan and a pear-and-elderflower gin is nothing like them; green was split out of herbal (and took cucumber
from savoury) because Hendrick's and Gin Mare both read "herbal-savoury" and taste nothing alike. Nutty was considered
and left out: almost no gin leads with it, so it would sit near zero on every chart and add noise to every match;
almond stays a botanical under earthy.

- **The shipped catalogue** was re-scored by hand on the ten (`data/gin-catalogue.json`); a gin specialist should still
  read the numbers before launch.
- **Old readings** (a shared gin, or one kept on a phone, with no `berry` or `green`) are moved over by one rule from
  what the gin is made of: `ginTen` in `_worker.js`, `GinScan.ten` in the app. Berries turn fruit into berry, cool
  leafy botanicals bring green out of herbal and savoury, conifers add to juniper. It is a stopgap: a shared gin takes
  the next reading's own ten flavours (`placed` in `handleGin`), which is also how a catalogue is brought up to date.
- **Readings** are told what each flavour means (`GIN_AXIS_NOTE`, sent with every scan, search and menu read), since
  "fruit, not berries" is not something a model guesses.

## The flavour wheel

Learn's guide has one wheel (`GinWheel` in `gin-learnscreens.jsx`): the ten flavours as the inner ring and every
botanical in the guide fanned out beside the flavour it gives. A flavour tapped comes forward and lists its botanicals
and the gins that lead with it; a botanical tapped opens its card (what it is, how it tastes, why it's in gin, the gins
that show it). Chips above it pick out a part of the plant (roots, seeds, peel, leaves, flowers, fruit). It took the
place of a plain flavour wheel and a drawing of where botanicals grow, which Carey found "a good idea in theory" that
"doesn't work in practice" (26 Dec 2026). Styles and tonics stay sections of their own: a style is how a gin is made
and a tonic is not a botanical.

## Botanicals and the Gin Foundry wheel

Checked against the Gin Foundry flavour wheel (Carey, 26 Dec 2026). Its eleven families sat on Ginterest's eight at the time (ten now, see above)
flavour directions like this: Piney is juniper; Citrussy is citrus; Spiced is spice; Floral is floral; Herbal and
Grassy are herbal; Fruity and Berries are fruit; Rooty and Nutty are earthy; Sweet is the dry-to-sweet scale. Savoury
(olive, seaweed, brine) is Ginterest's own: the wheel has no family for it. What the eight didn't separate: fresh green
and mentholic from kitchen herbs, crisp orchard fruit from jammy berries, and nutty richness from rooty earth. The
first two are flavours of their own now ("The ten flavours").

The guide's botanicals went from 22 to 33 so a gin's botanicals link to something: ginger; clove, star anise and
nutmeg; fennel, caraway and anise; lemon verbena, lemongrass and lime leaf; peach, apricot and tropical fruit; apple,
pear and quince; rhubarb; grape; hibiscus, violet and jasmine; vanilla, honey and tonka; almond and nuts. Of the
wheel's 79 botanicals 74 are now recognised (39 before). `GinBotanicals.of` also stopped reading "rosemary" as rose
and "kaffir" as fir: short names must be whole words.

## One gin, one entry

A scan once kept "Whitley Neill Rhubarb & Ginger Gin" beside the catalogue's "Whitley Neill Rhubarb & Ginger", and
Discover then offered the gin as its own 92% neighbour (Carey, 25 Dec 2026). Names are now compared without the words any gin could carry ("gin", "the", "distillery", "co", "spirits"…) (`GinMatch.sameKey`, the Worker's `ginSame`): the Worker matches a reading to the catalogue that way, the app's
catalogue lists a gin once (`GinCatalogue.aliases`), what a drinker had under the other id moves to the gin kept
(`adopt` in `gin-shelf.js`: bottle, rating, wish, barcodes), and a gin's neighbours never include the same name.

## Vinterest in Ginterest

Home says "Powered by Vinterest" under the logo: it comes in, stays about four seconds and goes, each time Home opens
(`.powered` in `gin/gin.css`; still for people who ask for less motion). The Account screen has "Enjoy wine too?"
(`GinVinterest`): a line about Vinterest, the promo code `GINTREST` (a month of Pro; a row in `promo_codes`, 500 uses;
typed codes work on Android and the web, iPhone uses Apple's offer codes) and a link to `vinterest.app/get`.

## Where a scanned gin is from

A reading names where the gin is distilled: `place` {name, lat, lng}, the town or district with its region
("Drumshanbo, County Leitrim") and its position, or null when Claude doesn't know (it is told never to guess). The
Worker checks it (`ginPlace`), shares it with the gin (`gin_shared.place`, migration 0037), and a gin shared before
places were asked for takes the one a later reading gives. The story's map then closes in on the town (nine times,
against about three for a country alone) and names it above the country.

The map (`data/gin-map.json`, `npm run gin:map`) is Natural Earth's 1:110m land, so a coast seen that close is rough.
Two faults drew bars across it until 25 Dec 2026: land north of 72° was flattened onto the top edge, and Russia's far
east, which crosses the date line, was drawn as one ring right across the world.

## Editions

Brands sell several gins in near-identical bottles (Drumshanbo Gunpowder, and its Sardinian Citrus and Brazilian
Pineapple). A label or shelf reading names the bottle's `edition`, the words that set it apart, and the Worker's
`resolve` keeps a match to a catalogued gin only when that gin's name carries those words (`ginEditionOff`; plain
words like "London Dry" or "Original" don't count). Otherwise the bottle is a new gin with the edition in its name,
which also sends a label to its second look. Found by scanning 33 shop-shelf bottles on 24 Dec 2026: both editions
had been read as the standard gin at 96 and 97.

## The shared catalogue

Every Claude call Ginterest makes goes through the Worker's `POST /gin-api` (`handleGin` in `_worker.js`), on the
deployed prompts, never ones from a browser; `/claude` refuses the `gin_*` purposes.

| Op | Does |
|---|---|
| `catalogue` | The shared gins (`status = 'live'`) and the barcodes tied to gins, for every device to merge in |
| `label` | A bottle photo read by Claude (`gin_label`); shares the gin if it qualifies, and ties its barcode |
| `shelf` | A photo of several bottles read by Claude (`gin_shelf`, `prompts/gin-shelf.txt`): each gin whose label can be read, with its own confidence; one read confidently and completely is shared, none is tied to a barcode |
| `menu` | A drinks menu photo read by Claude (`gin_menu`); never shares (a line on a menu isn't a confident reading) |
| `search` | A name typed in Discover (`gin_search`); never shares |
| `barcode` | A barcode: a tied gin answers with no reading; else Open Food Facts' product name, identified by Claude, shared with its barcode if it qualifies |

A reading is shared with everyone when Claude is at least `GIN_SHARE_CONFIDENCE` (85) sure from that one scan, the gin
isn't already in the catalogue (shipped or shared, by id or folded name) and the reading is complete: a name, a
distillery, two or more botanicals and a clear lead flavour (5 or more). It goes into `gin_shared`, and its barcode,
when read, into `gin_barcodes` (migration `0031`; row-level security on, revoked from `anon` and `authenticated`, so
only the Worker reads and writes them). Seen again, a shared gin's `scans` goes up. A reading that doesn't qualify is
kept on that device only, and the app says so. Setting a row's `status` to `hidden` takes it out of everyone's
catalogue without deleting it. Without Supabase configured, everything still reads and nothing is shared.

**Confirmed by a drinker** (Carey, 23 Dec 2026: "all gins scanned should add to the database when the user says yes
that's the right gin"). A new gin a label, shelf or barcode scan read that wasn't confident enough to share by itself
comes back with a `ticket`: the reading, signed by the server. When the drinker keeps it (adds it to the shelf, rates
it, or leaves it ticked on a shelf scan and adds), the app sends the reading and ticket back (`GinCloud.confirm`, op
`confirm`) and the gin joins everyone's catalogue whatever its confidence; its barcode is tied too. Only a reading
this server signed is taken, exactly as read, so nobody can post a made-up gin. A gin found by typing its name works
the same way (`source` 'search', migration `0035`): never shared by itself, shared once kept. Bar menus are never
shared. What added each gin is kept for the review screen (migration `0034`): `source` (label, shelf, barcode, search),
`how` ('auto' for one confident reading, 'confirmed' by a drinker), `confirms`, the reading's `confidence`, and
`added_by`, the email of the signed-in drinker who first confirmed it (null when not signed in). Those never go out
with the catalogue. Hiding a gin on the review screen revokes it for everyone.

## Domains

Carey bought gintrest.com (in Cloudflare) and ginterest.app (21 Dec 2026). The Worker lists both, with `www`, among its
allowed origins, sends each root to `/gin/` and sends `www` to the bare domain (`GIN_HOSTS`). To put the app on a
domain, add it and its `www` as custom domains on the vinterest Pages project (Workers & Pages → vinterest → Custom
domains). gintrest.com's DNS is already in Cloudflare, so that is the whole job; ginterest.app needs its nameservers
moved to Cloudflare first (add it as a site in Cloudflare, then change the nameservers at the registrar).

## On the home screen

Ginterest installs like an app (Carey, 22 Dec 2026). `gin/manifest.webmanifest` (name, `/gin/` as its start and scope,
standalone, the icons in `gin/icons/`, drawn from `gin/icon.svg` by `npm run gin:icons`) lets a preview be added to a
home screen by hand for testing. The app never offers it: Ginterest is a phone app from the stores and the web page is
only for looking at changes (Carey, 26 Dec 2026). There was an Install bar on Home until then; inside the iPhone app,
which runs on Safari's engine, it would have told people from the App Store to "tap Share, then Add to Home Screen",
so it was removed and Chrome's own offer is turned away (`gin/index.html`). It is always the latest version: the Worker never lets the page be cached, so opening
the app loads what is live, and an app left open checks `version.json` each time it comes back on screen and reloads
when a newer build is out (not while a scan is being read). There is no service worker, so it needs a connection.

## Accounts and sync

The phone apps are built on GitHub, which may not hold the sign-in settings, so a build made without them asks the
server once (`GinAccount.load`: `/gin-api`'s `config` answer carries the public project URL and publishable key) and
keeps them on the device. The first TestFlight build (26 Dec 2026) said "Sign-in isn't set up on this copy" for want
of this.

Sign-in is optional (Carey, 22 Dec 2026): nothing needs an account. `GinAccount` (`gin-account.js`) signs in the way
Vinterest does, with a 6-digit code Supabase emails, in the same Supabase project, so one email is one account across
Vinterest and Ginterest (and the code's email is Vinterest's template until Ginterest has its own). The person icon at
the top of Home opens the Account screen (`GinAccountScreen`): sign in, when it last saved, sign out, and deleting
everything of theirs. GinDNA nudges a signed-out drinker to sign in once there is something to keep.

Signed in, `GinSync` keeps their things in the database, in `gin_items` (migration `0032`): one row per item, by kind
(`shelf`, `rating`, `wish`, `custom`, `barcode`, `learn`, `plan`) and id, read and written with the user's own token,
row-level security keeping each row to its owner. The device stays the working copy. `GinShelf` stamps every change
to an item with its time and leaves a tombstone for a removal; a sync pulls the rows changed since it last looked,
applies those later than what is here, and pushes whatever differs from what it last sent: about two seconds after a
change, on sign-in, on opening and on coming back on screen. Between two devices the later change to an item wins; the
plan is combined (unlocked stays unlocked). XP is the sum of what each answered question earned, so it syncs with them.

Signing out runs a last sync and then clears the device, so the next person to use the phone doesn't find the shelf or
add theirs to it; signing back in brings it all back. "Delete everything of mine" removes it from the device and the
account (tombstones), not the account itself, which Vinterest may also be using.

## Where things are stored

In the database: gins that scans added for everyone (`gin_shared`), their barcodes (`gin_barcodes`), and a signed-in
drinker's own shelf, ratings, notes, wishlist, quiz progress and plan (`gin_items`). Signed out, a person's things are
on their device only (`gin_state_v1`): clearing the browser's data or changing phone loses them.

## Reviewing shared gins

**Deleting the account** (Account, "Delete my account"; Apple's review asks to see it, 27 Dec 2026) calls the Worker's
`/account/delete`, which Vinterest uses too. One email is one account across both apps, so it deletes both, and the
panel says so. It also takes their email off gins they confirmed and unties their scan counts. "Delete my gins and
progress, but keep my account" is the lighter choice. **App review** can't read an emailed code, so a code that fails is
tried at `/reviewer/login` (docs/app-review.md), live only while `REVIEWER_EMAIL` and `REVIEWER_CODE` are set.

For the team, at `/gin/#/review` (`GinReviewScreen`; Carey, 23 Dec 2026): sign in with an Agency username and password
(`AGENCY_USERS`, the same sign-ins as Agency and Store; kept on the device as `gin_admin_v1`). It lists every gin that
scans have added for everyone, newest first, with what was read (distillery, style, the flavours it leads with, serve,
botanicals, barcodes), how sure the reading was, how many scans have seen it and when it was added. "Hide from
everyone" sets its `status` to `hidden`, which takes it out of every catalogue at each device's next sync; "Put back"
restores it. Nothing is deleted. Once signed in there, the Account screen links to it. The Worker's ops are `review`
and `review_set`, refused without the sign-in. Correcting a reading's details isn't built: hide a wrong one.

Each gin there can be corrected (Carey, 23 Dec 2026): "Edit details" opens every field a scan read (name, distillery,
country, style, ABV, botanicals, the sentence, the ten flavours and sweetness, the serve) and "Save for everyone"
sends them through the same cleaning a reading gets (`review_edit`). The gin keeps its id, so a corrected name moves
no one's shelf or rating (`GinScan.clean` keeps a valid `x-` id it is given).

## Matching

`GinMatch` (`gin-match.js`), on the device, no Claude call. A drinker's palate is matched to a gin (`fit`, the personal match;
tightened the same day) on flavour leaning the same way (cosine after subtracting the catalogue's average, 50%),
flavour of the strength they like (30%), and what they've liked beyond flavour (20%): the gin's style among the styles
they rate well and its telling botanicals among those of gins they liked. Two gins are compared on more (`similarity`;
Carey, 23 Dec 2026: "just because it shares fruit doesn't make it 99% matched"): flavour pointing the same way (40%),
flavour of the same strength axis by axis (30%), the botanicals that set each apart being the same ones (15%, the
backbone every gin has left out) and being the same style (15%). A pink gin beside a sloe gin lands around 60; two
London Drys in the 80s; only the same style with the same telling botanicals and profile reaches the 90s. Each
neighbour's tile says why (`why`): the shared style and botanicals, or "a different style".

## Bottle pictures

Each gin's bottle is drawn (`GinBottle`, `gin-bottle.js`) from its `bottle` hints; no brand photography ships. A gin
with an `image` shows that instead (the Open Food Facts front image after a barcode scan).

The hints (version 2, `v: 2`; Carey, 23 Dec 2026, "I still see generic bottles"): one of nine base shapes, then the
bottle's own proportions (`tall`, `wide`, `neck`, 1-5 each; `shoulders` sloped, round or square), its `finish` (clear,
tinted, or opaque for painted or ceramic bottles), the colours of its glass, liquid, label, lettering and cap, an
`accent` colour, the label's outline (`labelShape`: rect, wide, tall, oval, round, diamond, band, shield, or none when
the name is printed on the glass) and its `stopper` (screw, cork, wax). The 45 shipped gins carry hand-written hints.

A gin a scan adds gets its own. Every reading asks Claude for the bottle: from the photo for a label or shelf scan,
from what it knows for a barcode, search or menu line. The server keeps only what the app can draw (`ginBottle`, and
`GinScan.bottle` again on the device) and stores it with a shared gin (`gin_shared.bottle`, migration `0033`).

A gin with no version 2 sketch is asked about by name (`GinCloud.sketch`, op `bottle`, purpose `gin_bottle`): up to
twelve a visit, shelf first, each redrawn as its answer arrives, the answers kept on the device (`gin_bottles_v2`).
The server first does a quick picture search, Open Food Facts by name, and when a product matching every word of the
name has a front photo, Claude looks at it and describes the bottle from it; otherwise it answers from what it knows,
and says it doesn't know (null, the plain bottle) when it isn't confident. The photo is only looked at, never shown or
kept. A shared gin with no version 2 sketch keeps the answer for everyone. The review screen's "Redraw bottle" does the
same on demand (`review_redraw`).

## Logo

GINTEREST in Poppins caps, GIN at weight 800 and TEREST at 300 (Carey, 23 Dec 2026), ink `#F2EFEA` on dark and `#1F1F1F` on light, drawn as outlines. The I
has four round bubbles knocked out of its stem (at 17, 37, 60 and 82% of the cap height, alternating either side) and
two juniper bubbles (`#4A5A9A`) above it, the larger acting as its dot. `python3 scripts/gin-logo.py` regenerates
`gin-logo.js` and `gin/logo-on-dark.svg` / `-on-light.svg` (needs `fonttools` and `brotli`).

## Before launch

- **Accuracy.** Flavour profiles, perfect serves and the tonic brand notes are editorial first drafts. A gin
  specialist reviews them: every recommendation depends on them.
- **Payment.** The phone apps sell the unlock through the stores with RevenueCat (`docs/ginterest-store.md`: the store
  setup, the price, what a drinker costs, and the Worker's count of readings and monthly caps). Still to do: set
  `GIN_REVENUECAT_SECRET_KEY` so the Worker checks the unlock with RevenueCat instead of taking the app's word.
- **Shop links.** Replace the search links and tag in `data/gin-guide.json` `shops` with the affiliate links issued.
- **The unlock** is still a stub: once payment exists it should be the server's to grant, not a synced flag.
