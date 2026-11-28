// Writes the invented restaurant and the invented agency portfolio the Vinterest Agency website shows
// (site/agency/demo/prospect.json and portfolio.json). Run with `npm run site:agency:data`.
//
// The public site never shows a real prospect or a real agency's prices and stock (Carey, 28 Nov 2026), so its
// pictures are taken on these two: Thistle & Rye, a Toronto restaurant that doesn't exist, and Copperline Wine
// Agency, an Ontario agency that doesn't exist, with made-up producers throughout. The files have the shapes the
// app's own have (data/seller-prospect-<seed>.json, data/seller-awsm.json), and scripts/site-agency.mjs puts
// them in the app's place when it bundles the app for the site. The rows below are the source: edit them here and
// run this again, then `npm run site:agency:shots`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'site/agency/demo');
const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* ---------- the restaurant ---------- */
// [section, producer, name, vintage, type, region, country, grapes, how sure of the grapes, glass, bottle,
//  style (body, acidity, tannin, sweetness), what a bottle costs in a shop (0: no figure), anything else printed]
const W = [
  ['Sparkling', 'Borgo Alvise', 'Prosecco Brut', 0, 'sparkling', 'Veneto', 'Italy', ['Glera'], 'label', 15, 68, [2, 3, 0, 2], 19],
  ['Sparkling', 'Domaine Aubrée', 'Crémant de Loire Brut', 0, 'sparkling', 'Loire Valley', 'France', ['Chenin Blanc', 'Chardonnay'], 'typical', 0, 78, [3, 4, 0, 1], 25],
  ['Sparkling', "Ca' Morandi", 'Franciacorta Brut', 0, 'sparkling', 'Franciacorta', 'Italy', ['Chardonnay', 'Pinot Noir'], 'typical', 0, 120, [3, 4, 0, 1], 42],
  ['Sparkling', 'Champagne Lucien Vauthier', 'Brut Réserve', 0, 'sparkling', 'Champagne', 'France', ['Pinot Noir', 'Chardonnay', 'Pinot Meunier'], 'known', 0, 145, [3, 4, 0, 1], 62],
  ['Sparkling', 'Champagne Lucien Vauthier', 'Brut Rosé', 0, 'sparkling', 'Champagne', 'France', ['Pinot Noir', 'Chardonnay'], 'known', 0, 185, [3, 4, 0, 1], 0],
  ['Rosé', 'Mas Cendrée', "Pays d'Oc Rosé", 2025, 'rosé', 'Languedoc', 'France', ['Grenache', 'Cinsault'], 'typical', 15, 65, [2, 3, 0, 1], 18],
  ['Rosé', 'Sixteen Mile Bench', 'Cabernet Franc Rosé', 2025, 'rosé', 'Niagara Peninsula', 'Canada', ['Cabernet Franc'], 'label', 0, 70, [2, 4, 0, 1], 21],
  ['Rosé', 'Domaine de la Combe Rousse', 'Tavel', 2024, 'rosé', 'Tavel, Rhône Valley', 'France', ['Grenache', 'Cinsault', 'Syrah'], 'typical', 0, 78, [3, 3, 1, 1], 26],
  ['White', 'Corte Salvina', 'Pinot Grigio delle Venezie', 2025, 'white', 'Veneto', 'Italy', ['Pinot Grigio'], 'label', 14, 60, [2, 3, 0, 1], 16],
  ['White', 'Domaine du Clos Mérot', 'Touraine Sauvignon', 2024, 'white', 'Touraine, Loire Valley', 'France', ['Sauvignon Blanc'], 'label', 16, 68, [2, 4, 0, 1], 20],
  ['White', 'Pazo Lourido', 'Albariño', 2024, 'white', 'Rías Baixas', 'Spain', ['Albariño'], 'label', 17, 72, [2, 4, 0, 1], 23],
  ['White', 'Domaine Chantevigne', 'Chablis', 2023, 'white', 'Chablis, Burgundy', 'France', ['Chardonnay'], 'label', 22, 98, [3, 5, 0, 1], 34],
  ['White', 'Cantina Fornace', 'Soave Classico', 2024, 'white', 'Veneto', 'Italy', ['Garganega'], 'typical', 0, 64, [2, 3, 0, 1], 18],
  ['White', 'Sixteen Mile Bench', 'Riesling', 2023, 'white', 'Niagara Peninsula', 'Canada', ['Riesling'], 'label', 0, 66, [2, 5, 0, 2], 20],
  ['White', "Podere Sant'Elmo", 'Verdicchio dei Castelli di Jesi Classico', 2023, 'white', 'Marche', 'Italy', ['Verdicchio'], 'label', 0, 68, [3, 4, 0, 1], 0],
  ['White', 'Poggio Marino', 'Vermentino di Sardegna', 2024, 'white', 'Sardinia', 'Italy', ['Vermentino'], 'label', 0, 70, [2, 3, 0, 1], 21],
  ['White', 'Te Awanui', 'Sauvignon Blanc', 2025, 'white', 'Marlborough', 'New Zealand', ['Sauvignon Blanc'], 'label', 0, 70, [2, 5, 0, 1], 21],
  ['White', 'Weingut Steinfeld', 'Grüner Veltliner Federspiel', 2024, 'white', 'Wachau', 'Austria', ['Grüner Veltliner'], 'label', 0, 74, [2, 4, 0, 1], 24],
  ['White', 'Tenuta Collefiore', 'Gavi di Gavi', 2024, 'white', 'Gavi, Piedmont', 'Italy', ['Cortese'], 'typical', 0, 76, [2, 4, 0, 1], 0],
  ['White', 'Domaine Paul Renaudat', 'Mâcon-Villages', 2023, 'white', 'Mâcon, Burgundy', 'France', ['Chardonnay'], 'label', 0, 82, [3, 3, 0, 1], 27],
  ['White', 'Domaine Huard-Lambert', 'Vouvray Sec', 2022, 'white', 'Vouvray, Loire Valley', 'France', ['Chenin Blanc'], 'label', 0, 88, [3, 4, 0, 2], 0],
  ['White', 'Terre del Cratere', 'Etna Bianco', 2023, 'white', 'Etna, Sicily', 'Italy', ['Carricante'], 'typical', 0, 95, [3, 4, 0, 1], 33],
  ['White', 'Domaine Gilles Morand', 'Sancerre', 2019, 'white', 'Sancerre, Loire Valley', 'France', ['Sauvignon Blanc'], 'label', 0, 110, [2, 5, 0, 1], 38],
  ['White', 'Domaine Paul Renaudat', 'Pouilly-Fuissé', 2022, 'white', 'Pouilly-Fuissé, Burgundy', 'France', ['Chardonnay'], 'label', 0, 125, [4, 3, 0, 1], 46],
  ['White', 'Domaine Féraud-Colin', 'Meursault', 2021, 'white', 'Meursault, Burgundy', 'France', ['Chardonnay'], 'label', 0, 240, [4, 3, 0, 1], 98],
  ['Red', 'Cantina Roccabruna', "Montepulciano d'Abruzzo", 2023, 'red', 'Abruzzo', 'Italy', ['Montepulciano'], 'label', 14, 60, [3, 3, 3, 1], 0],
  ['Red', 'Domaine de la Combe Rousse', 'Côtes du Rhône', 2023, 'red', 'Rhône Valley', 'France', ['Grenache', 'Syrah'], 'typical', 16, 68, [3, 3, 3, 1], 21],
  ['Red', 'Fattoria Le Rughe', 'Chianti Classico', 2022, 'red', 'Chianti Classico, Tuscany', 'Italy', ['Sangiovese'], 'label', 19, 82, [3, 4, 3, 1], 28],
  ['Red', 'Sixteen Mile Bench', 'Cabernet Franc', 2022, 'red', 'Niagara Peninsula', 'Canada', ['Cabernet Franc'], 'label', 0, 72, [3, 4, 3, 1], 23],
  ['Red', 'Domaine des Grillons', 'Morgon', 2023, 'red', 'Morgon, Beaujolais', 'France', ['Gamay'], 'label', 0, 78, [2, 4, 2, 1], 26],
  ['Red', 'Cascina Bertolo', "Barbera d'Alba", 2023, 'red', 'Alba, Piedmont', 'Italy', ['Barbera'], 'label', 0, 80, [3, 4, 2, 1], 0],
  ['Red', 'Corte Salvina', 'Valpolicella Ripasso Superiore', 2021, 'red', 'Valpolicella, Veneto', 'Italy', ['Corvina', 'Rondinella'], 'typical', 0, 84, [4, 3, 3, 1], 29],
  ['Red', 'Bench Road Cellars', 'Pinot Noir', 2022, 'red', 'Twenty Mile Bench, Niagara Peninsula', 'Canada', ['Pinot Noir'], 'label', 0, 88, [2, 4, 2, 1], 32],
  ['Red', 'Cascina Bertolo', 'Langhe Nebbiolo', 2022, 'red', 'Langhe, Piedmont', 'Italy', ['Nebbiolo'], 'label', 0, 92, [3, 4, 4, 1], 0],
  ['Red', 'Podere Il Cerreto', 'Rosso di Montalcino', 2022, 'red', 'Montalcino, Tuscany', 'Italy', ['Sangiovese'], 'label', 0, 95, [3, 4, 3, 1], 34],
  ['Red', 'Bodegas Valdehierro', 'Rioja Reserva', 2019, 'red', 'Rioja', 'Spain', ['Tempranillo'], 'typical', 0, 98, [4, 3, 3, 1], 36],
  ['Red', 'Domaine Aymard', 'Crozes-Hermitage', 2022, 'red', 'Crozes-Hermitage, Rhône Valley', 'France', ['Syrah'], 'label', 0, 99, [4, 3, 3, 1], 0],
  ['Red', 'Bodegas Peña Alta', 'Ribera del Duero Crianza', 2021, 'red', 'Ribera del Duero', 'Spain', ['Tempranillo'], 'typical', 0, 102, [4, 3, 4, 1], 38],
  ['Red', 'Domaine Vincent Laurier', 'Bourgogne Pinot Noir', 2022, 'red', 'Burgundy', 'France', ['Pinot Noir'], 'label', 0, 105, [2, 4, 2, 1], 0],
  ['Red', 'Château Belle Rive', 'Saint-Émilion Grand Cru', 2018, 'red', 'Saint-Émilion, Bordeaux', 'France', ['Merlot', 'Cabernet Franc'], 'typical', 0, 165, [4, 3, 4, 1], 68],
  ['Red', 'Clos des Mûriers', 'Châteauneuf-du-Pape', 2020, 'red', 'Châteauneuf-du-Pape, Rhône Valley', 'France', ['Grenache', 'Syrah', 'Mourvèdre'], 'typical', 0, 170, [5, 2, 3, 1], 72],
  ['Red', 'Cascina Bertolo', 'Barolo', 2019, 'red', 'Barolo, Piedmont', 'Italy', ['Nebbiolo'], 'label', 0, 210, [4, 4, 5, 1], 0],
  ['Red', 'Podere Il Cerreto', 'Brunello di Montalcino', 2018, 'red', 'Montalcino, Tuscany', 'Italy', ['Sangiovese'], 'label', 0, 260, [4, 4, 4, 1], 110],
  ['Red', 'Château Lagrave-Ducasse', 'Margaux', 2016, 'red', 'Margaux, Bordeaux', 'France', ['Cabernet Sauvignon', 'Merlot'], 'typical', 0, 320, [4, 3, 4, 1], 0],
  ['Large Format', 'Fattoria Le Rughe', 'Chianti Classico Riserva', 2019, 'red', 'Chianti Classico, Tuscany', 'Italy', ['Sangiovese'], 'label', 0, 0, [4, 4, 4, 1], 0, 'Magnum (1.5L) only, $330'],
  ['Large Format', 'Champagne Lucien Vauthier', 'Brut Réserve Magnum', 0, 'sparkling', 'Champagne', 'France', ['Pinot Noir', 'Chardonnay', 'Pinot Meunier'], 'known', 0, 0, [3, 4, 0, 1], 0, 'Magnum (1.5L) only, $390'],
  ['Dessert Wine', 'Château Les Tuileries', 'Sauternes', 2018, 'dessert', 'Sauternes, Bordeaux', 'France', ['Sémillon', 'Sauvignon Blanc'], 'typical', 15, 0, [4, 4, 0, 5], 0, '2oz glass'],
];
const wid = (r) => 'w-' + slug(r[1].replace(/^(Champagne|Domaine|Château|Cantina|Bodegas|Fattoria|Podere|Tenuta|Weingut|Cascina) /, '') + ' ' + r[2]);
const wines = W.map((r) => ({ id: wid(r), section: r[0], producer: r[1], name: r[2], ...(r[3] ? { vintage: r[3] } : {}), type: r[4], region: r[5], country: r[6], grapes: r[7], grapes_basis: r[8],
  ...(r[9] ? { glass: '$' + r[9] } : {}), ...(r[10] ? { bottle: '$' + r[10] } : {}), ...(r[13] ? { other: r[13] } : {}) }));
