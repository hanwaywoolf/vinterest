/* Ginterest's Learn tab (docs/ginterest.md "Learn"): the level and what to study next, courses with study cards and
   quizzes (GinLearn), and four interactive guides: the flavour wheel, the style picker, the botanical garden (a drawing
   of where each botanical grows) and tonics & mixers with their leading brands. */
function GinLearnTab({ go, back, sub, arg }) {
  if (sub === 'q') return <GinQuiz key={arg} id={arg} go={go} back={back}/>;
  if (sub === 'c') return <GinCourse id={arg} go={go} back={back}/>;
  if (sub === 'b' && GinBotanicals.get(arg)) return <div data-testid="gin-botanical"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header><div className="pad-x"><GinBotanicalCard b={GinBotanicals.get(arg)} go={go}/></div></div>;
  if (sub === 's') return <div data-testid="gin-style"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button><h1 className="page">Styles</h1></header><GinStylePicker go={go} start={decodeURIComponent(arg || '')}/></div>;
  const lv = GinLearn.level(), next = GinLearn.suggest();
  const guide = sub === 'guide';
  return <div data-testid="gin-learn">
    <header className="top"><h1 className="page">Learn</h1></header>
    {/* Two views: the courses and quizzes that earn a level, and the guide to look things up in. */}
    <div className="seg" role="tablist" aria-label="Learn"><button role="tab" data-testid="gin-learn-courses" aria-selected={!guide} className={guide ? '' : 'on'} onClick={() => go('learn', true)}>Courses</button><button role="tab" data-testid="gin-learn-guide" aria-selected={guide} className={guide ? 'on' : ''} onClick={() => go('learn/guide', true)}>Guide</button></div>
    {!guide && <><div className="cols"><div className="col">
    <div className="card level-card" data-testid="gin-level"><div className="level-row"><div><div className="card-h">Level {lv.at + 1} of {GinLearn.levels().length}</div><b className="level-name">{lv.name}</b></div>
      <div className="ring" style={{ '--p': GinLearn.overall() }} aria-label={`${GinLearn.overall()}% mastered`}><span>{GinLearn.overall()}%</span></div></div>
      <GinBar pct={lv.pct}/><p className="muted small">{lv.xp} XP{lv.next ? ` · ${lv.toNext} to ${lv.next}` : ' · the top level'}</p>
      <button className="btn primary wide" data-testid="gin-next-quiz" onClick={() => go('learn/q/' + next.id)}>Up next: {next.title}</button></div>

    <GinSection title="Courses" testid="gin-courses" lede="Study the cards, then take the quiz. Every right answer earns XP toward your level.">
      <div className="courses">{GinLearn.courses().map((c) => <div key={c.id} className="course" data-testid="gin-course">
        <div><b>{c.title}</b><span className="muted small">{c.blurb}</span></div>
        <GinBar pct={GinLearn.mastery(c.id)}/><span className="muted small">{GinLearn.mastery(c.id)}% · {c.questions.length} questions</span>
        <div className="course-btns"><button className="btn ghost sm" onClick={() => go('learn/c/' + c.id)}>Study</button><button className="btn primary sm" onClick={() => go('learn/q/' + c.id)}>Quiz</button></div></div>)}</div></GinSection>

    </div><div className="col">
    <GinSection title="Reads for you" testid="gin-reads"><div className="reads">{GinLearn.reads().map((r, i) => <button key={i} className="read" onClick={() => go('learn/c/' + r.course.id)}><span className="card-h">{r.why}</span><b>{r.lesson.title}</b><span className="muted small">{r.lesson.text}</span></button>)}</div></GinSection>
    </div></div></>}
    {guide && <><div className="cols"><div className="col">
    <GinSection title="The flavour wheel" testid="gin-wheel" lede="Every botanical sits beside the flavour it gives. Tap a flavour or a botanical."><GinWheel go={go}/></GinSection>
    </div><div className="col">
    <GinSection title="Styles" testid="gin-styles-picker"><GinStylePicker go={go}/></GinSection>
    <GinSection title="Tonic & mixers" testid="gin-tonics"><GinTonics go={go}/></GinSection>
    </div></div></>}
  </div>;
}

/* One lesson of a course: its number or, when it is about a flavour, that flavour's drawing and colour; what it says;
   and the gins it names, to tap (Carey, 26 Dec 2026: "these need to look better than just a numbered list"). The gins
   are a lesson's own `gins`, or the catalogue gins its words name. */
