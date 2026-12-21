/* Ginterest's Home (docs/ginterest.md "Home"): the shelf of five with its reaching hand, then a card for each tab: GinDNA
   (a summary that opens the full GinDNA), Discover (some to try, some to buy), Learn (the level, the next quiz, reads
   picked for them) and the shelf (what they have and what they could be missing). */
function GinHome({ go, ui }) {
  const pal = GinShelf.palate(), shelf = GinShelf.gins(), owned = new Set(shelf.map((g) => g.id)), k = GinDNA.knows();
  const toTry = pal ? GinMatch.forPalate(pal, GinCatalogue.all(), owned, 3) : ['tanqueray', 'hendricks', 'roku'].filter((id) => !owned.has(id)).map((id) => ({ gin: GinCatalogue.get(id) }));
  const toBuy = shelf.length ? GinMatch.complements(shelf, GinCatalogue.all(), pal, 2) : [];
  const lv = GinLearn.level(), next = GinLearn.suggest(), reads = GinLearn.reads().slice(0, 2), gap = GinDNA.gap(shelf, pal);
  const gapPick = gap && GinMatch.complements(shelf, GinCatalogue.all(), pal, 12).find((c) => (c.gin.profile[gap.id] || 0) >= 7);
  return <div data-testid="gin-home">
    <header className="top"><GinLogo height={30}/><button className="icon-btn" onClick={() => go('unlock')} aria-label="Lifetime access">{GinShelf.unlocked() ? '✦' : '◇'}</button></header>
    <div className="hero intro">
      <div className="eyebrow">{shelf.length >= 5 ? 'Your shelf' : 'Welcome to Ginterest'}</div>
      <h1>Find the gin<br/><em>you'll actually love.</em></h1>
      <GinShelfShow go={go}/>
      <div className="hero-ctas"><button className="btn primary" onClick={() => go('scan/label')}>Scan a gin</button><button className="btn ghost" onClick={() => go('discover')}>Discover</button></div>
    </div>

    <GinInstall/>
    <button className="card link-card" data-testid="gin-home-dna" onClick={() => go('dna')}>
      <div className="card-h">Your GinDNA <span aria-hidden="true">›</span></div>
      {pal ? <><p className="big-line">You lean <GinLean pal={pal}/></p>
        <div className="mini-bars">{GinDNA.portrait(pal).slice(0, 4).map((r) => <div key={r.axis.id} className="mini"><GinIcon id={r.axis.id} size={16}/><span>{r.axis.label}</span><GinBar pct={r.v * 10} color={r.axis.color}/></div>)}</div>
        <p className="muted small">How well we know you: <b>{k.word}</b> · {k.n} rated</p></>
      : <><p className="big-line">Rate {GinDNA.needed()} more gin{GinDNA.needed() > 1 ? 's' : ''} to build your GinDNA</p>
        <div className="dots" aria-label={`${k.n} of ${GinDNA.MIN_RATED} rated`}>{Array.from({ length: GinDNA.MIN_RATED }, (_, i) => <i key={i} className={i < k.n ? 'on' : ''}/>)}</div>
        <p className="muted small">Your GinDNA is the flavours you love, worked out from the gins you rate.</p></>}
    </button>

    <GinSection title="Discover" aside={<button className="link" onClick={() => go('discover')}>All</button>}>
      <div className="split">
        <div><div className="card-h">To try</div><div className="rows tight">{toTry.filter((x) => x.gin).map((x) => <GinRow key={x.gin.id} gin={x.gin} score={x.score} why={pal ? GinMatch.signature(x.gin).map((a) => a.label).join(' · ') : undefined} onClick={() => go('gin/' + x.gin.id)}/>)}</div></div>
        {toBuy.length > 0 && <div><div className="card-h">To buy</div><div className="rows tight">{toBuy.map((c) => <GinRow key={c.gin.id} gin={c.gin} score={c.fit} why={c.why} onClick={() => go('gin/' + c.gin.id)}/>)}</div></div>}
      </div>
    </GinSection>

    <GinSection title="Learn" aside={<button className="link" onClick={() => go('learn')}>All</button>}>
      <div className="card level-card" data-testid="gin-home-level"><div className="level-row"><div><div className="card-h">Level {lv.at + 1}</div><b className="level-name">{lv.name}</b></div><span className="muted small">{lv.xp} XP</span></div>
        <GinBar pct={lv.pct}/>{lv.next && <p className="muted small">{lv.toNext} XP to {lv.next}</p>}
        <button className="btn primary wide" onClick={() => go('learn/q/' + next.id)}>Quiz: {next.title}</button></div>
      <div className="reads">{reads.map((r, i) => <button key={i} className="read" onClick={() => go('learn/c/' + r.course.id)}><span className="card-h">{r.why}</span><b>{r.lesson.title}</b><span className="muted small">{r.lesson.text.split('. ')[0]}.</span></button>)}</div>
    </GinSection>

    <GinSection title="Your shelf" aside={<button className="link" onClick={() => go('dna')}>Open</button>}>
      {shelf.length ? <div className="card" data-testid="gin-home-shelf">
        <p className="big-line">{shelf.length} bottle{shelf.length > 1 ? 's' : ''} · {new Set(shelf.map((g) => g.style)).size} style{new Set(shelf.map((g) => g.style)).size > 1 ? 's' : ''}</p>
        {gap ? <p className="muted">You could be missing <b style={{ color: gap.color }}>{gap.label.toLowerCase()}</b>{gapPick ? <> · try <button className="link inline" onClick={() => go('gin/' + gapPick.gin.id)}>{gapPick.gin.name}</button></> : ''}.</p> : <p className="muted">Your shelf covers every flavour well.</p>}
      </div> : <div className="card"><p className="muted">Nothing on your shelf yet. Scan the gins you have at home and Ginterest maps what you have and what you're missing.</p>
        <button className="btn primary" onClick={() => go('scan/label')}>Scan a gin</button></div>}
    </GinSection>
  </div>;
}

/* ---------- the one-time unlock ---------- */
function GinUnlock({ back, ui }) {
  const P = GinShelf.PLAN, [sure, setSure] = React.useState(false);
  return <div data-testid="gin-unlock"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header>
    <div className="unlock"><div className="unlock-logo"><GinLogo height={34}/></div>
      {GinShelf.unlocked() ? <><h1>You're all set.</h1><p className="muted">Lifetime access is unlocked on this device.</p></> : <><h1>Lifetime access<br/><em>{P.price}</em></h1><p className="muted">{P.priceNote}</p></>}
      <ul className="feat"><li>Unlimited bottles on your shelf <span>(free: {P.freeShelf})</span></li><li>Unlimited bar-menu scans <span>(free: {P.freeMenuScans})</span></li><li>Label and barcode scanning</li><li>Palate matching and collection gaps</li><li>Botanical and style guide</li></ul>
      {!GinShelf.unlocked() && <><button className="btn primary wide" data-testid="gin-unlock-go" onClick={() => { GinShelf.unlock(); ui.toast('Lifetime access unlocked'); }}>Unlock for {P.price}</button><p className="muted small center">Prototype: this unlocks without payment.</p></>}
      <button className="link danger" data-testid="gin-reset" onClick={() => { if (!sure) { setSure(true); setTimeout(() => setSure(false), 4000); return; } GinShelf.reset(); ui.toast('Everything on this device was deleted'); back(); }}>{sure ? 'Tap again to delete your shelf, ratings and scans' : 'Reset all data on this device'}</button></div>
  </div>;
}
