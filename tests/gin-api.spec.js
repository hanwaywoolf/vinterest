// The Worker's /gin-api (handleGin in _worker.js, docs/ginterest.md "The shared catalogue"): Ginterest's readings run on
// the server's own prompts, and a gin one scan identifies with high confidence is shared with everyone.
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, '..');

async function loadWorker() {
  const copy = path.join(require('node:os').tmpdir(), `worker-gin-${process.pid}.mjs`);
  fs.copyFileSync(path.join(ROOT, '_worker.js'), copy);
  return (await import(pathToFileURL(copy).href + `?t=${Date.now()}`)).default;
}
const HEDGEROW = { name: 'Hedgerow Dry', distillery: 'Local Distillery', country: 'England', style: 'Contemporary', abv: 42, botanicals: ['Juniper', 'Elderflower', 'Blackberry'],
  profile: { juniper: 5, citrus: 3, floral: 6, herbal: 5, spice: 2, earthy: 3, fruit: 6, savoury: 1 }, sweet: 3, note: 'Hedgerow fruit and flowers.', serve: { garnish: 'Blackberries', tonic: 'Light', glass: 'Copa', ratio: '1 : 3' } };
const IMAGE = 'data:image/jpeg;base64,' + Buffer.from('not really a jpeg').toString('base64');

/* Runs requests against the Worker. Claude answers `claude` (an object to send as its JSON); the database is a small
   in-memory stand-in for the two tables; Open Food Facts answers `off`. */
