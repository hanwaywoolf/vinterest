// PodGlass: a short episode to listen to. The free plan has one sample, the same for everyone and
// recorded once; Pro records a personal one a week, on a tap, and a week not recorded by the next
// Monday is gone. Supabase, Anthropic and ElevenLabs are stubbed.
const { test, expect } = require('@playwright/test');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { stubNetwork, seedLocalStorage, collectErrors } = require('./helpers');

const BASE = 'http://localhost:4173';
const SB = 'https://proj.supabase.co';
const SCRIPT = ('Hello, and welcome to your PodGlass. ' + 'This week you rated a Rioja ninety-two, and it tells us a lot about what you love. ').repeat(8).trim();

async function loadWorker() {
  const copy = path.join(require('node:os').tmpdir(), `worker-podglass-${process.pid}.mjs`);
  require('node:fs').copyFileSync(path.join(__dirname, '..', '_worker.js'), copy);
  return (await import(pathToFileURL(copy).href)).default;
}
function fakeBackends() {
  const users = { 'tok-free': { id: 'u-free' }, 'tok-pro': { id: 'u-pro' } };
  const rows = [], files = {}, voiced = [], voices = [], gone = new Set();
  const res = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const fetch = async (url, init = {}) => {
    url = String(url); const h = new Headers(init.headers || {});
    if (url.startsWith('https://api.elevenlabs.io/')) { const v = /text-to-speech\/([^?]+)/.exec(url)[1]; if (gone.has(v)) return res(404, { detail: 'voice_not_found' }); voices.push(v); voiced.push(JSON.parse(init.body)); return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'audio/mpeg' } }); }
    if (url.startsWith('https://api.anthropic.com')) return res(200, { content: [{ type: 'text', text: 'ok' }] });
    if (url === `${SB}/auth/v1/user`) { const u = users[(h.get('authorization') || '').replace('Bearer ', '')]; return u ? res(200, u) : res(401, {}); }
    if (url.startsWith(`${SB}/rest/v1/entitlements`)) return res(200, url.includes('u-pro') ? [{ tier: 'pro', expires_at: null }] : []);
    if (url.startsWith(`${SB}/rest/v1/rpc/`)) return res(200, 1);
    if (url.startsWith(`${SB}/storage/v1/object/sign/podglass/`)) { const f = url.split('/sign/podglass/')[1]; return files[f] ? res(200, { signedURL: `/object/sign/podglass/${f}?token=t` }) : res(400, { error: 'not found' }); }
    if (url.startsWith(`${SB}/storage/v1/object/podglass/`)) { files[url.split('/podglass/')[1]] = true; return res(200, {}); }
    if (url.startsWith(`${SB}/rest/v1/podglass_episodes`)) {
      if (init.method === 'POST') { const r = { ...JSON.parse(init.body), created_at: new Date().toISOString() }; rows.push(r); return res(201, [r]); }
      const who = /user_id=eq\.([^&]+)/.exec(url)[1], per = /period=eq\.([^&]+)/.exec(url);
      return res(200, rows.filter((r) => r.user_id === who && (!per || r.period === per[1])));
    }
    return res(404, {});
  };
  return { fetch, rows, files, voiced, voices, gone };
}

