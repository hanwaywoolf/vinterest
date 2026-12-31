/* Ginterest's Discover (docs/ginterest.md "Discover"): finding gins, from the GinDNA and the shelf. Search by name,
   botanical or country, filter by flavour and style; otherwise: gins like one they love (picked from their shelf),
   ranked for their palate (once they've rated enough), ones that round out their shelf, and something completely
   different. Also a gin's own screen. */
function GinDiscover({ go, ui, setUi }) {
  const pal = GinShelf.palate(), shelf = GinShelf.gins(), owned = new Set(shelf.map((g) => g.id)), need = GinDNA.needed();
  const loved = GinShelf.rated().filter((r) => r.stars >= 4).map((r) => r.gin);
  const seeds = [...new Map([...loved, ...shelf].map((g) => [g.id, g])).values()].slice(0, 6);
  const seed = GinCatalogue.get(ui.seed) || seeds[0] || GinCatalogue.get('hendricks');
  const [asking, setAsking] = React.useState(false);
  // For you: gins to try, so never one already rated (Home's rule too).
  const tried = new Set([...owned, ...GinShelf.rated().map((r) => r.gin.id)]);
  const forYou = pal ? GinMatch.forPalate(pal, GinCatalogue.all(), tried, 8) : [], listed = new Set(forYou.map((x) => x.gin.id));
  const roundOut = GinMatch.complements(shelf, GinCatalogue.all(), pal, 12, true).filter((c) => !listed.has(c.gin.id)).slice(0, 5);
  const [all, setAll] = React.useState(false);
  const flavour = ui.flavour, style = ui.style && ui.style !== 'All' ? ui.style : null, q = ui.query.trim();
  let list = GinMatch.search(q, GinCatalogue.all());
  if (flavour) list = list.filter((g) => (g.profile[flavour] || 0) >= 6).sort((a, b) => b.profile[flavour] - a.profile[flavour]);
  if (style) list = list.filter((g) => g.style === style);
  const filtering = !!(q || flavour || style), counts = GinCatalogue.counts();
  const ask = async () => {
    setAsking(true);
    try { const r = await GinScan.byName(q); if (r.confidence < 30) ui.toast("Couldn't find a gin by that name"); else { setUi({ found: { ...r, source: 'search' } }); go('found'); } }
    catch (e) { ui.toast(e.message); if (e.code === 'cap_reached' && !GinShelf.unlocked()) go('unlock'); }
    setAsking(false);
  };
  return <div data-testid="gin-discover">
    <header className="top"><h1 className="page">Discover</h1></header>
    <div className="search"><span aria-hidden="true">⌕</span><input data-testid="gin-search" type="search" placeholder="Search gins, botanicals, countries" value={ui.query} autoComplete="off" onChange={(e) => setUi({ query: e.target.value })}/></div>
    <div className="chips" aria-label="Flavour">{GIN_AXES.map((a) => <button key={a.id} className={'chip icon' + (flavour === a.id ? ' on' : '')} aria-pressed={flavour === a.id} onClick={() => setUi({ flavour: flavour === a.id ? null : a.id })}><GinIcon id={a.id} size={15} color={flavour === a.id ? 'currentColor' : undefined}/>{a.label}</button>)}</div>
    <div className="chips" aria-label="Style">{['All', ...Object.keys(GinGuide.styles)].map((s) => <button key={s} className={'chip' + ((ui.style || 'All') === s ? ' on' : '')} onClick={() => setUi({ style: s })}>{s}</button>)}</div>

    {filtering ? <GinSection title={<>Results <small>{list.length}</small></>} testid="gin-grid">
      {list.length ? <div className="grid">{list.map((g) => <GinTile key={g.id} gin={g} go={go}/>)}</div> : <p className="muted pad">No gins match that yet.</p>}
      {q.length > 2 && <button className="ask" data-testid="gin-ask" disabled={asking} onClick={ask}>{asking ? <><span className="spinner sm"/> Asking…</> : <><b>Can't see it?</b> Ask Ginterest to find “{q}”</>}</button>}
    </GinSection> : <><div className="cols"><div className="col">
      <GinSection title={seeds.length ? 'Similar to a gin you own' : "An example: similar to Hendrick's"} testid="gin-like" lede={seeds.length ? 'Tap a bottle from your shelf to see the gins that taste most like it.' : "Our CEO's favourite gin is Hendrick's. Here's an example of what you can expect when you scan your first gin: the gins that taste most like it."}>
        {seeds.length > 0 && <GinShelfBoard gins={seeds} on={seed.id} onPick={(g) => setUi({ seed: g.id })} size={0.3} testid="gin-seeds"/>}
        <p className="seed-name" data-testid="gin-seed-name">Closest to <b>{seed.name}</b></p>
        {/* A new row whenever the gin picked or its neighbours change, so it starts at the closest one. Otherwise the row
            stays where it was scrolled to, and when the shared catalogue arrives and closer gins join at the front the
            browser holds on to the tile it had snapped to, leaving the row part-way along. */}
        {(() => { const near = GinMatch.neighbours(seed, GinCatalogue.all(), owned, 8);
          return <GinScroller key={seed.id + ':' + near.map((n) => n.gin.id).join(',')}>{near.map((n) => <GinTile key={n.gin.id} gin={n.gin} score={n.score} kind="similar" why={n.line} go={go}/>)}</GinScroller>; })()}
      </GinSection>

      <GinSection title="For you" testid="gin-foryou">
        {need ? <div className="card unlock-card" data-testid="gin-foryou-locked"><p className="big-line">Rate {need} more gin{need > 1 ? 's' : ''} and every gin is ranked for your taste</p>
          <div className="dots">{Array.from({ length: GinDNA.MIN_RATED }, (_, i) => <i key={i} className={i < GinDNA.ratedCount() ? 'on' : ''}/>)}</div>
          <p className="muted small">Adding a gin to your shelf isn't enough: the stars tell Ginterest what you like.</p>
          <button className="btn ghost" onClick={() => go('dna')}>Rate your gins</button></div>
        : <><p className="sec-lede">Ranked for your taste: you lean <GinLean pal={pal}/></p>
          <div className="rows">{forYou.map((p) => <GinRow key={p.gin.id} gin={p.gin} score={p.score} kind="match" why={GinMatch.signature(p.gin).map((a) => a.label).join(' · ')} onClick={() => go('gin/' + p.gin.id)}/>)}</div></>}
      </GinSection>

      </div><div className="col">
      {/* Only gins that bring a flavour the shelf lacks, and none already listed above for their taste. */}
      {roundOut.length > 0 && <GinSection title="Round out your shelf" testid="gin-roundout" lede="Each of these brings a flavour your shelf doesn't have yet, and still suits your taste.">
        <div className="rows">{roundOut.map((c) => <GinRow key={c.gin.id} gin={c.gin} score={pal ? c.fit : undefined} kind="match" why={c.why} onClick={() => go('gin/' + c.gin.id)}/>)}</div></GinSection>}

      {pal && <GinSection title="Something completely different" testid="gin-different" lede="The furthest from what you usually like. Worth a try at a bar before buying a bottle.">
        <GinScroller>{GinMatch.different(pal, GinCatalogue.all(), owned, 6).map((d) => <GinTile key={d.gin.id} gin={d.gin} why={GinMatch.signature(d.gin).map((a) => a.label).join(' · ')} go={go}/>)}</GinScroller></GinSection>}

      {/* The whole catalogue as a short list that opens: it was 75 large tiles under everything else. */}
      <GinSection title={<>All gins <small>{GinCatalogue.size()}</small></>} testid="gin-grid" lede={counts.shared ? `${counts.shipped} in the catalogue and ${counts.shared} added by people's scans. Search or filter above to narrow it.` : null}>
        <div className="rows">{(all ? list : list.slice(0, 8)).map((g) => <GinRow key={g.id} gin={g} onClick={() => go('gin/' + g.id)}/>)}</div>
        {!all && list.length > 8 && <div className="pad-x"><button className="btn ghost wide" data-testid="gin-all" onClick={() => setAll(true)}>Show all {list.length} gins</button></div>}</GinSection>
    </div></div></>}
  </div>;
}

/* ---------- a gin ---------- */
function GinDetail({ id, go, back, ui, setUi }) {
  const g = GinCatalogue.get(id);
  const buyRef = React.useRef(null);
  if (!g) return <div><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header><p className="pad muted">That gin isn't in the catalogue.</p></div>;
  const r = GinShelf.rating(id) || {}, mine = GinShelf.bottle(id), pal = GinShelf.palate();
  const fit = pal ? GinMatch.fit(pal, g) : null;
  const near = GinMatch.neighbours(g, GinCatalogue.all(), new Set(), 8);
  const tonic = GinGuide.tonics[g.serve.tonic] || GinGuide.tonics.Indian;
  // Why it matches or doesn't, in a line: what this gin leads with, against what they rate highly.
  const lead = GinMatch.signature(g).map((x) => x.label.toLowerCase()), likes = pal ? GinDNA.portrait(pal).slice(0, 2).map((x) => x.axis.label.toLowerCase()) : [];
  const shared = lead.filter((l) => likes.includes(l));
  const matchWhy = !pal ? '' : shared.length ? `It leads with ${lead.join(' and ')}, and ${shared.join(' and ')} ${shared.length > 1 ? 'are' : 'is'} what you rate highest.` : `It leads with ${lead.join(' and ')}; you usually go for ${likes.join(' and ')}.`;
  const q = encodeURIComponent(`${g.name} gin`);
  // Its story plays the first time it comes into their world: added here. Rating never starts it (Carey, 25 Dec 2026:
  // it played before the rating could be set to a tenth); "Play its story" is beside it.
  const story = () => { if (GinStory.due(id)) go('story/' + id); };
  const add = () => { if (!GinShelf.canAdd()) return go('unlock'); GinShelf.add(id); ui.toast('Added to your shelf'); story(); };
  return <div className="detail" data-testid="gin-detail" style={{ '--tint': GinMatch.tint(g) }}>
    <header className="top float"><button className="icon-btn" onClick={back} aria-label="Back">←</button>
      <button className={'icon-btn' + (GinShelf.wished(id) ? ' on' : '')} data-testid="gin-wish" onClick={() => GinShelf.toggleWish(id)} aria-label="Wishlist" aria-pressed={GinShelf.wished(id)}>{GinShelf.wished(id) ? '♥' : '♡'}</button></header>
    <div className="d-hero"><div className="d-art"><GinArt gin={g} size={1} fill={mine ? mine.fill : 1} photo={mine && mine.photo}/></div></div>
    <div className="d-body">
      <div className="eyebrow">{g.distillery}{g.country ? ' · ' + g.country : ''}</div>
      <h1 className="d-name" data-testid="gin-name">{g.name}</h1>
      <div className="meta"><button className="pill" onClick={() => go('learn/s/' + encodeURIComponent(g.style))}>{g.style}</button>{g.abv && <span className="pill">{g.abv}% ABV</span>}{g.shared && <span className="pill">Added by a scan</span>}{g.custom && <span className="pill">Only on this device</span>}</div>
      {fit != null && <div className="match" data-testid="gin-fit"><b>{fit}<small>%</small></b><div><span className="match-h">match for your taste</span><span className="muted small">{matchWhy}</span></div></div>}
      {g.note && <p className="lede">{g.note}</p>}
      <div className="actions">
        {mine ? <button className="btn ghost" onClick={() => go('shelf')}>✓ On your shelf</button> : <button className="btn primary" data-testid="gin-add" onClick={add}>Add to my shelf</button>}
        <button className="btn ghost" onClick={() => buyRef.current && buyRef.current.scrollIntoView({ behavior: 'smooth' })}>Buy</button></div>
      {mine && <div className="card" data-testid="gin-mine"><div className="card-h">Your bottle: how much is left?</div>
        <input type="range" min="0" max="100" aria-label="How much is left" defaultValue={Math.round(mine.fill * 100)} onChange={(e) => GinShelf.setFill(id, e.target.value / 100)}/>
        <button className="link danger" onClick={() => { GinShelf.remove(id); ui.toast('Removed from your shelf'); }}>Remove from shelf</button></div>}
      <button className="link story-link" data-testid="gin-play-story" onClick={() => go('story/' + id)}>▶ Play its story: taste, origin and serve</button>

      {/* The rating is what Ginterest learns from: it comes before the reading matter, not after it. */}
      <div className="card rate"><div className="card-h">Your rating</div>
        <GinStars big value={r.stars || 0} onRate={(n) => { GinShelf.rate(id, n); const need = GinDNA.needed(); ui.toast(need ? `Rated. ${need} more to unlock your GinDNA.` : 'Rated. Your GinDNA is updated.'); }}/>
        <textarea data-testid="gin-note" placeholder="Tasting note: what stood out?" rows={2} defaultValue={r.note || ''} onBlur={(e) => { if (e.target.value !== (r.note || '')) { GinShelf.note(id, e.target.value); ui.toast('Note saved'); } }}/></div>

      <div className="card serve" data-testid="gin-serve"><div className="card-h">Perfect serve</div>
        <div className="serve-grid"><div><span>Garnish</span><b>{g.serve.garnish}</b></div><div><span>Mixer</span><b>{ginMixer(g.serve.tonic)}</b></div>
          <div><span>Glass</span><b>{g.serve.glass}</b></div><div><span>Ratio</span><b>{g.serve.ratio}</b></div></div>
        <p className="muted small">{tonic.blurb}</p></div>

      <div className="card"><div className="card-h">Flavour{pal && <span className="legend"><i className="l-main"/>this gin <i className="l-cmp"/>your GinDNA</span>}</div>
        <div className="center"><GinRadar profile={g.profile} compare={pal && pal.profile} size={260}/></div>
        <div className="sweet"><span>Dry</span><GinBar pct={g.sweet * 10}/><span>Sweet</span></div></div>

      <div className="card"><div className="card-h">Botanicals</div>
        <div className="tags">{(g.botanicals || []).map((b) => { const m = GinBotanicals.of(b); return m ? <button key={b} className="tag" style={{ '--c': GIN_AXES.find((a) => a.id === m.axis).color }} onClick={() => go('learn/b/' + m.id)}>{b}</button> : <span key={b} className="tag">{b}</span>; })}</div></div>

      <GinSection title="Similar gins" testid="gin-neighbours" aside={<button className="link" onClick={() => { setUi({ seed: id, query: '', flavour: null, style: 'All' }); go('discover'); }}>More</button>}>
        <GinScroller>{near.map((n) => <GinTile key={n.gin.id} gin={n.gin} score={n.score} kind="similar" why={n.line} go={go}/>)}</GinScroller></GinSection>

      <div className="card buy" ref={buyRef} data-testid="gin-buy"><div className="card-h">Find &amp; buy</div>
        {GinCountry.shops().map((s) => <a key={s.id} className="buy-row" data-testid="gin-shop" target="_blank" rel={'noopener' + (s.tag ? ' sponsored' : '')} href={s.url.replace('{q}', q).replace('{tag}', s.tag || '')}><span>{s.label}</span><span aria-hidden="true">→</span></a>)}
        <p className="muted small">{GinCountry.market() ? `Shops in ${GinCountry.market().name}: each opens its own search for this gin.` : 'Opens a search for this gin.'} {GinCountry.shops().some((s) => s.tag) ? 'Ginterest may earn a commission on purchases. ' : ''}Prices and stock are the shop's. <button className="link inline" onClick={() => go('account')}>Change country</button></p></div>
    </div>
  </div>;
}
