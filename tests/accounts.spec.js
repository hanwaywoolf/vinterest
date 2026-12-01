// Optional sign-in (step 5): the Worker checks the token, Pro and the weekly fair-use limits
// against Supabase; the app signs in with an emailed code, sends its token, and falls back to
// signed out when the server says the sign-in has expired. Supabase and Anthropic are stubbed.
const { test, expect } = require('@playwright/test');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors } = require('./helpers');

const BASE = 'http://localhost:4173';
const SB = 'https://proj.supabase.co';

// ---- The Worker, against a fake Supabase ----

async function loadWorker() {
  const copy = path.join(require('node:os').tmpdir(), `worker-accounts-${process.pid}.mjs`);
  require('node:fs').copyFileSync(path.join(__dirname, '..', '_worker.js'), copy);
  return (await import(pathToFileURL(copy).href)).default;
}

const SITE = '7e1740ec-ab20-4222-a568-b81e978e7907';
// A Supabase with two users (free and pro) that meters use_quota as the migration does.
function fakeSupabase({ down = false, adminDown = false } = {}) {
  const users = { 'tok-free': { id: 'u-free', email: 'free@example.com' }, 'tok-pro': { id: 'u-pro', email: 'pro@example.com' } };
  const counters = {}, calls = [], deleted = [], promos = [], teamUse = [], teamTokens = [];
  const res = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const fetch = async (url, init = {}) => {
    url = String(url);
    const h = new Headers(init.headers || {});
    if (url.startsWith('https://api.anthropic.com')) return res(200, { content: [{ type: 'text', text: 'ok' }], usage: { input_tokens: 10, output_tokens: 5 } });
    calls.push({ url, apikey: h.get('apikey') });
    if (down) throw new Error('unreachable');
    if (url === `${SB}/auth/v1/user`) {
      const u = users[(h.get('authorization') || '').replace('Bearer ', '')];
      return u ? res(200, u) : res(401, { msg: 'bad jwt' });
    }
    if (url.startsWith(`${SB}/auth/v1/admin/users/`)) {
      calls.at(-1).method = init.method;
      if (adminDown) return res(500, { msg: 'down' });
      const id = url.split('/').pop();
      for (const [t, u] of Object.entries(users)) if (u.id === id) delete users[t];
      deleted.push('auth:' + id); return res(200, {});
    }
    if (init.method === 'DELETE' && url.startsWith(`${SB}/rest/v1/`)) {
      deleted.push(url.slice(`${SB}/rest/v1/`.length)); return res(204, null);
    }
    if (url.startsWith(`${SB}/rest/v1/team_members?user_id=eq.`)) return res(200, url.includes('u-free') ? [{ site_id: SITE, person_id: 'p_ada' }] : []);
    if (url.startsWith(`${SB}/rest/v1/entitlements`)) return res(200, url.includes('u-pro') ? [{ tier: 'pro', expires_at: null }] : []);
    if (url === `${SB}/rest/v1/rpc/use_quota` || url === `${SB}/rest/v1/rpc/use_quota_month`) {
      const { p_user, p_kind, p_cap } = JSON.parse(init.body);
      const k = p_user + ':' + p_kind, n = counters[k] || 0;
      if (p_cap <= 0 || n >= p_cap) return res(200, null);
      counters[k] = n + 1; return res(200, n + 1);
    }
    // A restaurant (0013_teams.sql): free@ is its manager, pro@ serves on its floor, anyone else isn't on it.
    if (url === `${SB}/rest/v1/rpc/team_use`) {
      const b = JSON.parse(init.body); teamUse.push(b);
      if (b.p_site !== SITE) return res(200, { ok: false, error: 'not_on_team' });
      if (b.p_user === 'u-free') return res(200, { ok: true });
      if (b.p_user === 'u-pro') return res(200, b.p_manager ? { ok: false, error: 'manager_only' } : { ok: true });
      return res(200, { ok: false, error: 'not_on_team' });
    }
    if (url === `${SB}/rest/v1/rpc/team_provision`) { const b = JSON.parse(init.body); teamUse.push({ provision: b });
      return res(200, !b.site_name ? { ok: false, error: 'name' } : { ok: true, site: SITE, code: 'ABCD2345' }); }
    if (url === `${SB}/rest/v1/rpc/team_tokens`) { teamTokens.push(JSON.parse(init.body)); return res(204, null); }
    if (url === `${SB}/rest/v1/rpc/redeem_promo`) {
      const { p_user, p_code } = JSON.parse(init.body);
      promos.push({ p_user, p_code });
      if (p_code === 'WELCOME3') return res(200, { ok: true, expires_at: '2027-01-12T00:00:00Z' });
      if (p_code === 'SPENT') return res(200, { error: 'used_up' });
      return res(200, { error: 'invalid' });
    }
    if (url.startsWith(`${SB}/rest/v1/usage_counters`)) {
      const who = /user_id=eq\.([^&]+)/.exec(url)[1];
      // The week's rows, or the month's (kind "<purpose>:month"), as the two queries ask.
      const monthly = (k) => k.endsWith(':month');
      const want = url.includes(`period_start=eq.${new Date().toISOString().slice(0, 7)}-01`) ? monthly : (k) => !monthly(k);
      return res(200, Object.entries(counters).filter(([k]) => k.startsWith(who + ':') && want(k)).map(([k, count]) => ({ kind: k.slice(who.length + 1), count })));
    }
    return res(404, {});
  };
  return { fetch, calls, counters, deleted, promos, teamUse, teamTokens };
}

