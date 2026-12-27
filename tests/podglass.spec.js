// PodGlass: a short personal episode to listen to. The Worker keeps one a week for Pro and one a
// month on the free plan, records only when asked and keeps every episode; the app works out what an
// episode holds with no call, records it on a tap and plays it. Supabase, Anthropic and ElevenLabs
// are stubbed.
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
  const rows = [], files = {}, voiced = [];
  const res = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const fetch = async (url, init = {}) => {
    url = String(url); const h = new Headers(init.headers || {});
    if (url.startsWith('https://api.elevenlabs.io/')) { voiced.push(JSON.parse(init.body)); return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'audio/mpeg' } }); }
    if (url.startsWith('https://api.anthropic.com')) return res(200, { content: [{ type: 'text', text: 'ok' }] });
    if (url === `${SB}/auth/v1/user`) { const u = users[(h.get('authorization') || '').replace('Bearer ', '')]; return u ? res(200, u) : res(401, {}); }
    if (url.startsWith(`${SB}/rest/v1/entitlements`)) return res(200, url.includes('u-pro') ? [{ tier: 'pro', expires_at: null }] : []);
    if (url.startsWith(`${SB}/rest/v1/rpc/`)) return res(200, 1);
    if (url.startsWith(`${SB}/storage/v1/object/sign/podglass/`)) return res(200, { signedURL: '/object/sign/podglass/x.mp3?token=t' });
    if (url.startsWith(`${SB}/storage/v1/object/podglass/`)) { files[url.split('/podglass/')[1]] = true; return res(200, {}); }
    if (url.startsWith(`${SB}/rest/v1/podglass_episodes`)) {
      if (init.method === 'POST') { const r = { ...JSON.parse(init.body), created_at: new Date().toISOString() }; rows.push(r); return res(201, [r]); }
      const who = /user_id=eq\.([^&]+)/.exec(url)[1], per = /period=eq\.([^&]+)/.exec(url);
      return res(200, rows.filter((r) => r.user_id === who && (!per || r.period === per[1])));
    }
    return res(404, {});
  };
  return { fetch, rows, files, voiced };
}

