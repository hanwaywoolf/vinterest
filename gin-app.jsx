/* Ginterest's shell (docs/ginterest.md): a gin companion at /gin/. Tabs for Discover, Shelf, Match and Learn around a
   Scan button; a gin, the camera, a scan's result, a bar menu and the unlock open over them. The route is the page's
   hash (#/gin/hendricks), so the phone's back gesture and the in-app arrow both step back. Booted instead of the
   consumer app's shell (GIN_ALL in scripts/app-sources.mjs). */
const GIN_TABS = [['', 'Discover', '◎'], ['shelf', 'Shelf', '▥'], ['scan', '', ''], ['match', 'Match', '⟡'], ['learn', 'Learn', '❦']];
const ginRoute = () => (location.hash || '').replace(/^#\/?/, '');

function GinApp() {
  const [route, setRoute] = React.useState(ginRoute);
  const [, bump] = React.useReducer((n) => n + 1, 0);
  const [toastText, setToast] = React.useState(''), toastTimer = React.useRef(null);
  const [state, setState] = React.useState({ query: '', style: 'All', seed: null, lens: 'neighbours', found: null, menu: null, mood: [] });
  const setUi = (patch) => setState((s) => ({ ...s, ...patch }));
  const toast = (t) => { setToast(t); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 2600); };
  const ui = { ...state, toast };

  React.useEffect(() => GinShelf.subscribe(bump), []);
  React.useEffect(() => { const on = () => setRoute(ginRoute()); window.addEventListener('hashchange', on); return () => window.removeEventListener('hashchange', on); }, []);
  // A new screen opens at its top.
  React.useLayoutEffect(() => { window.scrollTo(0, 0); }, [route]);

  /* replace: swap this screen for the next (camera modes, a scan's result) so back doesn't step through each one. */
  const go = (to, replace) => { const h = '#/' + to; if (replace) location.replace(h); else location.hash = h; };
  const back = () => { if (history.length > 1) history.back(); else go(''); };

  const [root, a, b] = route.split('/');
  document.body.dataset.route = root || 'home';
  const tab = { '': '', shelf: 'shelf', match: 'match', learn: 'learn', scan: 'scan' }[root];
  let screen;
  if (root === 'gin') screen = <GinDetail key={a} id={decodeURIComponent(a || '')} go={go} back={back} ui={ui} setUi={setUi}/>;
  else if (root === 'shelf') screen = <GinShelfTab go={go}/>;
  else if (root === 'match') screen = <GinMatchTab go={go} ui={ui} setUi={setUi}/>;
  else if (root === 'learn') screen = <GinLearn key={route} go={go} back={back} sub={a} arg={b}/>;
  else if (root === 'unlock') screen = <GinUnlock back={back} ui={ui}/>;
  else if (root === 'scan') screen = <GinCameraScreen key={a} mode={a} go={go} back={back} ui={ui} setUi={setUi}/>;
  else if (root === 'found') screen = <GinFound go={go} ui={ui} setUi={setUi}/>;
  else if (root === 'menu') screen = <GinMenu go={go} ui={ui} setUi={setUi}/>;
  else screen = <GinDiscover go={go} ui={ui} setUi={setUi}/>;

  return <>
    <div className="bubbles" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
    <main id="view" data-testid="gin-root" key={root + '/' + (a || '')}>{screen}</main>
    {root !== 'scan' && <nav id="tabs" aria-label="Main">{GIN_TABS.map(([k, label, ico]) => k === 'scan'
      ? <button key={k} className="tab-scan" data-testid="gin-tab-scan" aria-label="Scan" onClick={() => go('scan/label')}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M10 7h4M11 7v2.5c-1.5.8-2 2-2 3.5v4h6v-4c0-1.5-.5-2.7-2-3.5V7"/></svg></button>
      : <button key={k} className={'tab' + (tab === k ? ' on' : '')} data-testid={'gin-tab-' + (k || 'discover')} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}><span aria-hidden="true">{ico}</span>{label}</button>)}</nav>}
    <div id="toast" role="status" aria-live="polite" className={toastText ? 'on' : ''}>{toastText}</div>
  </>;
}

ReactDOM.createRoot(document.getElementById('root')).render(<GinApp/>);
