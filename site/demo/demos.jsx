/* Vinterest website — the demo screens.

   Each demo is one of the app's real screens (the scan result, the post-scan deck, WineDNA, Home,
   My Wines…) drawn in a phone frame from the memory-only store in store.js, so what the page shows
   is what the app does, and it can't drift from it. site.js calls VinterestDemo.mount(el, kind)
   when a phone nears the viewport and update(p) as the demo plays (p: 0 to 1 through its section).
   A demo never takes a real tap (the frame is pointer-events:none and inert) and nothing here
   calls the network.

   Most demos are "the screen, scrolled": update(p) glides the screen's own scroll container. Some
   also do what a visitor would with a finger, by clicking the real controls at the right moment
   (opening "Why N%?", turning a deck card, sliding the score) and are undone or redone as p moves
   back and forth. The Vinny demo types a question and answer instead, from what Vinny really said
   (data/onboarding-sample.json). */

const _DEMO_NOOP = () => {};

/* Rating a bottle here must not show the XP toast over the page. */
XPSystem.awardAndToast = function (reasons) { return this.award(reasons); };

/* The app draws some full-screen overlays straight into document.body (the Blind Call result). On the
   website that would cover the whole page, so while a demo has claimed a phone's overlay layer
   (window.__demoPortal) they're drawn inside that phone instead. */
const _realCreatePortal = ReactDOM.createPortal;
ReactDOM.createPortal = function (child, node, key) {
  const t = window.__demoPortal;
  return _realCreatePortal.call(this, child, node === document.body && t && t.isConnected ? t : node, key);
};

/* The demos never call Claude. Where a real screen asks for text (the WineDNA summary, the
   sommelier script, the scan cards), it gets what Claude really wrote for the sample user, captured
   once by `npm run site:capture` into captured.json, like the onboarding slides' Vinny answer.
   Anything not captured rejects, and the screen shows what it shows when Claude can't be reached. */
const _DEMO_CAPTURED = _loadJSON('site/demo/captured.json');
window.claude = {
  complete(arg) {
    const purpose = arg && arg.purpose, prompt = String((arg && arg.messages && arg.messages[0] && arg.messages[0].content) || '');
    if (window.__demoCapture) return Promise.resolve(window.__demoCapture(purpose, prompt)); // site-capture.mjs
    const a = _DEMO_CAPTURED.answers || {};
    const text = purpose === 'winedna_summary' ? a.winedna_summary
      : purpose === 'scancard' ? a.scancard
      : purpose === 'wine_deep' ? a.wine_deep
      : purpose === 'learn_article' ? a.learn_article
      : purpose === 'vintage_info' ? a.vintage_info
      : purpose === 'education' ? a.education
      : purpose === 'price' ? (/Ardanza/.test(prompt) ? a.price_ardanza : null)
      : purpose === 'sommelier_script' ? (/^Condense/.test(prompt) ? a.sommelier_short : a.sommelier_long) : null;
    return text ? Promise.resolve(text) : Promise.reject(new Error('The website demos make no calls'));
  },
};

/* The Price tab asks a partner shop's feed for the very bottle (Shops.match, the Worker's /shop-match). The demos make no
   network calls: no partner has it, so the tab shows the captured price estimate as before. */
if (typeof Shops !== 'undefined') Shops.match = () => Promise.resolve(null);

/* ── helpers ── */
const _ownText = (n) => Array.from(n.childNodes).filter((c) => c.nodeType === 3).map((c) => c.textContent).join('').trim();
const _findText = (root, re) => Array.from(root.querySelectorAll('*')).find((n) => re.test(_ownText(n)));
/* A tap on the first element whose own text matches, as a finger would (the click bubbles to the handler). */
const _tapText = (root, re) => { const hit = _findText(root, re); if (hit) hit.click(); return !!hit; };
/* React remembers an input's value itself, so set it the way the browser does and fire the event it listens to. */
function _setInput(input, v) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, String(v));
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
/* The rating card's score slider (TrackSlider): a role="slider" element that takes pointer events,
   not an input. Setting a score is a tap at the right place along it, as a finger would: a
   pointerdown at that x (which sets the value), then the pointerup that lets go. */
const _scoreSlider = (root) => root.querySelector('[role="slider"][aria-label="Rating"]');
function _setScore(slider, score) {
  // The rating is a dial (RatingDial): the finger lands on its arc, 270° from bottom-left round to
  // bottom-right, with the centre at (100, 104) of its 200×180 drawing.
  // Blind Call's sliders are still horizontal bars: the point is a fraction along them.
  const min = Number(slider.getAttribute('aria-valuemin')), max = Number(slider.getAttribute('aria-valuemax'));
  const r = slider.getBoundingClientRect(), f = (score - min) / (max - min), dial = slider.getAttribute('aria-label') === 'Rating';
  const deg = (-135 + f * 270) * Math.PI / 180;
  const init = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0,
    clientX: dial ? r.left + (100 + 76 * Math.sin(deg)) / 200 * r.width : r.left + f * r.width,
    clientY: dial ? r.top + (104 - 76 * Math.cos(deg)) / 180 * r.height : r.top + r.height / 2 };
  slider.dispatchEvent(new PointerEvent('pointerdown', init));
  slider.dispatchEvent(new PointerEvent('pointerup', init));
}
const _scoreNow = (slider) => Number(slider.getAttribute('aria-valuenow')) || 0; // 0 while unset
/* Runs fn now and every 120ms until it says it's done (screens fill in after their first paint). */
function _until(fn, tries = 40) {
  let dead = false;
  (function go(n) { if (dead || fn() || n <= 0) return; setTimeout(() => go(n - 1), 120); })(tries);
  return () => { dead = true; };
}
/* Some screens bring a part of themselves into view (WineDNA opening a section, Learn jumping to one, an article's last button).
   In the app that scrolls the screen; on the website the browser would scroll the page as well, to wherever that phone is, moving
   it under the reader. Inside a demo phone, only the phone's own scrolling areas move. */
{
  const native = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (arg) {
    const phone = this.closest && this.closest('.phone-app');
    if (!phone) return native.call(this, arg);
    const block = arg && typeof arg === 'object' ? arg.block || 'start' : arg === false ? 'end' : 'start';
    for (let n = this.parentElement; n && phone.contains(n); n = n.parentElement) {
      if (n.scrollHeight <= n.clientHeight + 1 || !['auto', 'scroll'].includes(getComputedStyle(n).overflowY)) continue;
      // The phone is drawn scaled, so a distance on screen is k times the scroller's own pixels.
      const a = this.getBoundingClientRect(), b = n.getBoundingClientRect(), k = b.height && n.clientHeight ? b.height / n.clientHeight : 1;
      const top = (a.top - b.top) / k, room = n.clientHeight - a.height / k;
      n.scrollTop += block === 'end' ? top - room : block === 'center' ? top - room / 2 : block === 'nearest' ? (top < 0 ? top : top > room ? top - room : 0) : top;
    }
  };
}
/* The screen's own vertical scroller: the tallest overflowing element inside it. */
function _demoScroller(root) {
  let best = null, room = 40;
  root.querySelectorAll('*').forEach((el) => {
    const oy = el.scrollHeight - el.clientHeight;
    if (oy <= room) return;
    const st = getComputedStyle(el).overflowY;
    if (st === 'auto' || st === 'scroll') { best = el; room = oy; }
  });
  return best;
}
/* Glides a scroller to wherever it's last been sent, so a jump (a caption clicked, a panel opening
   and making the page longer) reads as a scroll rather than a cut. */
function _glider(getEl) {
  let target = 0, raf = 0;
  const step = () => {
    const s = getEl();
    if (!s) { raf = 0; return; }
    const d = target - s.scrollTop;
    if (Math.abs(d) < 0.6) { s.scrollTop = target; raf = 0; return; }
    s.scrollTop += d * 0.1; // slow enough that a jump to a far part glides rather than swings
    raf = requestAnimationFrame(step);
  };
  return { to(t) { target = t; if (!raf) raf = requestAnimationFrame(step); }, stop() { cancelAnimationFrame(raf); raf = 0; } };
}
const _clamp01 = (x) => Math.max(0, Math.min(1, x));
const _ease = (x) => { x = _clamp01(x); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };

/* The deck's progress dots are its jump buttons; the last one is the rating card. */
const _deckDots = (el) => { const sw = el.querySelector('.sc-swipe'), bar = sw && sw.parentElement && sw.parentElement.firstElementChild; return bar ? Array.from(bar.children) : null; };
const _DECK_CARDS = 9;
const _topCard = (el) => el.querySelector('.sc-swipe > div > div');
/* What it takes to reach the deck's rating card, and a score in it. */
const _RATE_TO = 92;
/* Where the Blind Call part sits in the deck demo's p (see the caption's data-at in index.html). */
const BLIND_AT = 0.75, BLIND_END = 0.777;

/* The bottle in the camera: the sample user's next scan. `tracked` keeps the scan from being saved
   into the demo user's wines, so the other demos never change. */
/* The bottle the front page's camera is pointed at (its photo is site/video/ardanza.png): another vintage of the wine the
   sample user rated highest, so its match leads with "you gave the 2016 a 94". The same reading the films' scan returns. */
const _HERO_WINE = { name: 'Viña Ardanza Reserva', peak: { from: 2026, to: 2036, basis: 'style' }, alternative: '', producer: 'La Rioja Alta', vintage: 2020, region: 'Rioja', sub_region: 'Rioja Alta',
  country: 'Spain', type: 'red', grapes: ['Tempranillo', 'Garnacha'], blend: true, grapes_basis: 'known', grape_shares: null, body: 0.62, tannins: 0.5, acidity: 0.62, sweetness: 0.03,
  texture: null, effervescence: null, abv: 13.5, tasting_notes: ['Dried cherry', 'Vanilla', 'Tobacco'], food_pairings: ['Roast lamb', 'Manchego', 'Chorizo'], price_usd: 38,
  description: 'A classic Reserva from La Rioja Alta.' };
