// TeamSync (team-sync.js): a real team on their own phones, against a fake Supabase that keeps the
// rules of 0013_teams.sql (members read their site, managers write it, each person writes their own
// progress, each person reads only their own sales). Ada starts The Copper Pan from the list on her
// phone and makes a code for the floor; Ben joins with it on his. Everything that should travel does,
// and what shouldn't (Ada's sales on Ben's phone) doesn't.
const { test, expect } = require('@playwright/test');
const { stubNetwork } = require('./helpers');

const BASE = 'http://localhost:4173';
const SB = 'https://proj.supabase.co';
const ADA = 'aaaaaaaa-0000-0000-0000-00000000000a', BEN = 'bbbbbbbb-0000-0000-0000-00000000000b';
const TOKENS = { tokA: ADA, tokB: BEN };
const EMAILS = { [ADA]: 'ada@example.com', [BEN]: 'ben@example.com' };

function fakeSupabase() {
  const db = { team_orgs: [], team_sites: [], team_members: [], team_invites: [], team_site_docs: [], team_person_docs: [], team_person_sales: [], team_plans: [] };
  const state = { db, last: 0, calls: [] };
  const stamp = () => { state.last = Math.max(Date.now(), state.last + 1); return new Date(state.last).toISOString(); };
  const id = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => ((Math.random() * 16) | 0).toString(16));
  const member = (uid, site) => db.team_members.find((m) => m.user_id === uid && m.site_id === site && m.status === 'active');
  const isMember = (uid, site) => !!member(uid, site);
  const isManager = (uid, site) => { const m = member(uid, site); return !!m && (typeof m.console === 'boolean' ? m.console : ['manager', 'buyer', 'sommelier'].includes(m.role)); };
  const canRead = (uid, table, r) => {
    if (table === 'team_sites') return isMember(uid, r.id);
    if (table === 'team_members') return isMember(uid, r.site_id);
    if (table === 'team_invites') return isManager(uid, r.site_id);
    if (table === 'team_site_docs') return ['sales', 'buyer'].includes(r.doc_key) ? isManager(uid, r.site_id) : isMember(uid, r.site_id);
    if (table === 'team_person_docs') return (r.user_id === uid && isMember(uid, r.site_id)) || isManager(uid, r.site_id);
    if (table === 'team_person_sales') { const m = member(uid, r.site_id); return isManager(uid, r.site_id) || (!!m && m.person_id === r.person_id); }
    if (table === 'team_plans') { const m = member(uid, r.site_id); return isManager(uid, r.site_id) || (r.status === 'pushed' && !!m && m.person_id === r.person_id); }
    return false;
  };
  const canWrite = (uid, table, r) => {
    if (table === 'team_site_docs' || table === 'team_person_sales' || table === 'team_plans') return isManager(uid, r.site_id) && r.updated_by === uid;
    if (table === 'team_person_docs') return r.user_id === uid && isMember(uid, r.site_id);
    if (table === 'team_invites') return isManager(uid, r.site_id) && r.created_by === uid;
    if (table === 'team_members') return isManager(uid, r.site_id);
    return false;
  };
  const filters = (url) => [...url.searchParams.entries()].filter(([k]) => !['select', 'order', 'on_conflict', 'limit', 'offset'].includes(k)).map(([k, v]) => {
    const [op, ...rest] = v.split('.'); const val = rest.join('.');
    if (op === 'eq') return (r) => String(r[k]) === val;
    if (op === 'gt') return (r) => r[k] > val;
    if (op === 'in') { const set = val.replace(/^\(|\)$/g, '').split(','); return (r) => set.includes(String(r[k])); }
    return () => true;
  });
  const KEYS = { team_site_docs: ['site_id', 'doc_key'], team_person_docs: ['site_id', 'user_id', 'doc_key'], team_person_sales: ['site_id', 'person_id'], team_invites: ['code'], team_plans: ['site_id', 'plan_id'] };
  const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  const pid = () => 'p_' + Math.random().toString(16).slice(2, 14);
  const rpc = {
    team_join(uid, a) {
      const code = String(a.invite || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), i = db.team_invites.find((x) => x.code === code);
      if (!i || i.revoked_at) return { ok: false, error: 'invalid' };
      if (i.email && i.email !== EMAILS[uid]) return { ok: false, error: 'other_email' };
      const had = db.team_members.find((m) => m.site_id === i.site_id && m.user_id === uid);
      if (had && had.status === 'active') return { ok: true, site: i.site_id, person: had.person_id, already: true };
      if (i.uses >= i.max_uses) return { ok: false, error: 'used_up' };
      let m = had; if (m) Object.assign(m, { status: 'active', role: i.role, console: i.console, name: a.my_name });
      else { m = { site_id: i.site_id, user_id: uid, person_id: pid(), name: a.my_name, role: i.role, console: i.console, status: 'active', joined_at: stamp() }; db.team_members.push(m); }
      i.uses++; return { ok: true, site: i.site_id, person: m.person_id };
    },
    team_leave(uid, a) { const m = member(uid, a.site); if (!m) return false;
      // team_keep_a_manager: the last person who can run the restaurant can't leave it.
      const mgr = (x) => x.status === 'active' && (typeof x.console === 'boolean' ? x.console : ['manager', 'buyer', 'sommelier'].includes(x.role));
      if (mgr(m) && !db.team_members.some((x) => x !== m && x.site_id === m.site_id && mgr(x))) return { __status: 400, message: 'last_manager' };
      m.status = 'removed'; db.team_person_docs = db.team_person_docs.filter((r) => !(r.site_id === a.site && r.user_id === uid)); return true; },
  };
  // Vinterest provisioning a customer (team_provision, run by the server with the secret key): the
  // restaurant, and a one-use code for its manager's email.
  state.provision = (name, email, { country = 'GB', currency = 'GBP' } = {}) => {
    const o = { id: id(), name }; db.team_orgs.push(o);
    const s = { id: id(), org_id: o.id, name, city: null, country, currency, active: true }; db.team_sites.push(s);
    const code = String(100000 + Math.floor(Math.random() * 900000));
    db.team_invites.push({ code, site_id: s.id, role: 'manager', console: null, email, max_uses: 1, uses: 0 });
    return code;
  };
  state.route = async (route) => {
    const req = route.request(), uid = TOKENS[(req.headers().authorization || '').replace('Bearer ', '')];
    if (!uid) return route.fulfill({ status: 401, body: '{}' });
    const url = new URL(req.url()), parts = url.pathname.split('/'), table = parts.pop();
    state.calls.push(`${req.method()} ${parts[parts.length - 1] === 'rpc' ? 'rpc/' : ''}${table}`);
    if (parts[parts.length - 1] === 'rpc') { const out = rpc[table](uid, JSON.parse(req.postData() || '{}'));
      return out && out.__status ? json(route, { message: out.message }, out.__status) : json(route, out); }
    if (!db[table]) { state.calls.push('unknown ' + table); return json(route, []); }
    const rows = db[table], fs = filters(url);
    if (req.method() === 'GET') return json(route, rows.filter((r) => canRead(uid, table, r) && fs.every((f) => f(r))).sort((a, b) => (a.updated_at || '') < (b.updated_at || '') ? -1 : 1));
    const body = JSON.parse(req.postData() || 'null');
    if (req.method() === 'DELETE') {
      db[table] = rows.filter((r) => !(fs.every((f) => f(r)) && isManager(uid, r.site_id)));
      return route.fulfill({ status: 204, body: '' });
    }
    if (req.method() === 'PATCH') {
      for (const r of rows.filter((x) => fs.every((f) => f(x)))) {
        if (!canWrite(uid, table, r)) continue;
        if (table === 'team_members') {
          const next = { ...r, ...body }, mgr = (m) => m.status === 'active' && (typeof m.console === 'boolean' ? m.console : ['manager', 'buyer', 'sommelier'].includes(m.role));
          if (mgr(r) && !mgr(next) && !db.team_members.some((m) => m !== r && m.site_id === r.site_id && mgr(m))) return json(route, { message: 'last_manager' }, 400);
        }
        Object.assign(r, body, { updated_at: stamp() });
      }
      return route.fulfill({ status: 204, body: '' });
    }
    for (const r of [].concat(body)) {
      if (!canWrite(uid, table, r)) return json(route, { message: 'row-level security' }, 403);
      const keys = KEYS[table], i = rows.findIndex((x) => keys.every((k) => x[k] === r[k]));
      const row = { ...(i >= 0 ? rows[i] : { uses: 0 }), ...r, updated_at: stamp() };
      if (i >= 0) rows[i] = row; else rows.push(row);
    }
    return route.fulfill({ status: 201, body: '' });
  };
  return state;
}

