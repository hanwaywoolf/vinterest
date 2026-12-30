/* Vinterest — owners for the small bits of user state the screens used to read and write
   themselves. Each keeps its keys exactly as before (so nothing on a device changes) and goes
   through Store, so sync sees every write.

   Synced (per docs/native-migration-spec.md §4): Settings, Favorites, Flags, LearnProgress.
   Server truth later, local for now: Entitlement. Device-only: Device, Handoff. */

/* Pro and the free scan allowance. For now these live on the device, which anyone can edit; the
   server will own them (entitlements and usage_counters) and this becomes a read-only cache of
   /me. Nothing else in the app reads vinterest_pro or vinterest_scan_count. */
const Entitlement = {
  PRO_KEY:'vinterest_pro', SCANS_KEY:'vinterest_scan_count',
  FREE_SCANS:10,
  // Signed in, Pro is whatever the server says (Account.me(), from /me). Signed out, the device
  // flag the Pro sheet sets (no real purchases exist yet); the server never trusts it.
  /* The testing switch: true makes everyone Pro (every Pro feature open, no Pro sheet or scan
     limit), matched by the Worker's ALL_PRO_FOR_TESTING for signed-in accounts. It ships false:
     Pro comes from a subscription (Billing) or a promo code. Tests set window.VINTEREST_REAL_PLANS
     to be sure of the plans as they ship. */
  ALL_PRO_FOR_TESTING:false,
  /* The Worker's /config says whether everyone is Pro (its ALL_PRO variable, Billing.allPro), so the
     test can end without an app update; until it has been heard, the constant above. */
  allPro(){
    if(typeof window!=='undefined'&&window.VINTEREST_REAL_PLANS) return false;
    const w=typeof Billing!=='undefined'?Billing.allPro():null;
    return w===null?this.ALL_PRO_FOR_TESTING:w;
  },
  isPro(){
    if(this.allPro()) return true;
    if(typeof Account!=='undefined'&&Account.signedIn()) return Account.tier()==='pro';
    return !!Store.get(this.PRO_KEY);
  },
  /* The Pro sheet's "Start Pro" (no real purchases yet). Screens listening for vinterest:pro update. */
  startPro(){ Store.set(this.PRO_KEY,'1'); try{ window.dispatchEvent(new Event('vinterest:pro')); }catch(e){} },
  scanCount(){ return parseInt(Store.get(this.SCANS_KEY)||'0'); },
  /* The free plan's label scans: FREE_SCANS a calendar month (UTC). Signed in, the server's count
     (/me's month, metered by the Worker's use_quota_month, which refuses the next scan with 429
     scan_limit); signed out, this phone's own count (vinterest_scan_month, device-only). */
  MONTH_KEY:'vinterest_scan_month',
  _month(){ return new Date().toISOString().slice(0,7); },
  _deviceMonth(){ const v=Store.getJSON(this.MONTH_KEY,null); return v&&v.m===this._month()?(v.n||0):0; },
  scansThisMonth(){
    if(typeof Account!=='undefined'&&Account.signedIn()){
      const m=(Account.me()||{}).month;
      return m&&m.start&&m.start.slice(0,7)===this._month()&&m.used?(m.used.label_scan||0):0;
    }
    return this._deviceMonth();
  },
  scansLeft(){ return this.isPro()?Infinity:Math.max(0,this.FREE_SCANS-this.scansThisMonth()); },
  // The month the free scans come back, as a name ("December").
  scansBackOn(){ const d=new Date(); return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)).toLocaleString('en-GB',{month:'long',timeZone:'UTC'}); },
  addScan(){
    Store.set(this.SCANS_KEY,this.scanCount()+1);
    Store.setJSON(this.MONTH_KEY,{m:this._month(),n:this._deviceMonth()+1});
    if(typeof Account!=='undefined'&&Account.signedIn()) Account.refreshMe().catch(()=>{});
  },
  // The server said the month is used up (another phone, a reinstall): this phone agrees from now on.
  noteScanLimit(){ Store.setJSON(this.MONTH_KEY,{m:this._month(),n:this.FREE_SCANS}); if(typeof Account!=='undefined'&&Account.signedIn()) Account.refreshMe().catch(()=>{}); },
  atScanLimit(){ return this.scansLeft()<=0; },
  /* Shelf scans (one photo of many bottles): FREE_SHELF a calendar month on the free plan, counted apart
     from label scans, so everyone can try one in a shop; Pro has only the weekly fair-use cap. Counted
     like label scans: the server's figure when signed in (/me's `month`), this phone's otherwise. */
  FREE_SHELF:2, SHELF_KEY:'vinterest_shelf_month',
  _deviceShelf(){ const v=Store.getJSON(this.SHELF_KEY,null); return v&&v.m===this._month()?(v.n||0):0; },
  shelfThisMonth(){
    if(typeof Account!=='undefined'&&Account.signedIn()){
      const m=(Account.me()||{}).month;
      return Math.max(this._deviceShelf(),m&&m.start&&m.start.slice(0,7)===this._month()&&m.used?(m.used.shelf_scan||0):0);
    }
    return this._deviceShelf();
  },
  shelfLeft(){ return this.isPro()?Infinity:Math.max(0,this.FREE_SHELF-this.shelfThisMonth()); },
  addShelfScan(){
    Store.setJSON(this.SHELF_KEY,{m:this._month(),n:this._deviceShelf()+1});
    if(typeof Account!=='undefined'&&Account.signedIn()) Account.refreshMe().catch(()=>{});
  },
  noteShelfLimit(){ Store.setJSON(this.SHELF_KEY,{m:this._month(),n:this.FREE_SHELF}); if(typeof Account!=='undefined'&&Account.signedIn()) Account.refreshMe().catch(()=>{}); },
  /* What wine list scanning still needs: null (go ahead), 'signin' or 'pro'. The Worker checks this
     itself (list_scan is PRO_ONLY in _worker.js) and never trusts the device flag, so with sign-in
     configured a signed-out phone needs to sign in even after "Start Pro", and a signed-in one needs
     Pro on the account (a subscription or a promo code). Without sign-in configured the Worker can't check, so the device flag counts. */
  listScanNeeds(){
    if(typeof Account!=='undefined'&&Account.available()){
      if(!Account.signedIn()) return 'signin';
      return this.isPro()?null:'pro';
    }
    return this.isPro()?null:'pro';
  },
};

