/* Ginterest's bottle art (docs/ginterest.md "Bottle pictures"): a drawn bottle for every gin, from its `bottle` hints
   (shape, glass, label, cap and ink colours) in data/gin-catalogue.json, so no brand photography ships. A gin with an
   `image` (a real product shot from a retailer's feed, or Open Food Facts after a barcode scan) shows that instead.
   GinBottle.svg returns markup with every value escaped; screens place it with dangerouslySetInnerHTML. */
const GinBottle = (() => {
  const SHAPES = {
    classic: { bw: 66, bh: 150, sh: 34, nw: 22, nh: 40, ch: 22, r: 10 }, tall: { bw: 58, bh: 172, sh: 26, nw: 22, nh: 34, ch: 22, r: 6 },
    apothecary: { bw: 78, bh: 128, sh: 22, nw: 30, nh: 18, ch: 26, r: 14 }, squat: { bw: 82, bh: 118, sh: 24, nw: 28, nh: 26, ch: 24, r: 16 },
    shaker: { bw: 70, bh: 148, sh: 30, nw: 24, nh: 36, ch: 24, r: 18 }, flask: { bw: 72, bh: 150, sh: 18, nw: 22, nh: 30, ch: 22, r: 6 },
    hex: { bw: 68, bh: 150, sh: 22, nw: 24, nh: 34, ch: 22, r: 2 }, ripple: { bw: 64, bh: 160, sh: 28, nw: 22, nh: 34, ch: 22, r: 10 },
    jug: { bw: 84, bh: 120, sh: 40, nw: 20, nh: 22, ch: 16, r: 30 },
  };
  const W = 140, BASE = 296, CX = W / 2;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : d);
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return ((n >> 16 & 255) * 0.299 + (n >> 8 & 255) * 0.587 + (n & 255) * 0.114) / 255; };
  let uid = 0;

  /* fit: the picture is cut to the bottle itself (cap to base), so a short bottle isn't drawn under empty space. */
  function svg(gin, { fill = 1, size = 1, fit = false } = {}) {
    const b = gin.bottle || {}, s = SHAPES[b.shape] || SHAPES.classic, id = 'gb' + (++uid);
    const glass = hex(b.glass, '#e6ecea'), label = hex(b.label, '#efe9dd'), cap = hex(b.cap, '#2a2a2a'), ink = hex(b.ink, '#2a2a2a');
    const L = CX - s.bw / 2, R = CX + s.bw / 2, yb = BASE - s.bh, ys = yb - s.sh, yn = ys - s.nh, nl = CX - s.nw / 2, nr = CX + s.nw / 2;
    const d = `M${L} ${BASE - s.r} Q${L} ${BASE} ${L + s.r} ${BASE} L${R - s.r} ${BASE} Q${R} ${BASE} ${R} ${BASE - s.r} L${R} ${yb} C${R} ${yb - s.sh * 0.65} ${nr} ${yb - s.sh * 0.45} ${nr} ${ys} L${nr} ${yn} L${nl} ${yn} L${nl} ${ys} C${nl} ${yb - s.sh * 0.45} ${L} ${yb - s.sh * 0.65} ${L} ${yb} Z`;
    const dark = lum(glass) < 0.45, liquid = hex(b.liquid, dark ? glass : '#eaf3f6');
    const top = BASE - s.bh * Math.max(0, Math.min(1, fill)) * 0.96;
    const lw = s.bw * 0.8, lh = s.bh * 0.44, lx = CX - lw / 2, ly = BASE - s.bh * 0.62;
    const text = String(gin.short || gin.name || '').toUpperCase(), fs = Math.max(6, Math.min(11, (lw * 1.25) / Math.max(4, text.length)));
    const deco = [];
    if (b.shape === 'shaker') for (let i = 1; i <= 3; i++) deco.push(`<line x1="${L + 3}" x2="${R - 3}" y1="${yb + i * 7}" y2="${yb + i * 7}" stroke="rgba(255,255,255,.22)" stroke-width="1.4"/>`);
    if (b.shape === 'hex') deco.push(`<line x1="${CX - s.bw * 0.22}" x2="${CX - s.bw * 0.22}" y1="${yb}" y2="${BASE - 4}" stroke="rgba(255,255,255,.25)"/><line x1="${CX + s.bw * 0.22}" x2="${CX + s.bw * 0.22}" y1="${yb}" y2="${BASE - 4}" stroke="rgba(0,0,0,.12)"/>`);
    if (b.shape === 'ripple') for (let i = 0; i < 6; i++) deco.push(`<path d="M${L} ${yb + 14 + i * 22} q${s.bw / 4} -6 ${s.bw / 2} 0 t${s.bw / 2} 0" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="1.2"/>`);
    if (b.shape === 'jug') deco.push(`<path d="M${R - 4} ${yb - 6} q22 8 6 40" fill="none" stroke="${glass}" stroke-width="7" stroke-linecap="round"/>`);
    const capTop = yn - s.ch, vx = fit ? L - 8 : 0, vy = fit ? capTop - 4 : 0, vw = fit ? s.bw + (b.shape === 'jug' ? 34 : 16) : W, vh = fit ? BASE + 8 - vy : 300;
    return `<svg class="gin-bottle" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw * size}" height="${vh * size}" role="img" aria-label="${esc(gin.name)} bottle">
<defs><linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="${glass}" stop-opacity="${dark ? 1 : 0.55}"/><stop offset=".45" stop-color="${glass}" stop-opacity="${dark ? 0.85 : 0.25}"/><stop offset="1" stop-color="${glass}" stop-opacity="${dark ? 1 : 0.6}"/></linearGradient>
<linearGradient id="${id}l" x1="0" x2="1"><stop offset="0" stop-color="${liquid}" stop-opacity=".75"/><stop offset=".5" stop-color="${liquid}" stop-opacity=".45"/><stop offset="1" stop-color="${liquid}" stop-opacity=".8"/></linearGradient>
<clipPath id="${id}c"><path d="${d}"/></clipPath></defs>
<ellipse cx="${CX}" cy="${BASE + 2}" rx="${s.bw * 0.55}" ry="4" fill="rgba(0,0,0,.35)"/>
<path d="${d}" fill="url(#${id}g)"/>
<rect x="0" y="${top}" width="${W}" height="${BASE - top}" fill="url(#${id}l)" clip-path="url(#${id}c)"/>${deco.join('')}
<rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="1" fill="${label}"/>
<line x1="${lx + 6}" x2="${lx + lw - 6}" y1="${ly + lh * 0.3}" y2="${ly + lh * 0.3}" stroke="${ink}" stroke-opacity=".35" stroke-width=".8"/>
<text x="${CX}" y="${ly + lh * 0.56}" text-anchor="middle" font-family="Poppins,sans-serif" font-weight="400" font-size="${fs}" letter-spacing=".9" fill="${ink}">${esc(text)}</text>
<text x="${CX}" y="${ly + lh * 0.78}" text-anchor="middle" font-family="Poppins,sans-serif" font-size="5.2" letter-spacing="1.4" fill="${ink}" fill-opacity=".7">${gin.abv ? esc(gin.abv) + '% VOL' : 'GIN'}</text>
<rect x="${nl - 3}" y="${yn - s.ch}" width="${s.nw + 6}" height="${s.ch + 2}" rx="2" fill="${cap}"/>
<path d="M${L + 7} ${yb + 10} L${L + 7} ${BASE - 14}" stroke="rgba(255,255,255,.55)" stroke-width="3" stroke-linecap="round" opacity=".6"/>
</svg>`;
  }
  return { svg, esc };
})();
