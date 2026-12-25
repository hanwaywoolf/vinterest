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
    {!guide && <>
    <div className="card level-card" data-testid="gin-level"><div className="level-row"><div><div className="card-h">Level {lv.at + 1} of {GinLearn.levels().length}</div><b className="level-name">{lv.name}</b></div>
      <div className="ring" style={{ '--p': GinLearn.overall() }} aria-label={`${GinLearn.overall()}% mastered`}><span>{GinLearn.overall()}%</span></div></div>
      <GinBar pct={lv.pct}/><p className="muted small">{lv.xp} XP{lv.next ? ` · ${lv.toNext} to ${lv.next}` : ' · the top level'}</p>
      <button className="btn primary wide" data-testid="gin-next-quiz" onClick={() => go('learn/q/' + next.id)}>Up next: {next.title}</button></div>

    <GinSection title="Courses" testid="gin-courses" lede="Study the cards, then take the quiz. Every right answer earns XP toward your level.">
      <div className="courses">{GinLearn.courses().map((c) => <div key={c.id} className="course" data-testid="gin-course">
        <div><b>{c.title}</b><span className="muted small">{c.blurb}</span></div>
        <GinBar pct={GinLearn.mastery(c.id)}/><span className="muted small">{GinLearn.mastery(c.id)}% · {c.questions.length} questions</span>
        <div className="course-btns"><button className="btn ghost sm" onClick={() => go('learn/c/' + c.id)}>Study</button><button className="btn primary sm" onClick={() => go('learn/q/' + c.id)}>Quiz</button></div></div>)}</div></GinSection>

    <GinSection title="Reads for you" testid="gin-reads"><div className="reads">{GinLearn.reads().map((r, i) => <button key={i} className="read" onClick={() => go('learn/c/' + r.course.id)}><span className="card-h">{r.why}</span><b>{r.lesson.title}</b><span className="muted small">{r.lesson.text}</span></button>)}</div></GinSection>
    </>}
    {guide && <>
    <GinSection title="The flavour wheel" testid="gin-wheel" lede="Tap a flavour to see the gins that lead with it."><GinWheel go={go}/></GinSection>
    <GinSection title="Styles" testid="gin-styles-picker"><GinStylePicker go={go}/></GinSection>
    <GinSection title="Where botanicals grow" testid="gin-garden" lede="Tap a plant to see what it gives a gin."><GinGarden go={go}/></GinSection>
    <GinSection title="Tonic & mixers" testid="gin-tonics"><GinTonics go={go}/></GinSection>
    </>}
  </div>;
}

function GinCourse({ id, go, back }) {
  const c = GinLearn.course(id);
  if (!c) return <div><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header><p className="pad muted">That course isn't here.</p></div>;
  return <div data-testid="gin-course-page"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header>
    <div className="pad-x"><div className="eyebrow">Study · {GinLearn.mastery(id)}% mastered</div><h1 className="d-name">{c.title}</h1><p className="lede">{c.blurb}</p></div>
    <div className="lessons">{c.lessons.map((l, i) => <div key={i} className="card lesson"><span className="n">{i + 1}</span><b>{l.title}</b><p>{l.text}</p></div>)}</div>
    <div className="pad-x"><button className="btn primary wide" onClick={() => go('learn/q/' + id)}>Take the quiz</button></div></div>;
}