async function phone(browser, server, token, { seed, signedOut = false } = {}) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(({ sb, token, uid, email }) => {
    window.VINTEREST_SUPABASE = { url: sb, key: 'sb_publishable_test' };
    if (token && !localStorage.getItem('vinterest_session') && !sessionStorage.getItem('tw_out')) localStorage.setItem('vinterest_session', JSON.stringify({ access_token: token, refresh_token: 'r', expires_at: Date.now() / 1000 + 86400, user: { id: uid, email } }));
  }, { sb: SB, token: signedOut ? null : token, uid: TOKENS[token], email: EMAILS[TOKENS[token]] });
  await stubNetwork(context);
  await context.route(`${SB}/rest/v1/**`, server.route);
  // Sign-in: any code works for the address it was sent to; the token is that person's.
  await context.route(`${SB}/auth/v1/**`, async (route) => {
    const req = route.request(), body = JSON.parse(req.postData() || '{}');
    if (req.url().endsWith('/otp')) return route.fulfill({ contentType: 'application/json', body: '{}' });
    const uid = Object.keys(EMAILS).find((u) => EMAILS[u] === body.email), tok = Object.keys(TOKENS).find((t) => TOKENS[t] === uid);
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ access_token: tok, refresh_token: 'r', expires_in: 86400, user: { id: uid, email: body.email } }) });
  });
  await context.route('**/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ signedIn: true, tier: 'free', usage: {}, caps: {} }) }));
  await page.goto(`${BASE}/team/${seed ? `?seed=${seed}` : ''}`);
  await page.waitForFunction(() => typeof TeamSync !== 'undefined');
  page.errors = errors;
  return page;
}
const sync = (page) => page.evaluate(async () => { while (TeamSync._running) await TeamSync._running; return TeamSync.syncNow(); });