/* App settings that follow the user between devices. Location and the onboarding answers are
   UserPrefs (pwa-prefs.js); these are the rest. */
const Settings = {
  ONBOARDED_KEY:'vinterest_onboarded', REGION_KEY:'vinterest_region', CURRENCY_KEY:'vinterest_currency',
  SCRIPT_LENGTH_KEY:'vinterest_script_length', SCANCARD_STYLE_KEY:'vinterest_scancard_style', THEME_KEY:'vinterest_theme',
  onboarded(){ return !!Store.get(this.ONBOARDED_KEY); },
  setOnboarded(){ Store.set(this.ONBOARDED_KEY,'1'); if(typeof WhatsNew!=='undefined') WhatsNew.markSeen(); if(typeof Signature!=='undefined') Signature.markWelcomed(); }, // someone new isn't told what's "new"
  region(){ return Store.get(this.REGION_KEY); },
  currency(){ return Store.get(this.CURRENCY_KEY); },
  /* Appearance: 'dark' (the story's stage, the default) or 'light'. Picked on Profile (ThemeControl);
     every screen that has moved onto the stage reads it through DeckTheme (pwa-app.jsx). */
  theme(){ return this.look()==='light'?'light':'dark'; },
  /* The look within that (Carey, 20 Dec 2026): 'signature' (the dark stage under their own taste's
     colours, the default), 'dark' (Dark & neon: the same stage and type without those colours) or
     'light' (Paper white). Every look takes the thin type and square edges (Signature.restyle).
     Dark & neon is stored as 'neon': a stored 'dark' is from before 2.0.0, when it was the only dark look, so it opens
     on Signature (Carey, 30 Dec 2026: the update hadn't switched their phone over). Paper white stays as picked. */
  look(){ const v=Store.get(this.THEME_KEY); return v==='light'?'light':v==='neon'?'dark':'signature'; },
  setTheme(t){ Store.set(this.THEME_KEY,t==='light'?'light':t==='dark'?'neon':'signature'); try{ window.dispatchEvent(new Event('vinterest:theme')); }catch(e){} },
  /* How long sommelier scripts run: 'short' | 'long'. */
  scriptLength(){ return Store.get(this.SCRIPT_LENGTH_KEY)||'long'; },
  setScriptLength(len){ Store.set(this.SCRIPT_LENGTH_KEY,len); },
  /* Where the sommelier script's budget is for: 'list' (a restaurant's wine list, the default) or 'shop'. */
  SCRIPT_PLACE_KEY:'vinterest_script_place',
  scriptPlace(){ return Store.get(this.SCRIPT_PLACE_KEY)==='shop'?'shop':'list'; },
  setScriptPlace(p){ Store.set(this.SCRIPT_PLACE_KEY,p==='shop'?'shop':'list'); },
  /* Scan cards as a swipe deck or a list (set from the preview panel). */
  scancardStyle(){ return Store.get(this.SCANCARD_STYLE_KEY)||'deck'; },
};