function GinQuiz({ id, go, back }) {
  const c = GinLearn.course(id);
  const [qs] = React.useState(() => GinLearn.round(id));
  const [i, setI] = React.useState(0), [pick, setPick] = React.useState(null), [res, setRes] = React.useState(null), [score, setScore] = React.useState({ right: 0, xp: 0 });
  const before = React.useRef(GinLearn.level());
  if (!c) return <div><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header><p className="pad muted">That quiz isn't here.</p></div>;
  if (!qs.length) return <div data-testid="gin-quiz"><header className="top"><button className="icon-btn" onClick={back} aria-label="Back">←</button></header>
    <div className="pad-x"><h1 className="d-name">{c.title}</h1><p className="lede">You've answered every question right. Mastered.</p><button className="btn ghost" onClick={() => go('learn')}>Back to Learn</button></div></div>;
  if (i >= qs.length) { const lv = GinLearn.level(), up = lv.at > before.current.at;
    return <div data-testid="gin-quiz-done"><header className="top"><button className="icon-btn" onClick={() => go('learn', true)} aria-label="Back">←</button></header>
      <div className="pad-x center"><div className="eyebrow">{c.title}</div><h1 className="d-name">{score.right} of {qs.length} right</h1><p className="lede">+{score.xp} XP</p>
        {up && <div className="card level-up" data-testid="gin-level-up"><div className="card-h">New level</div><b className="level-name">{lv.name}</b></div>}
        <div className="card level-card wide-card"><div className="level-row"><b className="level-name">{lv.name}</b><span className="muted small">{lv.xp} XP</span></div><GinBar pct={lv.pct}/></div>
        <div className="hero-ctas"><button className="btn primary" onClick={() => go('learn/q/' + id, true)}>Another round</button><button className="btn ghost" onClick={() => go('learn', true)}>Back to Learn</button></div></div></div>; }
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

/* The flavour wheel: eight segments, each with its drawing; the one picked comes forward and its leading gins list below. */
function GinWheel({ go }) {
  const [on, setOn] = React.useState('juniper');
  const S = 300, c = S / 2, R = 132, r = 62, n = GIN_AXES.length;
  const arc = (i, out) => { const a0 = (i / n) * 2 * Math.PI - Math.PI / 2 - Math.PI / n, a1 = a0 + (2 * Math.PI) / n, Ro = R + out;
    const p = (rad, a) => `${c + rad * Math.cos(a)} ${c + rad * Math.sin(a)}`;
    return `M${p(r, a0)} L${p(Ro, a0)} A${Ro} ${Ro} 0 0 1 ${p(Ro, a1)} L${p(r, a1)} A${r} ${r} 0 0 0 ${p(r, a0)}Z`; };
  const ax = GIN_AXES.find((a) => a.id === on);
  const gins = GinCatalogue.all().filter((g) => !g.custom && (g.profile[on] || 0) >= 6).sort((a, b) => b.profile[on] - a.profile[on]).slice(0, 8);
  return <div className="wheel">
    <svg viewBox={`0 0 ${S} ${S}`} width="100%" style={{ maxWidth: 320 }} role="group" aria-label="Flavour wheel">
      {GIN_AXES.map((a, i) => { const mid = (i / n) * 2 * Math.PI - Math.PI / 2, lx = c + ((R + r) / 2) * Math.cos(mid), ly = c + ((R + r) / 2) * Math.sin(mid), sel = a.id === on;
        return <g key={a.id} role="button" tabIndex={0} aria-pressed={sel} aria-label={a.label} data-testid={'gin-wheel-' + a.id} className="wedge" onClick={() => setOn(a.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setOn(a.id); }}>
          <path d={arc(i, sel ? 8 : 0)} fill={a.color} fillOpacity={sel ? 0.9 : 0.22} stroke="#0a0f0e" strokeWidth="2"/>
          <g transform={`translate(${lx - 11} ${ly - 18})`}><GinIcon id={a.id} size={22} color={sel ? '#0a0f0e' : a.color}/></g>
          <text x={lx} y={ly + 16} textAnchor="middle" fontSize="10" fill={sel ? '#0a0f0e' : a.color}>{a.label}</text></g>; })}
      <circle cx={c} cy={c} r={r - 6} fill="#111816"/>
      <text x={c} y={c - 2} textAnchor="middle" fontSize="15" fill={ax.color} className="wheel-centre">{ax.label}</text>
      <text x={c} y={c + 16} textAnchor="middle" fontSize="9" fill="#8ea39a">{gins.length} gins lead with it</text>
    </svg>
    <p className="muted small center-text">{ax.blurb}</p>
    <div className="rows" data-testid="gin-wheel-gins">{gins.map((g) => <GinRow key={g.id} gin={g} why={`${ax.label} ${g.profile[on]}/10 · ${g.style}`} onClick={() => go('gin/' + g.id)}/>)}</div>
  </div>;
}

/* Styles: a row of cards to pick from; the one picked shows what it means and its gins. */
function GinStylePicker({ go, start }) {
  const names = Object.keys(GinGuide.styles), [on, setOn] = React.useState(names.includes(start) ? start : names[0]);
  const gins = GinCatalogue.all().filter((g) => g.style === on);
  return <div className="style-picker">
    <div className="picker" role="tablist" aria-label="Gin styles">{names.map((s) => <button key={s} role="tab" aria-selected={s === on} className={'pick' + (s === on ? ' on' : '')} onClick={() => setOn(s)}><b>{s}</b><span>{GinCatalogue.all().filter((g) => g.style === s).length} gins</span></button>)}</div>
    <div className="card"><div className="card-h">{on}</div><p>{GinGuide.styles[on]}</p></div>
    <GinScroller>{gins.map((g) => <GinTile key={g.id} gin={g} go={go}/>)}</GinScroller>
  </div>;
}

/* Where botanicals grow: one drawing (trees, shrubs, a vine, herbs and flowers above the soil line, roots below it, the
   sea to one side), each plant tappable. */
const GIN_GARDEN = [
  // [botanical id, x, y of the label, the drawing]
  ['citrus-peel', 46, 36, <g><rect x="40" y="70" width="10" height="70" fill="#6b4a2e"/><circle cx="45" cy="58" r="34" fill="#2f5d3a"/><circle cx="30" cy="52" r="6" fill="#ffc857"/><circle cx="56" cy="44" r="6" fill="#ff9f43"/><circle cx="52" cy="70" r="6" fill="#ffc857"/><circle cx="34" cy="74" r="5" fill="#ff9f43"/></g>],
  ['yuzu', 86, 74, <g><circle cx="20" cy="40" r="4.5" fill="#e9f26b"/></g>],
  ['cassia', 30, 128, <g><path d="M41 100h8M41 112h8M41 124h8" stroke="#a87a4f" strokeWidth="2"/></g>],
  ['olive', 108, 70, <g><rect x="104" y="100" width="8" height="40" fill="#7a6a55"/><ellipse cx="108" cy="92" rx="26" ry="18" fill="#8aa67a"/><ellipse cx="98" cy="92" rx="3" ry="4.5" fill="#3d4a2a"/><ellipse cx="116" cy="88" rx="3" ry="4.5" fill="#3d4a2a"/><ellipse cx="110" cy="100" rx="3" ry="4.5" fill="#3d4a2a"/></g>],
  ['conifer', 160, 34, <g><path d="M160 42l-24 58h48z M160 62l-28 62h56z" fill="#24503a"/><rect x="156" y="124" width="8" height="16" fill="#6b4a2e"/></g>],
  ['juniper', 214, 92, <g><path d="M188 140c2-22 10-34 26-38 16 4 24 16 26 38z" fill="#2e5a4b"/><path d="M196 124l-6-4M206 112l-4-6M222 112l4-6M232 124l6-4" stroke="#7fd6a2" strokeWidth="1.5"/><circle cx="204" cy="124" r="3.5" fill="#5866c9"/><circle cx="216" cy="116" r="3.5" fill="#5866c9"/><circle cx="226" cy="128" r="3.5" fill="#5866c9"/><circle cx="212" cy="132" r="3" fill="#3d4aa0"/></g>],
  ['berries', 262, 98, <g><circle cx="262" cy="126" r="18" fill="#2f5d3a"/><circle cx="254" cy="120" r="3" fill="#6b1a3a"/><circle cx="268" cy="118" r="3" fill="#e8677f"/><circle cx="262" cy="132" r="3" fill="#6b1a3a"/><circle cx="272" cy="130" r="3" fill="#e8677f"/></g>],
  ['cubeb', 296, 52, <g><path d="M296 60v80" stroke="#8a6a4a" strokeWidth="3"/><path d="M296 70c-10 6-10 14 0 20 10 6 10 14 0 20 -10 6-10 14 0 20" stroke="#4f8a55" strokeWidth="3" fill="none"/><circle cx="288" cy="78" r="2.5" fill="#3a2a1a"/><circle cx="305" cy="98" r="2.5" fill="#3a2a1a"/><circle cx="288" cy="118" r="2.5" fill="#3a2a1a"/></g>],
  ['tea', 72, 150, <g><ellipse cx="80" cy="134" rx="14" ry="8" fill="#3f7a46"/><circle cx="74" cy="130" r="2" fill="#f4a6c6"/></g>],
  ['coriander', 128, 128, <g><path d="M128 140v-14M128 126l-6-6M128 126l6-6M128 126v-7" stroke="#7fd6a2" strokeWidth="1.4"/><circle cx="122" cy="119" r="2.4" fill="#e6d8a8"/><circle cx="134" cy="119" r="2.4" fill="#e6d8a8"/><circle cx="128" cy="117" r="2.4" fill="#e6d8a8"/></g>],
  ['cardamom', 146, 146, <g><path d="M140 140c4-6 10-6 14 0" stroke="#4f8a55" strokeWidth="3" fill="none"/><ellipse cx="146" cy="137" rx="3" ry="4.5" fill="#9fbf6a"/></g>],
  ['herbs', 180, 120, <g><path d="M176 140v-14M180 140v-18M184 140v-12" stroke="#5f9a5a" strokeWidth="2"/><path d="M176 128l-4-2M180 124l4-2M184 130l4-2M180 132l-4-2" stroke="#7fd6a2" strokeWidth="2"/></g>],
  ['foraged', 174, 154, <g><path d="M166 140c2-6 6-8 8-8s6 2 8 8" fill="#7a5a8a"/></g>],
  ['rose', 236, 150, <g><path d="M236 140v-10" stroke="#4f8a55" strokeWidth="2"/><circle cx="236" cy="128" r="5" fill="#f4a6c6"/><circle cx="236" cy="128" r="2" fill="#d96a96"/></g>],
  ['lavender', 252, 154, <g><path d="M250 140v-14M256 140v-12" stroke="#4f8a55" strokeWidth="1.5"/><path d="M250 126v-8M256 128v-8" stroke="#a78bfa" strokeWidth="3.5" strokeLinecap="round"/></g>],
  ['chamomile', 220, 158, <g><circle cx="222" cy="136" r="4" fill="#fff"/><circle cx="222" cy="136" r="1.6" fill="#ffc857"/><circle cx="214" cy="138" r="3" fill="#fff"/><circle cx="214" cy="138" r="1.2" fill="#ffc857"/></g>],
  ['cucumber', 270, 150, <g><path d="M258 140c6-4 20-4 26 0" stroke="#4f8a55" strokeWidth="2" fill="none"/><ellipse cx="276" cy="137" rx="9" ry="3" fill="#5c9a4a"/></g>],
  ['malt', 16, 112, <g><path d="M12 140v-22M18 140v-26M24 140v-20" stroke="#c9a06e" strokeWidth="1.5"/><path d="M12 118l-2-6 2-4 2 4zM18 114l-2-6 2-4 2 4zM24 120l-2-6 2-4 2 4z" fill="#e0b870"/></g>],
  ['angelica', 120, 196, <g><path d="M128 140c0 14-4 26-10 40M128 150l10 14M124 164l-8 8" stroke="#d9c7a0" strokeWidth="3" fill="none" strokeLinecap="round"/></g>],
  ['orris', 246, 190, <g><path d="M236 150c6 0 10 4 16 4s10 4 14 2" stroke="#b8a37a" strokeWidth="6" fill="none" strokeLinecap="round"/><path d="M244 156l-3 12M258 158l2 10" stroke="#d9c7a0" strokeWidth="1.5"/></g>],
  ['liquorice', 184, 206, <g><path d="M180 142c2 20-4 40 6 58M186 160c8 10 4 20 12 28" stroke="#8a6a4a" strokeWidth="2.5" fill="none" strokeLinecap="round"/></g>],
  ['seaweed', 338, 130, <g><path d="M334 220c-6-20 6-30 0-50s6-28 2-40M346 220c4-16-6-26 0-42s-4-24 0-34" stroke="#6ec8d9" strokeWidth="4" fill="none" strokeLinecap="round"/></g>],
];
function GinGarden({ go }) {
  const [on, setOn] = React.useState(null), b = on && GinBotanicals.get(on);
  return <div className="garden">
    <svg viewBox="0 0 360 236" width="100%" role="group" aria-label="Where botanicals grow">
      <rect width="360" height="140" fill="#0f1a18"/><rect y="140" width="360" height="96" fill="#2a1d14"/>
      <rect x="320" y="120" width="40" height="116" fill="#123a44"/><path d="M320 122c6-3 14-3 20 0s14 3 20 0" stroke="#6ec8d9" strokeWidth="1.5" fill="none"/>
      <path d="M0 140h320" stroke="#5c3920" strokeWidth="2"/><text x="6" y="232" fontSize="8" fill="#8a6a4a" letterSpacing="1">UNDERGROUND</text><text x="326" y="232" fontSize="8" fill="#6ec8d9" letterSpacing="1">SEA</text>
      {GIN_GARDEN.map(([id, lx, ly, draw]) => { const bot = GinBotanicals.get(id); if (!bot) return null; const sel = on === id;
        return <g key={id} role="button" tabIndex={0} aria-label={bot.name} aria-pressed={sel} data-testid={'gin-garden-' + id} className={'plant' + (sel ? ' on' : '') + (on && !sel ? ' dim' : '')} onClick={() => setOn(sel ? null : id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setOn(sel ? null : id); }}>
          {draw}<circle cx={lx} cy={ly} r="13" fill="transparent"/><circle cx={lx} cy={ly} r="3" className="pin"/></g>; })}
    </svg>
    <div className="garden-groups">{Object.entries(GinGuide.grows).map(([k, label]) => <div key={k} className="grow"><span className="card-h">{label}</span>
      <div className="tags">{GinBotanicals.all().filter((x) => x.grows === k).map((x) => <button key={x.id} className={'tag' + (on === x.id ? ' on' : '')} style={{ '--c': GIN_AXES.find((a) => a.id === x.axis).color }} onClick={() => setOn(x.id)}>{x.name}</button>)}</div></div>)}</div>
    {b && <GinBotanicalCard b={b} go={go}/>}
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