test('a team on their own phones: start, join, answers, sales, Tonight, the briefing, plans, roles and leaving', async ({ browser }) => {
  const server = fakeSupabase();
  // The Copper Pan becomes a customer: Vinterest provisions it and sends Ada, its manager, a code. She
  // built its list and training on her phone in the pilot, and keeps them as she joins.
  const mcode = server.provision('The Copper Pan', 'ada@example.com');
  const ada = await phone(browser, server, 'tokA', { seed: 'sample' });
  await expect(ada.getByTestId('team-state')).toBeVisible();
  const wines = await ada.evaluate(() => Object.keys(TeamData.get().wines).length);
  const site = await ada.evaluate((c) => TeamSync.join(c, 'Ada', { adopt: true }), mcode);
  expect(site.role).toBe('manager');
  expect(await ada.evaluate(() => TeamSync.createSite)).toBeUndefined(); // nobody starts a restaurant from the app
  expect(await ada.evaluate(() => [TeamSync.live(), TeamSync.isManager(), TeamLearn.me().name, TeamLearn.people().length])).toEqual([true, true, 'Ada', 1]);
  const docs = server.db.team_site_docs.map((r) => r.doc_key).sort();
  expect(docs).toEqual(expect.arrayContaining(['team', 'venue']));
  expect(Object.keys(server.db.team_site_docs.find((r) => r.doc_key === 'venue').data.wines)).toHaveLength(wines);
  expect(server.db.team_site_docs.find((r) => r.doc_key === 'team').data.people).toBeUndefined();

  // A code for the floor; Ben joins with it on his own phone, which held nothing.
  const inv = await ada.evaluate(() => TeamSync.invite({ role: 'server', uses: 10 }));
  expect(inv.code).toMatch(/^\d{6}$/);
  const ben = await phone(browser, server, 'tokB');
  const wrong = await ben.evaluate(() => TeamSync.join('NOPE', 'Ben').then(() => 'joined', (e) => e.message));
  expect(wrong).toContain("doesn't work");
  const joined = await ben.evaluate((c) => TeamSync.join(c.replace(/(...)/, '$1 '), 'Ben'), inv.code);
  expect(joined.role).toBe('server');
  expect(await ben.evaluate(() => [Object.keys(TeamData.get().wines).length, TeamLearn.me().name, TeamLearn.me().role, TeamLearn.people().map((p) => p.name).sort(), TeamSync.isManager()]))
    .toEqual([wines, 'Ben', 'server', ['Ada', 'Ben'], false]);
  await ben.reload(); await expect(ben.getByTestId('team-state')).toBeVisible();
  expect(await ben.evaluate(() => (TeamData.get().venue || {}).sample || null)).toBe(null);

  // Ben answers a question; Ada's phone sees it, and Ben's phone can't change Ada's.
  await ben.evaluate(() => { const me = TeamLearn.me(), q = TeamLearn.qsFor(me.role, Object.keys(TeamData.get().wines)[0])[0]; TeamLearn.record(me.id, q, true, 'sure'); });
  await sync(ben);
  const benPid = await ben.evaluate(() => TeamLearn.me().id);
  expect(Object.keys(server.db.team_person_docs.find((r) => r.user_id === BEN && r.doc_key === 'progress').data.items)).toHaveLength(1);
  await sync(ada);
  expect(await ada.evaluate((p) => Object.keys((TeamLearn._all()[p] || {}).items || {}).length, benPid)).toBe(1);

  // Tonight and the briefing: Ada sets it and sends it; Ben's phone has it and accepts it; Ada's register says so.
  await ada.evaluate(() => { const d = Object.keys(TeamData.get().dishes)[0]; TeamData.toggleTonight('off', d); TeamShift.send(TeamLearn.me().id); });
  await sync(ada); await sync(ben);
  expect(await ben.evaluate(() => [TeamData.tonight().off.length, TeamShift.needsAck(TeamLearn.me().id)])).toEqual([1, true]);
  await ben.evaluate(() => TeamShift.ack(TeamLearn.me().id));
  await sync(ben); await sync(ada);
  expect(await ada.evaluate(() => TeamShift.register().rows.filter((r) => r.read).map((r) => r.person.name).sort())).toEqual(['Ada', 'Ben']);

  // Bespoke plans: Ben sees the one pushed to him, never his draft or anyone else's.
  await ada.evaluate((b) => { const a = TeamLearn.me().id;
    TeamPlans.fromCards(b, 'the wines by the glass', a, { title: 'For Ben', status: 'pushed' });
    TeamPlans.fromCards(b, 'the bottles', a, { title: 'Ben, still a draft' });
    TeamPlans.fromCards(a, 'the bottles', a, { title: 'For Ada', status: 'pushed' }); }, benPid);
  await sync(ada); await sync(ben);
  expect(server.db.team_plans).toHaveLength(3);
  expect(await ben.evaluate(() => TeamPlans.get().plans.map((p) => p.title))).toEqual(['For Ben']);
  expect(await ben.evaluate(() => TeamPlans.forPerson(TeamLearn.me().id).length)).toBe(1);
  // Ada discards the draft: it goes from the server too.
  await ada.evaluate(() => { const d = TeamPlans.get().plans.find((p) => p.title === 'Ben, still a draft'); TeamPlans.discard(d.id); });
  await sync(ada);
  expect(server.db.team_plans.map((r) => r.data.title).sort()).toEqual(['For Ada', 'For Ben']);

  // Sales: Ada brings in the night's POS rows for both of them. Ben's phone has the same totals, his own
  // rows with his name, and none with Ada's.
  const adaPid = await ada.evaluate(() => TeamLearn.me().id);
  await ada.evaluate(({ a, b }) => {
    TeamSales.clear(); const w = Object.keys(TeamData.get().wines), t = Date.now() - 3600000;
    TeamSales.ingest([{ i: '1', t, n: 'x', w: w[0], s: 'glass', q: 2, p: 20, v: a }, { i: '2', t, n: 'x', w: w[0], s: 'glass', q: 1, p: 10, v: b }, { i: '3', t, n: 'y', w: w[1], s: 'bottle', q: 1, p: 60, v: a }], { source: { kind: 'csv' } });
  }, { a: adaPid, b: benPid });
  await sync(ada); await sync(ben);
  const totals = (page) => page.evaluate(() => { const o = {}; TeamSales.get().rows.forEach((r) => { o[r.w + r.s] = (o[r.w + r.s] || 0) + r.q; }); return o; });
  expect(await totals(ben)).toEqual(await totals(ada));
  expect(await ben.evaluate((a) => TeamSales.get().rows.filter((r) => r.v === a).length, adaPid)).toBe(0);
  expect(await ben.evaluate((b) => TeamSales.get().rows.filter((r) => r.v === b).map((r) => r.q), benPid)).toEqual([1]);
  expect(server.db.team_person_sales.find((r) => r.person_id === benPid).data.rows).toHaveLength(1);

  // Ada moves Ben to the bar; his phone follows. The last manager can't step down.
  await ada.evaluate((p) => { const t = TeamLearn.team(); t.people[p] = { ...t.people[p], role: 'bartender' }; TeamLearn._saveTeam(t); }, benPid);
  await sync(ada); await sync(ben);
  expect(await ben.evaluate(() => [TeamSync.site().role, TeamLearn.me().role])).toEqual(['bartender', 'bartender']);
  await ada.evaluate(() => { const t = TeamLearn.team(), me = TeamLearn.me().id; t.people[me] = { ...t.people[me], role: 'server' }; TeamLearn._saveTeam(t); });
  const r = await sync(ada);
  expect(r.ok).toBe(false);
  expect(server.db.team_members.find((m) => m.user_id === ADA).role).toBe('manager');

  // Ada takes Ben off the team: his phone leaves the restaurant and keeps nothing of it.
  await ada.evaluate(() => { const t = TeamLearn.team(), me = TeamLearn.me().id; t.people[me] = { ...t.people[me], role: 'manager' }; TeamLearn._saveTeam(t); });
  await ada.evaluate((p) => TeamLearn.removePerson(p), benPid);
  await sync(ada);
  expect(server.db.team_members.find((m) => m.user_id === BEN).status).toBe('removed');
  await sync(ben);
  expect(await ben.evaluate(() => [TeamSync.site(), Object.keys(TeamData.get().wines).length, TeamSales.has()])).toEqual([null, 0, false]);
  expect(ada.errors).toEqual([]); expect(ben.errors).toEqual([]);
});