test.describe('Worker', () => {
  let worker, realFetch, ip = 0;
  const SAMPLE = { title: 'PodGlass · A sample episode', summary: ['Eight thousand years of wine'], script: SCRIPT };
  const env = { ANTHROPIC_API_KEY: 'k', ELEVENLABS_API_KEY: 'el', SUPABASE_URL: SB, SUPABASE_PUBLISHABLE_KEY: 'p', SUPABASE_SECRET_KEY: 's', ALL_PRO: '0',
    ASSETS: { fetch: async (r) => new Response(new URL(r.url).pathname === '/data/podglass-sample.json' ? JSON.stringify(SAMPLE) : '{}', { status: 200 }) } };
  const req = (p, { token, body } = {}) => new Request('https://vinterest.pages.dev' + p, { method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://vinterest.pages.dev', 'cf-connecting-ip': '10.9.0.' + (++ip), ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body || {}) });
  const pod = (token, body, e = env) => worker.fetch(req('/podglass', { token, body }), e);
  const script = (token) => worker.fetch(req('/claude', { token, body: { purpose: 'podglass_script', messages: [{ role: 'user', content: 'x' }] } }), env);
  const monday = () => { const d = new Date(); const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
  test.beforeAll(async () => { worker = await loadWorker(); realFetch = globalThis.fetch; });
  test.afterEach(() => { globalThis.fetch = realFetch; });

  test('the sample is recorded once, by a signed-in request, and then costs nothing for anyone', async () => {
    const be = fakeBackends(); globalThis.fetch = be.fetch;
    // Signed out before it exists: the words, no audio, and nothing recorded.
    const first = await (await pod(null, { op: 'sample' })).json();
    expect(first.pending).toBe(true); expect(first.episode.audio).toBeNull(); expect(first.episode.script).toBe(SCRIPT);
    expect(be.voiced).toHaveLength(0);
    // The first signed-in listener (free plan) has it recorded.
    const made = await (await pod('tok-free', { op: 'sample' })).json();
    expect(made.episode.audio).toContain('/storage/v1/object/sign/podglass/sample/');
    expect(be.voiced).toHaveLength(1);
    expect(Object.keys(be.files)).toHaveLength(1); expect(Object.keys(be.files)[0]).toMatch(/^sample\/[0-9a-f]{16}\.mp3$/);
    // Everyone after that, signed in or not, gets the same recording and nothing is recorded again.
    for (const t of [null, 'tok-free', 'tok-pro', null]) expect((await (await pod(t, { op: 'sample' })).json()).episode.audio).toContain('/sample/');
    expect(be.voiced).toHaveLength(1);
  });

  test('a personal episode is Pro\'s: the free plan can neither have the script written nor record one', async () => {
    const be = fakeBackends(); globalThis.fetch = be.fetch;
    expect((await pod(null, { op: 'list' })).status).toBe(401);
    const out = await script(null); expect(out.status).toBe(402); expect(await out.json()).toMatchObject({ signIn: true });
    const free = await script('tok-free'); expect(free.status).toBe(402); expect((await free.json()).code).toBe('pro_required');
    expect((await script('tok-pro')).status).toBe(200);
    const r = await pod('tok-free', { op: 'record', period: 'w-' + monday(), script: SCRIPT });
    expect(r.status).toBe(402); expect((await r.json()).error).toContain('Vinterest Pro');
    expect(be.voiced).toHaveLength(0);
  });

  test('four voices take a week each, in turn, and a voice that is gone hands over to the next', async () => {
    const be = fakeBackends(); globalThis.fetch = be.fetch;
    const Real = Date, W = 7 * 864e5, start = Real.parse(monday() + 'T12:00:00Z');
    const week = async (n, e = env) => { const now = start + n * W; be.rows.length = 0;
      globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
      try { const r = await pod('tok-pro', { op: 'record', period: 'w-' + new Real(now).toISOString().slice(0, 10), script: SCRIPT }, e); expect(r.status).toBe(200); } finally { globalThis.Date = Real; }
      return be.voices.at(-1); };
    const said = []; for (let n = 0; n < 5; n++) said.push(await week(n));
    expect(new Set(said.slice(0, 4)).size).toBe(4); expect(said[4]).toBe(said[0]);
    const women = ['21m00Tcm4TlvDq8ikWAM', 'EXAVITQu4vr4xnSDxMaL'];
    expect(said.slice(0, 4).filter((v) => women.includes(v))).toHaveLength(2);
    expect(women.includes(said[0])).not.toBe(women.includes(said[1])); // a woman, then a man
    expect([await week(0), await week(1)]).toEqual(said.slice(0, 2)); // the same week is always the same voice
    // One id in PODGLASS_VOICE keeps one voice; several are turned through.
    expect([await week(0, { ...env, PODGLASS_VOICE: 'one' }), await week(1, { ...env, PODGLASS_VOICE: 'one' })]).toEqual(['one', 'one']);
    expect(new Set([await week(0, { ...env, PODGLASS_VOICE: 'a, b' }), await week(1, { ...env, PODGLASS_VOICE: 'a, b' })])).toEqual(new Set(['a', 'b']));
    be.gone.add(said[0]); expect(await week(0)).toBe(said[1]);
  });

  test('Pro records this week\'s once; it is kept, listed and opened again', async () => {
    const be = fakeBackends(); globalThis.fetch = be.fetch;
    const period = 'w-' + monday();
    const r = await pod('tok-pro', { op: 'record', period, title: 'Your PodGlass · Week of 14 December', summary: ['Your week: 3 bottles'], script: SCRIPT });
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.episode).toMatchObject({ period, summary: ['Your week: 3 bottles'] });
    expect(j.episode.audio).toContain(`/storage/v1/object/sign/podglass/u-pro/${period}.mp3`);
    expect(be.voiced).toHaveLength(1); expect(be.voiced[0].text).toContain('welcome to your PodGlass');
    const again = await (await pod('tok-pro', { op: 'record', period, script: SCRIPT })).json();
    expect(again.again).toBe(true); expect(be.voiced).toHaveLength(1);
    const list = await (await pod('tok-pro', { op: 'list' })).json();
    expect(list.episodes).toHaveLength(1); expect(list.episodes[0].script).toBeUndefined();
    expect((await (await pod('tok-pro', { op: 'get', period })).json()).episode.script).toBe(SCRIPT);
  });

  test('a week not recorded by the next Monday is gone; a made-up period and a bad script are refused', async () => {
    const be = fakeBackends(); globalThis.fetch = be.fetch;
    const old = new Date(Date.parse(monday() + 'T00:00:00Z') - 14 * 86400000).toISOString().slice(0, 10);
    const gone = await pod('tok-pro', { op: 'record', period: 'w-' + old, script: SCRIPT });
    expect(gone.status).toBe(400); expect((await gone.json()).code).toBe('gone');
    expect((await pod('tok-pro', { op: 'record', period: 'w-2020-01-07', script: SCRIPT })).status).toBe(400); // not a Monday
    expect((await pod('tok-pro', { op: 'record', period: 'm-2026-12', script: SCRIPT })).status).toBe(400);
    expect((await pod('tok-pro', { op: 'record', period: '../x', script: SCRIPT })).status).toBe(400);
    expect((await pod('tok-pro', { op: 'record', period: 'w-' + monday(), script: 'Too short.' })).status).toBe(400);
    expect((await pod('tok-pro', { op: 'record', period: 'w-' + monday(), script: 'x'.repeat(9000) })).status).toBe(400);
    expect((await pod('tok-pro', { op: 'record', period: 'w-' + monday(), script: SCRIPT }, { ...env, ELEVENLABS_API_KEY: '' })).status).toBe(503);
    expect(be.voiced).toHaveLength(0);
  });
});

// ---- The app ----
const day = 86400000;
function wines(now = Date.now()) {
  const w = (name, rating, daysAgo, extra = {}) => ({ name, vintage: 2018, type: 'red', region: 'Rioja', country: 'Spain', grapes: ['Tempranillo'], body: 4, tannins: 4, acidity: 3, rating,
    scanned_at: new Date(now - daysAgo * day).toISOString(), last_scanned: new Date(now - daysAgo * day).toISOString(), times_consumed: 1, ...extra });
  // Spread over the last two months, so the week before this Monday and last month both hold bottles.
  return [w('Viña Ardanza Reserva', 94, 8), w('Muga Reserva', 90, 9), w('CVNE Imperial', 92, 10), w('La Rioja Alta 904', 96, 11), w('Marqués de Riscal', 86, 12), w('Roda I', 91, 13), w('Beronia Crianza', 84, 14),
    w('Remelluri', 88, 35), w('Contino', 90, 40), w('Lan Reserva', 85, 45), w('Ramón Bilbao', 83, 50), w('Campo Viejo', 80, 55)];
}
async function setup(context, page, { signedIn = true, tier = 'free', episodes = [], fail = null, sampleAudio = 'https://proj.supabase.co/storage/v1/object/sign/podglass/sample/x.mp3?token=t' } = {}) {
  await page.addInitScript((sb) => { window.VINTEREST_SUPABASE = { url: sb, key: 'k' }; window.VINTEREST_HELLO = 'off'; }, SB);
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_region: 'uk', vinterest_wines: JSON.stringify(wines()),
    ...(signedIn ? { vinterest_session: JSON.stringify({ access_token: 'a', refresh_token: 'r', expires_at: Date.now() / 1000 + 3600, user: { id: 'u1', email: 'a@example.com' } }),
      vinterest_me: JSON.stringify({ signedIn: true, accounts: true, tier, usage: {}, caps: {} }) } : {}) });
  const claudeRequests = [];
  await stubNetwork(context, { claudeRequests, claudeText: (b) => (b.purpose === 'podglass_script' ? SCRIPT : '') });
  const calls = [], saved = episodes.slice();
  await context.route('**/me', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ signedIn: true, accounts: true, tier, usage: {}, caps: {} }) }));
  await context.route('**/podglass', async (route) => {
    const b = JSON.parse(route.request().postData() || '{}'); calls.push(b);
    const ok = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (b.op === 'sample') return ok({ episode: { period: 'sample', audio: sampleAudio } });
    if (b.op === 'list') return ok({ episodes: saved.map(({ script, ...e }) => e) });
    if (b.op === 'get') { const e = saved.find((x) => x.period === b.period); return e ? ok({ episode: { ...e, audio: null } }) : ok({ error: 'That episode isn\'t here.' }, 404); }
    if (fail) return ok({ error: fail, code: 'pod_limit' }, 429);
    const e = { period: b.period, title: b.title, summary: b.summary, seconds: 205, at: new Date().toISOString(), script: b.script };
    saved.unshift(e); return ok({ episode: { ...e, audio: null } });
  });
  return { calls, claudeRequests };
}

