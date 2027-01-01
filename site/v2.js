/* The 2.0 page's own behaviour (site/v2.html), beside site.js, which still runs the live demos, the comparison tabs
   and the download buttons. Three things: the hero's phones turn as the page scrolls, Home wipes between before and
   now, and New in 2.0 opens one of its six things at a time, the open one's screens crossfading. The strips of screens move
   by their arrows, a swipe or the keyboard. Reduced motion: nothing moves by itself. */
(function () {
  'use strict';
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var speed = parseFloat((/[?&]speed=([\d.]+)/.exec(location.search) || [])[1]) || 1; // tests

  // The hero's row: fanned at the top, facing the reader once it has scrolled about its own height.
  var row = document.getElementById('v2-row');
  if (row && !reduced) {
    var ticking = false;
    var turn = function () {
      ticking = false;
      var r = row.getBoundingClientRect(), vh = window.innerHeight || 1;
      var t = (vh * 0.9 - r.top) / (vh * 0.9); // 0 while it sits at the foot of the first screen, 1 once it reaches the top
      row.style.setProperty('--turn', Math.max(0, Math.min(1, t)).toFixed(3));
    };
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(turn); } }, { passive: true });
    window.addEventListener('resize', turn);
    turn();
  }

  // Before and now: the range input is the control (keyboard and screen readers); a drag on the phone moves it too.
  var wipe = document.getElementById('v2-wipe');
  if (wipe) {
    var range = wipe.querySelector('input'), body = wipe.querySelector('.v2-body'), touched = false;
    var set = function (v) {
      v = Math.max(0, Math.min(100, v));
      wipe.style.setProperty('--x', v + '%'); wipe.style.setProperty('--xn', (v / 100).toFixed(4));
      range.value = String(Math.round(v));
      range.setAttribute('aria-valuetext', Math.round(100 - v) + '% now');
    };
    set(50);
    range.addEventListener('input', function () { touched = true; set(+range.value); });
    var at = function (e) { var r = body.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); };
    body.addEventListener('pointerdown', function (e) { touched = true; body.setPointerCapture(e.pointerId); at(e); });
    body.addEventListener('pointermove', function (e) { if (body.hasPointerCapture(e.pointerId)) at(e); });
    // Once, as it comes on screen: from all Before to mostly Now, so the reader sees what the control does.
    if (!reduced && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        if (touched) return; // already moved by hand: leave it where they put it
        var t0 = null, ms = 2200 / speed;
        var step = function (now) {
          if (touched) return;
          if (t0 === null) t0 = now;
          var k = Math.min(1, (now - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          set(92 - e * 70);
          if (k < 1) requestAnimationFrame(step);
        };
        set(92); setTimeout(function () { requestAnimationFrame(step); }, 500 / speed);
      }, { threshold: .55 });
      io.observe(body);
    }
  }

  // New in 2.0 and the scan story: one item open at a time, its screens crossfading in the phone. The story plays
  // through its scenes once as it comes on screen (data-auto="once") and stops on the last; nothing else moves on
  // by itself. On a phone the phone sits inside the open item, under its words, so a tap never loses it.
  var narrow = window.matchMedia ? matchMedia('(max-width: 900px)') : { matches: false };
  [].forEach.call(document.querySelectorAll('.v2-feat'), function (feat) {
    var items = [].slice.call(feat.querySelectorAll('.v2-item')), fig = feat.querySelector('.v2-ph'), imgs = [].slice.call(fig.querySelectorAll('img'));
    var cur = 0, shot = 0, auto = !reduced && !narrow.matches && feat.getAttribute('data-auto') === 'once', seen = false; // on a phone the open item holds the phone, so playing through would move the page under a reader
    var shotsOf = function (f) { return imgs.filter(function (im) { return im.getAttribute('data-f') === String(f); }); };
    var show = function () {
      var mine = shotsOf(cur);
      imgs.forEach(function (im) { im.classList.toggle('on', im === mine[shot % mine.length]); });
    };
    var place = function () {};
    // On a phone the list is a row of cards to swipe instead: each scene's screen with its title and line under it,
    // read together, where a list that opened one item at a time hid the others and moved the page (Carey, 2 Jan 2027).
    var cards = document.createElement('div'), row = document.createElement('ol'), dots = document.createElement('p');
    cards.className = 'v2-cards'; dots.className = 'v2-dots'; dots.setAttribute('aria-hidden', 'true');
    items.forEach(function (it, i) {
      var li = document.createElement('li'), f = document.createElement('figure'), b = document.createElement('div'), im = shotsOf(i)[0].cloneNode(false), h = document.createElement('h3');
      f.className = 'v2-ph'; b.className = 'v2-body'; im.className = 'on'; im.removeAttribute('data-f'); im.loading = 'lazy';
      b.appendChild(im); f.appendChild(b); li.appendChild(f);
      h.textContent = it.querySelector('button').textContent; li.appendChild(h);
      [].forEach.call(it.querySelectorAll('.v2-panel > p'), function (p) { li.appendChild(p.cloneNode(true)); });
      row.appendChild(li); dots.appendChild(document.createElement('i'));
    });
    cards.appendChild(row); cards.appendChild(dots); feat.appendChild(cards);
    var mark = function () {
      var w = row.firstChild.getBoundingClientRect().width + 16, n = row.scrollLeft >= row.scrollWidth - row.clientWidth - 4 && row.scrollLeft > 0 ? items.length - 1 : Math.max(0, Math.min(items.length - 1, Math.round(row.scrollLeft / w)));
      [].forEach.call(dots.children, function (d, i) { d.classList.toggle('on', i === n); });
    };
    row.addEventListener('scroll', mark, { passive: true }); mark();
    var pick = function (f) {
      cur = f; shot = 0;
      items.forEach(function (it, i) { it.classList.toggle('on', i === f); it.querySelector('button').setAttribute('aria-expanded', i === f ? 'true' : 'false'); });
      place(); show();
    };
    var tick = function () {
      if (!seen) return;
      var n = shotsOf(cur).length;
      if (shot + 1 < n) { shot++; show(); }
      else if (auto) { if (cur + 1 < items.length) pick(cur + 1); else auto = false; }
      else if (n > 1) { shot = 0; show(); }
    };
    items.forEach(function (it, i) {
      it.querySelector('button').addEventListener('click', function () {
        auto = false; pick(i);
      });
    });
    pick(0);
    if (narrow.addEventListener) narrow.addEventListener('change', place);
    if (!reduced) {
      setInterval(tick, (auto ? 3600 : 2800) / speed);
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; }, { threshold: .3 }).observe(feat);
      else seen = true;
    }
  });

  // The strips of screens: the arrows move one phone along, and go dim at either end.
  [].forEach.call(document.querySelectorAll('.v2-strip'), function (sec) {
    var film = sec.querySelector('.v2-film'), btns = [].slice.call(sec.querySelectorAll('.v2-arrows button'));
    if (!film || !btns.length) return;
    var stepBy = function () { var f = film.querySelector('.v2-ph'); return f ? f.getBoundingClientRect().width + parseFloat(getComputedStyle(film).columnGap || 0) : 300; };
    var ends = function () {
      btns[0].disabled = film.scrollLeft < 4;
      btns[1].disabled = film.scrollLeft > film.scrollWidth - film.clientWidth - 4;
    };
    btns.forEach(function (b) { b.addEventListener('click', function () { film.scrollBy({ left: stepBy() * +b.getAttribute('data-dir'), behavior: reduced ? 'auto' : 'smooth' }); }); });
    film.addEventListener('scroll', ends, { passive: true });
    window.addEventListener('resize', ends);
    ends();
  });
})();
