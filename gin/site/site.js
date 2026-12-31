/* ginterest.app's page (docs/ginterest.md "The website"). The phones are the real app: each one near the screen gets a
   frame holding /gin/ in its demo (?demo=…), which keeps to memory and never calls the server. The picture under it
   shows until the app has drawn, and stays for anyone whose browser won't run it. Frames far off the screen are taken
   out again, so a long scroll never holds more than two or three copies of the app. */
(function () {
  var phones = [].slice.call(document.querySelectorAll('.phone.live')), APP_W = 390, APP_H = 844;
  function size(p) { var w = p.clientWidth - 18; p.style.setProperty('--k', (w / APP_W).toFixed(4)); }
  function start(p) {
    if (p._f) return;
    var f = document.createElement('iframe');
    f.src = p.getAttribute('data-src'); f.title = 'Ginterest, live'; f.width = APP_W; f.height = APP_H; f.setAttribute('loading', 'eager');
    f.addEventListener('load', function () { setTimeout(function () { p.classList.add('on'); tour(p); }, 900); });
    p.appendChild(f); p._f = f; size(p);
    // The hero plays a scan's story by itself; left alone, it starts again.
    var loop = Number(p.getAttribute('data-loop')) || 0;
    if (loop) { p._touched = false; p.addEventListener('pointerdown', function () { p._touched = true; }, { once: true });
      p._t = setInterval(function () { if (!p._touched && p._f && document.visibilityState === 'visible') { p._f.src = 'about:blank'; var src = p.getAttribute('data-src'); setTimeout(function () { if (p._f) p._f.src = src; }, 60); } }, loop * 1000); }
  }
  /* A tour: the phone shows itself off while it is on screen and nobody is touching it. "scroll" reads slowly down the
     screen and back, so what is below the first screenful is seen too; "wheel" turns the flavour wheel, slice by slice,
     then opens a botanical. A touch inside the phone hands it over to the visitor for good. */
  var TOURS = {
    scroll: function (w, alive) {
      var dir = 1, wait = 0, last = 0;
      (function step(t) { if (!alive()) return; var d = w.document, max = d.documentElement.scrollHeight - w.innerHeight;
        var dt = last ? Math.min(t - last, 60) : 0; // a slow frame moves it one frame's worth, never a jump
        if (max > 40 && dt) { if (wait > 0) wait -= dt; else { var y = w.scrollY + dir * dt * 0.055; if (y >= max) { y = max; dir = -3; wait = 1800; } else if (y <= 0) { y = 0; dir = 1; wait = 2200; } w.scrollTo(0, y); } }
        last = t; w.requestAnimationFrame(step); })(0);
    },
    wheel: function (w, alive) {
      var seq = ['floral', 'berry', 'spice', 'green', 'savoury', 'citrus'], i = 0, d = w.document;
      var find = function (id) { return d.querySelector('[data-testid="' + id + '"]'); }, click = function (el) { if (el) el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
      var see = function (el, block) { if (el) el.scrollIntoView({ behavior: 'smooth', block: block || 'center' }); };
      (function turn() { if (!alive()) return; var sec = find('gin-wheel'); if (!sec) return void w.setTimeout(turn, 400);
        if (i === 0) see(sec, 'start');
        if (i < seq.length) { click(find('gin-wheel-' + seq[i++])); return void w.setTimeout(turn, 2300); }
        // Then one botanical, opened, and its card read; and round again.
        click(find('gin-wheel-bot-rose')); w.setTimeout(function () { if (alive()) see(find('gin-botanical-card'), 'start'); }, 700);
        i = 0; w.setTimeout(turn, 6500); })();
    },
  };
  function tour(p) {
    var name = p.getAttribute('data-tour'), f = p._f; if (!name || !f || p._touring || p._touched) return;
    // On a slow phone the app may not have drawn yet: look again shortly, for a while.
    var w; try { w = f.contentWindow; if (!w.document.querySelector('[data-testid=gin-root]')) { p._tries = (p._tries || 0) + 1; if (p._tries < 40) setTimeout(function () { tour(p); }, 500); return; } } catch (e) { return; }
    p._tries = 0;
    p._touring = true;
    w.document.addEventListener('pointerdown', function () { p._touched = true; }, { once: true, capture: true });
    w.document.addEventListener('wheel', function () { p._touched = true; }, { once: true, capture: true, passive: true });
    TOURS[name](w, function () { return p._f === f && p._seen && !p._touched && document.visibilityState === 'visible' ? true : (p._touring = false, false); });
  }
  function stop(p) { if (!p._f) return; clearInterval(p._t); p.removeChild(p._f); p._f = null; p._touring = false; p.classList.remove('on'); }
  var live = 'IntersectionObserver' in window && !/[?&]still\b/.test(location.search);
  if (live) {
    var near = new IntersectionObserver(function (xs) { xs.forEach(function (x) { if (x.isIntersecting) start(x.target); else stop(x.target); }); }, { rootMargin: '60% 0px 60% 0px' });
    // A tour runs only while most of its phone is on screen.
    var seen = new IntersectionObserver(function (xs) { xs.forEach(function (x) { x.target._seen = x.isIntersecting; if (x.isIntersecting) tour(x.target); }); }, { threshold: 0.55 });
    phones.forEach(function (p) { near.observe(p); seen.observe(p); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') phones.forEach(tour); });
    window.addEventListener('resize', function () { phones.forEach(size); });
  }
  // The hero's numbers count up as the page opens. The page itself holds the real figures, so they are right for
  // anyone whose browser doesn't run this, and for a reader who prefers no motion.
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!still && window.requestAnimationFrame) [].forEach.call(document.querySelectorAll('[data-count]'), function (el, i) {
    var to = Number(el.getAttribute('data-count')), t0 = 0, ms = 1100 + Math.min(900, to / 2), wait = 250 + i * 140, say = function (n) { el.textContent = Math.round(n).toLocaleString('en-GB'); };
    say(0);
    setTimeout(function () { requestAnimationFrame(function step(t) { if (!t0) t0 = t; var k = Math.min(1, (t - t0) / ms); say(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); else say(to); }); }, wait);
  });
  // Sections rise in as they arrive.
  var rs = [].slice.call(document.querySelectorAll('.reveal'));
  if (!('IntersectionObserver' in window) || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) { rs.forEach(function (e) { e.classList.add('in'); }); return; }
  var io = new IntersectionObserver(function (xs) { xs.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { threshold: 0.12 });
  rs.forEach(function (e) { io.observe(e); });
})();
