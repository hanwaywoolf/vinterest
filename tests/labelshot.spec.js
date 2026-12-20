// The bottle's picture from the user's own label scan (LabelShot, pwa-labelshot.js): the label is
// found in the photo, corrected and kept on this phone as the bottle's picture in the Signature
// heroes; the shot is rated out of 100 as a side quest with one tip, a clean one earns XP once,
// "Retake the photo" changes only the picture; a bottle with no photo of theirs can show one the
// Worker's /bottle-photo found on the web.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { stubNetwork, makeDeterministic, seedLocalStorage } = require('./helpers');

const BASE = 'http://localhost:4173';
const ARDANZA = fs.readFileSync(path.join(__dirname, '..', 'team', 'labels', 'ardanza.jpg'));
const WINE = { name: 'Viña Ardanza Reserva', confidence: 'high', producer: 'La Rioja Alta', vintage: 2016, region: 'Rioja', country: 'Spain',
  type: 'red', grapes: ['Tempranillo', 'Garnacha'], grapes_basis: 'label', body: 0.65, tannins: 0.6, acidity: 0.6, sweetness: 0.05, price_usd: 40 };

async function user(context, page, opts = {}) {
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_age_ok: '1', vinterest_region: 'uk', vinterest_country: 'United Kingdom',
    vinterest_prefs: JSON.stringify({ types: ['red'], budget: 'mid', experience: 'casual' }), ...(opts.seed || {}) });
  await stubNetwork(context, { claudeText: (b) => (b.purpose === 'label_scan' ? JSON.stringify(WINE) : '') });
}

test('a shot is rated from six checks, with one tip; a photo with no label in it is told so', async ({ context, page }) => {
  await user(context, page);
  await page.goto(`${BASE}/#home`);
  const out = await page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/jpeg;base64,' + b64; await img.decode();
    const real = LabelShot.look(img);
    const blank = document.createElement('canvas'); blank.width = 400; blank.height = 500;
    const x = blank.getContext('2d'); x.fillStyle = '#3a2a20'; x.fillRect(0, 0, 400, 500);
    const none = LabelShot.look(blank);
    // A clean, square-on label in good light.
    const clean = document.createElement('canvas'); clean.width = 400; clean.height = 500;
    const y = clean.getContext('2d'); y.fillStyle = '#20140e'; y.fillRect(0, 0, 400, 500); y.fillStyle = '#f4efe6'; y.fillRect(40, 50, 320, 400);
    y.fillStyle = '#1a1a1a'; y.font = 'bold 40px serif'; for (let i = 0; i < 7; i++) y.fillText('VIÑA ARDANZA ' + i, 60, 110 + i * 50);
    return { real: real.r, photo: !!real.p, none: none.r, nonePhoto: none.p, clean: LabelShot.look(clean).r };
  }, ARDANZA.toString('base64'));
  expect(out.photo).toBe(true);
  expect(Object.keys(out.real.parts)).toEqual(['found', 'fill', 'straight', 'centre', 'sharp', 'lit']);
  expect(out.real.parts.found).toBe(1);
  expect(out.real.score).toBeGreaterThan(40);
  expect(out.real.tip).toMatch(/\.$/);
  expect(out.none.parts.found).toBe(0);
  expect(out.none.tip).toMatch(/couldn't find the label/);
  expect(out.nonePhoto).toBeNull();
  expect(out.clean.score).toBeGreaterThanOrEqual(80);
  expect(out.clean.score).toBeGreaterThan(out.real.score - 30);
});

