/* Ginterest's Home (docs/ginterest.md "Home"): the next best thing to do, for where this drinker is (Carey, 26 Dec 2026:
   Home had led with their best match even when it was a gin they had already rated, and repeated the Scan button the
   tab bar has). GinNext.pick names it, first that applies:
     first   nothing scanned or rated yet: scan your first gin
     rate    too few ratings for a GinDNA: rate the ones on the shelf, or scan one they've tried
     dna     the GinDNA has just been worked out and not yet opened: meet it
     shelf   a GinDNA but no bottles: one photo of the shelf
     unrated bottles on the shelf without stars: rate them
     learn   everything above done: the next course
     next    every course mastered: a gin to try that they haven't rated or kept
   Under it, once each and never what the hero is about: their GinDNA, a gin to try next, at a bar (which can be put
   away), their shelf, and Learn. Nothing here suggests a gin they have already rated. */
const GinNext = {
  DNA_SEEN: 'gin_dna_seen', BAR_OFF: 'gin_bar_dismissed', MENU_AT: 'gin_menu_at', BAR_DAYS: 14,
  pick({ rated, needed, shelf, unrated, dnaSeen, coursesLeft, hasNext }) {
    if (!rated && !shelf) return 'first';
    if (needed > 0) return 'rate';
    if (!dnaSeen) return 'dna';
    if (!shelf) return 'shelf';
    if (unrated > 0) return 'unrated';
    if (coursesLeft > 0) return 'learn';
    return hasNext ? 'next' : 'learn';
  },
  /* "At a bar?" shows until it is put away; then it comes back only after 14 days in which no menu was scanned. */
  barShown(now = Date.now()) {
    const off = Number(GinDevice.get(this.BAR_OFF)) || 0, menu = Number(GinDevice.get(this.MENU_AT)) || 0, span = this.BAR_DAYS * 864e5;
    return !off || (now - off > span && now - menu > span);
  },
};
/* Rating from Home, one bottle at a time (Carey, 26 Dec 2026: three small rows of bare stars gave no way to say 4.2, and
   the bottles were too small to recognise). The bottle is drawn large; a star gives the whole number and − and + move
   it a tenth, as on a gin's own page; nothing is saved until "Save". "Haven't tasted it" moves on without a rating. */
function GinHomeRater({ gins, go, ui, onDone }) {
  const [skipped, setSkipped] = React.useState([]), [stars, setStars] = React.useState(0);
  const left = gins.filter((g) => !skipped.includes(g.id)), g = left[0];
  if (!g) return <div data-testid="gin-home-rate"><p className="muted">Nothing left here that you've tasted.</p>
    <div className="hero-ctas"><button className="btn primary" onClick={() => go('scan/label')}>Scan one you've tried</button><button className="btn ghost" onClick={() => go('discover')}>Find one to rate</button></div></div>;
  const save = () => { GinShelf.rate(g.id, stars); setStars(0); const need = GinDNA.needed(); ui.toast(need ? `Saved. ${need} more to go.` : 'Saved.'); onDone(); };
  return <div className="home-rater" data-testid="gin-home-rate" data-gin={g.id}>
    <button className="rater-art" aria-label={'Open ' + g.name} onClick={() => go('gin/' + g.id)}><GinArt gin={g} size={0.62}/></button>
    <div className="rater-body">
      <div className="rater-count">{gins.length > 1 ? `${gins.length - left.length + 1} of ${gins.length}` : 'One to rate'}</div>
      <b className="rater-name" data-testid="gin-home-rate-name">{g.name}</b>
      <span className="muted small">{[g.style, g.country].filter(Boolean).join(' · ')}</span>
      <GinStars big value={stars} onRate={setStars} label={'Rate ' + g.name}/>
      {!stars && <span className="muted small">Tap a star, then fine-tune to a tenth.</span>}
    </div>
    <div className="hero-ctas rater-ctas"><button className="btn primary" data-testid="gin-home-rate-save" disabled={!stars} onClick={save}>{stars ? `Save ${ginStars(stars)}` : 'Save rating'}</button>
      <button className="btn ghost" data-testid="gin-home-rate-skip" onClick={() => { setStars(0); setSkipped([...skipped, g.id]); }}>Haven't tasted it</button></div>
  </div>;
}

