// Behaviour parity between the legacy hand-compiled bundle.js (served from the repo root with
// React from the CDN tags) and the esbuild output in dist/. Both run with the same seeded data,
// clock and Math.random sequence; the rendered text, localStorage, the requests sent to /claude
// and the global names each source file defines must match.
//
// Skipped once bundle.js is deleted: at that point dist/ is the only build and there's nothing
// left to compare against.
const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors, ROOT } = require('./helpers');
const { pathToFileURL } = require('node:url');

const LEGACY = 'http://localhost:4174';
const DIST = 'http://localhost:4173';

test.skip(!fs.existsSync(path.join(ROOT, 'bundle.js')), 'bundle.js has been removed');

// #profile (WineDNA) isn't compared: its Explore Next section was redesigned (ExploreNext,
// tests/explore-next.spec.js) and deliberately differs from bundle.js.
// #mywines isn't either: multi-grape wines are now labelled as blends ("Grenache blend").
// #account isn't either: the profile shows only the preferences the app uses (UserPrefs).
// #learn isn't either: regions open from their first scan, and there are Wine Basics topics for
// every wine type.
const SCREENS = []; // #scan is gone too (the Scan button opens the camera); home is "what next" (LearnNext.home), mastery-map is Mastery, settings has Text size

// Intended differences on these screens: the version line is generated now, and the legacy build's
// QuizHubScreen crashes on the first Learn visit after WineDNA unlocks (fixed in this build),
// so both runs start with that one-off celebration already seen.
const SEED = { vinterest_wineDNA_unlock_seen: '1' };
// Globals added to the sources after bundle.js was last compiled. They exist only in dist.
const ADDED_SINCE_BUNDLE = [
  'WhatsNewTour', '_TourPhone', '_stageKept', 'scanButtonLook', 'RemoteContent', 'LiveUpdate', 'Track', 'UsageSwitch', '_TOUR_CSS', 'MW_ROWS', '_CoursesList', '_StageOver', '_StageFull', 'memoStr', '_EditSelect', '_dayOf', 'TRAVEL_BAR', 'WineReadings', 'ListPrices', 'cachedRetailEstimate', 'Cellar', 'CellarDinner', 'Courses', 'CoursesSection', 'CourseScreen', '_CourseHead', 'openCourse', 'Exams', 'ExamScreen', 'ExamCertificate', '_certDraw', '_CERT_W', '_CERT_H', 'TasteMonth', 'SegMeter', 'BottleRow', 'HEADLINES', 'Headlines', 'LearnRow', 'MonthOffer', 'MonthScreen', 'FoodPair', 'CellarAdd', 'CellarCount', 'CellarLink', 'CellarRow', 'CellarScreen', 'CellarStepper', 'CellarWindow', 'ArticleHead', 'ArticleSection', 'GEN_ARTICLE_SECS', 'HOME_TYPE_MS', 'HOME_HOLD_MS', 'HomePrompts', 'HomeTaste', 'HOME_TASTE_MS', 'WaitProgress', '_ART_CAP', '_NO_ARROW', '_arrowEl', '_arrowed', '_proGold', 'flatOf', // Dec 2026: the cellar, the new look
  'Flat', 'Offer', 'LevelSheet', 'PodGlass', 'PODGLASS_PROMPT', 'PODGLASS_SAMPLE', 'PodWave', '_POD_CSS', '_podTime', 'usePodGlass', 'PodGlassCard', 'PodPlayer', 'PodRecording', 'PodGlassScreen', 'Signature', 'SignatureStage','RatingDot', '_vinnyPaper', 'OnOff', '_proPalette', 'Motion', 'CountUp', 'PathStep', 'Finding', 'ReadRow', 'FactRows', 'AgeingLadder', 'FlavourSketches', '_FACT_ICONS', '_ageTiers', 'HelloScreen',         '_SIG_GRAIN', '_HELLO_CSS', 'BasicsBank', '_BASICS_DEEP', '_drawBasics', '_SCAN_PINK', 'Wrapped', 'WrappedScreen', 'WrappedOffer', '_WR_W', '_WR_H', '_WR_THEMES', '_wrLogo', '_wrDraw', 'WineSearch', 'WineSearchScreen', 'RegionUnlistedPage', 'ReviewAsk', 'WhatsNew', 'WhatsNewSheet', 'AppUpdate', 'UpdateOffer', '_RV_LIFT', '_WELCOME_BARE', '_WELCOME_MIN', 
  'inkOn', 'RegionQuizBank', 'QUIZ_SIZE', 'QuizMastery', '_ceShuffle', '_regionsWithScans', 'completedRegionQuizzes',
  'grapeQuizBank', 'grapeQuizComplete', 'CompletedToggle', 'CompletedMark', '_drawQuiz', 'quizSetFor',
  'buildQuizQuestions', 'quizTitle', 'nextQuizSuggestion', 'USD_FX', 'Rated', 'BuyAgain', 'ActionPair', '_pairCell', 'RatedMoment', 'GoRow', 'MatchScale', 'DrinkLine', 'FactLines', '_capOf', '_revealAside', 'SommelierScript', 'EXPLORE_STYLES', 'ExploreNext', 'FindOnline', 'ParkerScale', 'WineDNA', 'DnaBar', 'TasteMatch', 'ScanFlow', 'THEMED_SCREENS','DnaRules','_DNA_SCALE','_MONTHS','_proUntil','_heroPad','ScanPrice','Billing','ProBuy','Push','_openLink','_DnaScale','Notices','NoticeBell','_openNotice','NoticesScreen','NotifyControl', 'ThemeControl', '_asideCardOf', 'UserPrefs', 'MyWines', 'LearnNext', 'Regions', 'RegionUnlocks', 'FREE_REGION_CAP', 'lockedRegions', 'KeepLearning', 'ShowMore', 'LearnJumpRow', 'GRAPE_PILLS', 'GUIDE_DATA', 'Guides', 'KnowledgeMap', 'GuideScreen', 'MasteryBar', 'VINNY_PROMPT', 'Vinny', '_openLearn', 'TextSize', '_h', 'TextSizeControl', 'RegionFlag', 'PRICE_SEARCH_FROM_USD', '_priceMarket', '_estimatePrice', 'SEARCH_MISS_RETRY_MS', '_FINISH_HEAD', 'MatchBreakdown', 'FirstScan', '_FIRST_NOTES', 'FeatureNote', 'MatchComingSoon', 'ScanStyles', 'FirstScanStory', '_WELCOME_FEATS', '_WELCOME_STEPS', 'Store', 'Cache', 'ErrorLog', 'Entitlement', 'Settings', 'Device', 'Favorites', 'Flags', 'LearnProgress', 'Handoff', 'Backup', 'Account', 'AccountCard', 'InstallApp', 'InstallCard', 'Sync', 'BackupOffer', 'BackupCard', '_openUnlocks', 'useGalleryHint', 'UNLOCKS_KEPT_BEFORE', '_WELCOME_SAMPLE', 'Platform', 'VinnyBar', 'TrackSlider', 'Flag', 'Shops', 'PartnerTag', 'ShopDisclosure', 'ExploreReadyMoment', 'scoreCol', '_SCORE_COL', '_masteryCol', 'MasteryRadar', 'MasteryGrapes', 'MasteryGrapeList', 'MAP_ZOOM_MAX', 'useMapZoom', 'MasterySection', 'MasteryToggle', '_RegionRow', 'MASTERY_GROUPS', '_sketchRing', 'RiseTag', 'MasteryAreaList', '_KnowsCard', 'PALATE_TRAITS', '_PalateTile', 'PalateTiles', 'SKETCH_TRAIT', 'SketchTraitIcon', 'PalateTraitScreen', 'MAP_NAMES_AT', '_mapLabels', '_SKIN_NAME', '_BERRY_MIN', '_BERRY_START', '_BERRY_FULL', '_berryScale', '_berrySaid', '_berryState', 'openGrapePage', 'GrapeInfo', 'GrapeScreen', 'GrapeSketch', '_SKIN_LABEL', '_wrapWords', 'SKETCH_INK', 'SKETCH_PENCIL', 'SKETCH_WASH', '_sketchPath', '_sketchCache', 'sketchBerryPaths', 'SketchBerry', '_leafPath', '_LEAF', 'SketchVine', 'grapeSkin', 'GRAPE_PINK_SKINS', 'grapeFactsText', 'MasteryPalate', 'Milestones', 'MilestoneMoment', 'MilestoneList', '_useShare', 'MOMENT_SCREENS', '_MOMENT_CSS', 'useXPDelivery', 'XPChip', 'XPBadgeGain', 'MomentCard', 'Palate', 'MasteryRegionMap', '_PIN_COL', '_pinFill', '_MASTERY_CSS', '_when', 'getCoverage', 'CoverageRing', 'WineDNAUnlockCelebration', '_RING_TYPES', '_fetchRetailEstimate', '_keepShopPrice', '_BLANK_POSTER', '_VINNY_TIMING', '_WELCOME_FRAMED', '_WELCOME_SPARE', '_WelcomePreview', '_WelcomeTimeline', '_WELCOME_CSS', '_reducedMotion', '_useCount', '_PreviewMatch', '_dnaTab', '_DnaSummary', '_PreviewDna', '_PreviewVinny', '_PreviewLearn', '_welcomeAlt', '_WELCOME_PREVIEWS', '_WELCOME_PREVIEW_MIN', 'DnaTitle', 'DnaFacts', 'DnaTasteCard', 'VinnyAnswers', 'ShelfCard', 'MasteryAreaCard', '_WELCOME_TILES', '_WELCOME_DIM', '_WelcomeTile', 'WelcomeSignIn', 'DeleteAccountPanel', 'saveBackupFile', 'restoreBackupFile', 'Lcbo', 'LcboStock', 'ShopBottle', 'RegionInfo', 'openRegionPage', 'MapRegionCard', 'RegionPageScreen', '_isWide', 'useWide', 'WideColumns', '_layoutSize', 'useLayoutSize', 'ReadingLayout', '_asideCard', '_asideHead', '_AsideWines', '_AsideLinks', 'DetailLevel', 'DetailSwitch', 'DnaTasteTiles', 'DnaFlavourPills', 'DnaMoves', 'DnaReadMore', '_DETAIL_ADDS', 'DetailPreview', 'DnaTarget', 'DnaBandBars', 'DnaValueCard', 'DnaPlaces', 'DnaJourneyBars', '_DnaTraitSketch', 'DnaTraitScreen', 'DNA_TRAIT_BOTTLES', 'REVEAL_CSS', '_revealWords', 'REVEAL_SWIPE', '_RvScene', '_RvTips', '_RV_TONE', '_revealOff', '_revealScenes', 'ScanReveal', '_rvEyebrow', '_rvDelay', '_RvLabel', '_RvMatch', '_RvTaste', '_RvGrape', '_RvPlace', '_RvSay', '_RvEnd', '_RvWindow', '_rvTraitHow', '_rvGrapeBasis', 'SketchNoteIcon', 'sketchNoteFamily', 'SKETCH_NOTE_FAMILIES', 'SketchSay', 'WineDeep', '_WAIT_CSS', 'WAIT_TIP_MS', 'WritingWait', 'RatingDial', 'DeckTheme', 'useTheme', '_DECK_LIGHT', '_DECK_DARK', '_DECK_DARK_LIFT', '_alpha', 'RV_TIGHT','QUIZ_SAFETY_MS','quizSpeed','quizCss','QZ_SEG_MS','QZ_SEG_LEN','_qzRingMs','_QuizCount','_QuizRing','_QuizConfetti','_QZ_TRAITS','_QuizFact','QuizRowBar','ScreenLift',
  '_TONE_COL', '_typeCol', 'MatchRing', 'MatchReasons', 'WineIdentity', 'ConfirmGate', 'EditWineSheet', '_EditField', 'ScanResult',
  'RatingPanel', 'TastingExtras', 'TasteCard', 'WaitingOnYou', '_TASTE_COPY', 'OnboardHeader', 'OnboardFooter', 'OnboardSetup', 'OnboardTaste', '_MW_TONE', '_MW_TYPES', 'WineRow',
];
const normalise = (text) => text.replace(/Vinterest v[^\n]*/g, 'Vinterest v<version>');

