// Vinterest Teams' store screenshots (docs/teams-store.md), from the built app on The Larkspur: the iPhone at Apple's
// 6.9-inch size (1320 × 2868) and 6.3-inch size (1206 × 2622), the iPad at 13-inch (2064 × 2752) and an Android phone at 1080 × 2160 (Google wants no
// side more than twice the other, so the iPhone pictures can't be used there). Vinny's words are written here, never
// fetched, as in scripts/site-teams-shots.mjs; nothing calls the network.
//   npm run build && npm run store:teams:shots      → assets/teams/store/{iphone,ipad,android}/NN-name.jpg
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const OUT = 'assets/teams/store', port = 4193;
const server = spawn('node', ['scripts/serve.mjs', 'dist', String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch();
const errors = [];
const url = (q) => `http://localhost:${port}/team/${q}`;
let vinnyAnswer = null; // Ask Vinny's answer, written from the list in the page before the question is sent

// A context with the network answered: Vinny's guest and a question, and nothing else.
async function context(viewport, scale) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { window.VINTEREST_TOUR = 'off'; });
  for (const p of ['**/tts', '**/stt']) await ctx.route(p, (r) => r.fulfill({ status: 503, body: '{}' }));
  await ctx.route('**/config', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await ctx.route('**/claude', (r) => { let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const c = JSON.stringify(b.messages || '');
    const say = (o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: JSON.stringify(o) }) });
    if (b.purpose === 'team_vinny' && vinnyAnswer) return say(vinnyAnswer);
    if (b.purpose === 'team_guest') return /SERVER:/.test(c)
      ? say({ guest: "Perfect, we'll have a glass of that.", done: true, mark: { score: 0.85, verdict: 'right', good: 'You named the wine and its price, and said why it suits the dish.', missing: '', better: "Offer the bottle too when it's a table of two." } })
      : say({ guest: "I'd love a glass of something with this, please. Nothing too heavy, something lighter. What would you suggest?", done: false });
    return r.fulfill({ status: 503, body: '{}' }); });
  return ctx;
}

// Tonight as a manager would set it: a dish 86'd, a wine on feature, a note and the chef's special read from a photo.
async function tonight(page) {
  await page.evaluate(() => { const wine = (re) => (TeamData.wines().find((w) => re.test(w.producer + ' ' + w.name)) || {}).id, dish = (re) => (TeamData.dishes().find((d) => re.test(d.name)) || {}).id;
    // The kitchen has confirmed the braised lamb's allergens (its salsa verde has anchovy and mustard), so its card shows them.
    TeamData.confirmAllergens(dish(/lamb shoulder/i), ['celery', 'fish', 'mustard', 'sulphite'], 'Head chef');
    TeamData.setTonight({ off: [dish(/cod/i)], feature: [wine(/Nyetimber/)], note: 'Table of twelve at 8. Lead with the turbot.' });
    const s = TeamShift._clean({ name: 'Roast turbot, brown butter, sea beans', description: 'Turbot on the bone, roasted, with brown butter, capers and sea beans.', price: 34, section: 'main',
      allergens: [{ code: 'fish', sure: 'stated' }, { code: 'milk', sure: 'likely' }], bottle: { id: wine(/Montmains/), why: 'Mineral and taut, with the weight for brown butter.' },
      glass: { id: wine(/Laroche/), why: 'Crisp Chablis cuts the butter and keeps the fish fresh.' }, alts: [{ id: wine(/Nyetimber/), why: 'Bubbles and acidity against the butter.' }],
      say: "Tonight's special is roast turbot with brown butter. It's lovely with a glass of the Chablis." }, 'photo'); const d = TeamShift.get(); d.specials.push(s); TeamShift.save(d); });
}

// Picks the right answer to the drill question on screen: the question as it was dealt (recorded by the wrapper on
// TeamLearn.deal), its right option, or its right pills, then Check.
async function answerRight(page) {
  await page.evaluate(() => { const shown = document.querySelector('[data-testid="drill-q"]').textContent.trim(), q = [...window.__dealt].reverse().find((d) => d.q.trim() === shown);
    const opts = [...document.querySelectorAll('[data-testid="drill-opt"]')], text = (o) => o.textContent.replace(/^[✓✗]\s*/, '').trim();
    let right = [];
    if (q && q.opts && (q.k === 'recognise' || q.mc)) right = [String(q.opts[q.a]).trim()];
    else if (q) { const c = TeamLearn.choices(q); right = (c.right || []).map((k) => String(c.opts[k]).trim()); }
    opts.filter((o) => right.includes(text(o))).forEach((o) => o.click()); });
  await page.getByText('Check', { exact: true }).click();
}