test.describe('Worker', () => {
  let worker, realFetch, ip = 0;
  // ALL_PRO "0": these tests check the free and Pro plans as they'll ship, not the testing switch.
  const env = { ANTHROPIC_API_KEY: 'k', SUPABASE_URL: SB, SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x', SUPABASE_SECRET_KEY: 'sb_secret_x', ALL_PRO: '0' };
  const req = (p, { token, body, method = 'POST' } = {}) => new Request('https://vinterest.pages.dev' + p, { method,
    headers: { 'content-type': 'application/json', origin: 'https://vinterest.pages.dev', 'cf-connecting-ip': '10.0.0.' + (++ip), ...(token ? { authorization: 'Bearer ' + token } : {}) },
    body: method === 'POST' ? JSON.stringify(body) : undefined });
  const scan = (purpose, token, e = env) => worker.fetch(req('/claude', { token, body: { purpose, messages: [{ role: 'user', content: 'x' }] } }), e);
  test.beforeAll(async () => { worker = await loadWorker(); realFetch = globalThis.fetch; });
  test.afterEach(() => { globalThis.fetch = realFetch; });

  test('a real restaurant\'s calls: signed in and on its team, console access to write its training, metered per restaurant', async () => {
    const sb = fakeSupabase(); globalThis.fetch = sb.fetch;
    const waits = [], ctx = { waitUntil: (p) => waits.push(p) };
    const team = (purpose, token, site = SITE) => worker.fetch(new Request('https://vinterest.pages.dev/claude', { method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://vinterest.pages.dev', 'cf-connecting-ip': '10.1.0.' + (++ip), 'x-team-site': site, ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify({ purpose, messages: [{ role: 'user', content: 'x' }] }) }), env, ctx);
    const said = async (r) => [r.status, (await r.json()).code];
    expect(await said(await team('team_vinny', null))).toEqual([401, 'sign_in']);
    expect((await team('team_cards', 'tok-free')).status).toBe(200);
    expect(sb.teamUse.at(-1)).toMatchObject({ p_site: SITE, p_user: 'u-free', p_kind: 'team_cards', p_manager: true, p_cap: 4000 });
    await Promise.all(waits);
    expect(sb.teamTokens).toEqual([{ p_site: SITE, p_kind: 'team_cards', p_in: 10, p_out: 5 }]);
    expect(await said(await team('team_cards', 'tok-pro'))).toEqual([403, 'manager_only']);
    expect(await said(await team('vintage_info', 'tok-pro'))).toEqual([403, 'manager_only']);
    expect((await team('team_vinny', 'tok-pro')).status).toBe(200);
    expect(sb.teamUse.at(-1).p_manager).toBe(false);
    expect(await said(await team('team_vinny', 'tok-pro', '00000000-0000-0000-0000-000000000000'))).toEqual([403, 'not_on_team']);
    expect(await said(await team('team_vinny', 'tok-pro', 'not-a-site'))).toEqual([400, 'invalid_site']);
    // No restaurant named: a demo or the pilot's single device, open as before and never metered as a restaurant.
    const before = sb.teamUse.length;
    expect((await scan('team_vinny')).status).toBe(200);
    expect(sb.teamUse.length).toBe(before);
  });

  test('provisioning a customer: only with the superuser key, never from the app; the restaurant and its manager\'s code', async () => {
    const sb = fakeSupabase(); globalThis.fetch = sb.fetch;
    const prov = (body, e = { ...env, TEAM_SUPER_KEY: 'sekret-key' }) => worker.fetch(new Request('https://vinterest.pages.dev/team-admin/site', { method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': '10.2.0.' + (++ip) }, body: JSON.stringify(body) }), e);
    expect((await prov({ key: 'x', name: 'The Fox', email: 'a@b.c' }, env)).status).toBe(404); // no secret: no such route
    expect((await prov({ key: 'wrong', name: 'The Fox', email: 'a@b.c' })).status).toBe(403);
    const r = await prov({ key: 'sekret-key', name: 'The Fox', email: ' Ada@TheFox.co.uk ', country: 'GB', currency: 'GBP' });
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true, site: SITE, code: 'ABCD2345', email: 'ada@thefox.co.uk' });
    expect(sb.teamUse.at(-1).provision).toMatchObject({ site_name: 'The Fox', manager_email: ' Ada@TheFox.co.uk ', site_country: 'GB', site_currency: 'GBP' });
    expect((await prov({ key: 'sekret-key', name: '', email: 'a@b.c' })).status).toBe(400);
  });

  test('signed out: works as before and never asks Supabase; Pro-only features ask them to sign in', async () => {
    const sb = fakeSupabase(); globalThis.fetch = sb.fetch;
    expect((await scan('label_scan')).status).toBe(200);
    expect(sb.calls).toEqual([]);
    const r = await scan('list_scan');
    expect(r.status).toBe(402);
    expect(await r.json()).toMatchObject({ code: 'pro_required', signIn: true });
    // Without Supabase configured, nothing changes at all.
    expect((await scan('list_scan', null, { ANTHROPIC_API_KEY: 'k' })).status).toBe(200);
  });

  test('a token Supabase rejects gets 401 auth_expired; the secret key never goes to the auth check', async () => {
    const sb = fakeSupabase(); globalThis.fetch = sb.fetch;
    const r = await scan('label_scan', 'tok-forged');
    expect(r.status).toBe(401);
    expect((await r.json()).code).toBe('auth_expired');
    expect(sb.calls[0]).toEqual({ url: `${SB}/auth/v1/user`, apikey: 'sb_publishable_x' });
  });

  test('list scanning is Pro only: a free account is told so, a Pro one is metered', async () => {
    const sb = fakeSupabase(); globalThis.fetch = sb.fetch;
    expect((await scan('list_scan', 'tok-free')).status).toBe(402);
    expect(sb.counters['u-free:list_scan']).toBeUndefined();
    expect((await scan('list_scan', 'tok-pro')).status).toBe(200);
    expect(sb.counters['u-pro:list_scan']).toBe(1);
    expect(sb.calls.filter((c) => c.url.includes('/rest/v1/')).every((c) => c.apikey === 'sb_secret_x')).toBe(true);
  });

  test('as shipped, nobody is Pro without a subscription or a promo code, whatever the environment says', async () => {
    const sb = fakeSupabase(); globalThis.fetch = sb.fetch;
    const shipped = { ...env }; delete shipped.ALL_PRO;
    const me = await (await worker.fetch(req('/me', { token: 'tok-free', method: 'GET' }), shipped)).json();
    expect(me.tier).toBe('free');
    expect((await scan('list_scan', 'tok-free', shipped)).status).toBe(402);
  });

  test('a free account gets 2 shelf scans a month, apart from its label scans, then 429 shelf_limit; Pro is not counted by month', async () => {
    const sb = fakeSupabase(); globalThis.fetch = sb.fetch;
    expect((await scan('shelf_scan')).status).toBe(200); // signed out: as a label scan, the phone keeps count
    expect((await scan('label_scan', 'tok-free')).status).toBe(200);
    for (let i = 0; i < 2; i++) expect((await scan('shelf_scan', 'tok-free')).status).toBe(200);
    const r = await scan('shelf_scan', 'tok-free');
    expect(r.status).toBe(429);
    const body = await r.json();
    expect(body.code).toBe('shelf_limit');
    expect(body.error).toMatch(/2 free shelf scans this month\. They come back on 1 [A-Z][a-z]+, or go Pro/);
    expect(sb.counters['u-free:shelf_scan:month']).toBe(2);
    expect(sb.counters['u-free:label_scan:month']).toBe(1);
    expect((await scan('label_scan', 'tok-free')).status).toBe(200);
    for (let i = 0; i < 4; i++) expect((await scan('shelf_scan', 'tok-pro')).status).toBe(200);
    expect(sb.counters['u-pro:shelf_scan:month']).toBeUndefined();
    const me = await (await worker.fetch(req('/me', { token: 'tok-free', method: 'GET' }), env)).json();
    expect(me.month.used.shelf_scan).toBe(2);
    expect(me.month.caps.shelf_scan).toBe(2);
  });

  test('a free account gets 10 label scans a month, then 429 scan_limit; Pro is not counted by month', async () => {
    const sb = fakeSupabase(); globalThis.fetch = sb.fetch;
    for (let i = 0; i < 10; i++) expect((await scan('label_scan', 'tok-free')).status).toBe(200);
    const r = await scan('label_scan', 'tok-free');
    expect(r.status).toBe(429);
    const body = await r.json();
    expect(body.code).toBe('scan_limit');
    expect(body.error).toMatch(/10 free scans this month\. They come back on 1 [A-Z][a-z]+, or go Pro/);
    const me = await (await worker.fetch(req('/me', { token: 'tok-free', method: 'GET' }), env)).json();
    expect(me.month).toMatchObject({ used: { label_scan: 10 }, caps: { label_scan: 10 } });
    // Other calls aren't capped by month, and Pro has no monthly meter at all.
    expect((await scan('wine_qa', 'tok-free')).status).toBe(200);
    for (let i = 0; i < 12; i++) expect((await scan('label_scan', 'tok-pro')).status).toBe(200);
    expect(sb.counters['u-pro:label_scan:month']).toBeUndefined();
    const pro = await (await worker.fetch(req('/me', { token: 'tok-pro', method: 'GET' }), env)).json();
    expect(pro.month).toBeNull();
  });

  test('the weekly fair-use limit answers 429 once reached, and /me reports usage', async () => {
    const sb = fakeSupabase(); globalThis.fetch = sb.fetch;
    sb.counters['u-free:label_scan'] = 99; // the free cap is 100
    expect((await scan('label_scan', 'tok-free')).status).toBe(200);
    const r = await scan('label_scan', 'tok-free');
    expect(r.status).toBe(429);
    expect((await r.json()).code).toBe('fair_use');
    const me = await (await worker.fetch(req('/me', { token: 'tok-free', method: 'GET' }), env)).json();
    expect(me).toMatchObject({ signedIn: true, email: 'free@example.com', tier: 'free', usage: { label_scan: 100 }, caps: { label_scan: 100 } });
    const out = await (await worker.fetch(req('/me', { method: 'GET' }), env)).json();
    expect(out).toEqual({ signedIn: false, accounts: true, tier: 'free' });
  });

  test('/account/delete removes the auth user with the secret key, then every row of theirs', async () => {
    const sb = fakeSupabase(); globalThis.fetch = sb.fetch;
    const r = await worker.fetch(req('/account/delete', { token: 'tok-free' }), env);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ deleted: true });
    expect(sb.deleted[0]).toBe('auth:u-free');
    expect(sb.deleted.slice(1).sort()).toEqual([...['entitlements', 'push_devices', 'push_sent', 'team_person_docs', 'usage_counters', 'user_docs', 'wines'].map((t) => `${t}?user_id=eq.u-free`),
      // Teams: their own sales and plans at the restaurant they're on, kept by person rather than user.
      `team_person_sales?site_id=eq.${SITE}&person_id=eq.p_ada`, `team_plans?site_id=eq.${SITE}&person_id=eq.p_ada`].sort());
    const admin = sb.calls.find((c) => c.url.includes('/admin/users/'));
    expect(admin).toEqual({ url: `${SB}/auth/v1/admin/users/u-free`, apikey: 'sb_secret_x', method: 'DELETE' });
    // The old token no longer works, even from the Worker's own cache.
    expect((await scan('label_scan', 'tok-free')).status).toBe(401);
  });

  test('/account/delete: nothing is removed without a valid sign-in or when the auth delete fails', async () => {
    const sb = fakeSupabase(); globalThis.fetch = sb.fetch;
    expect((await worker.fetch(req('/account/delete'), env)).status).toBe(401);
    expect((await worker.fetch(req('/account/delete', { token: 'tok-forged' }), env)).status).toBe(401);
    expect((await worker.fetch(req('/account/delete', { token: 'tok-pro', method: 'GET' }), env)).status).toBe(405);
    expect(sb.deleted).toEqual([]);
    const down = fakeSupabase({ adminDown: true }); globalThis.fetch = down.fetch;
    const r = await worker.fetch(req('/account/delete', { token: 'tok-pro' }), env);
    expect(r.status).toBe(502);
    expect((await r.json()).code).toBe('delete_failed');
    expect(down.deleted).toEqual([]);
  });

  test('/promo redeems a code for the signed-in user through the database, in the server\'s words', async () => {
    const sb = fakeSupabase(); globalThis.fetch = sb.fetch;
    expect((await worker.fetch(req('/promo', { body: { code: 'welcome3' } }), env)).status).toBe(401);
    expect(sb.promos).toEqual([]);
    const ok = await worker.fetch(req('/promo', { token: 'tok-free', body: { code: ' welcome 3 ' } }), env);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ tier: 'pro', expires_at: '2027-01-12T00:00:00Z' });
    expect(sb.promos).toEqual([{ p_user: 'u-free', p_code: 'WELCOME3' }]);
    expect(sb.calls.find((c) => c.url.endsWith('/rpc/redeem_promo')).apikey).toBe('sb_secret_x');
    const spent = await worker.fetch(req('/promo', { token: 'tok-free', body: { code: 'SPENT' } }), env);
    expect(spent.status).toBe(400);
    expect(await spent.json()).toEqual({ error: 'That code has already been used.', code: 'used_up' });
    const bad = await worker.fetch(req('/promo', { token: 'tok-free', body: { code: 'NOPE' } }), env);
    expect((await bad.json()).code).toBe('invalid');
    expect((await worker.fetch(req('/promo', { token: 'tok-free', body: {} }), env)).status).toBe(400);
    const down = fakeSupabase({ down: true }); globalThis.fetch = down.fetch;
    expect([502, 503]).toContain((await worker.fetch(req('/promo', { token: 'tok-free', body: { code: 'WELCOME3' } }), env)).status); // 502 when the sign-in was still cached
  });

  test('/me says when promo Pro ends', async () => {
    const sb = fakeSupabase(); globalThis.fetch = sb.fetch;
    const r = await worker.fetch(req('/me', { token: 'tok-pro', method: 'GET' }), env);
    expect(await r.json()).toMatchObject({ tier: 'pro', expires_at: null });
  });

  test('Supabase unreachable: scans still go through', async () => {
    globalThis.fetch = fakeSupabase({ down: true }).fetch;
    expect((await scan('label_scan', 'tok-free-down')).status).toBe(200);
  });
});

// ---- The app ----

async function app(context, page, { me = { signedIn: true, accounts: true, email: 'carey@example.com', tier: 'free', usage: {}, caps: { label_scan: 100 } }, claude } = {}) {
  const seen = { otp: [], verify: [], claudeAuth: [], me: 0 };
  await makeDeterministic(page);
  await page.addInitScript((sb) => { window.VINTEREST_SUPABASE = { url: sb, key: 'sb_publishable_test' }; }, SB);
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_age_ok: '1', vinterest_region: 'uk' });
  await stubNetwork(context);
  await context.route(`${SB}/auth/v1/**`, (route) => {
    const url = route.request().url(), body = JSON.parse(route.request().postData() || '{}');
    const reply = (status, b) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (url.endsWith('/otp')) { seen.otp.push(body); return reply(200, {}); }
    if (url.endsWith('/verify')) {
      seen.verify.push(body);
      return body.token === '123456' ? reply(200, { access_token: 'acc-1', refresh_token: 'ref-1', expires_in: 3600, user: { id: 'u1', email: body.email } }) : reply(403, { msg: 'Token has expired or is invalid' });
    }
    if (url.includes('/logout')) return reply(204, {});
    return reply(404, {});
  });
  await context.route('**/me', (route) => { seen.me++; return route.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }); });
  await context.route('**/claude', (route) => {
    const auth = route.request().headers().authorization || null;
    seen.claudeAuth.push(auth);
    const r = claude ? claude(auth) : { status: 200, body: { text: '' } };
    return route.fulfill({ status: r.status, contentType: 'application/json', body: JSON.stringify(r.body) });
  });
  return seen;
}

