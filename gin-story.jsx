/* Ginterest's story on screen (gin-story.js has its facts; docs/ginterest.md "The story"). A dark stage that plays by
   itself, one scene at a time, with a row of bars at the top showing where it is: the bottle, how it tastes, what's in
   it, where it's from (the map closing in on its pin), how to serve it (the glass drawn with its garnish), and how it
   should suit this drinker. A tap moves on, a tap on the left third goes back, the pause button holds it, Skip ends
   it. With reduced motion each scene is shown finished and waits for a tap. Every picture is drawn here. */
function GinStoryScreen({ gin, onDone, onRate, doneLabel = 'Done' }) {
  const scenes = React.useMemo(() => GinStory.scenes(gin), [gin.id]);
  const still = React.useMemo(() => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches), []);
  const [i, setI] = React.useState(0), [paused, setPaused] = React.useState(false);
  const [stars, setStars] = React.useState(0), rate = (n) => { setStars(n); if (onRate) onRate(n); };
  const last = i >= scenes.length - 1, sc = scenes[Math.min(i, scenes.length - 1)];
  React.useEffect(() => { GinStory.markSeen(gin.id); }, [gin.id]);
  React.useEffect(() => {
    if (paused || still || last) return;
    const t = setTimeout(() => setI((n) => Math.min(n + 1, scenes.length - 1)), sc.ms);
    return () => clearTimeout(t);
  }, [i, paused, still, last]);
  const next = () => { if (last) onDone(); else setI(i + 1); }, prev = () => setI(Math.max(0, i - 1));
  React.useEffect(() => { const on = (e) => { if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev(); else if (e.key === 'Escape') onDone(); }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on); });
  const tap = (e) => { if (e.target.closest('button, a')) return; const r = e.currentTarget.getBoundingClientRect(); if (e.clientX - r.left < r.width * 0.3) prev(); else next(); };
  return <div className={'story' + (paused ? ' paused' : '') + (still ? ' still' : '')} data-testid="gin-story" data-scene={sc.k} style={{ '--tint': GinMatch.tint(gin) }} onClick={tap}>
    <div className="story-bars" aria-hidden="true">{scenes.map((s, n) => <i key={s.k} className={n < i ? 'done' : n === i ? 'now' : ''} style={n === i ? { '--ms': s.ms + 'ms' } : null}><b key={i + '-' + n}/></i>)}</div>
    <div className="story-top">
      <span className="story-name">{gin.name}</span>
      {!still && !last && <button className="story-btn" data-testid="gin-story-pause" aria-label={paused ? 'Play' : 'Pause'} aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? '▶' : '❙❙'}</button>}
      <button className="story-btn" data-testid="gin-story-skip" onClick={onDone}>{last ? 'Close' : 'Skip'}</button>
    </div>
    <div className="story-scene" key={sc.k} data-testid={'gin-story-' + sc.k} aria-live="polite">
      {sc.k === 'bottle' && <GinStoryBottle gin={gin}/>}
      {sc.k === 'flavour' && <GinStoryFlavour gin={gin} sc={sc}/>}
      {sc.k === 'botanicals' && <GinStoryBotanicals sc={sc}/>}
      {sc.k === 'place' && <GinStoryPlace gin={gin} sc={sc}/>}
      {sc.k === 'serve' && <GinStoryServe gin={gin} sc={sc}/>}
      {sc.k === 'you' && <GinStoryYou gin={gin} sc={sc}/>}
      {sc.k === 'rate' && <GinStoryRate gin={gin} stars={stars} onRate={rate}/>}
    </div>
    <div className="story-foot">{last ? <button className={'btn wide ' + (sc.k === 'rate' && !stars ? 'ghost' : 'primary')} data-testid="gin-story-done" onClick={onDone}>{sc.k === 'rate' ? (stars ? `Save my rating · ${ginStars(stars)}` : "I haven't tasted it yet") : doneLabel}</button> : <span className="muted small">Tap to go on</span>}</div>
  </div>;
}
const ginD = (s) => ({ animationDelay: s + 's' });

function GinStoryBottle({ gin }) {
  return <>
    <div className="st-bottle st-in"><GinArt gin={gin} size={0.95} fit/></div>
    <div className="eyebrow st-in" style={ginD(0.5)}>{[gin.distillery, gin.country].filter(Boolean).join(' · ')}</div>
    <h1 className="st-title st-in" style={ginD(0.7)}>{gin.name}</h1>
    <div className="meta st-in" style={ginD(1)}><span className="pill">{gin.style}</span>{gin.abv && <span className="pill">{gin.abv}% ABV</span>}</div>
  </>;
}

