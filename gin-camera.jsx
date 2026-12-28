/* Ginterest's camera and what it finds (docs/ginterest.md "Scanning"): the camera screen with its four modes (Bottle,
   Shelf, Barcode, Menu), the gin a scan or search found, and a bar menu ranked for tonight. The reading itself is GinScan. */
const GIN_MODES = [['label', 'Bottle', 'Fill the frame with the front label'], ['shelf', 'Shelf', 'Get every label in the shot, facing you'], ['barcode', 'Barcode', 'Line up the barcode'], ['menu', 'Menu', 'Capture the gin section of the menu']];

function GinCameraScreen({ mode, go, back, ui, setUi }) {
  const videoRef = React.useRef(null), fileRef = React.useRef(null), busyRef = React.useRef(false);
  const [cam, setCam] = React.useState('starting'), [busy, setBusy] = React.useState(null), [digits, setDigits] = React.useState('');
  const m = GIN_MODES.find((x) => x[0] === mode) || GIN_MODES[0];

  React.useEffect(() => {
    let stream = null, stop = null, gone = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false });
        if (gone) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = videoRef.current; v.srcObject = stream; await v.play().catch(() => {}); setCam('on');
        if (m[0] === 'barcode') stop = GinScan.watch(v, (code) => barcode(code));
      } catch (e) { setCam('off'); }
    })();
    return () => { gone = true; if (stop) stop(); if (stream) stream.getTracks().forEach((t) => t.stop()); };
  }, [m[0]]);

  async function run(label, sub, job) {
    if (busyRef.current) return; busyRef.current = true; setBusy([label, sub]);
    // This month's readings are used up (the server counts them): the free plan is shown what unlocking gives.
    try { await job(); } catch (e) { ui.toast(e.message || "Couldn't read that. Try again."); setBusy(null); if (e.code === 'cap_reached' && !GinShelf.unlocked()) go('unlock'); }
    busyRef.current = false;
  }
  const image = (src, asMode) => run(asMode === 'menu' ? 'Reading the menu…' : asMode === 'shelf' ? 'Reading your shelf…' : 'Identifying…', asMode === 'menu' ? 'Finding every gin and gin cocktail, and ranking them for you' : asMode === 'shelf' ? 'Finding every gin whose label can be read' : 'Reading the label and matching botanicals', async () => {
    if (asMode === 'shelf') {
      const r = await GinScan.shelf(await GinScan.shrink(src, 1800));
      setUi({ shelfScan: r }); go('shelfscan');
    } else if (asMode === 'menu') {
      const read = await GinScan.menu(await GinScan.shrink(src, 1800)), items = read.items;
      GinDevice.set('gin_menu_at', String(Date.now())); // Home's "At a bar?" stays away while menus are being scanned (GinNext)
      setUi({ menu: items, cocktails: read.cocktails, menuTab: null, mood: [] }); go('menu');
    } else {
      const r = await GinScan.label(await GinScan.shrink(src, 1300));
      if (r.barcode && (r.known || r.shared)) GinShelf.learnBarcode(r.barcode, r.gin.id);
      setUi({ found: { ...r, photo: await GinScan.shrink(src, 420, 0.8) } }); go(GinStory.due(r.gin.id) ? 'story/found' : 'found');
    }
  });
  const barcode = (code) => run('Looking up ' + code, 'Checking your scans and Open Food Facts', async () => {
    navigator.vibrate && navigator.vibrate(30);
    const r = await GinScan.barcode(code);
    if (!r) { ui.toast('Barcode not recognised. Try a photo of the label.'); setBusy(null); return; }
    setUi({ found: { ...r, barcode: String(code).replace(/\D/g, ''), photo: r.image || null } }); go(GinStory.due(r.gin.id) ? 'story/found' : 'found');
  });
  const shoot = () => {
    const v = videoRef.current;
    if (cam !== 'on' || !v || !v.videoWidth) return fileRef.current.click();
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    image(c.toDataURL('image/jpeg', 0.9), m[0]);
  };

  return <div className="scan" data-mode={m[0]} data-testid="gin-camera">
    <video ref={videoRef} playsInline muted className={cam === 'on' ? 'on' : ''}/>
    {cam === 'off' && <div className="scan-noperm on"><p>Allow camera access, or upload a photo.</p></div>}
    <div className="frame"><i/><i/><i/><i/>{m[0] === 'barcode' && <div className="laser"/>}</div>
    <header className="scan-top"><button className="icon-btn glass" onClick={back} aria-label="Close">✕</button>
      <div className="seg glass" role="tablist">{GIN_MODES.map(([k, l]) => <button key={k} role="tab" aria-selected={k === m[0]} data-testid={'gin-mode-' + k} className={k === m[0] ? 'on' : ''} onClick={() => go('scan/' + k, true)}>{l}</button>)}</div><span style={{ width: 40 }}/></header>
    <div className="scan-hint">{m[2]}</div>
    {m[0] === 'barcode' && <form className="digits" onSubmit={(e) => { e.preventDefault(); const d = digits.replace(/\D/g, ''); if (d) barcode(d); }}>
      <input data-testid="gin-digits" inputMode="numeric" aria-label="Barcode digits" placeholder="…or type the digits" value={digits} onChange={(e) => setDigits(e.target.value)}/><button className="btn sm">Look up</button></form>}
    <div className="scan-bottom">
      <label className="icon-btn glass" aria-label="Upload a photo">⇪<input ref={fileRef} data-testid="gin-file" type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) image(URL.createObjectURL(f), m[0] === 'barcode' ? 'label' : m[0]); }}/></label>
      <button className="shutter" data-testid="gin-shutter" onClick={shoot} aria-label="Take the photo"><span/></button>
      <button className="icon-btn glass" onClick={() => go('')} aria-label="Search by name instead">⌕</button></div>
    {busy && <div className="scan-busy on"><div className="spinner"/><b>{busy[0]}</b><span>{busy[1]}</span></div>}
  </div>;
}