test('a label scan becomes the bottle\'s picture, the result rates the shot, and a retake changes only the picture', async ({ context, page }) => {
  await user(context, page);
  await page.goto(`${BASE}/#camera`);
  await expect(page.getByTestId('scan-caption')).toContainText('this photo becomes your bottle\'s picture');
  await page.getByTestId('scan-file').setInputFiles({ name: 'ardanza.jpg', mimeType: 'image/jpeg', buffer: ARDANZA });
  const card = page.getByTestId('label-shot');
  await expect(card).toBeVisible({ timeout: 15000 });
  await expect(card).toContainText(/Label shot/i);
  const kept = await page.evaluate(() => { const w = WineHistory.getAll()[0]; return { own: LabelShot.own(w), r: LabelShot.ratingFor(w), count: LabelShot.stats().count, scans: Entitlement.scansLeft() }; });
  expect(kept.own).toBe(true);
  expect(kept.count).toBe(1);
  // Retake: the camera opens as a retake (no mode buttons), and a new photo replaces the picture
  // without a scan: no Claude call and no scan counted.
  const calls = [];
  page.on('request', (r) => { if (r.url().includes('/claude')) { try { const p = JSON.parse(r.postData() || '{}').purpose; if (p === 'label_scan') calls.push(p); } catch (e) {} } });
  await page.getByTestId('label-retake').click();
  await expect(page.locator('#root')).toContainText('Retake the label');
  await expect(page.getByTestId('scan-modes')).toHaveCount(0);
  await page.getByTestId('scan-file').setInputFiles({ name: 'ardanza.jpg', mimeType: 'image/jpeg', buffer: ARDANZA });
  await expect(page.getByTestId('label-shot')).toBeVisible();
  const after = await page.evaluate(() => ({ count: LabelShot.stats().count, scans: Entitlement.scansLeft(), wines: WineHistory.getAll().length }));
  expect(after).toEqual({ count: 2, scans: kept.scans, wines: 1 });
  expect(calls).toEqual([]);
  // Home's hero shows the label in place of the drawn bottle.
  await page.goto(`${BASE}/#home`);
  await expect(page.getByTestId('home-hero').getByTestId('sig-print')).toBeVisible();
  // The photo stays on the phone: never in a backup.
  const backup = await page.evaluate(() => JSON.stringify(Backup.exportData()));
  expect(backup).not.toContain('data:image');
});

test('a clean shot earns XP once per wine', async ({ context, page }) => {
  await user(context, page);
  await page.goto(`${BASE}/#home`);
  const out = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 400; c.height = 500;
    const y = c.getContext('2d'); y.fillStyle = '#20140e'; y.fillRect(0, 0, 400, 500); y.fillStyle = '#f4efe6'; y.fillRect(40, 50, 320, 400);
    y.fillStyle = '#1a1a1a'; y.font = 'bold 40px serif'; for (let i = 0; i < 7; i++) y.fillText('VIÑA ARDANZA ' + i, 60, 110 + i * 50);
    const w = { name: 'Viña Ardanza Reserva', vintage: 2016, type: 'red' };
    WineHistory.track(w);
    const before = XPSystem.get().total;
    LabelShot.take(c); const first = LabelShot.keep(w);
    LabelShot.take(c); LabelShot.keep(w);
    return { score: first.r.score, gained: XPSystem.get().total - before, streak: LabelShot.stats().streak };
  });
  expect(out.score).toBeGreaterThanOrEqual(80);
  expect(out.gained).toBe(25);
  expect(out.streak).toBe(2);
});

test('a bottle with no photo of theirs shows one the web search found, asked once', async ({ context, page }) => {
  await user(context, page, { seed: { vinterest_wines: JSON.stringify([{ ...WINE, rating: 92, date: '2026-12-01T10:00:00Z' }]) } });
  await context.addInitScript(() => { window.VINTEREST_BOTTLE_WEB = 'real'; });
  let asked = 0;
  const PIC = 'https://shop.example/ardanza-2016.jpg';
  await context.route('**/bottle-photo', (route) => { asked++; route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ found: true, image: PIC, page: 'https://shop.example/ardanza' }) }); });
  await context.route(PIC, (route) => route.fulfill({ status: 200, contentType: 'image/jpeg', body: ARDANZA }));
  await page.goto(`${BASE}/#home`);
  await expect(page.getByTestId('home-hero').getByTestId('sig-print').locator('img')).toHaveAttribute('src', PIC);
  await page.reload();
  await expect(page.getByTestId('home-hero').getByTestId('sig-print')).toBeVisible();
  expect(asked).toBe(1);
});
