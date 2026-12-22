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
    <header className="top"><GinLogo height={30}/><button className={'icon-btn' + (GinAccount.signedIn() ? ' in' : '')} data-testid="gin-account-open" onClick={() => go('account')} aria-label={GinAccount.signedIn() ? 'Your account' : 'Sign in'}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.2-4 4-5.5 7.5-5.5s6.300 1.500 7.500 5.500" strokeLinecap="round"/></svg></button></header>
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
  const P = GinShelf.PLAN;
  return <div data-testid="gin-unlock"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header>
    <div className="unlock"><div className="unlock-logo"><GinLogo height={34}/></div>
      {GinShelf.unlocked() ? <><h1>You're all set.</h1><p className="muted">Lifetime access is unlocked on this device.</p></> : <><h1>Lifetime access<br/><em>{P.price}</em></h1><p className="muted">{P.priceNote}</p></>}
      <ul className="feat"><li>Unlimited bottles on your shelf <span>(free: {P.freeShelf})</span></li><li>Unlimited bar-menu scans <span>(free: {P.freeMenuScans})</span></li><li>Label and barcode scanning</li><li>Palate matching and collection gaps</li><li>Botanical and style guide</li></ul>
      {!GinShelf.unlocked() && <><button className="btn primary wide" data-testid="gin-unlock-go" onClick={() => { GinShelf.unlock(); ui.toast('Lifetime access unlocked'); }}>Unlock for {P.price}</button><p className="muted small center">Prototype: this unlocks without payment.</p></>}</div>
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
  const wipe = async () => { if (!sure) { setSure(true); setTimeout(() => setSure(false), 5000); return; } setSure(false); if (GinAccount.signedIn()) await GinSync.deleteMine(); else GinShelf.reset(); ui.toast('Everything of yours was deleted'); };
  const st = GinSync.status(), n = Object.keys(GinShelf.items()).length;
  return <div data-testid="gin-account"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button><h1 className="page">Account</h1><span style={{ width: 40 }}/></header>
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
        <p className="big-line">Sign in and your shelf, ratings and progress are saved, and follow you to a new phone.</p>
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
    <div className="pad-x"><button className="link danger" data-testid="gin-reset" onClick={wipe}>{sure ? 'Tap again to delete your shelf, ratings and progress for good' : GinAccount.signedIn() ? 'Delete everything of mine, here and in my account' : 'Delete everything on this device'}</button></div>
  </div>;
}

/* A nudge to sign in, shown once there is something worth keeping. */
function GinSaveNudge({ go }) {
  if (!GinAccount.available() || GinAccount.signedIn() || !GinShelf.any()) return null;
  return <button className="card link-card nudge" data-testid="gin-save-nudge" onClick={() => go('account')}><div className="card-h">Only on this phone <span aria-hidden="true">›</span></div><p className="muted">Sign in to save your shelf and ratings to your account.</p></button>;
}
