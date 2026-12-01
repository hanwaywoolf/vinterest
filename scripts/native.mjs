// Builds the iOS or Android app project from dist/ (docs/native-migration-spec.md step 8).
//   node scripts/native.mjs ios|android      (after npm run build)
// The ios/ and android/ folders are generated, never edited by hand and never committed (CLAUDE.md):
// this adds the platform if it's missing, copies the built web app in (cap sync), then applies the
// settings in capacitor.config.json's "vinterestNative": iOS Info.plist entries (the camera
// wording, export compliance), the iOS icon and launch screen from assets/ios/, Android
// permissions and features (the camera), and the Android icons and launch screen from
// assets/android/. Android's versionName is package.json's version; its versionCode (Google Play's
// build number) is ANDROID_VERSION_CODE when the build sets it (.github/workflows/play.yml), else 1.
// Debug builds (the PR test app) are app.vinterest.dev, "Vinterest Dev", so they install beside
// the Play app.
// Running it again changes nothing.
//   node scripts/native.mjs ios|android --teams
// builds the Vinterest Teams app instead (docs/business.md, Teams as its own app): its own config
// (teams-app/capacitor.config.json, bundle ID team.vinterest), its web app from dist/team/ with the
// fonts, icons and logo it expects at its root (teams-app/www/), only its own plugins (a package.json
// written beside the config), its icons from assets/teams/, and its projects in teams-app/ios and
// teams-app/android (generated, git-ignored, never edited by hand).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { patchInfoPlist, patchManifest, patchAppGradle, patchIconBackground, entitlementsPlist, patchPbxproj, ENTITLEMENTS_PATH } from './native-config.mjs';
import { ANDROID_DENSITIES, iconBackground, assetBase } from './app-icons.mjs';

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TEAMS = process.argv.includes('--teams');
const platform = process.argv.slice(2).find((a) => a === 'ios' || a === 'android');
if (!platform) { console.error('Usage: node scripts/native.mjs ios|android [--teams]'); process.exit(1); }
// Where the app's config and generated projects live: the repo's root for the consumer app, teams-app/ for Teams.
const ROOT = TEAMS ? path.join(REPO, 'teams-app') : REPO;
const ART = path.join(REPO, assetBase(TEAMS)); // its icons and launch screens
const NAME = TEAMS ? 'Vinterest Teams' : 'Vinterest';
if (!fs.existsSync(path.join(REPO, TEAMS ? 'dist/team/index.html' : 'dist/index.html'))) { console.error('Run npm run build first.'); process.exit(1); }
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'capacitor.config.json'), 'utf8')).vinterestNative || {};
const cap = (...args) => execFileSync(process.execPath, [path.join(REPO, 'node_modules/@capacitor/cli/bin/capacitor'), ...args], { cwd: ROOT, stdio: 'inherit' });

if (TEAMS) {
  // The web app at the root of the phone app: dist/team/ and the files it reads from the site's root.
  const www = path.join(ROOT, 'www');
  fs.rmSync(www, { recursive: true, force: true });
  fs.cpSync(path.join(REPO, 'dist/team'), www, { recursive: true });
  for (const f of ['fonts', 'icons', 'logo.png']) fs.cpSync(path.join(REPO, 'dist', f), path.join(www, f), { recursive: true });
  // Only the Teams app's own plugins: Capacitor takes its plugins from the package.json beside the config.
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')), deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const want = [...(config.plugins || []), '@capacitor/ios', '@capacitor/android', '@capacitor/cli'];
  const missing = want.filter((n) => !deps[n]); if (missing.length) { console.error(`teams-app: not in package.json: ${missing.join(', ')}`); process.exit(1); }
  fs.writeFileSync(path.join(ROOT, 'package.json'), JSON.stringify({ name: 'vinterest-teams', private: true, version: pkg.version,
    description: 'Written by scripts/native.mjs --teams: the Teams app\'s plugins only. Do not edit.', dependencies: Object.fromEntries(want.map((n) => [n, deps[n]])) }, null, 2) + '\n');
  const nm = path.join(ROOT, 'node_modules'); if (!fs.existsSync(nm)) fs.symlinkSync(path.join(REPO, 'node_modules'), nm, 'dir');
}