/* What a scan or a search found: keep it on the shelf, rate it, or look at it. */
function GinFound({ go, ui, setUi }) {
  // Their own rating is where the stars start; one given at the end of the story comes with the scan.
  const r = ui.found, before = (r && GinShelf.rating(r.gin.id)) || {}, was = before.stars || 0, [stars, setStars] = React.useState((r && r.stars) || was);
  if (!r) return <GinHome go={go} ui={ui}/>;
  const g = r.gin, near = GinMatch.neighbours(g, GinCatalogue.all(), new Set([g.id]), 6), owned = GinShelf.owned(g.id), changed = stars > 0 && stars !== was;
  const keep = (shelf, saving) => {
    let gin = g;
    if (!r.known) { gin = GinShelf.keep(g); GinCloud.confirm(r); } // keeping it says the reading was right: it joins everyone's catalogue
    if (r.barcode) GinShelf.learnBarcode(r.barcode, gin.id);
    if (shelf) { if (!GinShelf.canAdd()) return go('unlock'); GinShelf.add(gin.id, r.photo && !gin.image ? { photo: r.photo } : {}); ui.toast(`${gin.name} added to your shelf`); }
    if (changed) GinShelf.rate(gin.id, stars);
    if (changed && !shelf) ui.toast(`Rated ${ginStars(stars)}. It counts toward your GinDNA.`);
    // Saving a rating goes straight to the gin: no story in the way.
    setUi({ found: null }); go((!saving && GinStory.due(gin.id) ? 'story/' : 'gin/') + gin.id, true); // a gin found by typing its name gets its story once it's kept
  };
  return <div data-testid="gin-found">
    <header className="top"><button className="icon-btn" onClick={() => go('scan/label', true)} aria-label="Scan again">←</button><span className="muted small">{r.confidence ? `${r.confidence}% sure` : ''}{r.source ? ' · via ' + r.source : ''}</span></header>
    <div className="found">
      {/* The photo stands beside the drawing only for a gin new to Ginterest, to check the reading against. */}
      <div className="found-art">{!r.known && r.photo && /^(data:image\/|https:)/.test(r.photo) && <img src={r.photo} alt="Your photo"/>}<GinArt gin={g} size={0.8}/></div>
      <div className="eyebrow">{r.known ? 'Matched' : 'New to Ginterest'}</div>
      <h1 className="d-name" data-testid="gin-found-name">{g.name}</h1>
      <p className="muted">{[g.style, g.country, g.abv && g.abv + '%'].filter(Boolean).join(' · ')}</p>
      {/* What Ginterest already knows about this gin and this drinker comes first (Carey, 28 Dec 2026: a rescan of a
          rated gin said nothing of the rating or the match). */}
      {(was > 0 || owned || GinShelf.wished(g.id)) && <div className="row-tags found-tags" data-testid="gin-found-mine">{was > 0 && <span>You rated it {ginStars(was)}</span>}{owned && <span>On your shelf</span>}{GinShelf.wished(g.id) && <span>On your wishlist</span>}</div>}
      <GinFit gin={g}/>
      {before.note && <div className="card" data-testid="gin-found-note"><div className="card-h">Your note</div><p>{before.note}</p></div>}
      {g.note && <p className="lede">{g.note}</p>}
      {r.shared && <p className="shared-note" data-testid="gin-shared">You've added this gin to Ginterest for everyone. Thanks.</p>}
      {!r.known && !r.shared && <p className="muted small">Ginterest wasn't sure enough to add this for everyone, so it stays on your device.</p>}
      <div className="card serve" data-testid="gin-found-serve"><div className="card-h">Serve it with</div><p className="serve-line"><b>{g.serve.garnish}</b> and <b>{ginMixer(g.serve.tonic)}</b></p></div>
      <div className="card rate"><div className="card-h">{was ? 'Your rating' : 'Tasted it? Rate it'}</div><GinStars big value={stars} onRate={setStars}/></div>
      {/* Once it is rated, saving the rating is the first thing offered: they may have tasted it without owning it
          (Carey, 25 Dec 2026). Both buttons keep the rating. */}
      <div className="actions col">
        {changed && <button className="btn primary wide" data-testid="gin-save-rating" onClick={() => keep(false, true)}>{was ? 'Change my rating' : 'Save my rating'} · {ginStars(stars)}</button>}
        {owned ? <button className={'btn wide ' + (changed ? 'ghost' : 'primary')} data-testid="gin-open-mine" onClick={() => { setStars(was); setUi({ found: null }); go('gin/' + g.id, true); }}>Open its page</button>
          : <button className={'btn wide ' + (changed ? 'ghost' : 'primary')} data-testid="gin-keep" onClick={() => keep(true)}>{changed ? 'Save it and add to my shelf' : 'Add to my shelf'}</button>}
        {!owned && !changed && <button className="btn ghost wide" data-testid="gin-look" onClick={() => keep(false)}>{was ? 'Open its page' : 'Just looking · see details'}</button>}
        <button className="link" data-testid="gin-not-right" onClick={() => { setUi({ found: null, query: '' }); go('discover'); }}>Not right? Search for it</button></div>
      <GinSection title="Similar gins"><GinScroller>{near.map((n) => <GinTile key={n.gin.id} gin={n.gin} score={n.score} kind="similar" go={go}/>)}</GinScroller></GinSection>
    </div>
  </div>;
}

/* A bar's menu, ranked: its gins and its gin cocktails, against the palate or against what they're in the mood for
   tonight. "Order this" is the best gin not already on their shelf at home, or the best cocktail. A cocktail is ranked
   on the drink in the glass (GinMatch.fitDrink), not on its gin (Carey, 27 Dec 2026: at a bar people scan the cocktail
   list as often as the gin list). */
function GinCocktailGlass({ strength, color }) {
  // Short and strong in a coupe, long and light in a highball, the rest in a rocks glass.
  const d = strength === 'strong' ? <><path d="M10 12h28c0 9-6 15-14 15s-14-6-14-15z"/><path d="M24 27v13M16 40h16"/></> : strength === 'light' ? <><path d="M15 8h18l-2 32H17z"/><path d="M16 18h16"/></> : <><path d="M12 16h24l-2.5 24h-19z"/><path d="M13.5 26h21"/></>;
  return <svg className="cocktail-glass" viewBox="0 0 48 48" fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
}
function GinMenu({ go, ui, setUi }) {
  const items = ui.menu, drinks = ui.cocktails || [];
  if (!items) return <GinHome go={go} ui={ui}/>;
  const mood = new Set(ui.mood || []);
  let pal = GinShelf.palate();
  if (mood.size) pal = { profile: Object.fromEntries(GIN_AXES.map((a) => [a.id, mood.has(a.id) ? 8.5 : 3])), sweet: mood.has('sweet') ? 6 : 2 };
  const favs = Object.entries(GinShelf.state().ratings).filter(([, r]) => r.stars >= 4).map(([id]) => GinCatalogue.get(id)).filter(Boolean);
  const ranked = items.map((it, i) => {
    const score = pal ? GinMatch.fit(pal, it.gin) : null, tags = [], r = GinShelf.rating(it.gin.id);
    const like = favs.filter((f) => f.id !== it.gin.id).map((f) => ({ f, s: GinMatch.similarity(f, it.gin) })).sort((a, b) => b.s - a.s)[0];
    if (r && r.stars) tags.push(`You rated ${ginStars(r.stars)}`);
    if (GinShelf.owned(it.gin.id)) tags.push('On your shelf at home');
    if (like && like.s >= 75) tags.push(`Like your ${like.f.name}`);
    return { ...it, i, score, tags };
  }).sort((a, b) => (b.score || 0) - (a.score || 0));
  const mixed = drinks.map((c, i) => { const g = c.ginId ? GinCatalogue.get(c.ginId) : null, r = g && GinShelf.rating(g.id), tags = [];
    if (r && r.stars) tags.push(`You rated its gin ${ginStars(r.stars)}`);
    return { ...c, i, g, tags, score: pal ? GinMatch.fitDrink(pal, c) : null, lead: GinMatch.signature(c) };
  }).sort((a, b) => (b.score || 0) - (a.score || 0));
  if (!ranked.length && !mixed.length) return <div data-testid="gin-menu"><header className="top"><button className="icon-btn" onClick={() => go('scan/menu', true)} aria-label="Scan again">←</button><h1 className="page">Bar menu</h1></header><p className="pad muted">No gins or gin cocktails found on that menu. Try a closer, flatter photo.</p></div>;
  const tab = (ui.menuTab === 'cocktails' && mixed.length) || !ranked.length ? 'cocktails' : 'gins';
  const best = ranked.find((r) => !GinShelf.owned(r.gin.id)) || ranked[0];
  const topOwned = best && ranked[0] !== best && GinShelf.owned(ranked[0].gin.id) && (ranked[0].score || 0) > (best.score || 0) ? ranked[0] : null;
  const top = mixed[0], leads = (c) => c.lead.map((a) => a.label.toLowerCase()).join(' and ');
  const save = (i) => { const g = GinShelf.keep(items[i].gin); const next = items.slice(); next[i] = { ...items[i], gin: g, known: true }; setUi({ menu: next }); ui.toast(`Saved ${g.name}`); };
  const toggle = (k) => { const next = new Set(mood); if (next.has(k)) next.delete(k); else next.add(k); setUi({ mood: [...next] }); };
  const count = [ranked.length && `${ranked.length} gin${ranked.length > 1 ? 's' : ''}`, mixed.length && `${mixed.length} cocktail${mixed.length > 1 ? 's' : ''}`].filter(Boolean).join(' · ');
  return <div data-testid="gin-menu">
    <header className="top"><button className="icon-btn" onClick={() => go('scan/menu', true)} aria-label="Scan again">←</button><h1 className="page">Tonight</h1><span className="muted small" data-testid="gin-menu-count">{count}</span></header>
    {ranked.length > 0 && mixed.length > 0 && <div className="seg" role="tablist" aria-label="Gins or cocktails">{[['gins', `Gins · ${ranked.length}`], ['cocktails', `Cocktails · ${mixed.length}`]].map(([id, text]) =>
      <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} data-testid={'gin-menu-tab-' + id} onClick={() => setUi({ menuTab: id })}>{text}</button>)}</div>}
    {tab === 'gins' ? <div className="best" data-testid="gin-best" style={{ '--tint': GinMatch.tint(best.gin) }}>
      <div className="best-art"><GinArt gin={best.gin} size={0.55}/></div>
      <div><div className="eyebrow">Order this</div><h2>{best.gin.name}</h2>
        <p>{[best.score != null && `${best.score}% match`, best.price].filter(Boolean).join(' · ')}</p>
        <p className="small">Ask for <b>{best.gin.serve.garnish.toLowerCase()}</b> and <b>{ginMixer(best.gin.serve.tonic)}</b>.</p>
        {topOwned && <p className="small">Your top match, {topOwned.gin.name}, is already on your shelf, so try something new.</p>}
        {best.known && <button className="btn ghost sm" onClick={() => go('gin/' + best.gin.id)}>Details</button>}</div></div>
    : <div className="best" data-testid="gin-best-cocktail" style={{ '--tint': top.lead[0].color }}>
      <div className="best-art"><GinCocktailGlass strength={top.strength} color={top.lead[0].color}/></div>
      <div><div className="eyebrow">Order this</div><h2>{top.name}</h2>
        <p>{[top.score != null && `${top.score}% match`, top.price].filter(Boolean).join(' · ')}</p>
        <p className="small">{top.note || `Leads with ${leads(top)}.`}</p>
        {top.gin && <p className="small">Made with <b>{top.gin}</b>.</p>}
        {top.g && <button className="btn ghost sm" onClick={() => go('gin/' + top.g.id)}>About its gin</button>}</div></div>}
    <div className="card"><div className="card-h">{pal && !mood.size ? 'Ranked for your palate. Fancy something different tonight?' : 'What are you in the mood for?'}</div>
      <div className="chips wrap">{[...GIN_AXES.map((a) => [a.id, a.label]), ['sweet', 'Sweeter']].map(([k, l]) => <button key={k} className={'chip' + (mood.has(k) ? ' on' : '')} aria-pressed={mood.has(k)} onClick={() => toggle(k)}>{l}</button>)}</div></div>
    {tab === 'gins' ? <div className="rows">{ranked.map((r) => <div key={r.i} className={'row menu-row' + (r === best ? ' top' : '')} data-testid="gin-menu-row">
      <div className="row-art"><GinArt gin={r.gin} size={0.3} fit/></div>
      <div className="row-body"><div className="row-name">{r.gin.name}</div><div className="row-sub">{r.raw !== r.gin.name ? r.raw : r.gin.style}{r.price ? ' · ' + r.price : ''}</div>
        {r.tags.length > 0 && <div className="row-tags">{r.tags.map((t) => <span key={t}>{t}</span>)}</div>}
        <div className="row-serve">{r.gin.serve.garnish} · {r.gin.serve.tonic}</div></div>
      {r.score != null && <GinScore v={r.score}/>}
      {r.known ? <button className="row-link" onClick={() => go('gin/' + r.gin.id)} aria-label={'Open ' + r.gin.name}>›</button> : <button className="row-link" onClick={() => save(r.i)} aria-label={'Save ' + r.gin.name}>＋</button>}
    </div>)}</div>
    : <div className="rows">{mixed.map((c) => <div key={c.i} className={'row menu-row cocktail-row' + (c === top ? ' top' : '')} data-testid="gin-cocktail-row">
      <div className="row-art"><GinCocktailGlass strength={c.strength} color={c.lead[0].color}/></div>
      <div className="row-body"><div className="row-name">{c.name}</div>
        <div className="row-sub">{[c.lead.map((a) => a.label).join(' · '), c.strength === 'strong' ? 'Strong' : c.strength === 'light' ? 'Long and light' : null, c.price].filter(Boolean).join(' · ')}</div>
        {c.tags.length > 0 && <div className="row-tags">{c.tags.map((t) => <span key={t}>{t}</span>)}</div>}
        <div className="row-serve">{c.ingredients.length ? c.ingredients.join(' · ') : c.note}</div></div>
      {c.score != null && <GinScore v={c.score}/>}
      {c.g ? <button className="row-link" onClick={() => go('gin/' + c.g.id)} aria-label={'Open ' + c.g.name}>›</button> : <span className="row-link" aria-hidden="true"/>}
    </div>)}</div>}
    {!pal && <p className="muted small pad">Rate a few gins and this list ranks itself to your palate.</p>}
  </div>;
}

/* A shelf scan's result: every gin read from one photo, ticked to go on the shelf (ones already there are said so and
   left out). The free plan's limit applies to how many can be added. */
function GinShelfScan({ go, ui, setUi }) {
  const r = ui.shelfScan;
  const [off, setOff] = React.useState(() => new Set());
  if (!r) return <GinHome go={go} ui={ui}/>;
  const fresh = r.items.filter((it) => !GinShelf.owned(it.gin.id)), had = r.items.filter((it) => GinShelf.owned(it.gin.id));
  const picked = fresh.filter((it) => !off.has(it.gin.id));
  const toggle = (id) => { const n = new Set(off); if (n.has(id)) n.delete(id); else n.add(id); setOff(n); };
  const add = () => {
    let added = 0, full = false;
    for (const it of picked) { if (!GinShelf.canAdd()) { full = true; break; } const g = it.known ? it.gin : GinShelf.keep(it.gin); if (!it.known) GinCloud.confirm(it); GinShelf.add(g.id); added++; }
    setUi({ shelfScan: null });
    if (full) { ui.toast(`Added ${added}. The free shelf is full.`); go('unlock', true); } else { ui.toast(`${added} gin${added === 1 ? '' : 's'} added to your shelf`); go('shelf', true); }
  };
  return <div data-testid="gin-shelfscan">
    <header className="top"><button className="icon-btn" onClick={() => go('scan/shelf', true)} aria-label="Scan again">←</button><h1 className="page">Your shelf</h1><span className="muted small">{r.items.length} read</span></header>
    {!r.items.length ? <p className="pad muted">No gin labels could be read in that photo. Try closer, with the labels facing you and in good light.</p> : <>
      <p className="sec-lede">{fresh.length ? 'Untick any that are wrong, then add the rest.' : 'Every gin read is already on your shelf.'}{r.unread > 0 ? ` ${r.unread} more bottle${r.unread > 1 ? 's' : ''} couldn't be read: scan ${r.unread > 1 ? 'those' : 'it'} one at a time.` : ''}</p>
      <div className="rows">{fresh.map((it) => { const on = !off.has(it.gin.id);
        return <button key={it.gin.id} className={'row pick-row' + (on ? ' on' : '')} role="checkbox" aria-checked={on} data-testid="gin-shelfscan-row" onClick={() => toggle(it.gin.id)}>
          <div className="row-art"><GinArt gin={it.gin} size={0.3} fit/></div>
          <div className="row-body"><div className="row-name">{it.gin.name}</div><div className="row-sub">{[it.gin.style, it.gin.country].filter(Boolean).join(' · ')}</div>
            <div className="row-serve">{it.known ? `${it.confidence}% sure` : it.shared ? 'New to Ginterest: added for everyone' : 'New to Ginterest: adding it shares it with everyone'}</div></div>
          <span className="tick" aria-hidden="true">{on ? '✓' : ''}</span></button>; })}
        {had.map((it) => <div key={it.gin.id} className="row had"><div className="row-art"><GinArt gin={it.gin} size={0.3} fit/></div><div className="row-body"><div className="row-name">{it.gin.name}</div><div className="row-sub">Already on your shelf</div></div></div>)}</div>
      <div className="pad-x sticky-cta">{fresh.length > 0 && <button className="btn primary wide" data-testid="gin-shelfscan-add" disabled={!picked.length} onClick={add}>{picked.length ? `Add ${picked.length} to my shelf` : 'Nothing ticked'}</button>}
        <button className="btn ghost wide" onClick={() => go('scan/shelf', true)}>Scan another shelf</button></div>
    </>}
  </div>;
}
