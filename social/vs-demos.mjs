// The moving screens for the "More in Vinterest" scenes of social/vs-vivino.mjs: the website's own comparison demos
// (VinterestDemo.mount in site/demo/demos.jsx: the app's real screens driven through a loop), each played once in
// real time in a 390 x 844 phone screen, zoomed to twice its size (a recording takes the viewport's pixels, never
// the device's), and recorded, then cut to JPEG frames at 30 a second in
// video/vs/demo-<kind>/ with the second playing started at in start.txt.
// Run after `npm run site:build`: node social/vs-demos.mjs [kind …]. Needs a full ffmpeg.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
// VS_SIZE=393x773 VS_OUT=video/ad records the app's own area of an iPhone 15 screen (393 x 852 less the status bar
// and the home indicator's strip), for social/trailer-ad.mjs, which draws the phone round it.
const [PW, PHH] = (process.env.VS_SIZE || '390x844').split('x').map(Number);
const OUT = path.join(ROOT, process.env.VS_OUT || 'video/vs'), PORT = 4190;
// kind: its loop in seconds, as the website plays it (data-loop in site/index.html).
const KINDS = { vsquiz: 46, vsshape: 17, vsblind: 17, vspalate: 34, vsmatch: 11, vsrules: 10, vinny: 13, vshub: 38, reveal: 60, vsscript: 14, vsarticle: 31 };
const only = process.argv.slice(2);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=${PW}">
<link rel="stylesheet" href="/site.css"><style>html,body{margin:0;width:${PW * 2}px;height:${PHH * 2}px;overflow:hidden;background:#000}
body{zoom:2}
.phone-screen{border-radius:0!important;width:${PW}px!important;height:${PHH}px!important}</style></head>
<body><div class="phone-screen"><div class="phone-app" id="app"></div></div><script src="/demo.js"></script></body></html>`;

fs.mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.mjs'), 'site-dist', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
await wait(800);
const browser = await chromium.launch();
try {
  for (const [kind, loop] of Object.entries(KINDS).filter(([k]) => !only.length || only.includes(k))) {
    const tmp = path.join(OUT, 'rec-' + kind);
    fs.rmSync(tmp, { recursive: true, force: true });
    const context = await browser.newContext({ viewport: { width: PW * 2, height: PHH * 2 }, deviceScaleFactor: 1, recordVideo: { dir: tmp, size: { width: PW * 2, height: PHH * 2 } } });
    const t0 = Date.now();
    const page = await context.newPage();
    await page.route(`http://localhost:${PORT}/__demo.html`, (r) => r.fulfill({ contentType: 'text/html', body: PAGE }));
    await page.goto(`http://localhost:${PORT}/__demo.html`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => window.VinterestDemo);
    // VS_PRE is run in the page before the demo mounts (the ad trailer has the story scan the hero's bottle), and
    // VS_AS names the folder it's kept in.
    if (process.env.VS_PRE) await page.evaluate(process.env.VS_PRE);
    await page.evaluate((kind) => { window.__api = window.VinterestDemo.mount(document.getElementById('app'), kind); window.__api.update(0); }, kind);
    await wait(2500); // the screen settles on its first frame
    const start = (Date.now() - t0) / 1000;
    // p from 0 to 1 over the loop, on the page's own frames, as site.js plays it.
    await page.evaluate((loop) => new Promise((done) => { const s = performance.now();
      const tick = () => { const p = Math.min(1, (performance.now() - s) / (loop * 1000)); window.__api.update(p); if (p < 1) requestAnimationFrame(tick); else done(); };
      requestAnimationFrame(tick); }), loop);
    await wait(2500); // the last frame held
    await context.close();
    const webm = fs.readdirSync(tmp).find((f) => f.endsWith('.webm'));
    const dir = path.join(OUT, 'demo-' + (process.env.VS_AS || kind));
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
    const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', path.join(tmp, webm), '-vf', 'fps=30', '-q:v', '3', path.join(dir, '%05d.jpg')]);
    if (r.status) throw new Error('ffmpeg: ' + r.stderr);
    fs.writeFileSync(path.join(dir, 'start.txt'), start.toFixed(2));
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log(kind, fs.readdirSync(dir).length - 1, 'frames, playing from', start.toFixed(2) + 's');
  }
} finally { await browser.close(); server.kill(); }
