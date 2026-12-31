// The Wine Basics question bank beyond the core (data/quiz-deep.json; BasicsBank in pwa-basics.js).
//
//   npm run basics:questions                       tops every topic and depth up to its target
//   npm run basics:questions -- --topic rose       one topic
//   npm run basics:questions -- --depth 2          one depth
//   npm run basics:questions -- --per 25           the target a topic and depth (default 25)
//   npm run basics:questions -- --stats            counts and the length check, no calls
//
// Billed: each call goes to the deployed Worker's /claude (VINTEREST_API_ORIGIN picks which deploy). A batch is
// written for one topic at one depth (purpose basics_questions, prompts/basics-questions.txt), filtered here
// (shape, a repeat of a question already held, an answer given away by its length or by the question's words,
// a price, a market, a negative), then a second reader answers each one blind with the options in another
// order (purpose basics_check, prompts/basics-qcheck.txt) and only those it gets right and calls sound are
// kept. The file is saved after every batch, so a run that stops is carried on by running it again.
// A question's id is its depth, a dash and a hash of its text ("3-1x9k2f"): progress is kept by id.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.join(ROOT, 'data/quiz-deep.json');
const API = process.env.VINTEREST_API_ORIGIN || 'https://vinterest.pages.dev';
const BATCH = 14, TRIES = 3, ROUNDS_MAX = 9;
const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] || true; };
const PRICES = { sonnet: [3, 15], opus: [5, 25], haiku: [1, 5], fable: [10, 50] }; // $ per million tokens in, out

export const DEPTHS = {
  2: 'Beyond the basics. What a curious drinker learns next: the most famous regions, grapes and styles (ones a casual wine drinker has heard of), common label words, how the wine tastes and why. Nothing obscure, no local or rare names, no trade jargon.',
  3: 'Confident. Still about well-known wines, but now how and why: what climate, grape and winemaking choices do to the wine, classic food matches and the reason they work, telling similar wines apart.',
  4: 'Advanced. What a keen student knows: specific appellations and what their rules require, grape synonyms, classifications, how ageing and production methods differ.',
  5: 'Expert. What a working sommelier knows: precise but well-established detail on sub-regions, production rules, soils, historic styles and less common grapes. Still facts a textbook confirms, never trivia about one producer.',
};
const ANGLES = {
  red_grapes: 'individual red grapes and what they taste like, where each is famous, tannin and body, blends, winemaking for reds, ageing, how to tell two apart, food',
  white_grapes: 'individual white grapes and what they taste like, where each is famous, acidity and body, oak and lees, sweetness levels, how to tell two apart, food',
  rose: 'how rosé is made, the places known for it, the grapes used, colour and style, sweetness, serving and food, how it ages',
  sparkling: 'how bubbles get into wine, Champagne and its rules, Cava, Prosecco and other sparkling wines, sweetness words on the label, grapes, serving, food',
  orange: 'what skin contact is and does, where orange wine comes from, the grapes and vessels used, how it tastes, serving and food, how it differs from white and rosé',
  sweet_fortified: 'how wines are made sweet, noble rot, ice wine, late harvest, Port and its styles, Sherry and its styles, Madeira, fortification, serving and food',
  regions: 'the major wine countries and their best-known regions, what each is known for, classification systems, climate and geography, label terms by country',
  tasting: 'how to taste, body, acidity, tannin, sweetness, aromas and where they come from, faults, serving temperature, glassware, decanting, how wine changes with age',
  food_pairing: 'matching weight, acid with fat and salt, tannin with protein, sweetness with spice and dessert, classic regional matches, difficult foods, sparkling and fortified at the table',
};