function _openScan(view, unlock, fresh, scanned, keep) {
  if (!keep) DemoPersona.reset();   // `keep`: the comparison's phones, which loop beside one another and must not empty each other's stores
  const wine = { ...(scanned || DemoPersona.user.scanned), confidence: 'high' };
  // A confirmed scan opens its grape's and region's quizzes (ScanFlow.unlockLearning): what the
  // "Keep learning" options after a score are built from. `tracked` skips it, so do it here.
  if (unlock) ScanFlow.unlockLearning(wine);
  // `fresh`: a scan as it just happened (the reveal plays, and the app saves the wine); otherwise a screen asking for a view.
  Handoff.openWine({ wine, source: 'camera', tracked: !fresh, view: fresh ? undefined : view });
}

/* Seven Blind Calls on their reds, close to each label's profile but calling the tannins a little grippier, so the palate
   has a score, a ring per trait and a habit to show. The accuracy is worked out as the app does. */
function _blindCall(w, axes, o) {
  const c = (v) => Math.max(0, Math.min(1, v)), guess = {};
  axes.forEach((k, i) => { guess[k] = c(w[k] + o[i]); });
  const miss = axes.map((k) => Math.abs(guess[k] - w[k]));
  const accuracy = Math.max(0, 1 - miss.reduce((a, b) => a + b, 0) / miss.length * 1.6);
  ScanFlow.saveBlindResult(w, { accuracy, amount: Math.round(accuracy * 40), guess });
}
function _seedBlind() {
  const off = [[0.04, -0.06, 0.15], [-0.05, 0.05, 0.2], [0.08, 0.03, 0.12], [-0.03, -0.04, 0.17], [0.06, 0.07, 0.1], [0.02, -0.02, 0.18], [-0.06, 0.04, 0.14]];
  WineHistory.getAll().filter((w) => typeof w.body === 'number' && typeof w.tannins === 'number').slice(0, 7).forEach((w, i) => _blindCall(w, ['body', 'acidity', 'tannins'], off[i]));
}
/* ── What Pro adds (the `pro` demo) ──
   The sample user's rack: most of it bottles they've rated, and two bought since and still corked, one of them young. */
const _RACK = { 'Viña Ardanza Reserva': 2, 'Imperial Reserva': 3, 'Viña Tondonia Reserva': 1, 'Châteauneuf-du-Pape La Crau': 2, 'Catena Malbec': 4 };
const _RACK_NEW = [
  { name: 'Barolo Bussia', producer: 'Poderi Aldo Conterno', vintage: 2021, region: 'Barolo', country: 'Italy', type: 'red', grapes: ['Nebbiolo'], body: 0.78, tannins: 0.88, acidity: 0.74, n: 2 },
  { name: 'Chablis', producer: 'William Fèvre', vintage: 2022, region: 'Chablis', country: 'France', type: 'white', grapes: ['Chardonnay'], body: 0.4, acidity: 0.8, texture: 0.3, n: 2 },
];
function _seedRack() {
  WineHistory.getAll().forEach((w) => { if (_RACK[w.name]) Cellar.set(w, _RACK[w.name]); });
  _RACK_NEW.forEach(({ n, ...w }) => { WineHistory.track({ ...w, sweetness: 0.03, tasting_notes: [], confidence: 'high' }); const x = WineHistory.find(w); if (x) Cellar.set(x, n); });
}
/* PodGlass needs an account and the server. Here the real screen opens on this week's episode, already recorded: its summary
   is the app's own outline of the sample user's week, and the recording is silence, played muted, so the player runs. Only this
   phone sees it: anywhere else on the page the card stays away, as it does where sign-in isn't set up. */
let _podOn = false, _podWeeks = null;
const _realPodCard = PodGlass.card;
function _podEpisodes() {
  if (_podWeeks) return _podWeeks;
  const at = (n) => new Date(Date.now() - n * 7 * 864e5);
  return (_podWeeks = [0, 1, 2, 3].map((n) => { const o = PodGlass.outline(DemoPersona.pod, at(n)); return { period: o.period, title: o.title, summary: o.lines, seconds: [214, 198, 221, 206][n], script: PodGlass.sampleInfo().script, outline: o }; }));
}
PodGlass.card = function (wines, now) { if (!_podOn) return _realPodCard.call(this, wines, now); const e = _podEpisodes(); return { outline: e[0].outline, need: null, recorded: true, count: e.length }; };
PodGlass.open = (id) => Promise.resolve({ ...(_podEpisodes().find((e) => e.period === id) || _podEpisodes()[0]), audio: _silence(214) });
PodGlass.cached = () => (_podOn ? _podEpisodes() : []);
let _hush = null;
function _silence(secs) {
  if (_hush) return _hush;
  const rate = 3000, n = rate * secs, b = new Uint8Array(44 + n).fill(128), d = new DataView(b.buffer), str = (o, t) => [...t].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
  str(0, 'RIFF'); d.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, rate, true); d.setUint32(28, rate, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); str(36, 'data'); d.setUint32(40, n, true);
  return (_hush = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })));
}
function _PodScreen(props) { _podOn = true; try { return PodGlassScreen(props); } finally { _podOn = false; } }
/* Spain, half way: its first two chapters done and the third begun. */
function _seedCourse() {
  if ((Courses.get().r || {})[Courses.key('Spain', 'Rioja')]) return;
  Courses.chapters('Spain').slice(0, 3).forEach((c, i) => { const qs = Courses.pool('Spain', c.ch); Courses.markRead('Spain', c.ch); qs.slice(0, i < 2 ? qs.length : 2).forEach((q) => QuizMastery.recordAnswer(Courses.setId('Spain', c.ch), q.q, true)); });
}
function _seedExam() { const d = Exams.get(); if (((d.e || {})['topic:red_grapes'] || {}).passed) return; d.e = { ...(d.e || {}), 'topic:red_grapes': { best: 18, tries: 1, at: Date.now() - 9 * 864e5, passed: Date.now() - 9 * 864e5 } }; Exams.save(d); Exams.setName('Alex Morgan'); }
/* The report is on the month just gone, whatever today is, so the sample user's bottles are dated around it while the screen
   opens (it reads them once), then put back as they were. */
function _monthWines() {
  const was = WineHistory.getAll(), a = TasteMonth._start(TasteMonth.latest()).getTime(), day = 864e5;
  const mine = was.filter((w) => w.rating > 0 && !_RACK_NEW.some((x) => x.name === w.name)), inMonth = ['Viña Ardanza Reserva', 'Viña Tondonia Reserva', 'Châteauneuf-du-Pape La Crau', 'Catena Malbec'];
  let k = 0, j = 0;
  WineHistory.save(mine.map((w) => { const t = inMonth.includes(w.name) ? a + (3 + 5 * k++) * day : a - (12 + 9 * j++) * day, iso = new Date(t).toISOString(); return { ...w, scanned_at: iso, last_scanned: iso }; }));
  setTimeout(() => { try { WineHistory.save(was); } catch (e) { /* the next demo resets the store anyway */ } }, 700);
}

/* The comparison's palate phone opens each trait's page, texture among them, and texture is a white wine's trait: there this
   drinker has also had five whites and made a Blind Call on each (body, acidity and texture, as the app asks of a white).
   Safe to run again: the phones beside it loop, and each run leaves the same wines and calls. */
const _PALATE_WHITES = [
  { name: 'Chablis', producer: 'William Fèvre', vintage: 2021, region: 'Chablis', country: 'France', grapes: ['Chardonnay'], body: 0.4, acidity: 0.8, texture: 0.3, rating: 90, off: [0.05, -0.04, 0.06] },
  { name: 'Albariño', producer: 'Pazo de Señoráns', vintage: 2022, region: 'Rías Baixas', country: 'Spain', grapes: ['Albariño'], body: 0.42, acidity: 0.76, texture: 0.28, rating: 88, off: [-0.04, 0.05, 0.09] },
  { name: 'Pouilly-Fuissé', producer: 'Louis Jadot', vintage: 2020, region: 'Burgundy', country: 'France', grapes: ['Chardonnay'], body: 0.6, acidity: 0.6, texture: 0.62, rating: 89, off: [0.06, 0.03, -0.05] },
  { name: 'Condrieu', producer: 'E. Guigal', vintage: 2020, region: 'Rhône Valley', country: 'France', grapes: ['Viognier'], body: 0.74, acidity: 0.4, texture: 0.8, rating: 91, off: [-0.05, 0.06, -0.08] },
  { name: 'Sauvignon Blanc', producer: 'Cloudy Bay', vintage: 2023, region: 'Marlborough', country: 'New Zealand', grapes: ['Sauvignon Blanc'], body: 0.36, acidity: 0.82, texture: 0.22, rating: 87, off: [0.03, -0.05, 0.07] },
];
function _seedPalate() {
  try {
    const have = WineHistory.getAll();
    _PALATE_WHITES.forEach(({ off, rating, ...w }) => {
      const wine = { ...w, type: 'white', sweetness: 0.05, tasting_notes: [], confidence: 'high' };
      if (!have.some((x) => x.name === w.name && x.producer === w.producer)) WineHistory.add(wine, rating);
      _blindCall(wine, ['body', 'acidity', 'texture'], off);
    });
    _seedBlind();
  } catch (e) { /* the palate still draws, with fewer calls */ }
}

