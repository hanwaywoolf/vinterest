// The files that make up the app bundle, in load order. They share one global script scope
// (a top-level `function`/`const` in one file is visible to every file after it, and to
// tweaks-inline.compiled.js), so order matters and the build concatenates rather than
// wrapping each file in its own module.
//
// This list mirrors the `/* ---- file ---- */` markers in the legacy hand-compiled bundle.js;
// tests/build.spec.js fails if the two drift while bundle.js still exists (files added since,
// like pwa-winedna.js, are allowed; the ones bundle.js has must stay in its order).
export const APP_SOURCES = [
  'pwa-platform.js',
  'claude-bridge.js',
  'pwa-store.js',
  'pwa-textsize.js',
  'pwa-xp.js',
  'pwa-mastery.js',
  'pwa-content-engine.js',
  'pwa-grape-learning.js',
  'pwa-quiz-questions.js',
  'pwa-basics.js',
  'pwa-remote.js',
  'pwa-liveupdate.js',
  'pwa-winedna.js',
  'pwa-match.js',
  'pwa-rated.js',
  'pwa-scan.js',
  'pwa-readings.js',
  'pwa-search.js',
  'pwa-prefs.js',
  'pwa-mywines.js',
  'pwa-learnnext.js',
  'pwa-notices.js',
  'pwa-guides.js',
  'pwa-knowledge.js',
  'pwa-detail.js',
  'pwa-palate.js',
  'pwa-vinny.js',
  'pwa-wines.js',
  'pwa-regional.js',
  'pwa-userdata.js',
  'pwa-backup.js',
  'pwa-account.js',
  'pwa-billing.js',
  'pwa-update.js',
  'pwa-whatsnew.js',
  'pwa-wrapped.js',
  'pwa-podglass.js',
  'pwa-pair.js',
  'pwa-cellar.js',
  'pwa-courses.js',
  'pwa-exams.js',
  'pwa-month.js',
  'pwa-signature.js',
  'pwa-motion.js',
  'pwa-push.js',
  'pwa-install.js',
  'pwa-sync.js',
  'pwa-components.jsx',
  'pwa-probuy.jsx',
  'tweaks-panel.jsx',
  'pwa-screens-main.jsx',
  'pwa-screens-search.jsx',
  'pwa-deep.js',
  'pwa-waiting.jsx',
  'pwa-scancards.jsx',
  'pwa-rated.jsx',
  'pwa-reveal.jsx',
  'pwa-screens-detail.jsx',
  'pwa-screens-explore.jsx',
  'pwa-sketch.jsx',
  'pwa-screens-quiz.jsx',
  'pwa-screens-aux.jsx',
  'pwa-screens-account.jsx',
  'flow-welcome.jsx',
  'flow-onboard.jsx',
  'pwa-newflow.jsx',
  'pwa-screens-learn.jsx',
  'pwa-screens-home.jsx',
  'pwa-screens-notices.jsx',
  'pwa-wrapped.jsx',
  'pwa-podglass.jsx',
  'pwa-cellar.jsx',
  'pwa-courses.jsx',
  'pwa-exams.jsx',
  'pwa-month.jsx',
  'pwa-signature.jsx',
  'pwa-screens-wineiq.jsx',
  'pwa-moments.jsx',
  'pwa-track.js',
  'pwa-app.jsx',
];

// The restaurant staff-training app (docs/business.md), built to dist/team/ as team.js: every app
// source above except pwa-app.jsx (which boots the consumer app), so the wine facts, scanning,
// quizzes and components are shared, then these, which boot the team app instead.
export const TEAM_SOURCES = [
  'team-data.js',
  'team-learn.js',
  'team-sales.js',
  'team-report.js',
  'team-voice.js',
  'team-vinny.js',
  'team-shift.js',
  'team-plans.js',
  'team-buyer.js',
  'team-screens.jsx',
  'team-shift.jsx',
  'team-vinny.jsx',
  'team-console.jsx',
  'team-console2.jsx',
  'team-app.jsx',
];
export const TEAM_ALL = [...APP_SOURCES.filter((f) => f !== 'pwa-app.jsx'), ...TEAM_SOURCES];

