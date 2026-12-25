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
    <header className="top"><div className="brand"><GinLogo height={30}/><span className="powered" data-testid="gin-powered">Powered by <b>Vinterest</b></span></div><button className={'icon-btn' + (GinAccount.signedIn() ? ' in' : '')} data-testid="gin-account-open" onClick={() => go('account')} aria-label={GinAccount.signedIn() ? 'Your account' : 'Sign in'}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.2-4 4-5.5 7.5-5.5s6.300 1.500 7.500 5.500" strokeLinecap="round"/></svg></button></header>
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

    <GinSection title="Your shelf" aside={<button className="link" onClick={() => go('shelf')}>Open</button>}>
      {shelf.length ? <div className="card" data-testid="gin-home-shelf">
        <p className="big-line">{shelf.length} bottle{shelf.length > 1 ? 's' : ''} · {new Set(shelf.map((g) => g.style)).size} style{new Set(shelf.map((g) => g.style)).size > 1 ? 's' : ''}</p>
        {gap ? <p className="muted">You could be missing <b style={{ color: gap.color }}>{gap.label.toLowerCase()}</b>{gapPick ? <> · try <button className="link inline" onClick={() => go('gin/' + gapPick.gin.id)}>{gapPick.gin.name}</button></> : ''}.</p> : <p className="muted">Your shelf covers every flavour well.</p>}
        <button className="btn ghost wide" data-testid="gin-home-open-shelf" onClick={() => go('shelf')}>See your shelf, bottle by bottle</button>
      </div> : <div className="card"><p className="muted">Nothing on your shelf yet. Scan the gins you have at home and Ginterest maps what you have and what you're missing.</p>
        <button className="btn primary" onClick={() => go('scan/label')}>Scan a gin</button></div>}
    </GinSection>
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
    <GinVinterest ui={ui}/>
    {GinReview.signedIn() && <button className="card link-card" onClick={() => go('review')}><div className="card-h">Review shared gins <span aria-hidden="true">›</span></div><p className="muted">What people's scans have added for everyone.</p></button>}
    <div className="pad-x"><button className="link danger" data-testid="gin-reset" onClick={wipe}>{sure ? 'Tap again to delete your shelf, ratings and progress for good' : GinAccount.signedIn() ? 'Delete everything of mine, here and in my account' : 'Delete everything on this device'}</button></div>
  </div>;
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
  return <button className="card link-card nudge" data-testid="gin-save-nudge" onClick={() => go('account')}><div className="card-h">Only on this phone <span aria-hidden="true">›</span></div><p className="muted">Sign in to save your shelf and ratings to your account.</p></button>;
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