/* Mastery in the comparison's phones: the studied drinker, their whites and every Blind Call, whatever the phones beside it have done to the store. */
function _vsMastery() { [DemoPersona.user.scanned, _HERO_WINE].forEach((w) => { try { WineHistory.remove(w.name, w.vintage); } catch (e) { /* not there */ } }); _seedPalate(); _seedMastery(); }
/* A scan story playing elsewhere on the page (the hero, the comparison's match) saves its bottle for a moment, and the comparison's
   palate phones add five whites. A screen that counts the drinker's bottles opens without them. */
function _tidyScans() { [DemoPersona.user.scanned, _HERO_WINE, ..._PALATE_WHITES].forEach((w) => { try { WineHistory.remove(w.name, w.vintage); } catch (e) { /* not there */ } }); }

/* The Mastery demo's sample user: a drinker twelve bottles in who has studied a fair bit. Their wines have
   opened their grapes and regions, the question banks Claude wrote for those (captured once, like the rest)
   are in, and they have answered a good share of each. A snapshot from five weeks ago, lower, gives the
   radar its dashed "where you were" outline. Done in this demo's own setup, after DemoPersona.reset(), so the
   other demos' stores (the Keep learning tiles, the Learn hub) are untouched. */
function _seedMastery() {
  try {
    Device.setMasteryView({ grapes: 'bunch', shape: 'chart' }); // the sketched bunches and the radar, not the lists
    const banks = _DEMO_CAPTURED.banks || {};
    Object.keys(banks).forEach((k) => Store.set(k, banks[k]));
    WineHistory.getAll().forEach((w) => { try { ScanFlow.unlockLearning({ ...w, confidence: 'high' }); } catch (e) { /* the rest still shows */ } });
    const answer = (setId, pool, n) => (pool || []).slice(0, n).forEach((q) => QuizMastery.recordAnswer(setId, q.q, true));
    [['Tempranillo', 13], ['Grenache', 9], ['Syrah', 8], ['Malbec', 6], ['Nebbiolo', 3]].forEach(([g, n]) => answer('grape:' + g, grapeQuizBank(g), n));
    [['Rioja', 14], ['Rhône Valley', 9], ['Mendoza', 7], ['Piedmont', 3]].forEach(([r, n]) => answer(RegionQuizBank.setId(r), RegionQuizBank.get(r), n));
    [['red_grapes', 14], ['white_grapes', 6], ['rose', 3], ['sparkling', 5]].forEach(([t, n]) => answer('topic:' + t, QuizMastery.topicPool(t), n));
    _loadJSON('data/onramp.json').slice(0, 4).forEach((a) => Store.set('vinterest_' + a.id + '_done', '1'));
    _seedBlind();
    const m = KnowledgeMap.compute(WineHistory.getAll()), then = Date.now() - 35 * 864e5, a = {};
    m.areas.forEach((x) => { a[x.id] = Math.round(x.score * 0.55); });
    Store.setJSON(KnowledgeMap.HISTORY_KEY, { [KnowledgeMap._week(then)]: { t: then, o: Math.round(m.overall * 0.55), a } });
    KnowledgeMap.note(m);
  } catch (e) { /* the demo still draws, with an emptier map */ }
}

/* The sample user has done some studying, so the Mastery map and the Learn tab look lived in: most of
   the red Wine Basics quiz and a few articles read. Done here, after every module has loaded, and
   folded into the seeded store (DemoPersona.rebase), so each demo's reset keeps it. */
(function seedStudy() {
  try {
    QuizMastery.topicPool('red_grapes').slice(0, 12).forEach((q) => QuizMastery.recordAnswer('topic:red_grapes', q.q, true));
    QuizMastery.topicPool('sparkling').slice(0, 4).forEach((q) => QuizMastery.recordAnswer('topic:sparkling', q.q, true));
    (ContentEngine.shelf(WineHistory.getAll()) || []).slice(0, 2).forEach((st) => LearnProgress.markArticle(st.id));
    // WineDNA says "Explore Next is ready" once, at the top, the first time a type opens: they've seen it, so the demo opens on the profile.
    Flags.setExploreReadySeen(ExploreNext.readyTypes(WineHistory.getAll()));
    DemoPersona.rebase();
  } catch (e) { /* the demos still work, with an emptier map */ }
})();

/* The article the Learn demo opens: the sample user's own "From Rioja to Rhône Valley" piece. Its text is
   what Claude wrote for it (captured), not something composed here. */
const _articleStub = () => ({ ...DemoPersona.slides.article, id: 'demo-article' });
/* The bottle whose details the My Wines demo opens: their best-loved Rioja. */
const _detailWine = () => WineHistory.getAll().find((w) => /Ardanza/i.test(w.name));

/* The wine list the dinner-table film scans: what Claude would read off a restaurant's list (name, type,
   region, price, main grape, and style as three digits for body, tannins and acidity, 1 to 9). The
   best match for the sample user, a classic Rioja Reserva, is first and inside their usual spend. */
const _FILM_LIST = [
  { name: 'Contino Reserva', type: 'red', region: 'Rioja', country: 'Spain', vintage: 2017, price: 'BOTTLE:44', grape: 'Tempranillo', style: '656' },
  { name: 'Barolo Serralunga', type: 'red', region: 'Piedmont', country: 'Italy', vintage: 2018, price: 'BOTTLE:78', grape: 'Nebbiolo', style: '887' },
  { name: 'Pouilly-Fuissé', type: 'white', region: 'Burgundy', country: 'France', vintage: 2021, price: 'BOTTLE:62', grape: 'Chardonnay', style: '616' },
  { name: 'Chianti Classico Riserva', type: 'red', region: 'Tuscany', country: 'Italy', vintage: 2019, price: 'BOTTLE:55', grape: 'Sangiovese', style: '677' },
  { name: 'Cloudy Bay Sauvignon Blanc', type: 'white', region: 'Marlborough', country: 'New Zealand', vintage: 2023, price: 'BOTTLE:49', grape: 'Sauvignon Blanc', style: '418' },
  { name: 'Châteauneuf-du-Pape', type: 'red', region: 'Rhône Valley', country: 'France', vintage: 2019, price: 'BOTTLE:84', grape: 'Grenache', style: '765' },
  { name: 'Champagne Brut', type: 'sparkling', region: 'Champagne', country: 'France', vintage: null, price: 'BOTTLE:95', grape: 'Chardonnay', style: '518' },
  { name: 'Pinot Noir', type: 'red', region: 'Burgundy', country: 'France', vintage: 2020, price: 'BOTTLE:72', grape: 'Pinot Noir', style: '667' },
  { name: 'Malbec Reserva', type: 'red', region: 'Mendoza', country: 'Argentina', vintage: 2020, price: 'BOTTLE:46', grape: 'Malbec', style: '865' },
  { name: 'Rosé de Provence', type: 'rosé', region: 'Provence', country: 'France', vintage: 2023, price: 'BOTTLE:42', grape: 'Grenache', style: '316' },
];
/* The scan result for that list's best match, as it opens when it's picked. */
function _filmResult() {
  DemoPersona.reset();
  const { style, grape, ...wine } = TasteMatch.fromListEntry(_FILM_LIST[0]);
  Handoff.openWine({ wine: { ...wine, confidence: 'high' }, source: 'camera', tracked: true, view: 'result' });
}

/* Which nav tab is lit under each screen, as in the app.
   A demo is one screen, or several stacked as `layers` (only one is shown at a time). `steps` say what
   each part of the demo (a caption) shows, from p = `at`: which layer, where it scrolls to (`to`: 'top', a
   selector, or text on the screen), whether it then reads on through the content (`drift`), and `do`
   what a visitor would tap or type there. */
