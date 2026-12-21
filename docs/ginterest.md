# Ginterest

A fifth app in this repo, beside the consumer app, Teams, Agency and Store: a companion for gin drinkers. It is built
to `dist/gin/` and served at `/gin/`. This is the first cut (Carey, 20 Dec 2026).

The name people see and the name in code are the same: files `gin-*`, modules `Gin*`, purposes `gin_*`.

## What it does

- **Scanning.** One camera screen with three modes: Bottle (a label photo, read by Claude), Barcode (live where the
  browser can read barcodes, or typed digits) and Bar menu (every gin on a drinks menu, ranked for the person).
  Uploading a photo works wherever the camera doesn't.
- **The shelf.** The gins at home, how full each bottle is, a wishlist, and bars showing which flavours the shelf
  covers and where its gaps are.
- **Rating.** One to five stars and a tasting note per gin. Ratings build the palate.
- **Matching.** Neighbours (closest gins to one they like), Round out (bottles that fill the shelf's gaps and still
  suit them) and For you (everything ranked against the palate).
- **Learning.** A three-gin tasting flight built from the shelf, the flavour wheel, eight styles, 22 botanicals and
  nine mixers, each botanical listing the gins that show it.
- **Find and buy.** Shop links on every gin (placeholders until affiliate programmes issue real links and tags).
- **One-time purchase.** The free plan keeps 8 bottles and reads 2 bar menus; lifetime access lifts both. The unlock
  button is a stub with no payment yet.

## How it is put together

`GIN_ALL` in `scripts/app-sources.mjs` is `pwa-platform.js` and `claude-bridge.js`, then Ginterest's own files. It
carries none of the wine app's code or data, so its bundle is about 300 KB.

| File | What it holds |
|---|---|
| `gin-store.js` | Loaders for the inlined data, a plain `_h`, `GinDevice` (the device, `gin_*` keys), `_ginFill` for prompts |
| `gin-match.js` | `GinGuide` (`data/gin-guide.json`), `GinMatch` (vectors, palate, neighbours, complements, flight, name matching, search), `GinBotanicals` |
| `gin-shelf.js` | `GinCatalogue` (the shipped catalogue plus kept custom gins) and `GinShelf` (everything the person keeps, in `gin_state_v1`) |
| `gin-scan.js` | `GinScan`: `label`, `menu`, `byName` (Claude), `barcode` (learned scans, then Open Food Facts), `watch` (live barcodes), `shrink` |
| `gin-bottle.js` | `GinBottle.svg`: the drawn bottle for a gin |
| `gin-screens.jsx` | Discover, a gin, the shelf, Match, Learn, the unlock, and the small pieces they share |
| `gin-camera.jsx` | The camera screen, what a scan found, and a bar menu ranked for tonight |
| `gin-app.jsx` | The shell: hash routes, tabs, toast |
| `gin/index.html`, `gin/gin.css`, `gin/icon.svg` | The page, its stylesheet and icon (copied by `buildGin`) |

Data is `data/gin-catalogue.json` (45 gins) and `data/gin-guide.json` (axes, styles, tonics, botanicals, the plan,
shop links). Claude is called through the Worker's `/claude` with purposes `gin_label`, `gin_menu` and `gin_search`
(`prompts/gin-label.txt`, `gin-menu.txt`, `gin-search.txt`), open while it's a prototype like Store's.

## Matching

Every gin is nine numbers: juniper, citrus, floral, herbal, spice, earthy, fruit and savoury (0-10), plus sweetness at
0.7 weight. Similarity is cosine similarity after subtracting the catalogue's average, shown as 0-100. The palate is a
blend of the shelf (each bottle a mild liking) and ratings (4-5 stars pull toward a gin, 1-2 push away). It all runs
on the device, so it costs nothing per use.

## Bottle pictures

Each gin's bottle is drawn from its `bottle` hints (shape, glass, label, cap and ink colours), so no brand photography
ships and nothing is scraped. A gin with an `image` shows that instead: a retailer's product feed, or the Open Food
Facts front image after a barcode scan.

## Before launch

- **Catalogue accuracy.** The flavour profiles and perfect serves are editorial estimates written for the first cut.
  A gin specialist reviews them: every recommendation depends on them.
- **Barcodes.** None ship. They are learned from confirmed scans and looked up on Open Food Facts. Verified EANs from
  partners can be added per gin as `barcodes: [...]`.
- **Payment.** Wire the unlock to a one-time purchase (RevenueCat in the native apps, as `docs/revenuecat.md`
  describes for Pro, or a web checkout) and check it server-side.
- **Shop links.** Replace the search links and tag in `data/gin-guide.json` `shops` with the affiliate links issued.
- **A domain**, and the Worker's handling of it, as vinterest.store has.
