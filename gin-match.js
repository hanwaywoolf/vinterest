/* Ginterest's matching (docs/ginterest.md "Matching"). No Claude call: it all runs on the device.

   Every gin is a point in an 11-number flavour space, the ten GinGuide axes (juniper, citrus, fruit, berry, floral, green, herbal, savoury,
   earthy, fruit, savoury, 0-10) plus sweetness. A palate is matched to a gin by cosine similarity after subtracting the
   catalogue's average, so two juniper-led London Drys only look alike when they differ from a typical gin in the same
   direction. Two gins are compared on more than that (`similarity`): strength, telling botanicals and style too.
   The same space runs the neighbours, the collection's gaps, the palate and the bar-menu ranking. */
const GinGuide = _loadJSON('data/gin-guide.json');
const GIN_AXES = GinGuide.axes;

const GinMatch = (() => {
  const KEYS = GIN_AXES.map((a) => a.id), SWEET_WEIGHT = 0.7;
  let mean = null;
  const vec = (g) => { const p = g.profile || {}; return [...KEYS.map((k) => Number(p[k]) || 0), (Number(g.sweet) || 0) * SWEET_WEIGHT]; };
  const centre = (v) => v.map((x, i) => x - (mean ? mean[i] : 5));
  const cosine = (a, b) => { let d = 0, na = 0, nb = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return na && nb ? d / Math.sqrt(na * nb) : 0; };
  const axis = (id) => GIN_AXES.find((a) => a.id === id);

  /* Text folded for matching: lower case, no accents, '&' as 'and', punctuation dropped. */
  const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const STOP = new Set(['gin', 'the', 'dry', 'london', 'distilled', 'and', 'of', 'no', 'premium', 'original', 'cl', 'ml', '70cl', '50cl', '1l']);
  /* The same gin under two spellings ("Whitley Neill Rhubarb & Ginger" and "… Ginger Gin") folds to one key: the name
     without the words every gin could carry ("gin", "the", "distillery", "co"…). They are all gins (Carey, 25 Dec 2026). The server's ginSame is the same rule. */
  const SAME_DROP = new Set(['gin', 'the', 'co', 'company', 'distillery', 'distilling', 'distillers', 'spirits']);
  const sameKey = (name) => { const f = fold(name); return f.split(' ').filter((w) => !SAME_DROP.has(w)).join(' ') || f; };
  const toks = (s) => fold(s).split(' ').filter((t) => t && !STOP.has(t));

  /* The botanicals that set a gin apart, as words: its list without the backbone nearly every gin has. */
  const COMMON = new Set(['juniper', 'coriander', 'angelica', 'orris', 'liquorice', 'licorice', 'cassia', 'root', 'seed', 'seeds', 'peel', 'berries', 'berry', 'bark', 'leaf', 'leaves', 'flower', 'flowers', 'fresh', 'dried', 'and']);
  const telling = (g) => new Set((g.botanicals || []).flatMap((b) => fold(b).split(' ')).map((t) => t.replace(/s$/, '')).filter((t) => t.length > 2 && !COMMON.has(t) && !COMMON.has(t + 's')));

  const M = {
    KEYS, vec,
    /* The catalogue's average, which similarity is measured from. Set whenever the catalogue changes. */
    setCatalogue(gins) { const vs = gins.map(vec); mean = vs[0].map((_, i) => vs.reduce((s, v) => s + v[i], 0) / vs.length); },
    /* 0-100 between two vectors. */
    score(va, vb) { return Math.round(Math.max(0, Math.min(100, 50 + 50 * cosine(centre(va), centre(vb))))); },
    /* How alike two gins are, 0-100 (Carey, 23 Dec 2026: a pink gin is not a 99 for a sloe gin just because both are
       fruity). Four things count: flavour pointing the same way (the cosine above, 40%), flavour of the same strength,
       axis by axis (30%), the botanicals that set each apart being the same ones (15%), and being the same style
       (15%). So only a gin of the same style, with the same telling botanicals and the same profile, reaches the 90s. */
    similarity(a, b) {
      const va = vec(a), vb = vec(b), dir = (1 + cosine(centre(va), centre(vb))) / 2;
      const dist = Math.sqrt(va.reduce((t, x, i) => t + (x - vb[i]) ** 2, 0)), near = Math.max(0, 1 - dist / 13);
      const ta = telling(a), tb = telling(b), both = [...ta].filter((t) => tb.has(t)).length;
      // Botanicals: the share of the shorter list the other has too; neutral when one of them lists none that tell.
      const bots = ta.size && tb.size ? both / Math.min(ta.size, tb.size) : 0.5, style = a.style && a.style === b.style ? 1 : 0;
      return Math.round(100 * (0.4 * dir + 0.3 * near + 0.15 * bots + 0.15 * style));
    },
    /* How well a gin suits a palate, 0-100: the personal match (Carey, 23 Dec 2026: tightened like `similarity`, so a
       fruity palate doesn't make every fruity gin a 99). Flavour leaning the same way (50%), flavour of the strength
       they like, axis by axis (30%), and what they've liked beyond flavour (20%): the gin's style among the styles
       they rate well, and its telling botanicals among those of gins they liked. */
    fit(pal, g) {
      const pv = vec(pal), gv = vec(g), dir = (1 + cosine(centre(pv), centre(gv))) / 2;
      const dist = Math.sqrt(pv.reduce((t, x, i) => t + (x - gv[i]) ** 2, 0)), near = Math.max(0, 1 - dist / 13);
      const tg = telling(g), known = pal.bots && pal.bots.size, st = pal.styles && Object.keys(pal.styles).length ? (pal.styles[g.style] || 0) : 0.5;
      const bots = known && tg.size ? [...tg].filter((t) => pal.bots.has(t)).length / tg.size : 0.5;
      return Math.round(100 * (0.5 * dir + 0.3 * near + 0.2 * (0.5 * st + 0.5 * bots)));
    },
    /* The axes that define a gin, strongest first. */
    /* A drink that isn't a gin (a cocktail off a bar's menu): flavour only, which way it leans and how strongly,
       since it has no style or botanicals of its own to count. The same scale as fit. */
    fitDrink(pal, d) {
      const pv = vec(pal), dv = vec(d), dir = (1 + cosine(centre(pv), centre(dv))) / 2;
      const dist = Math.sqrt(pv.reduce((t, x, i) => t + (x - dv[i]) ** 2, 0)), near = Math.max(0, 1 - dist / 13);
      return Math.round(100 * (0.62 * dir + 0.38 * near));
    },
    signature(g, n = 2) { const p = g.profile || {}; return [...GIN_AXES].sort((a, b) => (p[b.id] || 0) - (p[a.id] || 0)).slice(0, n); },
    tint(g) { return M.signature(g, 1)[0].color; },
    /* Why two gins are close: the axes both are strong on. */
shared(a, b) { return GIN_AXES.map((x) => ({ x, s: Math.min(a.profile[x.id] || 0, b.profile[x.id] || 0) })).filter((o) => o.s >= 4).sort((p, q) => q.s - p.s).slice(0, 2).map((o) => o.x.label.toLowerCase()); },
    /* The same in words for a tile: the style when it's shared, the botanicals both have, else the flavours. */
    why(a, b) {
      const ta = telling(a), common = (b.botanicals || []).filter((n) => fold(n).split(' ').some((t) => ta.has(t.replace(/s$/, '')))).slice(0, 2).map((n) => n.toLowerCase()), sh = M.shared(a, b);
      if (a.style === b.style && common.length) return `Also ${a.style}, with ${common.join(' & ')}`;
      if (common.length) return `Shares ${common.join(' & ')}`;
      if (a.style === b.style) return sh.length ? `Also ${a.style}: ${sh.join(' & ')}` : `Also ${a.style}`;
      return sh.length ? `Similar ${sh.join(' & ')}, a different style` : b.style;
    },

    /* The palate: a blend of the gins on the shelf and the ones rated. Four or five stars pull toward a gin, one or two
       push away, an unrated bottle on the shelf counts as a mild liking. Null until there's something to learn from. */
    palate(gins, ratings, shelfIds) {
      const byId = Object.fromEntries(gins.map((g) => [g.id, g])), w = {};
      shelfIds.forEach((id) => { w[id] = 0.5; });
      Object.entries(ratings).forEach(([id, r]) => { if (r && r.stars) w[id] = (r.stars - 2.5) / 2.5; });
      const entries = Object.entries(w).filter(([id, x]) => byId[id] && x !== 0);
      if (!entries.length || !mean) return null;
      const acc = mean.map(() => 0); let tot = 0;
      entries.forEach(([id, x]) => { centre(vec(byId[id])).forEach((c, i) => { acc[i] += x * c; }); tot += Math.abs(x); });
      const v = mean.map((m, i) => Math.max(0, Math.min(10, m + (acc[i] / tot) * 1.4)));
      // What they've liked beyond flavour: the styles (each as a share of the most-liked one) and the telling botanicals.
      const styles = {}, bots = new Set();
      entries.filter(([, x]) => x > 0).forEach(([id, x]) => { const g = byId[id]; styles[g.style] = (styles[g.style] || 0) + x; telling(g).forEach((t) => bots.add(t)); });
      const top = Math.max(0, ...Object.values(styles)); Object.keys(styles).forEach((k) => { styles[k] = top ? styles[k] / top : 0; });
      return { profile: Object.fromEntries(KEYS.map((k, i) => [k, +v[i].toFixed(1)])), sweet: +(v[KEYS.length] / SWEET_WEIGHT).toFixed(1), basis: entries.length, styles, bots };
    },
    /* "floral and citrus": the palate's two strongest axes. */
    lean(pal) { return [...GIN_AXES].sort((a, b) => pal.profile[b.id] - pal.profile[a.id]).slice(0, 2).map((a) => a.label.toLowerCase()).join(' and '); },

    /* The catalogue's average profile, by axis. */
    average() { return Object.fromEntries(KEYS.map((k, i) => [k, mean ? mean[i] : 5])); },
    /* Completely different: the gins least like a palate (or a gin), for stepping outside what they know. */
    different(pal, gins, exclude = new Set(), n = 6) {
      if (!pal) return [];
      const pv = vec(pal);
      return gins.filter((g) => !exclude.has(g.id) && !g.custom).map((g) => ({ gin: g, score: M.fit(pal, g) })).sort((a, b) => a.score - b.score).slice(0, n);
    },
    sameKey,
    /* Narrow neighbours: the gins closest to one. */
    neighbours(seed, gins, exclude = new Set(), n = 6) {
      const key = sameKey(seed.name); // never the gin itself, under any id or spelling
      return gins.filter((g) => g.id !== seed.id && !exclude.has(g.id) && sameKey(g.name) !== key).map((g) => ({ gin: g, score: M.similarity(seed, g), why: M.shared(seed, g), line: M.why(seed, g) }))
        .sort((a, b) => b.score - a.score).slice(0, n);
    },
    /* Gins ranked for a palate. */
    forPalate(pal, gins, exclude = new Set(), n = 8) {
      if (!pal) return [];
      const pv = vec(pal);
      return gins.filter((g) => !exclude.has(g.id)).map((g) => ({ gin: g, score: M.fit(pal, g) })).sort((a, b) => b.score - a.score).slice(0, n);
    },
    /* Rounding out a shelf: bottles that add flavour the shelf doesn't cover yet, kept to ones that suit the palate
       (45 or more when there is one), each saying what it adds. */
    /* `adding`: only gins that bring a flavour the shelf lacks (at least two points more than its strongest bottle). */
    complements(shelf, gins, pal, n = 6, adding = false) {
      if (!shelf.length) return [];
      const owned = new Set(shelf.map((g) => g.id)), cover = M.coverage(shelf), styles = new Set(shelf.map((g) => g.style)), pv = pal ? vec(pal) : null;
      return gins.filter((g) => !owned.has(g.id)).map((g) => {
        const gains = KEYS.map((k) => ({ k, d: (g.profile[k] || 0) - cover[k] })).filter((o) => o.d > 0).sort((a, b) => b.d - a.d);
        const gain = gains.reduce((s, o) => s + o.d, 0), newStyle = !styles.has(g.style), fit = pal ? M.fit(pal, g) : 60;
        const nearest = Math.max(...shelf.map((s) => M.similarity(s, g)));
        const adds = gains.slice(0, 2).map((o) => axis(o.k).label.toLowerCase());
        let why = adds.length ? `Adds ${adds.join(' and ')} your shelf doesn't have yet` : 'A different take on flavours you already like';
        if (newStyle) why += ` · your first ${g.style}`;
        return { gin: g, score: gain * 4 + (newStyle ? 6 : 0) + fit * 0.6 - Math.max(0, nearest - 85) * 0.8, fit, why, gain };
      }).filter((c) => (!pv || c.fit >= 45) && (!adding || c.gain >= 2)).sort((a, b) => b.score - a.score).slice(0, n);
    },
    /* The strongest bottle on the shelf for each axis, 0-10. */
    coverage(shelf) { return Object.fromEntries(KEYS.map((k) => [k, shelf.length ? Math.max(...shelf.map((g) => g.profile[k] || 0)) : 0])); },

    /* A tasting flight of three that differ most: the most juniper-led, then whichever is least like those chosen. */
    flight(pool) {
      if (!pool.length) return [];
      const pick = [pool.slice().sort((a, b) => b.profile.juniper - a.profile.juniper)[0]];
      while (pick.length < Math.min(3, pool.length)) pick.push(pool.filter((g) => !pick.includes(g)).map((g) => ({ g, d: Math.max(...pick.map((p) => M.similarity(p, g))) })).sort((a, b) => a.d - b.d)[0].g);
      return pick;
    },

    fold,
    /* The catalogue gin a piece of text names, or null: {gin, score 0-1}. */
    findByName(text, gins) {
      const q = toks(text); if (!q.length) return null;
      const qn = fold(text); let best = null;
      for (const g of gins) {
        const name = toks(g.name), all = new Set([...name, ...toks(g.distillery), ...toks(g.short)]);
        const hits = name.filter((t) => q.includes(t)).length, extra = q.filter((t) => all.has(t)).length;
        let s = name.length ? (hits / name.length) * 0.75 + (extra / q.length) * 0.25 : 0;
        if (qn.includes(fold(g.name))) s += 0.3;
        if (!best || s > best.score) best = { gin: g, score: Math.min(1, s) };
      }
      return best && best.score >= 0.55 ? best : null;
    },
    /* Search across name, distillery, country, style and botanicals; names starting with the query first. */
    search(q, gins) {
      const n = fold(q); if (!n) return gins;
      return gins.map((g) => { const name = fold(g.name), hay = fold([g.name, g.distillery, g.country, g.style, ...(g.botanicals || [])].join(' '));
        return { g, s: name.startsWith(n) ? 3 : name.includes(n) ? 2 : hay.includes(n) ? 1 : 0 }; }).filter((o) => o.s).sort((a, b) => b.s - a.s).map((o) => o.g);
    },
  };
  return M;
})();

