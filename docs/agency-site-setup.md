# The Vinterest Agency website: setup

The site for Vinterest Agency (whose code keeps its first name, Seller: `docs/seller.md`) lives in `site/agency/`
and is built to `site-agency-dist/` by `npm run site:agency:build`. It is its own Cloudflare Pages project, for
**vinterest.agency**, separate from the app (`dist/`), the consumer site and the Teams site.

Until the project below exists, every push to a branch also puts the site on the app's own preview at
`https://<branch>.vinterest.pages.dev/agency-site/` (`scripts/build.mjs`, never on `main`). The form doesn't send
there; everything else is the real page.

## What Carey does once

### 1. Create the Pages project

Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → `hanwaywoolf/vinterest`.

| Setting | Value |
|---|---|
| Project name | `vinterest-agency` |
| Production branch | `main` |
| Build command | `npm ci && npm run site:agency:build` |
| Build output directory | `site-agency-dist` |

The project name matters: the Worker allows the form from `*.vinterest-agency.pages.dev`.

Until the site is merged to `main`, a production build has nothing to build and will fail. That's expected. The
preview for `claude/seller-site` builds, and its address is on the project's Deployments page.

### 2. Add the domain

Project → Custom domains → add `vinterest.agency`, then `www.vinterest.agency`. Both are already on Cloudflare, so
the DNS records are made for you. The Worker sends `www` to the bare domain.

### 3. Make the form work

The form saves to Supabase and, if Resend is set, sends two emails (a confirmation to the person, the request to us).

1. Run `supabase/migrations/0012_agency_requests.sql` on the Vinterest Supabase project (SQL editor, or
   `supabase db push`). It creates `agency_requests`, which only the server key can read or write.
2. Project → Settings → Variables and secrets, for **Production and Preview**:

