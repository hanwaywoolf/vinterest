/* Ginterest's GinDNA tab (docs/ginterest.md "GinDNA"): the drinker's taste and their shelf on one screen, built like
   Vinterest's WineDNA. Scanning comes first, then the GinDNA (or the gins to rate to build it), then the shelf. */
function GinDNATab({ go, back, ui }) {
  const pal = GinShelf.palate(), shelf = GinShelf.gins(), k = GinDNA.knows(), wish = GinShelf.wishlist();
  const [open, setOpen] = React.useState(null);
  const unrated = shelf.filter((g) => !(GinShelf.rating(g.id) || {}).stars);
  const rate = (g, n) => { GinShelf.rate(g.id, n); const need = GinDNA.needed(); ui.toast(need ? `Rated. ${need} more to go.` : 'Your GinDNA is ready.'); };
  // Home introduces the GinDNA once (GinNext): opening it here is what counts as having met it.
  React.useEffect(() => { if (pal) GinDevice.set(GinNext.DNA_SEEN, '1'); }, [!!pal]);
  return <div data-testid="gin-dna">
    <header className="top"><h1 className="page">Your GinDNA</h1></header>
    <GinShelfTabs on="dna" go={go}/>
    {!pal && <div className="pad-x"><button className="btn primary wide" data-testid="gin-dna-scan" onClick={() => go('scan/label')}>Scan a gin</button></div>}
    <GinSaveNudge go={go}/>

    {!pal ? <div className="card" data-testid="gin-dna-locked">
      <div className="card-h">Build your GinDNA</div>
      <p className="big-line">Rate {GinDNA.needed()} more gin{GinDNA.needed() > 1 ? 's' : ''} and Ginterest can tell you what you like</p>
      <div className="dots">{Array.from({ length: GinDNA.MIN_RATED }, (_, i) => <i key={i} className={i < k.n ? 'on' : ''}/>)}</div>
      {unrated.length > 0 ? <div className="rate-list">{unrated.slice(0, 6).map((g) => <div key={g.id} className="rate-row"><GinArt gin={g} size={0.2}/><span>{g.name}</span><GinStars value={0} onRate={(n) => rate(g, n)} label={'Rate ' + g.name}/></div>)}</div>
        : <p className="muted small">Scan a gin you've tasted, or find one in Discover, and give it stars.</p>}
    </div> : <><div className="cols"><div className="col">
      <div className="card" data-testid="gin-dna-knows"><div className="card-h">How well we know you</div>
        <div className="level-row"><b className="level-name">{k.word}</b><span className="muted small">{k.n} rated</span></div><GinBar pct={k.pct}/>
        <p className="muted small">Worked out from the {k.n} gins you've rated.{k.n < GinDNA.KNOWS_AT ? ` Rate ${GinDNA.KNOWS_AT - k.n} more and it gets sharper.` : ''}</p></div>

      <GinSection title="Your Ginsights" testid="gin-rules" lede="What your ratings say to do next time you buy or order.">
        <ol className="insights">{GinDNA.rules(pal).map((r, i) => { const axis = r.axis && GIN_AXES.find((a) => a.id === r.axis);
          return <li key={r.k} className={'insight ' + r.k} data-testid="gin-insight" style={{ '--c': axis ? axis.color : r.k === 'avoid' ? 'var(--rose)' : r.k === 'sweet' ? 'var(--juniper)' : 'var(--lime)', '--i': i }} aria-label={r.text}>
            <span className="insight-mark" aria-hidden="true">{axis ? <GinIcon id={axis.id} size={24}/> : r.k === 'style' ? '★' : r.k === 'sweet' ? '◍' : '!'}</span>
            <span className="insight-body"><span className="insight-label">{r.label}</span><b className="insight-what">{r.what}</b><span className="insight-why">{r.why}</span></span>
            <span className="insight-n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span></li>; })}</ol></GinSection>

      <GinSection title="Your portrait" testid="gin-portrait" lede={GinDNA.sentence(pal)}>
        <div className="portrait">{GinDNA.portrait(pal).map((r) => <div key={r.axis.id} className={'trait' + (open === r.axis.id ? ' open' : '')}>
          <button className="trait-row" aria-expanded={open === r.axis.id} onClick={() => setOpen(open === r.axis.id ? null : r.axis.id)}>
            <GinIcon id={r.axis.id} size={22}/><span className="trait-name">{r.axis.label}</span>
            <span className="nine">{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < Math.round(r.v) ? 'on' : ''} style={{ '--c': r.axis.color }}/>)}</span>
            <span className="trait-word">{r.word}</span></button>
          {open === r.axis.id && <div className="trait-more"><p className="muted small">{r.axis.blurb} {r.vs > 0.5 ? 'You like more of it than most gins have.' : r.vs < -0.5 ? 'You like less of it than most gins have.' : 'About as much as a typical gin.'}</p>
            <div className="rows tight">{GinMatch.forPalate({ profile: { ...Object.fromEntries(GIN_AXES.map((a) => [a.id, 3])), [r.axis.id]: 10 }, sweet: pal.sweet }, GinCatalogue.all(), new Set(), 3).map((p) => <GinRow key={p.gin.id} gin={p.gin} why={`${r.axis.label} ${p.gin.profile[r.axis.id]}/10`} onClick={() => go('gin/' + p.gin.id)}/>)}</div></div>}
        </div>)}</div>
        <div className="sweet"><span>Dry</span><GinBar pct={pal.sweet * 10}/><span>Sweet</span></div>
      </GinSection>

      </div><div className="col">
      <div className="split pad-x">
        <div className="card"><div className="card-h">What you love</div>{GinDNA.loves().length ? GinDNA.loves().slice(0, 4).map((x) => <button key={x.gin.id} className="mini-gin" onClick={() => go('gin/' + x.gin.id)}>{ginStars(x.stars)} · {x.gin.name}</button>) : <p className="muted small">Nothing rated four stars yet.</p>}</div>
        <div className="card"><div className="card-h">What didn't work</div>{GinDNA.misses().length ? GinDNA.misses().slice(0, 4).map((x) => <button key={x.gin.id} className="mini-gin" onClick={() => go('gin/' + x.gin.id)}>{ginStars(x.stars)} · {x.gin.name}</button>) : <p className="muted small">Nothing rated two stars or fewer.</p>}</div>
      </div>

      <GinSection title="Styles you rate highest" testid="gin-styles"><div className="rows tight">{(GinDNA.styles().filter((s) => s.avg >= 3.5).length ? GinDNA.styles().filter((s) => s.avg >= 3.5) : GinDNA.styles().slice(0, 1)).map((s) => <button key={s.style} className="style-row" onClick={() => go('learn/s/' + encodeURIComponent(s.style))}><b>{s.style}</b><span className="muted small">{s.n} rated</span><span className="stars-text">{s.avg} ★</span></button>)}</div>
        {GinDNA.botanicals().length > 0 && <><p className="sec-lede">Botanicals in your favourites</p><div className="tags">{GinDNA.botanicals().map((b) => <button key={b.botanical.id} className="tag" style={{ '--c': GIN_AXES.find((a) => a.id === b.botanical.axis).color }} onClick={() => go('learn/b/' + b.botanical.id)}>{b.botanical.name} · {b.n}</button>)}</div></>}
      </GinSection>

      {GinDNA.order(pal) && <div className="card serve" data-testid="gin-order"><div className="card-h">At the bar</div><p className="big-line">{GinDNA.order(pal).text}</p>
        <button className="btn ghost sm" onClick={() => go('scan/menu')}>Scan a bar's menu</button></div>}
    </div></div></>}

  </div>;
}


/* The Shelf tab's two halves (Carey, 26 Dec 2026: GinDNA was a card far down the shelf and "almost impossible to
   see"): the bottles, and what the ratings say, switched at the top the way Learn switches Courses and Guide. */
function GinShelfTabs({ on, go }) {
  return <div className="seg" role="tablist" aria-label="Shelf or GinDNA" data-testid="gin-shelf-tabs">{[['shelf', 'Shelf'], ['dna', 'GinDNA']].map(([id, text]) =>
    <button key={id} role="tab" aria-selected={on === id} className={on === id ? 'on' : ''} data-testid={id === 'dna' ? 'gin-shelf-dna' : 'gin-shelf-bottles'} onClick={() => on !== id && go(id, true)}>{text}</button>)}</div>;
}
/* The name under a bottle on the shelf: the gin's own short name, or its name without the word every gin shares. Whole
   words only, two lines at most (.shelf-names in gin.css). */
function ginShelfName(g) { return g.custom || !g.short ? String(g.name || '').replace(/\s+gin$/i, '') || g.name : g.short; }

/* Your shelf, bottle by bottle (Carey, 25 Dec 2026): opened from Home and from the top of GinDNA. Two views of the same
   bottles, standing on shelves or as a list, in the order they were added, by rating or by name. The view and the
   order are remembered on the device. */
function GinShelfScreen({ go }) {
  const KEY = 'gin_shelf_view', saved = GinDevice.json(KEY, null) || {};
  const [tools, setTools] = React.useState(false);
  const [view, setView] = React.useState(saved.view === 'list' ? 'list' : 'shelf'), [sort, setSort] = React.useState(['recent', 'rated', 'name'].includes(saved.sort) ? saved.sort : 'recent');
  const [, bump] = React.useReducer((n) => n + 1, 0);
  React.useEffect(() => GinShelf.subscribe(bump), []);
  React.useEffect(() => { GinDevice.set(KEY, JSON.stringify({ view, sort })); }, [view, sort]);
  const stars = (g) => (GinShelf.rating(g.id) || {}).stars || 0, added = (g) => (GinShelf.bottle(g.id) || {}).addedAt || 0;
  const shelf = [...GinShelf.gins()].sort(sort === 'name' ? (a, b) => a.name.localeCompare(b.name) : sort === 'rated' ? (a, b) => stars(b) - stars(a) || a.name.localeCompare(b.name) : (a, b) => added(b) - added(a));
  const seg = (value, set, options, label) => <div className="seg" role="tablist" aria-label={label}>{options.map(([id, text]) => <button key={id} role="tab" aria-selected={value === id} className={value === id ? 'on' : ''} data-testid={'gin-shelf-' + id} onClick={() => set(id)}>{text}</button>)}</div>;
  return <div data-testid="gin-shelf-screen">
    <header className="top"><h1 className="page">Your shelf</h1></header>
    <GinShelfTabs on="shelf" go={go}/>
    {!shelf.length ? <div className="empty" data-testid="gin-shelf"><GinShelfBoard gins={['tanqueray', 'hendricks', 'roku'].map(GinCatalogue.get)} size={0.5} fills={{ tanqueray: 0.5, hendricks: 0.5, roku: 0.5 }}/>
        <h2>Start your home bar</h2><p className="muted">Take one photo of your gins with the labels facing you, and Ginterest adds every one it can read. Or scan them one at a time.</p>
        <div className="hero-ctas"><button className="btn primary" data-testid="gin-scan-shelf" onClick={() => go('scan/shelf')}>Scan my whole shelf</button><button className="btn ghost" onClick={() => go('scan/label')}>Scan one gin</button></div></div>
    : <><div className="cols"><div className="col">
      {/* The bottles come first. How they are shown and ordered is behind one button (Carey, 26 Dec 2026: two scan
          buttons and two rows of switches took the top third of the screen; scanning has its own tab). */}
      <div className="shelf-bar pad-x"><p className="muted" data-testid="gin-shelf-total">{shelf.length} bottle{shelf.length > 1 ? 's' : ''} · {shelf.filter(stars).length} of them rated</p>
        <button className={'btn ghost sm' + (tools ? ' on' : '')} data-testid="gin-shelf-tools" aria-expanded={tools} onClick={() => setTools(!tools)}>{tools ? 'Done' : 'Sort & view'}</button></div>
      {tools && <div className="shelf-tools" data-testid="gin-shelf-tools-panel">
        {seg(view, setView, [['shelf', 'Bottles'], ['list', 'List']], 'How to show your shelf')}
        {seg(sort, setSort, [['recent', 'Newest'], ['rated', 'Top rated'], ['name', 'A to Z']], 'Order')}</div>}
      {view === 'shelf'
        ? <div data-testid="gin-shelf-boards">{Array.from({ length: Math.ceil(shelf.length / 4) }, (_, i) => shelf.slice(i * 4, i * 4 + 4)).map((row, i) => <div key={i} className="shelf-level">
            <GinShelfBoard gins={row} onPick={(g) => go('gin/' + g.id)} size={0.4} fills={Object.fromEntries(row.map((g) => [g.id, GinShelf.bottle(g.id).fill]))} testid="gin-shelf-row"/>
            <div className="shelf-names" aria-hidden="true">{row.map((g) => <span key={g.id}><b>{ginShelfName(g)}</b>{stars(g) ? ginStars(stars(g)) : ''}</span>)}</div></div>)}</div>
        : <div className="rows pad-x" data-testid="gin-shelf-list">{shelf.map((g) => <GinRow key={g.id} gin={g} why={`${g.style} · ${g.country} · ${stars(g) ? ginStars(stars(g)) : 'Not rated'}`} onClick={() => go('gin/' + g.id)}/>)}</div>}
      </div><div className="col">
      <div className="stats"><div><b data-testid="gin-shelf-count">{shelf.length}</b><span>bottles</span></div><div><b>{new Set(shelf.map((g) => g.style)).size}<small>/{Object.keys(GinGuide.styles).length}</small></b><span>styles</span></div>
        <div><b>{GinShelf.rated().length}</b><span>rated in all</span></div></div>
      <div className="card" data-testid="gin-coverage"><div className="card-h">Flavours on your shelf</div><div className="coverage">{GIN_AXES.map((a) => <div className="cov" key={a.id}><span><GinIcon id={a.id} size={14}/>{a.label}</span><GinBar pct={GinMatch.coverage(shelf)[a.id] * 10} color={a.color}/></div>)}</div>
        <p className="muted small">The strongest bottle you own on each flavour. Short bars are what you could be missing.</p>
        <button className="btn ghost sm" onClick={() => go('discover')}>Find gins to round it out</button></div>
    </div></div></>}
    {GinShelf.wishlist().length > 0 && <GinSection title="Wishlist" testid="gin-wishlist"><GinScroller>{GinShelf.wishlist().map((g) => <GinTile key={g.id} gin={g} go={go}/>)}</GinScroller></GinSection>}
  </div>;
}
