// Vinterest Store (docs/store.md "Lessons for every step"): writes the lessons for steps 2 to 5 of each training course,
// each from the questions that step asks, so the lessons teach what the questions test.
//
//   npm run store:lessons                     every course and step that has none yet
//   npm run store:lessons -- --course red     one course;  --depth 3  one step;  --again  write over what is there
//
// Billed: one call a course and step to the deployed Worker's /claude (VINTEREST_API_ORIGIN picks which deploy;
// purpose retail_lessons, prompts/retail-lessons.txt). What passes `fit` here is kept in data/retail-lessons.json,
// saved after every call, and ships in the app as fixed text: no call when someone reads them.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { FILE as BANK, brief, training } from './retail-questions.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data/retail-lessons.json');
const API = process.env.VINTEREST_API_ORIGIN || 'https://vinterest.pages.dev';
const STEPS = { wine: ['The basics', 'Grapes and styles', 'Places and labels', 'Food and occasions', 'Telling wines apart'], counter: ['Everyday questions', 'Serving and keeping', 'How much and what to bring', 'Harder requests', 'Unsure customers'] };
const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, 3).join('-').slice(0, 20);
const text = (s) => String(s == null ? '' : s).replace(/["“”]/g, "'").replace(/\s+/g, ' ').trim();

/* The lessons as kept, or null. Three or so, each a short title and three to five plain points; nothing about a market. */
export function fit(rows, depth) {
  fit.why = 'count'; if (!Array.isArray(rows) || rows.length < 2 || rows.length > 4) return null;
  const out = [], ids = new Set();
  for (const r of rows) {
    const title = text(r && r.title), points = (r && Array.isArray(r.points) ? r.points : []).map(text).filter((p) => p.length >= 12);
    fit.why = 'shape: ' + title; if (!title || title.split(' ').length > 8 || points.length < 3 || points.length > 6) return null;
    fit.why = 'long point'; if (points.some((p) => p.split(' ').length > 46)) return null;
    fit.why = 'words';
    const all = [title, ...points].join(' ');
    if (/[$£€]\s?\d|\b\d{2,3}\s?(points|pts)\b|\b(LCBO|Ontario|VQA|dearest|dearer|quiz|right answer|wrong answer)\b|—/i.test(all)) return null;
    let id = `${depth}-${slug(title)}`; while (ids.has(id)) id += 'x'; ids.add(id);
    out.push({ id, title, points });
  }
  return out;
}

const post = (body) => new Promise((ok, no) => { const c = spawn('curl', ['-sS', '-m', '300', '-X', 'POST', `${API}/claude`, '-H', 'Content-Type: application/json', '-H', `Origin: ${API}`, '--data-binary', '@-', '-w', '\n%{http_code}']);
  let out = '', err = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { err += d; });
  c.on('close', () => { const i = out.lastIndexOf('\n'), status = Number(out.slice(i + 1)); if (!status) return no(new Error(err.trim() || 'no answer')); ok({ status, body: out.slice(0, i) }); });
  c.stdin.end(JSON.stringify(body)); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let calls = 0, tin = 0, tout = 0;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const T = training(), bank = JSON.parse(fs.readFileSync(BANK, 'utf8')), have = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
  const prompt = fs.readFileSync(path.join(ROOT, 'prompts/retail-lessons.txt'), 'utf8');
  const only = arg('--course'), one = arg('--depth') ? Number(arg('--depth')) : null;
  for (const c of T.courses) {
    if (only && c.id !== only) continue;
    for (let d = 2; d <= 5; d++) {
      if (one && d !== one) continue;
      if (have[c.id] && have[c.id][d] && !arg('--again')) continue;
      const qs = (bank[c.id] || []).filter((q) => q.d === d); if (!qs.length) { console.log(`${c.id} ${d}: no questions yet`); continue; }
      const step = (c.tier === 'counter' ? STEPS.counter : STEPS.wine)[d - 1];
      const content = prompt.replace('{{title}}', c.title).replace('{{line}}', c.line).replace('{{depth}}', d).replace('{{step}}', step).replace('{{brief}}', brief(c, d))
        .replace('{{lessons}}', c.lessons.map((l) => `- ${l.title}: ${l.points.join(' ')}`).join('\n'))
        .replace('{{questions}}', qs.map((q) => `- ${q.q} Right: ${q.o[0]}. Why: ${q.w}`).join('\n'));
      let kept = null;
      for (let t = 1; t <= 3 && !kept; t++) {
        try {
          const r = await post({ purpose: 'retail_lessons', max_tokens: 4096, messages: [{ role: 'user', content }] });
          if (r.status === 429) { await sleep(65000); t--; continue; }
          if (r.status !== 200) throw new Error(`${r.status}: ${r.body.slice(0, 200)}`);
          const j = JSON.parse(r.body), m = /\[[\s\S]*\]/.exec(j.text || ''), u = j.usage || {}; calls++; tin += (u.input_tokens || 0) + (u.cache_read_input_tokens || 0); tout += u.output_tokens || 0;
          const got = JSON.parse(m ? m[0] : '[]'); kept = fit(got, d); if (!kept) console.log(`  ${c.id} ${d}: try ${t} didn't pass (${fit.why})`);
        } catch (e) { console.log(`  ${c.id} ${d}: ${e.message}`); await sleep(3000); }
      }
      if (!kept) { console.log(`${c.id} ${d}: left without lessons`); continue; }
      (have[c.id] = have[c.id] || {})[d] = kept; fs.writeFileSync(OUT, JSON.stringify(have, null, 1) + '\n');
      console.log(`${c.id} ${d}: ${kept.map((l) => l.title).join(' · ')}`);
    }
  }
  console.log(`${calls} calls, ${tin} tokens in, ${tout} out`);
}
