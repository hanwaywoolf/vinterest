// A region's question bank, built like Wine Basics' (data/region-deep.json): a core (depth 1) and four deeper
// depths, written and checked the same way (scripts/basics-questions.mjs has the filters and the second reader).
//
//   node scripts/region-questions.mjs --region Bordeaux            tops that region up to its targets
//   node scripts/region-questions.mjs --region Bordeaux --stats    counts, no calls
//   --core 16 and --per 25 set the targets (the core, and each of depths 2 to 5)
//
// Billed: each call goes to the deployed Worker's /claude (purposes basics_questions and basics_check).
// Nothing in the app reads the file yet: this is the bank being written and its cost measured.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DEPTHS, fault, repeats, clean, longest } from './basics-questions.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.join(ROOT, 'data/region-deep.json');
const API = process.env.VINTEREST_API_ORIGIN || 'https://vinterest.pages.dev';
const BATCH = 14, TRIES = 3, ROUNDS_MAX = 9;
const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] || true; };
const PRICES = { sonnet: [3, 15], opus: [5, 25], haiku: [1, 5], fable: [10, 50] }; // $ per million tokens in, out
const ALL = { 1: 'The basics. What someone who has had a bottle or two from here should know first: where it is, what its wines are like, its main grapes, its best-known names and the commonest words on its labels. Nothing a beginner could not follow.', ...DEPTHS };
const ANGLES = 'where it is and its climate, its main grapes and blends, its best-known places and what each is known for, how its wines taste, its classifications and label words, its rules for making and ageing wine, soils and geography, its sweet, sparkling or white wines if it has them, food and serving, its history';