test('sign in with an emailed code from Profile, then sign out', async ({ context, page }) => {
  const errors = collectErrors(page);
  const seen = await app(context, page);
  await page.goto(`${BASE}/#account`);
  const root = page.locator('#root');
  await root.getByText('Sign in with email').click();
  await page.getByLabel('Email address').fill('  Carey@Example.com ');
  await root.getByText('Email me a code').click();
  await expect(root).toContainText('We sent a code to');
  expect(seen.otp).toEqual([{ email: 'carey@example.com', create_user: true }]);
  await page.getByLabel('Sign-in code').fill('999999');
  await root.getByText('Sign in', { exact: true }).click();
  await expect(root).toContainText('That code didn\'t work');
  await page.getByLabel('Sign-in code').fill('123456');
  await root.getByText('Sign in', { exact: true }).click();
  await expect(root).toContainText('Your account');
  await expect(root).toContainText('carey@example.com');
  expect(seen.verify.at(-1)).toEqual({ type: 'email', email: 'carey@example.com', token: '123456' });
  expect(seen.me).toBe(1);
  // Device-only: the session is never part of a backup.
  const inBackup = await page.evaluate(() => JSON.stringify(Backup.exportData()).includes('acc-1'));
  expect(inBackup).toBe(false);
  await root.getByText('Sign out').click();
  await expect(root).toContainText('Sign in (optional)');
  expect(await page.evaluate(() => [Store.get('vinterest_session'), Store.get('vinterest_me')])).toEqual([null, null]);
  // The wrong code's 403, and the app-review sign-in's 404 while it is switched off (Account._reviewerLogin),
  // are logged by the browser itself; nothing else may be.
  expect(errors.filter((e) => !e.includes('status of 403') && !e.includes('status of 404'))).toEqual([]);
});

