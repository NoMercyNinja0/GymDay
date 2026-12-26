/* GymDay 1.68 · the Insights graph for the other charts (graphs168.js).
   Two charts were still a small line with three
   marks and two dates in 11 px letters: Body weight (Progress → Body weight), Measurements, and an exercise's Progress tab. They get
   the same graph.
   A graph shows at most 7 points (weigh-ins, or workouts), the newest 7 first. The arrows by the dates, or a sideways slide, go to the
   7 before. Both axes are named, the marks are round numbers, and each point's number stands under its date, so nothing has to be
   read off the line (the old "slide a finger along the chart" is not needed). A tap on a workout's date opens that workout.
   The drawing is the Insights page's own (daily167.js, Ins167.kit). Every number is the one the old chart drew.
   Off: window.__gr168 = false gives the 1.67 charts back. They also stay while the redrawn Insights page is off. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, I7 = window.Ins167;
  if (!A || !A.VIEWS || !S || !I7 || !I7.kit) return;
  const K = I7.kit, { $$, esc, ACT, VIEWS } = A, D = S.data;
  const on = () => window.__gr168 !== false && I7.on();
  const MONTHS = A.MONTHS_LONG || ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dd = t => new Date(t).getDate(), mo3 = t => MONTHS[new Date(t).getMonth()].slice(0, 3), yr = t => new Date(t).getFullYear();
  const dateShort = t => `${dd(t)} ${mo3(t)}${yr(t) !== new Date().getFullYear() ? ' ' + yr(t) : ''}`;
  const dateLong = t => `${WDL[new Date(t).getDay()]} ${dd(t)} ${MONTHS[new Date(t).getMonth()]}${yr(t) !== new Date().getFullYear() ? ' ' + yr(t) : ''}`;
  const n0 = v => Math.round(v || 0).toLocaleString('en-US');
  const PER = 7;
  const back = {}, shown = {}, can = {};          // for each graph: how many steps of 7 it is back, what it is of (another exercise starts at the newest again), and whether a step is possible
  let fix = null, used = 0, fixing = false, dir = '', swiped = 0;

  // which points are in the picture: the newest 7; each step back shows the 7 before; the oldest picture is the first 7
  function frame(id, of, n) {
    if (shown[id] !== of) { shown[id] = of; back[id] = 0; }
    const most = Math.max(0, Math.ceil((n - PER) / PER)), b = Math.min(back[id] || 0, most); back[id] = b;
    let i1 = n - b * PER, i0 = Math.max(0, i1 - PER);
    if (i1 - i0 < PER && n >= PER) { i0 = 0; i1 = PER; }
    can[id] = { back: b < most, fwd: b > 0 };
    return { i0, i1, canBack: b < most, canFwd: b > 0 };
  }
  // as wide as the card allows: the card reaches 12 px past the page's margin on each side, as on Insights
  function geom(ticks, ctx) {
    const v = document.getElementById('view'), cs = v ? getComputedStyle(v) : null, content = (v ? v.clientWidth : window.innerWidth) - (cs ? (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) : 32);
    const inner = fix && fix.ctx === ctx && fix.vw === window.innerWidth ? fix.w : Math.max(236, content + 10); used = inner;
    const f = Math.min(K.fsNow(), 1.2), TF = Math.round(16 * f), RF = TF;
    const G = Math.max(38, Math.ceil(Math.max(0, ...ticks.map(t => K.tw(t, TF, 600)))) + 9);
    const W = Math.max(150, Math.floor(inner - G - K.AX)), H = Math.max(240, Math.min(360, Math.round(W * 1.06)));
    return { W, H, G, TF, RF };
  }
  /* one graph card.
     o: id (which graph), of (what it shows: another one starts at the newest again), ctx (the page, for its width), cardId, icon, title,
        sub, top (HTML under the head: the choice of what is plotted), num, note, tone, words, arrow, yname, xname, strip,
        pts [{ t, v, id }], tick(v, step), cell(v), said(v), act + openWord (a tap on a date), scale (for scaleOf) */
  function gcard(o) {
    const n = o.pts.length, fr = frame(o.id, o.of, n), pts = o.pts.slice(fr.i0, fr.i1), vals = pts.map(p => p.v), m = pts.length;
    const sc = I7.scaleOf('x', vals, null, o.scale || { ints: true, frac: true }), ticks = sc.marks.map(v => o.tick(v, sc.step));
    const sp = { vals, sc, ref: null, kind: 'line', cls: vals.map(() => 'bl'), L: { join: true }, ticks };
    const { W, H, G, TF, RF } = geom(ticks, o.ctx), col = W / m, f = Math.min(K.fsNow(), 1.2);
    const cols = pts.map(p => ({ a: String(dd(p.t)), b: mo3(p.t), say: dateLong(p.t), id: p.id }));
    const NF = K.fit(cols.map(c => c.a), col - 4, Math.round(17 * f), 12, 700), DF = K.fit(cols.map(c => c.b), col - 2, Math.round(15 * f), 12, 500);
    let cells = vals.map(o.cell), CF = K.fit(cells, col - 5, Math.round(17 * f), 11, 700);
    if (CF < 15 && cells.some(c => /^\d,\d{3}$/.test(c))) { cells = cells.map(c => c.replace(/^(\d),(\d{3})$/, '$1$2')); CF = K.fit(cells, col - 5, Math.round(17 * f), 11, 700); }
    if (CF < 13) { cells = vals.map(o.cell).map(K.kform); CF = K.fit(cells, col - 5, Math.round(17 * f), 12, 700); }
    const SF = K.fit([o.strip], G + K.AX - 8, Math.round(14 * f), 12, 600);
    const range = `${dateShort(pts[0].t)} to ${dateShort(pts[m - 1].t)}`;
    const label = `${o.title}: ${o.words}. ${cols.map((c, i) => `${c.say} ${o.said(vals[i])}`).join('; ')}`;
    const anim = dir && !K.calm() ? ' g7-in-' + dir : ''; dir = '';
    const nav = (d, name, can) => `<button type="button" class="g7-nav" data-act="g8Step" data-g="${esc(o.id)}" data-d="${d}" aria-label="${name}"${can ? '' : ' disabled'}>${K.ic(d < 0 ? 'chevL' : 'chevR', 22, 2.2)}</button>`;
    const pager = n > PER ? `<div class="g7-when g8-when" role="group" aria-label="Which ${PER} of the ${n}">${nav(-1, `The ${PER} before`, fr.canBack)}<div class="g7-range" aria-live="polite">${esc(range)}</div>${nav(1, `The ${PER} after`, fr.canFwd)}</div>` : '';
    const day = c => { const inner = `<b style="font-size:${NF}px">${esc(c.a)}</b><span style="font-size:${DF}px">${esc(c.b)}</span>`;
      return o.act && c.id ? `<button type="button" class="g7-day" data-act="${o.act}" data-id="${esc(c.id)}" aria-label="${esc(`${o.openWord} ${c.say}`)}">${inner}</button>` : `<span class="g7-day">${inner}</span>`; };
    const hint = [o.act ? o.hint : '', n > PER ? `Slide the graph sideways, or use the arrows, for the ${PER} before.` : ''].filter(Boolean).join(' ');
    return `<section class="card g7-card g8-card"${o.cardId ? ` id="${o.cardId}"` : ''} data-g8="${esc(o.id)}">
      <div class="g7-head g8-head"><span class="g7-chip" aria-hidden="true">${K.ic(o.icon || 'chart', 22)}</span><span class="grow"><b class="g7-title">${esc(o.title)}</b><span class="g7-sub">${esc(o.sub || '')}</span></span></div>${o.top ? `<div class="g8-top">${o.top}</div>` : ''}
      <div class="g7-big"><b>${esc(o.num)}</b><span>${esc(o.note || '')}</span></div>${K.say(o.tone || '', o.words, o.arrow)}${pager}
      <div class="g8-pic${anim}"><div class="g7-yname">${esc(o.yname)}</div>
      ${K.plot(sp, W, H, G, TF, RF, label)}
      <div class="g7-days" style="margin-left:${G + K.AX}px;width:${W}px">${cols.map(day).join('')}</div>
      <div class="g7-xname" style="margin-left:${G + K.AX}px;width:${W}px">${esc(`${o.xname} (${range})`)}</div>
      <div class="g7-strip" aria-hidden="true"><span class="g7-sl" style="width:${G + K.AX}px;font-size:${SF}px">${esc(o.strip)}</span><span class="g7-cells" style="width:${W}px">${cells.map(c => `<span style="font-size:${CF}px">${esc(c)}</span>`).join('')}</span></div></div>
      ${hint ? `<p class="g7-hint">${esc(hint)}</p>` : ''}${o.end || ''}</section>`;
  }
  const tickKg = (v, step) => (step < 1 ? v.toFixed(1) : n0(v));

  // ---------- Body weight: one point a weigh-in, the 60 newest as before ----------
  function body(x) {          // x (1.72): the same graph on another page (Food → More), under its own name
    const list = (D.body || []).slice().sort((a, b) => a.t - b.t).slice(-60); if (list.length < 2) return '';
    const u = A.unit(), w = A.fmtW, pts = list.map(p => ({ t: p.t, v: p.kg })), first = pts[0], last = pts[pts.length - 1], d = Math.round((last.v - first.v) * 10) / 10;
    return gcard(Object.assign({ id: 'body', of: 'body', ctx: 'body', icon: 'scale', title: 'Weigh-ins', sub: pts.length > PER ? `${pts.length} in all, ${PER} in the picture` : `${pts.length} in all`, pts,
      num: `${w(last.v)} ${u}`, note: 'latest weigh-in', tone: '', arrow: d > 0 ? '↑' : d < 0 ? '↓' : '→',
      words: d ? `${w(Math.abs(d))} ${u} ${d > 0 ? 'more' : 'less'} than on ${dateShort(first.t)}` : `The same as on ${dateShort(first.t)}`,
      yname: `Body weight (${u})`, xname: 'Date of weigh-in', strip: u, tick: tickKg, cell: v => w(v), said: v => `${w(v)} ${u}`, scale: { ints: true, frac: true, minSpan: 2 } }, x || {}));
  }
  if (VIEWS.body) { const h0 = VIEWS.body.html;
    VIEWS.body.html = function (p) {
      const h = h0.call(this, p); if (!on()) return h;
      const at = h.indexOf('aria-label="Body weight chart"'); if (at < 0) return h;
      const a = h.lastIndexOf('<div class="card">', at), e = h.indexOf('</p></div>', at), g = a >= 0 && e > at ? body() : '';
      return g ? h.slice(0, a) + g + h.slice(e + '</p></div>'.length) : h;
    }; }

  // ---------- Measurements: one point each time the tape was used, for the place chosen (progress.js draws the page) ----------
  function measure(site) {
    const u = D.settings.lenUnit === 'in' ? 'in' : 'cm', w = A.fmtW, list = (D.meas || []).filter(m => m.site === site).sort((a, b) => a.t - b.t).slice(-60); if (list.length < 2) return '';
    const pts = list.map(p => ({ t: p.t, v: p.v })), first = pts[0], last = pts[pts.length - 1], d = Math.round((last.v - first.v) * 10) / 10;
    return gcard({ id: 'meas', of: 'meas|' + site, ctx: 'meas', icon: 'ruler', title: site, sub: pts.length > PER ? `Measured ${pts.length} times, ${PER} in the picture` : `Measured ${pts.length} times`, pts,
      num: `${w(last.v)} ${u}`, note: 'latest', tone: '', arrow: d > 0 ? '↑' : d < 0 ? '↓' : '→',
      words: d ? `${w(Math.abs(d))} ${u} ${d > 0 ? 'more' : 'less'} than on ${dateShort(first.t)}` : `The same as on ${dateShort(first.t)}`,
      yname: `${site} (${u})`, xname: 'Date measured', strip: u, tick: tickKg, cell: v => w(v), said: v => `${w(v)} ${u}`, scale: { ints: true, frac: true, minSpan: 2 } });
  }
  if (VIEWS.measure) { const h0 = VIEWS.measure.html;
    VIEWS.measure.html = function (p) {
      const h = h0.call(this, p); if (!on()) return h;
      const m = /<svg class="chart"[^>]*? aria-label="([^"]+) chart"/.exec(h); if (!m) return h;
      const at = m.index, a = h.lastIndexOf('<div class="card">', at), e = h.indexOf('</p></div>', at), site = m[1].replace(/&amp;/g, '&'), g = a >= 0 && e > at ? measure(site) : '';
      return g ? h.slice(0, a) + g + h.slice(e + '</p></div>'.length) : h;
    }; }

  // ---------- an exercise's Progress tab: one point a workout (app.js chartCard hands over what it would have drawn) ----------
  const YN = { top: 'Heaviest set', e: 'Estimated one-rep max', vol: 'Total lifted' }, SUB = { top: 'The heaviest set of each workout', e: 'The estimated one-rep max of each workout', vol: 'The weight lifted in each workout' };
  function exercise(o) {
    const { ex, m, metrics, timed, unit: u, fmt } = o; if (!ex || !o.pts || o.pts.length < 2) return '';
    // a point is drawn at the number written under it: fmt rounds to half a kilo (a total to a whole one), so the point does too
    const pts = o.pts.map(p => Object.assign({}, p, { v: m === 'vol' ? Math.round(p.v) : Math.round(p.v * 2) / 2 }));
    const first = pts[0], last = pts[pts.length - 1], d = last.v - first.v, when = t => { const x = A.fmtDate(t); return /^(Today|Yesterday)$/.test(x) ? x.toLowerCase() : 'on ' + x; };
    const chips = metrics.length > 1 ? `<div class="chips" style="margin-bottom:0">${metrics.map(x => `<button class="chip ${m === x[0] ? 'on' : ''}" data-act="chartMetric" data-m="${x[0]}"${m === x[0] ? ' aria-pressed="true"' : ' aria-pressed="false"'}>${x[1]}</button>`).join('')}</div>` : '';
    // totals that are all the same still get marks a round step apart, not one kilo (11,999 / 12,000 / 12,001): they span a tenth of the total or more
    return gcard({ id: 'ex', of: ex.id + '|' + m, end: m === 'e' ? srcLine('orm') : '', ctx: 'ex', cardId: 'chartCard', icon: 'chart', title: 'Progress', sub: `${timed ? 'The longest of each workout' : SUB[m] || SUB.top} · ${pts.length} workouts`, top: chips, pts,
      num: `${fmt(last.v)} ${u}`, note: 'latest workout', tone: d > 0 ? 's' : '', arrow: d > 0 ? '↑' : d < 0 ? '↓' : '→',
      words: d ? `${fmt(Math.abs(d))} ${u} ${d > 0 ? 'more' : 'less'} than ${when(first.t)}` : `The same as ${when(first.t)}`,
      yname: `${timed ? 'Longest' : YN[m] || YN.top} (${u})`, xname: 'Date of workout', strip: u, tick: m === 'vol' ? v => n0(v) : tickKg, cell: v => fmt(v), said: v => `${fmt(v)} ${u}`,
      scale: { ints: true, frac: m !== 'vol', minSpan: m === 'vol' ? Math.max(10, last.v * 0.1) : 5 }, act: 'g8Open', openWord: 'Open the workout of', hint: 'Tap a date to open that workout.' });
  }

  // a page that is closed and opened again starts at the newest 7 once more
  for (const [name, id] of [['body', 'body'], ['measure', 'meas'], ['exercise', 'ex'], ['calories', 'kcw']]) { const V = VIEWS[name]; if (!V) continue; const l0 = V.leave; V.leave = function (p) { delete back[id]; delete shown[id]; delete can[id]; if (l0) return l0.call(this, p); }; }

  // ---------- steps, slides, and the real width ----------
  function step(id, d) {
    const c = can[id]; if (!c || (d < 0 ? !c.back : !c.fwd)) return false;          // nothing on that side
    back[id] = (back[id] || 0) + (d < 0 ? 1 : -1); dir = d < 0 ? 'r' : 'l'; A.rerender(); dir = '';
    return true;
  }
  ACT.g8Step = el => { const g = el.dataset.g, d = +el.dataset.d < 0 ? -1 : 1, y = window.scrollY; if (step(g, d)) window.scrollTo(0, y); const b = document.querySelector(`.g8-card[data-g8="${g}"] .g7-nav[data-d="${d}"]`); if (b && !b.disabled && b.focus) b.focus({ preventScroll: true }); };
  ACT.g8Open = el => { if (Date.now() - swiped < 450) return; if (ACT.openSession) ACT.openSession(el); };
  function bind(card) {
    let p = null;
    card.addEventListener('pointerdown', e => { p = e.button > 0 ? null : { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    card.addEventListener('pointerup', e => { if (!p || p.id !== e.pointerId) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p = null;
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.8) { swiped = Date.now(); const y = window.scrollY; if (step(card.dataset.g8, dx > 0 ? -1 : 1)) window.scrollTo(0, y); } });
    card.addEventListener('pointercancel', () => { p = null; });
  }
  function after() {
    const cards = $$('.g8-card'); if (!cards.length) return;
    cards.forEach(c => { if (!c.dataset.bound) { c.dataset.bound = '1'; bind(c); } });
    // the real width of the card's inside, once: the letters and the plot are then drawn to the pixel
    const r = cards[0].querySelector('.g7-plot');
    if (r && !fixing) { const w = Math.round(r.clientWidth), g = cards[0].dataset.g8, ctx = g === 'body' || g === 'meas' || g === 'kcw' ? g : 'ex'; if (w > 0 && Math.abs(w - used) > 1) { fix = { ctx, vw: window.innerWidth, w }; fixing = true; try { A.rerender(); } finally { fixing = false; } } }
  }
  { const a0 = A.afterRender; A.afterRender = name => { if (a0) a0(name); if (on()) after(); }; }
  const again = () => { if (on() && !fixing && document.querySelector('.g8-card')) { fix = null; A.rerender(); } };
  let rsT = 0; window.addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(again, 180); });
  try { if (document.fonts) { if (document.fonts.ready) document.fonts.ready.then(() => { K.newFont(); again(); }); if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { K.newFont(); again(); }); } } catch (e) { /* no font events: the first measure stays */ }

  window.Graph168 = { on, body, measure, exercise, state: () => ({ back: Object.assign({}, back), fix }), reset: () => { for (const k in back) delete back[k]; fix = null; } };
})();
