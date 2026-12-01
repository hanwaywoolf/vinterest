// The Vinterest Teams app (docs/business.md, Teams as its own app): its own config, bundle ID and
// plugins, kept apart from the consumer app's; scripts/native.mjs --teams builds it.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { stubNetwork } = require('./helpers');

const ROOT = path.join(__dirname, '..');
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const BASE = 'http://localhost:4173';

test('the Teams app is its own app: bundle ID, name, plugins and permissions apart from the consumer app\'s', () => {
  const teams = read('teams-app/capacitor.config.json'), consumer = read('capacitor.config.json'), pkg = read('package.json');
  expect([teams.appId, teams.appName]).toEqual(['team.vinterest', 'Vinterest Teams']);
  expect([consumer.appId, consumer.appName]).toEqual(['app.vinterest', 'Vinterest']); // untouched
  const plugins = teams.vinterestNative.plugins, deps = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const p of plugins) expect(deps[p], p).toBeTruthy();
  for (const p of ['@revenuecat/purchases-capacitor', '@capawesome/capacitor-app-review', '@capacitor/push-notifications']) expect(plugins).not.toContain(p);
  // Every permission the app asks for says why, in words.
  const plist = teams.vinterestNative.ios.infoPlist;
  for (const k of ['NSCameraUsageDescription', 'NSMicrophoneUsageDescription', 'NSPhotoLibraryUsageDescription']) expect(String(plist[k])).toMatch(/^Vinterest Teams uses .{30,}/);
  expect(plist.ITSAppUsesNonExemptEncryption).toBe(false);
  expect(teams.vinterestNative.android.permissions).toEqual(expect.arrayContaining(['android.permission.CAMERA', 'android.permission.RECORD_AUDIO']));
  // Its icons are its own, rendered (npm run icons -- --teams).
  for (const f of ['assets/teams/ios/AppIcon-1024.png', 'assets/teams/ios/splash-2732.png', 'assets/teams/android/play-icon-512.png', 'assets/teams/android/ic_launcher_foreground-xxxhdpi.png'])
    expect(fs.existsSync(path.join(ROOT, f)), f).toBe(true);
  // The workflows build it from its own folder, never the consumer app's.
  const tf = fs.readFileSync(path.join(ROOT, '.github/workflows/teams-testflight.yml'), 'utf8'), play = fs.readFileSync(path.join(ROOT, '.github/workflows/teams-play.yml'), 'utf8');
  expect(tf).toContain('native.mjs ios --teams'); expect(tf).toContain('teams-app/ios/App/App.xcodeproj'); expect(tf).toContain('APP_BUNDLE_ID: team.vinterest');
  expect(play).toContain('native.mjs android --teams'); expect(play).toContain('PLAY_PACKAGE: team.vinterest'); expect(play).not.toMatch(/GOOGLE_SERVICES_JSON|verification_code/);
});

test('in the Teams app the consumer app\'s store purchases and push never start', async ({ context, page }) => {
  await stubNetwork(context);
  await page.goto(`${BASE}/team/?seed=sample`);
  await page.waitForFunction(() => typeof Billing !== 'undefined');
  const started = await page.evaluate(async () => { Platform.native = () => true; // as the phone app
    let n = 0; const b = Billing.start; Billing.start = () => { n++; return Promise.resolve(); };
    await Platform.start({ store: false }); const teams = n; await Platform.start(); Billing.start = b; return [teams, n]; });
  expect(started).toEqual([0, 1]); // Teams: none; the consumer app's start still starts billing
});