async function snapshot(browser, base, run) {
  const context = await browser.newContext();
  const claudeRequests = [];
  await stubNetwork(context, { claudeRequests });
  const page = await context.newPage();
  await makeDeterministic(page, { fakeTimers: true });
  await seedLocalStorage(page, SEED);
  const errors = collectErrors(page);
  const result = await run(page, base);
  await page.waitForLoadState('networkidle');
  await page.clock.runFor(60_000);
  await page.waitForLoadState('networkidle');
  const state = {
    text: normalise(await page.locator('#root').innerText()),
    // Sommelier scripts are now shared between screens with a computed budget (SommelierScript),
    // so their prompts and cache keys deliberately differ from bundle.js.
    localStorage: await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => !k.startsWith('vinterest_script_') && k !== 'vinterest_explore_ready_seen' && k !== 'vinterest_milestones').sort())),
    // dist also pre-generates region quiz banks (added after bundle.js); legacy never asks for them.
    claude: claudeRequests.filter((r) => r.purpose !== 'region_quiz' && r.purpose !== 'sommelier_script'),
    result,
    // React's dev build (legacy) warns where the production build (dist) is silent, so only
    // count app errors, not React warnings.
    errors: errors.filter((e) => !e.startsWith('Warning:')),
  };
  await context.close();
  return state;
}

