/* Vinterest Store: training (docs/store.md "Training").

   Two things, both for one person and never the store as a whole:
   - The basics (`data/retail-training.json`): a short course per kind of wine, red, white, sparkling and rosé first,
     then fortified, dessert and orange, and one on the counter itself. Each is a few lessons and questions a customer
     would ask. Fixed, checked text; nothing writes it at run time and it has nothing to do with what a store stocks.
   - How to sell each wine the store carries (`card`, `wineQs`): built with no call from Vinny's reading of the wine
     (its kind, style, flavours and line) and a table of styles, `BUCKETS`: who it is for, what to eat with it, when
     to offer it, and what else on the shelf to offer beside it.

   A style bucket is a customer's need said the way they say it ("a big, bold red for steak"). The same buckets are
   what a range is checked against (`cover`), so the buying tools to come ask the question training teaches:
   which customers can this shelf answer?

   Progress (`state`) is per signed-in user, kept on the server (RetailCloud.learn / learnSave) a key at a time and in
   memory for the visit, never on the device. A question counts once answered right; a course is done when its
   lessons are read and every question has been right; a wine is learned when each of its questions has been. */
const RetailLearn = {
  _d: null, state: {}, loaded: false, loading: false, error: null,
  ROUND: 5,
  data() { if (!this._d) this._d = _loadJSON('data/retail-training.json'); return this._d; },
  courses(tier) { return this.data().courses.filter((c) => !tier || c.tier === tier); },
  course(id) { return this.data().courses.find((c) => c.id === id) || null; },
  _tell() { try { window.dispatchEvent(new CustomEvent('vinterest:retail-learn')); } catch (e) {} },

  // ---- progress, per user ----
  async load() { if (this.loading) return; this.loading = true; this.error = null; this._tell();
    try { const r = await RetailCloud.learn(); const s = {}; (r.rows || []).forEach((x) => { if (x && x.key && x.state && typeof x.state === 'object') s[x.key] = { read: x.state.read || {}, right: x.state.right || {} }; }); this.state = s; this.loaded = true; }
    catch (e) { this.error = e.message || String(e); }
    this.loading = false; this._tell(); },
  clear() { this.state = {}; this.loaded = false; this.error = null; this._tell(); },
  _at(key) { return this.state[key] || (this.state[key] = { read: {}, right: {} }); },
  async _save(key) { try { await RetailCloud.learnSave(key, this.state[key]); this.error = null; } catch (e) { this.error = `Your progress wasn't saved: ${e.message || e}`; } this._tell(); },
  read(courseId, lessonId) { const s = this._at('course:' + courseId); if (s.read[lessonId]) return; s.read[lessonId] = 1; this._tell(); this._save('course:' + courseId); },
  /* An answer to a question of a course ('course:red') or a wine ('wine:<sku>'). Only a right one is kept. */
  answer(key, qid, right) { if (!right) return; const s = this._at(key); if (s.right[qid]) return; s.right[qid] = 1; this._tell(); this._save(key); },
  courseProgress(id) { const c = this.course(id), s = this.state['course:' + id] || { read: {}, right: {} }; if (!c) return null;
    const read = c.lessons.filter((l) => s.read[l.id]).length, right = c.qs.filter((q) => s.right[q.id]).length, total = c.lessons.length + c.qs.length;
    return { read, lessons: c.lessons.length, right, qs: c.qs.length, pct: Math.round((read + right) / total * 100), done: read === c.lessons.length && right === c.qs.length, started: read + right > 0 }; },
  wineProgress(w) { const qs = this.wineQs(w), s = this.state['wine:' + w.sku] || { right: {} }, right = qs.filter((q) => s.right[q.id]).length;
    return { right, qs: qs.length, done: qs.length > 0 && right === qs.length, started: right > 0 }; },
  /* Where one person stands: the basics finished, and the wines of the store's range they can sell. */
  summary() { const all = this.courses(), done = all.filter((c) => this.courseProgress(c.id).done).length;
    const wines = RetailRange.list().filter((x) => x.wine && this.bucket(x.wine)).map((x) => x.wine), learned = wines.filter((w) => this.wineProgress(w).done).length;
    const next = all.find((c) => !this.courseProgress(c.id).done) || null;
    return { courses: all.length, done, wines: wines.length, learned, next }; },

  // ---- dealing questions ----
  _hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; },
  _rand(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
  _shuffle(list, seed) { const r = this._rand(this._hash(String(seed))), a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
  /* A question as it is put on screen: its options in a new order, with which one is right. The first option of a
     written question is the right one. */
  deal(q, seed) { const order = this._shuffle(q.options.map((_, i) => i), q.id + ':' + seed); return { id: q.id, q: q.q, options: order.map((i) => q.options[i]), a: order.indexOf(0), why: q.why || '', about: q.about || null }; },
  /* A round of questions from a set: those not yet answered right first, then the rest, `n` at most. */
  round(key, qs, n, seed) { const s = this.state[key] || { right: {} }, todo = qs.filter((q) => !s.right[q.id]), had = qs.filter((q) => s.right[q.id]);
    return todo.concat(this._shuffle(had, key + seed)).slice(0, n || this.ROUND).map((q) => this.deal(q, seed)); },

  // ---- a wine's style, as a customer would ask for it ----
  /* For each style: how it is said (`label`), the customer it answers (`ask`, `who`), what to eat with it, when to
     offer it, the styles whose wines are clearly a wrong answer to that customer (`rivals`) and the styles whose
     food is clearly wrong for it (`far`). */
  BUCKETS: {
    'red-light': { label: 'Light, smooth red', ask: 'a light, smooth red that isn\'t drying', who: 'Someone who finds most reds too heavy', food: 'Roast chicken, salmon or pizza', when: ['A weeknight dinner', 'A red to serve a little cool', 'A gift for someone new to red'], rivals: ['red-full', 'red-sweet', 'white-full'], far: ['sweet', 'fort-sweet', 'spark-sweet'] },
    'red-mid': { label: 'Medium red', ask: 'an easy, medium red for pasta night', who: 'Someone who wants a red that goes with most dinners', food: 'Pasta with tomato sauce, burgers or roast pork', when: ['Pizza and pasta night', 'A bottle to bring to dinner', 'Feeding a crowd'], rivals: ['red-sweet', 'white-light', 'rose-dry'], far: ['sweet', 'white-light', 'spark-sweet'] },
    'red-full': { label: 'Full, bold red', ask: 'a big, bold red for steak', who: 'Someone who likes their reds dark and rich', food: 'Steak, ribs or aged cheddar', when: ['Steak night', 'A barbecue', 'A gift for a red drinker'], rivals: ['red-light', 'white-light', 'rose-dry'], far: ['white-light', 'sweet', 'spark-sweet'] },
    'red-sweet': { label: 'Red with some sweetness', ask: 'a red with a touch of sweetness', who: 'Someone who finds dry reds harsh', food: 'Sticky ribs, spicy wings or pulled pork', when: ['A casual get-together', 'Barbecue with a sweet sauce', 'Someone new to red wine'], rivals: ['red-full', 'red-light', 'red-mid'], far: ['white-light', 'fort-dry', 'white-full'] },
    'white-light': { label: 'Light, crisp white', ask: 'a crisp, dry white for the patio', who: 'Someone who wants something fresh and not sweet', food: 'Shellfish, salads or goat cheese', when: ['A warm afternoon', 'Before dinner', 'Seafood night'], rivals: ['white-full', 'white-sweet', 'red-full'], far: ['red-full', 'fort-sweet', 'sweet'] },
    'white-mid': { label: 'Medium, dry white', ask: 'a dry white for grilled fish, not too light and not too rich', who: 'Someone who wants a white that goes with most dinners', food: 'Grilled fish, chicken or vegetable pasta', when: ['A weeknight dinner', 'A bottle to bring to dinner', 'Feeding a crowd'], rivals: ['white-sweet', 'red-full', 'sweet'], far: ['red-full', 'fort-sweet', 'sweet'] },
    'white-full': { label: 'Rich, rounder white', ask: 'a rich, rounder white', who: 'Someone who likes a creamy, fuller white', food: 'Roast chicken, creamy pasta or lobster', when: ['A roast dinner', 'A holiday meal', 'A gift for a white drinker'], rivals: ['white-light', 'white-sweet', 'rose-dry'], far: ['red-full', 'fort-sweet', 'sweet'] },
    'white-sweet': { label: 'White with some sweetness', ask: 'a white with some sweetness, for spicy food', who: 'Someone who doesn\'t like dry wine', food: 'Spicy takeout such as Thai or Indian', when: ['Spicy takeout', 'Someone new to wine', 'A warm afternoon'], rivals: ['white-light', 'white-full', 'white-mid'], far: ['red-full', 'fort-dry', 'red-mid'] },
    'rose-dry': { label: 'Dry rosé', ask: 'a dry rosé', who: 'Someone who wants something fresh with a little more flavour than a white', food: 'Salads, grilled chicken or charcuterie', when: ['A picnic', 'A patio lunch', 'A turkey dinner'], rivals: ['rose-sweet', 'white-sweet', 'red-full'], far: ['red-full', 'fort-sweet', 'sweet'] },
    'rose-sweet': { label: 'Sweeter pink wine', ask: 'a sweeter, fruity pink wine', who: 'Someone who likes their wine soft and sweet', food: 'Spicy snacks or fresh fruit', when: ['A casual get-together', 'Someone new to wine', 'A warm afternoon'], rivals: ['rose-dry', 'red-full', 'white-light'], far: ['red-full', 'fort-dry', 'white-full'] },
    'spark-dry': { label: 'Dry sparkling', ask: 'dry bubbles for a toast', who: 'Someone marking an occasion, or after bubbles with food', food: 'Salty snacks, fried chicken or oysters', when: ['A toast', 'Brunch and mimosas', 'A host gift'], rivals: ['spark-sweet', 'sweet', 'white-sweet'], far: ['red-full', 'fort-sweet', 'red-mid'] },
    'spark-sweet': { label: 'Sweeter sparkling', ask: 'sweeter, fruity bubbles', who: 'Someone who finds dry bubbles sharp', food: 'Fruit, cake or brunch pastries', when: ['A birthday cake', 'Brunch', 'Someone new to wine'], rivals: ['spark-dry', 'white-light', 'red-full'], far: ['red-full', 'fort-dry', 'red-mid'] },
    'sweet': { label: 'Sweet dessert wine', ask: 'a sweet wine to have with dessert', who: 'Someone finishing a meal, or buying a gift', food: 'Fruit tarts, cheesecake or blue cheese', when: ['After dinner', 'A gift', 'A holiday meal'], rivals: ['white-light', 'spark-dry', 'red-full'], far: ['red-full', 'white-light', 'red-mid'] },
    'fort-sweet': { label: 'Sweet fortified wine', ask: 'something rich and sweet for after dinner', who: 'Someone who wants a small glass of something rich', food: 'Chocolate, nuts or blue cheese', when: ['After dinner', 'A cheese board', 'A winter gift'], rivals: ['fort-dry', 'white-light', 'red-light'], far: ['white-light', 'rose-dry', 'spark-dry'] },
    'fort-dry': { label: 'Dry fortified wine', ask: 'a dry fortified wine to sip before dinner', who: 'Someone who wants something savoury before a meal, or for cocktails', food: 'Olives, salted almonds or cured ham', when: ['Before dinner', 'With snacks', 'For cocktails'], rivals: ['fort-sweet', 'sweet', 'spark-sweet'], far: ['sweet', 'red-full', 'spark-sweet'] },
    'orange': { label: 'Orange wine', ask: 'something unusual, dry and savoury', who: 'Someone curious, who likes dry cider or sour beer', food: 'Spiced dishes, roasted vegetables or hard cheese', when: ['Something new to try', 'A dinner with bold flavours', 'A gift for a wine lover'], rivals: ['white-sweet', 'sweet', 'spark-sweet'], far: ['sweet', 'spark-sweet', 'fort-sweet'] },
  },
  /* A wine's style bucket from our reading of it; null for a wine not read or of no kind we teach. */
  bucket(w) { if (!w || !w.read || !w.style) return null; const s = w.style, sweet = (s.sweetness || 1) >= 3, body = s.body || 3;
    switch (w.type) {
      case 'red': return sweet ? 'red-sweet' : body >= 4 ? 'red-full' : body <= 2 ? 'red-light' : 'red-mid';
      case 'white': return sweet ? 'white-sweet' : body >= 4 ? 'white-full' : body <= 2 ? 'white-light' : 'white-mid';
      case 'rosé': return sweet ? 'rose-sweet' : 'rose-dry';
      case 'sparkling': return sweet ? 'spark-sweet' : 'spark-dry';
      case 'dessert': return 'sweet';
      case 'fortified': return sweet ? 'fort-sweet' : 'fort-dry';
      case 'orange': return 'orange';
      default: return null; } },
  KIND_WORD: { red: 'red', white: 'white', 'rosé': 'rosé', sparkling: 'sparkling wine', dessert: 'dessert wine', fortified: 'fortified wine', orange: 'orange wine' },
  _list(a) { return a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; },
  /* A wine in one plain line, every wine written the same way: "A light, dry red with cherry, raspberry and pepper." */
  describe(w) { const s = w.style || {}, body = (s.body || 3) <= 2 ? 'light' : (s.body || 3) >= 4 ? 'full-bodied' : 'medium-bodied', sw = (s.sweetness || 1) >= 4 ? 'sweet' : (s.sweetness || 1) === 3 ? 'off-dry' : 'dry', f = (w.flavours || []).slice(0, 3);
    return `A ${body}, ${sw} ${this.KIND_WORD[w.type] || 'wine'}${f.length ? ' with ' + this._list(f) : ''}`; },
  _fold(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); },
  /* The wines to set beside one as wrong answers: from the styles that are clearly not it, the store's own first. */
  _rivals(w, n) { const b = this.bucket(w), B = this.BUCKETS[b]; if (!B) return [];
    const mine = new Set(RetailRange.list().map((x) => String(x.sku))), out = [], names = new Set([this._fold(w.name)]);
    const pools = B.rivals.map((rb) => this._shuffle(RetailCatalogue.wines().filter((x) => x.sku !== w.sku && this.bucket(x) === rb && (x.flavours || []).length >= 2), w.sku + rb).sort((x, y) => mine.has(String(y.sku)) - mine.has(String(x.sku))));
    for (let i = 0; out.length < n && i < 40; i++) { const p = pools[i % pools.length], x = p[Math.floor(i / pools.length)]; if (!x) { if (pools.every((q) => !q[Math.floor(i / pools.length)])) break; continue; }
      const nm = this._fold(x.name); if (names.has(nm) || out.some((y) => this.describe(y) === this.describe(x)) || this.describe(x) === this.describe(w)) continue; names.add(nm); out.push(x); }
    return out; },
  _in(text, word) { return this._fold(text).split(/[^a-z0-9]+/).includes(this._fold(word)); },
  /* How to sell one wine: the line to say, who it is for, what to eat with it, when to offer it, and what else the
     store carries of the same style to offer beside it. */
  card(w) { const b = this.bucket(w), B = this.BUCKETS[b]; if (!B) return null;
    const also = RetailRange.list().filter((x) => x.wine && x.wine.sku !== w.sku && this.bucket(x.wine) === b).map((x) => x.wine).sort((x, y) => x.name.localeCompare(y.name)).slice(0, 3);
    return { bucket: b, style: B.label, say: w.best || this.describe(w) + '.', is: this.describe(w) + '.', who: B.who, ask: B.ask, food: B.food, when: B.when, also }; },
  /* The questions for one wine, built with no call: what it is, the customer it answers, what to eat with it and
     where it is from. One is left out when it can't be asked fairly (too few wrong answers, or the name answers it). */
  wineQs(w) { const b = this.bucket(w), B = this.BUCKETS[b]; if (!B) return []; const key = '_q' ; if (w[key] && w[key].mine === RetailRange.rows.size) return w[key].qs;
    const qs = [], rivals = this._rivals(w, 3);
    if (rivals.length === 3 && (w.flavours || []).length >= 2) {
      qs.push({ id: 'is', q: `Which of these describes ${w.name}?`, options: [this.describe(w), ...rivals.map((x) => this.describe(x))], why: w.best || '' });
      qs.push({ id: 'ask', q: `A customer asks for ${B.ask}. Which do you reach for?`, options: [w.name, ...rivals.map((x) => x.name)], why: `${this.describe(w)}. ${B.who}.` }); }
    qs.push({ id: 'food', q: `What would you suggest eating with ${w.name}?`, options: [B.food, ...B.far.map((k) => this.BUCKETS[k].food)], why: `It is a ${B.label.toLowerCase()}: ${B.food.toLowerCase()} suit its weight and style.` });
    const lands = RetailCatalogue.counts('country').map((x) => x.k).filter((c) => c !== w.country);
    if (w.country && lands.length >= 3 && !w.country.split(/\s+/).some((x) => this._in(w.name, x))) qs.push({ id: 'from', q: `Where is ${w.name} from?`, options: [w.country, ...this._shuffle(lands.slice(0, 7), w.sku).slice(0, 3)], why: [w.region, w.country].filter(Boolean).join(', ') + '.' });
    try { Object.defineProperty(w, key, { value: { mine: RetailRange.rows.size, qs }, enumerable: false, configurable: true }); } catch (e) {}
    return qs; },
  /* Which customers the store's range can answer: each style with the wines carried in it. The buying tools read this. */
  cover() { const by = {}; RetailRange.list().forEach((x) => { const b = x.wine && this.bucket(x.wine); if (b) (by[b] = by[b] || []).push(x.wine); });
    return Object.keys(this.BUCKETS).map((k) => ({ k, label: this.BUCKETS[k].label, ask: this.BUCKETS[k].ask, wines: by[k] || [] })); },
};
Object.assign(window, { RetailLearn });