function GinStoryFlavour({ gin, sc }) {
  const y = sc.you, both = y && y.shared && y.shared.length ? y.shared.map((a) => a.label.toLowerCase()) : null;
  return <>
    <div className="eyebrow st-in">How it tastes</div>
    <h1 className="st-title st-in" style={ginD(0.2)}>Leads with <span className="lean">{sc.top.slice(0, 2).map((a, n) => <React.Fragment key={a.id}>{n > 0 && <span className="and">and</span>}<span className="lean-item" style={{ color: a.color }}><GinIcon id={a.id} size={26}/>{a.label}</span></React.Fragment>)}</span></h1>
    {/* The gin's chart first; then, for someone with a GinDNA, theirs is laid over it and the two are compared. */}
    <div className="st-radar st-zoomin" data-testid="gin-story-chart"><GinRadar profile={gin.profile} size={340}/>
      {sc.pal && <div className="st-over st-in" style={ginD(2.6)} data-testid="gin-story-mine"><GinRadar profile={gin.profile} compare={sc.pal} size={340}/></div>}</div>
    <div className="st-mini">{sc.top.map((a, n) => <span key={a.id} className="st-in" style={{ ...ginD(1.6 + n * 0.2), color: a.color }}><GinIcon id={a.id} size={14}/>{a.label} <b>{gin.profile[a.id]}</b></span>)}</div>
    {y && y.score != null && <div className="st-match st-in" style={ginD(3.1)} data-testid="gin-story-match">
      <span className="legend"><i className="l-main"/>this gin <i className="l-cmp"/>your GinDNA</span>
      <p><b>{y.score}% match.</b> {both ? `You both lean ${both.join(' and ')}.` : `It leads with ${sc.top.slice(0, 2).map((a) => a.label.toLowerCase()).join(' and ')}${y.score >= 65 ? ', close to the gins you rate highest.' : y.score >= 45 ? ', a step away from what you usually rate highest.' : ", which isn't where your ratings point."}`}</p></div>}
    {gin.note && !y && <p className="st-line st-in" style={ginD(2.2)}>{gin.note}</p>}
    <div className="meta st-in" style={ginD(2.5)}><span className="pill">{sc.sweet}</span></div>
  </>;
}

/* The last scene: the rating. It is what Ginterest learns from, so it is asked for here and not left further down a page. */
function GinStoryRate({ gin, stars, onRate }) {
  return <>
    <div className="st-bottle small st-in"><GinArt gin={gin} size={0.5} fit/></div>
    <div className="eyebrow st-in" style={ginD(0.2)}>Tasted it?</div>
    <h1 className="st-title st-in" style={ginD(0.4)}>Rate it</h1>
    <div className="st-rate st-in" style={ginD(0.7)} data-testid="gin-story-stars"><GinStars big value={stars} onRate={onRate} label={'Rate ' + gin.name}/></div>
    <p className="st-line st-in" style={ginD(1)}>{GinDNA.needed() ? `Your ratings are what Ginterest learns from: ${GinDNA.needed()} more and it can tell you what you like.` : 'Every rating sharpens your GinDNA and your matches.'}</p>
  </>;
}

function GinStoryBotanicals({ sc }) {
  return <>
    <div className="eyebrow st-in">What's in it</div>
    <h1 className="st-title st-in" style={ginD(0.2)}>The botanicals you'll notice</h1>
    <div className="st-bots">{sc.bots.map((x, n) => { const ax = GIN_AXES.find((a) => a.id === x.b.axis);
      return <div key={x.b.id} className="st-bot st-in" style={{ ...ginD(0.5 + n * 0.35), '--c': ax.color }}><GinIcon id={ax.id} size={22}/><div><b>{x.name}</b><span>{x.b.taste}</span><small>{GinGuide.grows[x.b.grows]} · the {x.b.part}</small></div></div>; })}</div>
  </>;
}