const byName = (needle) => { const all = W.filter((r) => `${r[1]} ${r[2]}`.includes(needle)), ends = all.filter((r) => `${r[1]} ${r[2]}`.endsWith(needle)), hit = ends.length === 1 ? ends : all; if (hit.length !== 1) throw new Error(`wine "${needle}" matches ${hit.length}`); return wid(hit[0]); };

// [section, name, what the menu prints, price, the main thing, flavours, the three wines we'd pour (needle, why), by the glass, avoid]
const D = [
  ['Starters', 'East Coast Oysters', 'Half dozen, apple mignonette, fresh horseradish', 24, 'oyster', ['briny', 'delicate', 'fresh'],
    [['Chantevigne Chablis', 'Chablis has the salt and the cut that a raw oyster wants, and nothing that gets in its way.'], ['Crémant de Loire', 'Fine bubbles and Chenin acidity scrub the brine and keep the next oyster fresh.'], ['Touraine Sauvignon', 'Sharp and herbal, it does the job of a squeeze of lemon.']], 'Chantevigne Chablis', 'Bertolo Barolo'],
  ['Starters', 'Beef Tartare', 'Cured egg yolk, pickled shallot, rye crisps', 23, 'beef', ['rich', 'savoury', 'sharp'],
    [['Morgon', 'Light, bright Gamay lifts raw beef where a heavy red would flatten it.'], ["Pays d'Oc Rosé", 'A dry rosé has enough fruit for the beef and enough freshness for the pickle.'], ['Franciacorta', 'Bubbles and a little richness meet the yolk and clean up after it.']], "Pays d'Oc Rosé", 'Meursault'],
  ['Starters', 'Burrata & Roasted Squash', 'Brown butter, crispy sage, pumpkin seed', 22, 'burrata', ['creamy', 'sweet', 'nutty'],
    [['Mâcon-Villages', 'Round, unoaked Chardonnay sits with the cream and the brown butter without adding weight.'], ['Verdicchio', 'A little almond in the wine picks up the pumpkin seed.'], ['Soave Classico', 'Soft and gentle, it lets the squash stay sweet.']], 'Pinot Grigio', 'Bertolo Barolo'],
  ['Starters', 'Grilled Octopus', 'Romesco, fingerling potato, charred lemon', 26, 'octopus', ['smoky', 'savoury', 'bright'],
    [['Albariño', 'Salty, peachy Albariño is what the Spanish coast pours with octopus.'], ["Pays d'Oc Rosé", 'Dry rosé stands up to the romesco and the char.'], ['Etna Bianco', 'Volcanic and lemony, with the grip for smoke.']], 'Albariño', 'Margaux'],
  ['Starters', 'Chicory Caesar', 'White anchovy, aged gouda, sourdough crumb', 18, 'chicory', ['bitter', 'salty', 'sharp'],
    [['Grüner Veltliner', 'Peppery and crisp, Grüner handles bitter leaves and anchovy better than most whites.'], ['Touraine Sauvignon', 'High acidity cuts the dressing.'], ['Bench Cabernet Franc Rosé', 'A crisp local rosé, with the fruit to soften bitter leaves.']], 'Touraine Sauvignon', 'Brunello'],
  ['Pasta', 'Ricotta Gnudi', 'Brown butter, lemon, toasted hazelnut', 27, 'ricotta', ['rich', 'nutty', 'delicate'],
    [['Pouilly-Fuissé', 'Ripe, lightly oaked Chardonnay echoes the brown butter and the hazelnut.'], ['Mâcon-Villages', 'The same grape in a lighter key, for a guest who wants less oak.'], ['Gavi di Gavi', 'Lean and lemony, it keeps a rich plate moving.']], 'Chantevigne Chablis', 'Ribera del Duero'],
  ['Pasta', 'Rigatoni, Lamb Ragù', 'Pecorino, mint, Calabrian chili', 29, 'lamb', ['rich', 'savoury', 'spicy'],
    [['Le Rughe Chianti Classico', "Sangiovese's acidity is made for a tomato and meat sauce."], ["Montepulciano d'Abruzzo", 'Soft, dark fruit that takes the chili in its stride.'], ['Rosso di Montalcino', 'More depth than the Chianti, for a table ordering by the bottle.']], 'Le Rughe Chianti Classico', 'Gilles Morand Sancerre'],
  ['Mains', 'Wood-Fired Half Chicken', 'Roasting jus, charred lemon, bitter greens', 36, 'chicken', ['savoury', 'smoky', 'bright'],
    [['Pouilly-Fuissé', 'Roast chicken and ripe Chardonnay is as safe as pairing gets.'], ['Bourgogne Pinot Noir', 'For the table that wants red: light enough not to bury the bird.'], ['Mâcon-Villages', 'The easy bottle for two.']], 'Chantevigne Chablis', 'Bertolo Barolo'],
  ['Mains', 'Lake Erie Pickerel', 'Beurre blanc, melted leeks, dill', 38, 'pickerel', ['delicate', 'buttery', 'fresh'],
    [['Chantevigne Chablis', 'Its acidity runs straight through the beurre blanc.'], ['Pouilly-Fuissé', 'Richer, for a guest who likes their white to match the butter.'], ['Vouvray Sec', 'Chenin has the texture for the sauce and the freshness for the fish.']], 'Chantevigne Chablis', 'Châteauneuf-du-Pape'],
  ['Mains', 'Dry-Aged Ribeye, 14oz', 'Bone marrow butter, frites, watercress', 68, 'beef', ['rich', 'savoury', 'charred'],
    [['Saint-Émilion Grand Cru', 'Ripe Merlot with enough tannin for the fat of a ribeye.'], ['Ribera del Duero', 'Dark, firm Tempranillo: steak wine, and under the Bordeaux in price.'], ['Bertolo Barolo', 'The big-night bottle, with the grip for dry-aged beef.']], 'Côtes du Rhône', 'Pinot Grigio'],
  ['Mains', 'Heritage Pork Chop', 'Apple mostarda, braised red cabbage', 42, 'pork', ['savoury', 'sweet', 'tangy'],
    [['Rioja Reserva', 'Mellow, oak-aged Tempranillo likes pork and anything sweet-and-sour.'], ['Bench Cabernet Franc', 'A local red with the freshness for the mostarda.'], ['Vouvray Sec', 'The white choice: apple in the glass and on the plate.']], 'Côtes du Rhône', 'Te Awanui'],
  ['Mains', 'Duck Breast', 'Sour cherry, celery root, jus', 44, 'duck', ['rich', 'gamey', 'tart'],
    [['Bourgogne Pinot Noir', 'Pinot Noir and duck, with cherry on both sides.'], ['Bench Road Cellars Pinot Noir', 'The same idea from Niagara, a little riper.'], ['Rosso di Montalcino', 'Sangiovese has the sour-cherry note built in.']], 'Le Rughe Chianti Classico', 'Corte Salvina Pinot Grigio'],
  ['Mains', 'Braised Short Rib', 'Red wine, soft polenta, horseradish', 46, 'beef', ['rich', 'savoury', 'deep'],
    [['Crozes-Hermitage', 'Peppery Syrah has the weight for a braise and the spice for horseradish.'], ['Valpolicella Ripasso', 'Rich and plummy, it tastes like the braising liquid.'], ['Rioja Reserva', 'Softer tannin for a guest who finds Syrah too much.']], "Montepulciano d'Abruzzo", 'Gavi di Gavi'],
  ['Mains', 'Salt-Baked Celeriac', 'Mushroom jus, hazelnut, parsley oil', 29, 'celeriac', ['earthy', 'nutty', 'savoury'],
    [['Langhe Nebbiolo', 'Earthy and firm, it treats the celeriac like a piece of meat.'], ['Verdicchio', 'The white choice, with the nuttiness to match.'], ['Bench Road Cellars Pinot Noir', 'Mushroom and Pinot Noir rarely miss.']], 'Le Rughe Chianti Classico', 'Te Awanui'],
  ['Desserts', 'Dark Chocolate Budino', 'Salted caramel, crème fraîche', 14, 'chocolate', ['sweet', 'rich', 'bitter'], [['Sauternes', 'The one sweet wine on the list.']], 'Sauternes', null],
  ['Desserts', 'Sticky Toffee Pudding', 'Toffee sauce, vanilla ice cream', 14, 'toffee', ['sweet', 'rich', 'warm'], [['Sauternes', 'The one sweet wine on the list.']], 'Sauternes', null],
  ['Desserts', 'Lemon Posset', 'Shortbread, macerated berries', 13, 'lemon', ['sweet', 'tart', 'creamy'], [['Sauternes', 'Honey and citrus beside lemon cream.']], 'Sauternes', null],
];
const dishes = D.map((r) => ({ id: 'd-' + slug(r[1].replace(/,.*$/, '')), section: r[0], name: r[1], desc: r[2], price: '$' + r[3], main: r[4], flav: r[5] }));
const pairings = Object.fromEntries(D.map((r, k) => [dishes[k].id, { best: r[6].map(([n, why]) => ({ id: byName(n), why })), glass: { id: byName(r[7]) }, ...(r[8] ? { avoid: { id: byName(r[8]) } } : {}) }]));