test('signed in, Pro is what the server says, not the device flag', async ({ context, page }) => {
  await app(context, page, { me: { signedIn: true, accounts: true, email: 'a@b.c', tier: 'pro', usage: {}, caps: {} } });
  await page.goto(`${BASE}/#home`);
  const out = await page.evaluate(async () => {
    const before = Entitlement.isPro();
    Store.setJSON('vinterest_session', { access_token: 'acc-1', refresh_token: 'ref-1', expires_at: Date.now() / 1000 + 3600, user: { email: 'a@b.c' } });
    await Account.refreshMe();
    const pro = Entitlement.isPro();
    Store.setJSON('vinterest_me', { tier: 'free' });
    Store.set('vinterest_pro', '1');
    return { before, pro, flagIgnored: Entitlement.isPro() };
  });
  expect(out).toEqual({ before: false, pro: true, flagIgnored: false });
});

test('requests carry the token; an expired sign-in signs out here and the request still goes through', async ({ context, page }) => {
  const seen = await app(context, page, { claude: (auth) => auth ? { status: 401, body: { error: 'Your sign-in has expired.', code: 'auth_expired' } } : { status: 200, body: { text: 'hello' } } });
  await page.goto(`${BASE}/#home`);
  const out = await page.evaluate(async () => {
    Store.setJSON('vinterest_session', { access_token: 'acc-1', refresh_token: 'ref-1', expires_at: Date.now() / 1000 + 3600, user: { email: 'a@b.c' } });
    const text = await window.claude.complete({ purpose: 'wine_qa', messages: [{ role: 'user', content: 'hi' }] });
    return { text, signedIn: Account.signedIn() };
  });
  expect(out).toEqual({ text: 'hello', signedIn: false });
  expect(seen.claudeAuth.slice(-2)).toEqual(['Bearer acc-1', null]);
});

