// The pictures under the phones on ginterest.app (gin/site/shots/): each is the app's demo at the screen that phone
// opens, so the picture a visitor sees first is the one the live app then replaces. Run after `npm run build`:
// `npm run gin:site:shots`. PW_CHROMIUM names a Chromium when the one this Playwright wants isn't installed.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), OUT = path.join(ROOT, 'gin/site/shots'), PORT = 4185;
const SHOTS = [['story', '#/story/empress-1908', 'flavour'], ['gin', '#/gin/roku'], ['menu', '#/demo/menu'], ['shelf', '#/shelf'], ['dna', '#/dna'], ['wheel', '#/learn/guide']];
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.mjs'), 'dist', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
try {
  for (const [name, hash, scene] of SHOTS) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, reducedMotion: 'reduce' });
    await context.route(/^https?:\/\/(?!localhost[:/])/, (route) => route.fulfill({ contentType: 'text/plain', body: '' }));
    const page = await context.newPage();
    await page.goto(`http://localhost:${PORT}/gin/?demo=1${hash}`);
    await page.waitForSelector('[data-testid=gin-root]', { state: 'attached' }); await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: '.bubbles{display:none !important}' });
    if (scene) { const st = page.getByTestId('gin-story'); for (let i = 0; i < 10 && (await st.getAttribute('data-scene')) !== scene; i++) { const r = await st.boundingBox(); await page.mouse.click(r.x + r.width * 0.8, r.y + r.height * 0.5); await page.waitForTimeout(300); } }
    if (name === 'wheel') await page.evaluate(() => { document.querySelector('[data-testid=gin-wheel]').scrollIntoView(); window.scrollBy(0, -22); });
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 82 });
    console.log('Saved', name + '.jpg');
    await context.close();
  }
} finally { await browser.close(); server.kill(); }