/* Per-device choices that shouldn't follow the user: the phone-layout override used by the
   preview panel, which WineDNA sections are folded away, and what the grape cluster last showed. */
/* When to ask for a store rating: straight after they rate a wine they loved (MIN_SCORE or more), once
   they've rated MIN_RATED wines, so the app has shown what it does, never within GAP_DAYS of the last
   ask and MAX times at most. Kept on this phone only (never synced or backed up). */
const ReviewAsk = {
  KEY:'vinterest_review_asked', MIN_SCORE:90, MIN_RATED:5, GAP_DAYS:120, MAX:3, DELAY_MS:1800,
  asked(){ const v=Store.getJSON(this.KEY,[]); return Array.isArray(v)?v:[]; },
  due(score,now=Date.now()){
    if(!(score>=this.MIN_SCORE)||!Platform.native()) return false;
    const rated=WineHistory.getAll().filter(w=>w.rating>0).length, a=this.asked();
    return rated>=this.MIN_RATED&&a.length<this.MAX&&(!a.length||now-a[a.length-1]>=this.GAP_DAYS*864e5);
  },
  afterRating(score){
    if(!this.due(score)) return false;
    Store.setJSON(this.KEY,[...this.asked(),Date.now()]);
    setTimeout(()=>{ Platform.requestReview(); },this.DELAY_MS);
    return true;
  },
};

const Device = {
  FORCE_MOBILE_KEY:'vinterest_force_mobile', DNA_COLLAPSE_KEY:'vinterest_dna_collapsed_v1',
  forceMobile(){ return Store.get(this.FORCE_MOBILE_KEY)==='1'; },
  dnaCollapsed(){ return Store.getJSON(this.DNA_COLLAPSE_KEY,null); },
  setDnaCollapsed(v){ Store.setJSON(this.DNA_COLLAPSE_KEY,v); },
  // Which of WineDNA's three views this phone last had open (taste, buy, know).
  dnaView(){ const v=Store.get('vinterest_dna_view'); return v==='buy'||v==='know'?v:'taste'; },
  setDnaView(v){ Store.set('vinterest_dna_view',v); },
  /* Each grape's score when Mastery's grape cluster was last seen on this phone, so the berries
     grow from there to today's size. */
  GRAPES_SEEN_KEY:'vinterest_grape_cluster_seen',
  grapesSeen(){ return Store.getJSON(this.GRAPES_SEEN_KEY,{})||{}; },
  setGrapesSeen(v){ Store.setJSON(this.GRAPES_SEEN_KEY,v); },
  /* Which Mastery sections they've folded away on this phone ({id: true}), kept for next time. */
  MASTERY_COLLAPSE_KEY:'vinterest_mastery_collapsed_v1',
  masteryCollapsed(){ const v=Store.getJSON(this.MASTERY_COLLAPSE_KEY,{}); return v&&typeof v==='object'?v:{}; },
  setMasteryCollapsed(v){ Store.setJSON(this.MASTERY_COLLAPSE_KEY,v); },
  /* How Mastery's grapes and regions were last shown on this phone, kept for next time:
     {grapes: 'bunch'|'list', grapeSkin: 'red'|'white', regions: 'map'|'list', regionView: view id}. */
  MASTERY_VIEW_KEY:'vinterest_mastery_view_v1',
  masteryView(){ const v=Store.getJSON(this.MASTERY_VIEW_KEY,{}); return v&&typeof v==='object'?v:{}; },
  setMasteryView(patch){ Store.setJSON(this.MASTERY_VIEW_KEY,{...this.masteryView(),...patch}); },
  /* The Wine Skills group last picked on Learn (tasting, ordering, buying, pairing, hosting), this phone only. */
  LEARN_SKILLS_KEY:'vinterest_learn_skills_v1',
  learnSkills(){ return Store.get(this.LEARN_SKILLS_KEY)||null; },
  setLearnSkills(id){ Store.set(this.LEARN_SKILLS_KEY,id); },
  /* How Learn's grapes were last shown on this phone: {filter: 'all'|'progress'|'done'|'locked', grid: bool}. */
  LEARN_GRAPES_KEY:'vinterest_learn_grapes_v1',
  // Learn's section explanations and My Wines' swipe tip show on the first few visits only (this phone).
  INTRO_VISITS:3,
  _visits(key){ const n=(parseInt(Store.get(key),10)||0)+1; Store.set(key,String(n)); return n<=this.INTRO_VISITS; },
  learnIntro(){ return this._visits('vinterest_learn_visits'); },
  winesTip(){ return this._visits('vinterest_mywines_visits'); },
  learnGrapes(){ const v=Store.getJSON(this.LEARN_GRAPES_KEY,{}); return v&&typeof v==='object'?v:{}; },
  setLearnGrapes(patch){ Store.setJSON(this.LEARN_GRAPES_KEY,{...this.learnGrapes(),...patch}); },
};

