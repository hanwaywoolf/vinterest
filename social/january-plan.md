# January 2027: proposed social plan (draft for Carey)

Nothing here is posted, scheduled or rendered yet. TikTok and Instagram first. Dates assume the announcement
goes out Tuesday 5 January; everything shifts with it.

## What I can't tell you

Nobody can promise a post takes off. What this plan does is make about 20 well-aimed attempts in four weeks,
across four formats, and read the numbers every Monday so week 3 looks like what worked in weeks 1 and 2.

Decided with Carey, 1 Jan: five posts a week, each video to both platforms, posted by hand. Both accounts exist
and are small, both @vinterest.app. January's filmed posts are real bottles on a counter
or in hand, no face; Carey appears on camera as the founder from February. The polished films carry the
announcement; the bottle clips are where the reach is most likely to come from.

## January's two themes

"Not drinking? Keep thinking" for people doing Dry January (the quiz posts), and "Scanuary: scan it before you open it"
for people who aren't (the Saturday bottle clips). Lines, cautions and week 1 captions are in
`social/january-batch-1.md`.

## The four series

**1. Can you answer this?** (3 a week; no filming; I build it)
One question from the checked banks, four options, a five-second countdown, the answer, then the fact.
About 12 seconds, loops well, and gives people a reason to comment. Built as one Remotion template in the 2.0
look so a new post is a line of data. The questions come from `data/region-deep.json` (Bordeaux 101, Burgundy
80, Champagne 23 so far) and Wine Basics. The posts never say the region banks are in the app; the call to
action is the 860 Wine Basics questions, which are live and free. The same question goes to Instagram Stories
as a quiz sticker (you add the sticker by hand).

**2. Scanuary: it said, I said.** (1 to 2 a week; needs your hands, a bottle and your phone; face optional)
Scan a real bottle. The app says what you'd likely give it. Cut. Show what you rated it. The gap between the
two is the hook, and it's the one thing no ratings app can show. No drinking on camera is needed: pour, cut,
rating dial. Uses a bottle you're happy to show, never your history unless you say so.

**3. What's new in 2.0.** (week 1 daily, then weekly; exists already)
The announcement film, then one feature film a day: Cellar, PodGlass, Courses, Matching, Questions. After
week 1, the before/after wipe of Home and "what shade is your app?" as a prompt for people to post their own.

**4. Friday: which one tonight?** (weekly; can be screen-only or filmed)
Three bottles, one dinner. The cellar picks one and says why in plain words. Teaches a pairing rule each time.

Later, when the region banks ship: **a region a week** ("Burgundy is live"), with that week's quiz posts drawn
from it. Not in January unless the release lands.

## Calendar

Rebalanced 2 Jan (Carey): 2.0 features lead the first week, for people who already follow. From the 11th the
Monday slot and most of the last fortnight are the app's core, since most people who see a post have never heard
of Vinterest: the match, WineDNA, the sommelier script, Vinny. The 860 questions film went out on Sat 2 Jan. The
Saturday Scanuary clips are core too: they show the match on a real bottle.

| Date | TikTok + Reels | Needs you filming? |
|---|---|---|
| Tue 5 | Vinterest 2.0 announcement film (27s) + pinned comment | No |
| Wed 6 | Feature: the new look, Home before/after | No |
| Thu 7 | Quiz #1 (Bordeaux, easy) | No |
| Fri 8 | Feature: your cellar, "which one tonight?" | No |
| Sat 9 | It said, I said #1 | Yes |
| Mon 11 | Core: will you like this wine? The match from a label | No |
| Tue 12 | Quiz #2 (Champagne myth) | No |
| Wed 13 | Feature: PodGlass, with the voice clip | No |
| Thu 14 | Quiz #3 (Burgundy) | No |
| Fri 15 | Which one tonight? #2 | Optional |
| Sat 16 | It said, I said #2 | Yes |
| Mon 18 | Core: your WineDNA, your taste worked out from your ratings | No |
| Tue 19 | Quiz #4 (harder) | No |
| Wed 20 | "One bad bottle used to sink a grape": better matching | No |
| Thu 21 | Quiz #5 | No |
| Fri 22 | Feature: country courses | No |
| Sat 23 | It said, I said #3 (shelf scan in a shop, if the shop allows filming) | Yes |
| Mon 25 | Core: the sommelier script, what to say at the table | No |
| Tue 26 | Quiz #6 | No |
| Wed 27 | Core carousel: how your match is worked out | No |
| Thu 28 | Quiz #7 | No |
| Fri 29 | Core: ask Vinny, answers from your own wines | No |
| Sat 30 | Your month in wine (the report lands around now) | No |

February adds founder-to-camera posts: why the app exists, and answering the comments the quiz posts collect.

## First batch: hooks

The hook is the on-screen text in the first second. Each has a second line to test against it.

Announcement
1. "Your wine app just changed, and it changed to match you." / "No two people's Vinterest look the same now."
2. Home before/after: "Same app. Same wines. Yesterday and today." / "We redrew every screen around your taste."

Quiz (answers and facts are the bank's own, all checked)
3. "Which grape is planted most in Bordeaux?" Options Merlot, Cabernet Sauvignon, Sémillon, Petit Verdot. Second line: "Most people pick Cabernet." Answer: Merlot, about two thirds of the red vineyards.
4. "Did Dom Pérignon invent Champagne?" Built from the Hautvillers question. Answer: no, that's a popular myth; he improved the blending.
5. "Chablis is closer to Champagne than to the rest of Burgundy. True?" Answer: true, which is why it's so crisp.
6. "A rosé made by mixing red wine into white. Where is that normal?" Answer: Champagne, where most rosé is made that way.
7. "One château was promoted to First Growth. In which year?" 1855, 1922, 1973, 1986. Answer: 1973, Mouton Rothschild. (A hard one for the keen crowd; these get shared.)
8. "One village in Burgundy is allowed to grow Sauvignon Blanc. Which?" Answer: Saint-Bris.
9. "What goes with a Left Bank Bordeaux: lamb, oysters, noodle soup or lemon sorbet?" Easy on purpose, so everyone can comment. Answer: roast lamb.

It said, I said
10. "The app says I'll give this about 91. Let's see." / "It's never tasted this wine. It still thinks it knows what I'll give it."
11. In a shop: "One photo of this shelf. Which bottle is mine?"

Cellar and the rest
12. "Three bottles at home. Roast chicken tonight. Which one?"
13. "One bad Pinot Noir used to ruin every Pinot after it. We fixed that."
14. "Dry January? You can still get better at wine." (Quizzes, courses and PodGlass, no bottle opened.)
15. "What shade is your wine app? Mine went deep red."

## What I'd build first, once you say go

1. The quiz template in `social/v2-film` and the first three quiz videos. No cost, a few hours of work.
2. Render the six existing films and check every frame against the clear area before you see them.
3. Shot lists for "It said, I said": bottle on a counter or in hand, no face.
4. Captions for week 1 for both platforms, reusing the store listing's wording.

## Measuring

Each Monday, from the numbers you send me (screenshots of each platform's own analytics are enough):
three-second hold, average watch time against length, shares and saves per view, comments, profile visits,
and taps on vinterest.app/get (tagged per platform with `utm_source`). The rule: whichever series has the best
shares-per-view after two weeks gets the extra slot.

## Costs

Everything above is free to make except: a new AI voice clip (PodGlass already has one), any generated image
or video, and paid promotion. None is in the plan. I'll give you the figure before proposing any.