test('a fair-use or Pro refusal reaches the screen in the server\'s words', async ({ context, page }) => {
  await app(context, page, { claude: () => ({ status: 429, body: { error: 'You\'ve reached this week\'s fair-use limit for this. It resets on Monday.', code: 'fair_use' } }) });
  await page.goto(`${BASE}/#home`);
  const err = await page.evaluate(() => window.claude.complete({ purpose: 'wine_qa', messages: [{ role: 'user', content: 'hi' }] }).catch((e) => ({ message: e.message, code: e.code })));
  expect(err).toEqual({ message: 'You\'ve reached this week\'s fair-use limit for this. It resets on Monday.', code: 'fair_use' });
});

test('signed out, Profile\'s Backup says it\'s off in red, and its button opens sign-in', async ({ context, page }) => {
  const errors = collectErrors(page);
  await app(context, page);
  await page.goto(`${BASE}/#account`);
  const root = page.locator('#root');
  const status = root.getByRole('status').filter({ hasText: 'Not backed up' });
  await expect(status).toBeVisible();
  await expect(status.locator('span').last()).toHaveCSS('color', /rgb\((176, 74, 58|242, 139, 125)\)/); // the red of the stage: dark lifts it
  await expect(root).toContainText('Your wines are only on this phone');
  await root.getByText('Sign in to back up').click();
  await expect(page.getByLabel('Email address')).toBeFocused();
  expect(errors).toEqual([]);
});

