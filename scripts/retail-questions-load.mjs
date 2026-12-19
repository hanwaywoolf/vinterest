// Vinterest Store (docs/store.md "Training"): puts the training bank in Supabase's `retail_questions`.
//
//   node scripts/retail-questions-load.mjs --report    says what would be loaded
//   node scripts/retail-questions-load.mjs --sync      upserts every question (SUPABASE_URL, SUPABASE_FEEDS_KEY)
//
// The bank is the questions written with each course (data/retail-training.json, depth 1) and those the questions
// script added (intake/store-training/questions.json). Rows are upserted by course and id, never deleted: a question
// is taken out of play by setting `active` false in the database, so nobody's progress points at nothing.
import fs from 'node:fs';
import { FILE, training, seeds, row } from './retail-questions.mjs';

const base = process.env.SUPABASE_URL, key = process.env.SUPABASE_FEEDS_KEY, sync = process.argv.includes('--sync');
const T = training(), bank = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {}, rows = [], lines = [];
for (const c of T.courses) { const mine = seeds(c), ids = new Set(mine.map((q) => q.id)), all = mine.concat((bank[c.id] || []).filter((q) => !ids.has(q.id)));
  all.forEach((q) => rows.push(row(c.id, q))); lines.push(`- ${c.title}: ${all.length} (${[1, 2, 3, 4, 5].map((d) => all.filter((q) => q.d === d).length).join(', ')} by depth)`); }
let out = `**Store questions**: ${rows.length} in the bank\n\n${lines.join('\n')}\n`;
if (sync) {
  if (!base || !key) { console.error('SUPABASE_URL and SUPABASE_FEEDS_KEY are needed to sync'); process.exit(2); }
  for (let i = 0; i < rows.length; i += 200) { const r = await fetch(`${base}/rest/v1/retail_questions?on_conflict=course,id`, { method: 'POST', headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json', prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows.slice(i, i + 200)) });
    if (!r.ok) { console.error(`retail_questions: ${r.status} ${(await r.text()).slice(0, 300)}`); process.exit(1); } }
  out += `\nLoaded into Supabase.\n`;
}
console.log(out); fs.writeFileSync('store-questions-report.md', out);
