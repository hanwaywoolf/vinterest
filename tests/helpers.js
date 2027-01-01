// Shared setup for the browser tests. Everything outside the local server is stubbed so the
// tests are deterministic and never spend Anthropic tokens.
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const FIXED_NOW = new Date('2026-06-15T12:00:00Z');

// The legacy index.html loads React from unpkg; serve the identical files from node_modules.
const UMD = {
  'unpkg.com/react@': 'node_modules/react/umd/react.development.js',
  'unpkg.com/react-dom@': 'node_modules/react-dom/umd/react-dom.development.js',
};

// claudeText(body) returns the text the stubbed /claude answers with (a promise is awaited, so a
// test can make Claude slow); the default is empty,
// which every caller treats as a failed generation.
async function stubNetwork(context, { claudeRequests = [], claudeText = () => '' , detail = 'all', reveal = 'off', whatsNew = 'off', basics = {}, motion = 'off', dnaView = 'all' } = {}) {
  // Tests check the free plan as it will ship, not the everyone-is-Pro testing switch
  // (Entitlement.ALL_PRO_FOR_TESTING); tests of the switch itself don't call stubNetwork.
  // Screens show all their detail (DetailLevel) unless a test asks for the levels as they ship
  // ({ detail: 'real' }), so tests of a section don't depend on how far the test user has learnt.
  // The post-scan reveal (ScanReveal) plays only for tests of it ({ reveal: 'real' }); the rest
  // open straight on the result, as before it existed.
  // Wine Basics' deeper bank (BasicsBank) is empty unless a test passes its own ({ basics: {topic: [...]} }) or
  // asks for the shipped one ({ basics: 'real' }), so tests of the core set finish a topic as they always did.
  await context.addInitScript(({ d, r, w, b, m, v }) => { if (m !== 'real') window.VINTEREST_MOTION = m; /* Motion (pwa-motion.js): screens are still in tests unless one asks for { motion: 'real' } */ if (v !== 'real') window.VINTEREST_DNA_VIEW = v; /* WineDNA's three views (Your taste, What to buy, How we know): tests see every section at once unless they pass { dnaView: 'real' } */ if (b !== 'real') window.VINTEREST_BASICS = b; window.VINTEREST_REAL_PLANS = true; window.VINTEREST_NAV = 'top'; window.VINTEREST_DETAIL = d; window.VINTEREST_REVEAL = r; window.VINTEREST_WHATSNEW = w; window.VINTEREST_TRACK_OFF = true; /* usage events (Track): nothing is sent from a test unless it clears this */ window.VINTEREST_HELLO = 'off'; /* the hello (Signature) sits over Home after days away; its own test turns it on */ /* the What's new sheet sits over Home until Got it; tests of it pass { whatsNew: 'real' } */ window.VINTEREST_QUIZ_SPEED = 8; window.VINTEREST_TOUR = 'off'; /* the Teams console's first-use tour, which would sit over every console test (tests/team.spec.js turns it back on to test it) */ window.VINTEREST_RETRY_FAST = true; if (!window.VINTEREST_CONSOLE) window.VINTEREST_CONSOLE = 'classic'; /* the Teams console as every restaurant has it; the new look's own test asks for 'preview' */ }, { d: detail, r: reveal, w: whatsNew, b: basics, m: motion, v: dnaView });
  await context.route(/^https?:\/\/(?!localhost[:/])/, (route) => {
    const url = route.request().url();
    const umd = Object.entries(UMD).find(([k]) => url.includes(k));
    if (umd) {
      return route.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(ROOT, umd[1])) });
    }
    // Google Fonts: an empty stylesheet keeps the page offline without a failed-request console error.
    return route.fulfill({ contentType: url.includes('css') ? 'text/css' : 'text/plain', body: '' });
  });
  // The partner shop's feed (Shops.match): nothing listed unless a test routes its own answer after this.
  await context.route('**/shop-match', (route) => route.fulfill({ contentType: 'application/json', body: '{"items":[]}' }));
  // PodGlass (a signed-in Home or Learn lists saved episodes): none, unless a test routes its own answer after this.
  await context.route('**/podglass', (route) => route.fulfill({ contentType: 'application/json', body: '{"episodes":[]}' }));
  await context.route('**/claude', async (route) => {
    claudeRequests.push(JSON.parse(route.request().postData() || '{}'));
    const body = JSON.parse(route.request().postData() || '{}');
    const text = await claudeText(body);
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ text }) });
  });
}

// Same clock and the same Math.random sequence on every run, so two builds can be compared.
// With { fakeTimers: true } timers only advance when the test calls page.clock.runFor, so
// animations (the Home screen's typewriter prompts) end in the same state on every run.
async function makeDeterministic(page, { fakeTimers = false } = {}) {
  if (fakeTimers) {
    await page.clock.install({ time: new Date(FIXED_NOW.getTime() - 1000) });
    await page.clock.pauseAt(FIXED_NOW);
  }
  else await page.clock.setFixedTime(FIXED_NOW);
  await page.addInitScript(() => {
    let s = 0x2f6b1a;
    Math.random = () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });
}

// index.html seeds 19 demo wines and 1805 XP on ?demo=1, which skips onboarding. Extra keys are
// written before the app boots.
async function seedLocalStorage(page, extra = {}) {
  await page.addInitScript((entries) => {
    if (sessionStorage.getItem('__seeded')) return;
    sessionStorage.setItem('__seeded', '1');
    for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
  }, extra);
}

function collectErrors(page) {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

module.exports = { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors, ROOT };
