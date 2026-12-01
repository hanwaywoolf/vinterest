/* Vinterest Teams — the way in for a real team (docs/business.md "Teams as its own app").
   TeamWelcome is the first screen of the store app: join your team with the code your manager gave
   you, or sign in to the one you're on. Both sign in with the 6-digit code emailed to you (Account,
   as the consumer app does), then TeamSync puts this device on the restaurant. Nobody starts a
   restaurant here (Carey, 30 Nov 2026): a restaurant exists once it's a customer, and its manager
   joins with the code Vinterest sends them (scripts/team-provision.mjs). The Larkspur, the one demo
   anyone is offered, sits under it.
   UI only: TeamSync and Account do the work. */

function TeamWelcome({onDone,demos}){ const T=useTheme(), cr=T.lift(C.cr);
  const signed=TeamSync.signedIn();
  const [step,setStep]=React.useState(signed?'mine':'start'), [intent,setIntent]=React.useState(null);
  const [email,setEmail]=React.useState(''), [code,setCode]=React.useState(''), [busy,setBusy]=React.useState(false), [err,setErr]=React.useState('');
  const [invite,setInvite]=React.useState(''), [name,setName]=React.useState('');
  const [sites,setSites]=React.useState(null);
  const field={width:'100%',padding:'12px 14px',borderRadius:0,border:`1px solid ${T.line}`,background:T.soft,color:T.ink,fontFamily:C.P,fontSize:16,outline:'none',boxSizing:'border-box'};
  const run=async f=>{ setBusy(true); setErr(''); try{ await f(); }catch(e){ setErr(e.message||'Something went wrong. Try again.'); } setBusy(false); };
  // Signed in: the restaurants they're on. One opens straight away; none goes to what they came to do.
  const afterSignIn=async want=>{ const list=await TeamSync.sites(); setSites(list);
    if(want==='join') return setStep('join');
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
    {head('Your restaurant\'s wine, learnt by the whole floor.','Your manager gives you a code to join. Sign in with your email: we send you a 6-digit code, no password to remember.')}
    <div style={{display:'flex',flexDirection:'column',gap:10,marginTop:14}}>
      {choice('tw-join','Join my team','My manager gave me a code.',()=>{ setIntent('join'); setStep('email'); })}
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
      <input data-testid="tw-invite" aria-label="Team code" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="6-digit team code" value={invite} onChange={e=>setInvite(e.target.value.replace(/\D/g,''))} style={{...field,letterSpacing:'0.3em',fontSize:20}}/>
      <input data-testid="tw-name" aria-label="Your name" autoComplete="name" placeholder="Your name" value={name} onChange={e=>setName(e.target.value)} style={field}/>
      {error}
      <Btn primary full disabled={busy} onClick={()=>run(async()=>{ if(!name.trim()) throw new Error('Say your name first.'); await TeamSync.join(invite,name.trim()); onDone(); })}>{busy?'Joining…':'Join'}</Btn>
    </div>{back(sites&&sites.length?'pick':'none')}</>;
  else if(step==='pick') body=<>
    {head('Your restaurants','Pick the one you\'re working at.')}
    <div style={{display:'flex',flexDirection:'column',gap:10,marginTop:14}}>
      {(sites||[]).map(s=><React.Fragment key={s.id}>{choice('tw-site',s.name,[TeamLearn.ROLES[s.role]&&TeamLearn.ROLES[s.role].label,s.city].filter(Boolean).join(' · '),()=>run(async()=>{ await TeamSync.choose(s); onDone(); }))}</React.Fragment>)}
      {choice('tw-join','Join another team','I have a code.',()=>setStep('join'))}
      {error}
    </div></>;
  else if(step==='none') body=<>
    {head('You\'re not on a team yet',`Signed in as ${Account.email()||'you'}. Your manager adds you with a code: ask them for one.`)}
    <div style={{display:'flex',flexDirection:'column',gap:10,marginTop:14}}>
      {choice('tw-join','Join my team','My manager gave me a code.',()=>setStep('join'))}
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