test('a promo code from Profile: the field, a wrong code in the server\'s words, then Pro with its end date', async ({ context, page }) => {
  const errors = collectErrors(page);
  const me = { signedIn: true, accounts: true, email: 'carey@example.com', tier: 'free', usage: {}, caps: { label_scan: 100 } };
  await app(context, page, { me });
  const sent = [];
  await context.route('**/promo', (route) => {
    const body = JSON.parse(route.request().postData()); sent.push({ auth: route.request().headers().authorization, ...body });
    if (body.code !== 'WELCOME3') return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'That code isn\'t one of ours. Check it and try again.', code: 'invalid' }) });
    Object.assign(me, { tier: 'pro', expires_at: '2027-01-12T00:00:00Z' });
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ tier: 'pro', expires_at: '2027-01-12T00:00:00Z' }) });
  });
  await page.goto(`${BASE}/#home`);
  await page.evaluate(() => { Store.setJSON('vinterest_session', { access_token: 'acc-1', refresh_token: 'ref-1', expires_at: Date.now() / 1000 + 3600, user: { id: 'u1', email: 'carey@example.com' } }); });
  await page.goto(`${BASE}/#account`);
  const root = page.locator('#root');
  await expect(root).toContainText('Your account');
  await root.getByText('Have a promo code?').click();
  await page.getByLabel('Promo code').fill('nope');
  await root.getByText('Redeem code').click();
  await expect(root).toContainText('That code isn\'t one of ours');
  expect(sent).toEqual([{ auth: 'Bearer acc-1', code: 'NOPE' }]);
  await page.getByLabel('Promo code').fill(' welcome 3 ');
  await root.getByText('Redeem code').click();
  await expect(page.getByTestId('promo-done')).toContainText('Pro until 12 January 2027');
  await expect(root).toContainText('Pro until 12 January 2027.');
  expect(await page.evaluate(() => Entitlement.isPro())).toBe(true);
  expect(sent.at(-1).code).toBe('WELCOME3');
  await expect(page.getByLabel('Promo code')).toHaveCount(0);
  expect(errors.filter((e) => !e.includes('status of 400'))).toEqual([]);
});