// Ask Vinny's question and answer, from The Larkspur's own list: the dish's first pick by the glass, with its reason.
function askVinny() {
  const { ws, ds } = TeamVinny._lines(), tag = (arr, id, p) => p + (arr.findIndex((x) => x.id === id) + 1);
  const pick = (d) => { const p = TeamData.pairing(d.id) || {}; return p.glass && TeamData.wine(p.glass.id) && TeamData.wine(p.glass.id).glass ? p : null; };
  const dish = TeamData.dishes().find((d) => /lamb/i.test(d.name) && pick(d)) || TeamData.dishes().find(pick), p = pick(dish), w = TeamData.wine(p.glass.id);
  const alt = (p.best || []).find((b) => b.id !== w.id && (TeamData.wine(b.id) || {}).bottle), aw = alt && TeamData.wine(alt.id);
  const name = dish.name.replace(/,.*$/, '').toLowerCase(), why = String(p.glass.why || '').replace(/\.?$/, '.');
  const answer = `The ${TeamData.short(w)}, ${w.glass} a glass. ${why}` + (aw ? ` For a table sharing a bottle, the ${TeamData.short(aw)} at ${aw.bottle} works too.` : '');
  return { q: `What's the best glass with the ${name}?`, answer: { answer, wines: [tag(ws, w.id, 'W'), ...(aw ? [tag(ws, aw.id, 'W')] : [])], dishes: [tag(ds, dish.id, 'D')] } };
}

async function shoot(name, { viewport, scale, tablet }) {
  const dir = path.join(OUT, name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const ctx = await context(viewport, scale), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  let n = 0;
  const snap = async (label) => { await page.waitForTimeout(450); const f = path.join(dir, `${String(++n).padStart(2, '0')}-${label}.jpg`); await page.screenshot({ path: f, type: 'jpeg', quality: 90 }); console.log(f); };
  const top = () => page.evaluate(() => { const s = document.querySelector('[data-scroll]'); if (s) s.scrollTop = 0; });
  const view = tablet ? '' : '?view=phone';
  await page.goto(url(`?seed=demo${tablet ? '' : '&view=phone'}`)); await page.waitForFunction(() => window.TeamLearn && TeamLearn.people().length);
  await tonight(page);

  if (tablet) {
    // The manager's console on an iPad: the dashboard, then the team.
    await page.goto(url('?view=console')); await page.waitForTimeout(800); await snap('console');
  }
  // The manager reads the chef's special, checks the allergens and sends the briefing.
  await page.goto(url('?view=phone' + (tablet ? '' : ''))); await page.getByTestId('tonight-edit').first().click(); const draft = page.getByTestId('special-draft').first(); await draft.waitFor();
  await page.evaluate(() => { const s = document.querySelector('[data-scroll]'), d = document.querySelector('[data-testid="special-draft"]'); if (s && d) s.scrollTop += d.getBoundingClientRect().top - s.getBoundingClientRect().top - 12; });
  if (!tablet) await snap('special');
  await page.getByTestId('special-confirm').first().click(); await page.getByTestId('special-approve').first().click(); await page.waitForTimeout(300); await page.getByTestId('shift-send-btn').first().click(); await page.waitForTimeout(300);

  // A server's phone: the briefing over the app, Today, a wine's card, a drill question, a guest at the table.
  await page.evaluate(() => TeamLearn.setMe(TeamShift.register().waiting.filter((x) => x.role === 'server')[0].id));
  await page.goto(url(view)); await page.getByTestId('team-briefing').waitFor(); await snap('briefing');
  await page.getByTestId('briefing-ack').first().click(); await page.getByTestId('team-tab-today').waitFor(); await top(); await snap('today');
  await page.getByTestId('team-tab-wines').click(); await top(); await page.getByTestId('team-wine-row').first().click(); await page.getByTestId('team-wine').waitFor(); await snap('card');
  // A dish's card: the lamb, with its pairings and allergens.
  await page.goto(url(view)); await page.getByTestId('team-tab-menu').click(); await top(); await page.getByTestId('team-dish-row').filter({ hasText: /lamb shoulder/i }).first().click(); await page.getByTestId('team-dish').waitFor(); await top(); await snap('dish');
  // A drill question, then its answer, picked right from the question as it was dealt.
  await page.goto(url(view)); await page.evaluate(() => { const deal = TeamLearn.deal.bind(TeamLearn); window.__dealt = []; TeamLearn.deal = (q, n) => { const d = deal(q, n); window.__dealt.push(d); return d; }; });
  await page.getByTestId('team-tab-vinny').click(); await top();
  await page.getByTestId('vinny-next').getByText(/^(Start|Carry on|Practise|Take)/).last().click(); await page.getByTestId('drill-q').first().waitFor(); await snap('drill');
  await answerRight(page); await page.getByTestId('drill-result').waitFor(); await top(); await snap('answer');
  await page.goto(url(view)); await page.getByTestId('team-tab-vinny').click(); await page.getByTestId('vinny-doors').waitFor();
  // The table played is one that asks for a lighter glass, as the guest's scripted line does; the reply is that table's
  // own wine, at its glass price, with the pairing's reason, read from the app.
  await page.evaluate(() => { const pick = TeamVinny.pickTable.bind(TeamVinny);
    TeamVinny.pickTable = (pid, cands, seed) => { const t = cands.find((c) => c.wish === 'light' && (TeamData.wine(c.wines[0]) || {}).glass) || pick(pid, cands, seed); window.__table = t; return t; }; });
  await page.getByTestId('vinny-door-guest').click(); await page.getByTestId('guest-line').first().waitFor();
  const reply = await page.evaluate(() => { const t = window.__table, w = TeamData.wine(t.wines[0]), why = ((TeamData.pairing(t.dish) || {}).best || []).find((b) => b.id === w.id);
    return `The ${TeamData.short(w)}, ${w.glass} a glass. ${why ? why.why : ''}`.trim(); });
  if (await page.getByTestId('guest-help').getByText('On your own').count()) await page.getByTestId('guest-help').getByText('On your own').click();
  await page.getByTestId('guest-reply').fill(reply); await page.getByText('Say', { exact: true }).click();
  await page.getByTestId('guest-mark').first().waitFor(); await page.evaluate(() => { const m = document.querySelector('[data-testid="guest-mark"]'); m && m.scrollIntoView({ block: 'end' }); }); await snap('guest');
  // Ask Vinny mid-shift: a glass for a dish, answered from the list's own pairing.
  await page.goto(url(view)); await page.getByTestId('team-tab-vinny').click(); await page.getByTestId('vinny-door-ask').click();
  const ask = await page.evaluate(askVinny); vinnyAnswer = ask.answer;
  await page.getByTestId('vinny-input').fill(ask.q); await page.getByTestId('vinny-input').press('Enter');
  await page.getByTestId('vinny-answer').waitFor(); await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur()); await snap('ask');
  await ctx.close();
}