async function compare(browser, run) {
  const legacy = await snapshot(browser, LEGACY, run);
  const built = await snapshot(browser, DIST, run);
  expect(built.text.length).toBeGreaterThan(50);
  expect(built.text).toEqual(legacy.text);
  expect(built.localStorage).toEqual(legacy.localStorage);
  expect(built.claude).toEqual(legacy.claude);
  expect(built.result).toEqual(legacy.result);
  expect(built.errors).toEqual(legacy.errors);
}

for (const screen of SCREENS) {
  test(`#${screen} renders the same as bundle.js`, async ({ browser }) => {
    await compare(browser, async (page, base) => {
      await page.goto(`${base}/?demo=1#${screen}`);
    });
  });
}

// No Wine Basics quiz parity test: those quizzes now draw 5 questions by mastery (tests/
// quiz-mastery.spec.js) instead of 6 at random, so they deliberately differ from bundle.js.

// No XP-overlay parity test: the overlay opens from Home, which is now "what next" and
// deliberately differs; tests/smoke.spec.js checks the overlay opens cleanly instead.
test('every top-level name in the sources is defined the same way in both builds', async ({ browser }) => {
  const { APP_SOURCES } = await import(pathToFileURL(path.join(ROOT, 'scripts/app-sources.mjs')).href);
  const names = new Set();
  for (const file of APP_SOURCES) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const m of src.matchAll(/^(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm)) if (!ADDED_SINCE_BUNDLE.includes(m[1])) names.add(m[1]);
  }
  expect(names.size).toBeGreaterThan(100);
  const types = async (base) => {
    const context = await browser.newContext();
    await stubNetwork(context);
    const page = await context.newPage();
    await page.goto(`${base}/?demo=1`);
    await page.waitForLoadState('networkidle');
    // Indirect eval runs in global scope, so it sees top-level let/const as well as functions.
    const out = await page.evaluate((list) => Object.fromEntries(list.map((n) => [n, (0, eval)(`typeof ${n}`)])), [...names]);
    await context.close();
    return out;
  };
  expect(await types(DIST)).toEqual(await types(LEGACY));
});
