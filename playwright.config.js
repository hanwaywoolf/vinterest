// @ts-check
const fs = require('node:fs');
const { defineConfig, devices } = require('@playwright/test');

const hasLegacyBundle = fs.existsSync(`${__dirname}/bundle.js`);

module.exports = defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // On CI, each failure is also a check annotation (the github reporter), readable on the PR
  // without downloading the log.
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    ...devices['Pixel 7'],
    // Service workers would answer fetches before the test's network stubs see them.
    serviceWorkers: 'block',
  },
  // WEBKIT=1 (the iPhone and iPad workflow, .github/workflows/tests.yml) runs the layout checks on
  // Safari's engine at iPhone and iPad sizes instead; WebKit isn't installed in every environment.
  projects: process.env.WEBKIT
    ? [['iphone-se', 'iPhone SE (3rd gen)'], ['iphone-15-pro-max', 'iPhone 15 Pro Max'], ['ipad-pro-11', 'iPad Pro 11']].map(([name, device]) => ({
        name, use: { ...devices[device], browserName: 'webkit' }, testMatch: ['smoke.spec.js', 'devices.spec.js', 'layout-fit.spec.js'],
      }))
    : [
        { name: 'chromium', use: { browserName: 'chromium' } },
        // The main screens again on a 375px-wide phone (iPhone SE width), where text size bites hardest.
        { name: 'small-phone', use: { browserName: 'chromium', viewport: { width: 375, height: 667 } }, testMatch: ['devices.spec.js'] },
      ],
  // AGENCY_ONLY=1 (the agency job in .github/workflows/tests.yml) starts only what Agency's tests use: the app and
  // the Agency website.
  // STORE_ONLY=1 (the store job) starts the app alone, which is all tests/retail.spec.js uses; GIN_ONLY=1 (the gin job)
  // the same, for tests/gin.spec.js. SITE_ONLY=1 (the site job) starts the consumer website alone, for tests/site.spec.js.
  webServer: process.env.STORE_ONLY || process.env.GIN_ONLY ? [
    { command: 'npm run build && node scripts/serve.mjs dist 4173', url: 'http://localhost:4173/', reuseExistingServer: !process.env.CI },
  ] : process.env.SITE_ONLY ? [
    { command: 'SITE_TEST_PAGES=1 npm run site:build && node scripts/serve.mjs site-dist 4175', url: 'http://localhost:4175/', reuseExistingServer: !process.env.CI },
  ] : process.env.AGENCY_ONLY ? [
    { command: 'npm run build && node scripts/serve.mjs dist 4173', url: 'http://localhost:4173/', reuseExistingServer: !process.env.CI },
    { command: 'npm run site:agency:build && node scripts/serve.mjs site-agency-dist 4177', url: 'http://localhost:4177/', reuseExistingServer: !process.env.CI },
  ] : [
    // The built site. Builds first, so `npm test` always tests current sources.
    { command: 'npm run build && node scripts/serve.mjs dist 4173', url: 'http://localhost:4173/', reuseExistingServer: !process.env.CI },
    // The marketing site (site/), built separately from the app: tests/site.spec.js.
    { command: 'SITE_TEST_PAGES=1 npm run site:build && node scripts/serve.mjs site-dist 4175', url: 'http://localhost:4175/', reuseExistingServer: !process.env.CI },
    // The Vinterest Teams website (site/teams/, vinterest.team): tests/teams-site.spec.js.
    { command: 'npm run site:teams:build && node scripts/serve.mjs site-teams-dist 4176', url: 'http://localhost:4176/', reuseExistingServer: !process.env.CI },
    // The Vinterest Agency website (site/agency/, vinterest.agency): tests/agency-site.spec.js.
    { command: 'npm run site:agency:build && node scripts/serve.mjs site-agency-dist 4177', url: 'http://localhost:4177/', reuseExistingServer: !process.env.CI },
    // The repo root with the hand-compiled bundle.js, for tests/parity.spec.js. Goes away with bundle.js.
    ...(hasLegacyBundle
      ? [{ command: 'node scripts/serve.mjs . 4174', url: 'http://localhost:4174/', reuseExistingServer: !process.env.CI }]
      : []),
  ],
});
