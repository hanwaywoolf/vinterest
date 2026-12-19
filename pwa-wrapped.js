/* Their year in wine, as a picture to share (the Wrapped card): what they scanned and rated this
   year, worked out from the wines on the phone with no Claude call. The screen (pwa-wrapped.jsx)
   only draws what `facts()` returns and shares the picture; nothing is sent anywhere unless they
   share it themselves, and the card carries no name, place or price of theirs. */
const Wrapped = {
  MIN: 5,              // rated wines of the year before there's a card (Carey, 19 Dec 2026: enough that a card is someone's who uses the app, not a download made to post one)
  SEASON: [11, 0],     // December and January: when Home offers it (WineDNA's link is there all year)
  DISMISS_KEY: 'vinterest_wrapped_dismissed', // the year Home's offer was closed for, this phone only
  WORDS: 3,

  /* The year the card is about: the one just gone through January, else the current one. */
  year(now = new Date()){ return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear(); },
  inSeason(now = new Date()){ return this.SEASON.includes(now.getMonth()); },

  _when(w){ const t = new Date(w.scanned_at || w.last_scanned || 0).getTime(); return t || 0; },
  _top(names){ const c = {}; names.filter(Boolean).forEach(n => { c[n] = (c[n] || 0) + 1; });
    const e = Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); return e[0] ? { name: e[0][0], count: e[0][1], of: e.length } : null; },
  _cap(s){ s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); },

  /* Everything the card says, or null when there isn't enough yet. Grapes and regions are counted
     under their one name (WineDNA.grape, WineDNA.region), a bottle by its lead grape. */
  facts(wines, now = new Date()){
    const year = this.year(now);
    const all = (wines || (typeof WineHistory !== 'undefined' ? WineHistory.getAll() : [])).filter(w => WineDNA.chosen(w) && new Date(this._when(w)).getFullYear() === year);
    const rated = all.filter(w => w.rating > 0);
    if (rated.length < this.MIN) return null;
    const type = this._top(all.map(w => WineDNA._t(w.type)));
    const grape = this._top(all.map(w => (w.grapes || [])[0]).filter(Boolean).map(g => WineDNA.grape(g)));
    const region = this._top(all.map(w => WineDNA.region(w)));
    // The card's colours follow the wine their top grape makes (a white grape's card is gold, a red's crimson,
    // sparkling blue), by the type most of those bottles are; with no grape, the type they have most of.
    const ofGrape = grape ? this._top(all.filter(w => (w.grapes || [])[0] && WineDNA.grape(w.grapes[0]) === grape.name).map(w => WineDNA._t(w.type))) : null;
    const theme = (ofGrape && ofGrape.name) || (type && type.name) || 'red';
    const countries = new Set(all.map(w => String(w.country || '').trim()).filter(Boolean)).size;
    const best = [...rated].sort((a, b) => b.rating - a.rating || this._when(b) - this._when(a))[0];
    const avg = Math.round(rated.reduce((s, w) => s + w.rating, 0) / rated.length);
    // Their taste in a few words: the style of the bottles they rated highest, then the flavours those share.
    const top = [...rated].sort((a, b) => b.rating - a.rating).slice(0, Math.max(3, Math.ceil(rated.length / 3)));
    const words = [...WineDNA.styleWords(top), ...WineDNA.flavourWords(top, this.WORDS)].slice(0, this.WORDS).map(x => this._cap(x));
    return { year, bottles: all.length, rated: rated.length, avg, band: ParkerScale.label(avg),
      type: type ? type.name : null, theme, grape, region, countries,
      best: best ? { name: WineDNA.shownName(best), vintage: best.vintage || null, rating: best.rating } : null, words };
  },
  ready(wines, now){ return !!this.facts(wines, now); },

  /* How many more ratings the card needs, for the screen that says so. */
  short(wines, now = new Date()){
    const year = this.year(now), all = (wines || WineHistory.getAll());
    return Math.max(0, this.MIN - all.filter(w => WineDNA.chosen(w) && w.rating > 0 && new Date(this._when(w)).getFullYear() === year).length);
  },

  /* Home offers it in season, once there's a card, until it's closed for that year. */
  offer(wines, now = new Date()){ return this.inSeason(now) && Store.get(this.DISMISS_KEY) !== String(this.year(now)) && this.ready(wines, now); },
  dismiss(now = new Date()){ Store.set(this.DISMISS_KEY, String(this.year(now))); },

  /* The line that goes with the picture in the share sheet. */
  shareText(f){ return `My ${f.year} in wine, from my WineDNA on Vinterest.`; },
  fileName(f){ return `vinterest-${f.year}-in-wine.png`; },
};