const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const STOP = new Set('a an the of and or to in on for with by is are was be it its this that these those which what who why how does do did would could should can will as at from into than then their there your you wine wines most best known typically usually often made make makes'.split(' '));
const words = (s) => new Set(fold(s).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).map((w) => (w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w)).filter((w) => w.length > 2 && !STOP.has(w)));
const hash = (s) => { let h = 2166136261; for (const c of fold(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36).padStart(6, '0').slice(-6); };
export const idOf = (depth, q) => `${depth}-${hash(q)}`;
const text = (s, n) => String(s == null ? '' : s).replace(/["“”]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

// Why a written question can't be used as it stands, or null.
export function fault(q) {
  if (!q || typeof q.q !== 'string' || q.q.trim().length < 15) return 'shape';
  if (!Array.isArray(q.opts) || q.opts.length !== 4 || q.opts.some((o) => typeof o !== 'string' || !o.trim())) return 'shape';
  if (!Number.isInteger(q.a) || q.a < 0 || q.a > 3) return 'shape';
  if (new Set(q.opts.map(fold)).size !== 4) return 'same option twice';
  const all = q.q + ' ' + q.opts.join(' ') + ' ' + (q.fact || '');
  if (/[$£€]\s?\d|\b\d+\s?(dollars|pounds|euros)\b/i.test(all)) return 'a price';
  if (/\b(lcbo|supermarket|costco|tesco|trader joe)/i.test(all)) return 'a shop';
  if (/\b(least|not|except|never|false|incorrect)\b/i.test(q.q)) return 'a negative';
  if (q.opts.some((o) => /\b(always|never|only|all of the above|none of the above)\b/i.test(o))) return 'an absolute';
  if (/\bscor(e|es|ed|ing)\b/i.test(all) || /\bdear(er|est)?\b/i.test(all)) return 'a word we do not use';
  // The answer given away by its length: the right option the longest by a clear margin, or far off the others.
  const len = q.opts.map((o) => o.trim().length), right = len[q.a], others = len.filter((_, i) => i !== q.a), top = Math.max(...others), mean = others.reduce((a, b) => a + b, 0) / 3;
  if (right > top + 4 || right > mean * 1.35 + 3 || right < Math.min(...others) * 0.5 - 3) return 'length gives it away';
  // …or by a telling word of the question that only the right option holds.
  const stem = words(q.q), ow = q.opts.map(words);
  if ([...ow[q.a]].some((x) => x.length >= 4 && stem.has(x) && !ow.some((s, i) => i !== q.a && s.has(x)))) return 'the question names its answer';
  return null;
}
// A question on a point already held: most of its telling words shared, or the same right answer on a like question.
export function repeats(q, held) {
  const w = words(q.q), a = fold(q.opts[q.a]);
  return held.some((h) => { const hw = h._w || (h._w = words(h.q)); const inter = [...w].filter((x) => hw.has(x)).length, sim = inter / ((w.size + hw.size - inter) || 1);
    return sim >= 0.5 || (sim >= 0.3 && fold(h.opts[h.a]) === a); });
}
export const clean = (q, depth) => ({ id: idOf(depth, q.q), q: text(q.q, 260), opts: q.opts.map((o) => { const t = text(o, 90).replace(/\.$/, ''); return t.charAt(0).toUpperCase() + t.slice(1); }), a: q.a, fact: text(q.fact, 320) || null });
// How often the right answer is the longest option (a quarter is chance).
export const longest = (qs) => { if (!qs.length) return 0; return qs.filter((q) => { const l = q.opts.map((o) => o.length); return l[q.a] === Math.max(...l) && l.filter((x) => x === l[q.a]).length === 1; }).length / qs.length; };

const post = (body) => new Promise((ok, no) => { const c = spawn('curl', ['-sS', '-m', '300', '-X', 'POST', `${API}/claude`, '-H', 'Content-Type: application/json', '-H', `Origin: ${API}`, '--data-binary', '@-', '-w', '\n%{http_code}']);
  let out = '', err = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { err += d; });
  c.on('close', () => { const i = out.lastIndexOf('\n'), status = Number(out.slice(i + 1)); if (!status) return no(new Error(err.trim() || 'no answer')); ok({ status, body: out.slice(0, i) }); });
  c.stdin.end(JSON.stringify(body)); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const topics = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/quiz-bank.json'), 'utf8'));
  const bank = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
  // Only this run's topics are written, over the file as it now stands, so several runs (a topic each) can share it.
  const mine = (t) => !arg('--topic') || arg('--topic') === true || t.id === arg('--topic');
  const save = () => { const now = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {}; topics.forEach((t) => { if (!mine(t)) bank[t.id] = now[t.id] || bank[t.id] || []; });
    const out = {}; topics.forEach((t) => { out[t.id] = (bank[t.id] || []).slice().sort((x, y) => x.id.localeCompare(y.id)).map(({ _w, ...q }) => q); });
    fs.writeFileSync(FILE, '{\n' + Object.entries(out).map(([k, qs]) => `${JSON.stringify(k)}:[\n${qs.map((q) => JSON.stringify(q)).join(',\n')}\n]`).join(',\n') + '\n}\n'); };
  const stats = () => { let n = 0; topics.forEach((t) => { const qs = bank[t.id] || []; n += qs.length;
    console.log(`${t.id.padEnd(16)} ${[2, 3, 4, 5].map((d) => `d${d}:${String(qs.filter((q) => q.id[0] === String(d)).length).padStart(3)}`).join('  ')}  right answer longest ${Math.round(longest(qs) * 100)}%`); });
    console.log(`${n} questions in all · right answer longest in ${Math.round(longest(topics.flatMap((t) => bank[t.id] || [])) * 100)}% (25% is chance)`); };
  if (arg('--stats')) { stats(); process.exit(0); }

  const PER = Number(arg('--per')) || 25, only = arg('--topic'), onlyDepth = arg('--depth') && Number(arg('--depth'));
  const writeTpl = fs.readFileSync(path.join(ROOT, 'prompts/basics-questions.txt'), 'utf8'), checkTpl = fs.readFileSync(path.join(ROOT, 'prompts/basics-qcheck.txt'), 'utf8');
  const used = {}; const note = (j) => { const m = j.model || '?', u = j.usage || {}; used[m] = used[m] || [0, 0, 0]; used[m][0] += (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); used[m][1] += u.output_tokens || 0; used[m][2]++; };
  const call = async (purpose, prompt) => { for (let t = 1; t <= TRIES; t++) { try {
      const r = await post({ purpose, max_tokens: purpose === 'basics_check' ? 4096 : 8192, messages: [{ role: 'user', content: prompt }] });
      if (r.status === 429) { console.log('   (the limit on calls: waiting a minute)'); await sleep(65000); t--; continue; }
      if (r.status !== 200) throw new Error(`${r.status}: ${r.body.slice(0, 160)}`);
      const j = JSON.parse(r.body); note(j); if (process.env.BASICS_RAW) fs.appendFileSync(process.env.BASICS_RAW, `\n--- ${purpose} (${j.stop_reason || ''})\n${j.text}\n`); const m = /\[[\s\S]*\]/.exec(j.text || ''); return JSON.parse(m ? m[0] : '[]');
    } catch (e) { if (t === TRIES) { console.log('   failed: ' + e.message); return []; } await sleep(3000 * t); } } return []; };

  for (const t of topics) { if (only && only !== true && t.id !== only) continue;
    const core = Object.values(t.questions).flat(); bank[t.id] = bank[t.id] || [];
    for (const d of [2, 3, 4, 5]) { if (onlyDepth && d !== onlyDepth) continue;
      const at = () => bank[t.id].filter((q) => q.id[0] === String(d)).length;
      for (let round = 0; at() < PER && round < ROUNDS_MAX; round++) {
        const held = [...core, ...bank[t.id]], want = BATCH;
        const have = held.map((q) => `- ${q.q} (${q.opts[q.a]})`).join('\n');
        const raw = await call('basics_questions', writeTpl.replace(/\{\{topic\}\}/g, t.label).replace('{{about}}', t.desc || '').replace(/\{\{n\}\}/g, String(want)).replace('{{depth}}', DEPTHS[d]).replace('{{angles}}', ANGLES[t.id] || t.desc || '').replace('{{have}}', have));
        const why = {}, ok = [];
        raw.forEach((q) => { const f = fault(q) || (repeats(q, [...held, ...ok]) ? 'a repeat' : null); if (f) { why[f] = (why[f] || 0) + 1; return; } ok.push(q); });
        // The second reader sees each question with its options turned round, and never which one was meant.
        const turned = ok.map((q, i) => { const order = [0, 1, 2, 3].map((x) => (x + 1 + (i % 3)) % 4); return { q, order }; });
        const verdicts = turned.length ? await call('basics_check', checkTpl.replace('{{questions}}', turned.map(({ q, order }, i) => `${i + 1}. ${q.q}\n${order.map((o, k) => `   ${k}: ${q.opts[o]}`).join('\n')}\n   why: ${q.fact || ''}`).join('\n\n'))) : [];
        let kept = 0;
        turned.forEach(({ q, order }, i) => { const v = verdicts.find((x) => x && Number(x.n) === i + 1);
          if (!v) { why['not checked'] = (why['not checked'] || 0) + 1; return; }
          if (order[Number(v.pick)] !== q.a) { why['the checker picked another answer'] = (why['the checker picked another answer'] || 0) + 1; return; }
          if (v.sound !== true) { why['not sound'] = (why['not sound'] || 0) + 1; return; }
          if (at() >= PER) return;
          const c = clean(q, d); if (bank[t.id].some((x) => x.id === c.id)) return; bank[t.id].push(c); kept++; });
        save();
        console.log(`${t.id} depth ${d}: asked ${want}, written ${raw.length}, kept ${kept} (${at()} of ${PER})${Object.keys(why).length ? ' · out: ' + Object.entries(why).map(([k, n]) => `${n} ${k}`).join(', ') : ''}`);
        if (!raw.length) break;
      }
    }
  }
  save(); stats();
  let cost = 0; Object.entries(used).forEach(([m, [i, o, n]]) => { const p = Object.entries(PRICES).find(([k]) => m.includes(k)); const c = p ? (i * p[1][0] + o * p[1][1]) / 1e6 : 0; cost += c; console.log(`${m}: ${n} calls, ${i} tokens in, ${o} out${p ? `, about $${c.toFixed(2)}` : ''}`); });
  console.log(`about $${cost.toFixed(2)} in all`);
}
