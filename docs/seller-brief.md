# Vinterest Agency: product brief

Written 28 Nov 2026 for the Seller website session and any later one. `docs/seller.md` is the engineering record; this is what the product is, who it is for and how far along each part is. Where the two disagree, read the code.

## What it is

Vinterest Agency prepares a wine sales rep for a visit to a customer or prospect. The rep gives it the prospect's wine list, cocktail list and menu. Seller reads them against the portfolio the rep sells from and comes back with:

- what the prospect's list and menu leave open (a gap in a price ladder, a wine guests ask for by name that isn't there, nothing local by the glass, desserts with nothing to pour beside them);
- which bottles from the rep's own portfolio answer each opening, with a fit score built from counted reasons;
- where each bottle would be priced on that list, by the bottle and the glass, at the prospect's own mark-up;
- a visit brief written for that prospect: one thing to say per bottle, the pitch, a line for every dish it suits, and the objections the buyer is likely to raise with an honest answer to each;
- what to carry in for tasting, a printable cheat sheet, and Vinny on the page for the question the rep can't answer.

Vinny is the guide across all three Vinterest products (the consumer app, Teams, Seller). In Seller he writes the brief and answers questions.

## Who it is for

Agencies, brokers and sellers who represent a licensed portfolio and sell to restaurants, bars, hotels and collectors. The buyer of Seller is the agency; the user is the rep, and behind the rep a sales manager who wants every visit prepared to the same standard.

The first agency is Authentic Wines & Spirits (Ontario). Martin, Carey's partner in Vinterest, works with them. Their public Ontario catalogue (110 listings) is the prototype's portfolio.

## Name, domain, pricing

- **Name:** Vinterest Agency. Decided 28 Nov 2026; it was Vinterest Seller before, and the code still says Seller (files `seller-*`, modules `Seller*`), since "agency" in the code means the customer. Everything a customer sees says Vinterest Agency.
- **Domain:** vinterest.agency, registered by Carey on 28 Nov 2026 for the product and its website. Teams is at vinterest.team and the consumer app at vinterest.app.
- **Pricing:** per seat, and much higher than Teams. No figure is decided. Do not print a price.
- **Logo:** the Vinterest mark with AGENCY spread under it, in gold (`SellerLogo` in `seller-screens.jsx`, built as `TeamLogo` is). As files: `seller/brand/vinterest-agency-on-dark.png` and `-on-light.png` (2400px, `@1x` at 600px, `.svg` wrappers), made by `npm run agency:logo`.
- **Wording:** never set the product beside the customer's own word. "Your team's catalogue in Agency", never "your agency's catalogue in Agency".

## The rules the product is built on

These are Carey's decisions. The website must not contradict them.

1. **A rep has the prospect's wine list, cocktail list and menu, and nothing else from us.** Never sales figures, never what the restaurant pours with which dish. An agency may bring its own sales history; that comes from them.
2. **Seller and Teams are compartmentalised.** A restaurant's Teams data (its training, its sales, its team) is never read by a Seller account, even when that restaurant is a Teams customer. Seller works only from what the seller uploads.
3. **The fit score is never a chance of a sale.** It is reasons added up. Nothing is fitted to outcomes until an agency's own sales history is in. Never write "propensity", "likelihood" or a percentage chance.
4. **Words are written, never assembled.** No sentence with another wine's name dropped into it; no phrase repeated across bottles.
5. **What a rep says is said to the buyer:** "your list", "your three Chardonnays", "you pay". Never "their list".
6. **A pitch never says where a fact came from** or that one is missing. No "the sheet says", no "our estimate".
7. **Running costs, token counts and model names are never shown to a customer.**
8. **Restaurant words:** "the floor", "by the glass", "POS"; "bar" only for the bar itself.

## Features and where each stands

### Built (working in the prototype)

