// vinterest.agency: the form, and sections that arrive as they're reached. The page is complete without this file.
(() => {
  // Sections arrive as they're reached.
  const blocks = document.querySelectorAll('main section > h2, main section > .lead, .tiles, .step, .cols, .faq details, form, .shot.wide');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    blocks.forEach((b) => { b.classList.add('reveal'); io.observe(b); });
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