function GinLesson({ l, n, go }) {
  const ax = l.axis && GIN_AXES.find((a) => a.id === l.axis);
  const named = l.gins ? l.gins.map(GinCatalogue.get).filter(Boolean)
    : GinCatalogue.all().filter((g) => !g.custom && (l.text.includes(g.name) || (g.name.length > 9 && l.text.includes(g.name.replace(/ (London Dry|Gin|Dry Gin)$/, ''))))).slice(0, 4);
  return <div className={'card lesson' + (ax ? ' flavoured' : '')} style={ax ? { '--c': ax.color } : undefined} data-testid="gin-lesson">
    <span className="lesson-mark" aria-hidden="true">{ax ? <GinIcon id={ax.id} size={22} color={ax.color}/> : String(n).padStart(2, '0')}</span>
    <div className="lesson-body"><b>{l.title}</b>{l.tags && <span className="lesson-tags">{l.tags}</span>}<p>{l.text}</p>
      {named.length > 0 && <div className="lesson-gins">{named.map((g) => <button key={g.id} className="lesson-gin" onClick={() => go('gin/' + g.id)}><GinArt gin={g} size={0.13}/><span>{g.short || g.name}</span></button>)}</div>}</div>
  </div>;
}
function GinCourse({ id, go, back }) {
  const c = GinLearn.course(id);
  if (!c) return <div><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header><p className="pad muted">That course isn't here.</p></div>;
  return <div data-testid="gin-course-page"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header>
    <div className="pad-x"><div className="eyebrow">Study · {GinLearn.mastery(id)}% mastered</div><h1 className="d-name">{c.title}</h1><p className="lede">{c.blurb}</p></div>
    <div className="lessons">{c.lessons.map((l, i) => <GinLesson key={i} l={l} n={i + 1} go={go}/>)}</div>
    <div className="pad-x"><button className="btn primary wide" onClick={() => go('learn/q/' + id)}>Take the quiz</button></div></div>;
}