const _DEMO_SCREENS = {
  scan: { nav: 'scan', Screen: ScanCardsScreen, view: 'result', stopAt: /^what next\?$/i },
  // The scan story (the reveal): the app's own scenes, one per caption (label and drinking window, match, taste, grape, place, one thing to say, the ways out).
  reveal: { nav: 'scan', Screen: ScanCardsScreen, fresh: true },
  deck: { nav: 'scan', Screen: ScanCardsScreen, view: 'deck' },
  rate: { nav: 'scan', Screen: ScanCardsScreen, fresh: true },   // the story's end sheet: the rating, then the ways out
  keep: { nav: 'scan', Screen: ScanCardsScreen, view: 'deck' },
  // One part per caption, each scrolled to the section it talks about, then reading gently on.
  dna: { nav: 'profile', Screen: WineDNAScreen, steps: [
    { at: 0, to: 'top', drift: 0.2 },
    { at: 0.125, to: '[data-testid="dna-rules"]', drift: 0.25 }, // Next time you're buying: reach for, skip, try
    { at: 0.25, to: '[data-testid="dna-taste-tiles"]', drift: 0.3 }, // the portrait: a tile per trait
    // The script sits straight under the portrait it's written from: the short one, then a tap on Long.
    { at: 0.375, to: '[data-section="scripts"]', drift: 0.1, do: [{ tap: /^Short$/ }] },
    { at: 0.5, to: '[data-section="scripts"]', drift: 0.2, do: [{ tap: /^Long$/ }] },
    // On down the screen in its own order: the “house” wines, value, where to look next.
    { at: 0.625, to: '[data-section="house"]', drift: 0.3 },
    { at: 0.7, to: '[data-section="value"]', drift: 0.3 },
    { at: 0.775, to: '[data-section="explore"]', drift: 0.3 },
    { at: 0.875, to: '[data-section="knows"]', drift: 0.5, ms: 8000 }, // How Well We Know You, last
  ] },
  // WineDNA for the film (site/video/winedna-demo.html): red from the top down, then a tap on White and the same for it. One part per
  // beat; the film moves p to a part's `at` when its time comes.
  dnafilm: { nav: 'profile', Screen: WineDNAScreen, steps: [
    { at: 0, to: 'top', drift: 0.05, ms: 3000 },
    { at: 0.06, to: 'top', do: [{ tap: /^White$/ }] },
    { at: 0.12, to: 'top', do: [{ tap: /^Rosé$/ }] },
    { at: 0.18, to: 'top', do: [{ tap: /^Sparkling$/ }] },
    { at: 0.24, to: 'top', drift: 0.05, ms: 3000, do: [{ tap: /^Red$/ }] },
    { at: 0.3, to: 'top', drift: 0.75, ms: 7500 },
    { at: 0.36, to: '[data-section="knows"]', drift: 0.3, ms: 7000 },
    { at: 0.42, to: '[data-section="house"]', drift: 0.3, ms: 6500 },
    { at: 0.48, to: '[data-section="taste"]', drift: 0.55, ms: 7500 },
    { at: 0.54, to: '[data-section="value"]', drift: 0.35, ms: 6500 },
    { at: 0.6, to: '[data-section="explore"]', drift: 0.45, ms: 7500 },
    { at: 0.66, to: '[data-section="scripts"]', drift: 0.12, ms: 7500 },
  ] },
  home: { nav: 'home', Screen: HomeScreen },
  // My Wines as the visitor's own rating left it: nothing is reset, so the bottle rated in the demo before is in the list (the film).
  after: { nav: 'mywines', Screen: MyWinesScreen, keepStore: true },
  wines: { nav: 'mywines', layers: [
    { id: 'list', Screen: MyWinesScreen },
    { id: 'detail', Screen: WineDetailScreen, setup() { Handoff.openWine({ wine: _detailWine(), source: 'history' }); } },
  ], steps: [
    { at: 0, layer: 'list', to: 'top', drift: 0.5, ms: 6000, do: [{ layer: 'list', input: ['input[placeholder^="Search"]', ''] }] },
    { at: 0.2, layer: 'list', to: 'top', do: [{ layer: 'list', type: ['input[placeholder^="Search"]', 'Rioja'] }] },
    { at: 0.4, layer: 'detail', to: 'top', drift: 0.9, ms: 9000, do: [{ layer: 'detail', tap: /^Details$/ }] },
    { at: 0.6, layer: 'detail', to: 'top', drift: 1.2, ms: 10000, do: [{ layer: 'detail', tap: /^Learn$/ }] },
    { at: 0.8, layer: 'detail', to: 'top', drift: 0.8, ms: 8000, do: [{ layer: 'detail', tap: /^Shop$/ }] },
  ] },
  learn: { nav: 'learn', layers: [
    { id: 'hub', Screen: LearnScreen },
    { id: 'article', Screen: GenArticleScreen, setup() { Handoff.genArticle.set(_articleStub()); } },
  ], steps: [
    { at: 0, layer: 'hub', to: 'top', drift: 0.4, ms: 6000 },
    { at: 0.25, layer: 'hub', to: /^wine basics$/i, drift: 0.4, ms: 6000 },
    { at: 0.5, layer: 'hub', to: /^region quizzes$/i, drift: 0.5, ms: 6000 },
    { at: 0.75, layer: 'article', to: 'top', drift: 0.9, ms: 14000 },
  ] },
  // The dinner-table film (site/video): the scanned wine list sorted by match, the best match, and the
  // sommelier script. Driven from outside by update(p): 0 the list, .17 sorted by match, .34 the result, .67 the script.
  // The result comes first so its setup (which resets the store) runs before the list's.
  film: { nav: 'scan', layers: [
    { id: 'result', nav: 'scan', Screen: ScanCardsScreen, setup() { _filmResult(); } },
    { id: 'list', nav: 'scan', Screen: WineListScreen, setup() { Handoff.wineList.set({ demo: false, wines: _FILM_LIST, currency: 'GBP' }); } },
    { id: 'script', nav: 'profile', Screen: WineDNAScreen },
  ], steps: [
    { at: 0, layer: 'list', to: 'top' },
    { at: 0.17, layer: 'list', to: 'top', drift: 0.25, ms: 3000, do: [{ layer: 'list', tap: /^Best match$/ }] },
    { at: 0.34, layer: 'result', to: 'top', drift: 0.5, ms: 3800 },
    { at: 0.67, layer: 'script', to: '[data-section="scripts"]' },
  ] },
  // The Mastery section: the whole picture (overall and the radar), the grapes, the regions (the wine map)
  // and the palate. One layer only, so its setup can build the study history; the parts scroll and open.
  mastery: { nav: 'learn', layers: [
    { id: 'map', nav: 'learn', Screen: MasteryMapScreen, setup() { _seedMastery(); } },
  ], steps: [
    { at: 0, layer: 'map', to: 'top', drift: 0.5, ms: 7000 },
    { at: 0.25, layer: 'map', to: '[data-section="grapes"]', drift: 0.05, ms: 4000 },
    { at: 0.5, layer: 'map', to: '[data-section="map"]', drift: 0.05, ms: 4000 },
    { at: 0.75, layer: 'map', to: '[data-section="palate"]', drift: 0.05, ms: 4000 },
  ] },
  // What Pro adds: the cellar and dinner, this week's PodGlass, a country course, an exam and its certificate, the month's report.
  pro: { nav: 'mywines', layers: [
    { id: 'cellar', nav: 'mywines', Screen: CellarScreen, setup() { _seedRack(); } },
    { id: 'pod', nav: 'learn', Screen: _PodScreen },
    { id: 'course', nav: 'learn', Screen: CourseScreen, keep: () => _seedCourse(), setup() { _seedCourse(); Handoff.course.set({ country: 'Spain', ch: null }); } },
    { id: 'chapter', nav: 'learn', Screen: CourseScreen, keep: () => _seedCourse(), setup() { Handoff.course.set({ country: 'Spain', ch: 'Rioja' }); } },
    { id: 'exam', nav: 'learn', Screen: ExamScreen, setup() { const d = Exams.get(); if (d.e) delete d.e['topic:white_grapes']; Exams.save(d); Handoff.exam.set('topic:white_grapes'); } },
    { id: 'cert', nav: 'learn', Screen: ExamScreen, keep: () => _seedExam(), setup() { _seedExam(); Handoff.exam.set('topic:red_grapes'); } },
    { id: 'month', nav: 'profile', Screen: MonthScreen, setup() { _monthWines(); } },
  ], steps: [
    { at: 0, layer: 'cellar', to: '[data-testid="cellar-glance"]', do: [{ wait: '[data-testid="dinner-result"]', tap: /^×$/ }] },
    { at: 0.17, layer: 'cellar', to: '[data-testid="cellar-dinner"]', do: [{ tap: /^Roast lamb$/ }] },
    { at: 0.34, layer: 'pod', to: 'top', do: [{ play: 47 }] },
    { at: 0.5, layer: 'course', to: 'top', drift: 0.5, ms: 5500 },
    { at: 0.58, layer: 'chapter', to: 'top', drift: 0.9, ms: 7000 },
    { at: 0.67, layer: 'exam', to: 'top', fresh: true, do: [{ exam: 4 }] },
    { at: 0.76, layer: 'cert', to: '[data-testid="exam-certificate"]' },
    { at: 0.85, layer: 'month', to: 'top', drift: 1.1, ms: 9000 },
  ] },
  // A region quiz's first question, for the comparison block's picture of it (scripts/site-shots.mjs): no section plays it.
  quiz: { nav: 'learn', layers: [
    { id: 'q', nav: 'learn', Screen: QuizScreen, setup() { _seedMastery(); Handoff.quiz.set({ mode: 'region', region: 'Rhône Valley' }); } },
  ], steps: [{ at: 0, layer: 'q', to: 'top' }] },
  /* The comparison block's phones (#vs in index.html): each plays one thing once, driven by site.js (p from 0 to 1 over the
     figure's data-loop seconds), and again when its tab is chosen. A part marked `fresh` opens its screen anew each time. */
  // The story's match scene: the ring winding up to the match, then a reason for and a reason against.
  vsmatch: { nav: 'scan', layers: [
    { id: 'scan', nav: 'scan', Screen: ScanCardsScreen, setup() {
      const w = DemoPersona.user.scanned;
      Handoff.openWine({ wine: { ...w, confidence: 'high' }, source: 'camera', tracked: false });
      setTimeout(() => { try { WineHistory.remove(w.name, w.vintage); } catch (e) { /* the bottle stays */ } }, 700);   // a fresh scan saves its bottle
    } },
  ], steps: [{ at: 0, layer: 'scan', fresh: true, do: [{ story: 9000, from: 'match', until: 'match' }] }] },
  // The deck's nine cards, a card at a time, each read down.
  vsdeck: { nav: 'scan', Screen: ScanCardsScreen, view: 'deck', keep: true },
  // A Blind Call on the deck's taste card: the three sliders, locked in, the result.
  vsblind: { nav: 'scan', Screen: ScanCardsScreen, view: 'deck', keep: true },
  vsrules: { nav: 'profile', layers: [{ id: 'dna', nav: 'profile', Screen: WineDNAScreen, setup: _tidyScans }], steps: [{ at: 0, layer: 'dna', to: 'top', drift: 0.24, ms: 6000 }] },
  vsportrait: { nav: 'profile', layers: [{ id: 'dna', nav: 'profile', Screen: WineDNAScreen, setup: _tidyScans }], steps: [{ at: 0, layer: 'dna', to: '[data-testid="dna-taste-tiles"]', pad: 60, drift: 'end', ms: 44000 }] },
  vsscript: { nav: 'profile', layers: [{ id: 'dna', nav: 'profile', Screen: WineDNAScreen, setup: _tidyScans }], steps: [
    { at: 0, layer: 'dna', to: '[data-section="scripts"]', do: [{ tap: /^Short$/ }] },
    { at: 0.5, layer: 'dna', to: '[data-section="scripts"]', drift: 0.12, ms: 4000, do: [{ tap: /^Long$/ }] },
  ] },
  vshub: { nav: 'learn', layers: [{ id: 'hub', nav: 'learn', Screen: LearnScreen, setup: _tidyScans }], steps: [{ at: 0, layer: 'hub', to: 'top', drift: 'end', ms: 34000 }] },
  vsarticle: { nav: 'learn', layers: [{ id: 'article', nav: 'learn', Screen: GenArticleScreen, setup() { Handoff.genArticle.set(_articleStub()); } }],
    steps: [{ at: 0, layer: 'article', to: 'top', drift: 'end', ms: 28000 }] },
  // A region quiz played through: five questions, each answered and its fact read, then the result.
  vsquiz: { nav: 'learn', layers: [
    { id: 'q', nav: 'learn', Screen: QuizScreen, setup() { _seedMastery(); Handoff.quiz.set({ mode: 'region', region: 'Rhône Valley' }); } },
  ], steps: [{ at: 0, layer: 'q', fresh: true, do: [{ quiz: 'Rhône Valley' }] }] },
  vsshape: { nav: 'learn', layers: [{ id: 'map', nav: 'learn', Screen: MasteryMapScreen, setup: _vsMastery }], steps: [
    { at: 0, layer: 'map', to: 'top', drift: 0.55, ms: 6500 },
    { at: 0.5, layer: 'map', to: '[data-section="grapes"]', drift: 0.5, ms: 6500 },
  ] },
  vsmap: { nav: 'learn', layers: [{ id: 'map', nav: 'learn', Screen: MasteryMapScreen, setup: _vsMastery }], steps: [
    { at: 0, layer: 'map', to: '[data-section="map"]', drift: 0.35, ms: 6500 },
    { at: 0.5, layer: 'map', to: '[data-section="palate"]', drift: 0.3, ms: 6500 },
  ] },
  // The palate, then each trait's own page in turn, as a tap on its ring opens it.
  vspalate: { nav: 'learn', layers: [
    { id: 'map', nav: 'learn', Screen: MasteryMapScreen, setup: _vsMastery },
    ...['body', 'acidity', 'tannins', 'texture'].map((id) => ({ id, nav: 'learn', Screen: PalateTraitScreen, setup() { _seedPalate(); Handoff.palateTrait.set(id); } })),
  ], steps: [
    { at: 0, layer: 'map', to: '[data-section="palate"]' },
    ...['body', 'acidity', 'tannins', 'texture'].flatMap((id, i) => [
      { at: (3.4 + i * 7.2) / 34, layer: 'map', to: '[data-section="palate"]', do: [{ press: '[data-trait="' + id + '"]' }] },
      { at: (4.6 + i * 7.2) / 34, layer: id, to: 'top', fresh: true, drift: 'end', ms: 3800 },
    ]),
  ] },
  // The front page's carousel: one screen for each thing the app does.
  hero: { nav: 'scan', layers: [
    // The scan story, as a fresh scan plays it. The app saves a scanned wine, which would add a bottle to the WineDNA beside it: take it back out.
    { id: 'scan', nav: 'scan', Screen: ScanCardsScreen, setup() {
      _openScan(undefined, false, true, _HERO_WINE);
      const w = _HERO_WINE;
      setTimeout(() => { try { WineHistory.remove(w.name, w.vintage); } catch (e) { /* the bottle stays */ } }, 700);
    } },
    { id: 'dna', nav: 'profile', Screen: WineDNAScreen },
    { id: 'learn', nav: 'learn', Screen: LearnScreen },
    { id: 'vinny', nav: 'home', Screen: _VinnyScreen },
    { id: 'wines', nav: 'mywines', Screen: MyWinesScreen },
  ], steps: [
    // The camera (drawn by the page) reads the label, and the story opens on its label scene.
    { at: 0, layer: 'scan', do: [{ story: 4800, until: 'label' }] },
    // The story carries on to the match, held there until its ring has filled and its reason is read.
    { at: 1 / 6, layer: 'scan', follows: [0], do: [{ story: 6500, from: 'match', until: 'match' }] },
    { at: 2 / 6, layer: 'dna', to: 'top', drift: 0.5, ms: 7000 },
    // Learn: what's up next for them, then down to the grapes and regions they've opened.
    { at: 3 / 6, layer: 'learn', to: 'top', drift: 0.9, ms: 8000 },
    { at: 4 / 6, layer: 'vinny', do: [{ vinny: true }] },
    { at: 5 / 6, layer: 'wines', to: 'top', drift: 0.6, ms: 7000 },
  ] },
};

