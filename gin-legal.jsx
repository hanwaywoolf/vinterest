/* Ginterest's age check, privacy policy and terms (docs/ginterest-store.md "Before the stores"). The policy says what
   the app does, in the order a drinker meets it; keep it true when the app changes. Who runs Ginterest and how to reach
   them come from data/gin-guide.json `legal`. */
function GinAgeGate({ onYes, go }) {
  const [no, setNo] = React.useState(false), [where, setWhere] = React.useState(() => GinCountry.code() || GinCountry.guess());
  const age = GinCountry.age(where), yes = () => { GinCountry.set(where); onYes(); };
  const places = [...GinCountry.markets().map((m) => [m.code, m.name, GinCountry.age(m.code)]), ['OTHER', 'Somewhere else', null]];
  // On a phone this is one column with a menu of countries. On a tablet (gin.css, 720px and up) it is a panel in the
  // middle of the screen with the countries as tiles, beside a shelf of bottles when the tablet is on its side.
  return <div className="age" data-testid="gin-age">
    <div className="age-art" aria-hidden="true"><GinShelfBoard gins={['gin-mare', 'tanqueray', 'sipsmith-sloe', 'bombay-sapphire', 'roku'].map(GinCatalogue.get).filter(Boolean)} size={0.62}/><p>Scan, rate and match your gin.</p></div>
    <div className="age-panel">
    <GinLogo height={34}/>
    {no ? <><h1>Come back when you are.</h1><p className="muted">Ginterest is about gin, and is only for people of legal drinking age.</p>
        <button className="link" onClick={() => setNo(false)}>I tapped the wrong one</button></>
      : <><h1>Where are you,<br/><em>and are you old enough?</em></h1>
        <label className="muted small" htmlFor="gin-country">Your country. It sets the legal age and the shops Ginterest shows you.</label>
        <select id="gin-country" data-testid="gin-country" value={where} onChange={(e) => setWhere(e.target.value)}>{GinCountry.markets().map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}<option value="OTHER">Somewhere else</option></select>
        <div className="age-places" role="radiogroup" aria-label="Your country">{places.map(([code, name, legal]) => <button key={code} role="radio" aria-checked={where === code} className={'age-place' + (where === code ? ' on' : '')} data-testid={'gin-country-' + code} onClick={() => setWhere(code)}><b>{name}</b><span>{legal ? legal + ' and over' : 'Your local age'}</span></button>)}</div>
        <p className="age-q" data-testid="gin-age-q">{age ? `Are you ${age} or over?` : 'Are you of legal drinking age where you live?'}</p>
        <div className="actions col"><button className="btn primary wide" data-testid="gin-age-yes" onClick={yes}>Yes, I am</button><button className="btn ghost wide" data-testid="gin-age-no" onClick={() => setNo(true)}>No</button></div></>}
    <p className="muted small">Please drink responsibly. <button className="link inline" onClick={() => go('privacy')}>Privacy</button> · <button className="link inline" onClick={() => go('terms')}>Terms</button></p>
    </div>
  </div>;
}

function GinLegal({ kind, back }) {
  const L = GinGuide.legal || {}, who = L.operator || 'the makers of Ginterest', mail = L.email;
  const reach = mail ? <>Write to <a className="link inline" href={'mailto:' + mail}>{mail}</a>.</> : <>Use the contact details on Ginterest's page in the App Store or Google Play.</>;
  return <div data-testid={'gin-' + kind} className="legal"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button><h1 className="page">{kind === 'privacy' ? 'Privacy' : 'Terms'}</h1><span style={{ width: 40 }}/></header>
    <div className="card pad-card">{kind === 'privacy' ? <>
      <p className="muted small">Last updated {L.updated}. Ginterest is run by {who}.</p>
      <h2>What Ginterest keeps</h2>
      <p><b>On your phone.</b> Your shelf, ratings, notes, wishlist and quiz progress are kept on your device. Nothing leaves it unless you scan, search or sign in.</p>
      <p><b>Photos you scan.</b> A photo of a label, shelf or bar menu is sent to our server and on to Anthropic, whose Claude model reads it. We don't keep the photo you send to be read, and Anthropic handles it under its terms for business customers. If you add a bottle from a label scan to your shelf, a small copy of its photo may be saved with it on your phone, and in your account if you're signed in. It goes when you remove the bottle or delete your account.</p>
      <p><b>Barcodes.</b> A barcode Ginterest doesn't know is looked up in Open Food Facts, a public product database. Only the number is sent.</p>
      <p><b>The shared catalogue.</b> When a scan reads a gin clearly, or you keep a gin a scan found, that gin's details (its name, flavours, serve and bottle) join a catalogue everyone sees. Nothing about you is in it. If you are signed in when you confirm a gin, we record your email beside it so we can check what was added.</p>
      <p><b>Counting scans.</b> We count your scans each month to apply the free and paid limits. The count is tied to your account if you're signed in, otherwise to a random id made on your device, and to a scrambled form of your network address. No photo or gin is kept with it.</p>
      <p><b>Your account, if you make one.</b> Signing in is optional and takes only your email. Your shelf, ratings and progress are then saved with our database provider, Supabase, so they follow you to a new phone.</p>
      <p><b>Purchases.</b> Lifetime access is bought through Apple or Google. They handle your payment; we never see your card. A service called RevenueCat tells us that the purchase was made.</p>
      <p><b>Shop links.</b> Links to shops may earn us a commission. The shop sees that you came from Ginterest and handles your visit under its own policy.</p>
      <h2>What we don't do</h2>
      <p>No advertising, no selling of your data, no tracking across other apps. Your country is the one you choose when you start; we don't work it out from your location or your address. The camera is used only when you scan.</p>
      <h2>Deleting it</h2>
      <p>Account, then "Delete my account", deletes your account, your email and everything saved with it, on your device and on our servers, and unties your scan counts and any gin you confirmed from you. Vinterest uses the same account, so anything saved there with that email is deleted too. If you never signed in, "Delete everything on this device" removes it all from your phone.</p>
      <h2>Questions</h2><p>{reach}</p></>
    : <>
      <p className="muted small">Last updated {L.updated}. Ginterest is run by {who}.</p>
      <h2>Who it's for</h2><p>Ginterest is for adults of legal drinking age where they live. Please drink responsibly, and never drink and drive.</p>
      <h2>What it tells you</h2><p>Flavour profiles, matches, serves and where a gin is from are our best reading, often made by an AI model from a photo. They can be wrong. Check a label yourself for alcohol content, ingredients and allergens: Ginterest is not a source for those.</p>
      <h2>Lifetime access</h2><p>One payment through the App Store or Google Play lifts the free limits for as long as Ginterest is offered. It includes a fair-use number of scans each month, shown before you buy. Refunds are handled by the store you bought from.</p>
      <h2>Shop links and prices</h2><p>Ginterest may earn a commission when you buy through a shop link. Prices and stock are the shop's.</p>
      <h2>What you add</h2><p>Gins your scans add to the shared catalogue can be seen, corrected or removed by us.</p>
      <h2>Changes</h2><p>We may change the app and these terms; the date above says when. {reach}</p></>}
    </div></div>;
}