test('what a week holds is worked out with no call', async ({ context, page }) => {
  await setup(context, page, { signedIn: false });
  await page.goto(BASE + '/#home');
  await expect(page.getByTestId('home-headline')).toBeVisible();
  const out = await page.evaluate(() => {
    const w = WineHistory.getAll(), now = new Date(), wk = PodGlass.outline(w, now);
    return { period: wk.period, lines: wk.lines, few: PodGlass.outline(w.slice(0, 2), now), monday: new Date(wk.period.slice(2) + 'T12:00:00').getDay(),
      label: PodGlass.labelOf('w-2026-12-21'), prompt: PodGlass.prompt(wk, w), sample: PodGlass.sampleInfo() };
  });
  expect(out.period).toMatch(/^w-\d{4}-\d{2}-\d{2}$/); expect(out.monday).toBe(1);
  expect(out.few).toBeNull();
  expect(out.lines.some((l) => l.startsWith('To listen to: '))).toBe(true);
  expect(out.lines.some((l) => l.startsWith('Your WineDNA'))).toBe(true);
  expect(out.label).toBe('Week of 14 December');
  expect(out.prompt).not.toContain('{{'); expect(out.prompt).toContain('THE GUIDE TO TEACH');
  // The sample ships with the app: three to four minutes, and people rate wines, never score them.
  const words = out.sample.script.split(/\s+/).length;
  expect(words).toBeGreaterThan(450); expect(words).toBeLessThan(620);
  expect(out.sample.script).not.toMatch(/\bscor(e|ed|ing)\b/i);
});