/* The look the app opens on (Signature: thin type, square edges, hairline controls, and the drinker's own colours over
   the top of the screen), as pwa-app.jsx sets it. This bundle is only the website's demos, so it is on for all of it. */
Signature.active = true; Signature.light = false;
/* Their colours, over every screen but the scan, which glows in the wine's own (pwa-app.jsx). */
function _DemoStage({ on }) { return on ? <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: -50, bottom: 0, pointerEvents: 'none' }}><SignatureStage /></div> : null; } // from the top of the status bar (50px, site.css)

/* The bar at the foot, with the space a real phone leaves under it: without it the last tab's name ran into the
   phone's rounded corner. */
function _DemoNav({ active }) { return <div style={{ flexShrink: 0, background: Signature.BG, paddingBottom: 14 }}><BottomNav active={active} nav={_DEMO_NOOP} showPro={_DEMO_NOOP} dark /></div>; }

/* One layer of a demo: its screen, set up (what it reads from the handoff) just before it renders, and
   faded in when it's the one being shown. */
function _Layer({ l, active }) {  // remounted (key) to play its screen again
  React.useMemo(() => { if (l.setup) l.setup(); }, []);
  if (l.keep) l.keep();   // what its screen reads again each time it draws, put back if another phone's reset has taken it
  const S = l.Screen;
  return <div data-layer={l.id} style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', background: _DECK_DARK.bg,
    opacity: active ? 1 : 0, visibility: active ? 'visible' : 'hidden', transition: `opacity .4s ease, visibility 0s linear ${active ? 0 : 0.4}s` }}>
    <S nav={_DEMO_NOOP} back={_DEMO_NOOP} showPro={_DEMO_NOOP} isTablet={false} />
  </div>;
}

function _DemoFrame({ kind, ctl }) {
  const d = _DEMO_SCREENS[kind];
  const Screen = d.Screen;
  const [layer, setLayer] = React.useState(ctl.layer);
  const [bumps, setBumps] = React.useState({});
  ctl.setLayer = (id) => { ctl.layer = id; setLayer(id); };
  ctl.restart = (id) => setBumps((b) => ({ ...b, [id]: (b[id] || 0) + 1 }));
  const cur = d.layers && d.layers.find((l) => l.id === layer);
  // The app's dark stage, its default (pwa-app.jsx wraps the screens in the same provider); the website shows the app as it opens.
  return <DeckTheme.Provider value={_DECK_DARK}><div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: _DECK_DARK.bg, fontFamily: C.P, position: 'relative' }}>
    {/* Where the app's full-screen overlays (the Blind Call result) are drawn, so they cover the phone, not the page. */}
    <div data-portal style={{ position: 'absolute', inset: 0, transform: 'translateZ(0)', pointerEvents: 'none', zIndex: 60 }} />
    {d.layers
      ? <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>{d.layers.map((l) => <_Layer key={l.id + ':' + (bumps[l.id] || 0)} l={l} active={layer === l.id} />)}</div>
      : <Screen nav={_DEMO_NOOP} back={_DEMO_NOOP} showPro={_DEMO_NOOP} isTablet={false} />}
    <_DemoNav active={(cur && cur.nav) || d.nav} />
    <_DemoStage on={(cur ? cur.Screen : Screen) !== ScanCardsScreen} />
  </div></DeckTheme.Provider>;
}

/* Ask Vinny's box as the app draws it: the text follows the cursor, so a long question shows its
   end, not its start, as it's typed. */
function _VinnyField({ text, placeholder, caret, dim }) {
  const box = React.useRef(null), txt = React.useRef(null);
  React.useLayoutEffect(() => {
    if (box.current && txt.current) txt.current.style.transform = 'translateX(' + Math.min(0, box.current.clientWidth - txt.current.offsetWidth - 2) + 'px)';
  });
  return <div ref={box} style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', overflow: 'hidden' }}>
    <style>{'@keyframes vcaret{0%,55%{opacity:1}56%,100%{opacity:0}}'}</style>
    <span ref={txt} style={{ display: 'inline-flex', alignItems: 'center', flex: 'none', fontSize: 16, fontFamily: C.P, whiteSpace: 'nowrap', color: text ? '#fff' : dim }}>
      {text || placeholder}
      {caret && <i style={{ width: 1.5, height: 19, marginLeft: 1, background: '#fff', animation: 'vcaret 1s steps(1) infinite' }} />}
    </span>
  </div>;
}

/* Vinny, as on Home: the real Home screen faded behind the real Ask Vinny bar (VinnyBar) and answer
   card (VinnyAnswers). The question types into the bar, it sends, "Thinking…", and the answer types
   out, all from p, so going back untypes it. The text is what Vinny really answered for this user
   (data/onboarding-sample.json, captured by npm run sample:onboarding). All of it is laid out from
   the start, invisible, so nothing moves or grows while it plays. */