test.describe('Worker', () => {
  let worker, realFetch, ip = 0;
  const env = { ANTHROPIC_API_KEY: 'k', ELEVENLABS_API_KEY: 'el', SUPABASE_URL: SB, SUPABASE_PUBLISHABLE_KEY: 'p', SUPABASE_SECRET_KEY: 's', ALL_PRO: '0' };
  const req = (p, { token, body } = {}) => new Request('https://vinterest.pages.dev' + p, { method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://vinterest.pages.dev', 'cf-connecting-ip': '10.9.0.' + (++ip), ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body || {}) });
  const pod = (token, body, e = env) => worker.fetch(req('/podglass', { token, body }), e);
  const monday = () => { const d = new Date(); const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
  const month = () => 'm-' + new Date().toISOString().slice(0, 7);
  test.beforeAll(async () => { worker = await loadWorker(); realFetch = globalThis.fetch; });
  test.afterEach(() => { globalThis.fetch = realFetch; });

  test('it needs an account: the route and the script call both ask for a sign-in', async () => {
    globalThis.fetch = fakeBackends().fetch;
    expect((await pod(null, { op: 'list' })).status).toBe(401);
    const r = await worker.fetch(req('/claude', { body: { purpose: 'podglass_script', messages: [{ role: 'user', content: 'x' }] } }), env);
    expect(r.status).toBe(402); expect(await r.json()).toMatchObject({ signIn: true });
    // Signed in on the free plan, the script is written: PodGlass isn't Pro-only.
    expect((await worker.fetch(req('/claude', { token: 'tok-free', body: { purpose: 'podglass_script', messages: [{ role: 'user', content: 'x' }] } }), env)).status).toBe(200);
  });

  test('the free plan records one a month; asking for the same episode again records nothing', async () => {
    const be = fakeBackends(); globalThis.fetch = be.fetch;
    const r = await pod('tok-free', { op: 'record', period: month(), title: 'Your PodGlass · November', summary: ['Your month: 3 bottles'], script: SCRIPT });
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.episode).toMatchObject({ period: month(), summary: ['Your month: 3 bottles'] });
    expect(j.episode.audio).toContain('/storage/v1/object/sign/podglass/');
    expect(be.voiced).toHaveLength(1); expect(be.voiced[0].text).toContain('welcome to your PodGlass');
    expect(Object.keys(be.files)).toEqual([`u-free/${month()}.mp3`]);
    // The same episode again: handed back, no second recording.
    const again = await (await pod('tok-free', { op: 'record', period: month(), script: SCRIPT })).json();
    expect(again.again).toBe(true); expect(be.voiced).toHaveLength(1);
    // A week's episode is Pro's, and the month is used.
    const wk = await pod('tok-free', { op: 'record', period: 'w-' + monday(), script: SCRIPT });
    expect(wk.status).toBe(400);
    // The list has it, without the script.
    const list = await (await pod('tok-free', { op: 'list' })).json();
    expect(list.episodes).toHaveLength(1); expect(list.episodes[0].script).toBeUndefined();
    const got = await (await pod('tok-free', { op: 'get', period: month() })).json();
    expect(got.episode.script).toBe(SCRIPT);
  });

  test('a second episode in the same month is refused on the free plan, in words', async () => {
    const be = fakeBackends(); globalThis.fetch = be.fetch;
    be.rows.push({ user_id: 'u-free', period: 'w-2020-01-06', title: '', summary: [], script: SCRIPT, seconds: 60, created_at: new Date().toISOString() });
    const r = await pod('tok-free', { op: 'record', period: month(), script: SCRIPT });
    expect(r.status).toBe(429);
    const j = await r.json(); expect(j.code).toBe('pod_limit'); expect(j.error).toContain('every Monday with Pro');
    expect(be.voiced).toHaveLength(0);
  });

  test('Pro records this week\'s; an old week, a made-up period and a script too short or long are refused', async () => {
    const be = fakeBackends(); globalThis.fetch = be.fetch;
    expect((await pod('tok-pro', { op: 'record', period: 'w-' + monday(), script: SCRIPT })).status).toBe(200);
    expect((await pod('tok-pro', { op: 'record', period: 'w-2020-01-06', script: SCRIPT })).status).toBe(400);
    expect((await pod('tok-pro', { op: 'record', period: 'w-2020-01-07', script: SCRIPT })).status).toBe(400);
    expect((await pod('tok-pro', { op: 'record', period: '../x', script: SCRIPT })).status).toBe(400);
    expect(be.voiced).toHaveLength(1);
    const be2 = fakeBackends(); globalThis.fetch = be2.fetch;
    expect((await pod('tok-pro', { op: 'record', period: 'w-' + monday(), script: 'Too short.' })).status).toBe(400);
    expect((await pod('tok-pro', { op: 'record', period: 'w-' + monday(), script: 'x'.repeat(9000) })).status).toBe(400);
    expect(be2.voiced).toHaveLength(0);
    // With no voice on the server nothing is recorded.
    expect((await pod('tok-pro', { op: 'record', period: 'w-' + monday(), script: SCRIPT }, { ...env, ELEVENLABS_API_KEY: '' })).status).toBe(503);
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
async function setup(context, page, { signedIn = true, tier = 'free', episodes = [], fail = null } = {}) {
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
    if (b.op === 'list') return ok({ episodes: saved.map(({ script, ...e }) => e) });
    if (b.op === 'get') { const e = saved.find((x) => x.period === b.period); return e ? ok({ episode: { ...e, audio: null } }) : ok({ error: 'That episode isn\'t here.' }, 404); }
    if (fail) return ok({ error: fail, code: 'pod_limit' }, 429);
    const e = { period: b.period, title: b.title, summary: b.summary, seconds: 205, at: new Date().toISOString(), script: b.script };
    saved.unshift(e); return ok({ episode: { ...e, audio: null } });
  });
  return { calls, claudeRequests };
}

test('what an episode holds is worked out with no call: a week for Pro, last month on the free plan', async ({ context, page }) => {
  await setup(context, page, { signedIn: false });
  await page.goto(BASE + '/#home');
  await expect(page.getByTestId('home-headline')).toBeVisible();
  const out = await page.evaluate(() => {
    const w = WineHistory.getAll(), now = new Date();
    const wk = PodGlass.outline(w, now, 'week'), mo = PodGlass.outline(w, now, 'month');
    return { wk: { period: wk.period, lines: wk.lines, n: wk.bottles.length, guide: !!wk.guide }, mo: { period: mo.period, lines: mo.lines }, few: PodGlass.outline(w.slice(0, 2), now, 'week'),
      monday: new Date(wk.period.slice(2) + 'T12:00:00').getDay(), label: PodGlass.labelOf('m-2026-12'), prompt: PodGlass.prompt(wk, w) };
  });
  expect(out.wk.period).toMatch(/^w-\d{4}-\d{2}-\d{2}$/); expect(out.monday).toBe(1);
  expect(out.mo.period).toMatch(/^m-\d{4}-\d{2}$/);
  expect(out.few).toBeNull();
  expect(out.wk.lines.some((l) => l.startsWith('To listen to: '))).toBe(true);
  expect(out.wk.lines.some((l) => l.startsWith('Your WineDNA'))).toBe(true);
  expect(out.label).toBe('November 2026');
  // The prompt holds their bottles and the guide, and no unfilled gap.
  expect(out.prompt).not.toContain('{{'); expect(out.prompt).toContain('THE GUIDE TO TEACH');
});

test('signed out, the card asks for a sign-in; with too few bottles there is no card', async ({ context, page }) => {
  await setup(context, page, { signedIn: false });
  await page.goto(BASE + '/#home');
  await expect(page.getByTestId('podglass-card')).toBeVisible();
  await expect(page.getByTestId('podglass-go')).toHaveText('Sign in to record it');
  expect(await page.evaluate(() => PodGlass.card(WineHistory.getAll().slice(0, 2)))).toBeNull();
});

test('recording on a tap: the wait with its progress, then the player, the words and the saved episode', async ({ context, page }) => {
  const errors = collectErrors(page);
  const { calls, claudeRequests } = await setup(context, page, { tier: 'free' });
  await page.goto(BASE + '/#home');
  const card = page.getByTestId('podglass-card');
  await expect(card).toBeVisible();
  await expect(card.getByTestId('podglass-lines')).toContainText('To listen to');
  // Nothing has been written or recorded yet: the summary costs no call.
  expect(claudeRequests.filter((r) => r.purpose === 'podglass_script')).toHaveLength(0);
  await card.getByTestId('podglass-go').click();
  await expect(page.getByTestId('screen-podglass')).toBeVisible();
  await expect(page.getByTestId('podglass-player')).toBeVisible();
  expect(claudeRequests.filter((r) => r.purpose === 'podglass_script')).toHaveLength(1);
  const rec = calls.find((c) => c.op === 'record');
  expect(rec.period).toMatch(/^m-/); expect(rec.script).toContain('welcome to your PodGlass'); expect(rec.summary.length).toBeGreaterThan(2);
  await page.getByTestId('podglass-words').click();
  await expect(page.getByTestId('podglass-script')).toContainText('welcome to your PodGlass');
  await expect(page.getByTestId('podglass-episodes').getByTestId('podglass-episode')).toHaveCount(1);
  await expect(page.getByTestId('podglass-plan')).toContainText('every Monday');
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
  const wait = page.getByTestId('podglass-recording');
  await expect(wait).toContainText('Recording your personal PodGlass');
  await expect(page.getByTestId('podglass-left')).toContainText(/About .* left/);
  await expect(page.getByTestId('podglass-progress')).toHaveAttribute('aria-valuenow', /\d+/);
  release();
  await expect(page.getByTestId('podglass-player')).toBeVisible();
  // Pro's is the week's, and there is no plan line to upgrade from.
  await expect(page.getByTestId('podglass-plan')).toHaveCount(0);
});

test('earlier episodes open again; the free plan is told when the next one comes', async ({ context, page }) => {
  const now = new Date(), thisMonth = new Date(now.getFullYear(), now.getMonth(), 2).toISOString();
  await setup(context, page, { tier: 'free', episodes: [
    { period: 'w-2026-01-05', title: 'Your PodGlass · Week of 29 December', summary: ['Your week: 4 bottles'], seconds: 200, at: thisMonth, script: 'An earlier week, talked through.' }] });
  await page.goto(BASE + '/#podglass');
  await expect(page.getByTestId('screen-podglass')).toBeVisible();
  // An episode already recorded this month (while they were Pro): the month's one is used.
  await expect(page.getByTestId('podglass-used')).toContainText('The next one is ready on the first of');
  await expect(page.getByTestId('podglass-record')).toHaveCount(0);
  await page.getByTestId('podglass-episode').click();
  await expect(page.getByTestId('podglass-player')).toBeVisible();
  await page.getByTestId('podglass-words').click();
  await expect(page.getByTestId('podglass-script')).toHaveText('An earlier week, talked through.');
});