test('the free plan gets the sample, the same for everyone, with no script written and nothing recorded', async ({ context, page }) => {
  const errors = collectErrors(page);
  for (const signedIn of [false, true]) {
    const p = signedIn ? await context.newPage() : page;
    const { calls, claudeRequests } = await setup(context, p, { signedIn, tier: 'free' });
    await p.goto(BASE + '/#home');
    const card = p.getByTestId('podglass-card');
    await expect(card).toContainText('Sample episode');
    await expect(card.getByTestId('podglass-pro-line')).toContainText('every Monday');
    await expect(card.getByTestId('podglass-go')).toHaveText('Listen');
    await card.getByTestId('podglass-go').click();
    await expect(p.getByTestId('screen-podglass')).toBeVisible();
    await expect(p.getByTestId('podglass-player')).toBeVisible();
    await p.getByTestId('podglass-words').click();
    await expect(p.getByTestId('podglass-script')).toContainText('welcome to PodGlass');
    await expect(p.getByTestId('podglass-record')).toHaveCount(0);
    await expect(p.getByTestId('podglass-plan')).toContainText('Yours, every Monday, with Pro');
    expect(calls.filter((c) => c.op === 'record')).toHaveLength(0);
    expect(claudeRequests.filter((r) => r.purpose === 'podglass_script')).toHaveLength(0);
  }
  expect(errors).toEqual([]);
});

