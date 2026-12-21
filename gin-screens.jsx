/* Ginterest's screens (docs/ginterest.md). Markup and wiring only: what is on the shelf, matching, scanning and the
   catalogue live in gin-shelf.js, gin-match.js, gin-scan.js. Styles are classes in gin/gin.css. Every screen gets
   `go(route)` to move, and `toast(text)`. */

/* ---------- small pieces ---------- */
function GinArt({ gin, fill = 1, size = 1, photo }) {
  const src = photo || gin.image;
  const [bad, setBad] = React.useState(false);
  if (src && !bad && /^(https:|data:image\/)/.test(src)) return <img className="bottle-img" src={src} alt={gin.name} loading="lazy" onError={() => setBad(true)}/>;
  return <span className="art" dangerouslySetInnerHTML={{ __html: GinBottle.svg(gin, { fill, size }) }}/>;
}

function GinRadar({ profile, compare, size = 220 }) {
  const n = GIN_AXES.length, c = size / 2, R = c - 42;
  const pt = (i, v) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [c + Math.cos(a) * R * v / 10, c + Math.sin(a) * R * v / 10]; };
  const poly = (p) => GIN_AXES.map((x, i) => pt(i, p[x.id] || 0).join(',')).join(' ');
  return <svg className="radar" overflow="visible" viewBox={`0 0 ${size} ${size}`} width="100%" style={{ maxWidth: size }} role="img" aria-label="Flavour chart">
    {[2.5, 5, 7.5, 10].map((r) => <polygon key={r} className="ring" points={GIN_AXES.map((_, i) => pt(i, r).join(',')).join(' ')}/>)}
    {GIN_AXES.map((x, i) => { const [x2, y2] = pt(i, 10); return <line key={x.id} className="spoke" x1={c} y1={c} x2={x2} y2={y2}/>; })}
    {compare && <polygon className="cmp" points={poly(compare)}/>}
    <polygon className="main" points={poly(profile)}/>
    {GIN_AXES.map((x, i) => { const [dx, dy] = pt(i, profile[x.id] || 0); return <circle key={x.id} cx={dx} cy={dy} r="3" fill={x.color}/>; })}
    {GIN_AXES.map((x, i) => { const [lx, ly] = pt(i, 12.4); return <text key={x.id} x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fill={x.color}>{x.label}</text>; })}
  </svg>;
}

function GinStars({ value = 0, onRate, big }) {
  return <div className={'stars' + (big ? ' big' : '')} role="radiogroup" aria-label="Your rating" data-testid="gin-stars">
    {[1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={n === value} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={n <= value ? 'on' : ''} onClick={() => onRate(n)}>★</button>)}
  </div>;
}

const GinScore = ({ v }) => <span className="score" style={{ '--s': v }}>{v}<small>%</small></span>;

function GinTile({ gin, score, why, fill, go }) {
  const r = GinShelf.rating(gin.id), mine = GinShelf.bottle(gin.id);
  return <button className="tile" data-testid="gin-tile" onClick={() => go('gin/' + gin.id)}>
    <div className="tile-art" style={{ '--tint': GinMatch.tint(gin) }}><GinArt gin={gin} size={0.62} fill={fill != null ? fill : 1} photo={mine && mine.photo}/>
      {score != null && <GinScore v={score}/>}{mine && <span className="owned" title="On your shelf">●</span>}</div>
    <div className="tile-name">{gin.name}</div>
    <div className="tile-sub">{why || `${gin.style} · ${gin.country}`}{r && r.stars ? ` · ${'★'.repeat(r.stars)}` : ''}</div>
  </button>;
}

function GinRow({ gin, score, why, onClick, children }) {
  return <button className="row" data-testid="gin-row" onClick={onClick}>
    <div className="row-art"><GinArt gin={gin} size={0.3}/></div>
    <div className="row-body"><div className="row-name">{gin.name}</div><div className="row-sub">{why || `${gin.style} · ${gin.country}`}</div>{children}</div>
    {score != null && <GinScore v={score}/>}
  </button>;
}

const GinSection = ({ title, aside, children, testid }) => <section className="sec" data-testid={testid}><div className="sec-h"><h2>{title}</h2>{aside}</div>{children}</section>;
const GinScroller = ({ children }) => <div className="scroller">{children}</div>;
const ginMixer = (t) => (/tonic|none|soda|ale|half/i.test(t) ? t : t + ' tonic');

