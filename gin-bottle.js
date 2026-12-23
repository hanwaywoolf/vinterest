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

  /* The shape's measurements, then the bottle's own where it gives them: how tall and wide its body is and how long
     its neck (1-5 each), and how its shoulders fall. Kept inside the picture. */
  function dims(b) {
    const s = { ...(SHAPES[b.shape] || SHAPES.classic) }, n = (v) => Number.isInteger(v) && v >= 1 && v <= 5;
    if (n(b.tall)) s.bh = 104 + (b.tall - 1) * 18;
    if (n(b.wide)) s.bw = 52 + (b.wide - 1) * 9;
    if (n(b.neck)) s.nh = 12 + (b.neck - 1) * 10;
    if (b.shoulders === 'sloped') s.sh = 46; else if (b.shoulders === 'round') s.sh = 28; else if (b.shoulders === 'square') s.sh = 10;
    s.nw = Math.min(s.nw, s.bw - 18);
    const over = s.bh + s.sh + s.nh + s.ch - 284; if (over > 0) s.bh -= over;
    return s;
  }

  /* fit: the picture is cut to the bottle itself (cap to base), so a short bottle isn't drawn under empty space. */
  function svg(gin, { fill = 1, size = 1, fit = false } = {}) {
    const b = gin.bottle || {}, s = dims(b), id = 'gb' + (++uid);
    const glass = hex(b.glass, '#e6ecea'), label = hex(b.label, '#efe9dd'), cap = hex(b.cap, '#2a2a2a'), ink = hex(b.ink, '#2a2a2a'), accent = hex(b.accent, null);
    const L = CX - s.bw / 2, R = CX + s.bw / 2, yb = BASE - s.bh, ys = yb - s.sh, yn = ys - s.nh, nl = CX - s.nw / 2, nr = CX + s.nw / 2;
    const d = `M${L} ${BASE - s.r} Q${L} ${BASE} ${L + s.r} ${BASE} L${R - s.r} ${BASE} Q${R} ${BASE} ${R} ${BASE - s.r} L${R} ${yb} C${R} ${yb - s.sh * 0.65} ${nr} ${yb - s.sh * 0.45} ${nr} ${ys} L${nr} ${yn} L${nl} ${yn} L${nl} ${ys} C${nl} ${yb - s.sh * 0.45} ${L} ${yb - s.sh * 0.65} ${L} ${yb} Z`;
    // Glass you can't see through (painted, frosted solid, stoneware) is drawn solid; tinted glass nearly so.
    const opaque = b.finish === 'opaque' || b.shape === 'jug', dark = opaque || b.finish === 'tinted' || (b.finish !== 'clear' && lum(glass) < 0.45);
    const liquid = hex(b.liquid, dark ? glass : '#eaf3f6'), go = opaque ? [1, 0.94, 1] : dark ? [1, 0.85, 1] : [0.55, 0.25, 0.6];
    const top = BASE - s.bh * Math.max(0, Math.min(1, fill)) * 0.96;
    // A dark bottle on the app's near-black ground gets a pale rim, so its outline reads. Every bottle has the same soft sheen down its sides.
    const gl = lum(glass), rim = gl < 0.3 ? (gl < 0.15 ? 0.42 : 0.3) : 0, capRim = lum(cap) < 0.22;
    // The label: its shape and where it sits.
    const shape = ['wide', 'tall', 'oval', 'round', 'diamond', 'band', 'shield', 'none'].includes(b.labelShape) ? b.labelShape : 'rect';
    let lw = s.bw * 0.8, lh = s.bh * 0.44, cy = BASE - s.bh * 0.4;
    if (shape === 'wide') { lw = s.bw - 1; lh = s.bh * 0.36; } else if (shape === 'tall') { lw = s.bw * 0.62; lh = s.bh * 0.62; cy = BASE - s.bh * 0.46; }
    else if (shape === 'band') { lw = s.bw - 1; lh = s.bh * 0.2; cy = BASE - s.bh * 0.5; } else if (shape === 'round') { lw = lh = Math.min(s.bw * 0.78, s.bh * 0.5); }
    else if (shape === 'oval') { lw = s.bw * 0.84; lh = s.bh * 0.4; } else if (shape === 'diamond') { lw = s.bw * 0.96; lh = Math.min(s.bh * 0.6, s.bw * 1.05); } else if (shape === 'shield') { lw = s.bw * 0.7; lh = s.bh * 0.5; }
    const lx = CX - lw / 2, ly = cy - lh / 2, edge = accent ? ` stroke="${accent}" stroke-width="2"` : '';
    let panel = '';
    if (shape === 'oval' || shape === 'round') panel = `<ellipse cx="${CX}" cy="${cy}" rx="${lw / 2}" ry="${lh / 2}" fill="${label}"${edge}/>`;
    else if (shape === 'diamond') panel = `<path d="M${CX} ${ly} L${lx + lw} ${cy} L${CX} ${ly + lh} L${lx} ${cy} Z" fill="${label}"${edge}/>`;
    else if (shape === 'shield') panel = `<path d="M${lx} ${ly} L${lx + lw} ${ly} L${lx + lw} ${ly + lh * 0.62} Q${lx + lw} ${ly + lh * 0.9} ${CX} ${ly + lh} Q${lx} ${ly + lh * 0.9} ${lx} ${ly + lh * 0.62} Z" fill="${label}"${edge}/>`;
    else if (shape !== 'none') panel = `<g clip-path="url(#${id}c)"><rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="1" fill="${label}"/>${accent ? `<rect x="${lx}" y="${ly}" width="${lw}" height="3.2" fill="${accent}"/><rect x="${lx}" y="${ly + lh - 3.2}" width="${lw}" height="3.2" fill="${accent}"/>` : ''}</g>`;
    else if (accent) panel = `<rect x="${nl}" y="${yn + 3}" width="${s.nw}" height="5" fill="${accent}"/>`;
    const room = lw * (shape === 'diamond' || shape === 'round' ? 0.62 : shape === 'oval' || shape === 'shield' ? 0.8 : 0.9);
    const text = String(gin.short || gin.name || '').toUpperCase(), fs = Math.max(5, Math.min(11, (room * 1.45) / Math.max(4, text.length)));
    const small = shape !== 'band';
    const deco = [];
    if (b.shape === 'shaker') for (let i = 1; i <= 3; i++) deco.push(`<line x1="${L + 3}" x2="${R - 3}" y1="${yb + i * 7}" y2="${yb + i * 7}" stroke="rgba(255,255,255,.22)" stroke-width="1.4"/>`);
    if (b.shape === 'hex') deco.push(`<line x1="${CX - s.bw * 0.22}" x2="${CX - s.bw * 0.22}" y1="${yb}" y2="${BASE - 4}" stroke="rgba(255,255,255,.25)"/><line x1="${CX + s.bw * 0.22}" x2="${CX + s.bw * 0.22}" y1="${yb}" y2="${BASE - 4}" stroke="rgba(0,0,0,.12)"/>`);
    if (b.shape === 'ripple') for (let i = 0; i < 6; i++) deco.push(`<path d="M${L} ${yb + 14 + i * 22} q${s.bw / 4} -6 ${s.bw / 2} 0 t${s.bw / 2} 0" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="1.2"/>`);
    if (b.shape === 'jug') deco.push(`<path d="M${R - 4} ${yb - 6} q22 8 6 40" fill="none" stroke="${glass}" stroke-width="7" stroke-linecap="round"/>`);
    // The closure: a screw cap, a cork with a wide flat top, or wax run down the neck.
    const capTop = yn - s.ch;
    const closure = b.stopper === 'cork' ? `<rect x="${nl + 1}" y="${yn - 9}" width="${s.nw - 2}" height="10" fill="#c9a877"/><rect x="${nl - 6}" y="${capTop}" width="${s.nw + 12}" height="${s.ch - 8}" rx="2" fill="${cap}"/>`
      : b.stopper === 'wax' ? `<path d="M${nl - 3} ${capTop + 2} Q${nl - 3} ${capTop} ${nl - 1} ${capTop} L${nr + 1} ${capTop} Q${nr + 3} ${capTop} ${nr + 3} ${capTop + 2} L${nr + 3} ${yn + 12} q-3 7 -6 0 q-3 -5 -6 2 q-3 8 -6 0 q-3 -6 -${s.nw - 12} 2 Z" fill="${cap}"/>`
      : `<rect x="${nl - 3}" y="${capTop}" width="${s.nw + 6}" height="${s.ch + 2}" rx="2" fill="${cap}"${capRim ? ' stroke="rgba(255,255,255,.34)" stroke-width="1"' : ''}/>`;
    const vx = fit ? L - 8 : 0, vy = fit ? capTop - 4 : 0, vw = fit ? s.bw + (b.shape === 'jug' ? 34 : 16) : W, vh = fit ? BASE + 8 - vy : 300;
    return `<svg class="gin-bottle" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw * size}" height="${vh * size}" role="img" aria-label="${esc(gin.name)} bottle">
<defs><linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="${glass}" stop-opacity="${go[0]}"/><stop offset=".45" stop-color="${glass}" stop-opacity="${go[1]}"/><stop offset="1" stop-color="${glass}" stop-opacity="${go[2]}"/></linearGradient>
<linearGradient id="${id}l" x1="0" x2="1"><stop offset="0" stop-color="${liquid}" stop-opacity=".75"/><stop offset=".5" stop-color="${liquid}" stop-opacity=".45"/><stop offset="1" stop-color="${liquid}" stop-opacity=".8"/></linearGradient>
<linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".3" stop-color="#fff" stop-opacity=".05"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient>
<clipPath id="${id}c"><path d="${d}"/></clipPath></defs>
<ellipse cx="${CX}" cy="${BASE + 2}" rx="${s.bw * 0.55}" ry="4" fill="rgba(0,0,0,.35)"/>
<path d="${d}" fill="url(#${id}g)"${rim ? ` stroke="rgba(255,255,255,${rim})" stroke-width="1.3"` : ''}/>
<path d="${d}" fill="url(#${id}s)"/>
${opaque ? '' : `<rect x="0" y="${top}" width="${W}" height="${BASE - top}" fill="url(#${id}l)" clip-path="url(#${id}c)"/>`}${deco.join('')}
${panel}
${shape === 'rect' || shape === 'tall' ? `<line x1="${lx + 6}" x2="${lx + lw - 6}" y1="${cy - lh * 0.2}" y2="${cy - lh * 0.2}" stroke="${ink}" stroke-opacity=".35" stroke-width=".8"/>` : ''}
<text x="${CX}" y="${cy + fs * 0.36}" text-anchor="middle" font-family="Poppins,sans-serif" font-weight="400" font-size="${fs}" letter-spacing=".9" fill="${ink}">${esc(text)}</text>
${small ? `<text x="${CX}" y="${cy + fs * 0.36 + Math.min(lh * 0.22, 14)}" text-anchor="middle" font-family="Poppins,sans-serif" font-size="5.2" letter-spacing="1.4" fill="${ink}" fill-opacity=".7">${gin.abv ? esc(gin.abv) + '% VOL' : 'GIN'}</text>` : ''}
${closure}
<path d="M${L + 7} ${yb + 10} L${L + 7} ${BASE - 14}" stroke="rgba(255,255,255,.55)" stroke-width="3" stroke-linecap="round" opacity="${opaque ? 0.25 : 0.6}"/>
</svg>`;
  }
  return { svg, esc };
})();