| Feature | What it does |
|---|---|
| Portfolio ingest | The agency's catalogue with each listing's product details, price, case size and supply |
| Openings | What the prospect's list and menu leave room for, each with the facts behind it |
| Seller's own reading of a prospect | A style and shop price for each wine and the list's pours for each dish, worked out from the upload alone |
| Fit score | Each portfolio bottle scored for this prospect, with every reason and what it rests on |
| Price landing | Where a bottle would sit on the prospect's list, by bottle and glass, at their own multiple |
| Shortlist | Every bottle that fits well enough, best first, no more than two from one producer and one per opening; up to twelve |
| Visit brief | Written for the prospect by Vinny: openings, one thing to say, pitch, dish lines, objections |
| Checks on the writing | A made-up price, a sales claim, a repeated phrase or the wrong voice never reaches the rep |
| What to bring | The bottles to taste, filtered by fit, with what to chill and what isn't in the warehouse |
| Catalogue | Every listing, filterable, each opening a wine card with taste profile and how to talk about it |
| Cheat sheet | One printable page for the meeting |
| Ask Vinny | A question box on every page: a two-second answer to say out loud, from what Vinterest holds, with our bottles as buttons that open each one |
| Prospect upload | The rep uploads a wine list, menu and cocktail list (PDF or photos), checks what was read, and gets the brief. Kept with its brief and listed under Prospects; signed in, it's on any device and colleagues see it (one shared workspace for now); no web address yet |

### Designed, not built

| Feature | Notes |
|---|---|
| Prospect intake, the rest | A web address instead of a file |
| Buyer role-play | The rep practises the pitch against Vinny playing the buyer, as Teams' guest at the table does |
| Objection drills and quizzes | Short practice on the portfolio and on the brief |
| Visit outcomes | What was tasted, what the buyer said, what was ordered. The route to a real propensity score |
| Leave-behind | A one-page PDF for the buyer: the wines, where they'd sit, the glass price |
| Accounts | Each agency signing in to its own space and seeing only its own prospects. Today prospects are on the server in one shared workspace behind a login |
| A knowledge store that learns | What Vinny is asked and answers, indexed and reused. Needs the server |

### Ideas

Inventory and price feed from the agency's own systems; the agency's sales history; identifying which competing agent supplies each wine on a prospect's list; a route view for a day of visits; a follow-up email drafted after the meeting; a phone layout for the car park before the meeting; voice.

## Where it lives

Seller is on branch `claude/wonderful-knuth-rwxzit` (pull request hanwaywoolf/vinterest#96), not yet on `main`. Merge from that branch to pick up changes.

| What | Where |
|---|---|
| App shell and tabs | `seller-app.jsx`, `seller/index.html` |
| Screens | `seller-screens.jsx` |
| Matching, fit, landing, shortlist | `seller-match.js` |
| Vinny writes the brief | `seller-vinny.js`, `prompts/seller-brief.txt` |
| Ask Vinny | `seller-ask.js`, `prompts/seller-ask.txt` |
| In-memory storage | `seller-store.js` |
| Build | `buildSeller` in `scripts/build.mjs`; sources in `SELLER_ALL`, `scripts/app-sources.mjs`; output `dist/agency/` |
| Portfolio data | `intake/awsm/`, `npm run seller:catalogue` → `data/seller-awsm.json` |
| The prospect | `seller-prospect.js`, `data/seller-prospect-eloise.json`; `npm run seller:prospect` |
| The brief | `data/seller-brief-eloise-vinny.json`; `npm run seller:brief` |
| Tests | `tests/seller.spec.js` |
| Engineering record | `docs/seller.md`, and the Vinterest Agency section of `CLAUDE.md` |
| Preview | `https://claude-wonderful-knuth-rwxzi.vinterest.pages.dev/agency/` (`?words=vinny` for Vinny's brief) |

The prototype's prospect is Eloise, a real Toronto restaurant, and its portfolio is Authentic's real catalogue with real prices.

## The website

- It goes in `site/seller/` beside `site/teams/`, with its own build script and its own Cloudflare Pages project. Carey creates the Pages project; write the steps down for him.
- It shows the product from the product's own code: real screens, or pictures retaken by a script from the built app, so a change to Seller reaches the site at the next build. `site/teams/` and its scripts (`scripts/site-teams.mjs`, `scripts/site-teams-shots.mjs`) are the pattern.
- It follows `CLAUDE.md`.
- No pull request until Carey says "roll it out".

### Decide with Carey before anything public

- **Whose data the public site shows.** Eloise is a real restaurant and Authentic a real agency, and the screens carry Authentic's prices and stock. Neither has agreed to appear on a public page. Ask Carey whether to show them, or to build the pictures on an invented prospect and portfolio.
- **What to say about price.**
- **Which claims are safe.** Say what Seller does. Don't claim results (more sales, higher close rates): there are no outcomes yet.