/* The world's land with the gin's home pinned; the picture closes in on the pin. */
function GinStoryPlace({ gin, sc }) {
  const M = GinStory.MAP, [x, y] = GinStory.project(sc.place.at[0], sc.place.at[1]), k = sc.place.exact ? 9 : 3.2; // a known town is closed in on; a country only is seen from further out
  // The picture is a taller window than the world's strip: it opens on the whole world across its middle, then closes
  // in until the pin is at its centre.
  const H = 400, y0 = (H - M.h) / 2, tx = Math.max(M.w - M.w * k, Math.min(0, M.w / 2 - x * k)), ty = H / 2 - y * k;
  return <>
    <div className="eyebrow st-in">Where it's from</div>
    <h1 className="st-title st-in" style={ginD(0.2)}>{sc.place.name}{sc.place.country ? <span className="st-sub">{sc.place.country}</span> : null}</h1>
    <div className="st-map st-in" style={ginD(0.4)} data-testid="gin-story-map">
      <svg viewBox={`0 0 ${M.w} ${H}`} width="100%" role="img" aria-label={`A map showing ${sc.place.name}`}>
        <g className="st-zoom" style={{ '--from': `translate(0px, ${y0}px)`, '--to': `translate(${tx}px, ${ty}px) scale(${k})` }}>
          <path d={M.land} className="st-land"/>
          <circle cx={x} cy={y} r={9 / k} className="st-pulse"/><circle cx={x} cy={y} r={3.2 / k} className="st-pin" data-testid="gin-story-pin"/>
        </g>
      </svg></div>
    {sc.place.line && <p className="st-line st-in" style={ginD(2.4)}>{sc.place.line}</p>}
  </>;
}

/* The glass, drawn with ice, rising bubbles and the garnish, beside the serve in words. */
function GinStoryGlass({ glass, garnish }) {
  const bowl = glass === 'copa' ? 'M34 26 C22 70 30 108 70 112 C110 108 118 70 106 26 Z' : glass === 'tall' ? 'M40 14 L46 150 L94 150 L100 14 Z' : 'M32 60 L40 138 L100 138 L108 60 Z';
  const liquidTop = glass === 'copa' ? 46 : glass === 'tall' ? 36 : 76, base = glass === 'copa' ? 112 : glass === 'tall' ? 150 : 138;
  const g = garnish, gx = 70, gy = liquidTop + 6;
  return <svg className="st-glass" viewBox="0 0 140 190" width="150" role="img" aria-label="The glass">
    <defs><clipPath id="st-bowl"><path d={bowl}/></clipPath></defs>
    <g clipPath="url(#st-bowl)">
      <rect x="0" y={liquidTop} width="140" height={base - liquidTop} fill="rgba(200,235,240,.20)" className="st-fill"/>
      <rect x="48" y={liquidTop + 14} width="20" height="20" fill="rgba(255,255,255,.22)" transform={`rotate(-12 58 ${liquidTop + 24})`}/><rect x="72" y={liquidTop + 26} width="22" height="22" fill="rgba(255,255,255,.16)" transform={`rotate(14 83 ${liquidTop + 37})`}/>
      {[0, 1, 2, 3, 4].map((n) => <circle key={n} cx={46 + n * 12} cy={base - 8} r={1.6 + (n % 2)} className="st-bubble" style={ginD(n * 0.45)}/>)}
      {g.kind === 'cucumber' && [0, 1, 2].map((n) => <g key={n}><circle cx={gx - 16 + n * 15} cy={gy + 8 + n * 5} r="9" fill={g.color}/><circle cx={gx - 16 + n * 15} cy={gy + 8 + n * 5} r="5.5" fill="#d9f2c4"/></g>)}
      {g.kind === 'berries' && [0, 1, 2, 3].map((n) => <circle key={n} cx={gx - 18 + n * 12} cy={gy + 10 + (n % 2) * 9} r="5" fill={g.color}/>)}
      {g.kind === 'sticks' && [0, 1, 2].map((n) => <rect key={n} x={gx - 14 + n * 12} y={gy - 4} width="4" height="46" fill={g.color} transform={`rotate(${-8 + n * 8} ${gx} ${gy + 20})`}/>)}
      {g.kind === 'slice' && <path d={`M${gx - 16} ${gy + 4} a16 16 0 0 0 32 0 Z`} fill={g.color}/>}
      {g.kind === 'olive' && <><ellipse cx={gx} cy={gy + 16} rx="8" ry="10" fill={g.color}/><circle cx={gx} cy={gy + 12} r="2.5" fill="#c0392b"/></>}
    </g>
    {g.kind === 'citrus' && <g transform={`translate(${glass === 'tall' ? 96 : 104} ${liquidTop - 14})`}><circle r="15" fill={g.color}/><circle r="11" fill="rgba(255,255,255,.35)"/><path d="M0 -11V11M-11 0H11M-8 -8L8 8M8 -8L-8 8" stroke={g.color} strokeWidth="1.6"/></g>}
    {g.kind === 'twist' && <path d={`M${gx + 6} ${liquidTop - 16} c14 6 -8 14 8 22 c12 6 -6 12 4 20`} fill="none" stroke={g.color} strokeWidth="5" strokeLinecap="round"/>}
    {g.kind === 'sprig' && <g stroke={g.color} strokeWidth="2.2" strokeLinecap="round" fill="none"><path d={`M${gx + 14} ${liquidTop + 40} L${gx + 26} ${liquidTop - 22}`}/>{[0, 1, 2, 3, 4].map((n) => <path key={n} d={`M${gx + 16 + n * 2.2} ${liquidTop + 28 - n * 11} l-9 -6 M${gx + 16 + n * 2.2} ${liquidTop + 28 - n * 11} l9 -4`}/>)}</g>}
    <path d={bowl} fill="none" stroke="rgba(238,243,239,.75)" strokeWidth="2.2" strokeLinejoin="round"/>
    {glass === 'copa' && <><path d="M70 112 V168" stroke="rgba(238,243,239,.75)" strokeWidth="2.2"/><path d="M44 170 H96" stroke="rgba(238,243,239,.75)" strokeWidth="2.6" strokeLinecap="round"/></>}
  </svg>;
}
function GinStoryServe({ gin, sc }) {
  const s = gin.serve;
  return <>
    <div className="eyebrow st-in">How to serve it</div>
    <h1 className="st-title st-in" style={ginD(0.2)}>The perfect serve</h1>
    <div className="st-serve">
      <div className="st-in" style={ginD(0.5)}><GinStoryGlass glass={sc.glass} garnish={sc.garnish}/></div>
      <div className="st-serve-facts">{[['Garnish', s.garnish], ['Mixer', ginMixer(s.tonic)], ['Glass', s.glass], ['Ratio', s.ratio]].map(([l, v], n) => <div key={l} className="st-in" style={ginD(0.9 + n * 0.3)}><span>{l}</span><b>{v}</b></div>)}</div>
    </div>
    {sc.tonic && <p className="st-line st-in" style={ginD(2.3)}>{sc.tonic.blurb}</p>}
  </>;
}