const post = (body) => new Promise((ok, no) => { const c = spawn('curl', ['-sS', '-m', '300', '-X', 'POST', `${API}/claude`, '-H', 'Content-Type: application/json', '-H', `Origin: ${API}`, '--data-binary', '@-', '-w', '\n%{http_code}']);
  let out = '', err = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { err += d; });
  c.on('close', () => { const i = out.lastIndexOf('\n'), status = Number(out.slice(i + 1)); if (!status) return no(new Error(err.trim() || 'no answer')); ok({ status, body: out.slice(0, i) }); });
  c.stdin.end(JSON.stringify(body)); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const name = arg('--region');
const guide = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/knowledge.json'), 'utf8')).regions;
if (!name || name === true || !guide[name]) { console.error('Say which region with --region, one of: ' + Object.keys(guide).join(', ')); process.exit(1); }
const R = guide[name];
const facts = [`Country: ${R.country}`, `Classification: ${R.classification}`, `Key grapes: ${(R.keyGrapes || []).join(', ')}`, `Climate: ${R.climate}`, `Rules: ${R.agingRules}`,
  `Places inside it: ${(R.places || []).map((p) => `${p.name} (${p.kind})`).join(', ')}`, `Wines: ${(R.wines || []).join(', ')}`,
  `Label terms: ${(R.terms || []).map((t) => `${t.term}: ${t.meaning}`).join(' | ')}`].filter((l) => !/: (undefined)?$/.test(l)).map((l) => '- ' + l).join('\n');

const bank = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
bank[name] = bank[name] || [];
const save = () => { const out = {}; Object.keys(bank).sort().forEach((k) => { out[k] = bank[k].slice().sort((x, y) => x.id.localeCompare(y.id)).map(({ _w, ...q }) => q); });
  fs.writeFileSync(FILE, '{\n' + Object.entries(out).map(([k, qs]) => `${JSON.stringify(k)}:[\n${qs.map((q) => JSON.stringify(q)).join(',\n')}\n]`).join(',\n') + '\n}\n'); };
const stats = () => { const qs = bank[name]; console.log(`${name}: ${[1, 2, 3, 4, 5].map((d) => `d${d}:${qs.filter((q) => q.id[0] === String(d)).length}`).join('  ')} · ${qs.length} in all · right answer longest in ${Math.round(longest(qs) * 100)}% (25% is chance)`); };
if (arg('--stats')) { stats(); process.exit(0); }

const CORE = Number(arg('--core')) || 16, PER = Number(arg('--per')) || 25;
const writeTpl = fs.readFileSync(path.join(ROOT, 'prompts/region-questions.txt'), 'utf8'), checkTpl = fs.readFileSync(path.join(ROOT, 'prompts/basics-qcheck.txt'), 'utf8');
const used = {}; const note = (j) => { const m = j.model || '?', u = j.usage || {}; used[m] = used[m] || [0, 0, 0]; used[m][0] += (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); used[m][1] += u.output_tokens || 0; used[m][2]++; };
const call = async (purpose, prompt) => { for (let t = 1; t <= TRIES; t++) { try {
    const r = await post({ purpose, max_tokens: purpose === 'basics_check' ? 4096 : 8192, messages: [{ role: 'user', content: prompt }] });
    if (r.status === 429) { console.log('   (the limit on calls: waiting a minute)'); await sleep(65000); t--; continue; }
    if (r.status !== 200) throw new Error(`${r.status}: ${r.body.slice(0, 160)}`);
    const j = JSON.parse(r.body); note(j); const m = /\[[\s\S]*\]/.exec(j.text || ''); return JSON.parse(m ? m[0] : '[]');
  } catch (e) { if (t === TRIES) { console.log('   failed: ' + e.message); return []; } await sleep(3000 * t); } } return []; };

const started = Date.now();
for (const d of [1, 2, 3, 4, 5]) {
  const target = d === 1 ? CORE : PER, at = () => bank[name].filter((q) => q.id[0] === String(d)).length;
  for (let round = 0; at() < target && round < ROUNDS_MAX; round++) {
    const held = bank[name], have = held.map((q) => `- ${q.q} (${q.opts[q.a]})`).join('\n') || '(none yet)';
    const raw = await call('basics_questions', writeTpl.replace(/\{\{region\}\}/g, name).replace(/\{\{country\}\}/g, R.country).replace(/\{\{n\}\}/g, String(BATCH)).replace('{{depth}}', ALL[d]).replace('{{facts}}', facts).replace('{{angles}}', ANGLES).replace('{{have}}', have));
    const why = {}, ok = [];
    raw.forEach((q) => { const f = fault(q) || (repeats(q, [...held, ...ok]) ? 'a repeat' : null); if (f) { why[f] = (why[f] || 0) + 1; return; } ok.push(q); });
    const turned = ok.map((q, i) => ({ q, order: [0, 1, 2, 3].map((x) => (x + 1 + (i % 3)) % 4) }));
    const verdicts = turned.length ? await call('basics_check', checkTpl.replace('{{questions}}', turned.map(({ q, order }, i) => `${i + 1}. ${q.q}\n${order.map((o, k) => `   ${k}: ${q.opts[o]}`).join('\n')}\n   why: ${q.fact || ''}`).join('\n\n'))) : [];
    let kept = 0;
    turned.forEach(({ q, order }, i) => { const v = verdicts.find((x) => x && Number(x.n) === i + 1);
      if (!v) { why['not checked'] = (why['not checked'] || 0) + 1; return; }
      if (order[Number(v.pick)] !== q.a) { why['the checker picked another answer'] = (why['the checker picked another answer'] || 0) + 1; return; }
      if (v.sound !== true) { why['not sound'] = (why['not sound'] || 0) + 1; return; }
      if (at() >= target) return;
      const c = clean(q, d); if (bank[name].some((x) => x.id === c.id)) return; bank[name].push(c); kept++; });
    save();
    console.log(`${name} depth ${d}: asked ${BATCH}, written ${raw.length}, kept ${kept} (${at()} of ${target})${Object.keys(why).length ? ' · out: ' + Object.entries(why).map(([k, n]) => `${n} ${k}`).join(', ') : ''}`);
    if (!raw.length) break;
  }
}
save(); stats();
let cost = 0; Object.entries(used).forEach(([m, [i, o, n]]) => { const p = Object.entries(PRICES).find(([k]) => m.includes(k)); const c = p ? (i * p[1][0] + o * p[1][1]) / 1e6 : 0; cost += c; console.log(`${m}: ${n} calls, ${i} tokens in, ${o} out${p ? `, about $${c.toFixed(2)}` : ''}`); });
console.log(`about $${cost.toFixed(2)} in all · ${Math.round((Date.now() - started) / 60000)} minutes`);