test('signed out, or on a demo, nothing syncs and the demo works as before', async ({ browser }) => {
  const server = fakeSupabase();
  const p = await phone(browser, server, 'tokA', { seed: 'sample' });
  await expect(p.getByTestId('team-state')).toBeVisible();
  expect(await p.evaluate(() => [TeamSync.live(), (TeamData.get().venue || {}).sample])).toEqual([false, 'sample']);
  expect(await sync(p)).toEqual({ ok: false, reason: 'off' });
  await p.waitForTimeout(300);
  expect(server.calls).toEqual([]); // nor the consumer app's backup, which Teams bundles but never runs
});

test('the way in: nobody starts a restaurant; a provisioned manager joins with their code, a server with the floor code', async ({ browser }) => {
  const server = fakeSupabase();
  const mcode = server.provision('The Fox', 'ada@example.com', { country: 'CA', currency: 'CAD' });
  const ada = await phone(browser, server, 'tokA', { signedOut: true });
  await expect(ada.getByTestId('team-welcome')).toBeVisible();
  await expect(ada.getByTestId('tw-create')).toHaveCount(0);
  await expect(ada.getByText('Start a restaurant')).toHaveCount(0);
  // The one demo offered is The Larkspur.
  await expect(ada.getByTestId('team-demos')).toBeVisible();
  await expect(ada.getByTestId('team-load-demo')).toContainText('The Larkspur');
  await expect(ada.getByTestId('team-load-social')).toHaveCount(0);
  await ada.getByTestId('tw-join').click();
  await ada.getByTestId('tw-email').fill('ada@example.com');
  await ada.getByRole('button', { name: 'Send my code' }).click();
  await ada.getByTestId('tw-code').fill('123456');
  await ada.getByRole('button', { name: 'Sign in' }).click();
  await ada.getByTestId('tw-invite').fill(mcode);
  await ada.getByTestId('tw-name').fill('Ada');
  await ada.getByRole('button', { name: 'Join' }).click();
  await expect(ada.getByTestId('team-welcome')).toHaveCount(0);
  await expect.poll(() => ada.evaluate(() => [TeamLearn.me() && TeamLearn.me().name, TeamLearn.me() && TeamLearn.me().role, (TeamData.get().venue || {}).name, TeamData.currency().code, TeamSync.live()])).toEqual(['Ada', 'manager', 'The Fox', 'CAD', true]);
  // The welcome screen goes as soon as the first sync has them on the team; the name follows on the next.
  await expect.poll(() => ((server.db.team_site_docs.find((r) => r.doc_key === 'venue') || {}).data || { venue: {} }).venue.name).toBe('The Fox');
  // On a live restaurant, Add makes a code for the floor rather than a person on this phone.
  await ada.evaluate(() => { try { localStorage.setItem('vinterest_force_mobile', '1'); } catch (e) {} });
  await ada.getByTestId('team-tab-team').click();
  await ada.getByTestId('console-add-person').first().click();
  await expect(ada.getByTestId('console-invite-dialog')).toBeVisible();
  await ada.getByTestId('console-invite-many').click();
  await ada.getByTestId('console-invite-make').click();
  await expect(ada.getByTestId('console-invite-code')).toHaveText(/^\d{3} \d{3}$/);
  const shown = (await ada.getByTestId('console-invite-code').textContent()).replace(' ', '');
  expect(server.db.team_invites.find((i) => i.code === shown)).toMatchObject({ role: 'server', max_uses: 50, email: null });
  expect(await ada.evaluate(() => TeamLearn.people().length)).toBe(1);
  const inv = { code: shown };

  const ben = await phone(browser, server, 'tokB', { signedOut: true });
  await ben.getByTestId('tw-join').click();
  await ben.getByTestId('tw-email').fill('ben@example.com');
  await ben.getByRole('button', { name: 'Send my code' }).click();
  await ben.getByTestId('tw-code').fill('654321');
  await ben.getByRole('button', { name: 'Sign in' }).click();
  await ben.getByTestId('tw-invite').fill('999999');
  await ben.getByTestId('tw-name').fill('Ben');
  await ben.getByRole('button', { name: 'Join' }).click();
  await expect(ben.getByTestId('tw-error')).toContainText("doesn't work");
  await ben.getByTestId('tw-invite').fill(inv.code);
  await ben.getByRole('button', { name: 'Join' }).click();
  await expect(ben.getByTestId('team-welcome')).toHaveCount(0);
  expect(await ben.evaluate(() => [TeamLearn.me().name, TeamLearn.me().role, TeamData.get().venue.name, TeamSync.isManager()])).toEqual(['Ben', 'server', 'The Fox', false]);

  // Signing in again on a phone that's on one restaurant opens it straight away.
  await ben.evaluate(() => { TeamSync.detach(); localStorage.removeItem('vinterest_session'); sessionStorage.setItem('tw_out', '1'); });
  await ben.reload();
  await ben.getByTestId('tw-signin').click();
  await ben.getByTestId('tw-email').fill('ben@example.com');
  await ben.getByRole('button', { name: 'Send my code' }).click();
  await ben.getByTestId('tw-code').fill('111111');
  await ben.getByRole('button', { name: 'Sign in' }).click();
  await expect(ben.getByTestId('team-welcome')).toHaveCount(0);
  expect(await ben.evaluate(() => [TeamLearn.me().name, TeamData.get().venue.name])).toEqual(['Ben', 'The Fox']);
  expect(ada.errors).toEqual([]); expect(ben.errors).toEqual([]);
});

