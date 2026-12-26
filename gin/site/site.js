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
    f.addEventListener('load', function () { setTimeout(function () { p.classList.add('on'); }, 500); });
    p.appendChild(f); p._f = f; size(p);
    // The hero plays a scan's story by itself; left alone, it starts again.
    var loop = Number(p.getAttribute('data-loop')) || 0;
    if (loop) { p._touched = false; p.addEventListener('pointerdown', function () { p._touched = true; }, { once: true });
      p._t = setInterval(function () { if (!p._touched && p._f && document.visibilityState === 'visible') { p._f.src = 'about:blank'; var src = p.getAttribute('data-src'); setTimeout(function () { if (p._f) p._f.src = src; }, 60); } }, loop * 1000); }
  }
  function stop(p) { if (!p._f) return; clearInterval(p._t); p.removeChild(p._f); p._f = null; p.classList.remove('on'); }
  var live = 'IntersectionObserver' in window && !/[?&]still\b/.test(location.search);
  if (live) {
    var near = new IntersectionObserver(function (xs) { xs.forEach(function (x) { if (x.isIntersecting) start(x.target); else stop(x.target); }); }, { rootMargin: '60% 0px 60% 0px' });
    phones.forEach(function (p) { near.observe(p); });
    window.addEventListener('resize', function () { phones.forEach(size); });
  }
  // Sections rise in as they arrive.
  var rs = [].slice.call(document.querySelectorAll('.reveal'));
  if (!('IntersectionObserver' in window) || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) { rs.forEach(function (e) { e.classList.add('in'); }); return; }
  var io = new IntersectionObserver(function (xs) { xs.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { threshold: 0.12 });
  rs.forEach(function (e) { io.observe(e); });
})();
