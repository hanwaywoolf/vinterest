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
async function run({ claude, db = true, shared = [], barcodes = [], off = null, offSearch = null, users = null, auth = null, vars = {} }, bodies) {
  const worker = await loadWorker(), realFetch = global.fetch, sent = [], tables = { gin_shared: [...shared], gin_barcodes: [...barcodes] };
  global.fetch = async (url, init = {}) => {
    url = String(url);
    if (url.startsWith('https://api.anthropic.com')) { const q = JSON.parse(init.body); sent.push(q); const a = typeof claude === 'function' ? claude(q, sent.length) : claude; if (typeof a === 'string') return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: a }] }), { status: 200 });
      if (a === null) return new Response(JSON.stringify({ error: { message: 'down' } }), { status: 500 });
      return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(a) }] }), { status: 200 }); }
    if (url.includes('openfoodfacts.org/cgi/search.pl')) return new Response(JSON.stringify({ products: offSearch || [] }), { status: 200 });
    if (url.startsWith('https://images.openfoodfacts.org/')) return new Response(new Uint8Array(900).fill(7), { status: 200, headers: { 'content-type': 'image/jpeg' } });
    if (url.startsWith('https://world.openfoodfacts.org')) return new Response(JSON.stringify(off ? { status: 1, product: off } : { status: 0 }), { status: 200 });
    const m = /\/rest\/v1\/(gin_shared|gin_barcodes)(\?.*)?$/.exec(url);
    if (m) { const t = tables[m[1]], q = new URLSearchParams(m[2] || '');
      if ((init.method || 'GET') === 'POST') { const row = JSON.parse(init.body), key = m[1] === 'gin_shared' ? 'id' : 'code'; if (!t.some((r) => r[key] === row[key])) t.push({ scans: 1, status: 'live', ...row }); return new Response(null, { status: 201 }); }
      if (init.method === 'PATCH') { const id = (q.get('id') || q.get('code') || '').replace(/^eq\./, ''); t.filter((r) => r.id === id || r.code === id).forEach((r) => Object.assign(r, JSON.parse(init.body))); return new Response(null, { status: 204 }); }
      const code = q.get('code'), status = q.get('status'); return new Response(JSON.stringify(code ? t.filter((r) => 'eq.' + r.code === code) : status ? t.filter((r) => 'eq.' + r.status === status) : t), { status: 200 }); }
    throw new Error('unexpected fetch ' + url);
  };
  const ASSETS = { fetch: async (req) => { const p = path.join(ROOT, new URL(req.url).pathname); return fs.existsSync(p) ? new Response(fs.readFileSync(p, 'utf8')) : new Response('', { status: 404 }); } };
  const env = { ANTHROPIC_API_KEY: 'k', ASSETS, ...vars, ...(users ? { AGENCY_USERS: JSON.stringify(users) } : {}), ...(db ? { SUPABASE_URL: 'https://db.example', SUPABASE_SECRET_KEY: 's' } : {}) }, out = [];
  try {
    for (const b of bodies) { const r = await worker.fetch(new Request('https://vinterest.pages.dev/gin-api', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://vinterest.pages.dev', ...(auth ? { authorization: 'Basic ' + Buffer.from(auth).toString('base64') } : {}) }, body: JSON.stringify(b) }), env, { waitUntil() {} }); out.push({ status: r.status, json: await r.json() }); }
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

test('gintrest.com and ginterest.app open Ginterest: the root goes to /gin/, www to the bare domain, and the API takes their origin', async () => {
  const worker = await loadWorker(), env = { ASSETS: { fetch: async () => new Response('ok') }, ANTHROPIC_API_KEY: 'k' };
  for (const host of ['gintrest.com', 'ginterest.app']) {
    const root = await worker.fetch(new Request(`https://${host}/`), env, { waitUntil() {} });
    expect(root.status).toBe(302); expect(root.headers.get('location')).toBe(`https://${host}/gin/`);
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
  expect(tables.gin_shared[0].profile.fruit).toBe(10); // cleaned like any reading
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
  expect(await ask({})).toEqual({ billing: null, selling: false, stores: { ios: null, android: null } });
  expect(await ask({ GIN_REVENUECAT_IOS_KEY: 'appl_x', GIN_APP_STORE_URL: 'https://apps.apple.com/app/id1', GIN_PLAY_URL: 'https://evil.example/x' }))
    .toEqual({ billing: { ios: 'appl_x', android: null }, selling: true, stores: { ios: 'https://apps.apple.com/app/id1', android: null } });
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
  // With no variable: the built-in mix, the quick model everywhere but the shelf.
  const builtIn = await models({});
  expect(builtIn.slice(0, 2)).toEqual(['claude-haiku-5-5', 'claude-sonnet-5-5']); expect(builtIn.length).toBeGreaterThanOrEqual(4); expect(builtIn.slice(2).every((m) => m === 'claude-haiku-5-5')).toBe(true);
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
