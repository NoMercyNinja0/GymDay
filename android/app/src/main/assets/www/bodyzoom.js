/* GymDay 1.35 – a body map you can zoom into, so even the small parts (the brachialis, a head of the triceps, the teres)
   are easy to tap exactly. Any anatomy figure inside a .bz box works this way:
     · the first tap zooms into the area it lands on (a shoulder, an arm, the chest, the core, a thigh, a calf …), smoothly;
     · zoomed in, a tap picks the part under the finger; a tap just off a part (on the skin or a line) picks the nearest one;
     · two fingers pinch to zoom in or out, one finger drags the zoomed body, and "Whole body" zooms back out.
   A zoom stays when the page is drawn again (picking a part redraws the list under it), until another page opens.
   1.78 (idea 20, a tester's picture of 28 Dec): pinching back out after a tap-zoom left the figure bigger than its box, lying over the
   cards. A pinch now never goes past the whole body, near it the figure snaps back to exactly the whole one (its hint and bar with
   it), it cannot be dragged out of its box, and while a finger is on it nothing is drawn outside the box.
   The small maps (an exercise's page, a workout's page) get a ⤢ button that opens the same map full screen. */
(function () {
  const A = window.App, F = window.BodyFig; if (!A || !F) return;
  const { $$, ACT } = A;
  const FULL = [22, 6, 156, 424];
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the areas a tap zooms into, each the muscles around the part under the finger: c = across the middle of the body (both
  // halves), s = one side (the arm, shoulder or leg that was tapped). Each is fitted to the parts' own outlines, so it is right
  // for the female figure too.
  const AREA = {
    f: [['Neck and traps', 'c', 'neck upperTraps'], ['Shoulder', 's', 'frontDelt sideDelt'], ['Chest', 'c', 'upperChest midChest lowerChest serratus'],
      ['Upper arm', 's', 'bicepsLong bicepsShort brachialis'], ['Forearm', 's', 'brachiorad foreFlex'], ['Core', 'c', 'absUpper absLower obliques'],
      ['Hip and thigh', 's', 'hipFlexors abductors vastusLat rectusFem vastusMed adductors'], ['Lower leg', 's', 'tibialis soleus gastroMed gastroLat']],
    b: [['Neck and traps', 'c', 'neck upperTraps'], ['Shoulder', 's', 'rearDelt rotatorCuff teres'], ['Upper back', 'c', 'midTraps rhomboids latsUpper lowerTraps'],
      ['Lower back', 'c', 'latsLower lowerBack'], ['Upper arm', 's', 'tricepsLong tricepsLat tricepsMed'], ['Forearm', 's', 'foreExt'],
      ['Glutes', 'c', 'gluteMain gluteSide'], ['Hamstrings', 's', 'hamsOuter hamsInner'], ['Calves', 's', 'gastroLat gastroMed soleus']],
  };
  const BOX = {};
  function boxOf(sx, v, id) {           // a part's outline box on the left half, from its path's points
    const k = sx + v + id; if (BOX[k]) return BOX[k];
    const B = window.BODYDATA, P = B && B[sx] && B[sx][v] ? B[sx][v].parts.find(p => p[0] === id) : null; if (!P) return null;
    const n = (P[2].match(/-?\d*\.?\d+/g) || []).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
    return (BOX[k] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
  }
  function areaOf(svg, id, x) {
    const v = isBack(svg) ? 'b' : 'f', sx = svg.dataset.sex === 'f' ? 'f' : 'm', a = AREA[v].find(r => r[2].split(' ').includes(id)); if (!a) return null;
    const bs = a[2].split(' ').map(p => boxOf(sx, v, p)).filter(Boolean); if (!bs.length) return null;
    let r = [Math.min(...bs.map(b => b[0])), Math.min(...bs.map(b => b[1])), Math.max(...bs.map(b => b[2])), Math.max(...bs.map(b => b[3]))];
    if (a[1] === 'c') r = [Math.min(r[0], 200 - r[2]), r[1], Math.max(r[2], 200 - r[0]), r[3]];
    else if (x > 100) r = [200 - r[2], r[1], 200 - r[0], r[3]];
    return [a[0], r[0] - 4, r[1] - 4, r[2] + 4, r[3] + 4];
  }
  const isBack = svg => /^Back/.test(svg.getAttribute('aria-label') || '');
  // the view box that shows a rectangle as big as it can in the box the figure is drawn in (at most 7 pixels to a unit: the
  // smallest part is then about a finger wide, and a small area keeps enough of what is around it to see where you are)
  function fit(svg, x0, y0, x1, y1) {
    const r = svg.getBoundingClientRect(), ar = r.width / Math.max(1, r.height);
    let w = Math.max(x1 - x0, r.width / 7), h = Math.max(y1 - y0, r.height / 7);
    if (w / h < ar) w = h * ar; else h = w / ar;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return [cx - w / 2, cy - h / 2, w, h];
  }
  const get = svg => (svg.getAttribute('viewBox') || FULL.join(' ')).split(/[\s,]+/).map(Number);
  const set = (svg, vb) => svg.setAttribute('viewBox', vb.map(v => +v.toFixed(2)).join(' '));
  const kept = {};          // data-bzk -> { vb, name } while the page that drew it is open
  let keptView = '';
  function zoomed(bz, on, name) {
    bz.classList.toggle('zoomed', !!on);
    let bar = bz.querySelector('.bz-bar');
    if (on && !bar) { bar = document.createElement('div'); bar.className = 'bz-bar'; bz.appendChild(bar); }
    if (bar) bar.innerHTML = on ? `<span class="bz-name">${A.esc(name || 'Zoomed in')}</span><button class="bz-out" data-act="bzOut" aria-label="Whole body: zoom out">Whole body</button>` : '';
    if (!on && bar) bar.remove();
  }
  // one movement at a time for a figure: a new one, or a finger, first puts the running one at its end
  const running = new WeakMap();
  const settle = svg => { const a = running.get(svg); if (!a) return; running.delete(svg); set(svg, a.to); if (a.done) a.done(); };
  function animate(svg, to, done) {
    settle(svg);
    const from = get(svg); if (reduce()) { set(svg, to); if (done) done(); return; }
    const t0 = performance.now(), T = 220, ease = t => 1 - Math.pow(1 - t, 3), me = { to, done };
    running.set(svg, me);
    const step = now => {
      if (running.get(svg) !== me) return;
      const t = Math.max(0, Math.min(1, (now - t0) / T)), k = ease(t); if (t >= 1) { settle(svg); return; }
      set(svg, from.map((v, i) => v + (to[i] - v) * k)); requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // what a box of this shape shows of the figure's plane: the whole body, or the view box widened to the box's own shape
  function shown(svg, vb) {
    const r = svg.getBoundingClientRect(); if (!r.width || !r.height) return vb;
    const ar = r.width / r.height; let [x, y, w, h] = vb;
    if (w / h < ar) { x -= (h * ar - w) / 2; w = h * ar; } else { y -= (w / ar - h) / 2; h = w / ar; }
    return [x, y, w, h];
  }
  // never past the whole body, and never dragged out of its box: zoomed in, the middle of what is shown stays on the body (closer to
  // the body's own middle the more of it is shown); as wide or as high as the body, it stands in the middle
  function inBox(svg, vb) {
    const F0 = shown(svg, FULL), w = Math.min(F0[2], Math.max(FULL[2] / 7, vb[2])), h = w * F0[3] / F0[2];
    const mid = (from, len, size, c) => {
      if (size >= len) return from + len / 2;
      const slack = size / 2 * Math.min(1, 1.6 * (1 - size / len)), lo = from + size / 2 - slack; return Math.max(lo, Math.min(2 * from + len - lo, c));
    };
    return [mid(FULL[0], FULL[2], w, vb[0] + vb[2] / 2) - w / 2, mid(FULL[1], FULL[3], h, vb[1] + vb[3] / 2) - h / 2, w, h];
  }
  const isWhole = (svg, vb) => vb[2] >= shown(svg, FULL)[2] * 0.9;          // nine tenths of it is the whole body
  // the area in the middle of what is shown, for the name in the bar after a pinch or a drag
  function areaName(svg) {
    const [x, y, w, h] = get(svg), cx = x + w / 2, cy = y + h / 2, v = isBack(svg) ? 'b' : 'f', sx = svg.dataset.sex === 'f' ? 'f' : 'm'; let best = null;
    for (const a of AREA[v]) for (const id of a[2].split(' ')) {
      const b = boxOf(sx, v, id); if (!b || cy < b[1] || cy > b[3]) continue;
      if ((cx >= b[0] && cx <= b[2]) || (200 - cx >= b[0] && 200 - cx <= b[2])) { const s = (b[2] - b[0]) * (b[3] - b[1]); if (!best || s < best[1]) best = [a[0], s]; }
    }
    return best ? best[0] : 'Zoomed in';
  }
  // the line under the figure says what a tap does now
  function hint(bz) {
    const tip = bz.closest('.bodies, .sore-big, .bp-wrap'), line = tip && tip.parentNode && tip.parentNode.querySelector('.bf-tip'); if (!line || line.classList.contains('on')) return;
    if (line.dataset.h0 == null) line.dataset.h0 = line.textContent;
    line.textContent = bz.classList.contains('zoomed') ? 'Now tap the exact part' : line.dataset.h0;
  }
  const keep = (bz, svg, name) => { const k = bz.dataset.bzk; if (k) kept[k] = { vb: get(svg), name }; keptView = (A.top() || {}).name || ''; };
  const drop = bz => { const k = bz.dataset.bzk; if (k) delete kept[k]; };
  // the point under a finger, in the figure's units
  function at(svg, x, y) { const m = svg.getScreenCTM(); if (!m) return null; const p = new DOMPoint(x, y).matrixTransform(m.inverse()); return [p.x, p.y]; }
  function zoomAt(bz, svg, x, y, part) {
    const p = at(svg, x, y); if (!p) return;
    const a = (part && areaOf(svg, part, p[0])) || ['Zoomed in', p[0] - 24, p[1] - 38, p[0] + 24, p[1] + 38];
    const to = fit(svg, a[1], a[2], a[3], a[4]);
    zoomed(bz, true, a[0]); animate(svg, to, () => keep(bz, svg, a[0])); hint(bz);
  }
  // back to the whole body; the box stays shut until the figure is inside it again
  function out(bz) {
    const svg = bz.querySelector('svg.bodyfig'); if (!svg) return;
    settle(svg); drop(bz); zoomed(bz, false); bz.classList.add('live'); animate(svg, FULL, () => { if (!g || g.bz !== bz) bz.classList.remove('live'); }); hint(bz);
  }
  ACT.bzOut = el => { const bz = el.closest('.bz'); if (bz) out(bz); };
  // a tap just off a part: the nearest part within about 12 px of the finger
  function nearest(x, y) {
    for (const r of [4, 8, 12]) for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6, el = document.elementFromPoint(x + Math.cos(a) * r, y + Math.sin(a) * r), p = el && el.closest ? el.closest('.bz [data-part]') : null;
      if (p) return p;
    }
    return null;
  }
  // ---- taps: zoom first, then pick (a click made by a key goes straight to the part) ----
  let swallow = false;
  document.addEventListener('click', e => {
    const t = e.target; if (!t || !t.closest) return;
    const bz = t.closest('.bz'); if (!bz || t.closest('.bz-bar')) return;
    const svg = bz.querySelector('svg.bodyfig'); if (!svg || !svg.contains(t)) return;
    if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); return; }
    if (e.detail === 0 && t.closest('[data-part]')) return;
    if (!bz.classList.contains('zoomed')) {
      const on = t.closest('[data-part]') || nearest(e.clientX, e.clientY);
      e.stopPropagation(); e.preventDefault(); zoomAt(bz, svg, e.clientX, e.clientY, on && svg.contains(on) ? on.dataset.part : ''); return;
    }
    if (!t.closest('[data-part]')) { const p = nearest(e.clientX, e.clientY); e.stopPropagation(); e.preventDefault(); if (p) p.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, detail: 1 })); }
  }, true);
  // ---- pinch and drag ----
  const P = new Map(); let g = null;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  document.addEventListener('pointerdown', e => {
    const bz = e.target && e.target.closest ? e.target.closest('.bz') : null; if (!bz || e.target.closest('.bz-bar')) return;
    const svg = bz.querySelector('svg.bodyfig'); if (!svg || !svg.contains(e.target)) return;
    if (e.isPrimary && P.size) lift();                          // a first finger: whatever was still held was lost (a call, a dialog)
    if (g && g.bz !== bz) return;                               // a finger on the other figure while this one is held
    P.set(e.pointerId, [e.clientX, e.clientY]);
    settle(svg); if (!g) g = { bz, svg, moved: false }; bz.classList.add('live');
    begin();
  }, { passive: true });
  function begin() {
    const pts = [...P.values()]; g.vb0 = shown(g.svg, get(g.svg)); g.p0 = pts.map(p => p.slice()); g.n = pts.length; g.d0 = pts.length >= 2 ? Math.max(24, dist(pts[0], pts[1])) : 0;
  }
  // the last finger is up: near the whole body it becomes exactly the whole body, else the zoom is kept
  function lift() {
    const { bz, svg, moved } = g || {}; P.clear(); g = null; if (!bz) return;
    if (moved && svg.isConnected && svg.getClientRects().length) {
      if (isWhole(svg, shown(svg, get(svg)))) { out(bz); return; }
      const name = areaName(svg); zoomed(bz, true, name); keep(bz, svg, name); hint(bz);
    }
    if (!running.has(svg)) bz.classList.remove('live');
  }
  document.addEventListener('pointermove', e => {
    if (!g || !P.has(e.pointerId)) return;
    if (!g.svg.isConnected || !g.svg.getClientRects().length) { lift(); return; }          // the page was drawn again, or the other side was chosen, under the finger
    P.set(e.pointerId, [e.clientX, e.clientY]); const pts = [...P.values()], svg = g.svg, r = svg.getBoundingClientRect(), vb0 = g.vb0;
    const upx = vb0[2] / Math.max(1, r.width);          // figure units in one pixel
    if (pts.length >= 2 && g.d0) {
      const d = dist(pts[0], pts[1]); if (Math.abs(d - g.d0) < 6 && !g.moved) return;
      g.moved = true; const s = Math.max(0.2, d / g.d0), w = Math.min(shown(svg, FULL)[2], vb0[2] / s), h = w * vb0[3] / vb0[2];
      // the point that was between the fingers stays between them, also when both fingers move along
      const mx0 = (g.p0[0][0] + g.p0[1][0]) / 2 - r.left, my0 = (g.p0[0][1] + g.p0[1][1]) / 2 - r.top, mx = (pts[0][0] + pts[1][0]) / 2 - r.left, my = (pts[0][1] + pts[1][1]) / 2 - r.top;
      set(svg, inBox(svg, [vb0[0] + mx0 * upx - (mx / r.width) * w, vb0[1] + my0 * upx - (my / r.height) * h, w, h]));
      const z = !isWhole(svg, get(svg)); if (z !== g.bz.classList.contains('zoomed')) { zoomed(g.bz, z, 'Zoomed in'); hint(g.bz); }
    } else if (pts.length === 1 && g.bz.classList.contains('zoomed')) {
      const dx = pts[0][0] - g.p0[0][0], dy = pts[0][1] - g.p0[0][1]; if (!g.moved && Math.hypot(dx, dy) < 7) return;
      g.moved = true; set(svg, inBox(svg, [vb0[0] - dx * upx, vb0[1] - dy * upx, vb0[2], vb0[3]]));
    }
  }, { passive: true });
  const up = e => {
    if (!g || !P.has(e.pointerId)) return; P.delete(e.pointerId);
    if (g.moved) { swallow = e.type === 'pointerup'; setTimeout(() => { swallow = false; }, 350); }
    if (!P.size) lift(); else begin();
  };
  document.addEventListener('pointerup', up, { passive: true });
  document.addEventListener('pointercancel', up, { passive: true });
  // ---- a zoom stays through a redraw of the same page ----
  function restore() {
    const v = (A.top() || {}).name || '';
    if (v !== keptView) { for (const k of Object.keys(kept)) delete kept[k]; keptView = v; }
    $$('.bz[data-bzk]').forEach(bz => { const k = kept[bz.dataset.bzk], svg = bz.querySelector('svg.bodyfig'); if (!k || !svg) return; set(svg, k.vb); zoomed(bz, true, k.name); hint(bz); });
  }
  // Front and Back are two figures with one hint line: it follows the one that is shown
  { const side0 = ACT.bfSide; if (side0) ACT.bfSide = (el, e) => { const r = side0(el, e), w = el.closest('.bodies'), bz = w && w.querySelector(`.bz.bf-${w.dataset.side === 'b' ? 'b' : 'f'}`); if (bz) hint(bz); return r; }; }
  { const after0 = A.afterRender; A.afterRender = name => { if (after0) after0(name); restore(); }; }
  // the soreness sheet and the full-screen map are drawn in a sheet: they keep their zoom by the same box
  window.BodyZoom = { restore, out, zoomAt, forget: pre => { for (const k of Object.keys(kept)) if (k.startsWith(pre)) delete kept[k]; } };

  // ---- the small maps open full screen: the same map, big, with zoom ----
  const REG = new Map(); let rn = 0;
  function register(cfg) { rn++; REG.set(rn, cfg); if (REG.size > 30) REG.delete(REG.keys().next().value); return rn; }
  ACT.bodyFull = el => {
    const cfg = REG.get(+el.dataset.r); if (!cfg || !window.Insights || !window.Insights.bodies) return;
    const card = el.closest('.card'), h = card && card.querySelector('h3') ? card.querySelector('h3').textContent : 'Body map', w = el.closest('.bodies');
    window.BodyZoom.forget('full-');           // a new full-screen map starts with the whole body
    A.openSheet(`<h2>${A.esc(h)}</h2><p class="small muted">Tap an area to zoom in, then tap a part. Pinch to zoom, drag to look around.</p>${window.Insights.bodies(cfg.level, 'full', Object.assign({}, cfg.opt, { side: w ? w.dataset.side : '' }))}${cfg.legend || ''}`);
  };
  window.BodyZoom.register = register;
})();