test('the Pro sheet\'s "Have a promo code?" opens Profile on the code field', async ({ context, page }) => {
  await app(context, page);
  await page.goto(`${BASE}/#home`);
  await page.evaluate(() => { Store.setJSON('vinterest_session', { access_token: 'acc-1', refresh_token: 'ref-1', expires_at: Date.now() / 1000 + 3600, user: { id: 'u1', email: 'carey@example.com' } }); });
  await page.goto(`${BASE}/#account`);
  const root = page.locator('#root');
  await root.getByText('Upgrade', { exact: true }).click();
  await page.locator('[data-sheet="pro"]').getByText('Have a promo code?').click();
  await expect(page.getByLabel('Promo code')).toBeVisible();
});

test('without sign-in configured, no account card appears', async ({ context, page }) => {
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_region: 'uk' });
  await stubNetwork(context);
  await page.goto(`${BASE}/#account`);
  await expect(page.locator('#root')).toContainText('Travel Mode');
  await expect(page.locator('#root')).not.toContainText('Sign in (optional)');
  await expect(page.locator('#root')).not.toContainText('Not backed up');
});

test('delete the account from Profile: confirm, then the server deletes it and the phone starts again', async ({ context, page }) => {
  const errors = collectErrors(page);
  await app(context, page);
  const calls = [];
  let fail = true;
  await context.route('**/account/delete', (route) => {
    calls.push(route.request().headers().authorization);
    return fail ? route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ error: 'Your account couldn\'t be deleted just now. Nothing was removed. Try again in a minute.', code: 'delete_failed' }) })
      : route.fulfill({ contentType: 'application/json', body: JSON.stringify({ deleted: true }) });
  });
  await page.goto(`${BASE}/#home`);
  await page.evaluate(() => {
    Store.setJSON('vinterest_session', { access_token: 'acc-1', refresh_token: 'ref-1', expires_at: Date.now() / 1000 + 3600, user: { id: 'u1', email: 'carey@example.com' } });
    Store.setJSON('vinterest_wines', [{ name: 'Test Rioja', vintage: '2019', type: 'red', score: 90, date: new Date().toISOString() }]);
    Store.set('vinterest_something', 'x', { session: true });
    XPSystem.save({ ...XPSystem.fresh(), total: 120 });
  });
  await page.goto(`${BASE}/#account`);
  const root = page.locator('#root');
  await root.getByText('Delete account').click();
  const dialog = page.getByRole('dialog', { name: 'Delete your account' });
  await expect(dialog).toContainText('It can\'t be undone');
  await expect(dialog).toContainText('Save a backup file');
  // Keep my account backs out without calling the server.
  await dialog.getByText('Keep my account').click();
  await expect(dialog).toHaveCount(0);
  expect(calls).toEqual([]);
  // A failure says so and leaves everything on the phone.
  await root.getByText('Delete account').click();
  await dialog.getByText('Delete my account').click();
  await expect(dialog.getByRole('alert')).toContainText('Nothing was removed');
  expect(await page.evaluate(() => [Account.signedIn(), WineHistory.getAll().length])).toEqual([true, 1]);
  // Then it goes through: signed out, nothing of Vinterest left on the phone, back to the welcome.
  fail = false;
  await dialog.getByText('Delete my account').click();
  await expect(page.locator('#root')).toContainText('Scan a bottle. Know if it\'s for you.');
  expect(calls).toEqual(['Bearer acc-1', 'Bearer acc-1']);
  const left = await page.evaluate(() => [...Store.keys('vinterest_'), ...Store.keys('vinterest_', { session: true })]);
  // XP writes a fresh, empty record the moment the new start reads it; everything else is gone.
  expect(left.filter((k) => k !== 'vinterest_xp_v3')).toEqual([]);
  expect(await page.evaluate(() => [XPSystem.get().total, Account.signedIn()])).toEqual([0, false]);
  expect(errors.filter((e) => !e.includes('status of 502'))).toEqual([]);
});

test('the Worker takes requests from the app\'s own addresses (test.vinterest.app too) and refuses others', async () => {
  const worker = await loadWorker();
  const post = (origin) => worker.fetch(new Request('https://test.vinterest.app/claude', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ purpose: 'not_a_purpose', messages: [] }) }), { ANTHROPIC_API_KEY: 'test-key' }, { waitUntil() {} });
  const code = async (o) => (await (await post(o)).json()).code;
  // Allowed: past the origin check, stopped instead by the made-up purpose (no call is made).
  for (const o of ['https://vinterest.app', 'https://test.vinterest.app', 'https://vinterest.pages.dev', 'https://abc123.vinterest.pages.dev']) expect(await code(o), o).toBe('invalid_purpose');
  expect(await code('https://evil.example')).toBe('origin_denied');
});
