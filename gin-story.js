/* Ginterest's story (docs/ginterest.md "The story"): what a gin is, told in a few short scenes the first time it comes
   into a drinker's world (scanned, added to the shelf, or rated), the way Vinterest's reveal tells a scanned wine. It
   is about three things: how it tastes, where it's from, and how to serve it. No Claude call: every fact is the gin's
   own (data/gin-catalogue.json, or what a scan read) or worked out here.

   GinStory.scenes(gin) is the list of scenes with their facts; a scene without its facts isn't in it. Each gin's story
   plays by itself once (`gin_story_seen`, on this device) and can be played again from the gin's own screen. Tests
   turn it off (window.GIN_STORY = 'off') unless they test it. */
const GinStory = (() => {
  const SEEN = 'gin_story_seen', MAP = _loadJSON('data/gin-map.json');
  const seen = () => GinDevice.json(SEEN, []) || [];
  const BACKBONE = new Set(['juniper', 'coriander', 'angelica', 'orris', 'liquorice', 'cassia']);
  const words = (t) => String(t || '').trim().split(/\s+/).filter(Boolean).length;
  /* The garnish as a kind the story can draw, from its words. */
  const GARNISH = [[/cucumber/i, 'cucumber', '#8fcf7a'], [/grapefruit/i, 'citrus', '#ff8f7a'], [/orange/i, 'citrus', '#ffa53d'], [/lemon|yuzu/i, 'citrus', '#ffe066'], [/lime/i, 'citrus', '#b8e05a'],
    [/apple|pear/i, 'slice', '#e8677f'], [/blueberr|blackberr/i, 'berries', '#6b5cc9'], [/strawberr|raspberr/i, 'berries', '#e8677f'], [/ginger/i, 'sticks', '#e6c98a'],
    [/rosemary|thyme|sage|bay|basil|mint/i, 'sprig', '#7fd6a2'], [/olive/i, 'olive', '#9fb86a']];
  let counts = null;
  /* How many catalogue gins list a botanical: fewer is more telling. */
  const rarity = (id) => { if (!counts) { counts = {}; GinCatalogue.all().forEach((g) => new Set((g.botanicals || []).map((b) => (GinBotanicals.of(b) || {}).id)).forEach((k) => { if (k) counts[k] = (counts[k] || 0) + 1; })); } return counts[id] || 0; };
  const S = {
    MAP,
    off: () => typeof window !== 'undefined' && window.GIN_STORY === 'off',
    seen: (id) => seen().includes(id),
    markSeen(id) { const s = seen(); if (!s.includes(id)) { s.push(id); GinDevice.set(SEEN, JSON.stringify(s.slice(-400))); } },
    /* Signed out or deleted: the next person here hasn't seen any. */
    forget() { GinDevice.remove(SEEN); },
    /* True when this gin's story should play by itself now: not off, and not yet seen. */
    due: (id) => !S.off() && !S.seen(id),
    /* A point on the map's drawing from [lat, lng] (the same sum scripts/gin-map.mjs draws the land with). */
    project: (lat, lng) => [((lng + 180) / 360) * MAP.w, ((MAP.north - Math.max(MAP.south, Math.min(MAP.north, lat))) / (MAP.north - MAP.south)) * MAP.h],
    /* Where it's from: {name, country, line, at: [lat, lng], exact}. The catalogue's own place, else the country's middle. */
    place(g) {
      const p = g.place, c = g.country && GinGuide.countries[g.country];
      if (p && Number.isFinite(p.lat) && Number.isFinite(p.lng)) return { name: p.name, country: g.country, line: p.line || (g.distillery ? `Made by ${g.distillery}.` : ''), at: [p.lat, p.lng], exact: true };
      if (c) return { name: g.country, country: '', line: g.distillery ? `Made by ${g.distillery}.` : '', at: c, exact: false };
      return null;
    },
    garnish(g) { const t = (g.serve && g.serve.garnish) || '', hit = GARNISH.find(([re]) => re.test(t)); return hit ? { kind: hit[1], color: hit[2] } : { kind: 'twist', color: '#ffe066' }; },
    /* The glass drawn is the one recommended: anything on a stem (a copa, a balloon, a wine glass, a coupe) is the bowl on a
       stem, a highball or Collins is the tall one, and a rocks or tumbler is the short one. */
    glass(g) { const t = ((g.serve && g.serve.glass) || '').toLowerCase(); return /copa|balloon|wine|goblet|stem|coupe|martini|nick|flute|gin glass/.test(t) ? 'copa' : /highball|collins|tall|long/.test(t) ? 'tall' : 'short'; },
    /* How it will suit them: the palate match and the favourite it is most like, or how many ratings until there is one. */
    you(g) {
      const pal = GinShelf.palate();
      if (!pal) return { need: GinDNA.needed() };
      const score = GinMatch.fit(pal, g);
      const like = GinDNA.loves().filter((r) => r.gin.id !== g.id).map((r) => ({ gin: r.gin, s: GinMatch.similarity(r.gin, g) })).sort((a, b) => b.s - a.s)[0];
      const shared = GIN_AXES.filter((a) => (g.profile[a.id] || 0) >= 6 && pal.profile[a.id] >= 5.5).slice(0, 2);
      return { score, word: score >= 80 ? 'Made for you' : score >= 62 ? 'Should suit you' : score >= 45 ? 'Worth a try' : 'A stretch for you', like: like && like.s >= 72 ? like.gin : null, shared };
    },
    /* The scenes, in order: [{k, ...facts, ms}]. `ms` is how long it stays: its words at a slow reading speed, plus
       time for its picture. */
    scenes(g) {
      const out = [], top = GinMatch.signature(g, 3).filter((a) => (g.profile[a.id] || 0) > 0);
      const add = (k, facts, text, picture = 1800) => out.push({ k, ...facts, ms: Math.max(3800, picture + words(text) * 330) });
      add('bottle', {}, `${g.name} ${g.distillery} ${g.style}`, 2200);
      // Halfway through, the drinker's own chart is laid over the gin's and the match is said (Carey, 26 Dec 2026):
      // the scene stays longer when there is one to show.
      const mine = S.you(g), pal = GinShelf.palate();
      if (top.length) add('flavour', { top, sweet: g.sweet <= 2 ? 'Dry' : g.sweet <= 4.5 ? 'Off-dry' : 'Sweet', you: pal ? mine : null, pal: pal ? pal.profile : null }, `${g.note || ''} leads with ${top.map((a) => a.label).join(' ')}`, pal ? 5200 : 2600);
      const bots = [...new Map((g.botanicals || []).map((b) => [GinBotanicals.of(b), b]).filter(([m]) => m).map(([m, b]) => [m.id, { name: b, b: m }])).values()]
        // What sets this gin apart first: the botanicals fewest gins in the catalogue have (cucumber before lemon peel),
        // with the backbone nearly every gin shares (juniper, coriander, the roots) last.
        .sort((x, y) => (BACKBONE.has(x.b.id) - BACKBONE.has(y.b.id)) || (rarity(x.b.id) - rarity(y.b.id))).slice(0, 4);
      if (bots.length >= 2) add('botanicals', { bots }, bots.map((x) => `${x.name} ${x.b.taste}`).join(' '), 1500);
      const place = S.place(g);
      if (place) add('place', { place }, `${place.name} ${place.country} ${place.line}`, 3000);
      if (g.serve && g.serve.garnish) add('serve', { garnish: S.garnish(g), glass: S.glass(g), tonic: GinGuide.tonics[g.serve.tonic] || null }, `${g.serve.garnish} ${g.serve.tonic} ${g.serve.glass} ${g.serve.ratio}`, 2600);
      // How it suits them is always the second scene, straight after the bottle, so someone who skips or closes early
      // has still seen it (Carey, 23 Dec 2026). With no palate yet it shows where the match will be, clearly not a
      // score, and how many gins to rate first.
      out.splice(1, 0, { k: 'you', you: S.you(g), ms: 5200 });
      // The last thing asked is the thing Ginterest most needs: a rating, if they've tasted it and haven't said yet.
      if (!(GinShelf.rating(g.id) || {}).stars) out.push({ k: 'rate', ms: 60000 });
      return out;
    },
  };
  return S;
})();