/* Which botanical in the guide a gin's listed botanical is ("Seville orange peel" is citrus peel), for linking a gin's
   botanicals to the Learn tab. Null for one the guide doesn't cover. */
const GinBotanicals = (() => {
  // The first rule that fits names the botanical. A key starting with '~' must be a whole word ("rose" is not in
  // "rosemary", "fir" not in "kaffir"); the rest match anywhere ("berr" is in "elderberries"). The longer, more exact
  // names come first. Checked against the Gin Foundry flavour wheel's botanicals (Carey, 26 Dec 2026).
  const RULES = [['juniper', 'juniper'], ['coriander', 'coriander'], ['angelica', 'angelica'], ['orris', 'orris'], ['liquorice', 'liquorice'], ['licorice', 'liquorice'],
    ['rosemary', 'herbs'], ['thyme', 'herbs'], ['basil', 'herbs'], ['~sage', 'herbs'], ['parsley', 'herbs'], ['oregano', 'herbs'],
    ['verbena', 'lemon-herbs'], ['lemongrass', 'lemon-herbs'], ['lemon grass', 'lemon-herbs'], ['lemon balm', 'lemon-herbs'], ['lemon myrtle', 'lemon-herbs'], ['kaffir', 'lemon-herbs'], ['makrut', 'lemon-herbs'], ['lime lea', 'lemon-herbs'],
    ['ginger', 'ginger'], ['clove', 'warm-spice'], ['star anise', 'warm-spice'], ['nutmeg', 'warm-spice'], ['~mace', 'warm-spice'], ['saffron', 'warm-spice'], ['cumin', 'warm-spice'],
    ['fennel', 'fennel'], ['caraway', 'fennel'], ['anise', 'fennel'], ['~dill', 'fennel'],
    ['cassia', 'cassia'], ['cinnamon', 'cassia'], ['cardamom', 'cardamom'], ['mint', 'mint'], ['cubeb', 'cubeb'], ['grains of paradise', 'cubeb'], ['pepper', 'cubeb'],
    ['yuzu', 'yuzu'], ['kabosu', 'yuzu'], ['cucumber', 'cucumber'], ['rosehip', 'berries'], ['~rose', 'rose'], ['lavender', 'lavender'], ['chamomile', 'chamomile'], ['elderflower', 'chamomile'],
    ['hibiscus', 'blossom'], ['violet', 'blossom'], ['jasmine', 'blossom'], ['honeysuckle', 'blossom'], ['marigold', 'blossom'], ['blossom', 'blossom'], ['butterfly pea', 'blossom'],
    ['sakura', 'tea'], ['gyokuro', 'tea'], ['~tea', 'tea'], ['heather', 'foraged'], ['myrtle', 'foraged'], ['meadowsweet', 'foraged'],
    ['~fir', 'conifer'], ['spruce', 'conifer'], ['~pine', 'conifer'], ['~bay', 'conifer'], ['hinoki', 'conifer'], ['frankincense', 'conifer'], ['olive', 'olive'],
    ['kelp', 'seaweed'], ['seaweed', 'seaweed'], ['samphire', 'seaweed'], ['rhubarb', 'rhubarb'], ['sloe', 'berries'], ['berr', 'berries'], ['strawberry', 'berries'], ['blackcurrant', 'berries'],
    ['peach', 'stone-fruit'], ['apricot', 'stone-fruit'], ['cherry', 'stone-fruit'], ['mango', 'stone-fruit'], ['pineapple', 'stone-fruit'], ['passion', 'stone-fruit'], ['melon', 'stone-fruit'], ['plum', 'stone-fruit'],
    ['apple', 'orchard'], ['~pear', 'orchard'], ['quince', 'orchard'], ['grape', 'grape'], ['shiraz', 'grape'], ['pinot', 'grape'],
    ['vanilla', 'vanilla'], ['honey', 'vanilla'], ['tonka', 'vanilla'], ['almond', 'nuts'], ['hazelnut', 'nuts'], ['macadamia', 'nuts'], ['pistachio', 'nuts'], ['malt', 'malt'],
    ['bergamot', 'citrus-peel'], ['lemon', 'citrus-peel'], ['orange', 'citrus-peel'], ['~lime', 'citrus-peel'], ['citrus', 'citrus-peel'], ['pomelo', 'citrus-peel'], ['mandarin', 'citrus-peel'], ['tangerine', 'citrus-peel']];
  // "grapefruit" is citrus, not grape; "pineapple" is fruit, not pine or apple: said before the general rules are tried.
  const FIRST = [['grapefruit', 'citrus-peel'], ['pineapple', 'stone-fruit'], ['orange blossom', 'blossom'], ['honeysuckle', 'blossom']];
  const byId = Object.fromEntries(GinGuide.botanicals.map((b) => [b.id, b]));
  return {
    all: () => GinGuide.botanicals,
    get: (id) => byId[id] || null,
    of(name) { const n = String(name).toLowerCase(), fits = ([k]) => (k[0] === '~' ? new RegExp('\\b' + k.slice(1) + 's?\\b').test(n) : n.includes(k)), hit = FIRST.find(fits) || RULES.find(fits); return hit ? byId[hit[1]] : null; },
    /* Catalogue gins that list it, strongest on its axis first. */
    gins(id, gins) { const b = byId[id]; return b ? gins.filter((g) => (g.botanicals || []).some((n) => GinBotanicals.of(n) === b)).sort((x, y) => (y.profile[b.axis] || 0) - (x.profile[b.axis] || 0)) : []; },
  };
})();
