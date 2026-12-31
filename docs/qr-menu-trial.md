# QR menu scan: what the trial measured (17 to 18 Dec 2026)

Parked. The idea: scan a restaurant's QR code, read the menu at its link, and bring the wines in as a list scan does.

## The design that was measured

1. The phone decodes the QR code; the Worker fetches the link (the Agency fetcher, `handleAgencyFetch`, already does this safely).
2. The page's or PDF's text is cut to the lines that look like wine (a vintage, or a wine word), with a line either side.
3. Claude gets the lines numbered and answers one short line per wine: `line number|type|region|country|grape|style`. The name, year and price come from the printed line, so the answer is about 15 tokens a wine.

The prompt has to say that a heading, a page number or a note never ends the list: without it the small model stopped at a section heading (33 of 109 wines in one chunk).

## Cost, on seven real menus

Read from The Barbary's and Canoe's own sites and Langdon Hall's wine list, 150 lines a call.

| Menu | Wines | Small model (Haiku 5.5, thinking off) | Time |
|---|---|---|---|
| Food menu PDF | 0 | under 0.01 cents | under 1s |
| Drinks PDF | 5 | 0.04 cents | 3s |
| Web page menu | 22 | 0.06 cents | 3s |
| Bar menu PDF | 35 | 0.13 cents | 9s |
| Wine list, 14 pages | 344 | 0.55 cents | 30s |
| Wine list, 34 pages | 528 | 0.83 cents | 41s |
| First 900 lines of a 50-page list | 806 | 1.2 cents | 63s |

Priced at $0.10 in and $0.50 out per million tokens. The current model (Sonnet 5.5) on the same text with the same compact answer came to about 0.024 cents a wine: 1.5 cents for a 60-wine menu, about 8 cents for 344 wines. As full JSON it was 7.5 to 8.9 cents per 150 lines.

Haiku 5.5 thinks by default and bills the thinking as output: before it was switched off, every call used its whole 8,192-token cap for about 700 tokens of answer. `modelOptions` in `_worker.js` now sends `thinking: {type: "disabled"}` for it.

## Finding the wines

Against lines that look like a priced wine, the small model missed one of 344 at The Barbary (an alcohol-free sparkling) and none at Canoe or Langdon Hall. Grapes and regions were spot-checked, not verified row by row.

## Style figures: the reason it is parked

The match needs body, tannins and acidity. Scored on 403 wines against the current model's figures ("close" is within about one step a trait):

| Style from | Close to the current model |
|---|---|
| Small model, clearer wording | 44% (it gave nearly half of all wines one figure, copied from the prompt's example) |
| A table of typical figures by grape, nudged for cool and warm regions | 51% |
| The current model asked a second time | 83% |

Put through `TasteMatch` on the same wines:

| Drinker | Style from | Match % moves by | Within 10 points | Same verdict |
|---|---|---|---|---|
| 106 rated wines | current model, twice | 3.0 | 91% | 93% |
| | small model | 3.5 | 95% | 94% |
| | grape table | 4.2 | 90% | 89% |
| 12 rated reds | current model, twice | 6.0 | 81% | 96% |
| | small model | 13.6 | 58% | 72% |
| | grape table | 16.2 | 51% | 77% |

The grape table fails where the grape does not give the style: Château Musar read as a heavy Cabernet (18% against 85 to 91%), Amarone as a light Corvina (96% against 39%).

## If it is picked up again

- Use the current model's compact read and cap the wines read; drop the grape table.
- Untested: extracting PDF text inside the Worker (the trial used `pdftotext` on a laptop), decoding a QR code on an iPhone (Safari has no built-in reader for a web page), menu apps drawn by script, and sites that refuse automated readers. Two-column PDFs put a cocktail and a wine on one line.
- A screenshot of the menu, picked from the gallery in List mode, already does this for a short menu.

## A finding about today's list scan

For the 12-rating drinker, two runs of the current model on the same lines moved one wine's match by 38 points and shared two of a list's top five picks. A photographed list has the same noise.