test('your account on a live restaurant: the face opens it, the only manager can\'t leave, and staff can delete their account', async ({ browser }) => {
  const server = fakeSupabase();
  const mcode = server.provision('The Fox', 'ada@example.com');
  const ada = await phone(browser, server, 'tokA');
  await ada.evaluate((c) => TeamSync.join(c, 'Ada'), mcode);
  const inv = await ada.evaluate(() => TeamSync.invite({ role: 'server', uses: 5 }));
  const ben = await phone(browser, server, 'tokB');
  await ben.evaluate((c) => TeamSync.join(c, 'Ben'), inv.code);
  await sync(ada);
  await ada.reload(); await ada.waitForFunction(() => typeof TeamSync !== 'undefined' && TeamSync.live());

  // The face is your account, never a switch to someone else on a real restaurant.
  await ada.getByTestId('team-who').click();
  await expect(ada.getByTestId('team-account')).toContainText('ada@example.com');
  await expect(ada.getByTestId('team-change-restaurant')).toHaveCount(0);
  // Ada is the only one who can run it: she's told before leaving, and the server refuses.
  await ada.getByTestId('team-leave').click();
  await expect(ada.getByTestId('team-account-leave')).toContainText("only person who can run The Fox");
  await ada.getByTestId('team-account-leave-go').click();
  await expect(ada.getByTestId('team-account-error')).toContainText('Give someone else console access first');
  expect(server.db.team_members.find((m) => m.name === 'Ada').status).toBe('active');

  // Ben deletes his account: the Worker's /account/delete, then this phone forgets the restaurant.
  const deletes = [];
  await ben.context().route('**/account/delete', (r) => { deletes.push(r.request().headers().authorization); return r.fulfill({ contentType: 'application/json', body: '{"deleted":true}' }); });
  await ben.reload(); await ben.waitForFunction(() => typeof TeamSync !== 'undefined' && TeamSync.live());
  await ben.getByTestId('team-who').click();
  await ben.getByTestId('team-delete').click();
  await expect(ben.getByTestId('team-account-delete')).toContainText("can't be undone");
  await expect(ben.getByTestId('team-account-delete')).not.toContainText('only person');
  await ben.getByTestId('team-account-delete-go').click();
  await expect(ben.getByTestId('team-welcome')).toBeVisible();
  expect(deletes).toEqual(['Bearer tokB']);
  expect(await ben.evaluate(() => [TeamSync.site(), Account.signedIn(), Object.keys(localStorage).filter((k) => k.startsWith('vbiz_venue'))])).toEqual([null, false, []]);

  // Ada signs out: back to the way in, the restaurant gone from this phone.
  await ada.getByRole('button', { name: 'Cancel' }).click();
  await ada.getByTestId('team-signout').click();
  await expect(ada.getByTestId('team-welcome')).toBeVisible();
  expect(await ada.evaluate(() => [TeamSync.site(), Account.signedIn()])).toEqual([null, false]);
  expect(ada.errors).toEqual([]); expect(ben.errors).toEqual([]);
});