| Name | Value |
|---|---|
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` (the same project as the app) |
| `SUPABASE_SECRET_KEY` | secret: the server key |
| `RESEND_API_KEY` | secret, optional: without it nothing is emailed |
| `RESEND_FROM` | optional, default `Vinterest Agency <hello@vinterest.app>` |
| `TALK_NOTIFY` | optional: where requests are sent, default `hello@vinterest.app` |
| `CF_ANALYTICS_TOKEN` | optional: Cloudflare Web Analytics |

Without the Supabase pair the form says it isn't open yet and gives the email address. Nothing else breaks.

## How the site follows the product

The page's pictures are parts of the app's real screens. `npm run site:agency:shots` builds the site, opens the app in
a browser and retakes all nine and reads out `facts.json` (`site/agency/img/*.jpg`, with a half-size copy of each and `sizes.json`). Run it
after the app's screens change, and commit the pictures. `tests/agency-site.spec.js` fails if a picture and its
recorded size disagree.

### The invented restaurant and portfolio

The public site never shows the prototype's real prospect or the real agency's prices and stock (Carey, 28 Nov 2026).
The pictures are taken on **Thistle & Rye**, a Toronto restaurant that doesn't exist, and **Copperline Wine Agency**,
an Ontario agency that doesn't exist, with made-up producers throughout.

| File | What it is |
|---|---|
| `scripts/site-agency-data.mjs` | The source: the list, menu, cocktails and portfolio as rows. `npm run site:agency:data` writes the two files below |
| `site/agency/demo/prospect.json` | The restaurant, in the shape of `data/seller-prospect-<seed>.json` |
| `site/agency/demo/portfolio.json` | The portfolio, in the shape of `data/seller-awsm.json` |
| `site/agency/demo/brief.json` | The written brief, in the shape of `data/seller-brief-<seed>-vinny.json` |
| `site/agency/demo/brand/copperline.svg` | The invented agency's logo |

`scripts/site-agency.mjs` bundles the app's sources unchanged (`SELLER_ALL`) and puts those three files where the
app's own three go, then renames what's left of the real names. The build fails if "Authentic Wines", "awsm" or
"Eloise" is anywhere in the result, and it fails loudly if the app stops reading one of the three files, so a rename
in the app is noticed here. That bundle is served at `/app/` for the shots script; it's kept out of search and
linked from nowhere.

After changing the rows, the matching may land a bottle at a different price. The app then holds that bottle's
words back, and the test "holds only the invented restaurant and portfolio" names the bottles to rewrite.

## Before it goes public

1. **The brief was written by hand.** `demo/brief.json` was written in the website session to the rules of
   `prompts/seller-brief.txt`, because that session couldn't make the billed call. The product has Vinny write it.
   Before launch, have Vinny write it for Thistle & Rye and replace the file, so the pictures show his words. The
   pictures leave out the line on the Brief that says who wrote it.
2. **The Ask Vinny answer was written by hand too**, in `scripts/site-agency-shots.mjs` (`ASK`), as the Teams
   site's Vinny pictures are. The page's caption says so.
3. **The Brief's "written by" line is hidden in the pictures**, since the site's brief was written by hand.
4. **Legal.** The form links to vinterest.app's privacy page. Check that it covers a business enquiry form.
5. **A share picture.** There is no `og.png` yet.
6. **The migration number.** `0012` was free on this branch; check `main` hasn't taken it before merging.

## What the page pitches

The page sells the whole product, including the inventory connection and the practice against Vinny as the buyer,
which Carey expects built within days of 29 Nov 2026; there is no "what's next" section. The question "Can we use
it now?" says Vinterest Agency is in early access. If the connection or the practice slips, say so there before the
page goes public.

The steps are named for what a rep gets, in this order: Know (openings), Fit (the shortlist and its scores, then
what's ruled out), Price, Pitch (pairings and objections), Prepared, Confident; then Connected and Train.

## The layout

A product-led page (Carey, 29 Nov 2026: push the look, cut the copy, show the fit list and the gaps, nothing cropped
or laid over anything else).

- **The hero** is the claim at the screen's width, one sentence under it and four figures that count up.
- **The console** (`#console`) is the platform itself, as the Teams site shows its console: the app's own pages,
  one at a time on a laptop's screen, as the Teams site shows its console (a lid, a 16 by 10 screen, a base), never
  wider than lets the whole laptop sit inside the window's height, so there is page either side of it to scroll
  past without scrolling the demo. Each picture is a whole page from its top to its foot,
  and it scrolls inside the window as it does in the app. Its tabs are the app's pages (Brief, Shortlist, What to
  bring, Catalogue, Cheat sheet, Wine card, Ask Vinny). On a wide window (from 1101px) the tabs run down the left of the laptop, the
  one showing opened to its description, with one small line under them (scroll, click to open full size, the data
  is invented), and the laptop is sized so the names, the description and the whole screen sit in the window
  together; narrower, the tabs and the description sit above it. The laptop closes ("Close the laptop", `.c-lid`): the lid folds down and the space it stood in says what the page showing is for (a line, then What it shows, How you use it, Good to know; each scene's `.detail` in `index.html`), turned by the same tabs; opening it, or a link that shows a page, brings the demo back. It turns by itself
  while it's on screen until someone touches or scrolls it (`site.js`; `?speed=8` hurries it), and a click opens a
  page full size (`#zoom`). A link under a later section turns the console to its page, and "See them in the Brief"
  scrolls the Brief to its openings (the picture's `marks` in `sizes.json`). The Catalogue shows the listings that
  fit, never the ones ruled out (Carey, 29 Nov 2026).
- **The gaps** ("Find the gaps.") and **the fit list** ("Score every bottle.") are written large in the page's own
  type from `img/facts.json`, which the shots script reads out of the engine (`SellerMatch.brief()`): six openings,
  one or two of each kind, each with the bottle the rep would bring and its fit score, then the shortlisted bottles
  with their scores in the app's own colour for them, what each answers and where it lands on the list. The
  shortlist is however many fit (eight on this restaurant), and the copy says so. Nothing in them is typed into the
  page; `tests/agency-site.spec.js` fails if the engine now says something else.
- **Ready** ("Guide the tasting. Don't just pour.") is about the meeting itself, which is a tasting in person,
  never a "call" (Carey, 29 Nov 2026): three pours from the same facts, each beside a dish on the menu with the
  line the brief wrote for it and its price on their list, so the rep guides the tasting and the buyer pictures the
  pairing. Under it, the band of objections and five cards: an answer for every no, price, packed, connected,
  trained. Connected and trained are written as part of the product, with no "what's next" section. Then the two
  tastings side by side, the questions and the form in a panel.

Without JavaScript the screens stack with their captions and everything else is simply there; reduced motion stops
the turning, the counting and the arrivals.

## The voice

The page is written by someone who has carried the bag for twenty years and has also stood on the buyer's side of
the table (Carey, 28 Nov 2026). Its argument is under "Why we built it": a rep who has read the list, priced onto
it and thought about the menu gets the placement, sells more wine and keeps the account, and almost nobody prepares
that way for every call because it takes hours. Every section is evidence for that. It uses the trade's words (the
book, the bag, placement, glass pour, pour cost, the ladder, wine director, account) and speaks to the rep as "you".

"Sells more wine" is said there as a belief about selling, about the prepared rep. It is never a result of the
product: no figure, no percentage, no "agencies using Agency sell…". Nothing has been measured yet.

The logo in the header and footer is the app's own, from `seller/brand/vinterest-agency-on-dark.png` and `@1x.png`
(`npm run agency:logo` on the app's branch draws them from `SellerLogo`); the build copies them to `brand/`.

## Copy rules the page keeps

The product is called Vinterest or Vinterest Agency on the page, never Agency alone (Carey, 29 Nov 2026).


`tests/agency-site.spec.js` ("the page keeps the product's rules") fails on any of these: the fit score called a
chance, likelihood or propensity; a figure for results (a percentage, a multiple, a close or win rate) or "more sales" claimed for the product; a price for the product, a running cost, a
token count or a model's name; the old product name; the real prospect or agency.
