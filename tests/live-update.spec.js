// Live updates (LiveUpdate, pwa-liveupdate.js): the build publishes the consumer app's web files as a zip with a
// manifest, and a phone takes it only when the server says so, it is for the phone's store version, it is newer
// than what the phone runs and its checksum is the manifest's. The shell's plugin is faked here.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { stubNetwork, makeDeterministic, seedLocalStorage } = require('./helpers');
const BASE = 'http://localhost:4173';
const dist = (p) => path.join(__dirname, '../dist', p);

test('the build publishes the app as a zip whose checksum is the manifest\'s, without the other apps in it', async () => {
  const m = JSON.parse(fs.readFileSync(dist('live/manifest.json'), 'utf8')), zip = fs.readFileSync(dist(m.file));
  expect(m.native).toBe(require('../package.json').version);
  expect(m.id.startsWith(m.native + '-')).toBe(true); expect(m.at).toBeGreaterThan(1700000000);
  expect(crypto.createHash('sha256').update(zip).digest('hex')).toBe(m.checksum); expect(zip.length).toBe(m.size);
  const names = zip.toString('latin1');
  expect(names).toContain('index.html'); expect(names).toContain('app.js');
  for (const no of ['team/team.js', 'agency/seller.js', 'store/retail.js', 'gin/gin.js', '_worker.js']) expect(names).not.toContain(no);
});

test('a phone takes a bundle only when it is switched on, for its store version, newer and checksummed; and says it started', async ({ context, page }) => {
  await makeDeterministic(page); await seedLocalStorage(page, {}); await stubNetwork(context);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(async () => {
    const me = LiveUpdate.me(), sum = 'a'.repeat(64), live = { id: me.native + '-newer', native: me.native, at: me.at + 60, file: 'live/x.zip', checksum: sum };
    const wants = { newer: LiveUpdate.wants(live, me, me.native), same: LiveUpdate.wants({ ...live, id: me.id }, me, me.native), older: LiveUpdate.wants({ ...live, at: me.at - 60 }, me, me.native),
      otherStore: LiveUpdate.wants({ ...live, native: '9.9.9' }, me, me.native), shellBehind: LiveUpdate.wants(live, me, '1.0.0'), noSum: LiveUpdate.wants({ ...live, checksum: 'x' }, me, me.native) };
    // The shell, faked: a phone app with the plugin.
    const calls = []; const U = { notifyAppReady: async () => { calls.push('ready'); }, current: async () => ({ native: me.native, bundle: { id: 'builtin' } }),
      download: async (o) => { calls.push('download ' + o.version + ' ' + o.checksum.slice(0, 4)); return { id: 'b1' }; }, next: async (o) => { calls.push('next ' + o.id); } };
    LiveUpdate.sdk = () => U; Platform.api = (p) => p;
    const real = window.fetch; window.fetch = async (u) => (String(u).includes('/live/manifest.json') ? { ok: true, json: async () => live } : real(u));
    await LiveUpdate.ready();
    Billing.config = () => ({ live: false }); const off = await LiveUpdate.check();
    Billing.config = () => ({ live: true }); const on = await LiveUpdate.check();
    await LiveUpdate.check(); const third = await LiveUpdate.check(); // tried twice: not a third time
    return { wants, off, on, third, calls };
  });
  expect(out.wants).toEqual({ newer: true, same: false, older: false, otherStore: false, shellBehind: false, noSum: false });
  expect(out.off).toBeNull(); expect(out.on).toMatch(/-newer$/); expect(out.third).toBeNull();
  expect(out.calls.slice(0, 3)).toEqual(['ready', expect.stringMatching(/^download .*-newer aaaa$/), 'next b1']);
  expect(out.calls.filter((c) => c.startsWith('download')).length).toBe(2);
});