/* Wines hearted on the detail screen, by name and vintage. */
const Favorites = {
  KEY:'vinterest_favorites',
  list(){ const v=Store.getJSON(this.KEY,[]); return Array.isArray(v)?v:[]; },
  _is(f,w){ return f.name===(w&&w.name)&&String(f.vintage)===String(w&&w.vintage); },
  has(w){ return this.list().some(f=>this._is(f,w)); },
  /* Adds or removes the wine; returns whether it's now a favourite. */
  toggle(w){
    const favs=this.list(), i=favs.findIndex(f=>this._is(f,w));
    if(i>=0) favs.splice(i,1); else favs.push({name:w&&w.name,vintage:w&&w.vintage});
    Store.setJSON(this.KEY,favs);
    return i<0;
  },
};

/* One-off moments the user has already seen. */
const Flags = {
  WINEDNA_UNLOCK_SEEN_KEY:'vinterest_wineDNA_unlock_seen',
  wineDNAUnlockSeen(){ return !!Store.get(this.WINEDNA_UNLOCK_SEEN_KEY); },
  markWineDNAUnlockSeen(){ Store.set(this.WINEDNA_UNLOCK_SEEN_KEY,'1'); },
  /* The wine types whose "Explore Next is ready" moment has been shown (ExploreNext.toCelebrate);
     null until the app first looks. */
  // WineDNA's "What is WineDNA?" card, shown until they've read it once.
  DNA_WELCOME_KEY:'vinterest_dna_welcome_seen',
  dnaWelcomeSeen(){ return !!Store.get(this.DNA_WELCOME_KEY); },
  markDnaWelcomeSeen(){ Store.set(this.DNA_WELCOME_KEY,'1'); },
  EXPLORE_READY_KEY:'vinterest_explore_ready_seen',
  exploreReadySeen(){ return Store.getJSON(this.EXPLORE_READY_KEY,null); },
  setExploreReadySeen(types){ Store.setJSON(this.EXPLORE_READY_KEY,types); },
  /* The camera's "you can pick a photo from your gallery too" tip: shown on the first
     GALLERY_HINT_TIMES visits to the camera, then never again. */
  /* The reveal's controls tip (swipe, tap to pause, Skip): over the first REVEAL_TIPS_TIMES reveals. */
  REVEAL_TIPS_KEY:'vinterest_reveal_tips_v1', REVEAL_TIPS_TIMES:2,
  revealTipsDue(){ return (parseInt(Store.get(this.REVEAL_TIPS_KEY)||'0')||0)<this.REVEAL_TIPS_TIMES; },
  markRevealTips(){ Store.set(this.REVEAL_TIPS_KEY,(parseInt(Store.get(this.REVEAL_TIPS_KEY)||'0')||0)+1); },
  GALLERY_HINT_KEY:'vinterest_gallery_hint_v1', GALLERY_HINT_TIMES:3,
  galleryHintDue(){ return (parseInt(Store.get(this.GALLERY_HINT_KEY)||'0')||0)<this.GALLERY_HINT_TIMES; },
  markGalleryHint(){ Store.set(this.GALLERY_HINT_KEY,(parseInt(Store.get(this.GALLERY_HINT_KEY)||'0')||0)+1); },
  BACKUP_OFFER_KEY:'vinterest_backup_offer_dismissed',
  backupOfferDismissed(){ return !!Store.get(this.BACKUP_OFFER_KEY); },
  dismissBackupOffer(){ Store.set(this.BACKUP_OFFER_KEY,'1'); },
};

/* What they've read: beginner articles (vinterest_<id>_done) and Written for you pieces
   (vinterest_gen_article_<id>_done). */
