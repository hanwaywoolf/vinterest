/* Ginterest's Learn (docs/ginterest.md "Learn"): study cards and quizzes so a drinker can become an expert on all things
   gin, with a level that rises as they learn. No Claude call. The courses are fixed, checked text (data/gin-learn.json);
   a seventh, Perfect serves, is built from the catalogue: which garnish and which mixer each well-known gin is served
   with. A question's first option is the right one and options are shuffled when shown. Right first time earns
   XP_FIRST, right later XP_LATER; the level is the XP against the levels' thresholds. Progress is GinShelf.learn(). */
const GinLearn = (() => {
  const DATA = _loadJSON('data/gin-learn.json'), XP_FIRST = 10, XP_LATER = 4, ROUND = 5;

  /* Perfect serves from the catalogue's own serves: for gins with a distinctive garnish, which garnish and which mixer.
     Wrong options are other gins' garnishes and other mixers, never one that would also be right. */
  function serveCourse() {
    const gins = GinCatalogue.all().filter((g) => !g.custom && !g.shared), qs = [];
    const garnishes = [...new Set(gins.map((g) => g.serve.garnish))], tonics = Object.keys(GinGuide.tonics).filter((t) => t !== 'Half & half');
    // Wrong options never share a telling word with the right one ("Red grapefruit wedge" isn't wrong for "Pink grapefruit slice").
    const words = (t) => new Set(String(t).toLowerCase().match(/[a-z]{5,}/g) || []);
    const pick = (pool, not, n, seed) => { const w = words(not); return pool.filter((x) => x !== not && ![...words(x)].some((v) => w.has(v))).sort((a, b) => ((a.length * 7 + seed) % 11) - ((b.length * 7 + seed) % 11)).slice(0, n); };
    gins.forEach((g, i) => {
      if (/wedge|peel|twist|wheel|slice/i.test(g.serve.garnish) && !/cucumber|grapefruit|apple|pear|strawberr|blueberr|ginger|rosemary|blackberr/i.test(g.serve.garnish)) return; // too generic to ask
      qs.push({ id: 'sv-g-' + g.id, q: `Which garnish is ${g.name}'s perfect serve?`, options: [g.serve.garnish, ...pick(garnishes, g.serve.garnish, 3, i)], why: `${g.name} is served with ${g.serve.garnish.toLowerCase()} and ${g.serve.tonic.toLowerCase()}${/tonic|none|soda|ale/i.test(g.serve.tonic) ? '' : ' tonic'}.`, gin: g.id });
      if (!['Indian', 'Light'].includes(g.serve.tonic)) qs.push({ id: 'sv-t-' + g.id, q: `Which mixer suits ${g.name} best?`, options: [g.serve.tonic, ...pick(tonics, g.serve.tonic, 3, i + 3)], why: GinGuide.tonics[g.serve.tonic].blurb, gin: g.id });
    });
    return { id: 'serves', title: 'Perfect serves', blurb: 'The garnish and mixer that suit each gin.', lessons: [
      { title: 'Echo the gin', text: 'A perfect serve repeats something already in the gin: the garnish picks out a botanical, the mixer matches its weight.' },
      { title: 'Read the serve', text: "Every gin in Ginterest shows its perfect serve: garnish, mixer, glass and ratio. Learn a few by heart and you can order with confidence anywhere." }], questions: qs };
  }
  let courses = null;
  const all = () => (courses = courses || [...DATA.courses, serveCourse()]);
  const shuffle = (a) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

  const L = {
    XP_FIRST, XP_LATER, ROUND,
    courses: all,
    course: (id) => all().find((c) => c.id === id) || null,
    levels: () => DATA.levels,
    xp: () => GinShelf.learn().xp,
    /* {name, at (index), xp, next (name), toNext, pct to the next}. */
    level() {
      const xp = L.xp(), lv = DATA.levels; let i = 0; while (i + 1 < lv.length && xp >= lv[i + 1].xp) i++;
      const next = lv[i + 1], pct = next ? Math.round(((xp - lv[i].xp) / (next.xp - lv[i].xp)) * 100) : 100;
      return { name: lv[i].name, at: i, xp, next: next ? next.name : null, toNext: next ? next.xp - xp : 0, pct };
    },
    /* A course's mastery: share of its questions answered right, 0-100. */
    mastery(id) { const c = L.course(id); if (!c || !c.questions.length) return 0; const q = GinShelf.learn().q; return Math.round((c.questions.filter((x) => q[x.id] && q[x.id].right).length / c.questions.length) * 100); },
    overall() { const cs = all(); return Math.round(cs.reduce((s, c) => s + L.mastery(c.id), 0) / cs.length); },
    /* A round of up to ROUND questions: missed ones first, then new ones; never one already right. Options shuffled,
       with `answer` the index of the right one. */
    round(id) {
      const c = L.course(id), q = GinShelf.learn().q; if (!c) return [];
      const missed = c.questions.filter((x) => q[x.id] && !q[x.id].right), fresh = shuffle(c.questions.filter((x) => !q[x.id]));
      return [...missed, ...fresh].slice(0, ROUND).map((x) => { const opts = shuffle(x.options); return { ...x, shown: opts, answer: opts.indexOf(x.options[0]) }; });
    },
    /* Marks an answer: {right, xp}. */
    answer(question, chosen) {
      const right = chosen === question.answer, had = GinShelf.learn().q[question.id];
      const xp = right ? (had ? (had.right ? 0 : XP_LATER) : XP_FIRST) : 0;
      GinShelf.answered(question.id, right, xp);
      return { right, xp };
    },
    /* The course to suggest next: the least mastered of those started, else the first not started, else the weakest. */
    suggest() {
      const cs = all().map((c) => ({ c, m: L.mastery(c.id), started: c.questions.some((x) => GinShelf.learn().q[x.id]) }));
      return (cs.filter((x) => x.started && x.m < 100).sort((a, b) => a.m - b.m)[0] || cs.find((x) => !x.started) || cs.sort((a, b) => a.m - b.m)[0]).c;
    },
    /* Reads picked for them: a lesson for their strongest flavour, their favourite botanical and their favourite style,
       else a starter set. {course, lesson, why}. */
    reads() {
      const pal = GinDNA.palate(), out = [], f = L.course('flavours'), o = L.course('botanicals'), s = L.course('styles');
      if (pal) { const top = GinDNA.portrait(pal)[0].axis.label; const les = f.lessons.find((x) => x.title.includes(top)) || f.lessons[0]; out.push({ course: f, lesson: les, why: `You lean ${top.toLowerCase()}` }); }
      const bot = GinDNA.botanicals(1)[0]; if (bot) out.push({ course: o, lesson: o.lessons.find((x) => x.text.toLowerCase().includes(bot.botanical.name.toLowerCase().split(' ')[0])) || o.lessons[4], why: `${bot.botanical.name} is in ${bot.n} of your favourites` });
      const st = GinDNA.styles()[0]; if (st) out.push({ course: s, lesson: s.lessons.find((x) => x.text.includes(st.style) || x.title.includes(st.style)) || s.lessons[0], why: `Your best-rated style is ${st.style}` });
      if (!out.length) out.push({ course: L.course('basics'), lesson: L.course('basics').lessons[0], why: 'Start here' }, { course: f, lesson: f.lessons[0], why: 'How Ginterest reads a gin' });
      return out;
    },
  };
  return L;
})();
