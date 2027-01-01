// Content from the live site (RemoteContent, pwa-remote.js): the build publishes each region's question bank as
// its own file with an index of hashes, and the app fetches a region once, keeps it, and uses its copy offline.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { stubNetwork, makeDeterministic, seedLocalStorage } = require('./helpers');
const BASE = 'http://localhost:4173';

test('the build publishes each region with its count and hash, and the app fetches one, keeps it and reads it offline', async ({ context, page }) => {
  const index = JSON.parse(fs.readFileSync(path.join(__dirname, '../dist/content/index.json'), 'utf8'));
  const bank = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/region-deep.json'), 'utf8'));
  expect(Object.keys(index.regions).sort()).toEqual(Object.keys(bank).filter((k) => bank[k].length).sort());
  expect(index.regions.Bordeaux.count).toBe(bank.Bordeaux.length);
  expect(index.regions.Bordeaux.depths.reduce((a, b) => a + b, 0)).toBe(bank.Bordeaux.length);
  await makeDeterministic(page); await seedLocalStorage(page, {}); await stubNetwork(context);
  await page.goto(`${BASE}/?demo=1#home`);
  const first = await page.evaluate(async () => { const qs = await RemoteContent.region('Bordeaux'); return { n: qs.length, ok: qs.every((q) => q.id && q.q && q.opts.length === 4 && Number.isInteger(q.a)) }; });
  expect(first).toEqual({ n: bank.Bordeaux.length, ok: true });
  // With the site out of reach, the kept copy answers; a region never fetched has nothing.
  await context.route('**/content/**', (r) => r.abort());
  expect(await page.evaluate(async () => (await RemoteContent.region('Bordeaux')).length)).toBe(bank.Bordeaux.length);
  expect(await page.evaluate(async () => RemoteContent.region('Nowhere'))).toBeNull();
});