/* ---------- Discover ---------- */
function GinDiscover({ go, ui, setUi }) {
  const pal = GinShelf.palate(), owned = new Set(Object.keys(GinShelf.state().shelf));
  const picks = pal ? GinMatch.forPalate(pal, GinCatalogue.all(), owned, 10) : [];
  let list = GinMatch.search(ui.query, GinCatalogue.all());
  if (ui.style && ui.style !== 'All') list = list.filter((g) => g.style === ui.style);
  const [asking, setAsking] = React.useState(false);
  const ask = async () => {
    setAsking(true);
    try { const r = await GinScan.byName(ui.query); if (r.confidence < 30) ui.toast("Couldn't find a gin by that name"); else { setUi({ found: { ...r, source: 'search' } }); go('found'); } }
    catch (e) { ui.toast(e.message); }
    setAsking(false);
  };
  return <div data-testid="gin-discover">
    <header className="top"><div className="wordmark" data-testid="gin-logo" aria-label="Ginterest">Gin<span>terest</span></div>
      <button className="icon-btn" onClick={() => go('unlock')} aria-label="Lifetime access">{GinShelf.unlocked() ? '✦' : '◇'}</button></header>
    {pal ? <div className="hero palate" data-testid="gin-palate">
      <div><div className="eyebrow">Your palate</div><h1>You lean <em>{GinMatch.lean(pal)}</em></h1>
        <p className="muted">Built from {pal.basis} gin{pal.basis > 1 ? 's' : ''} you own or rated. Rate more and it sharpens.</p>
        <button className="btn ghost sm" onClick={() => go('match')}>See your matches</button></div>
      <div className="hero-radar"><GinRadar profile={pal.profile} size={200}/></div></div>
    : <div className="hero intro"><div className="eyebrow">Welcome to Ginterest</div>
        <h1>Find the gin<br/><em>you'll actually love.</em></h1>
        <p className="muted">Scan a bottle, a barcode or a bar menu. Rate what you drink and Ginterest learns your palate, then finds the next bottle and its perfect serve.</p>
        <div className="hero-ctas"><button className="btn primary" onClick={() => go('scan/label')}>Scan your first bottle</button><button className="btn ghost" onClick={() => go('learn')}>How gin tastes</button></div>
        <div className="hero-bottles" data-testid="gin-hero-bottles">{['hendricks', 'monkey-47', 'roku', 'bombay-sapphire', 'gin-mare'].map((id) => GinCatalogue.get(id)).filter(Boolean).map((g) => <GinArt key={g.id} gin={g} size={0.42}/>)}</div>
        <div className="shelf" aria-hidden="true"/></div>}
    <div className="search"><span aria-hidden="true">⌕</span><input data-testid="gin-search" type="search" placeholder="Search gins, botanicals, countries" value={ui.query} autoComplete="off" onChange={(e) => setUi({ query: e.target.value })}/></div>
    <div className="chips">{['All', ...Object.keys(GinGuide.styles)].map((s) => <button key={s} className={'chip' + ((ui.style || 'All') === s ? ' on' : '')} onClick={() => setUi({ style: s })}>{s}</button>)}</div>
    {picks.length > 0 && !ui.query && <GinSection title="Picked for your palate"><GinScroller>{picks.map((p) => <GinTile key={p.gin.id} gin={p.gin} score={p.score} go={go}/>)}</GinScroller></GinSection>}
    <GinSection title={ui.query ? <>Results <small>{list.length}</small></> : ui.style && ui.style !== 'All' ? ui.style : 'All gins'} testid="gin-grid">
      {list.length ? <div className="grid">{list.map((g) => <GinTile key={g.id} gin={g} go={go}/>)}</div> : <p className="muted pad">No gins match that yet.</p>}
      {ui.query.trim().length > 2 && <button className="ask" data-testid="gin-ask" disabled={asking} onClick={ask}>{asking ? <><span className="spinner sm"/> Asking…</> : <><b>Can't see it?</b> Ask Ginterest to find “{ui.query}”</>}</button>}
    </GinSection>
  </div>;
}

/* ---------- a gin ---------- */
function GinDetail({ id, go, back, ui, setUi }) {
  const g = GinCatalogue.get(id);
  const buyRef = React.useRef(null);
  if (!g) return <div><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header><p className="pad muted">That gin isn't in the catalogue.</p></div>;
  const r = GinShelf.rating(id) || {}, mine = GinShelf.bottle(id), pal = GinShelf.palate();
  const fit = pal ? GinMatch.score(GinMatch.vec(pal), GinMatch.vec(g)) : null;
  const near = GinMatch.neighbours(g, GinCatalogue.all(), new Set(), 8);
  const tonic = GinGuide.tonics[g.serve.tonic] || GinGuide.tonics.Indian;
  const q = encodeURIComponent(`${g.name} gin`);
  const add = () => { if (!GinShelf.canAdd()) return go('unlock'); GinShelf.add(id); ui.toast('Added to your shelf'); };
  return <div className="detail" data-testid="gin-detail" style={{ '--tint': GinMatch.tint(g) }}>
    <header className="top float"><button className="icon-btn" onClick={back} aria-label="Back">←</button>
      <button className={'icon-btn' + (GinShelf.wished(id) ? ' on' : '')} data-testid="gin-wish" onClick={() => GinShelf.toggleWish(id)} aria-label="Wishlist" aria-pressed={GinShelf.wished(id)}>{GinShelf.wished(id) ? '♥' : '♡'}</button></header>
    <div className="d-hero"><div className="d-art"><GinArt gin={g} size={1} fill={mine ? mine.fill : 1} photo={mine && mine.photo}/></div></div>
    <div className="d-body">
      <div className="eyebrow">{g.distillery}{g.country ? ' · ' + g.country : ''}</div>
      <h1 className="d-name" data-testid="gin-name">{g.name}</h1>
      <div className="meta"><button className="pill" onClick={() => go('learn/s/' + encodeURIComponent(g.style))}>{g.style}</button>{g.abv && <span className="pill">{g.abv}% ABV</span>}{fit != null && <span className="pill fit" data-testid="gin-fit">{fit}% palate match</span>}{g.custom && <span className="pill">AI profile</span>}</div>
      {g.note && <p className="lede">{g.note}</p>}
      <div className="actions">
        {mine ? <button className="btn ghost" onClick={() => go('shelf')}>✓ On your shelf</button> : <button className="btn primary" data-testid="gin-add" onClick={add}>Add to my shelf</button>}
        <button className="btn ghost" onClick={() => buyRef.current && buyRef.current.scrollIntoView({ behavior: 'smooth' })}>Buy</button></div>

      <div className="card rate"><div className="card-h">Your rating</div>
        <GinStars big value={r.stars || 0} onRate={(n) => { GinShelf.rate(id, n); ui.toast(`Rated ${'★'.repeat(n)}. Your palate is updated.`); }}/>
        <textarea data-testid="gin-note" placeholder="Tasting note: what stood out?" rows={2} defaultValue={r.note || ''} onBlur={(e) => { if (e.target.value !== (r.note || '')) { GinShelf.note(id, e.target.value); ui.toast('Note saved'); } }}/></div>

      <div className="card serve" data-testid="gin-serve"><div className="card-h">Perfect serve</div>
        <div className="serve-grid"><div><span>Garnish</span><b>{g.serve.garnish}</b></div><div><span>Mixer</span><b>{ginMixer(g.serve.tonic)}</b></div>
          <div><span>Glass</span><b>{g.serve.glass}</b></div><div><span>Ratio</span><b>{g.serve.ratio}</b></div></div>
        <p className="muted small">{tonic.blurb}</p></div>

      <div className="card"><div className="card-h">Flavour{pal && <span className="legend"><i className="l-main"/>this gin <i className="l-cmp"/>your palate</span>}</div>
        <div className="center"><GinRadar profile={g.profile} compare={pal && pal.profile} size={260}/></div>
        <div className="sweet"><span>Dry</span><div className="bar"><i style={{ width: g.sweet * 10 + '%' }}/></div><span>Sweet</span></div></div>

      <div className="card"><div className="card-h">Botanicals</div>
        <div className="tags">{(g.botanicals || []).map((b) => { const m = GinBotanicals.of(b); return m ? <button key={b} className="tag" style={{ '--c': GIN_AXES.find((a) => a.id === m.axis).color }} onClick={() => go('learn/b/' + m.id)}>{b}</button> : <span key={b} className="tag">{b}</span>; })}</div></div>

      <GinSection title="Narrow neighbours" testid="gin-neighbours" aside={<button className="link" onClick={() => { setUi({ seed: id, lens: 'neighbours' }); go('match'); }}>More</button>}>
        <GinScroller>{near.map((n) => <GinTile key={n.gin.id} gin={n.gin} score={n.score} why={n.why.length ? 'Shares ' + n.why.join(' & ') : n.gin.style} go={go}/>)}</GinScroller></GinSection>

      {mine && <div className="card"><div className="card-h">How much is left?</div>
        <input type="range" min="0" max="100" aria-label="How much is left" defaultValue={Math.round(mine.fill * 100)} onChange={(e) => GinShelf.setFill(id, e.target.value / 100)}/>
        <button className="link danger" onClick={() => { GinShelf.remove(id); ui.toast('Removed from your shelf'); }}>Remove from shelf</button></div>}

      <div className="card buy" ref={buyRef} data-testid="gin-buy"><div className="card-h">Find &amp; buy</div>
        {GinGuide.shops.map((s) => <a key={s.id} className="buy-row" target="_blank" rel="noopener sponsored" href={s.url.replace('{q}', q).replace('{tag}', s.tag)}><span>{s.label}</span><span aria-hidden="true">→</span></a>)}
        <p className="muted small">Ginterest may earn a commission on purchases. Prices and stock are set by the retailer.</p></div>
    </div>
  </div>;
}

/* ---------- the shelf ---------- */
function GinShelfTab({ go }) {
  const shelf = GinShelf.gins(), pal = GinShelf.palate(), wish = GinShelf.wishlist();
  if (!shelf.length) return <div data-testid="gin-shelf">
    <header className="top"><h1 className="page">Your shelf</h1></header>
    <div className="empty"><div className="empty-art">{['tanqueray', 'hendricks', 'roku'].map((id) => <GinArt key={id} gin={GinCatalogue.get(id)} size={0.5} fill={0.5}/>)}</div><div className="shelf narrow" aria-hidden="true"/>
      <h2>Start your home bar</h2><p className="muted">Scan a label or barcode, or search, to add the gins you own. Ginterest maps what you have and finds what's missing.</p>
      <div className="hero-ctas"><button className="btn primary" onClick={() => go('scan/barcode')}>Scan a barcode</button><button className="btn ghost" onClick={() => go('')}>Browse gins</button></div></div>
    {wish.length > 0 && <GinSection title="Wishlist"><GinScroller>{wish.map((g) => <GinTile key={g.id} gin={g} go={go}/>)}</GinScroller></GinSection>}
  </div>;
  const cov = GinMatch.coverage(shelf), comps = GinMatch.complements(shelf, GinCatalogue.all(), pal, 6);
  const rated = shelf.map((g) => GinShelf.rating(g.id)).filter((r) => r && r.stars), styles = new Set(shelf.map((g) => g.style));
  return <div data-testid="gin-shelf">
    <header className="top"><h1 className="page">Your shelf</h1><button className="icon-btn" onClick={() => go('scan/label')} aria-label="Add a gin">＋</button></header>
    <div className="stats"><div><b data-testid="gin-shelf-count">{shelf.length}</b><span>bottles</span></div><div><b>{styles.size}<small>/{Object.keys(GinGuide.styles).length}</small></b><span>styles</span></div>
      <div><b>{rated.length ? (rated.reduce((a, r) => a + r.stars, 0) / rated.length).toFixed(1) : '–'}</b><span>avg rating</span></div></div>
    <div className="grid shelf">{shelf.map((g) => <GinTile key={g.id} gin={g} fill={GinShelf.bottle(g.id).fill} go={go}/>)}</div>
    <GinSection title="Flavour coverage"><div className="coverage">{GIN_AXES.map((a) => <div className="cov" key={a.id}><span>{a.label}</span><div className="bar"><i style={{ width: cov[a.id] * 10 + '%', background: a.color }}/></div></div>)}</div>
      <p className="muted small">The strongest bottle you own on each axis. Short bars are gaps.</p></GinSection>
    <GinSection title="Round out your collection" testid="gin-roundout"><div className="rows">{comps.map((c) => <GinRow key={c.gin.id} gin={c.gin} score={c.fit} why={c.why} onClick={() => go('gin/' + c.gin.id)}/>)}</div></GinSection>
    {wish.length > 0 && <GinSection title="Wishlist"><GinScroller>{wish.map((g) => <GinTile key={g.id} gin={g} go={go}/>)}</GinScroller></GinSection>}
  </div>;
}

/* ---------- matching ---------- */
function GinMatchTab({ go, ui, setUi }) {
  const shelf = GinShelf.gins(), pal = GinShelf.palate(), owned = new Set(Object.keys(GinShelf.state().shelf));
  const seed = GinCatalogue.get(ui.seed) || shelf[0] || GinCatalogue.get('hendricks');
  const [picking, setPicking] = React.useState(false), [pq, setPq] = React.useState('');
  let list = [], blurb = '';
  if (ui.lens === 'complements') {
    blurb = shelf.length ? "Bottles that cover ground your shelf doesn't, ranked by how well they suit you." : 'Add a few bottles to your shelf and this fills in.';
    list = GinMatch.complements(shelf.length ? shelf : [seed], GinCatalogue.all(), pal, 10).map((c) => ({ gin: c.gin, score: c.fit, why: c.why }));
  } else if (ui.lens === 'palate') {
    blurb = pal ? `Ranked against your palate (you lean ${GinMatch.lean(pal)}).` : 'Rate a few gins to build your palate.';
    list = GinMatch.forPalate(pal, GinCatalogue.all(), owned, 12).map((p) => ({ gin: p.gin, score: p.score, why: GinMatch.signature(p.gin).map((a) => a.label).join(' · ') }));
  } else {
    blurb = `Closest in flavour to ${seed.name}. If you liked it, start here.`;
    list = GinMatch.neighbours(seed, GinCatalogue.all(), owned, 10).map((n) => ({ gin: n.gin, score: n.score, why: n.why.length ? 'Shares ' + n.why.join(' & ') : n.gin.style }));
  }
  const seeds = [...new Map([...shelf, seed].map((g) => [g.id, g])).values()];
  return <div data-testid="gin-match">
    <header className="top"><h1 className="page">Match</h1></header>
    <div className="seg" role="tablist">{[['neighbours', 'Neighbours'], ['complements', 'Round out'], ['palate', 'For you']].map(([k, l]) => <button key={k} role="tab" aria-selected={(ui.lens || 'neighbours') === k} data-testid={'gin-lens-' + k} className={(ui.lens || 'neighbours') === k ? 'on' : ''} onClick={() => setUi({ lens: k })}>{l}</button>)}</div>
    {(ui.lens || 'neighbours') === 'neighbours' && <>
      <div className="seed-row">{seeds.map((g) => <button key={g.id} className={'seed' + (g.id === seed.id ? ' on' : '')} onClick={() => { setUi({ seed: g.id }); setPicking(false); }}><GinArt gin={g} size={0.22}/><span>{g.short || g.name}</span></button>)}
        <button className="seed pick" data-testid="gin-pickseed" onClick={() => setPicking(!picking)}><span className="plus">＋</span><span>Any gin</span></button></div>
      {picking && <><div className="search seed-search"><span aria-hidden="true">⌕</span><input data-testid="gin-seedq" type="search" autoFocus placeholder="Pick a gin to match against" value={pq} onChange={(e) => setPq(e.target.value)}/></div>
        <div className="rows" id="seed-results">{pq.trim() && GinMatch.search(pq, GinCatalogue.all()).slice(0, 6).map((g) => <GinRow key={g.id} gin={g} onClick={() => { setUi({ seed: g.id }); setPicking(false); setPq(''); }}/>)}</div></>}
    </>}
    <p className="muted pad-x">{blurb}</p>
    <div className="rows">{list.length ? list.map((x) => <GinRow key={x.gin.id} gin={x.gin} score={x.score} why={x.why} onClick={() => go('gin/' + x.gin.id)}/>) : <p className="muted pad">Nothing yet.</p>}</div>
  </div>;
}

/* ---------- learning ---------- */
function GinLearn({ go, back, sub, arg }) {
  if (sub === 'b' && GinBotanicals.get(arg)) {
    const b = GinBotanicals.get(arg), ax = GIN_AXES.find((a) => a.id === b.axis), gins = GinBotanicals.gins(b.id, GinCatalogue.all());
    return <div data-testid="gin-botanical"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header>
      <div className="pad-x"><div className="eyebrow" style={{ color: ax.color }}>{ax.label} botanical</div><h1 className="d-name">{b.name}</h1>
        <div className="card"><div className="card-h">Tastes like</div><p>{b.taste}</p><div className="card-h">Why it's used</div><p>{b.why}</p></div></div>
      <GinSection title={<>Gins that showcase it <small>{gins.length}</small></>}><div className="rows">{gins.map((g) => <GinRow key={g.id} gin={g} onClick={() => go('gin/' + g.id)}/>)}</div></GinSection></div>;
  }
  const style = sub === 's' ? decodeURIComponent(arg || '') : null;
  if (style && GinGuide.styles[style]) {
    const gins = GinCatalogue.all().filter((g) => g.style === style);
    return <div data-testid="gin-style"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header>
      <div className="pad-x"><div className="eyebrow">Gin style</div><h1 className="d-name">{style}</h1><p className="lede">{GinGuide.styles[style]}</p></div>
      <GinSection title={<>In the catalogue <small>{gins.length}</small></>}><div className="grid">{gins.map((g) => <GinTile key={g.id} gin={g} go={go}/>)}</div></GinSection></div>;
  }
  const own = GinShelf.gins(), flight = GinMatch.flight(own.length >= 3 ? own : ['tanqueray', 'hendricks', 'gin-mare', 'malfy-limone', 'opihr'].map(GinCatalogue.get));
  return <div data-testid="gin-learn">
    <header className="top"><h1 className="page">Learn</h1></header>
    <GinSection title="Palate trainer" testid="gin-trainer"><div className="card trainer"><p className="muted">Pour these three side by side, a splash each with a little water. Taste left to right and look for the note in bold.</p>
      <div className="flight">{flight.map((g, i) => { const [a1, a2] = GinMatch.signature(g, 2); return <button key={g.id} className="flight-item" onClick={() => go('gin/' + g.id)}><GinArt gin={g} size={0.36}/><div><span className="n">{i + 1}</span><b>{g.name}</b><p>Notice the <strong style={{ color: a1.color }}>{a1.label.toLowerCase()}</strong>{a2 ? `, then ${a2.label.toLowerCase()}` : ''}.</p></div></button>; })}</div>
      <p className="muted small">{own.length >= 3 ? 'Picked from your shelf for the biggest contrast.' : 'Add three bottles to your shelf and the flight is built from what you own.'}</p></div></GinSection>
    <GinSection title="The flavour wheel"><div className="axes">{GIN_AXES.map((a) => <div key={a.id} className="axis" style={{ '--c': a.color }}><b>{a.label}</b><span>{a.blurb}</span></div>)}</div></GinSection>
    <GinSection title="Styles"><div className="styles">{Object.entries(GinGuide.styles).map(([k, v]) => <button key={k} className="style-card" onClick={() => go('learn/s/' + encodeURIComponent(k))}><b>{k}</b><span>{v.split('. ')[0]}.</span></button>)}</div></GinSection>
    <GinSection title="Botanicals"><div className="tags">{GinBotanicals.all().map((b) => <button key={b.id} className="tag" style={{ '--c': GIN_AXES.find((a) => a.id === b.axis).color }} onClick={() => go('learn/b/' + b.id)}>{b.name}</button>)}</div></GinSection>
    <GinSection title="Tonic & mixers"><div className="tonics">{Object.entries(GinGuide.tonics).map(([k, v]) => <div key={k} className="tonic"><b>{k}</b><span>{v.blurb}</span></div>)}</div></GinSection>
  </div>;
}

/* ---------- the one-time unlock ---------- */
function GinUnlock({ back, ui }) {
  const P = GinShelf.PLAN, [sure, setSure] = React.useState(false);
  return <div data-testid="gin-unlock"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header>
    <div className="unlock"><div className="wordmark big">Gin<span>terest</span></div>
      {GinShelf.unlocked() ? <><h1>You're all set.</h1><p className="muted">Lifetime access is unlocked on this device.</p></> : <><h1>Lifetime access<br/><em>{P.price}</em></h1><p className="muted">{P.priceNote}</p></>}
      <ul className="feat"><li>Unlimited bottles on your shelf <span>(free: {P.freeShelf})</span></li><li>Unlimited bar-menu scans <span>(free: {P.freeMenuScans})</span></li><li>Label and barcode scanning</li><li>Palate matching and collection gaps</li><li>Botanical and style guide</li></ul>
      {!GinShelf.unlocked() && <><button className="btn primary wide" data-testid="gin-unlock-go" onClick={() => { GinShelf.unlock(); ui.toast('Lifetime access unlocked'); }}>Unlock for {P.price}</button><p className="muted small center">Prototype: this unlocks without payment.</p></>}
      <button className="link danger" data-testid="gin-reset" onClick={() => { if (!sure) { setSure(true); setTimeout(() => setSure(false), 4000); return; } GinShelf.reset(); ui.toast('Everything on this device was deleted'); back(); }}>{sure ? 'Tap again to delete your shelf, ratings and scans' : 'Reset all data on this device'}</button></div>
  </div>;
}