/* A flavour chart with no words, for a card: ten spokes, and the drinker's shape on them (or none yet). */
function GinMiniRadar({ profile, size = 84 }) {
  const n = GIN_AXES.length, c = size / 2, R = c - 4, at = (i, v) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [c + Math.cos(a) * R * v / 10, c + Math.sin(a) * R * v / 10]; };
  const ring = (v) => GIN_AXES.map((x, i) => at(i, v).join(',')).join(' ');
  // Drawn against the drinker's own strongest flavour, so the shape fills the chart and reads at this size.
  const top = profile ? Math.max(1, ...GIN_AXES.map((x) => profile[x.id] || 0)) : 10, val = (x) => Math.max(1.2, ((profile[x.id] || 0) / top) * 10);
  return <svg className="mini-radar" viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
    {[10, 6.6, 3.3].map((v) => <polygon key={v} points={ring(v)} fill="none" stroke="rgba(238,243,239,.16)"/>)}
    {GIN_AXES.map((x, i) => { const [x1, y1] = at(i, 10); return <line key={x.id} x1={c} y1={c} x2={x1} y2={y1} stroke="rgba(238,243,239,.08)"/>; })}
    {profile && <polygon points={GIN_AXES.map((x, i) => at(i, val(x)).join(',')).join(' ')} fill="rgba(216,241,113,.2)" stroke="#d8f171" strokeWidth="1.4" strokeLinejoin="round"/>}
    {profile && GIN_AXES.map((x, i) => { const [px, py] = at(i, val(x)); return <circle key={x.id} cx={px} cy={py} r="2" fill={x.color}/>; })}
  </svg>;
}
function GinHome({ go, ui }) {
  const [, bump] = React.useReducer((n) => n + 1, 0);
  const pal = GinShelf.palate(), shelf = GinShelf.gins(), k = GinDNA.knows(), needed = GinDNA.needed();
  const ratedIds = new Set(GinShelf.rated().map((r) => r.gin.id)), seen = new Set([...shelf.map((g) => g.id), ...ratedIds]);
  const unrated = shelf.filter((g) => !ratedIds.has(g.id));
  // Gins to try: never one already rated or already on the shelf.
  const picks = pal ? GinMatch.forPalate(pal, GinCatalogue.all(), seen, 4) : [], top = picks[0];
  const lv = GinLearn.level(), next = GinLearn.suggest(), coursesLeft = GinLearn.courses().filter((c) => GinLearn.mastery(c.id) < 100).length;
  const gap = GinDNA.gap(shelf, pal), caps = GinBilling.caps();
  const gapPick = gap && GinMatch.complements(shelf, GinCatalogue.all(), pal, 12).find((c) => (c.gin.profile[gap.id] || 0) >= 7 && !ratedIds.has(c.gin.id));
  const what = GinNext.pick({ rated: k.n, needed, shelf: shelf.length, unrated: unrated.length, dnaSeen: !!GinDevice.get(GinNext.DNA_SEEN), coursesLeft, hasNext: !!top });
  const dots = <div className="dots" aria-label={`${k.n} of ${GinDNA.MIN_RATED} rated`}>{Array.from({ length: GinDNA.MIN_RATED }, (_, i) => <i key={i} className={i < k.n ? 'on' : ''}/>)}</div>;
  const Btn = ({ to, children, kind = 'primary', id }) => <button className={'btn ' + kind} data-testid={id} onClick={() => go(to)}>{children}</button>;
  const hero = {
    first: <><div className="eyebrow">Welcome to Ginterest</div><h1>Find the gin<br/><em>you'll actually love.</em></h1>
      <GinShelfShow go={go}/>
      <ol className="steps" data-testid="gin-steps">
        <li><b>Scan a gin</b><span>Its label, its barcode, or your whole shelf in one photo.</span></li>
        <li><b>Rate three</b><span>Stars for the ones you've tasted.</span></li>
        <li><b>Get your matches</b><span>Every gin ranked for your taste, at home or from a bar's menu.</span></li></ol>
      <div className="hero-ctas"><Btn to="scan/label">Scan a gin</Btn><Btn to="discover" kind="ghost">Browse gins</Btn></div>
      <p className="muted small" data-testid="gin-free-line">Free to start: {caps.free.light} scans a month and {GinShelf.PLAN.freeShelf} bottles on your shelf.</p></>,
    rate: <><div className="eyebrow">Next: your GinDNA</div><h1>Rate {needed} more gin{needed > 1 ? 's' : ''}<br/><em>to unlock your GinDNA.</em></h1>
      <p className="muted">Your GinDNA is the flavours you love, worked out from your stars. It ranks every gin for you.</p>{dots}
      {unrated.length ? <GinHomeRater gins={unrated} go={go} ui={ui} onDone={bump}/> : <div className="hero-ctas"><Btn to="scan/label">Scan one you've tried</Btn><Btn to="discover" kind="ghost">Find one to rate</Btn></div>}</>,
    dna: <><div className="eyebrow">New: your GinDNA is ready</div><h1>You lean<br/><em>{pal ? GinDNA.portrait(pal).slice(0, 2).map((r) => r.axis.label.toLowerCase()).join(' and ') : ''}.</em></h1>
      <p className="muted">Worked out from the {k.n} gins you've rated: what to look for on a label, what to pour with it, and what to ask for at a bar.</p>
      <div className="hero-ctas"><Btn to="dna" id="gin-hero-dna">See your GinDNA</Btn></div></>,
    shelf: <><div className="eyebrow">Next: your shelf</div><h1>Put your bottles<br/><em>on your shelf.</em></h1>
      <p className="muted">One photo of your gins with the labels facing you adds every one Ginterest can read, and shows which flavours you're missing.</p>
      <div className="hero-ctas"><Btn to="scan/shelf" id="gin-hero-shelf">Scan my shelf</Btn></div></>,
    unrated: <><div className="eyebrow">Next: {unrated.length} without stars</div><h1>Rate what's<br/><em>on your shelf.</em></h1>
      <p className="muted">Each rating sharpens your GinDNA and every match after it.</p><GinHomeRater gins={unrated} go={go} ui={ui} onDone={bump}/></>,
    learn: <><div className="eyebrow">Next: level {lv.at + 1}, {lv.name}</div><h1>Learn why you like<br/><em>what you like.</em></h1>
      <p className="muted">Up next: <b>{next.title}</b>. {next.blurb}</p><GinBar pct={lv.pct}/>
      <div className="hero-ctas"><Btn to={'learn/q/' + next.id} id="gin-hero-quiz">Take the quiz</Btn><Btn to={'learn/c/' + next.id} kind="ghost">Study first</Btn></div></>,
    next: top ? <><div className="eyebrow">One to try next</div><h1><em>{top.gin.name}</em></h1>
      <p className="muted" data-testid="gin-hero-match">{top.score}% match for your taste · {GinMatch.signature(top.gin).map((a) => a.label.toLowerCase()).join(' and ')}. You haven't rated it yet.</p>
      <div className="hero-ctas"><Btn to={'gin/' + top.gin.id} id="gin-hero-see">See it</Btn></div></> : null,
  }[what];
  const barOff = () => { GinDevice.set(GinNext.BAR_OFF, String(Date.now())); bump(); };
  return <div data-testid="gin-home" data-next={what}>
    <header className="top"><div className="brand"><GinLogo height={30}/><span className="powered" data-testid="gin-powered">Powered by <img src="/gin/icons/vinterest.png" alt="Vinterest" height="12"/></span></div><button className={'icon-btn' + (GinAccount.signedIn() ? ' in' : '')} data-testid="gin-account-open" onClick={() => go('account')} aria-label={GinAccount.signedIn() ? 'Your account' : 'Sign in'}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.2-4 4-5.5 7.5-5.5s6.300 1.500 7.500 5.500" strokeLinecap="round"/></svg></button></header>
    {/* Two columns on a tablet on its side (.cols in gin.css); on a phone the wrappers vanish. */}
    <div className="cols"><div className="col">
    <div className="hero intro" data-testid="gin-hero">{hero}</div>

    {/* GinDNA has no tab of its own: this is the way in, so it stands right under the hero. Their flavours drawn
        small beside the words; before there are enough stars, the empty chart waiting to be filled. */}
    {what !== 'dna' && !(what === 'rate' && !pal) && <button className={'card link-card dna-door' + (pal ? '' : ' locked')} data-testid="gin-home-dna" onClick={() => go('dna')}>
      <GinMiniRadar profile={pal ? pal.profile : null}/>
      <div className="door-body"><div className="door-h"><span>Your GinDNA</span><span className="door-go" aria-hidden="true">Open ›</span></div>
        {pal ? <><p className="door-line">You lean <GinLean pal={pal}/></p>
            <p className="door-sub">From {k.n} rated gin{k.n > 1 ? 's' : ''}{k.n < GinDNA.KNOWS_AT ? ` · ${GinDNA.KNOWS_AT - k.n} more sharpen${GinDNA.KNOWS_AT - k.n > 1 ? '' : 's'} it` : ''}</p></>
          : <><p className="door-line">Rate {needed} more gin{needed > 1 ? 's' : ''} to build it</p>{dots}
            <p className="door-sub">The flavours you love, worked out from your stars</p></>}</div></button>}

    {GinNext.barShown() && <div className="card bar-card" data-testid="gin-home-bar">
      <div className="card-h">At a bar? <button className="x" data-testid="gin-home-bar-off" aria-label="Not now" onClick={barOff}>✕</button></div>
      <button className="bar-go" onClick={() => go('scan/menu')}><span className="big-line">Scan the gin list</span><span className="muted small">{pal ? 'Every gin on the menu, ranked for your taste.' : 'See every gin on the menu and what each tastes like.'}</span></button></div>}
    </div><div className="col">

    {pal && picks.length > 0 && <GinSection title="Gins to try" testid="gin-home-foryou" aside={<button className="link" onClick={() => go('discover')}>More</button>}>
      <div className="rows tight pad-x">{(what === 'next' ? picks.slice(1) : picks.slice(0, 3)).map((x) => <GinRow key={x.gin.id} gin={x.gin} score={x.score} kind="match" why={GinMatch.signature(x.gin).map((a) => a.label).join(' · ')} onClick={() => go('gin/' + x.gin.id)}/>)}</div>
    </GinSection>}

    {shelf.length > 0 && <GinSection title="Your shelf" aside={<button className="link" onClick={() => go('shelf')}>Open</button>}>
      <div className="card" data-testid="gin-home-shelf">
        <GinShelfShow go={go}/>
        <p className="big-line">{shelf.length} bottle{shelf.length > 1 ? 's' : ''} · {new Set(shelf.map((g) => g.style)).size} style{new Set(shelf.map((g) => g.style)).size > 1 ? 's' : ''}</p>
        {gap ? <p className="muted">You could be missing <b style={{ color: gap.color }}>{gap.label.toLowerCase()}</b>{gapPick ? <> · try <button className="link inline" onClick={() => go('gin/' + gapPick.gin.id)}>{gapPick.gin.name}</button></> : null}.</p> : <p className="muted">Your shelf covers every flavour well.</p>}
        <button className="btn ghost wide" data-testid="gin-home-open-shelf" onClick={() => go('shelf')}>See your shelf</button>
      </div></GinSection>}

    {what !== 'learn' && <button className="card link-card learn-door" data-testid="gin-home-level" onClick={() => go('learn')}>
      <div className="ring" style={{ '--p': lv.pct }} aria-hidden="true"><span>{lv.at + 1}</span></div>
      <div className="door-body"><div className="door-h"><span>Learn</span><span className="door-go" aria-hidden="true">Open ›</span></div>
        <p className="door-line">Level {lv.at + 1} · {lv.name}</p>
        <p className="door-sub">Up next: {next.title}</p></div></button>}
    </div></div>
  </div>;
}

/* ---------- the one-time unlock ---------- */
function GinUnlock({ back, ui }) {
  const P = GinShelf.PLAN, C = GinBilling.caps(), [, bump] = React.useReducer((n) => n + 1, 0);
  const [offer, setOffer] = React.useState(null), [busy, setBusy] = React.useState(false), [err, setErr] = React.useState('');
  const can = GinBilling.available(), selling = GinBilling.selling(), stores = GinBilling.stores();
  React.useEffect(() => { const a = GinBilling.subscribe(bump), b = GinShelf.subscribe(bump); return () => { a(); b(); }; }, []);
  React.useEffect(() => { let on = true; if (can) GinBilling.offer().then((o) => { if (on) setOffer(o); }); return () => { on = false; }; }, [can]);
  const run = async (what) => { setBusy(true); setErr(''); const r = await what(); setBusy(false); if (r.ok) ui.toast('Lifetime access unlocked'); else if (!r.cancelled) setErr(r.error); };
  const price = (offer && offer.price) || P.price;
  return <div data-testid="gin-unlock"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header>
    <div className="unlock"><div className="unlock-logo"><GinLogo height={34}/></div>
      {GinShelf.unlocked() ? <><h1>You're all set.</h1><p className="muted">Lifetime access is unlocked.</p></> : <><h1>Lifetime access{(can || !selling) && <><br/><em data-testid="gin-unlock-price">{price}</em></>}</h1><p className="muted">{P.priceNote}</p></>}
      <ul className="feat"><li>Unlimited bottles on your shelf <span>(free: {P.freeShelf})</span></li><li data-testid="gin-unlock-light">{C.unlocked.light} label scans and searches a month <span>(free: {C.free.light})</span></li><li data-testid="gin-unlock-heavy">{C.unlocked.heavy} shelf and bar-menu scans a month <span>(free: {C.free.heavy})</span></li><li>Barcodes and gins Ginterest knows never count</li><li>Palate matching and collection gaps</li><li>Botanical and style guide</li></ul>
      {!GinShelf.unlocked() && (can ? <>
          <button className="btn primary wide" data-testid="gin-unlock-go" disabled={busy || !offer} onClick={() => run(() => GinBilling.buy(offer))}>{busy ? 'One moment…' : offer ? `Unlock for ${price}` : 'Loading the price…'}</button>
          <button className="link center" data-testid="gin-unlock-restore" disabled={busy} onClick={() => run(() => GinBilling.restore())}>Restore purchase</button>
          {err && <p className="err" role="alert" data-testid="gin-unlock-error">{err}</p>}
          <p className="muted small center">One payment through {GinPlatform.name() === 'ios' ? 'the App Store' : 'Google Play'}. It stays yours on any phone signed in to the same store account.</p></>
        : selling ? <>
          <p className="muted center" data-testid="gin-unlock-stores">Lifetime access is bought in the Ginterest app. Sign in there and here with the same email and it unlocks on both.</p>
          <div className="unlock-stores">{stores.ios && <a className="btn primary sm" href={stores.ios} target="_blank" rel="noopener">App Store</a>}{stores.android && <a className="btn primary sm" href={stores.android} target="_blank" rel="noopener">Google Play</a>}</div></>
        : <><button className="btn primary wide" data-testid="gin-unlock-go" onClick={() => { GinShelf.unlock(); ui.toast('Lifetime access unlocked'); }}>Unlock for {P.price}</button><p className="muted small center">Prototype: this unlocks without payment.</p></>)}</div>
  </div>;
}

/* The account (docs/ginterest.md "Accounts and sync"): sign in with a code sent by email, so the shelf, ratings and
   progress are kept in the database and follow the drinker between devices. Signed in: who, when it last synced, sign
   out, and deleting everything of theirs. Lifetime access is reached from here too. */
function GinAccountScreen({ go, back, ui }) {
  const [email, setEmail] = React.useState(''), [code, setCode] = React.useState(''), [step, setStep] = React.useState('email'), [busy, setBusy] = React.useState(false), [err, setErr] = React.useState('');
  const [sure, setSure] = React.useState(false), [, bump] = React.useReducer((n) => n + 1, 0);
  React.useEffect(() => { const a = GinAccount.subscribe(bump), b = GinSync.subscribe(bump); return () => { a(); b(); }; }, []);
  const send = async (e) => { e.preventDefault(); setBusy(true); setErr(''); const r = await GinAccount.requestCode(email); setBusy(false); if (r.ok) setStep('code'); else setErr(r.error); };
  const verify = async (e) => { e.preventDefault(); setBusy(true); setErr(''); const r = await GinAccount.verifyCode(email, code); setBusy(false); if (r.ok) { setCode(''); setStep('email'); ui.toast('Signed in. Your shelf is being saved to your account.'); } else setErr(r.error); };
  const out = async (force) => { setBusy(true); setErr(''); const r = await GinAccount.signOut({ force }); setBusy(false); if (r.ok) ui.toast('Signed out. Your shelf is safe in your account.'); else setErr(r.error); };
  const wipe = async () => { if (!sure) { setSure(true); setTimeout(() => setSure(false), 5000); return; } setSure(false); await GinCloud.forget(); if (GinAccount.signedIn()) await GinSync.deleteMine(); else GinShelf.reset(); ui.toast('Everything of yours was deleted'); };
  const [closing, setClosing] = React.useState(false), [closeErr, setCloseErr] = React.useState('');
  const close = async () => { setBusy(true); setCloseErr(''); const r = await GinAccount.deleteAccount(); setBusy(false); if (r.ok) { setClosing(false); ui.toast('Your account was deleted'); } else setCloseErr(r.error); };
  const st = GinSync.status(), n = Object.keys(GinShelf.items()).length;
  return <div data-testid="gin-account"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button><h1 className="page">Account</h1><span style={{ width: 40 }}/></header>
    <div className="cols"><div className="col">
    {!GinAccount.available() ? <div className="card pad-card"><p className="muted">Sign-in isn't set up on this copy of Ginterest. Everything is kept on this device.</p></div>
    : GinAccount.signedIn() ? <div className="card pad-card" data-testid="gin-account-in">
        <div className="card-h">Signed in</div><p className="big-line">{GinAccount.email()}</p>
        <p className="muted small" data-testid="gin-sync-status">{st.error ? st.error : st.pending ? `Saving ${st.pending} change${st.pending > 1 ? 's' : ''}…` : st.at ? 'Everything is saved to your account.' : 'Saving to your account…'}</p>
        <p className="muted small">Your shelf, ratings, notes, wishlist and quiz progress follow you to any device you sign in on.</p>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="hero-ctas"><button className="btn ghost" disabled={busy} onClick={() => GinSync.run()}>Sync now</button><button className="btn ghost" data-testid="gin-signout" disabled={busy} onClick={() => out(!!err)}>{err ? 'Sign out anyway' : 'Sign out'}</button></div>
      </div>
    : <div className="card pad-card" data-testid="gin-account-out">
        <div className="card-h">Keep your shelf safe</div>
        <p className="big-line">Sign in and your shelf, ratings and progress are saved, and follow you to a new device.</p>
        {step === 'email' ? <form onSubmit={send} className="form">
            <label className="muted small" htmlFor="gin-email">Your email. We'll send a 6-digit code: no password.</label>
            <input id="gin-email" data-testid="gin-email" type="email" inputMode="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)}/>
            <button className="btn primary wide" data-testid="gin-send-code" disabled={busy}>{busy ? 'Sending…' : 'Email me a code'}</button></form>
          : <form onSubmit={verify} className="form">
            <label className="muted small" htmlFor="gin-code">Enter the 6-digit code sent to {email}.</label>
            <input id="gin-code" data-testid="gin-code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} placeholder="123456" value={code} onChange={(e) => setCode(e.target.value)}/>
            <button className="btn primary wide" data-testid="gin-verify" disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>
            <button type="button" className="link" onClick={() => { setStep('email'); setErr(''); }}>Use a different email</button></form>}
        {err && <p className="err" role="alert" data-testid="gin-account-error">{err}</p>}
        <p className="muted small">If you use Vinterest, the same email signs you in to both.{n > 0 ? ` The ${n} thing${n > 1 ? 's' : ''} already on this device will be added to your account.` : ''}</p>
      </div>}
    <button className="card link-card" onClick={() => go('unlock')}><div className="card-h">Lifetime access <span aria-hidden="true">›</span></div><p className="muted">{GinShelf.unlocked() ? 'Unlocked.' : `One payment of ${GinShelf.PLAN.price}. No subscription.`}</p></button>
    <GinUsageCard/>
    </div><div className="col">
    <GinVinterest ui={ui}/>
    <div className="card pad-card" data-testid="gin-country-card"><div className="card-h">Your country</div>
      <select data-testid="gin-country-change" aria-label="Your country" value={GinCountry.code() || 'OTHER'} onChange={(e) => { GinCountry.set(e.target.value); bump(); ui.toast('Country changed'); }}>{GinCountry.markets().map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}<option value="OTHER">Somewhere else</option></select>
      <p className="muted small">It sets the shops a gin's page offers. You chose it; Ginterest doesn't look it up.</p></div>
    <div className="card pad-card about" data-testid="gin-about"><div className="card-h">About</div>
      <button className="buy-row" data-testid="gin-open-privacy" onClick={() => go('privacy')}><span>Privacy</span><span aria-hidden="true">→</span></button>
      <button className="buy-row" data-testid="gin-open-terms" onClick={() => go('terms')}><span>Terms</span><span aria-hidden="true">→</span></button>
      {GinGuide.legal && GinGuide.legal.email && <a className="buy-row" data-testid="gin-support" href={'mailto:' + GinGuide.legal.email}><span>Help and feedback</span><span aria-hidden="true">→</span></a>}
      <p className="muted small" data-testid="gin-version">Ginterest {typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : ''} · Please drink responsibly.</p></div>
    {GinReview.signedIn() && <button className="card link-card" onClick={() => go('review')}><div className="card-h">Review shared gins <span aria-hidden="true">›</span></div><p className="muted">What people's scans have added for everyone.</p></button>}
    {GinAccount.signedIn() && (closing ? <div className="card pad-card delete-account" role="dialog" aria-label="Delete your account" data-testid="gin-delete-panel">
        <div className="card-h">Delete your account?</div>
        <p>This deletes the account for {GinAccount.email()} and everything saved to it: your shelf, ratings, notes, wishlist and progress, here and on every device. It can't be undone.</p>
        <p><b>Vinterest uses the same account.</b> If you use it with this email, your wines there are deleted too.</p>
        {GinShelf.unlocked() && <p>Lifetime access belongs to your store account. Tap Restore purchase to get it back.</p>}
        {closeErr && <p className="err" role="alert" data-testid="gin-delete-error">{closeErr}</p>}
        <button className="btn wide danger" data-testid="gin-delete-confirm" disabled={busy} onClick={close}>{busy ? 'Deleting…' : 'Delete my account'}</button>
        <button className="btn ghost wide" data-testid="gin-delete-cancel" disabled={busy} onClick={() => { setClosing(false); setCloseErr(''); }}>Keep my account</button></div>
      : <div className="pad-x"><button className="link danger" data-testid="gin-delete-account" onClick={() => setClosing(true)}>Delete my account</button></div>)}
    <div className="pad-x"><button className="link danger" data-testid="gin-reset" onClick={wipe}>{sure ? 'Tap again to delete your shelf, ratings and progress for good' : GinAccount.signedIn() ? 'Delete my gins and progress, but keep my account' : 'Delete everything on this device'}</button></div>
    </div></div>
  </div>;
}

/* This month's scans against the plan, as the server last said (GinCloud.usage), or the plan's numbers before any scan. */
function GinUsageCard() {
  const [, bump] = React.useReducer((n) => n + 1, 0);
  React.useEffect(() => GinCloud.subscribe(bump), []);
  const u = GinCloud.usage(), caps = GinBilling.caps()[GinShelf.unlocked() ? 'unlocked' : 'free'];
  const row = (grp, label) => { const x = u[grp], cap = x && x.cap != null ? x.cap : caps[grp], used = x && x.used != null ? x.used : 0;
    return <div className="cov" key={grp}><span>{label}</span><GinBar pct={cap ? Math.min(100, used / cap * 100) : 0}/><b>{used} of {cap}</b></div>; };
  return <div className="card pad-card usage" data-testid="gin-usage"><div className="card-h">Scans this month</div>
    {row('light', 'Labels and searches')}{row('heavy', 'Shelves and menus')}
    <p className="muted small">Barcodes and gins Ginterest already knows don't count. They reset on the 1st.</p></div>;
}

/* For the drinker who likes wine too (Carey, 25 Dec 2026): Vinterest, with a promo code for a month of its Pro. The
   code is in Vinterest's promo_codes; it is typed in Vinterest's Pro sheet. */
function GinVinterest({ ui }) {
  const CODE = 'GINTREST', URL = 'https://vinterest.app/get';
  const copy = async () => { try { await navigator.clipboard.writeText(CODE); ui.toast('Code copied'); } catch (e) { ui.toast('The code is ' + CODE); } };
  return <div className="card pad-card vin-card" data-testid="gin-vinterest">
    <div className="card-h">Enjoy wine too?</div>
    <p className="big-line">Check out Vinterest.</p>
    <p className="muted">It does for wine what Ginterest does for gin: scan a bottle or a wine list and it tells you what suits your taste.</p>
    <p className="muted">Use the promo code <button className="code-chip" data-testid="gin-vinterest-code" onClick={copy} aria-label={'Copy the promo code ' + CODE}>{CODE}</button> for a month of Pro, free.</p>
    <div className="hero-ctas"><a className="btn primary" data-testid="gin-vinterest-get" href={URL} target="_blank" rel="noopener">Get Vinterest</a></div>
  </div>;
}

/* A nudge to sign in, shown once there is something worth keeping. */
function GinSaveNudge({ go }) {
  if (!GinAccount.available() || GinAccount.signedIn() || !GinShelf.any()) return null;
  return <button className="card link-card nudge" data-testid="gin-save-nudge" onClick={() => go('account')}><div className="card-h">Only on this device <span aria-hidden="true">›</span></div><p className="muted">Sign in to save your shelf and ratings to your account.</p></button>;
}

/* Reviewing shared gins (docs/ginterest.md "Reviewing shared gins"): for the team, at #/review. Every gin that scans
   have added for everyone, newest first, with what was read and how sure the reading was; Hide takes one out of
   everyone's catalogue and Restore puts it back. */
/* Correcting one shared gin (docs/ginterest.md "Reviewing shared gins"): every detail a scan read, as a form. */
function GinReviewEdit({ row, onSaved, onCancel }) {
  const g0 = GinScan.clean(row);
  const [f, setF] = React.useState({ name: g0.name, distillery: g0.distillery, country: g0.country, style: g0.style, abv: g0.abv || '', botanicals: g0.botanicals.join(', '), note: g0.note,
    profile: { ...g0.profile }, sweet: g0.sweet, garnish: g0.serve.garnish, tonic: g0.serve.tonic, glass: g0.serve.glass, ratio: g0.serve.ratio });
  const [busy, setBusy] = React.useState(false), [err, setErr] = React.useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const text = (k, label, extra = {}) => <label>{label}<input data-testid={'gin-edit-' + k} value={f[k]} onChange={set(k)} {...extra}/></label>;
  const num = (v) => Math.max(0, Math.min(10, Number(v) || 0));
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    const gin = { name: f.name, distillery: f.distillery, country: f.country, style: f.style, abv: Number(f.abv) || 0, note: f.note, sweet: num(f.sweet),
      botanicals: f.botanicals.split(',').map((b) => b.trim()).filter(Boolean), profile: Object.fromEntries(GIN_AXES.map((a) => [a.id, num(f.profile[a.id])])),
      serve: { garnish: f.garnish, tonic: f.tonic, glass: f.glass, ratio: f.ratio } };
    try { const r = await GinReview.edit(row.id, gin); onSaved({ ...row, ...r, id: row.id }); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return <form className="edit" onSubmit={save} data-testid="gin-edit">
    {text('name', 'Name', { required: true, maxLength: 80 })}
    <div className="edit-two">{text('distillery', 'Distillery', { maxLength: 80 })}{text('country', 'Country', { maxLength: 40 })}</div>
    <div className="edit-two"><label>Style<select data-testid="gin-edit-style" value={f.style} onChange={set('style')}>{Object.keys(GinGuide.styles).map((x) => <option key={x}>{x}</option>)}</select></label>
      {text('abv', 'ABV %', { inputMode: 'decimal' })}</div>
    {text('botanicals', 'Botanicals, with commas between')}
    <label>How it tastes, in a sentence<textarea data-testid="gin-edit-note" value={f.note} maxLength={200} onChange={set('note')}/></label>
    <div className="card-h">Flavour, 0 to 10</div>
    <div className="edit-axes">{GIN_AXES.map((a) => <label key={a.id} style={{ color: a.color }}>{a.label}<input data-testid={'gin-edit-' + a.id} type="number" min="0" max="10" step="1" value={f.profile[a.id]} onChange={(e) => setF((x) => ({ ...x, profile: { ...x.profile, [a.id]: e.target.value } }))}/></label>)}
      <label>Sweetness<input data-testid="gin-edit-sweet" type="number" min="0" max="10" step="1" value={f.sweet} onChange={set('sweet')}/></label></div>
    <div className="card-h">The serve</div>
    {text('garnish', 'Garnish', { maxLength: 80 })}
    <div className="edit-two"><label>Mixer<select data-testid="gin-edit-tonic" value={f.tonic} onChange={set('tonic')}>{Object.keys(GinGuide.tonics).map((x) => <option key={x} value={x}>{ginMixer(x)}</option>)}</select></label>{text('glass', 'Glass', { maxLength: 30 })}</div>
    {text('ratio', 'Gin to mixer', { maxLength: 40 })}
    {err && <p className="err" role="alert">{err}</p>}
    <div className="hero-ctas"><button className="btn primary sm" data-testid="gin-edit-save" disabled={busy}>{busy ? 'Saving…' : 'Save for everyone'}</button><button type="button" className="btn ghost sm" onClick={onCancel} disabled={busy}>Cancel</button></div>
  </form>;
}

function GinReviewScreen({ go, back, ui }) {
  const [rows, setRows] = React.useState(null), [err, setErr] = React.useState(''), [busy, setBusy] = React.useState(false), [show, setShow] = React.useState('live'), [editing, setEditing] = React.useState(null);
  const [user, setUser] = React.useState(''), [pass, setPass] = React.useState(''), [signed, setSigned] = React.useState(GinReview.signedIn());
  const load = async () => { setErr(''); try { setRows((await GinReview.list()).gins || []); } catch (e) { if (e.status === 401) { GinReview.signOut(); setSigned(false); } setErr(e.message); } };
  React.useEffect(() => { if (signed) load(); }, [signed]);
  const signIn = async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { const r = await GinReview.signIn(user, pass); setRows(r.gins || []); setSigned(true); setPass(''); } catch (x) { setErr(x.message); } setBusy(false); };
  const set = async (g, status) => { setBusy(true); try { await GinReview.set(g.id, status); setRows((rs) => rs.map((r) => (r.id === g.id ? { ...r, status } : r))); ui.toast(status === 'hidden' ? `${g.name} is hidden from everyone` : `${g.name} is back in the catalogue`); } catch (x) { setErr(x.message); } setBusy(false); };
  const redraw = async (g) => { setBusy(true); setErr(''); try { const r = await GinReview.redraw(g.id); if (r.bottle) { setRows((rs) => rs.map((x) => (x.id === g.id ? { ...x, bottle: r.bottle } : x))); ui.toast(`${g.name}'s bottle is redrawn`); } else ui.toast(`No clear picture of ${g.name}'s bottle was found`); } catch (x) { setErr(x.message); } setBusy(false); };
  const when = (t) => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); };
  const head = <header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button><h1 className="page">Shared gins</h1><span style={{ width: 40 }}/></header>;
  if (!signed) return <div data-testid="gin-review">{head}
    <div className="card pad-card"><div className="card-h">For the Ginterest team</div><p className="muted">Sign in with your Agency username and password to review what scans have added.</p>
      <form className="form" onSubmit={signIn}>
        <input data-testid="gin-review-user" aria-label="Username" autoComplete="username" autoCapitalize="none" placeholder="Username" value={user} onChange={(e) => setUser(e.target.value)}/>
        <input data-testid="gin-review-pass" aria-label="Password" type="password" autoComplete="current-password" placeholder="Password" value={pass} onChange={(e) => setPass(e.target.value)}/>
        <button className="btn primary wide" data-testid="gin-review-signin" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form>
      {err && <p className="err" role="alert" data-testid="gin-review-error">{err}</p>}</div></div>;
  const live = (rows || []).filter((r) => r.status === 'live'), hidden = (rows || []).filter((r) => r.status !== 'live'), list = show === 'live' ? live : hidden;
  return <div data-testid="gin-review">{head}
    <div className="seg" role="tablist"><button role="tab" aria-selected={show === 'live'} className={show === 'live' ? 'on' : ''} onClick={() => setShow('live')}>In the catalogue ({live.length})</button><button role="tab" aria-selected={show === 'hidden'} className={show === 'hidden' ? 'on' : ''} onClick={() => setShow('hidden')}>Hidden ({hidden.length})</button></div>
    {err && <p className="err pad-x" role="alert">{err}</p>}
    {rows == null ? <p className="pad muted">Loading…</p> : !list.length ? <p className="pad muted">{show === 'live' ? "No scans have added a gin yet. A gin appears here when a label or barcode scan reads one that isn't in the catalogue, confidently." : 'Nothing is hidden.'}</p>
    : <div className="reviews">{list.map((r) => { const g = GinScan.clean(r), top = GinMatch.signature(g, 3);
        return <div key={r.id} className="card review" data-testid="gin-review-row">
          <div className="review-head"><div className="row-art"><GinArt gin={g} size={0.3} fit/></div>
            <div><b className="review-name">{g.name}</b><div className="muted small">{[g.distillery, g.country, g.style, g.abv && g.abv + '%'].filter(Boolean).join(' · ')}</div>
              <div className="row-serve" data-testid="gin-review-how">{[r.source ? { label: 'Label scan', shelf: 'Shelf scan', barcode: 'Barcode scan', search: 'Typed search' }[r.source] : null, `${r.confidence}% sure`,
                r.how === 'confirmed' ? `confirmed by ${r.added_by || 'a drinker not signed in'}${r.confirms > 1 ? ` and ${r.confirms - 1} more` : ''}` : r.source ? 'added automatically' : null,
                `${r.scans} scan${r.scans > 1 ? 's' : ''}`, `added ${when(r.first_seen)}`].filter(Boolean).join(' · ')}</div></div></div>
          {editing === r.id ? <GinReviewEdit row={r} onCancel={() => setEditing(null)} onSaved={(nr) => { setRows((rs) => rs.map((x) => (x.id === r.id ? nr : x))); setEditing(null); ui.toast(`${nr.name} is corrected for everyone`); }}/> : <>
          {g.note && <p className="review-note">{g.note}</p>}
          <div className="review-facts"><div><span>Leads with</span><b>{top.map((a) => `${a.label} ${g.profile[a.id]}`).join(' · ')}</b></div><div><span>Serve</span><b>{g.serve.garnish} · {ginMixer(g.serve.tonic)}</b></div>
            <div><span>Botanicals</span><b>{g.botanicals.join(', ') || 'None read'}</b></div>{r.barcodes && r.barcodes.length > 0 && <div><span>Barcode{r.barcodes.length > 1 ? 's' : ''}</span><b>{r.barcodes.join(', ')}</b></div>}</div>
          <div className="hero-ctas">{r.status === 'live' ? <button className="btn ghost sm" data-testid="gin-review-hide" disabled={busy} onClick={() => set(r, 'hidden')}>Hide from everyone</button> : <button className="btn primary sm" data-testid="gin-review-restore" disabled={busy} onClick={() => set(r, 'live')}>Put back</button>}
            <button className="btn primary sm" data-testid="gin-review-edit" disabled={busy} onClick={() => setEditing(r.id)}>Edit details</button>
            <button className="btn ghost sm" data-testid="gin-review-redraw" disabled={busy} onClick={() => redraw(r)}>Redraw bottle</button>
            {r.status === 'live' && GinCatalogue.get(r.id) && <button className="btn ghost sm" onClick={() => go('gin/' + r.id)}>See it as people do</button>}</div>
          </>}
        </div>; })}</div>}
    <div className="pad-x"><button className="link" onClick={load}>Refresh</button> <span className="muted small">Signed in as {GinReview.user()}.</span> <button className="link" onClick={() => { GinReview.signOut(); setSigned(false); setRows(null); }}>Sign out</button></div>
  </div>;
}