const LearnProgress = {
  onRampDone(id){ return !!Store.get('vinterest_'+id+'_done'); },
  markOnRamp(id){ Store.set('vinterest_'+id+'_done','1'); },
  articleKey(id){ return 'vinterest_gen_article_'+id+'_done'; },
  articleDone(id){ return !!Store.get(this.articleKey(id)); },
  markArticle(id){ Store.set(this.articleKey(id),'1'); },
};

/* What one screen hands the next for this visit (session storage, never synced): the wine to
   show, the quiz to start, the article or guide to open. */
const Handoff = {
  _j(key){ return { get:(fallback=null)=>Store.getJSON(key,fallback,{session:true}), set:v=>Store.setJSON(key,v,{session:true}) }; },
  _s(key){ return { get:()=>Store.get(key,{session:true}), set:v=>Store.set(key,v,{session:true}) }; },
  get scanResult(){ return this._j('vinterest_scan_result'); },
  /* Open a wine: `data` is the scan_result shape ({wine, demo, source, view, existingRating…}). */
  openWine(data){ this.scanResult.set(data); },
  /* Change one part of the current scan result (tracked, the corrected wine…). */
  updateScanResult(patch){ this.scanResult.set({...this.scanResult.get({}),...patch}); },
  get wineList(){ return this._j('vinterest_winelist_result'); },
  get quiz(){ return this._j('vinterest_quiz_config2'); },
  get genArticle(){ return this._j('vinterest_gen_article'); },
  get guide(){ return this._s('vinterest_guide'); },
  /* A country course (CourseScreen): {country, ch}, ch being the chapter open to read. */
  get course(){ return this._j('vinterest_course'); },
  /* The exam to open (ExamScreen), by its id (Exams). */
  get exam(){ return this._s('vinterest_exam'); },
  /* The grape whose page (GrapeScreen) to open. */
  get grapePage(){ return this._s('vinterest_grape_page'); },
  /* The region whose page (RegionPageScreen) to open. */
  get regionPage(){ return this._s('vinterest_region_page'); },
  /* The palate trait whose page (PalateTraitScreen) to open: body, acidity, tannins or texture. */
  get palateTrait(){ return this._s('vinterest_palate_trait'); },
  /* WineDNA's trait page (DnaTraitScreen): {type, axis}. Not the palate page above: that one is
     Blind Calls, this one is the wines they choose. */
  get dnaTrait(){ return this._j('vinterest_dna_trait'); },
  /* Where Mastery was when a grape's page opened ({top, view: 'bunch'|'list'}), so going back
     lands on the grapes, not the top of the screen. Read once. */
  masteryReturn:{ set:v=>Store.setJSON('vinterest_mastery_return',v,{session:true}),
    take(){ const v=Store.getJSON('vinterest_mastery_return',null,{session:true}); Store.remove('vinterest_mastery_return',{session:true}); return v; } },
  /* Which Mastery section to open and scroll to ('palate'), read once. */
  masterySection:{ set:v=>Store.set('vinterest_mastery_section',v,{session:true}),
    take(){ const v=Store.get('vinterest_mastery_section',{session:true}); Store.remove('vinterest_mastery_section',{session:true}); return v; } },
  get onRampIdx(){ return this._s('vinterest_onramp_idx'); },
  get styleExplore(){ return this._j('vinterest_style_explore'); },
  /* How My Wines should open (type and sort), read once. */
  myWinesView:{ set:v=>Store.setJSON('vinterest_mywines_view',v,{session:true}),
    take(){ const v=Store.getJSON('vinterest_mywines_view',null,{session:true}); Store.remove('vinterest_mywines_view',{session:true}); return v||{}; } },
  /* Why Profile was opened: 'backup' (Home's backup offer) or 'listscan' (Wine List on the camera)
     opens the sign-in at the email step. Read once. */
  accountIntent:{ set:v=>Store.set('vinterest_account_intent',v,{session:true}),
    take(){ const v=Store.get('vinterest_account_intent',{session:true}); Store.remove('vinterest_account_intent',{session:true}); return v; } },
  /* The camera's starting mode: 'list' from Scan's Wine List card. Read once. */
  cameraMode:{ set:v=>Store.set('vinterest_camera_mode',v,{session:true}),
    take(){ const v=Store.get('vinterest_camera_mode',{session:true}); Store.remove('vinterest_camera_mode',{session:true}); return v; } },
  /* "Is this it?" answered for this scan. */
  confirmed(key){ return !!Store.get(key,{session:true}); },
  setConfirmed(key){ Store.set(key,'1',{session:true}); },
};
