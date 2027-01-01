# Live updates

Fixes and refinements reach the phone apps without a store build. The app is web files in a native shell; the
shell takes a newer copy of those files from the live site and uses it the next time the app goes to the
background. Code: `LiveUpdate` in `pwa-liveupdate.js`, `buildLive` in `scripts/build.mjs`, the
`@capgo/capacitor-updater` plugin (the version for Capacitor 8, run by us alone: `autoUpdate` off and
`statsUrl` empty in `capacitor.config.json`, so it checks nothing by itself and reports nothing).

## Two lanes

- **Live**: bug fixes, wording, layout, tuning, and content (question banks come from `/content/` anyway).
- **The stores**: a new feature, anything that changes what the app is for, and anything native (a plugin, a
  permission, the icon, the version). Apple allows downloaded JavaScript that its own web engine runs, but not
  code that adds or changes features after review (guideline 2.5.2). Keep to the lane.

## How a bundle reaches a phone

1. A merge to `main` deploys the site. The build writes `live/<version>-<commit>.zip` and `live/manifest.json`
   (`id`, `native`: the store version it is for, `at`: the commit's time, `checksum`: the zip's sha256).
2. A phone asks `/config`. Nothing more happens unless `live` is true there: the `LIVE_UPDATES` Cloudflare
   variable set to `1`.
3. The phone reads the manifest and takes the bundle only if it is for its store version, newer than the files
   it runs, and not one that already failed twice. The plugin checks the sha256.
4. It is put in place at the next background. On start the app says it started (`notifyAppReady`); a bundle that
   doesn't within 20 seconds is dropped and the files before it come back.
5. A store update clears any bundle taken (`resetWhenUpdate`), and a bundle for another store version is never
   taken, so web files never run on a shell they weren't built for.

## Switching it on

- It needs a store build that has the plugin: the release after 2.0.0. Phones on 2.0.0 and earlier never take
  a bundle.
- Set `LIVE_UPDATES=1` on the vinterest Cloudflare project (Production) only once that release is out and a
  test has shown a bundle arriving on both an iPhone and an Android phone.
- **To stop a bad bundle**: unset `LIVE_UPDATES` (no phone takes anything more), then merge the fix; phones that
  took the bad one take the fix the same way once it is switched back on. A bundle that fails to start undoes
  itself.

## Not checked yet

The native side has only been built, not run: the first test build must show (a) the app starts and keeps its
files, (b) a bundle arrives and is used after a background, (c) a bundle that never says it started is dropped,
(d) the plugin makes no request to anyone but our site.