// Vinterest Agency (dist/agency/, docs/seller.md): the Teams code without its shell, reading a prospect restaurant,
// plus the agency's catalogue, the matching and Seller's own screens. seller-store.js goes straight after
// pwa-store.js: it keeps everything in memory, so Seller never touches the restaurant a browser trains on at /team/.
export const SELLER_SOURCES = ['seller-notice.js', 'seller-cloud.js', 'seller-prospect.js', 'seller-intake.js', 'seller-costs.js', 'seller-market.js', 'seller-outcome.js', 'seller-match.js', 'seller-pair.js', 'seller-acclaim.js', 'seller-vinny.js', 'seller-bar.js', 'seller-ask.js', 'seller-practice.js', 'seller-dna.js', 'seller-fit.js', 'seller-priority.js', 'seller-podglass.js', 'seller-leave.js', 'seller-admin.js', 'seller-feedback.js', 'seller-tour.js', 'seller-screens.jsx', 'seller-extra.jsx', 'seller-feedback.jsx', 'seller-tour.jsx', 'seller-app.jsx'];
export const SELLER_ALL = [...TEAM_ALL.filter((f) => f !== 'team-app.jsx').flatMap((f) => (f === 'pwa-store.js' ? [f, 'seller-store.js'] : [f])), ...SELLER_SOURCES];

// Vinterest Store (dist/store/, docs/store.md): the consumer app's shared code without its shell (no Teams or Agency
// file, so the bundle carries no restaurant's or agency's data), then Store's own modules and screens (retail-* in code, since Store and Shops are already modules). retail-store.js goes straight after
// pwa-store.js: it keeps the shared Store in memory, so Vinterest Store never touches what /team/ or the consumer
// app keep in this browser.
export const RETAIL_SOURCES = ['retail-market.js', 'retail-catalogue.js', 'retail-cloud.js', 'retail-range.js', 'retail-around.js', 'retail-learn.js', 'retail-screens.jsx', 'retail-train.jsx', 'retail-app.jsx'];
export const RETAIL_ALL = [...APP_SOURCES.filter((f) => f !== 'pwa-app.jsx').flatMap((f) => (f === 'pwa-store.js' ? [f, 'retail-store.js'] : [f])), ...RETAIL_SOURCES];

// Ginterest (dist/gin/, docs/ginterest.md): a gin companion, the fifth app in this repo. It shares no wine code or data and
// reaches Claude only through the Worker's /gin-api, so it carries nothing but its own files; gin-store.js gives it its
// own loaders, its own `gin_*` keys on the device, and a plain _h.
export const GIN_SOURCES = ['gin-store.js', 'gin-match.js', 'gin-scan.js', 'gin-cloud.js', 'gin-shelf.js', 'gin-account.js','gin-billing.js', 'gin-dna.js', 'gin-learn.js', 'gin-story.js', 'gin-bottle.js', 'gin-logo.js',
  'gin-ui.jsx', 'gin-legal.jsx', 'gin-home.jsx', 'gin-discover.jsx', 'gin-dnatab.jsx', 'gin-learnscreens.jsx', 'gin-story.jsx', 'gin-camera.jsx', 'gin-app.jsx'];
export const GIN_ALL = [...GIN_SOURCES];

// Copied into dist/ unchanged. Directories are copied recursively.
export const STATIC_FILES = [
  'insights.html',
  'manifest.json',
  'sw.js',
  '_worker.js',
  'data/retailers.json', // read by the Worker's /go, so link routing follows the deployed list
  'data/podglass-sample.json', // read by the Worker's /podglass: the sample episode's words, recorded once
  'data/tts-say.json', // read by the Worker's /tts: how the voice says the names it gets wrong
  'data/gin-catalogue.json', // read by the Worker's /gin-api (handleGin): Ginterest's shipped gins, to match scans against
  'prompts/gin-label.txt', // read by /gin-api: Ginterest's prompts run on the server, never sent from a browser
  'prompts/gin-menu.txt',
  'prompts/gin-shelf.txt',
  'prompts/gin-bottle.txt',
  'prompts/gin-search.txt',
  '_headers',
  '_redirects',
  'icons',
  'logo.png',
  'onboarding-home.jpg',
  // the 2.0 tour's pictures (WhatsNewTour): the app's real screens, from scripts/tour-shots.mjs
  'whatsnew/home-before.jpg',
  'whatsnew/home-after.jpg',
  'whatsnew/pod-1.jpg',
  'whatsnew/cellar-1.jpg',
  'whatsnew/cellar-2.jpg',
  'whatsnew/course-1.jpg',
  'whatsnew/course-2.jpg',
  'whatsnew/match-1.jpg',
  'reset.html',
  'rescue.html',
  'tweaks-inline.compiled.js',
  'team/faces', // the demo restaurant's staff photos, served beside the team app (docs/business.md)
  'team/labels', // the demo's prepared new arrivals: two label photos (TeamSample.ARRIVALS)
  'team/brand', // an installed restaurant's own logos (venue.brand; The Social Corner's from intake/perse/)
];