const _VINNY_AT = { qEnd: 0.28, send: 0.34, answer: 0.44, end: 0.9 };
function _VinnyDemo({ ctl, bare }) {
  const [p, setP] = React.useState(ctl.p);
  React.useEffect(() => { ctl.set = setP; return () => { ctl.set = null; }; }, []);
  const v = DemoPersona.slides.vinny[0], T = _VINNY_AT;
  const span = (a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)));
  const sent = p >= T.send, thinking = sent && p < T.answer;
  const typedQ = sent ? '' : v.q.slice(0, Math.floor(span(0.02, T.qEnd) * v.q.length));
  const nA = Math.floor(span(T.answer, T.end) * v.a.length);
  const field = <_VinnyField text={typedQ} placeholder={sent ? 'Ask a follow-up…' : 'Ask Vinny about wine…'} caret={!!typedQ && !sent} dim="rgba(255,255,255,0.5)" />;
  const full = <span style={{ opacity: 0 }}>{v.a}</span>;
  const a = !sent ? full
    : thinking ? <span style={{ position: 'relative', display: 'block' }}>{full}<span style={{ position: 'absolute', left: 0, top: 0, fontSize: 15, fontStyle: 'italic', color: 'rgba(255,255,255,0.7)' }}>Thinking…</span></span>
    : <>{v.a.slice(0, nA)}<span style={{ opacity: 0 }}>{v.a.slice(nA)}</span></>;
  return <DeckTheme.Provider value={_DECK_DARK}><div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: _DECK_DARK.bg, fontFamily: C.P, position: 'relative' }}>
    <div style={{ flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', opacity: 0.32, filter: 'blur(1px)' }}>
        <HomeScreen nav={_DEMO_NOOP} back={_DEMO_NOOP} showPro={_DEMO_NOOP} isTablet={false} />
      </div>
      <div style={{ position: 'relative', padding: '62px 16px 0' }}>
        <VinnyBar field={field} hasText={!!typedQ} canSend={false} lit={!!typedQ && !sent} />
        <div style={{ opacity: sent ? 1 : 0, transform: sent ? 'none' : 'translateY(6px)', transition: 'opacity .35s, transform .35s' }}>
          <VinnyAnswers ground="#141013" turns={[{ q: v.q, a }]} />
        </div>
      </div>
    </div>
    {!bare && <_DemoNav active="home" />}
    <_DemoStage on={!bare} />
  </div></DeckTheme.Provider>;
}
/* Vinny as one layer of the front page's carousel (its bottom bar is the frame's). */
const _heroVinny = { set: null, p: 0 };
function _VinnyScreen() { return <_VinnyDemo ctl={_heroVinny} bare />; }

const VinterestDemo = {
  /* Draws the demo into el (a 390 x 844 box) and returns { update(p), unmount() }. */
  mount(el, kind) {
    if (kind === 'vinny') {
      DemoPersona.reset();
      const ctl = { set: null, p: 0 }, root = ReactDOM.createRoot(el);
      root.render(<_VinnyDemo ctl={ctl} />);
      return { update(p) { ctl.p = p; if (ctl.set) ctl.set(p); }, unmount() { root.unmount(); } };
    }
    const d = _DEMO_SCREENS[kind];
    if (!d) throw new Error('Unknown demo: ' + kind);
    const isScan = d.Screen === ScanCardsScreen;
    let gen = 0, cancel = () => {};
    const ctl = { layer: d.layers ? d.layers[0].id : null, setLayer: null };
    const root = ReactDOM.createRoot(el);
    const draw = () => {
      gen++;
      cancel();
      if (kind === 'vsblind') { const bw = DemoPersona.user.scanned; Store.remove(ScanFlow.blindKey(bw)); Store.remove(ScanFlow._blindDoneKey(bw)); }   // played again: the call it saved last time round goes
      if (isScan) _openScan(d.view, kind === 'keep', d.fresh, undefined, d.keep); else if (!d.keepStore && !kind.startsWith('vs')) DemoPersona.reset();
      // Rendered right now, not on React's schedule: the scan screen reads the handoff as it opens, and
      // another demo mounting in the meantime would have changed it.
      ReactDOM.flushSync(() => root.render(<_DemoFrame key={gen} kind={kind} ctl={ctl} />));
      // The keep-learning demo begins on the deck's last card, the rating card; the rating demo on the story's end sheet (Skip takes it there).
      if (kind === 'keep') cancel = _until(() => { const dots = _deckDots(el); if (!dots || dots.length < _DECK_CARDS) return false; dots[_DECK_CARDS - 1].click(); return true; });
      if (kind === 'rate') cancel = _until(() => _tapText(el, /^Skip$/), 60);
    };
    draw();

    let lastP = 0;
    /* Scroller demos: glide the screen's scroller to p of the way down (or to just above stopAt). */
    let scroller = null, stopEl = null;
    const glide = _glider(() => scroller);
    const findScroller = (within) => { if (!scroller || !scroller.isConnected || within) scroller = _demoScroller(within || el); return scroller; };
    const scrollEnd = () => {
      const max = scroller.scrollHeight - scroller.clientHeight;
      if (!d.stopAt) return max;
      if (!stopEl || !stopEl.isConnected) stopEl = _findText(el, d.stopAt);
      if (!stopEl) return max;
      const top = stopEl.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
      return Math.max(1, Math.min(max, top - scroller.clientHeight * 0.55));
    };
    const scrollTo = (f, within) => { if (findScroller(within)) glide.to(f * scrollEnd()); };

    /* Things a visitor would tap, done at a point in p and undone going back: each keeps trying
       until the control is on screen. */
    const acts = [];
    if (kind === 'scan') acts.push({ at: 0.5, text: /^Why \d+%\?/, on: false, busy: false });
    const runActs = (p) => acts.forEach((a) => {
      const want = p >= a.at;
      if (want === a.on || a.busy) return;
      a.busy = true;
      _until(() => {
        if (!_tapText(el, a.text)) return false;
        a.on = want; a.busy = false;
        // Opening or closing something changes how long the screen is, so where p of the way down (or
        // "the end") is has moved: work it out again once it has settled.
        [150, 500].forEach((ms) => setTimeout(() => scrollTo(lastP), ms));
        return true;
      }, 30);
      setTimeout(() => { a.busy = false; }, 4000);
    });

    /* Stepped demos (d.steps): one part per caption. Entering a part shows its layer, does what a
       visitor would there (tap a tab, type a search), goes to what the part is about, and then reads
       gently on for `drift` screen-heights over `ms` (never through the whole screen). Nothing moves
       on its own between parts: a part is left only when the reader picks another. */
    const layerEl = (id) => (id && el.querySelector('[data-layer="' + id + '"]')) || el;
    const scrollers = {};
    const scrollerFor = (id) => {
      const c = scrollers[id || ''];
      if (c && c.isConnected && c.clientHeight > 0) return c;
      return (scrollers[id || ''] = _demoScroller(layerEl(id)));
    };
    const topOf = (root, sc, to, pad) => {
      if (!to || to === 'top') return 0;
      const target = typeof to === 'string' ? root.querySelector(to) : _findText(root, to);
      if (!target) return null;
      // The phone is drawn scaled (the website's phones, the films), so a distance on screen is `k` times the scroller's own pixels.
      const sr = sc.getBoundingClientRect(), k = sr.height && sc.clientHeight ? sr.height / sc.clientHeight : 1;
      return Math.max(0, (target.getBoundingClientRect().top - sr.top) / k + sc.scrollTop - (pad == null ? 10 : pad));
    };
    let stepAt = -1, live = [], driftRaf = 0;
    const stopAll = () => { live.splice(0).forEach((f) => f()); cancelAnimationFrame(driftRaf); driftRaf = 0; glide.stop(); };
    const later = (fn, ms) => { const t = setTimeout(fn, ms); live.push(() => clearTimeout(t)); };
    const typeInto = (root, sel, text) => {
      live.push(_until(() => {
        const i = root.querySelector(sel);
        if (!i) return false;
        if (i.value) _setInput(i, '');
        for (let n = 1; n <= text.length; n++) later(() => { const j = root.querySelector(sel); if (j) _setInput(j, text.slice(0, n)); }, 500 + n * 260);
        return true;
      }, 40));
    };
    const enterStep = (k) => {
      const st = d.steps[k], prev = stepAt;
      // A part of the scan story starts the story over unless it carries on from the part before it (`follows`); a `fresh` part always opens anew.
      const again = st.fresh || (prev !== -1 && (st.do || []).some((a) => a.story || a.rate) && !(st.follows || []).includes(prev));
      stopAll();
      stepAt = k;
      if (again && ctl.restart) ctl.restart(st.layer);
      if (ctl.setLayer && st.layer) ctl.setLayer(st.layer);
      (st.do || []).forEach((a) => {
        const root = layerEl(a.layer);
        // A layer started over is a new element a moment later: the story's parts look it up each time.
        const R = () => layerEl(st.layer);
        if (a.story) {
          // The scan story, a scene every a.story ms (from the scene named in a.from, reached at once by quick swipes, up to the one in a.until, if any): held on one scene and turned by a swipe, as the Scan section does.
          const go = (n) => {
            const root = R();
            const st2 = root.querySelector('.rv-stage');
            if (!st2 || root.querySelector('[data-testid="reveal-tips"]')) return later(() => go(n - 1), 150);
            if (!root.querySelector('[data-testid="reveal-paused"]')) { rvTouchIn(root, 0); return later(() => go(n - 1), 150); }
            const sc = root.querySelector('[data-testid="reveal-scene"]'), at = sc && sc.getAttribute('data-scene');
            if (at === 'end' || at === a.until) return;
            const i = RV_KEYS.indexOf(at), early = a.from && i > -1 && i < RV_KEYS.indexOf(a.from);
            // Chosen from a later scene (the region's pill, then the grape's): a swipe back.
            const late = a.until && i > RV_KEYS.indexOf(a.until);
            later(() => { rvTouchIn(R(), late ? 140 : -140); later(() => go(1), 500); }, early || late ? 350 : a.story);   // look again once the new scene is up
          };
          later(() => go(60), again ? 400 : 60);
        } else if (a.rate) {
          // The story's end sheet: Skip takes it there, then the dial is turned up to the rating, a point at a time.
          live.push(_until(() => {
            const root = R(), stage = root.querySelector('.rv-stage');
            if (!stage || root.querySelector('[data-testid="reveal-tips"]')) return false;
            const skip = root.querySelector('[data-rv-stop]');
            if (skip && /Skip/.test(skip.textContent)) skip.click();
            live.push(_until(() => {
              const sl = _scoreSlider(R());
              if (!sl) return false;
              const from = 80, t0 = performance.now(), MS = 2600;
              const turn = (now) => {
                const q = Math.min(1, (now - t0) / MS), v = Math.round(from + (a.rate - from) * _ease(q)), dial = _scoreSlider(R());
                if (dial && _scoreNow(dial) !== v) _setScore(dial, v);
                if (q < 1) driftRaf = requestAnimationFrame(turn);
              };
              later(() => { driftRaf = requestAnimationFrame(turn); }, 900);
              return true;
            }, 60));
            return true;
          }, 60));
        } else if (a.quiz) {
          // A quiz played as a person would: read the question, answer it (one of the five wrong), read the fact, on to the next.
          const bank = () => { try { return RegionQuizBank.get(a.quiz) || []; } catch (e) { return []; } };
          let n = 0;
          const read = () => {
            if (!R().querySelector('[data-testid="quiz-feedback"]')) return later(read, 200);
            later(() => { if (_tapText(R(), /^(Next Question|See Results)( →)?$/) && n < 5) later(ask, 700); }, 3200);
          };
          const ask = () => {
            const root = R(), opts = Array.from(root.querySelectorAll('.qz-opt')), qEl = root.querySelector('.qz-in');
            if (!opts.length || !qEl) return later(ask, 200);
            const q = bank().find((x) => x.q === qEl.textContent.trim()), right = q ? q.opts[q.a] : null;
            let pick = Math.max(0, opts.findIndex((o) => right && o.textContent.trim().endsWith(right)));
            if (n === 2) pick = (pick + 1) % opts.length;
            n++;
            later(() => { const o = R().querySelectorAll('.qz-opt')[pick]; if (o) o.click(); read(); }, 2400);
          };
          later(ask, 900);
        } else if (a.play) {
          // The player runs, muted (its recording is silence): from a.play seconds in, and stopped when the part is left.
          live.push(_until(() => {
            const au = R().querySelector('audio');
            if (!au) return false;
            au.muted = true;
            later(() => { try { au.currentTime = a.play; } catch (e) { /* from the start then */ } const p = au.play(); if (p && p.catch) p.catch(() => {}); }, 500);
            live.push(() => { try { au.pause(); } catch (e) { /* gone */ } });
            return true;
          }, 60));
        } else if (a.exam) {
          // An exam begun and a few questions answered; nothing is marked, as in the app.
          let n = 0;
          const ask = () => {
            const o = R().querySelectorAll('[data-testid="exam-option"]');
            if (!o.length) return later(ask, 200);
            later(() => { const x = R().querySelectorAll('[data-testid="exam-option"]')[(n * 2 + 1) % 4]; if (x) x.click(); n++; if (n < a.exam) later(() => { _tapText(R(), /^Next$/); later(ask, 500); }, 700); }, 1300);
          };
          later(() => live.push(_until(() => { const b = R().querySelector('[data-testid="exam-start"]'); if (!b) return false; b.click(); later(ask, 500); return true; }, 40)), 2200);
        } else if (a.wait && !root.querySelector(a.wait)) { /* nothing to undo */
        } else if (a.press) later(() => live.push(_until(() => {
          // A finger on a control: it gives for a moment, and the part after this one opens what it opens.
          const t = root.querySelector(a.press);
          if (!t) return false;
          t.style.transition = 'transform .16s, background .16s'; t.style.borderRadius = '14px'; t.style.transform = 'scale(.9)'; t.style.background = 'rgba(255,255,255,.14)';
          later(() => { t.style.transform = ''; t.style.background = ''; }, 420);
          return true;
        }, 20)), 450);
        else if (a.type) typeInto(root, a.type[0], a.type[1]);
        else if (a.open) [].concat(a.open).forEach((sel) => live.push(_until(() => { const t = root.querySelector(sel + ' [role="button"]'); if (!t) return false; t.click(); return true; }, 40)));
        else if (a.vinny) {
          const t0 = performance.now(), MS = 9000;
          const go = (now) => { const q = Math.min(1, (now - t0) / MS) * 0.92; _heroVinny.p = q; if (_heroVinny.set) _heroVinny.set(q); if (q < 0.92) driftRaf = requestAnimationFrame(go); };
          _heroVinny.p = 0; if (_heroVinny.set) _heroVinny.set(0);
          driftRaf = requestAnimationFrame(go);
        } else live.push(_until(() => {
          if (a.tap) return _tapText(root, a.tap);
          const i = root.querySelector(a.input[0]);
          if (!i) return false;
          if (i.value !== a.input[1]) _setInput(i, a.input[1]);
          return true;
        }, 40));
      });
      const top = () => { const sc = scrollerFor(st.layer); return sc ? { sc, y: Math.min(Math.max(0, sc.scrollHeight - sc.clientHeight), topOf(layerEl(st.layer), sc, st.to, st.pad) ?? 0) } : null; };
      // Screens fill in and sections open a moment after they appear: go to the part, and again once settled.
      [350, 1100].forEach((ms) => later(() => { const t = top(); if (t) { scroller = t.sc; glide.to(t.y); } }, ms));
      if (st.drift) later(() => {
        const t = top();
        if (!t) return;
        glide.stop();
        const from = t.y, max = Math.max(0, t.sc.scrollHeight - t.sc.clientHeight), to = st.drift === 'end' ? max : Math.min(max, from + st.drift * t.sc.clientHeight), ms = st.ms || 8000, t0 = performance.now();
        t.sc.scrollTop = from;
        const go = (now) => { const q = Math.min(1, (now - t0) / ms); t.sc.scrollTop = from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * q)); if (q < 1) driftRaf = requestAnimationFrame(go); };
        driftRaf = requestAnimationFrame(go);
      }, 1800);
    };
    const place = (p) => {
      const k = d.steps.reduce((a, st, i) => (p >= st.at - 1e-6 ? i : a), 0);
      if (k !== stepAt) enterStep(k);
    };

    let deckAt = -1, vsB = 0, cancelGo = () => {};
    /* The Blind Call, played on the taste card: open it, slide Body, Acidity and Tannins to a guess, lock it
       in, see how the call compares with the wine, then the score and the XP it earns (the app's own
       maths). Driven by b, 0 to 1 across the part; going back to the start plays it again. */
    let blindOpened = false, lastBlindP = 0, bLocked = false, bScored = false, bRevealed = false;
    const resetBlind = () => { blindOpened = bLocked = bScored = bRevealed = false; lastBlindP = 0; window.__demoPortal = null; };
    const BLIND_GUESS = { Body: 58, Acidity: 55, Tannins: 74 };
    const driveBlind = (b) => {
      lastBlindP = BLIND_AT + b * (BLIND_END - BLIND_AT);
      window.__demoPortal = el.querySelector('[data-portal]');
      if (!blindOpened && b >= 0.02) {
        blindOpened = true; _until(() => _tapText(el, /Play Blind Call/), 40);
        // The sliders appear a moment after the tap. If the caption's animation has already stopped by
        // then (a slow machine), nothing would move them, so set them to where p is once they exist.
        _until(() => { if (!el.querySelector('[role="slider"][aria-label="Body"]')) return false; if (blindOpened) driveBlind((lastBlindP - BLIND_AT) / (BLIND_END - BLIND_AT)); return true; }, 40);
      }
      [['Body', 0.08, 0.28], ['Acidity', 0.28, 0.48], ['Tannins', 0.48, 0.68]].forEach(([name, a, z]) => {
        const sl = el.querySelector('[role="slider"][aria-label="' + name + '"]');
        if (!sl || b < a) return;
        const now = Math.round(50 + (BLIND_GUESS[name] - 50) * _ease((b - a) / (z - a)));
        if (_scoreNow(sl) !== now) _setScore(sl, now);
      });
      if (!bLocked && b >= 0.7) { bLocked = true; _until(() => _tapText(el, /^Lock in my call$/), 40); }
      if (!bScored && b >= 0.84) { bScored = true; _until(() => _tapText(el, /^See my result$/), 40); }
    };
    /* The scan story plays itself and moves on after each scene's reading time. The website moves it a scene per caption instead:
       one tap pauses it (the "Paused" pill is hidden in site.css), and a swipe, as a finger would, turns the page. */
    const RV_KEYS = ['label', 'match', 'taste', 'grape', 'place', 'say', 'end'];
    let rvToken = 0;
    // The app hears these on its root (el); the page's own swipe handling, further up, must not take them for a reader's swipe.
    ['pointerdown', 'pointerup'].forEach((t) => el.addEventListener(t, (e) => { if (e.__rv) e.stopPropagation(); }));
    const rvStage = () => el.querySelector('.rv-stage');
    const rvScene = () => { const n = el.querySelector('[data-testid="reveal-scene"]'); return n ? n.getAttribute('data-scene') : (el.querySelector('[data-testid="reveal-sheet"]') || _findText(el, /^Rate it$/) ? 'end' : null); };
    const rvTouchIn = (root, dx) => {
      const st = root.querySelector('.rv-stage'); if (!st) return false;
      const r = st.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const ev = (t, cx) => { const e = new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, clientX: cx, clientY: y }); e.__rv = true; st.dispatchEvent(e); };
      ev('pointerdown', x); ev('pointerup', x + dx);
      return true;
    };
    const rvTouch = (dx) => rvTouchIn(el, dx);
    const rvTo = (i) => {
      const token = ++rvToken, want = RV_KEYS[Math.max(0, Math.min(RV_KEYS.length - 1, i))];
      (function step(n) {
        if (token !== rvToken || n <= 0) return;
        const st = rvStage();
        if (!st || el.querySelector('[data-testid="reveal-tips"]')) return setTimeout(() => step(n - 1), 150);
        if (!el.querySelector('[data-testid="reveal-paused"]') && rvScene() !== 'end') { rvTouch(0); return setTimeout(() => step(n - 1), 150); }
        const cur = rvScene();
        if (!cur || cur === want) return;
        // Scenes a wine doesn't have are skipped by the app itself, so move one page at a time and look again.
        rvTouch(RV_KEYS.indexOf(want) > RV_KEYS.indexOf(cur) ? -140 : 140);
        setTimeout(() => step(n - 1), 600);
      })(40);
    };
    let saved = false, rated = false, learned = false, boughtAgain = false, paid = false, where = false;
    /* The story's end sheet, by q (0 to 1): the dial turned up to a 92, saved, the quick answers filled in, then read down to the
       ways out under them. Going back to the start (or choosing that part again) starts the rating over, so the dial plays again. */
    const RV_STORY = 0.6;
    let rvAt = -1, dialWait = false, dialSettle = 0;
    const driveRate = (p) => {
      const slider0 = _scoreSlider(el), story = kind === 'reveal';
      // (In the scan section the dial alone simply turns again from 70; only a saved rating needs the sheet rebuilt.)
      if ((saved && p < 0.42) || (!story && !saved && p < 0.05 && slider0 && _scoreNow(slider0) > 0)) {
        saved = false; rated = false; boughtAgain = paid = where = false; scroller = null; draw();
        // The story opens on its first scene again: Skip takes it straight back to its end sheet.
        if (story) { rvAt = RV_KEYS.length - 1; rvToken++; cancel = _until(() => _tapText(el, /^Skip$/), 60); }
        if (p >= 0.05 || story) setTimeout(() => api.update(lastP), 700); // back to where it was asked to be
        return;
      }
      const slider = _scoreSlider(el);
      // The end sheet may still be on its way (the story swiping to it): once its dial is there, set it to where p already is.
      if (!saved && !slider && !dialWait) { dialWait = true; _until(() => {
        // (The sheet is still sliding in when its dial first exists, and a turn can miss: keep at it until the dial has the rating.)
        const sl = _scoreSlider(el);
        if (!sl) return false;
        dialWait = false; api.update(lastP);
        if (saved || lastP < RV_STORY || (lastP - RV_STORY) / (1 - RV_STORY) < 0.05 || _scoreNow(_scoreSlider(el)) > 0) return true;
        dialWait = true; return false;
      }, 80); }
      if (!saved && slider) {
        const s = p < 0.05 ? 0 : Math.round(70 + (_RATE_TO - 70) * _ease((p - 0.05) / 0.4));
        const now = p >= 0.45 ? _RATE_TO : s;
        if (now && _scoreNow(slider) !== now) _setScore(slider, now);
        // A turn made while the sheet is still sliding in can land a point or two off: at the end of the turn, see that it took.
        // (Each time it's asked for, a fresh check replaces the last, so one that ran out of tries never leaves the dial a point off.)
        if (p >= 0.45) { const mine = ++dialSettle; _until(() => {
          if (mine !== dialSettle) return true;
          const sl = _scoreSlider(el);
          const q = kind === 'reveal' ? (lastP - RV_STORY) / (1 - RV_STORY) : lastP;
          if (saved || q < 0.45) return true;
          if (!sl || _scoreNow(sl) === _RATE_TO) return false;   // keep watching: a late turn of the arc can still move it
          // A tap on the arc can land a point off while the sheet is still moving; the arrow keys move it by exactly one.
          const d = _RATE_TO - _scoreNow(sl);
          if (_scoreNow(sl) > 0 && Math.abs(d) <= 3) sl.dispatchEvent(new KeyboardEvent('keydown', { key: d > 0 ? 'ArrowRight' : 'ArrowLeft', bubbles: true, cancelable: true }));
          else _setScore(sl, _RATE_TO);
          return false;
        }, 150); }
      }
      if (p >= 0.5 && !saved && !rated) { rated = true; _until(() => { if (_tapText(el, /^Save rating$/)) { saved = true; return true; } return false; }, 30); }
      if (saved) {
        // The three quick answers it asks for: buy again, what you paid, where you had it.
        if (p >= 0.74 && !boughtAgain) { boughtAgain = true; _until(() => _tapText(el, /^I'd buy this again/), 20); }
        if (p >= 0.82 && !paid) { paid = true; _until(() => { const i = el.querySelector('input[aria-label="What you paid"]'); if (!i) return false; _setInput(i, '30'); return true; }, 20); }
        if (p >= 0.9 && !where) { where = true; _until(() => { const i = el.querySelector('input[aria-label="Where did you have it"]'); if (!i) { const f = el.querySelector('[data-kind="friend"]'); if (f) f.click(); return false; } _setInput(i, "At a friend's dinner"); return true; }, 20); }
        // The sheet scrolls itself: down through the extras to the ways out (Go deeper, Wine details, the result).
        const sc = el.querySelector('[data-testid="reveal-end"]');
        if (sc) { scroller = sc; glide.to(_ease((p - 0.55) / 0.42) * (sc.scrollHeight - sc.clientHeight)); }
      }
    };
    const api = {
      update(p) {
        lastP = p;
        const update = (q) => api.update(q);
        if (d.steps) { place(p); return; }
        if (kind === 'scan') { runActs(p); scrollTo(p); return; }
        if (kind === 'reveal') {
          // The story a scene at a time up to RV_STORY, then its end sheet: the rating (driveRate) over the rest of p.
          if (saved && p < RV_STORY) { saved = rated = boughtAgain = paid = where = false; scroller = null; rvAt = -1; draw(); }
          const i = Math.min(RV_KEYS.length - 1, Math.floor(p / RV_STORY * (RV_KEYS.length - 1) + 1e-6));
          if (i !== rvAt) { rvAt = i; rvTo(i); }
          if (p >= RV_STORY) driveRate((p - RV_STORY) / (1 - RV_STORY));
          return;
        }
        if (kind === 'vsblind') {
          // The comparison's Blind Call: the taste card, then the call from its start to its result over the whole of p.
          if (blindOpened && p < vsB - 0.01) { resetBlind(); draw(); deckAt = -1; }
          vsB = p;
          if (deckAt !== 6) { deckAt = 6; cancelGo(); cancelGo = _until(() => { const dots = _deckDots(el); if (!dots || !dots[6]) return false; dots[6].click(); return true; }, 40); }
          driveBlind(p);
          return;
        }
        if (kind === 'deck' || kind === 'vsdeck') {
          // Turn the deck to the card p is up to, and read down a long one while it's there. The Blind Call
          // part (p from 0.75) plays on the taste card, whose own number it isn't.
          const blind = kind === 'deck' && p >= BLIND_AT && p < BLIND_END;
          const i = blind ? 6 : Math.min(_DECK_CARDS - 1, Math.floor(p * _DECK_CARDS + 1e-6)), within = p * _DECK_CARDS - i;
          if (blind && blindOpened && p < lastBlindP - 0.002) { resetBlind(); draw(); deckAt = -1; }  // chosen again: play it from the start
          if (i !== deckAt) {
            deckAt = i; scroller = null;
            cancelGo();
            cancelGo = _until(() => { const dots = _deckDots(el); if (!dots || !dots[i]) return false; dots[i].click(); return true; }, 40);
          }
          if (blind) { lastBlindP = p; driveBlind((p - BLIND_AT) / (BLIND_END - BLIND_AT)); return; }
          if (blindOpened && p < BLIND_AT) { resetBlind(); draw(); deckAt = -1; update(p); return; }
          const top = _topCard(el);
          if (top) { const sc = _demoScroller(top); if (sc) { scroller = sc; glide.to(_ease((within - 0.15) / 0.75) * (sc.scrollHeight - sc.clientHeight)); } }
          return;
        }
        if (kind === 'rate') { driveRate(p); return; }
        if (kind === 'keep') {
          // Rate it, save it and open "what's next" (what a visitor does), then read down the options.
          if (!learned) {
            learned = true;
            _until(() => {
              const slider = _scoreSlider(el);
              if (!slider) return false;
              _setScore(slider, _RATE_TO);
              setTimeout(() => _until(() => { if (!_tapText(el, /^Save rating$/)) return false; setTimeout(() => _until(() => {
                // Another demo mounting puts the store back as seeded, which would undo this scan's
                // unlocks; make sure they're there as the options are worked out.
                ScanFlow.unlockLearning({ ...DemoPersona.user.scanned, confidence: 'high' });
                return _tapText(el, /^Finished: what/);
              }, 30), 250); return true; }, 30), 200);
              return true;
            }, 60);
          }
          const top = _topCard(el);
          if (top) { const sc = _demoScroller(top); if (sc) { scroller = sc; glide.to(_ease(p) * (sc.scrollHeight - sc.clientHeight)); } }
          return;
        }
        scrollTo(p);
      },
      replay() { stepAt = -1; },
      // Starts the part that's showing from its very beginning (the scan story back at its first scene): the hero does this as its camera lifts away.
      restart() { const st = d.steps && d.steps[stepAt]; if (st && ctl.restart) ctl.restart(st.layer); stepAt = -1; },
      unmount() { cancel(); cancelGo(); glide.stop(); if (d.steps) stopAll(); root.unmount(); },
    };
    return api;
  },
};

window.VinterestDemo = VinterestDemo;
