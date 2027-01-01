// Builds the iOS or Android app project from dist/ (docs/native-migration-spec.md step 8).
//   node scripts/native.mjs ios|android      (after npm run build)
//   node scripts/native.mjs ios|android --gin   Ginterest's own app, in gin-app/ (see ginApp below)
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
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { patchInfoPlist, patchManifest, patchAppGradle, patchIconBackground, entitlementsPlist, patchPbxproj, patchDeviceFamily, ENTITLEMENTS_PATH, ginStartPage } from './native-config.mjs';
import { ANDROID_DENSITIES, ANDROID_ICON_BACKGROUND } from './app-icons.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const platform = process.argv[2];
// Ginterest is its own app (app.ginterest, docs/ginterest-store.md): `--gin` builds it in gin-app/ and stops there.
if (process.argv.includes('--gin')) { ginApp(platform); process.exit(0); }
if (!['ios', 'android'].includes(platform)) { console.error('Usage: node scripts/native.mjs ios|android'); process.exit(1); }
if (!fs.existsSync(path.join(ROOT, 'dist/index.html'))) { console.error('Run npm run build first.'); process.exit(1); }
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'capacitor.config.json'), 'utf8')).vinterestNative || {};
const cap = (...args) => execFileSync(process.execPath, [path.join(ROOT, 'node_modules/@capacitor/cli/bin/capacitor'), ...args], { cwd: ROOT, stdio: 'inherit' });

if (!fs.existsSync(path.join(ROOT, platform))) cap('add', platform);
cap('sync', platform);
// Vinterest for teams (dist/team/) is a web app for restaurants, not part of the phone app.
for (const pub of ['ios/App/App/public/team', 'android/app/src/main/assets/public/team', 'ios/App/App/public/agency', 'android/app/src/main/assets/public/agency', 'ios/App/App/public/store', 'android/app/src/main/assets/public/store', 'ios/App/App/public/gin', 'android/app/src/main/assets/public/gin', 'ios/App/App/public/live', 'android/app/src/main/assets/public/live', 'ios/App/App/public/content', 'android/app/src/main/assets/public/content', 'ios/App/App/public/insights.html', 'android/app/src/main/assets/public/insights.html']) fs.rmSync(path.join(ROOT, pub), { recursive: true, force: true });