function GinStoryYou({ gin, sc }) {
  const y = sc.you;
  // No palate yet: the ring is there, empty and dashed, with a question mark where the figure will be. Never a made-up score.
  if (y.need) return <>
    <div className="eyebrow st-in">Your match</div>
    <div className="st-ring st-in" style={ginD(0.2)} data-testid="gin-story-nomatch"><svg viewBox="0 0 160 160" width="170" role="img" aria-label="Your match isn't known yet">
      <circle cx="80" cy="80" r="64" fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="10" strokeDasharray="6 9" className="st-spin"/>
      <text x="80" y="80" textAnchor="middle" className="st-ring-n">?</text><text x="80" y="102" textAnchor="middle" className="st-ring-l">match</text></svg></div>
    <h1 className="st-title st-in" style={ginD(0.6)}>Rate {y.need} more gin{y.need > 1 ? 's' : ''} to see how well this suits you</h1>
    <div className="dots st-in" style={ginD(0.9)}>{Array.from({ length: GinDNA.MIN_RATED }, (_, n) => <i key={n} className={n < GinDNA.ratedCount() ? 'on' : ''}/>)}</div>
    <p className="st-line st-in" style={ginD(1.2)}>Every gin then gets a match out of 100 here, with why: the flavours you like in it, and the favourite of yours it's closest to.</p>
    <p className="st-line st-in" style={ginD(1.5)}>Tasted this one? Give it stars and it counts.</p>
  </>;
  const R = 64, C2 = 2 * Math.PI * R;
  return <>
    <div className="eyebrow st-in">For you</div>
    <div className="st-ring st-in" style={ginD(0.2)}><svg viewBox="0 0 160 160" width="170" role="img" aria-label={`${y.score}% palate match`}>
      <circle cx="80" cy="80" r={R} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="10"/>
      <circle cx="80" cy="80" r={R} fill="none" stroke="var(--lime)" strokeWidth="10" strokeDasharray={C2} strokeDashoffset={C2 * (1 - y.score / 100)} transform="rotate(-90 80 80)" className="st-sweep" style={{ '--from': C2 }}/>
      <text x="80" y="78" textAnchor="middle" className="st-ring-n" data-testid="gin-story-score">{y.score}%</text><text x="80" y="100" textAnchor="middle" className="st-ring-l">match</text></svg></div>
    <h1 className="st-title st-in" style={ginD(0.9)}>{y.word}</h1>
    {y.shared.length > 0 && <p className="st-line st-in" style={ginD(1.3)}>It has the {y.shared.map((a) => a.label.toLowerCase()).join(' and ')} you like.</p>}
    {y.like && <p className="st-line st-in" style={ginD(1.6)}>If you liked {y.like.name}, this is close.</p>}
  </>;
}
