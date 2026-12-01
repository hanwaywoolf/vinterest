// Records Vinterest Teams' App Store preview: thirty seconds of the app alone on The Larkspur (Apple allows only
// footage of the app itself: no phone frame, no title cards), with one short line over the foot of each part.
// 886 x 1920 at 30 fps, the size App Store Connect takes for every iPhone slot. Run after `npm run build`:
// `npm run store:teams:preview`. A server's phone: tonight's briefing, Today, a wine's card, a dish's card, a drill
// question answered, Ask Vinny, and a guest at the table. Vinny's words are written here, never fetched, as in
// scripts/teams-store-shots.mjs. Every frame the browser paints is taken at twice the phone's size (Chrome's
// screencast). Always writes video/teams-preview.webm; where a full ffmpeg is installed it also writes
// video/teams-preview.mp4, H.264 with a silent sound track, ready to upload.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PORT = 4194, W = 443, H = 960, SCALE = 2, FPS = 30, SECONDS = 30;
const OUT = path.join(ROOT, 'video/teams-preview.webm');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pwFfmpeg = () => { const dir = process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync(process.env.PLAYWRIGHT_BROWSERS_PATH) ? process.env.PLAYWRIGHT_BROWSERS_PATH : '/opt/pw-browsers';
  try { return fs.readdirSync(dir).filter((d) => d.startsWith('ffmpeg')).map((d) => path.join(dir, d, 'ffmpeg-linux')).find((f) => fs.existsSync(f)) || null; } catch (e) { return null; } };
