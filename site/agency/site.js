// vinterest.agency: the form, and sections that arrive as they're reached. The page is complete without this file.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Blocks arrive as they're reached, the ones in a row one after another.
  const blocks = document.querySelectorAll('main h2, main .wrap > .lead, .split > div > .lead, .versus, .payoff, .docs li, .pipe, .moments li, .cell, .aside, .qs details, .panel, .seat');
  if ('IntersectionObserver' in window && !still) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    blocks.forEach((b) => { b.classList.add('reveal'); b.style.setProperty('--i', [...b.parentElement.children].indexOf(b) % 4); io.observe(b); });
  }

  // The hairline under the header fills as the page is read.
  const top = document.querySelector('.top');
  const read = () => top.style.setProperty('--read', Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)).toFixed(4));
  addEventListener('scroll', read, { passive: true }); read();

  // The six steps. The deck is a row that snaps, so a swipe or the keyboard already moves it; the tabs and arrows
  // move it too, and until someone touches it, it turns by itself while it's on screen, then rests on the last.
  const deck = document.getElementById('deck');
  if (deck) {
    const tabs = [...document.querySelectorAll('.tabs button')], rail = document.querySelector('.tabs'), arrows = [...document.querySelectorAll('.arrow')];
    const n = tabs.length, DWELL = 9000 / (Number(new URLSearchParams(location.search).get('speed')) || 1);
    let at = -1, timer = 0, auto = !still, seen = false;
    rail.style.setProperty('--dwell', DWELL + 'ms');
    const mark = (i) => {
      if (i === at) return; at = i;
      tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i ? 'true' : 'false'); t.tabIndex = k === i ? 0 : -1; });
      const t = tabs[i]; rail.scrollTo({ left: t.offsetLeft - rail.offsetLeft - 24, behavior: still ? 'auto' : 'smooth' });
      arrows.forEach((a) => { a.disabled = Number(a.dataset.dir) < 0 ? i === 0 : i === n - 1; });
      play();
    };
    const go = (i) => deck.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * deck.clientWidth, behavior: still ? 'auto' : 'smooth' });
    const play = () => { clearTimeout(timer); const on = auto && seen && at < n - 1; rail.classList.toggle('playing', on); if (on) timer = setTimeout(() => go(at + 1), DWELL); };
    const stop = () => { auto = false; clearTimeout(timer); rail.classList.remove('playing'); };
    let tick = 0;
    deck.addEventListener('scroll', () => { cancelAnimationFrame(tick); tick = requestAnimationFrame(() => mark(Math.round(deck.scrollLeft / deck.clientWidth))); }, { passive: true });
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => { stop(); go(i); });
      t.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); stop(); const k = Math.max(0, Math.min(n - 1, i + d)); go(k); tabs[k].focus({ preventScroll: true }); });
    });
    arrows.forEach((a) => a.addEventListener('click', () => { stop(); go(at + Number(a.dataset.dir)); }));
    deck.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d && e.target === deck) { e.preventDefault(); stop(); go(at + d); } });
    ['pointerdown', 'wheel', 'touchstart'].forEach((ev) => deck.addEventListener(ev, stop, { passive: true }));
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => { seen = es[0].isIntersecting; play(); }, { threshold: 0.45 }).observe(deck);
    mark(0);
  }

  // A picture opens whole, at the size it was taken.
  const zoom = document.getElementById('zoom');
  if (zoom && zoom.showModal) {
    const big = zoom.querySelector('img');
    document.querySelectorAll('.frame').forEach((f) => f.addEventListener('click', () => {
      const img = f.querySelector('img'); big.src = img.getAttribute('src'); big.alt = img.alt; big.style.width = img.getAttribute('width') / 2 + 'px'; big.width = img.getAttribute('width') / 2; big.height = img.getAttribute('height') / 2;
      zoom.showModal(); zoom.querySelector('.scroll').scrollTo(0, 0);
    }));
    zoom.querySelector('.close').addEventListener('click', () => zoom.close());
    zoom.addEventListener('click', (e) => { if (e.target === zoom) zoom.close(); });
  }

  // The form: checked here in words, then sent to the Worker's /api/talk, which checks it again.
  const form = document.getElementById('talk-form'), status = document.getElementById('talk-status');
  if (!form) return;
  const say = (text, kind) => { status.textContent = text; status.className = kind || ''; };
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries()), need = ['first_name', 'last_name', 'email', 'company', 'role', 'seats', 'market'];
    let first = null;
    need.forEach((k) => { const el = form.elements[k], bad = !String(data[k] || '').trim() || (k === 'email' && !EMAIL.test(data[k].trim())); el.classList.toggle('bad', bad); if (bad && !first) first = el; });
    if (first) { say(first.name === 'email' && String(data.email || '').trim() ? "That email address doesn't look right." : 'Please fill in the fields marked.', 'err'); first.focus(); return; }
    const button = form.querySelector('button'); button.disabled = true; say('Sending…');
    try {
      const res = await fetch(form.getAttribute('action'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || "That didn't send. Please try again, or email hello@vinterest.app.");
      form.reset(); say("Thanks. We'll reply within two working days.", 'ok');
    } catch (e) { say((e && e.message && !/fetch|network|json/i.test(e.message)) ? e.message : "That didn't send. Please try again, or email hello@vinterest.app.", 'err'); }
    finally { button.disabled = false; }
  });
})();
