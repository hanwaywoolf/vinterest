# Reddit ads, 2.0 (draft for Carey)

Pictures: `node social/reddit-ads-v2.mjs` writes six ideas in three sizes to `video/reddit-v2/` (not in the repo).
The earlier set (`social/reddit-ads.mjs`, `reddit-thumbs.mjs`, 23 Dec 2026) had four ideas: match, "for me",
the sommelier script and learn. Its screens are from before 2.0, so it shouldn't run any more. No results from
those ads are in the repo; if Reddit's dashboard has them, the best click rate among the four decides which of
the new five gets the most budget.

Reddit shows the headline above the picture, in the advertiser's own words, and people there punish ad-speak.
Each headline below reads like a post title. Button on every ad: Download (Reddit offers it; the link is
vinterest.app/get with `?utm_source=reddit&utm_medium=paid&utm_campaign=<idea>`).

| Idea | Picture says | Headline to type into the ad | Alternate |
|---|---|---|---|
| match (core) | Will you like this wine? | Scan a wine label and it tells you how likely you are to like the bottle, worked out from the wines you've rated. Not a crowd's star average. | Will you like this bottle? A wine app that answers from your own ratings. |
| script (core) | Know what to say to the sommelier. | Never know what to tell the sommelier? This writes one sentence about your taste, from the bottles you've liked, to read out at the table. | What to say when the sommelier asks what you like. |
| shelf (core) | Which bottle on this shelf is yours? | I built a wine app that reads a whole shop shelf in one photo and tells you which bottle you'd like, from your own ratings. | Standing in the wine aisle guessing? Take one photo of the shelf. |
| list (core) | The wine list, ranked for you. | Scan a restaurant wine list and see it ranked by what you've liked before, not by what strangers rated. | Never sure what to order off a wine list? This ranks it for your taste. |
| quiz (test) | Which grape makes Bierzo? | Which grape makes Bierzo? 860 wine questions like this, five levels, free. (It's Mencía.) | How much do you really know about wine? 860 questions, all free. |
| dry (test) | Not drinking? Keep thinking. | Doing Dry January? Learn wine this month instead: quizzes, country courses, a short episode to listen to. No bottle needed. | Dry January is a good month to finally learn what's on a wine label. |

Core first (Carey, 2 Jan): Reddit is people who have never heard of Vinterest, so the ads lead with what the app
is for (a match from your own ratings, from a label, a shelf or a list, and the sommelier script), not with what
2.0 added. The cellar ad was dropped for that reason; quiz and the January line run beside them as small tests.
Budget: most of it on match and shelf in the r/wine group, then script and list.

Notes
- "I built" in the shelf headline is true (one founder) and is the tone Reddit rewards. Drop it if you'd rather not.
- The list ad needs Pro to do what it shows (wine list scanning). The headline doesn't say free; keep it that way.
- The screens show prices in pounds. Fine for the UK; for the US and Canada I can retake them in dollars.
- Where to run them: r/wine is strict about promotion in posts, but ads can target its readers. Also people
  interested in wine, food and drink, and cooking. Set the audience to 21+ if the US is included.
- Age and alcohol: Reddit treats alcohol as a restricted category. An app about wine that sells none has
  generally been accepted, but the account may be asked to confirm; no picture shows anyone drinking.
- Thumbnails (4:3, 1200 x 900, shown about 80 x 60 in the compact feed): `node social/reddit-thumbs-v2.mjs`, one an idea.
- The pictures are drawn at twice Reddit's sizes from screens taken at three times the detail (`video/shots-hd`), and the phone is upright: a turned phone and small compressed screens made the first set soft. Upload the `.jpg` copies; they're under Reddit's 3 MB.

## December's results (3 Dec 2026 to 1 Jan 2027, from Reddit's export)

| Campaign | Spent | Impressions | Clicks | Click rate | Cost a click | Installs tracked |
|---|---|---|---|---|---|---|
| iOS Install | $81.72 | 20,614 | 91 | 0.44% | $0.90 | none |
| Android | $82.52 | 33,556 | 191 | 0.57% | $0.43 | none |

$164 bought 282 clicks and no way to know how many installed. The export is by campaign, so it doesn't say
which of the four pictures did best; Reddit's Ads tab broken down by ad would.

## Counting installs without a new app build

Keep the two campaigns (iPhone and Android) and point each straight at its store with a tagged link. Both stores
then report installs by tag in their own consoles. No SDK, no app update, no privacy notice change.

iPhone campaign (target iOS only). `ct` is the campaign tag, 40 characters at most; `pt` is the provider ID that
App Store Connect gives (App Analytics has a campaign link generator that fills it in):

    https://apps.apple.com/app/apple-store/id6819741453?pt=PROVIDER_ID&ct=reddit-rwine-shelf&mt=8

Read it in App Store Connect, App Analytics, under acquisition sources by campaign. Apple shows a campaign only
once it has a handful of installs, and counts only people who share analytics, so it reads low.

Android campaign (target Android only). The referrer is URL-encoded UTM tags:

    https://play.google.com/store/apps/details?id=app.vinterest&referrer=utm_source%3Dreddit%26utm_medium%3Dpaid%26utm_campaign%3Drwine-shelf

Read it in Play Console's acquisition reports, by UTM source and campaign. It can lag a day or two.

One tag per picture (`rwine-shelf`, `rwine-quiz`, and so on) shows which idea installs, which clicks can't.

What this doesn't give: Reddit itself still won't know about installs, so it can't optimise for them, and there's
no link from an install to what the person did in the app. Both need a measurement SDK in the app (AppsFlyer,
Adjust, Branch and the like), which means a new build, Apple's tracking prompt and a privacy notice change.
Worth it only once the store numbers show Reddit installs are cheap enough to scale.

## Reaching r/wine

In the ad group's targeting choose Communities and add r/wine. Run it as its own ad group, so its numbers aren't
mixed with broader interest targeting, with the shelf and quiz pictures first. Other communities to test in a
second group: the sommelier, natural wine and Costco wine subreddits.

An ad is the only safe way in. r/wine's moderators remove self-promotion posts, and a founder posting about their
own app there risks a ban that would also sour the ad. If you want to be there as yourself, answer questions
helpfully for a few weeks without mentioning the app, or message the moderators and ask what they allow.

## The links to paste into Reddit (provider ID 129566370)

Start with one tag per ad group: Apple shows a campaign only after 5 installs, so a tag per picture can stay
invisible on a small budget.

| Ad group | iPhone campaign link | Android campaign link |
|---|---|---|
| r/wine | `https://apps.apple.com/app/apple-store/id6819741453?pt=129566370&ct=reddit-rwine&mt=8` | `https://play.google.com/store/apps/details?id=app.vinterest&referrer=utm_source%3Dreddit%26utm_medium%3Dpaid%26utm_campaign%3Drwine` |
| Wine interests | `https://apps.apple.com/app/apple-store/id6819741453?pt=129566370&ct=reddit-interests&mt=8` | `https://play.google.com/store/apps/details?id=app.vinterest&referrer=utm_source%3Dreddit%26utm_medium%3Dpaid%26utm_campaign%3Dinterests` |

Later, per picture: replace the tag with `reddit-rwine-shelf`, `reddit-rwine-list`, `reddit-rwine-quiz`,
`reddit-rwine-cellar`, `reddit-rwine-dry` (Apple's limit is 30 characters), and the Android campaign with
`rwine-shelf` and so on.
