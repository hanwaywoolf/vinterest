// Vinterest Store (docs/store.md "Training"): writes and checks questions for the shared training bank.
//
//   npm run store:questions                          fills every course to PER (20) questions at each of the 5 depths
//   npm run store:questions -- --course red          one course;  --depth 2  one depth;  --per 40  another target
//   npm run store:questions -- --top-up              adds ADD (20) only where someone is within NEAR (10) of the end
//                                                    of a course's depth (needs SUPABASE_URL and SUPABASE_FEEDS_KEY)
//
// Billed: each call goes to the deployed Worker's /claude (VINTEREST_API_ORIGIN picks which deploy). One call writes a
// batch for a course and depth (purpose retail_questions, prompts/retail-questions.txt); the batch is then put through
// `fair` here (four different answers of about one length, a reason, no price, brand list or market word, not a
// repeat) and answered blind by a second reader (purpose retail_qcheck, prompts/retail-qcheck.txt), who must pick the
// answer marked right and find nothing wrong. Only what passes both is kept, in intake/store-training/questions.json
// (saved after every batch, so a stopped run carries on), and `npm run store:questions:load` puts it in Supabase.
// With the Supabase pair set, what the database already holds counts as asked, and new questions go there as well.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FILE = path.join(ROOT, 'intake/store-training/questions.json');
const API = process.env.VINTEREST_API_ORIGIN || 'https://vinterest.pages.dev';
const DB = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_FEEDS_KEY;
const PER = 20, EXTRA = 6, ADD = 20, NEAR = 10, AT_ONCE = 3, TRIES = 3, ROUNDS = 3;
const PRICES = { 'sonnet-5': [2, 10], sonnet: [3, 15], opus: [4, 20], haiku: [1, 5], fable: [4, 20] }; // $ per million tokens in, out
const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };

// What each depth asks for. A kind of wine's five depths, and the counter course's own.
export const DEPTHS = {
  wine: ['The basics: what this kind of wine is, how it tastes, and the simplest choice for a customer.',
    'The grapes and styles a customer names when they ask for this kind of wine, and what each one tastes like.',
    'Places and the words on a label: the well-known regions for this kind of wine and what the terms printed on a bottle mean.',
    'Food and occasions, the harder cases: a specific dish, a crowd, a gift, how to serve it and how much to buy.',
    'Telling similar wines apart, and answering a customer who is unsure, has a mistaken idea, or pushes back on a suggestion.'],
  counter: ['The everyday questions asked about any wine: sweet or dry, light or full, what goes with dinner.',
    'Serving, opening and keeping wine: temperature, glasses, how long an open bottle lasts, how to store it.',
    'How much to buy and what to bring: dinners, parties, gifts, and matching a bottle to an occasion.',
    'What is on a bottle and when something is wrong: alcohol level, sulfites, organic and vegan terms, closures, a corked or spoiled wine.',
    'Helping a customer decide: the questions to ask them, offering a choice of two, and suggesting something a step up without pushing.'],
};
export const brief = (course, depth) => (course.tier === 'counter' ? DEPTHS.counter : DEPTHS.wine)[depth - 1];
export const training = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/retail-training.json'), 'utf8'));
// The questions written by hand with each course: depth 1, under their own ids.
export const seeds = (course) => course.qs.map((q) => ({ id: q.id, d: 1, q: q.q, o: q.options, w: q.why }));