test('Pro records the week on a tap: the wait, then the player, the words and the saved episode', async ({ context, page }) => {
  const errors = collectErrors(page);
  const { calls, claudeRequests } = await setup(context, page, { tier: 'pro' });
  await page.goto(BASE + '/#home');
  const card = page.getByTestId('podglass-card');
  await expect(card).toBeVisible();
  await expect(card.getByTestId('podglass-lines')).toContainText('To listen to');
  await expect(card.getByTestId('podglass-until')).toHaveText('Here until Monday');
  // Nothing has been written or recorded yet: the summary costs no call.
  expect(claudeRequests.filter((r) => r.purpose === 'podglass_script')).toHaveLength(0);
  await card.getByTestId('podglass-go').click();
  await expect(page.getByTestId('screen-podglass')).toBeVisible();
  await expect(page.getByTestId('podglass-player')).toBeVisible();
  expect(claudeRequests.filter((r) => r.purpose === 'podglass_script')).toHaveLength(1);
  const rec = calls.find((c) => c.op === 'record');
  expect(rec.period).toMatch(/^w-/); expect(rec.script).toContain('welcome to your PodGlass'); expect(rec.summary.length).toBeGreaterThan(2);
  await page.getByTestId('podglass-words').click();
  await expect(page.getByTestId('podglass-script')).toContainText('welcome to your PodGlass');
  await expect(page.getByTestId('podglass-episodes').getByTestId('podglass-episode')).toHaveCount(1);
  await expect(page.getByTestId('podglass-plan')).toHaveCount(0);
  // Back on Home the card offers to listen, and Learn carries it too.
  await page.goto(BASE + '/#home');
  await expect(page.getByTestId('podglass-go')).toHaveText('Listen');
  await expect(page.getByTestId('podglass-all')).toHaveText('1 saved episode');
  await page.goto(BASE + '/#learn');
  await expect(page.getByTestId('podglass-card')).toBeVisible();
  expect(calls.filter((c) => c.op === 'record')).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('the wait says what it is doing and how long is left', async ({ context, page }) => {
  await setup(context, page, { tier: 'pro' });
  let release; const held = new Promise((r) => { release = r; });
  await context.route('**/claude', async (route) => { await held; return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ text: SCRIPT }) }); });
  await page.goto(BASE + '/#home');
  await page.getByTestId('podglass-go').click();
  await expect(page.getByTestId('podglass-recording')).toContainText('Generating your personal PodGlass');
  await expect(page.getByTestId('podglass-left')).toContainText(/About .* left/);
  await expect(page.getByTestId('podglass-progress')).toHaveAttribute('aria-valuenow', /\d+/);
  release();
  await expect(page.getByTestId('podglass-player')).toBeVisible();
});

test('someone no longer on Pro keeps the episodes they recorded, beside the sample', async ({ context, page }) => {
  await setup(context, page, { tier: 'free', episodes: [
    { period: 'w-2026-01-05', title: 'Your PodGlass · Week of 29 December', summary: ['Your week: 4 bottles'], seconds: 200, at: new Date().toISOString(), script: 'An earlier week, talked through.' }] });
  await page.goto(BASE + '/#podglass');
  await expect(page.getByTestId('screen-podglass')).toBeVisible();
  await expect(page.getByTestId('podglass-record')).toHaveCount(0);
  await page.getByTestId('podglass-episode').click();
  await page.getByTestId('podglass-words').click();
  await expect(page.getByTestId('podglass-script')).toHaveText('An earlier week, talked through.');
});