function GinQuiz({ id, go, back }) {
  const c = GinLearn.course(id);
  const [qs, setQs] = React.useState(() => GinLearn.round(id));
  const [i, setI] = React.useState(0), [pick, setPick] = React.useState(null), [res, setRes] = React.useState(null), [score, setScore] = React.useState({ right: 0, xp: 0 });
  const before = React.useRef(GinLearn.level());
  // Another round: new questions on this same screen. (It used to ask to open the address it was already on, which
  // does nothing, so the button looked dead.)
  const again = () => { before.current = GinLearn.level(); setQs(GinLearn.round(id)); setI(0); setPick(null); setRes(null); setScore({ right: 0, xp: 0 }); };
  if (!c) return <div><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header><p className="pad muted">That quiz isn't here.</p></div>;
  if (!qs.length) return <div data-testid="gin-quiz"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header>
    <div className="pad-x"><h1 className="d-name">{c.title}</h1><p className="lede">You've answered every question right. Mastered.</p><button className="btn ghost" onClick={() => go('learn')}>Back to Learn</button></div></div>;
  if (i >= qs.length) { const lv = GinLearn.level(), up = lv.at > before.current.at;
    return <div data-testid="gin-quiz-done"><header className="top"><button className="icon-btn" onClick={() => go('learn', true)} aria-label="Back">←</button></header>
      <div className="pad-x center"><div className="eyebrow">{c.title}</div><h1 className="d-name">{score.right} of {qs.length} right</h1><p className="lede">+{score.xp} XP</p>
        {up && <div className="card level-up" data-testid="gin-level-up"><div className="card-h">New level</div><b className="level-name">{lv.name}</b></div>}
        <div className="card level-card wide-card"><div className="level-row"><b className="level-name">{lv.name}</b><span className="muted small">{lv.xp} XP</span></div><GinBar pct={lv.pct}/></div>
        <div className="hero-ctas">{GinLearn.round(id).length > 0 && <button className="btn primary" data-testid="gin-quiz-again" onClick={again}>Another round</button>}<button className={'btn ' + (GinLearn.round(id).length ? 'ghost' : 'primary')} onClick={() => go('learn', true)}>Back to Learn</button></div>
        {!GinLearn.round(id).length && <p className="muted small" data-testid="gin-quiz-mastered">You've answered every question in this course right.</p>}</div></div>; }
  const q = qs[i];
  const choose = (k) => { if (res) return; setPick(k); const r = GinLearn.answer(q, k); setRes(r); setScore((s) => ({ right: s.right + (r.right ? 1 : 0), xp: s.xp + r.xp })); };
  return <div data-testid="gin-quiz"><header className="top"><button className="icon-btn" onClick={back} aria-label="Close">✕</button><span className="muted small">{c.title} · {i + 1} of {qs.length}</span></header>
    <div className="pad-x"><div className="quiz-progress"><GinBar pct={((i + (res ? 1 : 0)) / qs.length) * 100}/></div>
      <h2 className="quiz-q" data-testid="gin-quiz-q">{q.q}</h2>
      <div className="options">{q.shown.map((o, k) => <button key={k} data-testid="gin-option" className={'option' + (res ? (k === q.answer ? ' right' : k === pick ? ' wrong' : '') : '')} disabled={!!res} onClick={() => choose(k)}>{o}</button>)}</div>
      {res && <div className={'card feedback ' + (res.right ? 'ok' : 'no')} data-testid="gin-feedback"><b>{res.right ? `Right${res.xp ? ` · +${res.xp} XP` : ''}` : 'Not quite'}</b><p>{q.why}</p>
        <button className="btn primary wide" data-testid="gin-quiz-next" onClick={() => { setI(i + 1); setPick(null); setRes(null); }}>{i + 1 < qs.length ? 'Next question' : 'See how you did'}</button></div>}
    </div></div>;
}

/* The flavour wheel (docs/ginterest.md "The flavour wheel"): the ten flavours as the inner ring, and every botanical in
   the guide fanned out beside the flavour it gives. A tap on a flavour brings its slice forward and lists its
   botanicals and the gins that lead with it; a tap on a botanical opens its card and the gins that show it. The chips
   pick out a part of the plant (roots, seeds, peel…). It took the place of a separate wheel and a drawing of where
   botanicals grow (Carey, 26 Dec 2026). */
const GIN_BOT_SHORT = { juniper: 'Juniper', coriander: 'Coriander', angelica: 'Angelica', orris: 'Orris', liquorice: 'Liquorice', cassia: 'Cassia', cardamom: 'Cardamom', cubeb: 'Cubeb & pepper', 'citrus-peel': 'Citrus peel', yuzu: 'Yuzu', cucumber: 'Cucumber', rose: 'Rose', lavender: 'Lavender', chamomile: 'Elderflower', tea: 'Tea & sakura', herbs: 'Kitchen herbs', foraged: 'Heath herbs', conifer: 'Fir & bay', olive: 'Olive', seaweed: 'Seaweed', berries: 'Berries & sloe', malt: 'Malt wine', ginger: 'Ginger', 'warm-spice': 'Clove & anise', fennel: 'Fennel', 'lemon-herbs': 'Lemon herbs', 'stone-fruit': 'Stone fruit', orchard: 'Orchard fruit', rhubarb: 'Rhubarb', grape: 'Grape', blossom: 'Blossom', vanilla: 'Vanilla & honey', nuts: 'Almond', mint: 'Mint' };
const GIN_PARTS = [['all', 'All', null], ['root', 'Roots', /root/], ['seed', 'Seeds', /seed|pod|bud|nut|bean/], ['peel', 'Peel', /peel/], ['leaf', 'Leaves', /leaf|stalk|bark/], ['flower', 'Flowers', /flower|petal/], ['fruit', 'Fruit', /fruit|berry/]];
function GinWheel({ go }) {
  const [on, setOn] = React.useState('juniper'), [bot, setBot] = React.useState(null), [part, setPart] = React.useState('all');
  const S = 390, c = S / 2, r0 = 44, r1 = 96, r2 = 106;
  const groups = GIN_AXES.map((ax) => ({ ax, bots: GinBotanicals.all().filter((b) => b.axis === ax.id) }));
  // Ten equal slices, so every flavour's name fits and none looks more important; its botanicals share its arc.
  const w = groups.map(() => 1), total = w.length;
  const P = (r, t) => [c + r * Math.cos(t), c + r * Math.sin(t)];
  const arc = (ra, rb, a, b) => { const [x1, y1] = P(ra, a), [x2, y2] = P(ra, b), [x3, y3] = P(rb, b), [x4, y4] = P(rb, a); return `M${x1} ${y1} A${ra} ${ra} 0 0 1 ${x2} ${y2} L${x3} ${y3} A${rb} ${rb} 0 0 0 ${x4} ${y4}Z`; };
  const ax = GIN_AXES.find((a) => a.id === on), picked = bot && GinBotanicals.get(bot), re = (GIN_PARTS.find((x) => x[0] === part) || [])[2];
  const inPart = (b) => !re || re.test(b.part) || (part === 'root' && b.grows === 'root');
  const gins = GinCatalogue.all().filter((g) => !g.custom && (g.profile[on] || 0) >= 6).sort((a, b) => b.profile[on] - a.profile[on]).slice(0, 8);
  const pick = (id) => { setOn(id); setBot(null); }, key = (f) => (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } };
  let t = -Math.PI / 2 - (w[0] / total) * Math.PI;
  return <div className="wheel" data-testid="gin-wheel-body">
    <div className="chips" aria-label="Part of the plant">{GIN_PARTS.map(([id, label]) => <button key={id} className={'chip' + (part === id ? ' on' : '')} aria-pressed={part === id} data-testid={'gin-part-' + id} onClick={() => setPart(id)}>{label}</button>)}</div>
    <svg viewBox={`0 0 ${S} ${S}`} width="100%" style={{ maxWidth: 430 }} role="group" aria-label="Flavour wheel">
      {groups.map((g, gi) => { const span = (w[gi] / total) * 2 * Math.PI, a = t, b = t + span, mid = (a + b) / 2, sel = g.ax.id === on; t = b;
        const [lx, ly] = P((r0 + r1) / 2 + (sel ? 4 : 0), mid); let rot = (mid * 180) / Math.PI + 90; if (rot > 90 && rot < 270) rot += 180;
        return <g key={g.ax.id}>
          <g role="button" tabIndex={0} aria-pressed={sel} aria-label={g.ax.label} data-testid={'gin-wheel-' + g.ax.id} className="wedge" onClick={() => pick(g.ax.id)} onKeyDown={key(() => pick(g.ax.id))}>
            <path d={arc(r0 + 2, r1 + (sel ? 8 : 0), a + 0.012, b - 0.012)} fill={g.ax.color} fillOpacity={sel ? 1 : 0.3}/>
            <text x={lx} y={ly} transform={`rotate(${rot} ${lx} ${ly})`} textAnchor="middle" dominantBaseline="middle" fontSize="8" fontWeight="500" letterSpacing=".05em" fill={sel ? '#0a0f0e' : g.ax.color}>{g.ax.label.toUpperCase()}</text></g>
          {g.bots.map((bt, i) => { const ang = a + ((i + 0.5) / g.bots.length) * span, [x1, y1] = P(r2 + (sel ? 8 : 0), ang), [dx, dy] = P(r2 + 6 + (sel ? 8 : 0), ang), flip = Math.cos(ang) < 0, deg = (ang * 180) / Math.PI + (flip ? 180 : 0), me = bot === bt.id, dim = !inPart(bt);
            return <g key={bt.id} role="button" tabIndex={0} aria-label={bt.name} aria-pressed={me} data-testid={'gin-wheel-bot-' + bt.id} className="wheel-bot" opacity={dim ? 0.22 : 1} onClick={() => { setOn(g.ax.id); setBot(bt.id); }} onKeyDown={key(() => { setOn(g.ax.id); setBot(bt.id); })}>
              <circle cx={x1} cy={y1} r={me ? 3 : 1.9} fill={g.ax.color}/>
              <text x={dx} y={dy} transform={`rotate(${deg} ${dx} ${dy})`} textAnchor={flip ? 'end' : 'start'} dominantBaseline="middle" fontSize={sel ? 9.8 : 9} fontWeight={me ? 500 : 300} fill={me || sel ? '#EEF3EF' : g.ax.color}>{GIN_BOT_SHORT[bt.id] || bt.name}</text></g>; })}
        </g>; })}
      <circle cx={c} cy={c} r={r0 - 3} fill="#0f1614" stroke="rgba(238,243,239,.14)"/>
      <text x={c} y={c - 3} textAnchor="middle" fontSize="11" letterSpacing=".12em" fill={ax.color} className="wheel-centre">{ax.label.toUpperCase()}</text>
      <text x={c} y={c + 11} textAnchor="middle" fontSize="7.4" letterSpacing=".1em" fill="#8ea39a">{gins.length} GINS LEAD</text>
    </svg>
    {picked ? <GinBotanicalCard b={picked} go={go}/> : <>
      <div className="card wheel-panel" style={{ '--c': ax.color }} data-testid="gin-wheel-panel"><div className="wheel-panel-h" style={{ color: ax.color }}><GinIcon id={ax.id} size={14}/><span>{ax.label}</span></div>
        <p className="big-line">{ax.blurb}</p>
        <div className="tags">{groups.find((g) => g.ax.id === on).bots.map((b) => <button key={b.id} className="tag" style={{ '--c': ax.color }} onClick={() => setBot(b.id)}>{GIN_BOT_SHORT[b.id] || b.name}</button>)}</div></div>
      <div className="rows" data-testid="gin-wheel-gins">{gins.map((g) => <GinRow key={g.id} gin={g} why={`${ax.label} ${g.profile[on]}/10 · ${g.style}`} onClick={() => go('gin/' + g.id)}/>)}</div></>}
  </div>;
}

/* Styles: a row of cards to pick from; the one picked shows what it means and its gins. */
function GinStylePicker({ go, start }) {
  const names = Object.keys(GinGuide.styles), [on, setOn] = React.useState(names.includes(start) ? start : names[0]);
  const gins = GinCatalogue.all().filter((g) => g.style === on);
  return <div className="style-picker">
    <div className="picker" role="tablist" aria-label="Gin styles">{names.map((s) => <button key={s} role="tab" aria-selected={s === on} className={'pick' + (s === on ? ' on' : '')} onClick={() => setOn(s)}><b>{s}</b><span>{((n) => `${n} gin${n === 1 ? '' : 's'}`)(GinCatalogue.all().filter((g) => g.style === s).length)}</span></button>)}</div>
    <div className="card"><div className="card-h">{on}</div><p>{GinGuide.styles[on]}</p></div>
    <GinScroller>{gins.map((g) => <GinTile key={g.id} gin={g} go={go}/>)}</GinScroller>
  </div>;
}

function GinBotanicalCard({ b, go }) {
  const ax = GIN_AXES.find((a) => a.id === b.axis), gins = GinBotanicals.gins(b.id, GinCatalogue.all()).slice(0, 6);
  return <div className="card botanical" data-testid="gin-botanical-card">
    <div className="eyebrow" style={{ color: ax.color }}><GinIcon id={ax.id} size={14}/> {ax.label} · {GinGuide.grows[b.grows]} · the {b.part}</div>
    <h2 className="b-name">{b.name}</h2>
    <p>{b.how}</p><div className="card-h">Tastes like</div><p>{b.taste}</p><div className="card-h">Why it's in gin</div><p>{b.why}</p>
    {gins.length > 0 && <><div className="card-h">Gins that show it</div><div className="rows tight">{gins.map((g) => <GinRow key={g.id} gin={g} onClick={() => go('gin/' + g.id)}/>)}</div></>}
  </div>;
}

/* Tonic & mixers: each opens to what it is, its leading brands and how they differ, and the gins served with it. */
function GinTonics({ go }) {
  const [open, setOpen] = React.useState(null);
  return <div className="tonics">{Object.entries(GinGuide.tonics).map(([k, v]) => { const sel = open === k, gins = GinCatalogue.all().filter((g) => !g.custom && g.serve.tonic === k);
    return <div key={k} className={'tonic' + (sel ? ' open' : '')} data-testid="gin-tonic">
      <button className="tonic-head" aria-expanded={sel} onClick={() => setOpen(sel ? null : k)}><b>{k}</b><span className="muted small">{v.blurb}</span><span className="sweetness" aria-label={`Sweetness ${v.sweet} of 10`}>{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < Math.round(v.sweet / 2) ? 'on' : ''}/>)}</span></button>
      {sel && <div className="tonic-body" data-testid="gin-tonic-body">
        <div className="card-h">Leading choices</div>
        {(v.brands || []).map((x) => <div key={x.name} className="brand"><b>{x.name}</b><span>{x.notes}</span></div>)}
        {gins.length > 0 && <><div className="card-h">Perfect with</div><div className="tags">{gins.slice(0, 8).map((g) => <button key={g.id} className="tag" onClick={() => go('gin/' + g.id)}>{g.name}</button>)}</div></>}
        <button className="btn ghost sm" onClick={() => go('learn/q/mixers')}>Quiz: tonic pairings</button></div>}
    </div>; })}</div>;
}
