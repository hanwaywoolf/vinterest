/* Vinterest Teams — the way in for a real team (docs/business.md "Teams as its own app").
   TeamWelcome is the first screen of the store app: join your team with the code your manager gave
   you, start a restaurant, or sign in to the one you're on. Every path signs in with the 6-digit code
   emailed to you (Account, as the consumer app does), then TeamSync puts this device on the
   restaurant. On the web it sits above the demo restaurants, which the store app never offers.
   UI only: TeamSync and Account do the work. */

// A restaurant's currency from its country, the ones the pilots are in; anything else asks.
const _TW_CURRENCY={GB:{code:'GBP',sym:'£'},IE:{code:'EUR',sym:'€'},CA:{code:'CAD',sym:'$'},US:{code:'USD',sym:'$'},AU:{code:'AUD',sym:'$'},NZ:{code:'NZD',sym:'$'},FR:{code:'EUR',sym:'€'},ES:{code:'EUR',sym:'€'},IT:{code:'EUR',sym:'€'},DE:{code:'EUR',sym:'€'},PT:{code:'EUR',sym:'€'},NL:{code:'EUR',sym:'€'}};
const _TW_COUNTRIES=[['GB','United Kingdom'],['IE','Ireland'],['CA','Canada'],['US','United States'],['AU','Australia'],['NZ','New Zealand'],['FR','France'],['ES','Spain'],['IT','Italy'],['DE','Germany'],['PT','Portugal'],['NL','Netherlands']];
const _twGuessCountry=()=>{ try{ const z=Intl.DateTimeFormat().resolvedOptions().timeZone||''; if(/London|Belfast/.test(z)) return 'GB'; if(/Dublin/.test(z)) return 'IE';
  if(/Toronto|Vancouver|Montreal|Halifax|Edmonton|Winnipeg|Regina|St_Johns/.test(z)) return 'CA'; if(/^America\//.test(z)) return 'US'; if(/^Australia\//.test(z)) return 'AU'; if(/Auckland/.test(z)) return 'NZ';
  if(/Paris/.test(z)) return 'FR'; if(/Madrid/.test(z)) return 'ES'; if(/Rome/.test(z)) return 'IT'; if(/Berlin/.test(z)) return 'DE'; if(/Lisbon/.test(z)) return 'PT'; if(/Amsterdam/.test(z)) return 'NL'; }catch(e){} return 'GB'; };

function TeamWelcome({onDone,demos}){ const T=useTheme(), cr=T.lift(C.cr);
  const signed=TeamSync.signedIn();
  const [step,setStep]=React.useState(signed?'mine':'start'), [intent,setIntent]=React.useState(null);
  const [email,setEmail]=React.useState(''), [code,setCode]=React.useState(''), [busy,setBusy]=React.useState(false), [err,setErr]=React.useState('');
  const [invite,setInvite]=React.useState(''), [name,setName]=React.useState(''), [venue,setVenue]=React.useState(''), [country,setCountry]=React.useState(_twGuessCountry());
  const [sites,setSites]=React.useState(null);
  const field={width:'100%',padding:'12px 14px',borderRadius:0,border:`1px solid ${T.line}`,background:T.soft,color:T.ink,fontFamily:C.P,fontSize:16,outline:'none',boxSizing:'border-box'};
  const run=async f=>{ setBusy(true); setErr(''); try{ await f(); }catch(e){ setErr(e.message||'Something went wrong. Try again.'); } setBusy(false); };
  // Signed in: the restaurants they're on. One opens straight away; none goes to what they came to do.
  const afterSignIn=async want=>{ const list=await TeamSync.sites(); setSites(list);
    if(want==='join') return setStep('join'); if(want==='create') return setStep('create');
    if(list.length===1){ await TeamSync.choose(list[0]); onDone(); return; }
    setStep(list.length?'pick':'none'); };
  React.useEffect(()=>{ if(step==='mine') run(()=>afterSignIn(null)); },[]);
  const head=(t,sub)=><>{_tH(T,t,sub)}</>;
  const back=to=><div role="button" onClick={()=>{ setErr(''); setStep(to); }} style={{fontSize:14,color:T.mid,fontFamily:C.P,cursor:'pointer',marginTop:14}}>← Back</div>;
  const error=err&&<div data-testid="tw-error" role="alert" style={{fontSize:14,color:T.lift(C.cr),fontFamily:C.P,marginTop:4}}>{err}</div>;
  const choice=(id,title,sub,on)=><div data-testid={id} role="button" onClick={on} style={{padding:'14px 16px',border:`1px solid ${T.line}`,background:T.soft,cursor:'pointer'}}>
    <div style={{fontSize:16,fontWeight:600,color:T.ink,fontFamily:C.P}}>{title}</div><div style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:2}}>{sub}</div></div>;
  let body;
  if(!Account.available()) body=null;
  else if(step==='start') body=<>
    {head('Your restaurant\'s wine, learnt by the whole floor.','Sign in with your email. We send you a 6-digit code: no password to remember.')}
    <div style={{display:'flex',flexDirection:'column',gap:10,marginTop:14}}>
      {choice('tw-join','Join my team','My manager gave me a code.',()=>{ setIntent('join'); setStep('email'); })}
      {choice('tw-create','Start a restaurant','Bring your wine list and menu, then invite your team.',()=>{ setIntent('create'); setStep('email'); })}
      {choice('tw-signin','I\'m already on a team','Sign in on this phone.',()=>{ setIntent(null); setStep('email'); })}
    </div></>;
  else if(step==='email') body=<>
    {head('Your email','We\'ll send a 6-digit code to sign you in.')}
    <div style={{display:'flex',flexDirection:'column',gap:10,marginTop:14}}>
      <input data-testid="tw-email" aria-label="Email" type="email" autoComplete="email" inputMode="email" placeholder="you@restaurant.com" value={email} onChange={e=>setEmail(e.target.value)} style={field}/>
      {error}
      <Btn primary full disabled={busy} onClick={()=>run(async()=>{ const r=await Account.requestCode(email); if(!r.ok) throw new Error(r.error); setStep('code'); })}>{busy?'Sending…':'Send my code'}</Btn>
    </div>{back('start')}</>;
  else if(step==='code') body=<>
    {head('Check your email',`Enter the 6-digit code we sent to ${email.trim()}.`)}
    <div style={{display:'flex',flexDirection:'column',gap:10,marginTop:14}}>
      <input data-testid="tw-code" aria-label="Code from the email" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))} style={{...field,letterSpacing:'0.3em',fontSize:20}}/>
      {error}
      <Btn primary full disabled={busy} onClick={()=>run(async()=>{ const r=await Account.verifyCode(email,code); if(!r.ok) throw new Error(r.error); await afterSignIn(intent); })}>{busy?'Checking…':'Sign in'}</Btn>
    </div>{back('email')}</>;
  else if(step==='join') body=<>
    {head('Join your team','Enter the code your manager gave you, and your name as the team knows you.')}
    <div style={{display:'flex',flexDirection:'column',gap:10,marginTop:14}}>
      <input data-testid="tw-invite" aria-label="Team code" autoCapitalize="characters" placeholder="Team code" value={invite} onChange={e=>setInvite(e.target.value.toUpperCase())} style={{...field,letterSpacing:'0.15em'}}/>
      <input data-testid="tw-name" aria-label="Your name" autoComplete="name" placeholder="Your name" value={name} onChange={e=>setName(e.target.value)} style={field}/>
      {error}
      <Btn primary full disabled={busy} onClick={()=>run(async()=>{ if(!name.trim()) throw new Error('Say your name first.'); await TeamSync.join(invite,name.trim()); onDone(); })}>{busy?'Joining…':'Join'}</Btn>
    </div>{back(sites&&sites.length?'pick':'none')}</>;
  else if(step==='create') body=<>
    {head('Start your restaurant','Next you\'ll upload your wine list and menu. Your team joins with a code you make once it\'s ready.')}
    <div style={{display:'flex',flexDirection:'column',gap:10,marginTop:14}}>
      <input data-testid="tw-venue" aria-label="Restaurant name" placeholder="Restaurant name" value={venue} onChange={e=>setVenue(e.target.value)} style={field}/>
      <input data-testid="tw-name" aria-label="Your name" autoComplete="name" placeholder="Your name" value={name} onChange={e=>setName(e.target.value)} style={field}/>
      <select data-testid="tw-country" aria-label="Country" value={country} onChange={e=>setCountry(e.target.value)} style={{...field,colorScheme:T.dark?'dark':'light'}}>
        {_TW_COUNTRIES.map(([c,n])=><option key={c} value={c}>{n}</option>)}</select>
      {error}
      <Btn primary full disabled={busy} onClick={()=>run(async()=>{ if(!venue.trim()||!name.trim()) throw new Error('Say the restaurant\'s name and yours.');
        const cur=_TW_CURRENCY[country]||{code:'GBP',sym:'£'};
        await TeamSync.createSite({name:venue.trim(),me:name.trim(),country,currency:cur.code});
        TeamData.setVenue({name:venue.trim(),currency:cur,created:Date.now()}); await TeamSync.syncNow(); onDone(); })}>{busy?'Starting…':'Start my restaurant'}</Btn>
    </div>{back(sites&&sites.length?'pick':'none')}</>;
  else if(step==='pick') body=<>
    {head('Your restaurants','Pick the one you\'re working at.')}
    <div style={{display:'flex',flexDirection:'column',gap:10,marginTop:14}}>
      {(sites||[]).map(s=><React.Fragment key={s.id}>{choice('tw-site',s.name,[TeamLearn.ROLES[s.role]&&TeamLearn.ROLES[s.role].label,s.city].filter(Boolean).join(' · '),()=>run(async()=>{ await TeamSync.choose(s); onDone(); }))}</React.Fragment>)}
      {choice('tw-join','Join another team','I have a code.',()=>setStep('join'))}
      {error}
    </div></>;
  else if(step==='none') body=<>
    {head('You\'re not on a team yet',`Signed in as ${Account.email()||'you'}.`)}
    <div style={{display:'flex',flexDirection:'column',gap:10,marginTop:14}}>
      {choice('tw-join','Join my team','My manager gave me a code.',()=>setStep('join'))}
      {choice('tw-create','Start a restaurant','Bring your wine list and menu, then invite your team.',()=>setStep('create'))}
      {error}
    </div>
    <div role="button" onClick={()=>{ Account.signOut&&Account.signOut(); setStep('start'); }} style={{fontSize:14,color:T.mid,fontFamily:C.P,cursor:'pointer',marginTop:14}}>Sign out</div></>;
  else body=<div style={{fontSize:14,color:T.mid,fontFamily:C.P}}>{err||'Opening your restaurant…'}</div>;
  return <div data-testid="team-welcome" style={{padding:'calc(env(safe-area-inset-top) + 28px) 20px 24px',maxWidth:520,margin:'0 auto'}}>
    <div style={{fontSize:14,fontWeight:700,color:cr,fontFamily:C.P,letterSpacing:'0.1em',textTransform:'uppercase',marginBottom:10}}>Vinterest Teams</div>
    {body}
    {demos&&step==='start'&&<div style={{marginTop:28}}>{demos}</div>}
  </div>;
}