const cocktails = [
  ['House Cocktails', 'Thistle Spritz', ['gin', 'elderflower', 'prosecco', 'soda'], 17],
  ['House Cocktails', 'Rye & Honey', ['Canadian rye whisky', 'honey', 'lemon', 'thyme'], 18],
  ['House Cocktails', 'Orchard Sour', ['Cognac', 'apple', 'lemon', 'egg white'], 19],
  ['Classics', 'Old Fashioned', ['bourbon', 'demerara', 'bitters'], 18],
  ['Classics', 'Daiquiri', ['aged rum', 'lime', 'sugar'], 16],
  ['Classics', 'Penicillin', ['blended Scotch', 'ginger', 'honey', 'lemon', 'a float of single malt'], 19],
  ['Classics', 'Negroni', ['gin', 'Campari', 'sweet vermouth'], 17],
  ['Zero Proof', 'Garden Tonic', ['cucumber', 'basil', 'lime', 'tonic'], 11],
].map((r) => ({ id: 'c-' + slug(r[1]), section: r[0], name: r[1], ingredients: r[2], price: '$' + r[3] }));

const prospect = {
  venue: { name: 'Thistle & Rye', city: 'Toronto', country: 'CA', style: 'Wood-fired kitchen and wine bar', currency: { sym: '$', code: 'CAD' },
    about: 'Thistle & Rye is an invented restaurant, written for the Vinterest Agency website. A wood-fired kitchen and wine bar in Toronto with one short menu (five starters, two pastas, seven mains, three desserts), ten wines by the glass and a list of 48 that leans to France and Italy with a few bottles from Niagara. Prices are in Canadian dollars.' },
  source: 'An invented wine list, cocktail list and menu, written for the Vinterest Agency website.',
  wines, dishes, cocktails,
  analysis: { at: Date.UTC(2026, 10, 28), styles: Object.fromEntries(W.map((r, k) => [wines[k].id, { body: r[11][0], acid: r[11][1], tannin: r[11][2], sweet: r[11][3] }])),
    retail: Object.fromEntries(W.map((r, k) => [wines[k].id, r[12]]).filter(([, v]) => v)), pairings },
};