if (!fs.existsSync(path.join(ROOT, platform))) cap('add', platform);
cap('sync', platform);
// Vinterest for teams (dist/team/) and Agency are not part of the consumer phone app.
if (!TEAMS) for (const pub of ['ios/App/App/public/team', 'android/app/src/main/assets/public/team', 'ios/App/App/public/agency', 'android/app/src/main/assets/public/agency']) fs.rmSync(path.join(ROOT, pub), { recursive: true, force: true });

if (platform === 'ios') {
  const file = path.join(ROOT, 'ios/App/App/Info.plist');
  const push = !TEAMS && process.env.VINTEREST_PUSH === '1'; // Teams' push comes with the briefing's notifications
  fs.writeFileSync(file, patchInfoPlist(fs.readFileSync(file, 'utf8'), { ...(config.ios && config.ios.infoPlist), ...(push ? { UIBackgroundModes: ['remote-notification'] } : {}) }));
  if (push) {
    // Push notifications: the aps-environment entitlement, and the project setting that uses it.
    fs.writeFileSync(path.join(ROOT, 'ios/App', ENTITLEMENTS_PATH), entitlementsPlist());
    const pbx = path.join(ROOT, 'ios/App/App.xcodeproj/project.pbxproj');
    fs.writeFileSync(pbx, patchPbxproj(fs.readFileSync(pbx, 'utf8')));
  }
  // The app icon and launch screen, rendered from assets/*.svg by scripts/app-icons.mjs.
  const xc = path.join(ROOT, 'ios/App/App/Assets.xcassets');
  fs.copyFileSync(path.join(ART, 'ios/AppIcon-1024.png'), path.join(xc, 'AppIcon.appiconset/AppIcon-512@2x.png'));
  for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'])
    fs.copyFileSync(path.join(ART, 'ios/splash-2732.png'), path.join(xc, 'Splash.imageset', f));
} else {
  const file = path.join(ROOT, 'android/app/src/main/AndroidManifest.xml');
  fs.writeFileSync(file, patchManifest(fs.readFileSync(file, 'utf8'), config.android));
  const gradle = path.join(ROOT, 'android/app/build.gradle');
  const version = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')).version;
  fs.writeFileSync(gradle, patchAppGradle(fs.readFileSync(gradle, 'utf8'), { versionName: version, versionCode: process.env.ANDROID_VERSION_CODE || 1 }));
  // The icons and launch screen, rendered from assets/*.svg by scripts/app-icons.mjs.
  const res = path.join(ROOT, 'android/app/src/main/res'), art = path.join(ART, 'android');
  for (const d of Object.keys(ANDROID_DENSITIES)) {
    for (const f of ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground'])
      fs.copyFileSync(path.join(art, `${f}-${d}.png`), path.join(res, `mipmap-${d}`, `${f}.png`));
    fs.copyFileSync(path.join(art, `splash-port-${d}.png`), path.join(res, `drawable-port-${d}`, 'splash.png'));
    fs.copyFileSync(path.join(art, `splash-land-${d}.png`), path.join(res, `drawable-land-${d}`, 'splash.png'));
  }
  fs.copyFileSync(path.join(art, 'splash-port-mdpi.png'), path.join(res, 'drawable', 'splash.png'));
  // The debug build (the PR test app, app.vinterest.dev) is "Vinterest Dev" on the home screen.
  const debugRes = path.join(ROOT, 'android/app/src/debug/res/values');
  fs.mkdirSync(debugRes, { recursive: true });
  fs.writeFileSync(path.join(debugRes, 'strings.xml'), `<?xml version='1.0' encoding='utf-8'?>
<resources>
    <string name="app_name">${NAME} Dev</string>
    <string name="title_activity_main">${NAME} Dev</string>
</resources>
`);
  const bg = path.join(res, 'values/ic_launcher_background.xml');
  fs.writeFileSync(bg, patchIconBackground(fs.readFileSync(bg, 'utf8'), iconBackground(TEAMS)));
}
console.log(`${NAME} ${platform}: synced from ${TEAMS ? 'dist/team/' : 'dist/'} and configured from ${TEAMS ? 'teams-app/' : ''}capacitor.config.json`);
