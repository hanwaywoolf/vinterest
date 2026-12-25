# The 513: every wine style Vinterest can describe

Brief for the Vinterest Consumer session, from the Ginterest session (Carey, 25 Dec 2026: "Train the wine model on the
513. Make sure you nail that corner to corner."). Nothing in the wine app was changed by this branch: it adds this
page and `docs/wine-513-grid.json`.

## What the 513 is

Vinterest places a wine by its type and three or four traits (`WineDNA.AXES_FOR`), each read as low, mid or high
(`WineDNA.level`: low at 0.40 or under, high at 0.67 or over).

| Type | Traits | Cells |
|---|---|---|
| Red | body, tannins, acidity, sweetness | 81 |
| White | body, acidity, texture, sweetness | 81 |
| Rosé | body, acidity, sweetness | 27 |
| Sparkling | body, acidity, bubbles, sweetness | 81 |
| Orange | body, tannins, acidity, texture | 81 |
| Dessert | body, acidity, sweetness, texture | 81 |
| Fortified | body, tannins, sweetness, texture | 81 |
| | | **513** |

104 of them are corners: no trait at mid (16 for each four-trait type, 8 for rosé).

`docs/wine-513-grid.json` lists all 513 with the app's own words for each (`AXES` and `EVERYDAY`), whether it is a
corner, and which styles in `data/explore-styles.json` land in it.

## Where the app stands today

Measured from `data/explore-styles.json` (51 styles) against the grid:

| | Cells | With a style whose profile gives every trait | With any style consistent with it | Corners with any style |
|---|---|---|---|---|
| Red | 81 | 0 | 27 | 4 of 16 |
| White | 81 | 0 | 12 | 2 of 16 |
| Rosé | 27 | 1 | 1 | 0 of 8 |
| Sparkling | 81 | 0 | 27 | 4 of 16 |
| Orange | 81 | 0 | 6 | 0 of 16 |
| Dessert | 81 | 0 | 12 | 2 of 16 |
| Fortified | 81 | 0 | 36 | 8 of 16 |
| **All** | **513** | **1** | **121** | **20 of 104** |

- Only one style of 51 has a profile on every trait of its type. Sweetness is missing from 23, texture from 24,
  bubbles from 5 (every sparkling style), tannins from 4.
- 392 cells have no style at all. A drinker whose palate lands in one gets nothing from Explore Next that is theirs.
- 84 of 104 corners have nothing. The corners are where a palate is most distinct, and where a match matters most.

These counts are from the data only. How scans place real wines on the traits was not measured.

## What "trained on the 513" means: done when

1. **Every explore style is pinned.** Each of the 51 gives a value for every trait of its type.
2. **Every cell is decided.** Each of the 513 is one of: *real* (it names at least one anchor: a style, with region
   and grape, that a shop sells), *rare* (exists, hard to find: says what and where), or *not a wine* (a bone-dry
   dessert wine): it names the nearest real cell and the one trait that differs. No cell is left blank, and all 104
   corners are decided by hand, not by rule.
3. **Every real cell has an anchor in the catalogue**, so Explore Next can answer for any palate. Styles are added
   until that holds; a rare cell may share its neighbour's.
4. **A palate always gets an answer.** For a profile in any cell, the app says what that style is in the app's words,
   names its anchor, and, where the cell is not a wine, says so and offers the nearest real one.
5. **Scans read to the same scale.** The label prompt carries reference wines per type at low, mid and high for each
   trait (taken from the anchors), so two scans of similar wines land in the same cell. Check with a set of known
   wines before and after.
6. **A test walks all 513**: each has a decision; each real cell has an anchor in `explore-styles.json`; each trait
   word exists; the sentence the app writes for a wine in that cell is never empty and never says "undefined".

## Cautions

- Wine facts in the anchors are editorial: have someone who knows wine read the 104 corners at least.
- Most of the 513 are not equally common. Don't let coverage flatten Explore Next into showing oddities: rank real
  before rare, and weight by what shops near the drinker sell.
- Vintage, grape and region are outside the 513 on purpose. This is the taste space only.
