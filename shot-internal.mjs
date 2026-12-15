import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 1400 } });
const errs=[]; p.on('pageerror', e => errs.push(e.message));
await p.route('**/api/country', r => r.fulfill({ contentType: 'application/json', body: '{}' }));
await p.route('**/api/internal-notes', r => { const o = r.request().postDataJSON().op; r.fulfill({ contentType: 'application/json', body: JSON.stringify(o === 'list' ? { notes: [], user: 'martin' } : { prospects: [] }) }); });
await p.goto('http://localhost:4174/internal'); await p.waitForTimeout(800);
await p.screenshot({ path: process.argv[2] }); await p.evaluate(() => document.querySelector('#martin').scrollIntoView()); await p.locator('[data-backlog] a').nth(5).click(); await p.waitForTimeout(200); await p.screenshot({ path: process.argv[3] }); console.log(errs); await b.close();
