/* Ginterest's shell (docs/ginterest.md): a gin companion at /gin/. Tabs for Home, Discover, GinDNA (with the shelf) and
   Learn around a Scan button; a gin, the camera, a scan's result, a bar menu and the unlock open over them. The route is the page's
   hash (#/gin/hendricks), so the phone's back gesture and the in-app arrow both step back. Booted instead of the
   consumer app's shell (GIN_ALL in scripts/app-sources.mjs). */
// The shelf is the thing a drinker owns, so it has the tab; GinDNA (their taste) opens from Home and from the shelf.
const GIN_TABS = [['', 'Home', 'home'], ['discover', 'Discover', 'discover'], ['scan', '', ''], ['shelf', 'Shelf', 'shelf'], ['learn', 'Learn', 'learn']];
/* The tabs' icons, drawn to one size and weight. */
const GIN_TAB_ICONS = {
  home: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" strokeLinejoin="round"/>,
  discover: <><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5" strokeLinecap="round"/></>,
  shelf: <><path d="M3 20h18 M9.5 20v-6.5c0-1.2 0.5-2 1.3-2.6V7h2.4v3.9c0.8 0.6 1.3 1.4 1.3 2.6V20" strokeLinecap="round" strokeLinejoin="round"/><path d="M10.6 4.5h2.8" strokeLinecap="round"/></>,
  dna: <><path d="M12 3l7.8 5.7-3 9.2H7.2l-3-9.2z" strokeLinejoin="round"/><path d="M12 8l3.6 2.6-1.4 4.2H9.8l-1.4-4.2z" strokeLinejoin="round"/></>,
  learn: <><path d="M4 6c3-1.5 5.5-1.5 8 0v13c-2.5-1.5-5-1.5-8 0zM20 6c-3-1.5-5.5-1.5-8 0v13c2.5-1.5 5-1.5 8 0z" strokeLinejoin="round"/></>,
};
const ginRoute = () => (location.hash || '').replace(/^#\/?/, '');

function GinApp() {
  const [route, setRoute] = React.useState(ginRoute);
  const [aged, setAged] = React.useState(() => window.GIN_AGE === 'off' || GinDevice.get('gin_age_ok') === '1');
  const [, bump] = React.useReducer((n) => n + 1, 0);
  const [toastText, setToast] = React.useState(''), toastTimer = React.useRef(null);
  const [state, setState] = React.useState({ query: '', style: 'All', flavour: null, seed: null, found: null, menu: null, cocktails: null, menuTab: null, shelfScan: null, mood: [] });
  const setUi = (patch) => setState((s) => ({ ...s, ...patch }));
  const toast = (t) => { setToast(t); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 2600); };
  const ui = { ...state, toast };

  React.useEffect(() => { const a = GinShelf.subscribe(bump), b = GinAccount.subscribe(bump); return () => { a(); b(); }; }, []);
  // Everyone's shared gins and barcodes (GinCloud): on opening, and when the app comes back on screen.
  // Gins on the shelf still drawn as the plain bottle get their own sketch, a few a visit (GinCloud.sketch).
  React.useEffect(() => { const t = setTimeout(() => GinCloud.sketch([...GinShelf.gins(), ...GinCatalogue.all()]), 1500); return () => clearTimeout(t); }, []);
  React.useEffect(() => { GinPlatform.statusBar(); GinBilling.start(); GinAccount.load(); }, []); // the unlock's price and any earlier purchase (docs/ginterest-store.md)
  React.useEffect(() => { GinCloud.sync(); const on = () => { if (document.visibilityState === 'visible') GinCloud.sync(); }; document.addEventListener('visibilitychange', on); return () => document.removeEventListener('visibilitychange', on); }, []);
  React.useEffect(() => { const on = () => setRoute(ginRoute()); window.addEventListener('hashchange', on); return () => window.removeEventListener('hashchange', on); }, []);
  // A new screen opens at its top.
  React.useLayoutEffect(() => { window.scrollTo(0, 0); }, [route]);

  /* replace: swap this screen for the next (camera modes, a scan's result) so back doesn't step through each one. */
  const go = (to, replace) => { const h = '#/' + to; if (replace) location.replace(h); else location.hash = h; };
  const back = () => { if (history.length > 1) history.back(); else go(''); };

  let [root, a, b] = route.split('/');
  // The website's demo: there is no camera in a picture of a phone, so Scan plays what a scan gives (a gin's story),
  // and #/demo/menu opens a bar's list as the menu reader would have read it.
  if (GIN_DEMO && root === 'scan') { root = 'story'; a = 'empress-1908'; } // a bottle worth looking at, and a high match for the sample drinker
  React.useEffect(() => { if (GIN_DEMO && route === 'demo/menu') { const list = [['Silent Pool', '$15', 'silent-pool'], ["Hendrick's", '$12', 'hendricks'], ['Monkey 47', '$16', 'monkey-47'], ['Empress 1908', '$14', 'empress-1908'], ['Tanqueray', '$10', 'tanqueray'], ['Opihr', '$13', 'opihr'], ['Caorunn', '$13', 'caorunn']];
    const drinks = [['Bramble', '$17', ['Gin', 'Lemon', 'Crème de mûre'], null, { citrus: 6, berry: 8, juniper: 3, floral: 1 }, 6, 'medium', 'Sharp lemon under a pour of blackberry.'], ['Southside', '$16', ['Hendrick\'s', 'Mint', 'Lime'], 'hendricks', { citrus: 6, green: 8, floral: 4, juniper: 3 }, 3, 'medium', 'Cool mint and lime, clean and bright.'],
      ['Negroni', '$18', ['Gin', 'Campari', 'Sweet vermouth'], null, { juniper: 4, citrus: 4, herbal: 7, earthy: 7, spice: 3 }, 4, 'strong', 'Bitter orange and herbs, stirred and strong.'], ['French 75', '$19', ['Gin', 'Lemon', 'Champagne'], null, { citrus: 8, floral: 4, juniper: 3, fruit: 3 }, 3, 'light', 'Lemon and bubbles: light and dry.'],
      ['Clover Club', '$17', ['Gin', 'Raspberry', 'Lemon', 'Egg white'], null, { berry: 7, citrus: 6, floral: 3, juniper: 3 }, 5, 'medium', 'Raspberry and lemon with a silky top.']];
    setUi({ menu: list.map(([raw, price, id]) => ({ raw, price, gin: GinCatalogue.get(id), known: true })), menuTab: null, mood: [],
      cocktails: drinks.map(([name, price, ingredients, ginId, profile, sweet, strength, note]) => ({ name, price, ingredients, ginId, gin: ginId ? GinCatalogue.get(ginId).name : null, profile, sweet, strength, note })) }); go('menu', true); } }, [route]);
  // The first cut's Match tab is part of Discover now.
  if (root === 'match') root = 'discover';
  document.body.dataset.route = root || 'home';
  const tab = { '': '', discover: 'discover', dna: 'shelf', shelf: 'shelf', learn: 'learn', scan: 'scan' }[root];
  let screen;
  if (root === 'gin') screen = <GinDetail key={a} id={decodeURIComponent(a || '')} go={go} back={back} ui={ui} setUi={setUi}/>;
  else if (root === 'discover') screen = <GinDiscover go={go} ui={ui} setUi={setUi}/>;
  else if (root === 'dna') screen = <GinDNATab go={go} back={back} ui={ui}/>;
  else if (root === 'shelf') screen = <GinShelfScreen go={go}/>;
  else if (root === 'learn') screen = <GinLearnTab key={route} go={go} back={back} sub={a} arg={b}/>;
  else if (root === 'unlock') screen = <GinUnlock back={back} ui={ui}/>;
  else if (root === 'account') screen = <GinAccountScreen go={go} back={back} ui={ui}/>;
  else if (root === 'privacy' || root === 'terms') screen = <GinLegal kind={root} back={back}/>;
  else if (root === 'review') screen = <GinReviewScreen go={go} back={back} ui={ui}/>;
  else if (root === 'scan') screen = <GinCameraScreen key={a} mode={a} go={go} back={back} ui={ui} setUi={setUi}/>;
  else if (root === 'story') {
    // A gin's story (gin-story.jsx): after a scan it leads on to what was found; otherwise back to the gin.
    const scanned = a === 'found' && state.found, g = scanned ? state.found.gin : GinCatalogue.get(decodeURIComponent(a || ''));
    // A rating given at the end of the story: after a scan it is carried to the result (where it is saved with the
    // gin, on the shelf or not); otherwise it is the gin's rating at once.
    const onRate = (n) => { if (scanned) setUi({ found: { ...state.found, stars: n } }); else GinShelf.rate(g.id, n); };
    screen = g ? <GinStoryScreen key={g.id} gin={g} onRate={onRate} doneLabel={scanned ? 'Add it or see more' : 'Done'} onDone={() => go(scanned ? 'found' : 'gin/' + g.id, true)}/> : <GinHome go={go} ui={ui}/>;
  }
  else if (root === 'found') screen = <GinFound go={go} ui={ui} setUi={setUi}/>;
  else if (root === 'menu') screen = <GinMenu go={go} ui={ui} setUi={setUi}/>;
  else if (root === 'shelfscan') screen = <GinShelfScan go={go} ui={ui} setUi={setUi}/>;
  else screen = <GinHome go={go} ui={ui}/>;

  // Ginterest is about alcohol: before anything else, the drinker says they are of legal drinking age (once per
  // device). The privacy policy and terms can be read without it.
  if (!aged && root !== 'privacy' && root !== 'terms') return <GinAgeGate onYes={() => { GinDevice.set('gin_age_ok', '1'); setAged(true); }} go={go}/>;
  return <>
    <div className="bubbles" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
    <main id="view" data-testid="gin-root" key={root + '/' + (a || '')}>{screen}</main>
    {root !== 'scan' && root !== 'story' && <nav id="tabs" aria-label="Main">{GIN_TABS.map(([k, label, ico]) => k === 'scan'
      ? <button key={k} className="tab-scan" data-testid="gin-tab-scan" aria-label="Scan" onClick={() => go('scan/label')}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M10 7h4M11 7v2.5c-1.5.8-2 2-2 3.5v4h6v-4c0-1.5-.5-2.7-2-3.5V7"/></svg></button>
      : <button key={k} className={'tab' + (tab === k ? ' on' : '')} data-testid={'gin-tab-' + (k || 'home')} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">{GIN_TAB_ICONS[ico]}</svg>{label}</button>)}</nav>}
    <div id="toast" role="status" aria-live="polite" className={toastText ? 'on' : ''}>{toastText}</div>
  </>;
}

// A signed-in drinker's things are kept in step with their account (gin-account.js).
GinSync.start();
ReactDOM.createRoot(document.getElementById('root')).render(<GinApp/>);