try {
  await shoot('iphone', { viewport: { width: 440, height: 956 }, scale: 3 });
  await shoot('iphone-6.3', { viewport: { width: 402, height: 874 }, scale: 3 }); // App Store Connect's 6.1/6.3-inch slot: 1206 × 2622
  await shoot('ipad', { viewport: { width: 1032, height: 1376 }, scale: 2, tablet: true });
  await shoot('android', { viewport: { width: 400, height: 800 }, scale: 2.7 });
  await feature();
} finally { await browser.close(); server.kill(); }

// Google Play's feature graphic (1024 × 500): the Teams logo as vinterest.team draws it, one line in the console's light
// type, and the app's own Today in a phone, from the iPhone picture just taken. Served from dist so the fonts load.
async function feature() {
  const shot = 'store-feature-today.jpg'; fs.copyFileSync(path.join(OUT, 'iphone', '03-today.jpg'), path.join('dist', shot));
  fs.writeFileSync('dist/store-feature.html', `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/fonts/fonts.css"><style>
    *{box-sizing:border-box;margin:0} body{width:1024px;height:500px;overflow:hidden;background:#000;color:#fff;font-family:Poppins,sans-serif;position:relative}
    .glow{position:absolute;right:-120px;top:-160px;width:720px;height:720px;background:radial-gradient(50% 50% at 50% 50%,rgba(201,169,110,.20),transparent 70%)}
    .copy{position:absolute;left:72px;top:0;bottom:0;width:520px;display:flex;flex-direction:column;justify-content:center;gap:26px}
    .tlogo{display:inline-block;--h:30px;--imgH:calc(var(--h)/.634);--imgW:calc(var(--imgH)*4.848);--w:calc(var(--imgW)*.919);width:var(--w)}
    .tlogo .mark{width:var(--w);height:var(--h);overflow:hidden;position:relative}
    .tlogo .mark img{position:absolute;left:calc(var(--imgW)*-.0378);top:calc(var(--imgH)*-.183);width:var(--imgW);height:var(--imgH);max-width:none;filter:invert(1)}
    .tlogo .word{margin-left:calc(var(--w)*.02);width:calc(var(--w)*.96);display:flex;justify-content:space-between;font-size:calc(var(--h)*.55);font-weight:500;color:#E8536B;line-height:1;margin-top:5px}
    h1{font-weight:300;font-size:46px;line-height:1.12;letter-spacing:-.01em} h1 b{font-weight:500;color:#C9A96E}
    p{font-size:19px;color:rgba(255,255,255,.72);line-height:1.45;font-weight:400}
    .phone{position:absolute;right:86px;top:44px;width:250px;border-radius:34px;border:7px solid #1c1c1c;box-shadow:0 0 0 1px rgba(255,255,255,.14),0 30px 80px rgba(0,0,0,.6);overflow:hidden;transform:rotate(4deg)}
    .phone img{display:block;width:100%}
  </style><div class="glow"></div>
  <div class="copy"><div class="tlogo"><div class="mark"><img src="/logo.png" alt=""></div><div class="word"><span>T</span><span>E</span><span>A</span><span>M</span><span>S</span></div></div>
    <h1>Wine training for <b>your whole floor.</b></h1><p>Your own list and menu, a few minutes a day.</p></div>
  <div class="phone"><img src="/${shot}" alt=""></div>`);
  const pg = await browser.newPage({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
  await pg.goto(`http://localhost:${port}/store-feature.html`); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
  const f = path.join(OUT, 'play-feature-graphic.png'); await pg.screenshot({ path: f }); await pg.close(); console.log(f);
}
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