if (platform === 'ios') {
  const file = path.join(ROOT, 'ios/App/App/Info.plist');
  const push = process.env.VINTEREST_PUSH === '1';
  fs.writeFileSync(file, patchInfoPlist(fs.readFileSync(file, 'utf8'), { ...(config.ios && config.ios.infoPlist), ...(push ? { UIBackgroundModes: ['remote-notification'] } : {}) }));
  if (push) {
    // Push notifications: the aps-environment entitlement, and the project setting that uses it.
    fs.writeFileSync(path.join(ROOT, 'ios/App', ENTITLEMENTS_PATH), entitlementsPlist());
    const pbx = path.join(ROOT, 'ios/App/App.xcodeproj/project.pbxproj');
    fs.writeFileSync(pbx, patchPbxproj(fs.readFileSync(pbx, 'utf8')));
  }
  // The app icon and launch screen, rendered from assets/*.svg by scripts/app-icons.mjs.
  const xc = path.join(ROOT, 'ios/App/App/Assets.xcassets');
  fs.copyFileSync(path.join(ROOT, 'assets/ios/AppIcon-1024.png'), path.join(xc, 'AppIcon.appiconset/AppIcon-512@2x.png'));
  for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'])
    fs.copyFileSync(path.join(ROOT, 'assets/ios/splash-2732.png'), path.join(xc, 'Splash.imageset', f));
} else {
  const file = path.join(ROOT, 'android/app/src/main/AndroidManifest.xml');
  fs.writeFileSync(file, patchManifest(fs.readFileSync(file, 'utf8'), config.android));
  const gradle = path.join(ROOT, 'android/app/build.gradle');
  const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  fs.writeFileSync(gradle, patchAppGradle(fs.readFileSync(gradle, 'utf8'), { versionName: version, versionCode: process.env.ANDROID_VERSION_CODE || 1 }));
  // The icons and launch screen, rendered from assets/*.svg by scripts/app-icons.mjs.
  const res = path.join(ROOT, 'android/app/src/main/res'), art = path.join(ROOT, 'assets/android');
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
    <string name="app_name">Vinterest Dev</string>
    <string name="title_activity_main">Vinterest Dev</string>
</resources>
`);
  const bg = path.join(res, 'values/ic_launcher_background.xml');
  fs.writeFileSync(bg, patchIconBackground(fs.readFileSync(bg, 'utf8'), ANDROID_ICON_BACKGROUND));
}
console.log(`${platform}: synced from dist/ and configured from capacitor.config.json`);

/* Ginterest's phone app: a second Capacitor project in gin-app/ (generated, never committed), from
   gin/native/capacitor.config.json. Its web folder is the built Ginterest alone: dist/gin/ and the fonts, with
   Ginterest's page as the start page. Only the plugins that config lists are built in. Icons and launch screens come
   from gin/native/ios and gin/native/android (npm run gin:icons). */
function ginApp(platform) {
  if (!['ios', 'android'].includes(platform)) { console.error('Usage: node scripts/native.mjs ios|android --gin'); process.exit(1); }
  if (!fs.existsSync(path.join(ROOT, 'dist/gin/index.html'))) { console.error('Run npm run build first.'); process.exit(1); }
  const APP = path.join(ROOT, 'gin-app'), conf = JSON.parse(fs.readFileSync(path.join(ROOT, 'gin/native/capacitor.config.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')), all = { ...pkg.dependencies, ...pkg.devDependencies };
  const { plugins = [], vinterestNative: native = {}, ...capConf } = conf;
  fs.mkdirSync(APP, { recursive: true });
  fs.writeFileSync(path.join(APP, 'capacitor.config.json'), JSON.stringify(capConf, null, 2) + '\n');
  // The Capacitor CLI reads the plugins from this package.json and finds them in the repo's node_modules, one folder up.
  const deps = Object.fromEntries(['@capacitor/core', '@capacitor/ios', '@capacitor/android', ...plugins].map((n) => { if (!all[n]) throw new Error(`gin/native/capacitor.config.json lists ${n}, which package.json doesn't have`); return [n, all[n]]; }));
  fs.writeFileSync(path.join(APP, 'package.json'), JSON.stringify({ name: 'ginterest-app', version: pkg.version, private: true, dependencies: deps }, null, 2) + '\n');
  if (!fs.existsSync(path.join(APP, 'node_modules'))) fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(APP, 'node_modules'), 'dir');
  // The web folder: Ginterest at /gin/ as on the web, the fonts, and its page as the start page.
  const www = path.join(APP, 'www');
  fs.rmSync(www, { recursive: true, force: true }); fs.mkdirSync(www, { recursive: true });
  fs.cpSync(path.join(ROOT, 'dist/gin'), path.join(www, 'gin'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'dist/fonts'), path.join(www, 'fonts'), { recursive: true });
  fs.writeFileSync(path.join(www, 'index.html'), ginStartPage(fs.readFileSync(path.join(ROOT, 'dist/gin/index.html'), 'utf8')));
  const cap = (...args) => execFileSync(process.execPath, [path.join(ROOT, 'node_modules/@capacitor/cli/bin/capacitor'), ...args], { cwd: APP, stdio: 'inherit' });
  if (!fs.existsSync(path.join(APP, platform))) cap('add', platform);
  cap('sync', platform);
  const art = path.join(ROOT, 'gin/native', platform);
  if (platform === 'ios') {
    const file = path.join(APP, 'ios/App/App/Info.plist');
    fs.writeFileSync(file, patchInfoPlist(fs.readFileSync(file, 'utf8'), native.ios && native.ios.infoPlist));
    const pbx = path.join(APP, 'ios/App/App.xcodeproj/project.pbxproj');
    fs.writeFileSync(pbx, patchDeviceFamily(fs.readFileSync(pbx, 'utf8'), native.ios && native.ios.devices));
    const xc = path.join(APP, 'ios/App/App/Assets.xcassets');
    fs.copyFileSync(path.join(art, 'AppIcon-1024.png'), path.join(xc, 'AppIcon.appiconset/AppIcon-512@2x.png'));
    for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) fs.copyFileSync(path.join(art, 'splash-2732.png'), path.join(xc, 'Splash.imageset', f));
  } else {
    const file = path.join(APP, 'android/app/src/main/AndroidManifest.xml');
    fs.writeFileSync(file, patchManifest(fs.readFileSync(file, 'utf8'), native.android));
    const gradle = path.join(APP, 'android/app/build.gradle');
    fs.writeFileSync(gradle, patchAppGradle(fs.readFileSync(gradle, 'utf8'), { versionName: pkg.version, versionCode: process.env.ANDROID_VERSION_CODE || 1 }));
    const res = path.join(APP, 'android/app/src/main/res');
    for (const d of Object.keys(ANDROID_DENSITIES)) {
      for (const f of ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground']) fs.copyFileSync(path.join(art, `${f}-${d}.png`), path.join(res, `mipmap-${d}`, `${f}.png`));
      fs.copyFileSync(path.join(art, `splash-port-${d}.png`), path.join(res, `drawable-port-${d}`, 'splash.png'));
      fs.copyFileSync(path.join(art, `splash-land-${d}.png`), path.join(res, `drawable-land-${d}`, 'splash.png'));
    }
    fs.copyFileSync(path.join(art, 'splash-port-mdpi.png'), path.join(res, 'drawable', 'splash.png'));
    const debugRes = path.join(APP, 'android/app/src/debug/res/values');
    fs.mkdirSync(debugRes, { recursive: true });
    fs.writeFileSync(path.join(debugRes, 'strings.xml'), `<?xml version='1.0' encoding='utf-8'?>\n<resources>\n    <string name="app_name">Ginterest Dev</string>\n    <string name="title_activity_main">Ginterest Dev</string>\n</resources>\n`);
    const bg = path.join(res, 'values/ic_launcher_background.xml');
    fs.writeFileSync(bg, patchIconBackground(fs.readFileSync(bg, 'utf8'), '#0a0f0e'));
  }
  console.log(`Ginterest ${platform}: gin-app/${platform} synced from dist/gin/ and configured from gin/native/capacitor.config.json`);
}