async function run({ claude, db = true, shared = [], barcodes = [], off = null, offSearch = null, users = null, auth = null, vars = {}, reads = [], ips = null, accounts = null, rc = null }, bodies) {
  const worker = await loadWorker(), realFetch = global.fetch, sent = [], tables = { gin_shared: [...shared], gin_barcodes: [...barcodes], gin_reads: reads.map((r) => ({ ...r })) };
  global.fetch = async (url, init = {}) => {
    url = String(url);
    if (url.startsWith('https://api.anthropic.com')) { const q = JSON.parse(init.body); sent.push(q); const a = typeof claude === 'function' ? claude(q, sent.length) : claude; if (typeof a === 'string') return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: a }] }), { status: 200 });
      if (a === null) return new Response(JSON.stringify({ error: { message: 'down' } }), { status: 500 });
      return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(a) }] }), { status: 200 }); }
    if (url.includes('openfoodfacts.org/cgi/search.pl')) return new Response(JSON.stringify({ products: offSearch || [] }), { status: 200 });
    if (url.startsWith('https://images.openfoodfacts.org/')) return new Response(new Uint8Array(900).fill(7), { status: 200, headers: { 'content-type': 'image/jpeg' } });
    if (url.startsWith('https://world.openfoodfacts.org')) return new Response(JSON.stringify(off ? { status: 1, product: off } : { status: 0 }), { status: 200 });
    // Counting and caps: the readings table (a count comes back in content-range), sign-in, and RevenueCat.
    const rd = /\/rest\/v1\/gin_reads(\?.*)?$/.exec(url);
    if (rd) { const t = tables.gin_reads, q = new URLSearchParams(rd[1] || ''), eq = (k) => (q.get(k) || '').replace(/^eq\./, '');
      if ((init.method || 'GET') === 'POST') { t.push({ at: new Date().toISOString(), ...JSON.parse(init.body) }); return new Response(null, { status: 201 }); }
      const hit = t.filter((r) => (!q.get('who') || r.who === eq('who')) && (!q.get('ip') || r.ip === eq('ip')) && (!q.get('grp') || r.grp === eq('grp')) && (!q.get('at') || (r.at || new Date().toISOString()) >= q.get('at').replace(/^gte\./, '')));
      if (init.method === 'PATCH') { hit.forEach((r) => Object.assign(r, JSON.parse(init.body))); return new Response(null, { status: 204 }); }
      return new Response('[]', { status: 200, headers: { 'content-range': `0-0/${hit.length}` } }); }
    if (url.endsWith('/auth/v1/user')) { const id = accounts && accounts[String((init.headers || {}).authorization || '').replace('Bearer ', '')]; return id ? new Response(JSON.stringify({ id, email: 'a@b.c' }), { status: 200 }) : new Response('{}', { status: 401 }); }
    if (url.startsWith('https://api.revenuecat.com/v1/subscribers/')) { const id = decodeURIComponent(url.split('/subscribers/')[1]); sent.push({ rc: id }); if (rc === 'down') return new Response('{}', { status: 500 });
      return new Response(JSON.stringify({ subscriber: { entitlements: rc && rc.includes(id) ? { unlock: { expires_date: null } } : {} } }), { status: 200 }); }
    const m = /\/rest\/v1\/(gin_shared|gin_barcodes)(\?.*)?$/.exec(url);
    if (m) { const t = tables[m[1]], q = new URLSearchParams(m[2] || '');
      if ((init.method || 'GET') === 'POST') { const row = JSON.parse(init.body), key = m[1] === 'gin_shared' ? 'id' : 'code'; if (!t.some((r) => r[key] === row[key])) t.push({ scans: 1, status: 'live', ...row }); return new Response(null, { status: 201 }); }
      if (init.method === 'PATCH') { const id = (q.get('id') || q.get('code') || '').replace(/^eq\./, ''); t.filter((r) => r.id === id || r.code === id).forEach((r) => Object.assign(r, JSON.parse(init.body))); return new Response(null, { status: 204 }); }
      const code = q.get('code'), status = q.get('status'); return new Response(JSON.stringify(code ? t.filter((r) => 'eq.' + r.code === code) : status ? t.filter((r) => 'eq.' + r.status === status) : t), { status: 200 }); }
    throw new Error('unexpected fetch ' + url);
  };
  const ASSETS = { fetch: async (req) => { const p = path.join(ROOT, new URL(req.url).pathname); return fs.existsSync(p) ? new Response(fs.readFileSync(p, 'utf8')) : new Response('', { status: 404 }); } };
  const env = { ANTHROPIC_API_KEY: 'k', ASSETS, ...(accounts ? { SUPABASE_PUBLISHABLE_KEY: 'p' } : {}), ...vars, ...(users ? { AGENCY_USERS: JSON.stringify(users) } : {}), ...(db ? { SUPABASE_URL: 'https://db.example', SUPABASE_SECRET_KEY: 's' } : {}) }, out = [];
  try {
    for (const b of bodies) { const r = await worker.fetch(new Request('https://vinterest.pages.dev/gin-api', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://vinterest.pages.dev', ...(ips ? { 'cf-connecting-ip': ips[out.length] || ips[0] } : {}), ...(auth ? { authorization: 'Basic ' + Buffer.from(auth).toString('base64') } : {}) }, body: JSON.stringify(b) }), env, { waitUntil() {} }); out.push({ status: r.status, json: await r.json() }); }
  } finally { global.fetch = realFetch; }
  return { out, sent, tables };
}

test('a confident label reading of a new gin is shared with everyone, with its barcode', async () => {
  const { out, sent, tables } = await run({ claude: { matchId: null, confidence: 92, barcode: '5012345678900', gin: HEDGEROW } }, [{ op: 'label', image: IMAGE }]);
  expect(out[0].json).toMatchObject({ known: false, shared: true, confidence: 92, gin: { id: 'x-hedgerow-dry', name: 'Hedgerow Dry' } });
  expect(tables.gin_shared.map((g) => g.id)).toEqual(['x-hedgerow-dry']);
  expect(tables.gin_barcodes).toEqual([expect.objectContaining({ code: '5012345678900', gin_id: 'x-hedgerow-dry' })]);
  // The prompt is the deployed one, with the catalogue in it; the photo goes as an image block.
  const content = sent[0].messages[0].content;
  expect(content[0]).toMatchObject({ type: 'image', source: { media_type: 'image/jpeg' } });
  expect(content[1].text).toContain('hendricks=Hendrick');
  // Everyone's catalogue now carries it.
  const c = await run({ claude: {}, shared: tables.gin_shared, barcodes: tables.gin_barcodes }, [{ op: 'catalogue' }]);
  expect(c.out[0].json.gins.map((g) => g.id)).toEqual(['x-hedgerow-dry']);
  expect(c.out[0].json.barcodes).toEqual({ '5012345678900': 'x-hedgerow-dry' });
});

test('an unsure, incomplete or already-catalogued reading is never shared', async () => {
  const unsure = await run({ claude: { confidence: 70, gin: HEDGEROW } }, [{ op: 'label', image: IMAGE }]);
  expect(unsure.out[0].json.shared).toBe(false); expect(unsure.tables.gin_shared).toEqual([]);
  const thin = await run({ claude: { confidence: 95, gin: { ...HEDGEROW, distillery: '', botanicals: ['Juniper'] } } }, [{ op: 'label', image: IMAGE }]);
  expect(thin.out[0].json.shared).toBe(false);
  const known = await run({ claude: { matchId: 'roku', confidence: 96, barcode: '4901777300446', gin: { name: 'Roku' } } }, [{ op: 'label', image: IMAGE }]);
  expect(known.out[0].json).toMatchObject({ known: true, shared: false, gin: { id: 'roku' } });
  expect(known.tables.gin_shared).toEqual([]);
  // A known gin's barcode is still tied to it, so the next person's scan finds it.
  expect(known.tables.gin_barcodes).toEqual([expect.objectContaining({ code: '4901777300446', gin_id: 'roku' })]);
  // A name typed in search is never shared, however sure.
  const typed = await run({ claude: { confidence: 99, gin: HEDGEROW } }, [{ op: 'search', query: 'hedgerow' }]);
  expect(typed.tables.gin_shared).toEqual([]);
});

test('a second scan of a shared gin counts it rather than adding another', async () => {
  const shared = [{ id: 'x-hedgerow-dry', name: 'Hedgerow Dry', style: 'Contemporary', profile: HEDGEROW.profile, serve: HEDGEROW.serve, scans: 1, status: 'live' }];
  const { out, tables } = await run({ claude: { confidence: 90, gin: HEDGEROW }, shared }, [{ op: 'label', image: IMAGE }]);
  expect(out[0].json).toMatchObject({ known: true, gin: { id: 'x-hedgerow-dry' } });
  expect(tables.gin_shared.length).toBe(1);
});

test('a barcode: a shared one answers with no reading; an unknown one goes Open Food Facts, then Claude, then shared', async () => {
  const hit = await run({ claude: {}, barcodes: [{ code: '4901777300446', gin_id: 'roku' }] }, [{ op: 'barcode', code: '4901777300446' }]);
  expect(hit.out[0].json).toMatchObject({ known: true, gin: { id: 'roku' } }); expect(hit.sent).toEqual([]);
  const fresh = await run({ claude: { confidence: 90, gin: HEDGEROW }, off: { brands: 'Local Distillery', product_name: 'Hedgerow Dry Gin', image_front_url: 'https://images.openfoodfacts.org/x.jpg' } }, [{ op: 'barcode', code: '5012345678900' }]);
  expect(fresh.out[0].json).toMatchObject({ shared: true, image: 'https://images.openfoodfacts.org/x.jpg', gin: { id: 'x-hedgerow-dry' } });
  expect(fresh.sent[0].messages[0].content).toContain('Local Distillery Hedgerow Dry Gin');
  expect(fresh.tables.gin_barcodes[0]).toMatchObject({ code: '5012345678900', gin_id: 'x-hedgerow-dry' });
  const none = await run({ claude: {} }, [{ op: 'barcode', code: '0000000000000' }]);
  expect(none.out[0].json.gin).toBeNull();
});

test('without the database the reading still works and nothing is shared; bad input is refused', async () => {
  const { out } = await run({ claude: { confidence: 95, gin: HEDGEROW }, db: false }, [{ op: 'label', image: IMAGE }, { op: 'label', image: 'javascript:alert(1)' }, { op: 'barcode', code: '12ab' }, { op: 'nope' }]);
  expect(out[0].json).toMatchObject({ shared: false, gin: { name: 'Hedgerow Dry' } });
  expect(out[1].status).toBe(400); expect(out[2].status).toBe(400); expect(out[3].status).toBe(400);
});

test('/claude refuses Ginterest\'s purposes: they run only inside /gin-api', async () => {
  const worker = await loadWorker();
  const r = await worker.fetch(new Request('https://vinterest.pages.dev/claude', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://vinterest.pages.dev' }, body: JSON.stringify({ purpose: 'gin_label', messages: [{ role: 'user', content: 'anything' }] }) }), { ANTHROPIC_API_KEY: 'k' }, { waitUntil() {} });
  expect(r.status).toBe(400);
});

test('gintrest.com and ginterest.app are Ginterest: the root of each is the website, the app is at /gin/, www goes to the bare domain, and the API takes their origin', async () => {
  const asked = [], worker = await loadWorker(), env = { ASSETS: { fetch: async (r) => { asked.push(new URL(r.url).pathname); return new Response('ok'); } }, ANTHROPIC_API_KEY: 'k' };
  for (const host of ['gintrest.com', 'ginterest.app']) {
    const root = await worker.fetch(new Request(`https://${host}/`), env, { waitUntil() {} });
    expect(root.status).toBe(200); expect(asked.pop()).toBe('/ginterest/'); // the website, served in place
    const app = await worker.fetch(new Request(`https://${host}/gin/`), env, { waitUntil() {} }); expect(app.status).toBe(200); expect(asked.pop()).toBe('/gin/'); // the app, where it was
    // Once GIN_SITE_HOST names the website's domain, the other domain's root goes there; the app's own path doesn't.
    const sited = await worker.fetch(new Request(`https://${host}/`), { ...env, GIN_SITE_HOST: 'ginterest.app' }, { waitUntil() {} });
    if (host === 'gintrest.com') { expect(sited.status).toBe(302); expect(sited.headers.get('location')).toBe('https://ginterest.app/'); } else expect(sited.status).toBe(200);
    asked.length = 0;
    const www = await worker.fetch(new Request(`https://www.${host}/gin/?a=1`), env, { waitUntil() {} });
    expect(www.status).toBe(301); expect(www.headers.get('location')).toBe(`https://${host}/gin/?a=1`);
    const api = await worker.fetch(new Request(`https://${host}/gin-api`, { method: 'POST', headers: { origin: `https://${host}`, 'content-type': 'application/json' }, body: JSON.stringify({ op: 'nope' }) }), env, { waitUntil() {} });
    expect(api.status).toBe(400); // past the origin check (a refused origin is 403)
  }
});

test('a shelf photo: each gin read is matched or cleaned, a confident new one is shared, an unsure or repeated one is dropped', async () => {
  const claude = { unread: 1, items: [{ matchId: 'roku', confidence: 93, gin: { name: 'Roku' } }, { matchId: 'roku', confidence: 90, gin: { name: 'Roku' } }, { matchId: null, confidence: 91, gin: HEDGEROW }, { matchId: null, confidence: 20, gin: { ...HEDGEROW, name: 'Blurry Gin' } }] };
  const { out, tables, sent } = await run({ claude }, [{ op: 'shelf', image: IMAGE }]);
  expect(out[0].json.items.map((i) => [i.gin.id, i.known, i.shared])).toEqual([['roku', true, false], ['x-hedgerow-dry', false, true]]);
  expect(out[0].json.unread).toBe(1);
  expect(tables.gin_shared.map((g) => g.id)).toEqual(['x-hedgerow-dry']); expect(tables.gin_barcodes).toEqual([]);
  expect(sent[0].messages[0].content[1].text).toContain('whose label you can actually read');
});

test('reviewing shared gins is the team\'s alone: it lists hidden ones too, and hiding one takes it out of everyone\'s catalogue', async () => {
  const row = (id, name, status = 'live') => ({ id, name, distillery: 'D', style: 'Contemporary', profile: HEDGEROW.profile, serve: HEDGEROW.serve, confidence: 90, scans: 2, status, first_seen: '2026-12-22T10:00:00Z' });
  const shared = [row('x-hedgerow-dry', 'Hedgerow Dry'), row('x-joke-gin', 'Joke Gin', 'hidden')], barcodes = [{ code: '5012345678900', gin_id: 'x-hedgerow-dry' }], users = { Carey: 'grape-press-1' };
  // Without a sign-in, or with a wrong one, nothing; with no team sign-ins configured, it isn't there at all.
  expect((await run({ claude: {}, shared, users }, [{ op: 'review' }])).out[0].status).toBe(401);
  expect((await run({ claude: {}, shared, users, auth: 'carey:wrong' }, [{ op: 'review_set', id: 'x-hedgerow-dry', status: 'hidden' }])).out[0].status).toBe(401);
  expect((await run({ claude: {}, shared, auth: 'carey:grape-press-1' }, [{ op: 'review' }])).out[0].status).toBe(404);
  const { out, tables } = await run({ claude: {}, shared, barcodes, users, auth: 'carey:grape-press-1' }, [{ op: 'review' }, { op: 'review_set', id: 'x-hedgerow-dry', status: 'hidden' }, { op: 'catalogue' }, { op: 'review_set', id: 'hendricks', status: 'hidden' }, { op: 'review_set', id: 'x-joke-gin', status: 'live' }, { op: 'catalogue' }]);
  expect(out[0].json.gins.map((g) => [g.id, g.status, g.barcodes])).toEqual([['x-hedgerow-dry', 'live', ['5012345678900']], ['x-joke-gin', 'hidden', []]]);
  expect(out[1].json).toMatchObject({ ok: true, status: 'hidden', by: 'carey' });
  expect(out[2].json.gins).toEqual([]); // hidden: gone from everyone's catalogue, still in the table
  expect(tables.gin_shared.length).toBe(2);
  expect(out[3].status).toBe(400); // a shipped catalogue gin isn't a shared one
  expect(out[5].json.gins.map((g) => g.id)).toEqual(['x-joke-gin']);
});

test('a reading carries how the bottle looks, cleaned to what the app can draw, and it is shared with the gin', async () => {
  const bottle = { shape: 'apothecary', glass: '#1C1A18', label: '#ECE3CF', cap: '#2a2522', ink: '#1c1a18', liquid: null, extra: 'x' };
  const { out, tables, sent } = await run({ claude: { confidence: 92, gin: { ...HEDGEROW, bottle } } }, [{ op: 'label', image: IMAGE }]);
  expect(out[0].json.gin.bottle).toEqual({ v: 2, shape: 'apothecary', glass: '#1c1a18', label: '#ece3cf', cap: '#2a2522', ink: '#1c1a18' });
  expect(tables.gin_shared[0].bottle).toEqual(out[0].json.gin.bottle);
  expect(sent[0].messages[0].content[1].text).toContain("how this gin's own bottle looks");
  // A shape the app can't draw, or a colour that isn't one, is no bottle at all: the plain one is drawn.
  for (const bad of [{ ...bottle, shape: 'pyramid' }, { ...bottle, glass: 'url(javascript:1)' }, 'round', null]) {
    const r = await run({ claude: { confidence: 92, gin: { ...HEDGEROW, bottle: bad } } }, [{ op: 'label', image: IMAGE }]);
    expect(r.out[0].json.gin.bottle).toBeNull();
  }
});

test('op bottle: a named gin\'s bottle from what Claude knows, kept on a shared gin that had none; unknown is null', async () => {
  const bottle = { v: 2, shape: 'tall', glass: '#2a63c4', label: '#dfe9fb', cap: '#9fb6d9', ink: '#123a7a', finish: 'tinted', labelShape: 'oval', stopper: 'cork', tall: 5, wide: 2 };
  const shared = [{ id: 'x-hedgerow-dry', name: 'Hedgerow Dry', style: 'Contemporary', profile: HEDGEROW.profile, serve: HEDGEROW.serve, scans: 1, status: 'live', bottle: null }];
  const { out, tables, sent } = await run({ claude: { known: true, bottle }, shared }, [{ op: 'bottle', name: 'Hedgerow Dry', distillery: 'Local Distillery' }]);
  expect(out[0].json.bottle).toEqual(bottle);
  expect(tables.gin_shared[0].bottle).toEqual(bottle);
  expect(sent[0].messages[0].content).toContain('Hedgerow Dry, by Local Distillery');
  expect(sent[0].max_tokens).toBeLessThanOrEqual(1200);
  const unknown = await run({ claude: { known: false, bottle }, shared }, [{ op: 'bottle', name: 'Hedgerow Dry' }, { op: 'bottle', name: '' }]);
  expect(unknown.out[0].json.bottle).toBeNull(); expect(unknown.out[1].status).toBe(400);
});

test('a bottle sketch looks at a product photo found by the name, and keeps the bottle\'s own details', async () => {
  const bottle = { shape: 'squat', glass: '#101010', label: '#d9c9a0', cap: '#101010', ink: '#101010', finish: 'opaque', labelShape: 'diamond', accent: '#b08d3c', stopper: 'cork', tall: 2, wide: 5, neck: 1, shoulders: 'round', nonsense: 9, neckband: 'x' };
  const offSearch = [{ brands: 'Other', product_name: 'Tonic water', image_front_url: 'https://images.openfoodfacts.org/a.jpg' }, { brands: 'Local Distillery', product_name: 'Hedgerow Dry Gin', image_front_url: 'https://images.openfoodfacts.org/b.jpg' }];
  const { out, sent } = await run({ claude: { known: true, bottle }, offSearch }, [{ op: 'bottle', name: 'Hedgerow Dry' }]);
  const content = sent[0].messages[0].content;
  expect(content[0]).toMatchObject({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg' } });
  expect(content[1].text).toContain('A product photo found by searching');
  expect(out[0].json.bottle).toEqual({ v: 2, shape: 'squat', glass: '#101010', label: '#d9c9a0', cap: '#101010', ink: '#101010', accent: '#b08d3c', finish: 'opaque', shoulders: 'round', labelShape: 'diamond', stopper: 'cork', tall: 2, wide: 5, neck: 1 });
  // No product by that name: Claude answers from what it knows, with no picture.
  const none = await run({ claude: { known: true, bottle }, offSearch: [offSearch[0]] }, [{ op: 'bottle', name: 'Hedgerow Dry' }]);
  expect(typeof none.sent[0].messages[0].content).toBe('string');
});

test('review_edit corrects a shared gin for everyone and keeps its id; review_redraw sketches its bottle again', async () => {
  const users = { carey: 'pw' }, shared = [{ id: 'x-hedgerow-dry', name: 'Hedgerow Dry', style: 'Contemporary', profile: HEDGEROW.profile, serve: HEDGEROW.serve, scans: 1, status: 'live', bottle: null }];
  const gin = { ...HEDGEROW, name: 'Hedgerow Dry Gin', country: 'Wales', abv: 43, profile: { ...HEDGEROW.profile, fruit: 99 }, style: 'Nonsense' };
  const bottle = { shape: 'tall', glass: '#2a63c4', label: '#dfe9fb', cap: '#9fb6d9', ink: '#123a7a' };
  const { out, tables } = await run({ claude: { known: true, bottle }, shared, users, auth: 'carey:pw' }, [{ op: 'review_edit', id: 'x-hedgerow-dry', gin }, { op: 'review_redraw', id: 'x-hedgerow-dry' }, { op: 'review_edit', id: 'x-hedgerow-dry', gin: { name: '' } }, { op: 'catalogue' }]);
  expect(out[0].json).toMatchObject({ ok: true, id: 'x-hedgerow-dry', name: 'Hedgerow Dry Gin', country: 'Wales' });
  expect(tables.gin_shared[0]).toMatchObject({ id: 'x-hedgerow-dry', name: 'Hedgerow Dry Gin', abv: 43, style: 'Contemporary' });
  // Cleaned like any reading: capped at 10, and (sent on the old eight flavours, with blackberry in it) its fruit is berry.
  expect(tables.gin_shared[0].profile.berry).toBe(10); expect(tables.gin_shared[0].profile.fruit).toBe(2);
  expect(out[1].json.bottle).toMatchObject({ v: 2, shape: 'tall' }); expect(tables.gin_shared[0].bottle.shape).toBe('tall');
  expect(out[2].status).toBe(400);
  expect(out[3].json.gins[0]).toMatchObject({ id: 'x-hedgerow-dry', name: 'Hedgerow Dry Gin' });
  // Not for anyone signed out.
  const anon = await run({ claude: {}, shared: [{ id: 'x-hedgerow-dry', name: 'Hedgerow Dry', status: 'live' }], users }, [{ op: 'review_edit', id: 'x-hedgerow-dry', gin }]);
  expect(anon.out[0].status).toBe(401); expect(anon.tables.gin_shared[0].name).toBe('Hedgerow Dry');
});

test('confirm: keeping a new gin a scan read shares it whatever the confidence, with what added it; only a signed reading is taken', async () => {
  // An unsure reading isn't shared by itself, but comes with a ticket.
  const first = await run({ claude: { matchId: null, confidence: 55, gin: HEDGEROW } }, [{ op: 'label', image: IMAGE }]);
  const read = first.out[0].json;
  expect(read).toMatchObject({ shared: false, known: false }); expect(typeof read.ticket).toBe('string'); expect(first.tables.gin_shared).toEqual([]);
  const body = { op: 'confirm', source: 'label', confidence: read.confidence, gin: read.gin, ticket: read.ticket };
  const { out, tables } = await run({ claude: {} }, [body, { ...body, gin: { ...read.gin, name: 'Made Up Gin' } }, { ...body, confidence: 99 }, { ...body, ticket: 'x' }, { op: 'catalogue' }]);
  expect(out[0].json).toEqual({ shared: true });
  expect(tables.gin_shared).toHaveLength(1);
  expect(tables.gin_shared[0]).toMatchObject({ id: 'x-hedgerow-dry', source: 'label', how: 'confirmed', confirms: 1, confidence: 55, added_by: null });
  for (const n of [1, 2, 3]) expect(out[n].status).toBe(403); // a changed gin, a changed confidence, no ticket
  expect(out[4].json.gins.map((g) => g.id)).toEqual(['x-hedgerow-dry']);
  expect(out[4].json.gins[0].added_by).toBeUndefined(); // who added it never leaves the review screen
  // A confident reading is still shared at once, marked automatic, with no ticket to confirm.
  const auto = await run({ claude: { matchId: null, confidence: 92, gin: HEDGEROW } }, [{ op: 'shelf', image: IMAGE }]);
  expect(auto.tables.gin_shared).toEqual([]); // (the shelf op reads `items`)
  const auto2 = await run({ claude: { items: [{ matchId: null, confidence: 92, gin: HEDGEROW }, { matchId: null, confidence: 50, gin: { ...HEDGEROW, name: 'Bramble Lane' } }], unread: 0 } }, [{ op: 'shelf', image: IMAGE }]);
  expect(auto2.tables.gin_shared[0]).toMatchObject({ source: 'shelf', how: 'auto', confirms: 0 });
  expect(auto2.out[0].json.items[0].ticket).toBeUndefined(); expect(typeof auto2.out[0].json.items[1].ticket).toBe('string');
});

test('a typed search is never shared by itself, but is once the drinker keeps it', async () => {
  const first = await run({ claude: { matchId: null, confidence: 95, gin: HEDGEROW } }, [{ op: 'search', query: 'hedgerow dry' }]);
  const read = first.out[0].json;
  expect(first.tables.gin_shared).toEqual([]); expect(typeof read.ticket).toBe('string');
  const { out, tables } = await run({ claude: {} }, [{ op: 'confirm', source: 'search', confidence: read.confidence, gin: read.gin, ticket: read.ticket }, { op: 'confirm', source: 'label', confidence: read.confidence, gin: read.gin, ticket: read.ticket }]);
  expect(out[0].json).toEqual({ shared: true }); expect(out[1].status).toBe(403);
  expect(tables.gin_shared[0]).toMatchObject({ id: 'x-hedgerow-dry', source: 'search', how: 'confirmed' });
});

test('config: the stores\' RevenueCat keys and links come from variables, and nothing is on sale without them', async () => {
  const worker = await loadWorker(), ask = async (env) => (await worker.fetch(new Request('https://gintrest.com/gin-api', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://gintrest.com' }, body: JSON.stringify({ op: 'config' }) }), { ANTHROPIC_API_KEY: 'k', ...env }, { waitUntil() {} })).json();
  expect(await ask({})).toEqual({ billing: null, selling: false, stores: { ios: null, android: null }, caps: null, supabase: null });
  expect(await ask({ GIN_REVENUECAT_IOS_KEY: 'appl_x', GIN_APP_STORE_URL: 'https://apps.apple.com/app/id1', GIN_PLAY_URL: 'https://evil.example/x' }))
    .toEqual({ billing: { ios: 'appl_x', android: null }, selling: true, stores: { ios: 'https://apps.apple.com/app/id1', android: null }, caps: null, supabase: null });
  // The phone app's page has no Origin the Worker knows by name; Capacitor's are allowed.
  const r = await worker.fetch(new Request('https://gintrest.com/gin-api', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'capacitor://localhost' }, body: JSON.stringify({ op: 'config' }) }), { ANTHROPIC_API_KEY: 'k' }, { waitUntil() {} });
  expect(r.status).toBe(200);
});

test('the phone app: its own id, the camera wording, a start page that finds its files, and both store workflows', async () => {
  const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url'), ROOT = path.join(__dirname, '..');
  const conf = JSON.parse(fs.readFileSync(path.join(ROOT, 'gin/native/capacitor.config.json'), 'utf8')), main = JSON.parse(fs.readFileSync(path.join(ROOT, 'capacitor.config.json'), 'utf8'));
  expect(conf.appId).toBe('app.ginterest'); expect(conf.appId).not.toBe(main.appId); expect(conf.appName).toBe('Ginterest');
  expect(conf.vinterestNative.ios.infoPlist.NSCameraUsageDescription).toMatch(/gin/);
  expect(conf.plugins).toContain('@revenuecat/purchases-capacitor');
  const { ginStartPage } = await import(pathToFileURL(path.join(ROOT, 'scripts/native-config.mjs')).href);
  const page = ginStartPage(fs.readFileSync(path.join(ROOT, 'gin/index.html'), 'utf8'));
  expect(page).toContain('src="/gin/gin.js'); expect(page).toContain('href="/gin/gin.css'); expect(page).not.toContain('rel="manifest"');
  for (const f of ['ios/AppIcon-1024.png', 'ios/splash-2732.png', 'android/ic_launcher-xxxhdpi.png', 'android/ic_launcher_foreground-mdpi.png', 'android/splash-land-hdpi.png', 'android/play-icon-512.png'])
    expect(fs.existsSync(path.join(ROOT, 'gin/native', f)), f).toBe(true);
  // The App Store refuses an icon with an alpha channel: colour type 2 is plain RGB.
  expect(fs.readFileSync(path.join(ROOT, 'gin/native/ios/AppIcon-1024.png'))[25]).toBe(2);
  const tf = fs.readFileSync(path.join(ROOT, '.github/workflows/gin-testflight.yml'), 'utf8'), play = fs.readFileSync(path.join(ROOT, '.github/workflows/gin-play.yml'), 'utf8');
  expect(tf).toContain('native.mjs ios --gin'); expect(tf).toContain('APP_BUNDLE_ID: app.ginterest'); expect(tf).not.toMatch(/push:|pull_request:/);
  expect(play).toContain('native.mjs android --gin'); expect(play).toContain('PLAY_PACKAGE: app.ginterest'); expect(play).not.toMatch(/push:|pull_request:/);
});

test('each function reads on its own model: its variable, else GIN_MODEL, else the wine app\'s', async () => {
  const ops = [{ op: 'label', image: IMAGE }, { op: 'shelf', image: IMAGE }, { op: 'menu', image: IMAGE }, { op: 'search', q: 'hedgerow' }, { op: 'bottle', name: 'Hedgerow Dry' }];
  const claude = { matchId: 'hendricks', confidence: 95, items: [] }; // an answer every function can take
  const models = async (vars) => (await run({ claude, vars }, ops)).sent.map((q) => q.model);
  // With no variable: the built-in mix, the quick model everywhere but the shelf and the menu.
  const builtIn = await models({});
  expect(builtIn.slice(0, 3)).toEqual(['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-sonnet-5-5']); expect(builtIn.length).toBeGreaterThanOrEqual(4); expect(builtIn.slice(3).every((m) => m === 'claude-haiku-5-5')).toBe(true); // a label quick, a shelf and a menu on the stronger one
  expect(new Set(await models({ GIN_MODEL: 'claude-haiku-5-5' }))).toEqual(new Set(['claude-haiku-5-5']));
  const mixed = await models({ GIN_MODEL: 'claude-haiku-5-5', GIN_SHELF_MODEL: 'claude-sonnet-5-5', CLAUDE_MODEL: 'claude-opus-5-5' });
  expect(mixed[0]).toBe('claude-haiku-5-5'); expect(mixed[1]).toBe('claude-sonnet-5-5'); expect(mixed.slice(2).every((m) => m === 'claude-haiku-5-5')).toBe(true);
  // Haiku reads without thinking, which would be billed as output.
  const { sent } = await run({ claude, vars: { GIN_LABEL_MODEL: 'claude-haiku-5-5' } }, [ops[0]]);
  expect(sent[0].thinking).toEqual({ type: 'disabled' });
});

test('a label the first model is unsure of, or a gin nobody has catalogued, gets a second look from the backup model', async () => {
  const vars = { GIN_LABEL_MODEL: 'claude-haiku-5-5', GIN_LABEL_BACKUP_MODEL: 'claude-sonnet-5-5' }, label = [{ op: 'label', image: IMAGE }];
  // Sure of a gin in the catalogue: one reading, on the first model.
  let r = await run({ claude: { matchId: 'hendricks', confidence: 95 }, vars }, label);
  expect(r.sent.map((q) => q.model)).toEqual(['claude-haiku-5-5']); expect(r.out[0].json).toMatchObject({ known: true, by: 'first' });
  // Unsure: the backup reads the same photo and prompt, and its answer is the one that counts.
  r = await run({ claude: (q) => (/haiku/.test(q.model) ? { matchId: 'hendricks', confidence: 60 } : { matchId: 'tanqueray', confidence: 93 }), vars }, label);
  expect(r.sent.map((q) => q.model)).toEqual(['claude-haiku-5-5', 'claude-sonnet-5-5']);
  expect(r.sent[1].messages).toEqual(r.sent[0].messages);
  expect(r.out[0].json).toMatchObject({ known: true, confidence: 93, by: 'backup', gin: { id: 'tanqueray' } });
  // A new gin, however sure: the profile that is shared with everyone is the backup's.
  r = await run({ claude: (q) => ({ matchId: null, confidence: 96, gin: { ...HEDGEROW, note: /haiku/.test(q.model) ? 'First.' : 'Second.' } }), vars }, label);
  expect(r.sent.length).toBe(2); expect(r.out[0].json).toMatchObject({ shared: true, by: 'backup' }); expect(r.tables.gin_shared[0].note).toBe('Second.');
  // The threshold is a variable; the backup failing leaves the first reading standing.
  r = await run({ claude: { matchId: 'hendricks', confidence: 88 }, vars: { ...vars, GIN_LABEL_BACKUP_BELOW: '90' } }, label);
  expect(r.sent.length).toBe(2);
  r = await run({ claude: (q) => (/haiku/.test(q.model) ? { matchId: 'hendricks', confidence: 50 } : null), vars }, label);
  expect(r.out[0].status).toBe(200); expect(r.out[0].json).toMatchObject({ confidence: 50, by: 'first_backup_failed', gin: { id: 'hendricks' } });
  // With no variables at all the built-in pair does the same; "off" turns the second look off; GIN_MODEL alone means one model.
  r = await run({ claude: (q) => (/haiku/.test(q.model) ? { matchId: 'hendricks', confidence: 60 } : { matchId: 'tanqueray', confidence: 93 }) }, label);
  expect(r.sent.map((q) => q.model)).toEqual(['claude-haiku-5-5', 'claude-sonnet-5-5']);
  r = await run({ claude: { matchId: 'hendricks', confidence: 40 }, vars: { GIN_LABEL_BACKUP_MODEL: 'off' } }, label);
  expect(r.sent.length).toBe(1);
  r = await run({ claude: { matchId: 'hendricks', confidence: 40 }, vars: { GIN_MODEL: 'claude-sonnet-4-6' } }, label);
  expect(r.sent.map((q) => q.model)).toEqual(['claude-sonnet-4-6']);
  // The backup being the same model as the first: never a second reading.
  r = await run({ claude: { matchId: 'hendricks', confidence: 40 }, vars: { GIN_MODEL: 'claude-sonnet-5-5', GIN_LABEL_BACKUP_MODEL: 'claude-sonnet-5-5' } }, label);
  expect(r.sent.length).toBe(1);
});

test('a flavoured or named edition of a catalogued brand is its own gin, never the standard one', async () => {
  const label = [{ op: 'label', image: IMAGE }], base = 'Drumshanbo Gunpowder Irish Gin', vars = { GIN_LABEL_BACKUP_MODEL: 'off' };
  // The first model matched the brand and named the edition: the match is dropped and the gin is new, with the edition in its name.
  let r = await run({ claude: { edition: 'Sardinian Citrus', matchId: 'drumshanbo', confidence: 96, gin: { ...HEDGEROW, name: base } }, vars }, label);
  expect(r.out[0].json).toMatchObject({ known: false, gin: { id: 'x-drumshanbo-gunpowder-irish-gin-sardinian-citrus', name: base + ' Sardinian Citrus' } });
  // The same when the model gave no id but the standard gin's name.
  r = await run({ claude: { edition: 'with Brazilian Pineapple', matchId: null, confidence: 96, gin: { ...HEDGEROW, name: base } }, vars }, label);
  expect(r.out[0].json).toMatchObject({ known: false, gin: { name: base + ' with Brazilian Pineapple' } });
  // A name that already says the edition is left as it is.
  r = await run({ claude: { edition: 'Sardinian Citrus', matchId: 'drumshanbo', confidence: 96, gin: { ...HEDGEROW, name: 'Drumshanbo Gunpowder Irish Gin Sardinian Citrus' } }, vars }, label);
  expect(r.out[0].json.gin.name).toBe('Drumshanbo Gunpowder Irish Gin Sardinian Citrus');
  // No edition, or one that says nothing new ("London Dry Gin", words the name has): the match stands.
  for (const edition of [null, '', 'London Dry Gin', 'Gunpowder Irish Gin', 'Original'])
    expect((await run({ claude: { edition, matchId: 'drumshanbo', confidence: 96, gin: { ...HEDGEROW, name: base } }, vars }, label)).out[0].json).toMatchObject({ known: true, gin: { id: 'drumshanbo' } });
  // An edition already shared is found, not added twice.
  const citrus = { ...HEDGEROW, id: 'x-drumshanbo-gunpowder-irish-gin-sardinian-citrus', name: base + ' Sardinian Citrus', status: 'live', scans: 1 };
  r = await run({ claude: { edition: 'Sardinian Citrus', matchId: 'drumshanbo', confidence: 96, gin: { ...HEDGEROW, name: base } }, shared: [citrus], vars }, label);
  expect(r.out[0].json).toMatchObject({ known: true, gin: { id: citrus.id } });
  // With the backup on, an edition is a new gin, so the stronger model reads it too.
  r = await run({ claude: { edition: 'Sardinian Citrus', matchId: 'drumshanbo', confidence: 96, gin: { ...HEDGEROW, name: base } }, vars: { GIN_LABEL_MODEL: 'claude-haiku-5-5', GIN_LABEL_BACKUP_MODEL: 'claude-sonnet-5-5' } }, label);
  expect(r.sent.map((q) => q.model)).toEqual(['claude-haiku-5-5', 'claude-sonnet-5-5']);
  // A shelf: the two editions and the standard gin are three gins.
  r = await run({ claude: { items: [{ edition: null, matchId: 'drumshanbo', confidence: 95, gin: { ...HEDGEROW, name: base } }, { edition: 'Sardinian Citrus', matchId: 'drumshanbo', confidence: 95, gin: { ...HEDGEROW, name: base } }, { edition: 'Brazilian Pineapple', matchId: 'drumshanbo', confidence: 95, gin: { ...HEDGEROW, name: base } }], unread: 0 } }, [{ op: 'shelf', image: IMAGE }]);
  expect(r.out[0].json.items.map((i) => i.gin.name)).toEqual([base, base + ' Sardinian Citrus', base + ' Brazilian Pineapple']);
  // The prompt asks for the edition.
  expect(r.sent[0].messages[0].content[1].text).toContain('"edition"');
});

test('an answer that can\'t be read is asked again, then given to the backup model, and an error keeps its message', async () => {
  const label = [{ op: 'label', image: IMAGE }], good = { matchId: 'hendricks', confidence: 95 };
  // Broken JSON once: the same model is asked again and the drinker never knows.
  let r = await run({ claude: (q, n) => (n === 1 ? '{"matchId": "hendricks", "confidence": 9' : good) }, label);
  expect(r.out[0].json).toMatchObject({ known: true, by: 'first', gin: { id: 'hendricks' } }); expect(r.sent.map((q) => q.model)).toEqual(['claude-haiku-5-5', 'claude-haiku-5-5']);
  // Broken twice, or Anthropic failing twice: the backup model reads it.
  r = await run({ claude: (q) => (/haiku/.test(q.model) ? 'not json at all' : good) }, label);
  expect(r.out[0].json).toMatchObject({ known: true, by: 'backup_first_failed' }); expect(r.sent.map((q) => q.model)).toEqual(['claude-haiku-5-5', 'claude-haiku-5-5', 'claude-sonnet-5-5']);
  r = await run({ claude: (q) => (/haiku/.test(q.model) ? null : good) }, label);
  expect(r.out[0].json).toMatchObject({ known: true, by: 'backup_first_failed' });
  // Nothing readable from anyone: an error the app can show, not a 502 (Cloudflare would replace its body).
  r = await run({ claude: 'nope' }, label);
  expect(r.out[0].status).toBe(503); expect(r.out[0].json.error).toMatch(/Couldn't read the answer/);
  // A shelf has no backup: one more try, then the error.
  r = await run({ claude: (q, n) => (n === 1 ? 'nope' : { items: [], unread: 0 }) }, [{ op: 'shelf', image: IMAGE }]);
  expect(r.out[0].status).toBe(200); expect(r.sent.length).toBe(2);
});

test('readings are counted and capped by plan: light and heavy apart, by account, device or address', async () => {
  const good = { matchId: 'hendricks', confidence: 95, items: [] }, D = 'device-0123456789abcdef', label = { op: 'label', image: IMAGE, device: D }, shelf = { op: 'shelf', image: IMAGE, device: D };
  const used = (who, grp, n, more = {}) => Array.from({ length: n }, () => ({ who, grp, kind: grp === 'heavy' ? 'shelf' : 'label', ip: 'other', ...more }));
  // A reading is a row: who, the plan, the kind, the model, how sure. The answer says where the drinker stands.
  let r = await run({ claude: good }, [label, shelf]);
  expect(r.tables.gin_reads).toEqual([expect.objectContaining({ who: 'd:' + D, plan: 'free', kind: 'label', grp: 'light', model: 'claude-haiku-5-5', by: 'first', confidence: 95, known: true }), expect.objectContaining({ kind: 'shelf', grp: 'heavy', model: 'claude-sonnet-5-5' })]);
  expect(r.out[0].json.usage).toMatchObject({ plan: 'free', group: 'light', used: 1, cap: 10 }); expect(r.out[0].json.usage.resets).toMatch(/^\d{4}-\d\d-01$/);
  expect(r.out[1].json.usage).toMatchObject({ group: 'heavy', used: 1, cap: 3 });
  expect(r.tables.gin_reads[0].ip).toMatch(/^[0-9a-f]{32}$/);
  // The free plan's tenth light reading is its last; heavy ones are counted apart.
  r = await run({ claude: good, reads: used('d:' + D, 'light', 10) }, [label, { op: 'search', query: 'hedgerow', device: D }, shelf]);
  expect(r.out[0].status).toBe(429); expect(r.out[0].json).toMatchObject({ code: 'cap_reached', plan: 'free', group: 'light', cap: 10 }); expect(r.out[0].json.error).toMatch(/this month's 10 free scans.*150 a month/);
  expect(r.out[1].status).toBe(429); expect(r.out[2].status).toBe(200);
  expect(r.sent.length).toBe(1); // only the shelf reached Claude
  // Last month's don't count.
  r = await run({ claude: good, reads: used('d:' + D, 'light', 10, { at: '2020-01-05T00:00:00.000Z' }) }, [label]);
  expect(r.out[0].status).toBe(200);
  // Unlocked: 150 and 20, with its own words.
  r = await run({ claude: good, reads: [...used('d:' + D, 'light', 149), ...used('d:' + D, 'heavy', 20)] }, [{ ...label, unlocked: true }, { ...shelf, unlocked: true }, { ...label, unlocked: true }]);
  expect(r.out.map((o) => o.status)).toEqual([200, 429, 429]); expect(r.out[1].json.error).toMatch(/20 shelf and menu scans, a fair-use limit/); expect(r.tables.gin_reads.at(-1).plan).toBe('unlocked');
  // Another device has its own month, but someone on the free plan is held to three times the cap per address.
  r = await run({ claude: good, reads: used('d:' + D, 'light', 10) }, [{ ...label, device: 'device-ffffffffffffffff' }]);
  expect(r.out[0].status).toBe(200);
  const first = await run({ claude: good, ips: ['9.9.9.9'] }, [label]), ip = first.tables.gin_reads[0].ip;
  r = await run({ claude: good, ips: ['9.9.9.9'], reads: used('d:someone-else-000000', 'light', 30, { ip }) }, [{ ...label, device: 'device-ffffffffffffffff' }, { ...label, device: 'device-ffffffffffffffff', unlocked: true }]);
  expect(r.out.map((o) => o.status)).toEqual([429, 200]);
  // Signed in, the account is who; no device id, the address is.
  r = await run({ claude: good, accounts: { tok: '11111111-2222-3333-4444-555555555555' } }, [{ ...label, token: 'tok' }, { ...label, token: 'bad' }, { op: 'label', image: IMAGE }]);
  expect(r.tables.gin_reads.map((x) => x.who.slice(0, 2))).toEqual(['u:', 'd:', 'i:']); expect(r.tables.gin_reads[0].who).toBe('u:11111111-2222-3333-4444-555555555555');
  // The caps are variables; GIN_CAPS=off counts and never refuses; without the database nothing is counted or refused.
  r = await run({ claude: good, vars: { GIN_CAP_FREE_LIGHT: '2' }, reads: used('d:' + D, 'light', 2) }, [label, { op: 'config' }]);
  expect(r.out[0].status).toBe(429); expect(r.out[1].json.caps).toEqual({ free: { light: 2, heavy: 3 }, unlocked: { light: 150, heavy: 20 } });
  r = await run({ claude: good, vars: { GIN_CAPS: 'off' }, reads: used('d:' + D, 'light', 99) }, [label, { op: 'config' }]);
  expect(r.out[0].status).toBe(200); expect(r.out[0].json.usage).toBeUndefined(); expect(r.tables.gin_reads.length).toBe(100); expect(r.out[1].json.caps).toBe(null);
  r = await run({ claude: good, db: false }, [label]);
  expect(r.out[0].status).toBe(200);
});

test('what costs nothing is never counted, and "Delete everything" lets go of the counts', async () => {
  const D = 'device-0123456789abcdef', full = Array.from({ length: 10 }, () => ({ who: 'd:' + D, grp: 'light', kind: 'label', ip: 'x' }));
  // A barcode Ginterest knows, one nobody lists, the catalogue, a bottle sketch: answered at the cap, with no row.
  let r = await run({ claude: { shape: 'classic', glass: '#ffffff', label: '#ffffff', cap: '#000000', ink: '#000000' }, reads: full, barcodes: [{ code: '5012345678900', gin_id: 'hendricks' }] },
    [{ op: 'barcode', code: '5012345678900', device: D }, { op: 'barcode', code: '5099999999999', device: D }, { op: 'catalogue' }, { op: 'bottle', name: 'Hedgerow Dry', device: D }]);
  expect(r.out.map((o) => o.status)).toEqual([200, 200, 200, 200]); expect(r.out[0].json.gin.id).toBe('hendricks'); expect(r.tables.gin_reads.length).toBe(10);
  // A barcode that needs a reading is counted, and refused at the cap.
  r = await run({ claude: { matchId: 'hendricks', confidence: 90 }, off: { product_name: 'Gin', brands: 'Hendricks' } }, [{ op: 'barcode', code: '5099999999999', device: D }]);
  expect(r.tables.gin_reads).toEqual([expect.objectContaining({ kind: 'barcode', grp: 'light' })]);
  r = await run({ claude: { matchId: 'hendricks', confidence: 90 }, off: { product_name: 'Gin', brands: 'Hendricks' }, reads: full }, [{ op: 'barcode', code: '5099999999999', device: D }]);
  expect(r.out[0].status).toBe(429); expect(r.sent.length).toBe(0);
  // Forget: the rows stop being theirs, and nobody else's are touched.
  r = await run({ claude: {}, reads: [...full, { who: 'd:device-ffffffffffffffff', grp: 'light', kind: 'label' }] }, [{ op: 'forget', device: D }]);
  expect(r.out[0].json).toEqual({ ok: true }); expect(r.tables.gin_reads.filter((x) => x.who === 'gone').length).toBe(10); expect(r.tables.gin_reads.at(-1).who).toBe('d:device-ffffffffffffffff');
});

test('with RevenueCat\'s secret key the app\'s word on the unlock is checked', async () => {
  const D = 'device-0123456789abcdef', label = { op: 'label', image: IMAGE, device: D, unlocked: true }, good = { matchId: 'hendricks', confidence: 95 }, vars = { GIN_REVENUECAT_SECRET_KEY: 'sk' };
  const plan = async (opts, body) => (await run({ claude: good, vars, ...opts }, [body])).tables.gin_reads[0].plan;
  // Without the key the app is believed (and the unlocked caps still bound it).
  expect((await run({ claude: good }, [label])).tables.gin_reads[0].plan).toBe('unlocked');
  // With it: the app's RevenueCat id, or the account when signed in, must hold the entitlement.
  expect(await plan({ rc: ['$RCAnonymousID:abc123'] }, { ...label, rc: '$RCAnonymousID:abc123' })).toBe('unlocked');
  expect(await plan({ rc: [] }, { ...label, rc: '$RCAnonymousID:abc123' })).toBe('free');
  expect(await plan({ rc: [] }, label)).toBe('free'); // says unlocked, names nobody
  expect(await plan({ rc: ['11111111-2222-3333-4444-555555555555'], accounts: { tok: '11111111-2222-3333-4444-555555555555' } }, { ...label, token: 'tok', rc: 'someone-elses-id' })).toBe('unlocked');
  // RevenueCat being down is not the drinker's problem.
  expect(await plan({ rc: 'down' }, { ...label, rc: '$RCAnonymousID:zzz99999' })).toBe('unlocked');
  // Someone who never said unlocked is never asked about.
  const r = await run({ claude: good, vars, rc: [] }, [{ op: 'label', image: IMAGE, device: D }]);
  expect(r.sent.some((x) => x.rc)).toBe(false); expect(r.tables.gin_reads[0].plan).toBe('free');
});

test('a reading named a little differently from the catalogue ("… Gin", "The …") is that gin, not a new one', async () => {
  const label = [{ op: 'label', image: IMAGE }], vars = { GIN_LABEL_BACKUP_MODEL: 'off' };
  for (const name of ['Whitley Neill Rhubarb & Ginger Gin', 'whitley neill rhubarb and ginger', 'The Whitley Neill Rhubarb & Ginger Gin', 'Whitley Neill Distillery Rhubarb & Ginger Gin', 'Whitley Neill Co. Rhubarb and Ginger']) {
    const r = await run({ claude: { matchId: null, confidence: 92, gin: { ...HEDGEROW, name } }, vars }, label);
    expect(r.out[0].json).toMatchObject({ known: true, gin: { id: 'whitley-neill-rhubarb' } }); expect(r.tables.gin_shared).toEqual([]);
  }
  // A different gin of the brand is still its own.
  const r = await run({ claude: { matchId: null, confidence: 92, gin: { ...HEDGEROW, name: 'Whitley Neill Blood Orange Gin XYZ' } }, vars }, label);
  expect(r.out[0].json.known).toBe(false);
});

test('a reading\'s botanicals are kept with a capital first letter', async () => {
  const r = await run({ claude: { matchId: null, confidence: 93, gin: { ...HEDGEROW, botanicals: ['juniper', 'gunpowder tea', 'Sardinian citrus', ' '] } }, vars: { GIN_LABEL_BACKUP_MODEL: 'off' } }, [{ op: 'label', image: IMAGE }]);
  expect(r.out[0].json.gin.botanicals).toEqual(['Juniper', 'Gunpowder tea', 'Sardinian citrus']); expect(r.tables.gin_shared[0].botanicals).toEqual(['Juniper', 'Gunpowder tea', 'Sardinian citrus']);
});

test('a reading says where the gin is distilled: the town and its position are kept, checked, and filled in for a gin shared before', async () => {
  const label = [{ op: 'label', image: IMAGE }], vars = { GIN_LABEL_BACKUP_MODEL: 'off' }, town = { name: 'Drumshanbo,  County Leitrim', lat: 54.0512, lng: -8.0389 };
  // A new gin is shared with its place, rounded; the prompt asks for it.
  let r = await run({ claude: { matchId: null, confidence: 93, gin: { ...HEDGEROW, place: town } }, vars }, label);
  expect(r.out[0].json.gin.place).toEqual({ name: 'Drumshanbo, County Leitrim', lat: 54.05, lng: -8.04 }); expect(r.tables.gin_shared[0].place).toEqual({ name: 'Drumshanbo, County Leitrim', lat: 54.05, lng: -8.04 });
  expect(r.sent[0].messages[0].content[1].text).toContain('"place":{"name":string,"lat":number,"lng":number}|null');
  // A place that isn't one is no place: nothing invented, nothing at 0,0, nothing off the globe.
  for (const place of [null, 'Ireland', { name: 'Somewhere' }, { name: 'X', lat: 0, lng: 0 }, { name: 'Nowhere', lat: 123, lng: 10 }, { name: '', lat: 54, lng: -8 }])
    expect((await run({ claude: { matchId: null, confidence: 93, gin: { ...HEDGEROW, place } }, vars }, label)).out[0].json.gin.place).toBe(null);
  // A gin shared before places were asked for takes the place a later reading gives; one that has a place keeps it.
  const old = { ...HEDGEROW, id: 'x-hedgerow-dry', status: 'live', scans: 1 };
  r = await run({ claude: { matchId: old.id, confidence: 93, gin: { ...HEDGEROW, place: town } }, shared: [old], vars }, label);
  expect(r.out[0].json).toMatchObject({ known: true, gin: { place: { name: 'Drumshanbo, County Leitrim' } } }); expect(r.tables.gin_shared[0].place).toMatchObject({ lat: 54.05 });
  r = await run({ claude: { matchId: old.id, confidence: 93, gin: { ...HEDGEROW, place: town } }, shared: [{ ...old, place: { name: 'Kept', lat: 1, lng: 2 } }], vars }, label);
  expect(r.out[0].json.gin.place.name).toBe('Kept'); expect(r.tables.gin_shared[0].place.name).toBe('Kept');
  // The shipped catalogue's gins are never touched.
  r = await run({ claude: { matchId: 'hendricks', confidence: 95, gin: { ...HEDGEROW, place: town } }, vars }, label);
  expect(r.tables.gin_shared).toEqual([]);
});

test('ten flavours: a reading on the old eight is moved to them by what the gin is made of, and a shared gin takes a new reading\'s', async () => {
  const label = [{ op: 'label', image: IMAGE }], vars = { GIN_LABEL_BACKUP_MODEL: 'off' };
  const eight = (p) => ({ juniper: 5, citrus: 3, floral: 2, herbal: 6, spice: 2, earthy: 3, fruit: 8, savoury: 5, ...p });
  const read = async (gin) => (await run({ claude: { matchId: null, confidence: 93, gin }, vars }, label)).out[0].json.gin.profile;
  // Berries: the fruit is berry. Tree fruit stays fruit. Both: shared between them.
  expect(await read({ ...HEDGEROW, name: 'Sloe Thing', botanicals: ['Juniper', 'Sloe berries'], profile: eight() })).toMatchObject({ berry: 8, fruit: 2 });
  expect(await read({ ...HEDGEROW, name: 'Orchard Thing', botanicals: ['Juniper', 'Apple', 'Pear'], profile: eight() })).toMatchObject({ berry: 0, fruit: 8 });
  expect(await read({ ...HEDGEROW, name: 'Hedge Thing', botanicals: ['Juniper', 'Apple', 'Blackberry'], profile: eight() })).toMatchObject({ berry: 7, fruit: 7 });
  // Cucumber and mint are green, taken out of herbal and savoury; rosemary keeps herbal; fir adds to juniper.
  expect(await read({ ...HEDGEROW, name: 'Cool Thing', botanicals: ['Juniper', 'Cucumber', 'Mint'], profile: eight() })).toMatchObject({ green: 6, herbal: 3, savoury: 2 });
  expect(await read({ ...HEDGEROW, name: 'Woody Thing', botanicals: ['Juniper', 'Rosemary', 'Douglas fir'], profile: eight() })).toMatchObject({ green: 1, herbal: 6, juniper: 6 });
  // A reading on all ten is taken as it is, and the prompt says what each flavour is.
  const ten = { juniper: 4, citrus: 3, fruit: 1, berry: 9, floral: 2, green: 1, herbal: 1, savoury: 0, earthy: 2, spice: 3 };
  const r = await run({ claude: { matchId: null, confidence: 93, gin: { ...HEDGEROW, profile: ten } }, vars }, label);
  expect(r.out[0].json.gin.profile).toEqual(ten);
  expect(r.sent[0].messages[0].content[1].text).toContain('berry is tangy or jammy'); expect(r.sent[0].messages[0].content[1].text).toContain('"berry":0-10');
  // A gin shared on the old eight is served on the ten by rule, and takes the next reading's own ten.
  const old = { ...HEDGEROW, id: 'x-hedgerow-dry', status: 'live', scans: 1, profile: eight() };
  const k = await run({ claude: { matchId: old.id, confidence: 93, gin: { ...HEDGEROW, profile: ten } }, shared: [old], vars }, [{ op: 'catalogue' }, ...label, { op: 'catalogue' }]);
  expect(k.out[0].json.gins[0].profile).toMatchObject({ berry: 8, fruit: 2 }); expect(k.out[0].json.gins[0]._eight).toBeUndefined();
  expect(k.out[1].json).toMatchObject({ known: true, gin: { profile: ten } }); expect(k.tables.gin_shared[0].profile).toEqual(ten);
  expect(k.out[2].json.gins[0].profile).toEqual(ten);
});

test('config hands an app the public sign-in settings when the server has them, and never the secret one', async () => {
  const worker = await loadWorker(), ask = async (env) => (await worker.fetch(new Request('https://gintrest.com/gin-api', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://gintrest.com' }, body: JSON.stringify({ op: 'config' }) }), { ASSETS: { fetch: async () => new Response('') }, ...env }, { waitUntil() {} })).json();
  const on = await ask({ SUPABASE_URL: 'https://p.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x', SUPABASE_SECRET_KEY: 'sb_secret_never' });
  expect(on.supabase).toEqual({ url: 'https://p.supabase.co', key: 'sb_publishable_x' });
  expect(JSON.stringify(on)).not.toContain('sb_secret_never');
  expect((await ask({ SUPABASE_URL: 'https://p.supabase.co' })).supabase).toBeNull(); // both, or sign-in isn't offered
});

test('the iPhone app is for iPhone only until the iPad layout is ready: the Xcode project is set so, or the build stops', async () => {
  const { patchDeviceFamily } = await import(pathToFileURL(path.join(ROOT, 'scripts/native-config.mjs')).href);
  const conf = JSON.parse(fs.readFileSync(path.join(ROOT, 'gin/native/capacitor.config.json'), 'utf8'));
  expect(conf.vinterestNative.ios.devices).toBe('iphone');
  const pbx = '\t\t\t\tTARGETED_DEVICE_FAMILY = "1,2";\n\t\t\t\tOTHER = 1;\n\t\t\t\tTARGETED_DEVICE_FAMILY = "1,2";\n';
  const done = patchDeviceFamily(pbx, 'iphone');
  expect(done.match(/TARGETED_DEVICE_FAMILY = 1;/g)).toHaveLength(2); expect(done).not.toContain('"1,2"');
  expect(patchDeviceFamily(done, 'iphone')).toBe(done);                 // again changes nothing
  expect(patchDeviceFamily(pbx, undefined)).toBe(pbx);                  // not asked: iPhone and iPad, as the template has it
  expect(() => patchDeviceFamily('nothing here', 'iphone')).toThrow();  // can't go up for both by accident
});

test('menu: gin cocktails come back cleaned, with the gin they name matched to the catalogue', async () => {
  const claude = { items: [{ raw: 'Hendricks', price: '$12', matchId: 'hendricks', gin: { name: "Hendrick's" } }],
    cocktails: [{ name: '  Garden   Cooler ', price: '$16', ingredients: ["Hendrick's", 'Cucumber', 'Elderflower', 'Soda', 5, '', 'a', 'b', 'c', 'd', 'e'], gin: "Hendrick's", matchId: 'hendricks', profile: { green: 8, floral: 12, citrus: 'x', berry: -3 }, sweet: 3, strength: 'light', note: 'Cool cucumber.' },
      { name: 'Negroni', ingredients: 'not a list', gin: 'Sipsmith-ish', matchId: 'nope', profile: { herbal: 7 }, sweet: 99, strength: 'huge', note: 'x'.repeat(400) },
      { price: '$9' }, 'junk', null] };
  const { out, sent } = await run({ claude }, [{ op: 'menu', image: IMAGE }]);
  const j = out[0].json;
  expect(j.items).toHaveLength(1); expect(j.cocktails).toHaveLength(2); // the nameless and the junk are dropped
  expect(j.cocktails[0]).toMatchObject({ name: 'Garden Cooler', price: '$16', gin: "Hendrick's", ginId: 'hendricks', sweet: 3, strength: 'light', note: 'Cool cucumber.' });
  expect(j.cocktails[0].ingredients).toHaveLength(7); expect(j.cocktails[0].ingredients[0]).toBe("Hendrick's"); // at most eight read, blanks dropped
  expect(j.cocktails[0].profile).toMatchObject({ green: 8, floral: 10, citrus: 0, berry: 0, juniper: 0 }); expect(Object.keys(j.cocktails[0].profile)).toHaveLength(10);
  expect(j.cocktails[1]).toMatchObject({ name: 'Negroni', price: null, ingredients: [], gin: 'Sipsmith-ish', ginId: null, sweet: 10, strength: 'medium' }); expect(j.cocktails[1].note.length).toBe(160);
  // The reader is told a cocktail's flavour is the drink's, not its gin's.
  const text = sent[0].messages[0].content[1].text;
  expect(text).toContain('every cocktail made with gin'); expect(text).toContain('DRINK IN THE GLASS'); expect(text).toContain('"cocktails"');
  // A menu read with no cocktails on it is as before.
  const plain = await run({ claude: { items: claude.items } }, [{ op: 'menu', image: IMAGE }]);
  expect(plain.out[0].json.cocktails).toEqual([]); expect(plain.out[0].json.items).toHaveLength(1);
});

test('menu: a drink that turns out not to be a gin one is left out, and "gin" alone names no gin', async () => {
  const P = { citrus: 6, juniper: 3 };
  const claude = { items: [], cocktails: [
    { name: 'Espresso Martini', profile: { juniper: 0 }, sweet: 0, note: 'Vodka-based; no gin.' },   // listed only to say so
    { name: 'Mystery', profile: {}, note: 'Unknown.' },                                              // nothing to rank it by
    { name: 'Margarita', profile: P, note: 'Tequila-based sour.' },
    { name: 'French 75', gin: 'gin', profile: P, note: 'Lemon and champagne with a gin backbone.' },
    { name: 'Southside', gin: 'House gin', profile: P, note: 'Mint and lime.' },
    { name: 'Saturn', gin: 'Roku', profile: P, note: 'Passion fruit and almond.' }] };
  const { out, sent } = await run({ claude }, [{ op: 'menu', image: IMAGE }]);
  const c = out[0].json.cocktails;
  expect(c.map((x) => x.name)).toEqual(['French 75', 'Southside', 'Saturn']);
  expect(c[0].gin).toBeNull(); expect(c[1].gin).toBeNull(); expect(c[2]).toMatchObject({ gin: 'Roku', ginId: 'roku' });
  // The reader is told to read the whole menu, and that the gin list may come after the cocktails; a menu is read by the stronger model.
  expect(sent[0].messages[0].content[1].text).toContain('Read the WHOLE menu'); expect(sent[0].messages[0].content[1].text).toContain('Do not skip this because the menu also has cocktails');
  expect(sent[0].model).toBe('claude-sonnet-5-5');
});
