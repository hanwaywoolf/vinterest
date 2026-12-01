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
    {head('Your restaurant\'s wine, learned by the whole floor.','The staff app for restaurants on Vinterest Teams. Your manager gives you a code to join. Sign in with your email: we send you a 6-digit code, no password to remember.')}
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

/* Your account, for someone signed in on a live restaurant (TeamSync.live()): the person's face in the header opens it,
   where on a demo it switches person. Sign out, leave this restaurant, or delete the account for good, which Apple and
   Google require inside the app (docs/teams-store.md). Deleting goes through the Worker's /account/delete, the same as
   the consumer app's: the sign-in, their answers and progress at every restaurant, their own sales and any training
   plan written for them. What the restaurant owns (its list, menu, cards and sales totals) stays with it. */
function TeamAccount({pid,onGone}){ const T=useTheme(), cr=T.lift(C.cr);
  const me=TeamLearn.person(pid)||{name:'',role:'server'}, site=TeamSync.site()||{}, venue=(TeamData.get().venue||{}).name||site.name||'this restaurant';
  const [ask,setAsk]=React.useState(null), [busy,setBusy]=React.useState(false), [err,setErr]=React.useState('');
  // The only person left who can run it: leaving is refused by the server (team_keep_a_manager), and deleting leaves the
  // restaurant without anyone to run it until Vinterest adds a manager, so both say so first.
  const onlyManager=TeamLearn.canConsole(me)&&!TeamLearn.people().some(p=>p.id!==me.id&&TeamLearn.canConsole(p));
  const run=async f=>{ setBusy(true); setErr(''); try{ await f(); }catch(e){ setErr(e.code==='last_manager'?`You're the only person who can run ${venue}. Give someone else console access first, then leave.`:(e.message||'Something went wrong. Try again.')); } setBusy(false); };
  const line=(t,s)=><div style={{padding:'12px 0',borderTop:`1px solid ${T.line}`}}><div style={{fontSize:14,color:T.mid,fontFamily:C.P}}>{t}</div><div style={{fontSize:16,color:T.ink,fontFamily:C.P,marginTop:2}}>{s}</div></div>;
  const panel=(title,body,go,label)=><div data-testid={'team-account-'+ask} style={{marginTop:16,padding:'16px',border:`1px solid ${T.line}`,background:T.soft}}>
    <div style={{fontSize:17,fontWeight:600,color:T.ink,fontFamily:C.P}}>{title}</div>
    <div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.55,marginTop:8}}>{body}</div>
    {err&&<div role="alert" data-testid="team-account-error" style={{fontSize:14,color:cr,fontFamily:C.P,marginTop:10}}>{err}</div>}
    <div style={{display:'flex',gap:10,marginTop:14,flexWrap:'wrap'}}>
      <TeamBtn primary testid={'team-account-'+ask+'-go'} onClick={busy?undefined:go} disabled={busy}>{busy?'One moment…':label}</TeamBtn>
      <TeamBtn onClick={()=>{ setAsk(null); setErr(''); }}>Cancel</TeamBtn>
    </div></div>;
  return <div data-testid="team-account">
    {_tH(T,'Your account')}
    <div style={{marginTop:10}}>
      {line('Name',me.name)}
      {line('Restaurant',`${venue} · ${(TeamLearn.ROLES[me.role]||{}).label||me.role}`)}
      {line('Signed in as',Account.email()||'')}
    </div>
    {!ask&&<div style={{display:'flex',flexDirection:'column',alignItems:'flex-start',gap:12,marginTop:18}}>
      <TeamBtn testid="team-signout" onClick={()=>run(async()=>{ await Account.signOut(); TeamSync.detach(); onGone(); })}>Sign out</TeamBtn>
      <TeamBtn testid="team-leave" onClick={()=>setAsk('leave')}>Leave {venue}</TeamBtn>
      <TeamBtn testid="team-delete" onClick={()=>setAsk('delete')}>Delete my account</TeamBtn>
    </div>}
    <div style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:24,display:'flex',gap:16}}>
      <a data-testid="team-privacy" href="https://vinterest.team/privacy" target="_blank" rel="noopener" style={{color:T.mid}}>Privacy notice</a>
      <a data-testid="team-terms" href="https://vinterest.team/terms" target="_blank" rel="noopener" style={{color:T.mid}}>Terms of use</a>
    </div>
    {ask==='leave'&&panel(`Leave ${venue}?`,<>You come off the team and your training there is deleted: your answers, progress and anything Vinny coached you on. Your sign-in stays, so you can join another restaurant with its code.{onlyManager&&<><br/><br/>You're the only person who can run {venue}. Give someone else console access before you leave.</>}</>,
      ()=>run(async()=>{ await TeamSync.leave(); onGone(); }),'Leave')}
    {ask==='delete'&&panel('Delete your account?',<>This deletes your sign-in and everything that's yours at every restaurant you're on: your answers and progress, Vinny's coaching, your own sales and any training plan written for you. It can't be undone.<br/><br/>What belongs to the restaurant stays with it: the wine list, menu and staff cards, and its sales, no longer under your name.{onlyManager&&<><br/><br/>You're the only person who can run {venue}. Until Vinterest adds a new manager, nobody will be able to change its list or invite staff.</>}</>,
      ()=>run(async()=>{ const r=await Account.deleteAccount(); if(!r.ok) throw new Error(r.error); TeamSync.detach(); onGone(); }),'Delete my account')}
  </div>;
}