const fold = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
export const ident = (depth, q) => `${depth}-${hash(fold(q))}`;
const STOP = new Set('a an the is are it this that of for to and or with in on what which how do does i we my me you your should would can could be have has get need want some any about wine wines bottle customer asks says'.split(' '));
const words = (s) => new Set(fold(s).split(' ').filter((w) => w.length > 2 && !STOP.has(w)));
// Two questions that ask the same thing in nearly the same words.
export const alike = (a, b) => { const A = words(a), B = words(b); if (!A.size || !B.size) return false; let n = 0; A.forEach((w) => { if (B.has(w)) n++; }); return n / Math.min(A.size, B.size) >= 0.75; };
const text = (s, n) => String(s == null ? '' : s).replace(/["“”]/g, "'").replace(/\s+/g, ' ').trim().slice(0, n);
// A customer's words come back in single quotation marks (the answer is JSON); on screen they are in double ones.
const speak = (q) => { const m = /^(.*?)(^|[\s:])'(.{10,}[.?!])'(.*)$/s.exec(q); return m ? `${m[1]}${m[2]}"${m[3]}"${m[4]}` : q; };
/* One written question as the bank keeps it, or why it isn't kept. `have` is the questions already in the course. */
export function fair(o, depth, have = []) {
  if (!o || typeof o !== 'object') return { no: 'shape' };
  const q = speak(text(o.q, 300)), opts = (Array.isArray(o.o) ? o.o : []).map((x) => text(x, 140).replace(/\.$/, '')), why = text(o.w, 360);
  if (q.length < 15) return { no: 'question' };
  if (opts.length !== 4 || opts.some((x) => !x) || new Set(opts.map(fold)).size !== 4) return { no: 'options' };
  const len = opts.map((x) => x.length), wrong = Math.max(...len.slice(1));
  if (len[0] > wrong * 1.15 && len[0] - wrong > 4) return { no: 'length' };
  if (why.length < 20) return { no: 'why' };
  const all = [q, why, ...opts].join(' ');
  if (/[$£€]\s?\d|\b\d{2,3}\s?(points|pts)\b|\b(LCBO|Ontario|VQA|dearest|dearer)\b/i.test(all)) return { no: 'market' };
  if (/\ball of the above\b|\bnone of the above\b/i.test(all)) return { no: 'above' };
  if (have.some((h) => fold(h.q) === fold(q) || alike(h.q, q))) return { no: 'repeat' };
  return { q: { id: ident(depth, q), d: depth, q, o: opts, w: why } };
}

const post = (body) => new Promise((ok, no) => { const c = spawn('curl', ['-sS', '-m', '300', '-X', 'POST', `${API}/claude`, '-H', 'Content-Type: application/json', '-H', `Origin: ${API}`, '--data-binary', '@-', '-w', '\n%{http_code}']);
  let out = '', err = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { err += d; });
  c.on('close', () => { const i = out.lastIndexOf('\n'), status = Number(out.slice(i + 1)); if (!status) return no(new Error(err.trim() || 'no answer')); ok({ status, body: out.slice(0, i) }); });
  c.stdin.end(JSON.stringify(body)); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const used = {};
async function ask(purpose, content, max) {
  for (let t = 1; ; t++) {
    try {
      const r = await post({ purpose, max_tokens: max, messages: [{ role: 'user', content }] });
      if (r.status === 429) { await sleep(65000); t--; continue; }
      if (r.status !== 200) throw new Error(`${r.status}: ${r.body.slice(0, 200)}`);
      const j = JSON.parse(r.body), m = /\[[\s\S]*\]/.exec(j.text || ''), u = used[j.model] = used[j.model] || { in: 0, out: 0, calls: 0 }, x = j.usage || {};
      u.calls++; u.in += (x.input_tokens || 0) + (x.cache_read_input_tokens || 0) + (x.cache_creation_input_tokens || 0); u.out += x.output_tokens || 0;
      return JSON.parse(m ? m[0] : '[]');
    } catch (e) { if (t >= TRIES) throw e; await sleep(4000); }
  }
}
const rest = async (p, init = {}) => { const r = await fetch(`${DB}/rest/v1/${p}`, { ...init, headers: { apikey: KEY, authorization: `Bearer ${KEY}`, 'content-type': 'application/json', ...(init.headers || {}) } }); if (!r.ok) throw new Error(`${p.split('?')[0]}: ${r.status} ${(await r.text()).slice(0, 200)}`); return r.status === 204 ? null : r.json().catch(() => null); };
export const row = (course, q) => ({ course, id: q.id, depth: q.d, q: q.q, options: q.o, why: q.w, active: true });

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const T = training(), write = fs.readFileSync(path.join(ROOT, 'prompts/retail-questions.txt'), 'utf8'), check = fs.readFileSync(path.join(ROOT, 'prompts/retail-qcheck.txt'), 'utf8');
  const bank = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
  const save = () => fs.writeFileSync(FILE, '{\n' + Object.keys(bank).sort().map((c) => `${JSON.stringify(c)}: [\n` + bank[c].slice().sort((a, b) => a.d - b.d || a.id.localeCompare(b.id)).map((q) => '  ' + JSON.stringify(q)).join(',\n') + '\n]').join(',\n') + '\n}\n');
  const only = arg('--course'), depthOnly = Number(arg('--depth')) || 0, per = Number(arg('--per')) || PER, topUp = !!arg('--top-up');
  // What the database holds beyond the file counts as asked too.
  if (DB && KEY) for (const x of await rest('retail_questions?select=course,id,depth,q,options,why&limit=20000')) { const list = bank[x.course] = bank[x.course] || []; if (!list.some((q) => q.id === x.id)) list.push({ id: x.id, d: x.depth, q: x.q, o: x.options, w: x.why }); }
  // For a top-up: the furthest anyone has got in each course at each depth (ids answered right, by their depth).
  const reached = {};
  if (topUp) { if (!DB || !KEY) { console.error('--top-up needs SUPABASE_URL and SUPABASE_FEEDS_KEY'); process.exit(2); }
    for (const x of await rest('retail_training?key=like.course:*&select=key,state&limit=20000')) { const c = x.key.slice(7), by = {}; Object.keys((x.state && x.state.right) || {}).forEach((id) => { const d = /^([1-5])-/.test(id) ? Number(id[0]) : 1; by[d] = (by[d] || 0) + 1; }); const r = reached[c] = reached[c] || {}; for (const d in by) r[d] = Math.max(r[d] || 0, by[d]); } }
  const jobs = [];
  for (const c of T.courses) { if (only && only !== c.id) continue;
    for (let d = 1; d <= 5; d++) { if (depthOnly && depthOnly !== d) continue;
      const have = () => seeds(c).concat((bank[c.id] || []).filter((q) => !c.qs.some((s) => s.id === q.id))), at = have().filter((q) => q.d === d).length;
      const want = topUp ? (at - ((reached[c.id] || {})[d] || 0) < NEAR && ((reached[c.id] || {})[d] || 0) > 0 ? at + ADD : at) : per;
      if (at < want) jobs.push({ c, d, want, have }); } }
  console.log(`${jobs.length} course depths to write for, through ${API}`);
  const added = [], log = [];
  const run = async ({ c, d, want, have }) => {
    const dropped = {};
    for (let round = 1; round <= ROUNDS; round++) {
      const all = have(), at = all.filter((q) => q.d === d).length, need = want - at; if (need <= 0) break;
      const asked = all.slice(-160).map((q) => '- ' + q.q.slice(0, 110)).join('\n') || '- (none yet)';
      const lessons = c.lessons.map((l) => `${l.title}: ${l.points.join(' ')}`).join('\n');
      let rows; try { rows = await ask('retail_questions', write.replace('{{title}}', c.title).replace('{{line}}', c.line).replace('{{lessons}}', lessons).replace('{{depth}}', d).replace('{{brief}}', brief(c, d)).replace('{{n}}', Math.min(26, need + EXTRA)).replace('{{asked}}', asked), 8192); } catch (e) { console.log(`  ${c.id} ${d}: writing failed: ${e.message}`); continue; }
      const ok = []; for (const o of rows) { const f = fair(o, d, all.concat(ok)); if (f.q) ok.push(f.q); else dropped[f.no] = (dropped[f.no] || 0) + 1; }
      if (!ok.length) continue;
      // The second reader sees each question with its answers in another order and no mark on the right one.
      const dealt = ok.map((q, i) => { const order = [0, 1, 2, 3].sort((a, b) => hash(q.id + a + i).localeCompare(hash(q.id + b + i))); return { q, order, right: 'ABCD'[order.indexOf(0)] }; });
      const sheet = dealt.map((x, i) => `${i + 1}. ${x.q.q}\n` + x.order.map((k, n) => `   ${'ABCD'[n]}. ${x.q.o[k]}`).join('\n')).join('\n\n');
      let marks; try { marks = await ask('retail_qcheck', check.replace('{{questions}}', sheet), 4096); } catch (e) { console.log(`  ${c.id} ${d}: checking failed: ${e.message}`); continue; }
      const pass = dealt.filter((x, i) => { const m = marks.find((y) => Number(y && y.n) === i + 1); const good = m && m.ok === true && String(m.a).trim().toUpperCase()[0] === x.right; if (!good) dropped.check = (dropped.check || 0) + 1; return good; }).map((x) => x.q).slice(0, need);
      (bank[c.id] = bank[c.id] || []).push(...pass); added.push(...pass.map((q) => row(c.id, q))); save();
    }
    const at = have().filter((q) => q.d === d).length; log.push(`${c.id} depth ${d}: ${at} of ${want}` + (Object.keys(dropped).length ? ` (left out: ${Object.entries(dropped).map(([k, n]) => `${n} ${k}`).join(', ')})` : '')); console.log('  ' + log[log.length - 1]);
  };
  let next = 0; await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (next < jobs.length) await run(jobs[next++]); }));
  if (DB && KEY && added.length) { for (let i = 0; i < added.length; i += 200) await rest('retail_questions?on_conflict=course,id', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(added.slice(i, i + 200)) }); console.log(`${added.length} put in the database`); }
  let cost = 0; for (const [model, u] of Object.entries(used)) { const p = PRICES[Object.keys(PRICES).find((k) => String(model).includes(k))] || PRICES.sonnet; const c = (u.in * p[0] + u.out * p[1]) / 1e6; cost += c; console.log(`${model}: ${u.calls} calls, ${u.in} in, ${u.out} out, about $${c.toFixed(2)}`); }
  const total = Object.values(bank).reduce((n, l) => n + l.length, 0);
  console.log(`${added.length} questions added, ${total} in the file, about $${cost.toFixed(2)} in all`);
  fs.writeFileSync(path.join(ROOT, 'store-questions-report.md'), `**Store questions**: ${added.length} added, about $${cost.toFixed(2)}\n\n` + log.map((l) => '- ' + l).join('\n') + '\n');
}
