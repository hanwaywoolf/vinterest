// vinterest.agency: the console, the figures that count up, the form. The page is complete without this file.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, SPEED = Number(new URLSearchParams(location.search).get('speed')) || 1;
  const watch = (els, fn, opts) => { if (!('IntersectionObserver' in window)) { els.forEach((e) => fn(e)); return; } const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { fn(e.target); io.unobserve(e.target); } }), opts || { rootMargin: '0px 0px -8% 0px' }); els.forEach((e) => io.observe(e)); };

  // Blocks arrive as they're reached, the ones in a row one after another.
  const blocks = [...document.querySelectorAll('.head, .gap, .fitlist li, .book, .after, .pour, .cell, .versus, .why h2, .why .big, .qs details, .panel')];
  blocks.forEach((b) => { b.classList.add('reveal'); b.style.setProperty('--i', [...b.parentElement.children].indexOf(b) % 4); });
  watch(blocks, (b) => b.classList.add('in'));

  // A figure counts up to itself the first time it's seen.
  watch([...document.querySelectorAll('[data-count]')], (el) => {
    const to = Number(el.dataset.count); if (still || !to) return;
    const t0 = performance.now(), ms = 1100 / SPEED;
    const step = (t) => { const p = Math.min(1, (t - t0) / ms); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    el.textContent = '0'; requestAnimationFrame(step);
  });

  // A card's edge lights where the pointer is.
  document.querySelectorAll('.spot').forEach((c) => c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px'); }));

  // The hairline under the header fills as the page is read.
  const top = document.querySelector('.top');
  const read = () => top.style.setProperty('--read', Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)).toFixed(4));
  addEventListener('scroll', read, { passive: true }); read();

  // The console: the app's pages, one at a time, each scrolling inside the screen as it does in the app. Its tabs
  // are the app's own. It turns by itself while it's on screen until someone touches it.
  const con = document.querySelector('.console');
  let show = null;
  if (con) {
    const scenes = [...con.querySelectorAll('.scene')], tabs = [...con.querySelectorAll('.c-tabs button')], cap = con.querySelector('.c-cap'), screen = con.querySelector('.screen');
    tabs.forEach((t) => { const sc = scenes.find((x) => x.dataset.tab === t.dataset.tab), d = document.createElement('span'); d.textContent = sc.querySelector('figcaption').textContent; t.appendChild(d); });
    // Closed, the laptop gives its space to what the page showing is for.
    const details = con.querySelector('.c-details'), lid = con.querySelector('.c-lid');
    scenes.forEach((sc) => { const d = sc.querySelector('.detail'); d.dataset.tab = sc.dataset.tab; details.insertBefore(d, details.lastElementChild); });
    const shut = (v) => { con.classList.toggle('closed', v); screen.inert = v; lid.setAttribute('aria-pressed', v ? 'true' : 'false'); lid.querySelector('b').textContent = v ? 'Open the laptop' : 'Close the laptop'; lid.querySelector('span').textContent = v ? 'Back to the demo' : 'Read what this page is for'; if (v) { stop(); details.scrollTop = 0; } };
    const DWELL = 7000 / SPEED; let at = -1, timer = 0, auto = !still, seen = false;
    con.style.setProperty('--dwell', DWELL + 'ms');
    const play = () => { clearTimeout(timer); con.classList.remove('playing'); if (!(auto && seen)) return; void con.offsetWidth; con.classList.add('playing'); timer = setTimeout(() => go(at + 1), DWELL); };
    const stop = () => { auto = false; clearTimeout(timer); con.classList.remove('playing'); };
    const more = () => { const sc = scenes[at]; screen.classList.toggle('more', sc.scrollHeight > sc.clientHeight + 8); screen.classList.toggle('scrolled', sc.scrollTop > 24); };
    const go = (i, mark) => {
      i = (i + scenes.length) % scenes.length; at = i;
      const sc = scenes[i], img = sc.querySelector('img');
      scenes.forEach((s, k) => s.classList.toggle('on', k === i));
      tabs.forEach((t) => { const on = t.dataset.tab === sc.dataset.tab; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1; });
      cap.textContent = sc.querySelector('figcaption').textContent;
      [...details.querySelectorAll('.detail')].forEach((d) => d.classList.toggle('on', d.dataset.tab === sc.dataset.tab)); details.scrollTop = 0;
      // A link may ask for a place down the page: the picture's marks say how far down it starts.
      const y = mark ? (JSON.parse(img.dataset.marks || '{}')[mark] || 0) : 0, to = () => { sc.scrollTop = Math.max(0, y * sc.clientWidth / (img.getAttribute('width') / 2) - 16); more(); };
      to(); if (y && !img.complete) img.addEventListener('load', to, { once: true });
      if (!img.complete) img.addEventListener('load', more, { once: true });
      play();
    };
    show = (name, mark) => { stop(); shut(false); const i = scenes.findIndex((s) => s.dataset.testid === 'shot-' + name); if (i >= 0) go(i, mark); };
    tabs.forEach((t, n) => {
      t.addEventListener('click', () => { stop(); go(scenes.findIndex((s) => s.dataset.tab === t.dataset.tab)); });
      t.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return; e.preventDefault(); const k = tabs[(n + d + tabs.length) % tabs.length]; k.click(); k.focus(); });
    });
    con.querySelector('.prev').addEventListener('click', () => { stop(); go(at - 1); });
    con.querySelector('.next').addEventListener('click', () => { stop(); go(at + 1); });
    scenes.forEach((sc) => sc.addEventListener('scroll', () => { if (sc.scrollTop > 4) stop(); more(); }, { passive: true }));
    ['wheel', 'touchstart', 'pointerdown'].forEach((ev) => screen.addEventListener(ev, stop, { passive: true }));
    let x0 = null, y0 = 0;
    screen.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    screen.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) go(at + (dx < 0 ? 1 : -1)); }, { passive: true });
    con.querySelectorAll('[data-lid]').forEach((b) => b.addEventListener('click', () => shut(!con.classList.contains('closed'))));
    addEventListener('resize', more);
    watch([screen], (el) => el.classList.add('in'), { threshold: 0.12 });
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => { seen = es[0].isIntersecting; play(); }, { threshold: 0.4 }).observe(screen); else seen = true;
    go(0);
  }
  // A section's link opens the page it's talking about, at the place it means.
  document.querySelectorAll('[data-show]').forEach((b) => b.addEventListener('click', () => { if (!show) return; show(b.dataset.show, b.dataset.mark); const y = con.getBoundingClientRect().top + scrollY - 90; scrollTo({ top: y, behavior: still ? 'auto' : 'smooth' }); }));

  // A screen opens whole, at the size it was taken.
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
