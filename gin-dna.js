/* GinDNA (docs/ginterest.md "GinDNA"): what Ginterest knows about how someone likes their gin, built like Vinterest's
   WineDNA. No Claude call: everything is worked out from their ratings, their shelf and the catalogue's profiles.

   The palate needs MIN_RATED rated gins (a bottle on the shelf with no stars says only that they bought it); until
   then the screens say how many more to rate. With enough, the shelf counts too, as a mild liking. */
const GinDNA = (() => {
  const MIN_RATED = 3, KNOWS_AT = 10;
  const STEPS = ['Barely there', 'Light', 'Present', 'Pronounced', 'Bold'];
  const step = (v) => STEPS[Math.max(0, Math.min(4, Math.floor(v / 2.0001)))];
  const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

  const D = {
    MIN_RATED, KNOWS_AT, STEPS, step,
    ratedCount: () => GinShelf.rated().length,
    /* How many more ratings before the palate (and For you) works: 0 once it does. */
    needed: () => Math.max(0, MIN_RATED - D.ratedCount()),
    /* How well we know you: rated gins against KNOWS_AT, as a figure and a word. */
    knows() { const n = D.ratedCount(), pct = Math.min(100, Math.round((n / KNOWS_AT) * 100));
      return { n, pct, word: n < MIN_RATED ? 'Just starting' : n < 6 ? 'Getting to know you' : n < KNOWS_AT ? 'Knows you well' : 'Knows you very well' }; },
    palate() {
      if (D.needed()) return null;
      const s = GinShelf.state(), shelf = Object.keys(s.shelf).filter((id) => !(s.ratings[id] && s.ratings[id].stars));
      return GinMatch.palate(GinCatalogue.all(), s.ratings, shelf);
    },
    /* The portrait: a row per flavour, strongest first, with its step word and how it compares to a typical gin. */
    portrait(pal) {
      const mean = GinMatch.average();
      return GIN_AXES.map((a) => ({ axis: a, v: pal.profile[a.id], word: step(pal.profile[a.id]), vs: pal.profile[a.id] - mean[a.id] })).sort((x, y) => y.v - x.v);
    },
    /* One sentence about them, from the portrait and sweetness. */
    sentence(pal) {
      const p = D.portrait(pal), [a, b] = p, low = p[p.length - 1];
      const sweet = pal.sweet >= 4.5 ? 'a little sweetness' : pal.sweet <= 2 ? 'it bone dry' : 'it mostly dry';
      return `You like your gin ${a.axis.label.toLowerCase()}-led with ${b.axis.label.toLowerCase()} behind it, and ${sweet}. ${low.axis.label} is the note you reach for least.`;
    },
    /* Their best and worst: four stars or more, and two or fewer. */
    loves: () => GinShelf.rated().filter((r) => r.stars >= 4),
    misses: () => GinShelf.rated().filter((r) => r.stars <= 2),
    /* Styles by their average rating, best first, with how many rated. */
    styles() {
      const by = {}; GinShelf.rated().forEach((r) => { (by[r.gin.style] = by[r.gin.style] || []).push(r.stars); });
      return Object.entries(by).map(([style, xs]) => ({ style, avg: Math.round(avg(xs) * 10) / 10, n: xs.length })).sort((a, b) => b.avg - a.avg || b.n - a.n);
    },
    /* Botanicals most common in the gins they rated four stars or more (by the guide's botanical, so "lemon peel"
       and "orange peel" count as citrus peel). */
    botanicals(n = 4) {
      const c = new Map(); D.loves().forEach((r) => new Set((r.gin.botanicals || []).map((b) => GinBotanicals.of(b)).filter(Boolean)).forEach((b) => c.set(b, (c.get(b) || 0) + 1)));
      return [...c.entries()].filter(([b]) => b.id !== 'juniper').sort((a, b) => b[1] - a[1]).slice(0, n).map(([b, k]) => ({ botanical: b, n: k }));
    },
    /* Your Ginsights: up to three things to do next time they buy or order, each from what they rated. Each is a short
       instruction (label), what it is about (what), why (why), and the flavour it is coloured and drawn by (axis), if any;
       `text` is the whole of it in a sentence. */
    rules(pal) {
      const out = [], st = D.styles(), loves = D.loves(), misses = D.misses(), bots = D.botanicals(1), one = (n) => (Math.round(Number(n) * 10) / 10).toFixed(1);
      // A style counts once two gins of it are rated: one bottle isn't a pattern.
      const best = st.find((x) => x.n >= 2 && x.avg >= 4);
      if (best) out.push({ k: 'style', label: 'Reach for', what: best.style, why: `You rate it ${one(best.avg)} ★ across ${best.n} gins`, text: `Reach for ${best.style}: you rate it ${best.avg} stars on average.` });
      if (bots[0] && bots[0].n >= 2) out.push({ k: 'botanical', label: 'Look for', what: bots[0].botanical.name, axis: bots[0].botanical.axis, why: `On the label: it's in ${bots[0].n} of your favourites`, text: `Look for ${bots[0].botanical.name.toLowerCase()} on the label: it's in ${bots[0].n} of your favourites.` });
      if (misses.length) { const m = GIN_AXES.map((a) => ({ a, d: avg(misses.map((r) => r.gin.profile[a.id])) - avg(loves.map((r) => r.gin.profile[a.id])) })).sort((x, y) => y.d - x.d)[0];
        if (m && m.d >= 1.5) out.push({ k: 'avoid', label: 'Go easy on', what: `${m.a.label}-heavy gins`, axis: m.a.id, why: 'Your lowest ratings lean that way', text: `Go easy on ${m.a.label.toLowerCase()}-heavy gins: your lowest ratings lean that way.` }); }
      if (out.length < 3 && pal) out.push(pal.sweet <= 2 ? { k: 'sweet', label: 'Choose', what: 'Light tonic', why: 'You like it dry, and less sugar lets the gin lead', text: 'Choose light tonic: you like it dry, and less sugar lets the gin lead.' }
        : { k: 'sweet', label: 'Pour', what: 'Indian tonic', why: 'A touch of sweetness rounds out the gins you like', text: 'Indian tonic suits you: a touch of sweetness rounds out the gins you like.' });
      return out.slice(0, 3);
    },
    /* What to ask for at a bar: their best palate match among well-known gins, with its serve. */
    order(pal) {
      const top = GinMatch.forPalate(pal, GinCatalogue.all().filter((g) => !g.custom), new Set(), 1)[0];
      return top ? { gin: top.gin, text: `Ask for ${top.gin.name} with ${top.gin.serve.garnish.toLowerCase()} and ${/tonic|none|soda|ale|half/i.test(top.gin.serve.tonic) ? top.gin.serve.tonic.toLowerCase() : top.gin.serve.tonic + ' tonic'}.` } : null;
    },
    /* The shelf against the flavour wheel: what's covered, and the one flavour most missing (the weakest axis among
       the palate's stronger ones, or simply the weakest when there's no palate). */
    gap(shelf, pal) {
      if (!shelf.length) return null;
      const cov = GinMatch.coverage(shelf), axes = pal ? D.portrait(pal).slice(0, 5).map((r) => r.axis) : GIN_AXES;
      const a = axes.slice().sort((x, y) => cov[x.id] - cov[y.id])[0];
      return cov[a.id] < 7 ? a : null;
    },
  };
  return D;
})();