/* ---------- the portfolio ---------- */
const LISTING = { Core: 'LCBO general list', Vint: 'Vintages', CONS: 'Consignment', SPCHS: 'Specialty', SLQ: 'Specialty spirits' };
const HOUSES = {
  'Quinta do Seixal': 'A family quinta on the north bank of the Douro above Pinhão, farming 38 hectares of schist terraces. The family has shipped Port under its own name since 1952 and still treads part of each harvest by foot.',
  'Stonebridge Estate': 'Stonebridge farms 22 hectares on the Beamsville Bench, where limestone and clay sit under the Niagara Escarpment. Everything is estate grown, hand picked and bottled on the property.',
  'Harlow Ridge': 'Harlow Ridge is a second-generation family winery in northern Sonoma County, with hillside Cabernet in Alexander Valley and Chardonnay on the cool Sonoma Coast.',
  'Domaine de la Sarrière': 'A 40-hectare estate in the hills behind Brignoles, in the heart of Provence, farmed organically since 2015. Rosé is nine bottles in ten of what it makes.',
  'Finca Altamora': 'Finca Altamora grows Malbec at 1,100 metres in the Valle de Uco, at the foot of the Andes, where cold nights keep the fruit fresh.',
  'Terrazze Nere': 'A small estate on the north slope of Etna, working old bush vines on black volcanic terraces between 650 and 800 metres.',
  'Cantina Roccabruna': 'Roccabruna is a family cantina in the Chieti hills of Abruzzo, between the Maiella mountains and the Adriatic, working with Montepulciano, Pecorino and Trebbiano.',
  'Caves Montrodó': 'Three generations of the same family have made traditional-method Cava at Montrodó, in the Alt Penedès west of Barcelona.',
  'Vigneti Serralba': 'Serralba is a family estate in the Langhe and Monferrato hills of Piedmont, with Nebbiolo in Serralunga, Barbera around Asti and Moscato on the steep slopes of Canelli.',
  'Domaine des Hauts Perrays': 'A fourth-generation domaine in Bué, one of the best villages of Sancerre, with vines on chalky caillottes and flinty silex.',
};
// [cspc, producer, name, vintage, type, country, region, sub, appellation, grapes, shares, flavours, style, price, units a case, ml,
//  listing, status, warehouse cases, store bottles, abv, sugar g/L, extra {acidity, temp, ageing, certs, transit, notes, family, designation}]
const P = [
  ['41827', 'Quinta do Seixal', 'Reserve Tawny Port', 0, 'fortified', 'Portugal', 'Douro', 'Cima Corgo', 'Porto', ['Touriga Nacional', 'Touriga Franca', 'Tinta Roriz'], null, ['dried fig', 'walnut', 'toffee', 'orange peel'], [4, 3, 2, 5], 22.95, 12, 750, 'Vint', 'available', 64, 120, 20, 110,
    { acidity: 4.1, temp: 14, ageing: 'Ready to drink; holds for two months once opened', notes: { taste: 'Amber with a tawny rim. Dried fig, walnut and toffee on the nose, with orange peel and a little cinnamon. Sweet and silky on the palate, the nuttiness of long wood ageing balanced by fresh acidity, and a long, warm finish.', food: 'Chocolate and caramel desserts, sticky toffee pudding, pecan tart, blue cheese, or on its own after dinner.', made: 'A blend of wines aged an average of seven years in seasoned 550-litre oak pipes in the cool lodges at Vila Nova de Gaia, then bottled ready to drink.', vines: 'Grade A vineyards on schist terraces in the Cima Corgo, picked by hand.' } }],
  ['41829', 'Quinta do Seixal', 'Late Bottled Vintage Port', 2020, 'fortified', 'Portugal', 'Douro', 'Cima Corgo', 'Porto', ['Touriga Nacional', 'Touriga Franca', 'Tinta Barroca'], null, ['blackberry', 'dark chocolate', 'black pepper'], [5, 3, 3, 5], 26.95, 12, 750, 'Core', 'store-only', 0, 340, 20, 98,
    { temp: 16, notes: { taste: 'Deep ruby. Blackberry and black cherry with dark chocolate and a peppery lift. Sweet, full and firm, with ripe tannin.', food: 'Dark chocolate, hard cheeses.', made: 'From a single year, aged four years in large oak vats before bottling.', vines: '' } }],
  ['41833', 'Quinta do Seixal', 'Douro Tinto', 2022, 'red', 'Portugal', 'Douro', '', 'Douro', ['Touriga Nacional', 'Tinta Roriz', 'Touriga Franca'], null, ['black plum', 'violet', 'spice'], [4, 3, 3, 1], 19.95, 12, 750, 'Vint', 'available', 75, 0, 13.5, 2,
    { notes: { taste: 'Black plum and violet with a touch of spice. Full and smooth, with ripe tannin and a savoury finish.', food: 'Grilled lamb, roast pork.', made: '', vines: '' } }],
  ['28340', 'Stonebridge Estate', 'Chardonnay, Beamsville Bench', 2023, 'white', 'Canada', 'Niagara Peninsula', 'Beamsville Bench', 'Beamsville Bench VQA', ['Chardonnay'], null, ['yellow apple', 'lemon curd', 'toasted hazelnut'], [3, 4, 0, 1], 23.95, 12, 750, 'CONS', 'warehouse-only', 142, 0, 13, 2,
    { acidity: 6.4, temp: 11, ageing: '2026 to 2030', certs: ['Sustainable Winegrowing Ontario'], notes: { taste: 'Pale gold. Yellow apple, lemon curd and a little toasted hazelnut. Medium-bodied and fresh, with a creamy middle from lees ageing and a clean, stony finish.', food: 'Roast chicken, freshwater fish in butter sauce, squash, soft cheeses.', made: 'Whole-bunch pressed and fermented with wild yeast, half in older French oak and half in steel, then kept on its lees for ten months. No new oak.', vines: 'Estate vines planted in 1998 on limestone and clay under the Niagara Escarpment, hand picked.' } }],
  ['28344', 'Stonebridge Estate', 'Cuvée Brut, Traditional Method', 0, 'sparkling', 'Canada', 'Niagara Peninsula', 'Beamsville Bench', 'Niagara Peninsula VQA', ['Chardonnay', 'Pinot Noir'], { Chardonnay: 65, 'Pinot Noir': 35 }, ['green apple', 'lemon zest', 'brioche'], [2, 5, 0, 1], 29.95, 12, 750, 'CONS', 'warehouse-only', 88, 0, 12, 7,
    { acidity: 7.8, temp: 7, certs: ['Sustainable Winegrowing Ontario'], notes: { taste: 'Fine, steady bubbles. Green apple and lemon zest with a note of brioche from time on the lees. Dry, crisp and long.', food: 'Oysters, fried food, salty snacks, or as an aperitif.', made: 'Made by the traditional method, with the second fermentation in the bottle and 24 months on the lees before disgorging. Dosage 7 g/L.', vines: 'Estate Chardonnay and Pinot Noir, picked early by hand to keep acidity.' } }],
  ['28347', 'Stonebridge Estate', 'Gamay Noir', 2024, 'red', 'Canada', 'Niagara Peninsula', 'Beamsville Bench', 'Niagara Peninsula VQA', ['Gamay'], null, ['red cherry', 'raspberry', 'white pepper'], [2, 4, 2, 1], 21.95, 12, 750, 'CONS', 'warehouse-only', 110, 0, 12.5, 2,
    { temp: 14, notes: { taste: 'Bright red cherry and raspberry with a twist of white pepper. Light, juicy and best served a little cool.', food: 'Charcuterie, roast chicken, salmon.', made: 'Partly whole-bunch fermented, aged in steel and old oak.', vines: '' } }],
  ['28351', 'Stonebridge Estate', 'Riesling, Beamsville Bench', 2024, 'white', 'Canada', 'Niagara Peninsula', 'Beamsville Bench', 'Beamsville Bench VQA', ['Riesling'], null, ['lime', 'green apple', 'wet stone'], [2, 5, 0, 2], 19.95, 12, 750, 'Vint', 'available', 60, 210, 11, 14, { notes: { taste: 'Lime and green apple over wet stone. Off-dry, with racy acidity.', food: 'Spiced dishes, pork, smoked fish.', made: '', vines: '' } }],
  ['51203', 'Harlow Ridge', 'Cabernet Sauvignon, Alexander Valley', 2021, 'red', 'United States', 'California', 'Sonoma County', 'Alexander Valley', ['Cabernet Sauvignon', 'Merlot'], { 'Cabernet Sauvignon': 88, Merlot: 12 }, ['blackcurrant', 'cedar', 'dark chocolate'], [4, 3, 4, 1], 46.95, 12, 750, 'Vint', 'available', 37, 60, 14.5, 2,
    { acidity: 5.9, temp: 17, ageing: '2026 to 2034', notes: { taste: 'Deep purple. Blackcurrant and black cherry with cedar, dark chocolate and a little dried herb. Full-bodied, with firm, fine tannin and a long finish.', food: 'Grilled and dry-aged beef, braised short rib, hard cheeses.', made: 'Fermented in small open-top tanks and aged 18 months in French oak, a third of it new.', vines: 'Hillside blocks on gravelly loam on the eastern side of Alexander Valley, farmed by the family since 1984.' } }],
  ['51204', 'Harlow Ridge', 'Cabernet Sauvignon, Alexander Valley', 2021, 'red', 'United States', 'California', 'Sonoma County', 'Alexander Valley', ['Cabernet Sauvignon', 'Merlot'], { 'Cabernet Sauvignon': 88, Merlot: 12 }, ['blackcurrant', 'cedar', 'dark chocolate'], [4, 3, 4, 1], 25.95, 12, 375, 'Vint', 'available', 9, 0, 14.5, 2, { notes: { taste: 'The half bottle of the Alexander Valley Cabernet.', food: '', made: '', vines: '' } }],
  ['51207', 'Harlow Ridge', 'Chardonnay, Sonoma Coast', 2022, 'white', 'United States', 'California', 'Sonoma County', 'Sonoma Coast', ['Chardonnay'], null, ['ripe pear', 'baked apple', 'vanilla', 'toast'], [4, 3, 0, 1], 61.95, 6, 750, 'Vint', 'available', 18, 0, 14, 2,
    { acidity: 6.1, temp: 12, ageing: '2026 to 2031', notes: { taste: 'Bright gold. Ripe pear and baked apple with vanilla, toast and a squeeze of lemon. Full-bodied and creamy, held together by cool-coast acidity.', food: 'Roast chicken, lobster, pasta in butter or cream, mushrooms.', made: 'Barrel fermented in French oak, 30% new, with full malolactic fermentation and eleven months on the lees, stirred monthly.', vines: 'Two vineyards within ten kilometres of the Pacific, where morning fog slows ripening.' } }],
  ['33915', 'Domaine de la Sarrière', 'Côtes de Provence Rosé', 2025, 'rosé', 'France', 'Provence', '', 'Côtes de Provence', ['Grenache', 'Cinsault', 'Syrah'], { Grenache: 50, Cinsault: 30, Syrah: 20 }, ['white peach', 'wild strawberry', 'grapefruit'], [2, 3, 0, 1], 24.95, 12, 750, 'Core', 'available', 210, 480, 13, 1,
    { acidity: 5.4, temp: 9, certs: ['Organic (Ecocert)'], notes: { taste: 'Very pale salmon pink. White peach, wild strawberry and grapefruit, with a hint of garrigue herbs. Dry, light and silky, with a clean, faintly salty finish.', food: 'Grilled fish and seafood, salads, tartare, anything off the grill in summer.', made: 'Picked at night, pressed directly and fermented cool in steel to keep the colour pale and the fruit fresh.', vines: 'Organic vines on limestone and clay at 300 metres in the hills behind Brignoles.' } }],
  ['33916', 'Domaine de la Sarrière', 'Côtes de Provence Rosé', 2025, 'rosé', 'France', 'Provence', '', 'Côtes de Provence', ['Grenache', 'Cinsault', 'Syrah'], { Grenache: 50, Cinsault: 30, Syrah: 20 }, ['white peach', 'wild strawberry', 'grapefruit'], [2, 3, 0, 1], 52.95, 6, 1500, 'CONS', 'warehouse-only', 12, 0, 13, 1, { temp: 9, certs: ['Organic (Ecocert)'], notes: { taste: 'The magnum of the Côtes de Provence Rosé.', food: '', made: '', vines: '' } }],
  ['60412', 'Finca Altamora', 'Malbec, Valle de Uco', 2023, 'red', 'Argentina', 'Mendoza', 'Valle de Uco', 'Valle de Uco', ['Malbec'], null, ['black plum', 'violet', 'cocoa'], [4, 3, 3, 1], 21.95, 12, 750, 'Core', 'available', 320, 610, 14, 2,
    { acidity: 5.6, temp: 17, ageing: '2026 to 2030', notes: { taste: 'Deep violet. Black plum and blackberry with violet and a dusting of cocoa. Full-bodied and smooth, with ripe, rounded tannin.', food: 'Steak, braised beef, lamb ragù, grilled vegetables.', made: 'Fermented in concrete and aged ten months, half in used French oak.', vines: 'High-altitude vineyards at 1,100 metres on stony alluvial soils.' } }],
  ['60415', 'Finca Altamora', 'Malbec Reserva', 2021, 'red', 'Argentina', 'Mendoza', 'Valle de Uco', 'Valle de Uco', ['Malbec'], null, ['blackberry', 'vanilla', 'graphite'], [5, 3, 4, 1], 34.95, 6, 750, 'Vint', 'available', 22, 0, 14.5, 2, { notes: { taste: 'Dense blackberry with vanilla and graphite. Rich and structured.', food: 'Red meat.', made: 'Sixteen months in French oak.', vines: '' } }],
  ['60418', 'Finca Altamora', 'Torrontés', 2024, 'white', 'Argentina', 'Salta', '', 'Salta', ['Torrontés'], null, ['lychee', 'rose', 'lime'], [2, 3, 0, 1], 17.95, 12, 750, 'Vint', 'available', 48, 90, 13, 2, { notes: { taste: 'Lychee, rose petal and lime. Aromatic and dry.', food: '', made: '', vines: '' } }],
  ['47720', 'Terrazze Nere', 'Etna Rosso', 2022, 'red', 'Italy', 'Sicily', 'Etna', 'Etna', ['Nerello Mascalese', 'Nerello Cappuccio'], { 'Nerello Mascalese': 90, 'Nerello Cappuccio': 10 }, ['sour cherry', 'dried herbs', 'smoke'], [3, 4, 3, 1], 33.95, 6, 750, 'Vint', 'available', 41, 0, 13.5, 1,
    { acidity: 6.0, temp: 16, ageing: '2026 to 2032', notes: { taste: 'Pale ruby. Sour cherry and wild strawberry with dried herbs and a trace of smoke. Medium-bodied, fresh and firm, closer to Pinot Noir or Nebbiolo than to anything else from Sicily.', food: 'Duck, pork, mushrooms, tomato-based pasta.', made: 'Fermented in steel and aged twelve months in large old oak casks.', vines: 'Bush vines of 40 to 80 years on black volcanic sand at 700 metres on the north slope of Etna.' } }],
  ['19075', 'Cantina Roccabruna', "Montepulciano d'Abruzzo", 2023, 'red', 'Italy', 'Abruzzo', '', "Montepulciano d'Abruzzo", ['Montepulciano'], null, ['black cherry', 'plum', 'liquorice'], [3, 3, 3, 1], 17.95, 12, 750, 'Core', 'available', 380, 520, 13, 3,
    { temp: 16, notes: { taste: 'Black cherry and plum with a little liquorice. Medium-bodied and soft, with gentle tannin.', food: 'Pasta with meat sauce, pizza, grilled sausages.', made: 'Fermented and aged in steel.', vines: 'Hillside vineyards near Chieti.' } }],
  ['19078', 'Cantina Roccabruna', 'Pecorino, Terre di Chieti', 2024, 'white', 'Italy', 'Abruzzo', '', 'Terre di Chieti', ['Pecorino'], null, ['pear', 'sage', 'lemon peel'], [3, 4, 0, 1], 18.95, 12, 750, 'CONS', 'warehouse-only', 96, 0, 13, 2,
    { acidity: 6.3, temp: 10, notes: { taste: 'Pear and lemon peel with a savoury note of sage. Medium-bodied, with bright acidity and a pleasantly bitter, almond finish.', food: 'Grilled seafood, soft cheeses, squash, herb-led pasta.', made: 'Fermented cool in steel and kept on its fine lees for four months.', vines: 'Hillside vines at 350 metres, between the Maiella and the Adriatic.' } }],
  ['72551', 'Caves Montrodó', 'Cava Brut Reserva', 0, 'sparkling', 'Spain', 'Penedès', '', 'Cava', ['Xarel·lo', 'Macabeo', 'Parellada'], null, ['green apple', 'almond', 'lemon'], [2, 4, 0, 1], 18.95, 12, 750, 'Core', 'available', 4, 700, 11.5, 8,
    { temp: 7, notes: { taste: 'Green apple and lemon with a note of almond. Dry and crisp, with a fine mousse.', food: 'Fried food, oysters, cured ham.', made: 'Traditional method, 18 months on the lees.', vines: '' } }],
  ['55190', 'Vigneti Serralba', "Moscato d'Asti", 2025, 'sweet', 'Italy', 'Piedmont', 'Canelli', "Moscato d'Asti", ['Moscato Bianco'], null, ['peach', 'orange blossom', 'sage'], [2, 4, 0, 5], 19.95, 12, 750, 'Vint', 'available', 54, 150, 5.5, 120,
    { temp: 7, notes: { taste: 'Peach, orange blossom and a little sage. Sweet, lightly sparkling and only 5.5% alcohol, so it finishes fresh.', food: 'Fruit desserts, lemon tart, shortbread.', made: 'Fermentation is stopped by chilling to keep the natural sweetness and a gentle fizz.', vines: 'Steep slopes around Canelli.' } }],
  ['55193', 'Vigneti Serralba', "Barbera d'Asti", 2023, 'red', 'Italy', 'Piedmont', 'Asti', "Barbera d'Asti", ['Barbera'], null, ['red plum', 'cherry', 'spice'], [3, 4, 2, 1], 20.95, 12, 750, 'Vint', 'available', 70, 130, 13.5, 2, { notes: { taste: 'Red plum and cherry. Juicy, with high acidity and little tannin.', food: 'Tomato pasta, salumi.', made: '', vines: '' } }],
  ['55197', 'Vigneti Serralba', 'Barolo', 2020, 'red', 'Italy', 'Piedmont', "Serralunga d'Alba", 'Barolo', ['Nebbiolo'], null, ['rose', 'tar', 'dried cherry'], [4, 4, 5, 1], 59.95, 6, 750, 'Vint', 'available', 15, 0, 14, 1, { ageing: '2027 to 2040', notes: { taste: 'Rose, tar and dried cherry. Firm, grippy tannin and a long finish.', food: 'Braised beef, truffle, aged cheese.', made: 'Thirty months in large Slavonian oak.', vines: 'Serralunga d\'Alba.' } }],
  ['38862', 'Domaine des Hauts Perrays', 'Sancerre', 2024, 'white', 'France', 'Loire Valley', 'Bué', 'Sancerre', ['Sauvignon Blanc'], null, ['grapefruit', 'gooseberry', 'flint'], [2, 5, 0, 1], 36.95, 12, 750, 'Vint', 'available', 29, 80, 13, 2,
    { acidity: 7.0, temp: 9, ageing: '2026 to 2029', notes: { taste: 'Grapefruit and gooseberry with cut herbs and a flinty edge. Dry, crisp and precise.', food: 'Goat cheese, oysters, grilled fish.', made: 'Fermented and aged on fine lees in steel.', vines: 'Chalk and flint slopes around Bué.' } }],
  ['24418', 'Bodegas Arenal', 'Rioja Crianza', 2021, 'red', 'Spain', 'Rioja', 'Rioja Alta', 'Rioja', ['Tempranillo', 'Garnacha'], null, ['red cherry', 'vanilla', 'leather'], [3, 3, 3, 1], 19.95, 12, 750, 'Core', 'available', 180, 400, 13.5, 2, { notes: { taste: 'Red cherry with vanilla and a little leather. Medium-bodied and mellow.', food: 'Roast lamb, chorizo.', made: 'Twelve months in American oak.', vines: '' } }],
  ['24421', 'Bodegas Arenal', 'Rioja Blanco', 2024, 'white', 'Spain', 'Rioja', '', 'Rioja', ['Viura'], null, ['apple', 'fennel'], [2, 3, 0, 1], 17.95, 12, 750, 'Vint', 'available', 35, 60, 12.5, 2, { notes: { taste: '', food: '', made: '', vines: '' } }],
  ['15502', 'Villa Brentella', 'Pinot Grigio delle Venezie', 2025, 'white', 'Italy', 'Veneto', '', 'delle Venezie', ['Pinot Grigio'], null, ['pear', 'lemon'], [2, 3, 0, 1], 11.95, 12, 750, 'Core', 'available', 540, 1900, 12, 4, { notes: { taste: 'Pear and lemon. Light and easy.', food: '', made: '', vines: '' } }],
  ['15506', 'Villa Brentella', 'Prosecco Extra Dry', 0, 'sparkling', 'Italy', 'Veneto', '', 'Prosecco', ['Glera'], null, ['pear', 'white flowers'], [2, 3, 0, 2], 15.95, 12, 750, 'Core', 'available', 410, 1500, 11, 14, { notes: { taste: 'Pear and white flowers. Soft and lightly sweet.', food: '', made: '', vines: '' } }],
  ['80233', 'Red Gum Flat', 'Shiraz', 0, 'red', 'Australia', 'South Eastern Australia', '', '', ['Shiraz'], null, ['blackberry', 'vanilla'], [4, 3, 3, 1], 12.95, 12, 750, 'Core', 'available', 600, 2400, 14, 6, { notes: { taste: '', food: '', made: '', vines: '' } }],
  ['36640', 'Maison Delorme', 'Bourgogne Chardonnay', 2023, 'white', 'France', 'Burgundy', '', 'Bourgogne', ['Chardonnay'], null, ['apple', 'citrus', 'cream'], [3, 3, 0, 1], 27.95, 12, 750, 'Vint', 'available', 44, 120, 13, 2, { notes: { taste: 'Apple and citrus with a creamy middle.', food: 'Poultry, fish.', made: '', vines: '' } }],
  ['36643', 'Maison Delorme', 'Bourgogne Pinot Noir', 2023, 'red', 'France', 'Burgundy', '', 'Bourgogne', ['Pinot Noir'], null, ['red cherry', 'earth'], [2, 4, 2, 1], 31.95, 12, 750, 'Vint', 'available', 31, 90, 13, 2, { notes: { taste: 'Red cherry and a little earth. Light and silky.', food: 'Duck, mushrooms.', made: '', vines: '' } }],
  ['36648', 'Maison Delorme', 'Crémant de Bourgogne Brut', 0, 'sparkling', 'France', 'Burgundy', '', 'Crémant de Bourgogne', ['Chardonnay', 'Pinot Noir'], null, ['apple', 'toast', 'lemon'], [3, 4, 0, 1], 25.95, 12, 750, 'Vint', 'available', 58, 160, 12, 9, { temp: 7, notes: { taste: 'Apple, lemon and toast. Dry, with a creamy mousse.', food: 'Aperitif, fried food.', made: 'Traditional method, 15 months on the lees.', vines: '' } }],
  ['29910', 'Domaine Rochecolombe', 'Côtes du Rhône Villages', 2023, 'red', 'France', 'Rhône Valley', '', 'Côtes du Rhône Villages', ['Grenache', 'Syrah'], null, ['raspberry', 'pepper', 'garrigue'], [3, 3, 3, 1], 18.95, 12, 750, 'Core', 'available', 150, 380, 14, 2, { notes: { taste: 'Raspberry, pepper and herbs. Warm and supple.', food: '', made: '', vines: '' } }],
  ['44172', 'Josef Altenberg', 'Riesling Kabinett', 2023, 'white', 'Germany', 'Mosel', '', 'Mosel', ['Riesling'], null, ['green apple', 'slate', 'honey'], [1, 5, 0, 3], 22.95, 12, 750, 'Vint', 'available', 26, 70, 8.5, 45, { notes: { taste: 'Green apple and slate, lightly sweet and very fresh.', food: 'Spicy food.', made: '', vines: '' } }],
  ['31205', 'Château Peyrolle', 'Bordeaux Supérieur', 2020, 'red', 'France', 'Bordeaux', '', 'Bordeaux Supérieur', ['Merlot', 'Cabernet Sauvignon'], null, ['plum', 'cedar'], [3, 3, 3, 1], 22.95, 12, 750, 'Vint', 'available', 66, 140, 13.5, 2, { notes: { taste: 'Plum and cedar. Medium-bodied.', food: '', made: '', vines: '' } }],
  ['31209', 'Château Peyrolle', 'Haut-Médoc Cru Bourgeois', 2019, 'red', 'France', 'Bordeaux', 'Haut-Médoc', 'Haut-Médoc', ['Cabernet Sauvignon', 'Merlot'], null, ['blackcurrant', 'graphite', 'tobacco'], [4, 3, 4, 1], 44.95, 6, 750, 'Vint', 'available', 20, 0, 13.5, 2, { ageing: '2026 to 2035', notes: { taste: 'Blackcurrant, graphite and tobacco. Firm and classic.', food: 'Beef, lamb.', made: 'Fourteen months in French oak.', vines: '' } }],
  ['33402', "Mas de l'Olivette", 'Pic Saint-Loup', 2022, 'red', 'France', 'Languedoc', 'Pic Saint-Loup', 'Pic Saint-Loup', ['Syrah', 'Grenache'], null, ['black olive', 'blackberry', 'thyme'], [4, 3, 3, 1], 24.95, 12, 750, 'Vint', 'available', 33, 0, 14, 2, { notes: { taste: 'Blackberry, black olive and thyme. Full and savoury.', food: 'Lamb, stews.', made: '', vines: '' } }],
  ['40077', 'Domaine Zinkhof', 'Pinot Gris', 2023, 'white', 'France', 'Alsace', '', 'Alsace', ['Pinot Gris'], null, ['pear', 'honey', 'smoke'], [3, 3, 0, 2], 26.95, 12, 750, 'Vint', 'available', 24, 50, 13.5, 9, { notes: { taste: 'Pear, honey and a smoky note. Round and off-dry.', food: 'Pork, washed-rind cheese.', made: '', vines: '' } }],
  ['66310', 'Ktima Voria', 'Assyrtiko', 2024, 'white', 'Greece', 'Santorini', '', 'Santorini', ['Assyrtiko'], null, ['lemon', 'sea salt', 'flint'], [3, 5, 0, 1], 34.95, 6, 750, 'Vint', 'on-order', 0, 0, 13.5, 2, { transit: [{ qty: 30, eta: '2026-12-15' }], notes: { taste: 'Lemon, sea salt and flint. Dry and intense.', food: 'Grilled fish, octopus.', made: '', vines: '' } }],
  ['70145', 'Southern Light', 'Pinot Noir, Central Otago', 2023, 'red', 'New Zealand', 'Central Otago', '', 'Central Otago', ['Pinot Noir'], null, ['dark cherry', 'thyme'], [3, 4, 2, 1], 39.95, 12, 750, 'Vint', 'available', 19, 40, 13.5, 2, { notes: { taste: 'Dark cherry and thyme. Silky and bright.', food: 'Duck, salmon.', made: '', vines: '' } }],
  ['52660', 'Cedar Hollow', 'Pinot Noir, Willamette Valley', 2022, 'red', 'United States', 'Oregon', 'Willamette Valley', 'Willamette Valley', ['Pinot Noir'], null, ['raspberry', 'forest floor', 'spice'], [3, 4, 2, 1], 54.95, 6, 750, 'Vint', 'store-only', 0, 36, 13.5, 2, { notes: { taste: 'Raspberry, forest floor and spice.', food: '', made: '', vines: '' } }],
  ['90518', 'Barthélemy-Roux', 'Brut Tradition', 0, 'sparkling', 'France', 'Champagne', 'Vallée de la Marne', 'Champagne', ['Pinot Meunier', 'Pinot Noir', 'Chardonnay'], null, ['brioche', 'apple', 'lemon'], [3, 4, 0, 1], 64.95, 6, 750, 'Vint', 'available', 28, 60, 12, 8, { temp: 8, notes: { taste: 'Brioche, baked apple and lemon. Dry and generous.', food: 'Aperitif, shellfish.', made: 'Three years on the lees.', vines: '' } }],
  ['90521', 'Barthélemy-Roux', 'Cuvée Prestige Millésime', 2015, 'sparkling', 'France', 'Champagne', 'Vallée de la Marne', 'Champagne', ['Chardonnay', 'Pinot Noir'], null, ['hazelnut', 'honey', 'citrus'], [4, 4, 0, 1], 189.95, 6, 750, 'SPCHS', 'available', 4, 0, 12.5, 5, { notes: { taste: 'Hazelnut, honey and citrus. Deep and long.', food: '', made: 'Eight years on the lees.', vines: '' } }],
  ['90525', 'Barthélemy-Roux', 'Brut Tradition', 0, 'sparkling', 'France', 'Champagne', 'Vallée de la Marne', 'Champagne', ['Pinot Meunier', 'Pinot Noir', 'Chardonnay'], null, ['brioche', 'apple', 'lemon'], [3, 4, 0, 1], 329, 1, 3000, 'SPCHS', 'available', 2, 0, 12, 8, { notes: { taste: 'The jeroboam of the Brut Tradition.', food: '', made: '', vines: '' } }],
  ['12077', 'Old Corduroy', 'Kentucky Straight Bourbon', 0, 'spirit', 'United States', 'Kentucky', '', '', [], null, [], null, 44.95, 6, 750, 'SLQ', 'available', 40, 110, 45, null, { family: 'Bourbon', notes: { taste: 'Caramel, vanilla and baking spice, with a warm, dry finish.', food: '', made: 'Aged four years in new charred American oak.', vines: '' } }],
  ['12081', 'Blackstrap Cay', 'Aged Rum 5 Year', 0, 'spirit', 'Barbados', '', '', '', [], null, [], null, 36.95, 6, 750, 'SLQ', 'available', 25, 80, 40, null, { family: 'Rum', notes: { taste: 'Molasses, banana and toasted coconut.', food: '', made: '', vines: '' } }],
  ['12086', 'Glen Carrow', '12 Year Old Single Malt Scotch', 0, 'spirit', 'United Kingdom', 'Speyside', '', '', [], null, [], null, 74.95, 6, 750, 'SLQ', 'available', 14, 30, 43, null, { family: 'Single Malt Scotch', notes: { taste: 'Honey, orchard fruit and a little oak spice.', food: '', made: '', vines: '' } }],
  ['12090', 'Maison Thibaudeau', 'Cognac VSOP', 0, 'spirit', 'France', 'Cognac', '', '', [], null, [], null, 89.95, 6, 750, 'SLQ', 'available', 10, 20, 40, null, { family: 'Cognac', notes: { taste: 'Dried apricot, vanilla and toasted almond.', food: '', made: '', vines: '' } }],
];
const FAMILY = { red: 'Still wine', white: 'Still wine', 'rosé': 'Still wine', sparkling: 'Sparkling wine', sweet: 'Still wine', fortified: 'Fortified wine' };
const items = P.map((r) => {
  const x = r[22] || {}, spirit = r[4] === 'spirit', notes = x.notes || { taste: '', food: '', made: '', vines: '' };
  return { id: 'c-' + r[0], cspc: r[0], producer: r[1], name: r[2], supplier: r[1], vintage: r[3] || null, kind: spirit ? 'spirit' : 'wine', type: r[4], family: x.family || FAMILY[r[4]], country: r[5], region: r[6], sub: r[7], appellation: r[8],
    designation: x.designation || '', grapes: r[9], shares: r[10], basis: spirit ? { grapes: null, region: null, style: null, flavours: null } : { grapes: 'sheet', region: 'sheet', style: 'estimate', flavours: notes.taste ? 'sheet' : 'estimate' },
    flavours: r[11], style: r[12] ? { body: r[12][0], acid: r[12][1], tannin: r[12][2], sweet: r[12][3] } : null, price: r[13], net: Math.round(((r[13] - 0.2) / 1.13) * 100) / 100, reduced: null, ucs: r[14], ml: r[15],
    listing: r[16], listingLabel: LISTING[r[16]], status: r[17], stock: { warehouse: r[18], store: r[19], ...(x.transit ? { transit: x.transit } : {}) }, upc: null, abv: r[20], sugar: r[21], acidity: x.acidity ?? null, ph: null, temp: x.temp ?? null,
    ageing: x.ageing || '', certs: x.certs || [], notes, house: HOUSES[r[1]] || '', img: '', houseLogo: '', lcbo: null };
});
const portfolio = { agency: { name: 'Copperline Wine Agency', short: 'Copperline', market: 'Ontario', currency: { sym: '$', code: 'CAD' }, source: 'An invented portfolio, written for the Vinterest Agency website', fetched: '2026-11-28' }, items };

const ids = new Set(); [...wines, ...dishes, ...cocktails, ...items].forEach((x) => { if (ids.has(x.id)) throw new Error('duplicate id ' + x.id); ids.add(x.id); });
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'prospect.json'), JSON.stringify(prospect, null, 1) + '\n');
fs.writeFileSync(path.join(OUT, 'portfolio.json'), JSON.stringify(portfolio, null, 1) + '\n');
console.log(`site/agency/demo: ${wines.length} wines, ${dishes.length} dishes, ${cocktails.length} cocktails; ${items.length} listings`);