const fullFfmpeg = () => { try { const r = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' }); return r.status === 0 && /libx264/.test(r.stdout) && /\baac\b/.test(r.stdout) ? 'ffmpeg' : null; } catch (e) { return null; } };
const run = (bin, args, feed) => new Promise((res, rej) => { const ff = spawn(bin, args, { stdio: [feed ? 'pipe' : 'ignore', 'ignore', 'inherit'] });
  ff.on('exit', (c) => (c === 0 ? res() : rej(new Error(path.basename(bin) + ' failed')))); ff.on('error', rej); if (feed) feed(ff.stdin); });

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.mjs'), 'dist', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
await wait(800);
const browser = await chromium.launch();
const url = (q) => `http://localhost:${PORT}/team/${q}`;
let vinnyAnswer = null;
try {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true, locale: 'en-GB', timezoneId: 'Europe/London' });
  await context.addInitScript(() => { window.VINTEREST_TOUR = 'off'; });
  await context.route(/^https?:\/\/(?!localhost[:/])/, (r) => r.fulfill({ contentType: 'text/plain', body: '' }));
  for (const p of ['**/tts', '**/stt']) await context.route(p, (r) => r.fulfill({ status: 503, body: '{}' }));
  await context.route('**/config', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await context.route('**/claude', async (r) => { let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const c = JSON.stringify(b.messages || '');
    const say = (o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: JSON.stringify(o) }) });
    if (b.purpose === 'team_vinny' && vinnyAnswer) { await wait(700); return say(vinnyAnswer); } // long enough to see Vinny thinking
    if (b.purpose === 'team_guest') return /SERVER:/.test(c)
      ? say({ guest: "Perfect, we'll have a glass of that.", done: true, mark: { score: 0.85, verdict: 'right', good: 'You named the wine and its price, and said why it suits the dish.', missing: '', better: "Offer the bottle too when it's a table of two." } })
      : say({ guest: "I'd love a glass of something with this, please. Nothing too heavy, something lighter. What would you suggest?", done: false });
    return r.fulfill({ status: 503, body: '{}' }); });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.warn('page error:', e.message));

  // Off camera: the manager sets tonight (a dish 86'd, a wine on feature, a note, the chef's special read from the board
  // and approved), the kitchen confirms the lamb's allergens, and the briefing goes out.
  await page.goto(url('?seed=demo&view=phone')); await page.waitForFunction(() => window.TeamLearn && TeamLearn.people().length);
  await page.evaluate(() => { const wine = (re) => (TeamData.wines().find((w) => re.test(w.producer + ' ' + w.name)) || {}).id, dish = (re) => (TeamData.dishes().find((d) => re.test(d.name)) || {}).id;
    TeamData.confirmAllergens(dish(/lamb shoulder/i), ['celery', 'fish', 'mustard', 'sulphite'], 'Head chef');
    TeamData.setTonight({ off: [dish(/cod/i)], feature: [wine(/Nyetimber/)], note: 'Table of twelve at 8. Lead with the turbot.' });
    const s = TeamShift._clean({ name: 'Roast turbot, brown butter, sea beans', description: 'Turbot on the bone, roasted, with brown butter, capers and sea beans.', price: 34, section: 'main',
      allergens: [{ code: 'fish', sure: 'stated' }, { code: 'milk', sure: 'likely' }], bottle: { id: wine(/Montmains/), why: 'Mineral and taut, with the weight for brown butter.' },
      glass: { id: wine(/Laroche/), why: 'Crisp Chablis cuts the butter and keeps the fish fresh.' }, alts: [{ id: wine(/Nyetimber/), why: 'Bubbles and acidity against the butter.' }],
      say: "Tonight's special is roast turbot with brown butter. It's lovely with a glass of the Chablis." }, 'photo'); const d = TeamShift.get(); d.specials.push(s); TeamShift.save(d); });
  await page.goto(url('?view=phone')); await page.getByTestId('tonight-edit').first().click(); await page.getByTestId('special-draft').first().waitFor();
  await page.getByTestId('special-confirm').first().click(); await page.getByTestId('special-approve').first().click(); await wait(300); await page.getByTestId('shift-send-btn').first().click(); await wait(300);
  await page.evaluate(() => TeamLearn.setMe(TeamShift.register().waiting.filter((x) => x.role === 'server')[0].id));
  await page.goto(url('?view=phone')); await page.getByTestId('team-briefing').waitFor(); await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    // The drill's questions as dealt, so the right answer can be picked; the guest's table, one that asks for a lighter glass.
    const deal = TeamLearn.deal.bind(TeamLearn); window.__dealt = []; TeamLearn.deal = (q, n) => { const d = deal(q, n); window.__dealt.push(d); return d; };
    const pick = TeamVinny.pickTable.bind(TeamVinny);
    TeamVinny.pickTable = (pid, cands, seed) => { const t = cands.find((c) => c.wish === 'light' && (TeamData.wine(c.wines[0]) || {}).glass) || pick(pid, cands, seed); window.__table = t; return t; };
    // One line over the foot of the screen, on a soft black fade, changing with a short cross-fade.
    const st = document.createElement('style');
    st.textContent = '#pv{position:fixed;left:0;right:0;bottom:0;height:230px;z-index:99999;pointer-events:none;display:flex;align-items:flex-end;justify-content:center;' +
      'padding:0 26px 62px;box-sizing:border-box;background:linear-gradient(to bottom,rgba(0,0,0,0) 0%,rgba(0,0,0,0.86) 46%,rgba(0,0,0,0.97) 100%)}' +
      '#pv span{font:500 27px/1.18 Poppins,sans-serif;letter-spacing:-0.3px;color:#fff;text-align:center;opacity:0;transform:translateY(8px);transition:opacity .28s ease,transform .28s ease}' +
      '#pv span.on{opacity:1;transform:none}#pv b{font-weight:600;color:#C9A96E}';
    document.head.appendChild(st);
    const d = document.createElement('div'); d.id = 'pv'; d.innerHTML = '<span></span>'; document.body.appendChild(d);
    window.__cap = (html) => { const s = d.firstChild; s.className = ''; setTimeout(() => { s.innerHTML = html; s.className = 'on'; }, 240); };
  });
  const caption = (html) => page.evaluate((h) => window.__cap(h), html);
  // Eases the screen's scrolling area to a share of its length, or to an element near its top.
  const scroll = (to, ms) => page.evaluate(([to, ms]) => {
    const s = [...document.querySelectorAll('[data-scroll]')].find((e) => e.scrollHeight > e.clientHeight + 10); if (!s) return;
    const el = typeof to === 'string' && document.querySelector(to), from = s.scrollTop;
    const end = el ? from + el.getBoundingClientRect().top - s.getBoundingClientRect().top - 90 : to * (s.scrollHeight - s.clientHeight), t0 = performance.now();
    const tick = (t) => { const u = Math.min(1, (t - t0) / ms), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; s.scrollTop = from + (end - from) * e; if (u < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }, [to, ms]);

  // A tab, from wherever the server is: a card or the drill sits over the tabs, so Back first.
  const tab = async (k) => { for (let n = 0; n < 3 && !(await page.getByTestId('team-tab-' + k).isVisible()); n++) await page.getByLabel('Back').first().click(); await page.getByTestId('team-tab-' + k).click(); };
  const cdp = await context.newCDPSession(page);
  const frames = [];
  let rec = false;
  cdp.on('Page.screencastFrame', (f) => { if (rec) frames.push({ t: Date.now(), data: Buffer.from(f.data, 'base64') }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await caption("Tonight's <b>briefing</b>, read by all.");
  await wait(350);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 });
  rec = true;
  const t0 = Date.now();
  const at = (s) => wait(Math.max(0, t0 + s * 1000 - Date.now()));

  // The film, second by second.
  await at(1.4); await scroll(0.5, 1400);
  await at(3.4); await page.getByTestId('briefing-ack').first().click(); await caption('Know where you <b>stand</b>.');
  await at(4.4); await scroll(0.22, 1500);
  await at(6.6); await tab('wines'); await caption('A card for every <b>wine</b>.');
  await at(7.4); await page.getByTestId('team-wine-row').first().click(); await page.getByTestId('team-wine').waitFor();
  await at(8.6); await scroll(0.35, 1700);
  await at(10.6); await tab('menu'); await caption('Pairings for every <b>dish</b>.');
  await at(11.4); await page.getByTestId('team-dish-row').filter({ hasText: /lamb shoulder/i }).first().click(); await page.getByTestId('team-dish').waitFor();
  await at(12.4); await scroll(0.62, 1800);
  await at(14.6); await tab('vinny'); await caption('A few minutes a <b>day</b>.');
  await page.getByTestId('vinny-next').getByText(/^(Start|Carry on|Practise|Take)/).last().click(); await page.getByTestId('drill-q').first().waitFor();
  await at(16.6); await page.evaluate(() => { const shown = document.querySelector('[data-testid="drill-q"]').textContent.trim(), q = [...window.__dealt].reverse().find((d) => d.q.trim() === shown);
    const text = (o) => o.textContent.replace(/^[✓✗]\s*/, '').trim(); let right = [];
    if (q && q.opts && (q.k === 'recognise' || q.mc)) right = [String(q.opts[q.a]).trim()]; else if (q) { const c = TeamLearn.choices(q); right = (c.right || []).map((k) => String(c.opts[k]).trim()); }
    [...document.querySelectorAll('[data-testid="drill-opt"]')].filter((o) => right.includes(text(o))).forEach((o) => o.click()); });
  await at(17.3); await page.getByText('Check', { exact: true }).click();
  await at(19.6); await tab('vinny'); await caption('Ask <b>Vinny</b> mid-shift.');
  await page.getByTestId('vinny-door-ask').click();
  const ask = await page.evaluate(() => {
    const { ws, ds } = TeamVinny._lines(), tag = (arr, id, p) => p + (arr.findIndex((x) => x.id === id) + 1);
    const pick = (d) => { const p = TeamData.pairing(d.id) || {}; return p.glass && TeamData.wine(p.glass.id) && TeamData.wine(p.glass.id).glass ? p : null; };
    const dish = TeamData.dishes().find((d) => /lamb/i.test(d.name) && pick(d)) || TeamData.dishes().find(pick), p = pick(dish), w = TeamData.wine(p.glass.id);
    const alt = (p.best || []).find((b) => b.id !== w.id && (TeamData.wine(b.id) || {}).bottle), aw = alt && TeamData.wine(alt.id);
    const name = dish.name.replace(/,.*$/, '').toLowerCase(), why = String(p.glass.why || '').replace(/\.?$/, '.');
    const answer = `The ${TeamData.short(w)}, ${w.glass} a glass. ${why}` + (aw ? ` For a table sharing a bottle, the ${TeamData.short(aw)} at ${aw.bottle} works too.` : '');
    return { q: `What's the best glass with the ${name}?`, answer: { answer, wines: [tag(ws, w.id, 'W'), ...(aw ? [tag(ws, aw.id, 'W')] : [])], dishes: [tag(ds, dish.id, 'D')] } };
  });
  vinnyAnswer = ask.answer;
  await at(20.2); await page.getByTestId('vinny-input').pressSequentially(ask.q, { delay: 22 });
  await page.getByTestId('vinny-input').press('Enter'); await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
  await at(24.4); await tab('vinny'); await caption('Practise on a <b>guest</b>.');
  await page.getByTestId('vinny-door-guest').click(); await page.getByTestId('guest-line').first().waitFor();
  if (await page.getByTestId('guest-help').getByText('On your own').count()) await page.getByTestId('guest-help').getByText('On your own').click();
  const reply = await page.evaluate(() => { const t = window.__table, w = TeamData.wine(t.wines[0]), why = ((TeamData.pairing(t.dish) || {}).best || []).find((b) => b.id === w.id);
    return `The ${TeamData.short(w)}, ${w.glass} a glass. ${why ? why.why : ''}`.trim(); });
  await at(25.6); await page.getByTestId('guest-reply').pressSequentially(reply, { delay: 9 });
  await page.getByText('Say', { exact: true }).click();
  await page.getByTestId('guest-mark').first().waitFor();
  await page.evaluate(() => { const m = document.querySelector('[data-testid="guest-mark"]'); if (!m) return; const s = m.closest('[data-scroll]') || [...document.querySelectorAll('div')].find((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.contains(m));
    if (!s) return; const from = s.scrollTop, end = from + m.getBoundingClientRect().bottom - s.getBoundingClientRect().bottom + 240, t0 = performance.now();
    const tick = (t) => { const u = Math.min(1, (t - t0) / 900); s.scrollTop = from + (end - from) * (1 - Math.pow(1 - u, 3)); if (u < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  const late = (Date.now() - t0) / 1000; if (late > SECONDS - 1.5) console.warn(`the guest's mark landed at ${late.toFixed(1)}s, late in the film`);
  await at(SECONDS + 0.2);
  rec = false;
  await cdp.send('Page.stopScreencast').catch(() => {});
  await context.close();

  // The browser paints when something changes, so frames arrive unevenly: lay them on a steady 30 a second,
  // each tick showing the newest frame painted by then.
  if (frames.length < 20) throw new Error('only ' + frames.length + ' frames were captured');
  const total = SECONDS * FPS, feed = (stdin) => { let i = 0;
    const write = (k) => { if (k >= total) return stdin.end(); const t = t0 + (k * 1000) / FPS; while (i + 1 < frames.length && frames[i + 1].t <= t) i++;
      if (stdin.write(frames[i].data)) setImmediate(() => write(k + 1)); else stdin.once('drain', () => write(k + 1)); };
    stdin.on('error', () => {}); write(0); };
  const input = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', 'pipe:0'];
  const pw = pwFfmpeg(), full = fullFfmpeg();
  if (pw || full) { await run(pw || full, [...input, '-c:v', 'libvpx', '-b:v', '8M', '-crf', '6', '-pix_fmt', 'yuv420p', OUT], feed);
    console.log(`Saved ${path.relative(ROOT, OUT)} (${SECONDS}s, ${frames.length} painted frames)`); }
  if (full) { const mp4 = OUT.replace(/\.webm$/, '.mp4');
    await run(full, [...input, '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100', '-vf', `scale=${W * SCALE}:${H * SCALE}`, '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.0', '-pix_fmt', 'yuv420p',
      '-r', String(FPS), '-b:v', '10M', '-maxrate', '12M', '-bufsize', '20M', '-c:a', 'aac', '-b:a', '256k', '-ar', '44100', '-shortest', '-movflags', '+faststart', mp4], feed);
    console.log(`Saved ${path.relative(ROOT, mp4)} (H.264 with a silent track, for App Store Connect)`); }
  else console.log('No ffmpeg with H.264 here: install one for the .mp4 Apple takes.');
} finally {
  await browser.close();
  server.kill();
}
