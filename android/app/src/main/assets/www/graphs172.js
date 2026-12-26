/* GymDay 1.72 · the last graphs that were still small (graphs172.js; what they have besides ins167.css is in graphs172.css).
   Every number is the one the old chart drew; the drawing is the Insights page's own (daily167.js).
   - Food → More: Eaten and burnt, two bars a day (or a week) with both numbers under them, and Body weight (graphs168.js);
   - a day's page: the week to that day, and the last 7 weigh-ins. One line each until it is tapped, so the page stays short; opened once,
     it is open on every day (meta.dxOpen);
   - Today → Last 7 days (off until it is switched on in Arrange this page): one graph, and the words above it choose which;
   - an exercise's Progress tab: In 12 weeks.
   A graph is drawn after its page is laid out, into the width it really has, and again when the letters or the screen change.
   window.__g172 = false, before the page loads: the charts of 1.71. They also stay while the redrawn Insights page is off. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, I7 = window.Ins167, DY = window.Daily, N = window.N166;
  if (!A || !S || !I7 || !I7.kit || !I7.kit.geomFor || !DY || !N || window.__g172 === false) return;
  const K = I7.kit, { $, $$, esc, ACT, VIEWS } = A, D = S.data, { ic } = N, { AX, TOP } = K, on = () => N.on() && I7.on();
  const DAY = 864e5, WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = A.MONTHS_LONG;
  const n0 = v => Math.round(v || 0).toLocaleString('en-US'), num = v => (isFinite(+v) ? +v : 0), day0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const have = a => a.filter(v => v != null), mean = a => { const b = have(a); return b.length ? b.reduce((x, y) => x + y, 0) / b.length : null; };
  const long = t => `${WDL[new Date(t).getDay()]} ${K.dd(t)} ${MONTHS[new Date(t).getMonth()]}`, days = n => `${n} day${n === 1 ? '' : 's'}`;

  // ---------------- a place for a graph, drawn once its page is laid out ----------------
  const DRAW = {}, slot = (kind, o) => `<div class="g2" data-g2="${kind}"${Object.keys(o || {}).map(k => ` data-${k}="${esc(o[k])}"`).join('')}></div>`;
  function draw(el, dir) {
    const f = DRAW[el.dataset.g2], w = Math.floor(el.clientWidth); if (!f || !(w > 100)) return;
    el.innerHTML = f(el, w); el.dataset.w = w; el.classList.remove('g7-in-l', 'g7-in-r'); if (dir && !K.calm()) { void el.offsetWidth; el.classList.add('g7-in-' + dir); }
  }
  const fill = () => { if (on()) $$('.g2[data-g2]').forEach(el => draw(el)); }, redo = (kind, dir) => $$(`.g2[data-g2="${kind}"]`).forEach(el => draw(el, dir));
  { const a0 = A.afterRender; A.afterRender = function (name) { const r = a0 ? a0.apply(this, arguments) : undefined; fill(); return r; }; }
  document.addEventListener('toggle', e => { if (e.target && e.target.open && e.target.querySelector && e.target.querySelector('.g2[data-g2]')) fill(); }, true);
  let t2 = 0; window.addEventListener('resize', () => { clearTimeout(t2); t2 = setTimeout(fill, 180); });
  try { if (document.fonts) { if (document.fonts.ready) document.fonts.ready.then(() => { K.newFont(); fill(); }); if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { K.newFont(); fill(); }); } } catch (e) { /* no font events: the first measure stays */ }

  // the parts every graph has: the dates under it, the name of that side, and the numbers
  function under(cols, geo, xname, rows) {
    const { W, G } = geo, col = W / cols.length, f = Math.min(K.fsNow(), 1.2), many = cols.length > 5;
    const NF = K.fit(cols.map(c => c.a), col - (many ? 4 : 9), Math.round((many ? 17 : 16) * f), 12, 700), DF = K.fit(cols.map(c => c.b), col - 2, Math.round((many ? 15 : 14) * f), 12, 500);
    let all = rows.map(r => r[1]), CF = K.fit([].concat(...all), col - 5, Math.round(17 * f), 11, 700);
    if (CF < 15 && all.some(r => r.some(c => /^\d,\d{3}$/.test(c)))) { all = all.map(r => r.map(c => c.replace(/^(\d),(\d{3})$/, '$1$2'))); CF = K.fit([].concat(...all), col - 5, Math.round(17 * f), 11, 700); }
    if (CF < 13) { all = rows.map(r => r[1].map(K.kform)); CF = K.fit([].concat(...all), col - 5, Math.round(17 * f), 12, 700); }
    const SF = K.fit(rows.map(r => r[0]), G + AX - 8, Math.round(14 * f), 12, 600), day = c => { const t = `<b style="font-size:${NF}px">${esc(c.a)}</b><span style="font-size:${DF}px">${esc(c.b)}</span>`; return c.act ? `<button type="button" class="g7-day${c.on ? ' on' : ''}" data-act="${c.act}" data-t="${c.t}" aria-label="${esc(c.open)}">${t}</button>` : `<span class="g7-day${c.on ? ' on' : ''}">${t}</span>`; };
    return `<div class="g7-days" style="margin-left:${G + AX}px;width:${W}px">${cols.map(day).join('')}</div>
      <div class="g7-xname" style="margin-left:${G + AX}px;width:${W}px">${esc(xname)}</div>
      ${rows.map((r, i) => `<div class="g7-strip${i ? ' g2-s2' : ''}" aria-hidden="true"><span class="g7-sl" style="width:${G + AX}px;font-size:${SF}px">${esc(r[0])}</span><span class="g7-cells" style="width:${W}px">${all[i].map(c => `<span${c === '–' ? ' class="off"' : ''} style="font-size:${CF}px">${esc(c)}</span>`).join('')}</span></div>`).join('')}`;
  }

  // ---------------- a day's page: one line that opens the graph ----------------
  const opened = () => (S.meta.dxOpen && typeof S.meta.dxOpen === 'object' ? S.meta.dxOpen : (S.meta.dxOpen = {}));
  const fold = (kind, k, t0, title, say) => { const o = !!opened()[k]; return `<div class="g2-wk${o ? ' on' : ''}" data-g="${kind}" data-k="${k}" data-t="${t0}"><button type="button" class="g2-fold" data-act="g2Fold" aria-expanded="${o}"><span class="g2-fi" aria-hidden="true">${ic('chart', 20, 2)}</span><span class="grow"><b>${esc(title)}</b><span>${esc(say)}</span></span>${ic('chevD', 22, 2)}</button>${o ? slot(kind, { k, t: t0 }) : ''}</div>`; };
  ACT.g2Fold = el => {
    const b = el.closest('.g2-wk'); if (!b) return; const { g, k, t } = b.dataset, o = !b.classList.contains('on'), was = b.querySelector('.g2');
    opened()[k] = o ? 1 : 0; S.saveMeta(); b.classList.toggle('on', o); el.setAttribute('aria-expanded', String(o)); if (was) was.remove();
    if (o) { b.insertAdjacentHTML('beforeend', slot(g, { k, t })); draw(b.querySelector('.g2')); }
  };
  /** The week to a day, for its page (daily.js weekBars): k = sleep, eaten or steps; say = its one line. */
  const week = (k, t0, say) => fold('week', k, t0, 'The week to this day', k === 'steps' && !/steps/.test(say) ? say.replace(/^(Average [\d,]+)/, '$1 steps') : say);
  DRAW.week = (el, w) => { const t = +el.dataset.t; return I7.one(el.dataset.k, { end: t, sel: t, fixed: w, high: 190, plain: true, act: 'g2Day' }).html; };
  ACT.g2Day = el => { const t = +el.dataset.t, top = A.top(); if (!(t > 0)) return; if (top && top.name === 'dayx') { if (day0(+(top.params || {}).t || Date.now()) === t) return; top.params = { t }; A.render(); } else DY.openDay(t); };

  // the last 7 weigh-ins up to that day
  const weighs = t0 => (D.body || []).filter(b => b.kg > 0 && b.t < I7.plus(t0, 1)).sort((a, b) => a.t - b.t).slice(-7), dm = t => `${K.dd(t)} ${K.mo3(t)}`;
  function weigh(t0) {
    const p = weighs(t0); if (p.length < 2) return ''; const a = p[0], b = p[p.length - 1], d = Math.round((b.kg - a.kg) * 10) / 10;
    return fold('weigh', 'weight', t0, p.length === 7 ? 'Your last 7 weigh-ins' : `Your ${p.length} weigh-ins`, d ? `${A.fmtW(Math.abs(d))} ${A.unit()} ${d > 0 ? 'more' : 'less'} than on ${dm(a.t)}` : `The same as on ${dm(a.t)}`);
  }
  DRAW.weigh = (el, w) => {
    const p = weighs(+el.dataset.t); if (p.length < 2) return ''; const u = A.unit(), vals = p.map(x => x.kg), sc = I7.scaleOf('x', vals, null, { ints: true, frac: true, minSpan: 2 }), ticks = sc.marks.map(v => (sc.step < 1 ? v.toFixed(1) : n0(v)));
    const geo = K.geomFor([{ ticks }], p.length, w, 190), cols = p.map(x => ({ a: String(K.dd(x.t)), b: K.mo3(x.t) }));
    return `<div class="g7-yname">Body weight (${u})</div>${K.plot({ vals, sc, ref: null, kind: 'line', cls: vals.map(() => 'bl'), L: { join: true }, ticks }, geo.W, geo.H, geo.G, geo.TF, geo.RF, `Body weight: ${p.map(x => `${long(x.t)} ${A.fmtW(x.kg)} ${u}`).join('; ')}`)}${under(cols, geo, `Date of weigh-in (${dm(p[0].t)} to ${dm(p[p.length - 1].t)})`, [[u, vals.map(v => A.fmtW(v))]])}`;
  };

  // ---------------- Food → More: eaten and burnt ----------------
  let wk = false, end = 0, back = 0, can = { back: false, fwd: false }, swiped = 0;
  const today = () => I7.today(), monday = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime(); };
  const goal = () => { const F = window.Food, t = F && F.targets ? F.targets(Date.now()) : null; return t && t.kcal > 0 ? t.kcal : num(D.settings.kcGoal) > 0 ? num(D.settings.kcGoal) : 0; };
  // a day's two numbers. Burnt is the whole day's (from the watch, or the everyday burn with what was done on top); a day that only knows
  // its workouts is left out next to days that know it all, so the averages compare like with like
  function twos(ts) { const C = window.Calories, a = ts.map(t => { const d = C.dayOf(t); return { t, e: d.food.length ? d.eaten : null, b: d.burnt > 0 ? d.burnt : null, all: !!d.watch || d.base != null }; }); return a; }
  function eaten() {
    const T = today(), first = DY.firstDay ? DY.firstDay() : 0, act = 'kcDay'; let ds, cols, E, B, xname, when, only;
    const count = l => { only = !l.some(d => d.all); if (!only) l.forEach(d => { if (!d.all) d.b = null; }); return l; };
    if (!wk) {
      const e = end && end < T ? end : T, sel = window.Calories.day ? window.Calories.day() : 0; ds = count(twos([6, 5, 4, 3, 2, 1, 0].map(i => I7.plus(e, -i)))); E = ds.map(d => d.e); B = ds.map(d => d.b);
      cols = ds.map(d => ({ a: K.wd(d.t), b: String(K.dd(d.t)), on: d.t === sel, t: d.t, act, open: `Show ${d.t === T ? 'today' : long(d.t)} on this page` })); xname = K.xnameDays(ds[0].t, e); when = K.rangeText(ds[0].t, e); can = { back: !first || I7.plus(e, -7) >= first, fwd: e < T };
    } else {
      const m0 = I7.plus(monday(T), -7 * (4 + 5 * back)), ws = [0, 1, 2, 3, 4].map(i => I7.plus(m0, 7 * i)), per = ws.map(m => [0, 1, 2, 3, 4, 5, 6].map(i => I7.plus(m, i)).filter(t => t <= T)); ds = count(twos([].concat(...per)));
      const of = m => ds.filter(d => d.t >= m && d.t < I7.plus(m, 7)); E = ws.map(m => mean(of(m).map(d => d.e))); B = ws.map(m => mean(of(m).map(d => d.b)));
      cols = ws.map(m => ({ a: dm(m), b: m === monday(T) ? 'so far' : days(of(m).filter(d => d.e != null).length), on: m === monday(T), t: m, act: 'g2Week', open: `Show the 7 days of the week of ${K.dd(m)} ${MONTHS[new Date(m).getMonth()]}` })); xname = 'Week starting on Monday'; const l = ds[ds.length - 1].t; when = `${dm(m0)} to ${dm(l)}`; can = { back: !first || I7.plus(m0, -1) >= first, fwd: back > 0 };
    }
    return { ds, cols, E: E.map(v => (v == null ? null : Math.round(v))), B: B.map(v => (v == null ? null : Math.round(v))), xname, when, only };
  }
  DRAW.eb = (el, w) => {
    const x = eaten(), { ds, E, B, cols } = x, g = goal(), nm = x.only ? 'In workouts' : 'Burnt', cell = v => (v == null ? '–' : n0(v)), both = ds.filter(d => d.e != null && d.b != null), nE = have(ds.map(d => d.e)).length, what = wk ? '5 weeks' : '7 days';
    const nav = (d, name, ok) => `<button type="button" class="g7-nav" data-act="g2Step" data-d="${d}" aria-label="${name}"${ok ? '' : ' disabled'}>${ic(d < 0 ? 'chevL' : 'chevR', 22, 2.2)}</button>`;
    let h = `<div class="g7-when" role="group" aria-label="Which ${what}">${nav(-1, `The ${what} before`, can.back)}<div class="g7-range" aria-live="polite">${esc(x.when)}</div>${nav(1, `The ${what} after`, can.fwd)}</div>`;
    const all = have(E.concat(B)); if (!all.length) return h + `<p class="rn-none">Nothing was logged in these ${what}.</p>`;
    const top = (c, t, v, s) => `<div><span><i class="${c}" aria-hidden="true"></i>${t}</span><b>${v == null ? '–' : n0(v)}</b><em>${v == null ? s : 'kcal a day'}</em></div>`, diff = both.length ? Math.round(mean(both.map(d => d.e - d.b))) : 0;
    h += `<div class="g2-two">${top('bl', 'Eaten', mean(ds.map(d => d.e)), 'not logged')}${top('b2', nm, mean(ds.map(d => d.b)), 'no numbers')}</div>`;
    h += K.say('', !nE ? `No food logged in these ${what}` : x.only || !both.length ? `Food logged on ${days(nE)}` : Math.abs(diff) < 30 ? `About as much eaten as burnt, on the ${days(both.length)} with both numbers` : `${n0(Math.abs(diff))} kcal a day ${diff < 0 ? 'less' : 'more'} eaten than burnt, on the ${days(both.length)} with both numbers`);
    const sc = I7.scaleOf('x', all, g || null, { zero: true, ints: true }), ticks = sc.marks.map(n0), sp = { vals: E, vals2: B, sc, ref: g ? { v: g, t: `Target ${n0(g)}` } : null, kind: 'pair', cls: [], L: {}, ticks }, geo = K.geomFor([sp], cols.length, w);
    const label = `Calories eaten and burnt, ${wk ? 'week by week, average a day' : 'each day'}: ${cols.map((c, i) => `${wk ? 'week of ' + c.a : long(c.t)} ${E[i] == null ? 'no food logged' : n0(E[i]) + ' eaten'}, ${B[i] == null ? 'nothing burnt known' : n0(B[i]) + ' burnt'}`).join('; ')}`;
    h += `<div class="g7-yname">Calories (kcal${wk ? ', average a day' : ''})</div>${K.plot(sp, geo.W, geo.H, geo.G, geo.TF, geo.RF, label)}${under(cols, geo, x.xname, [['Eaten', E.map(cell)], [x.only ? 'Gym' : 'Burnt', B.map(cell)]])}`;
    if (sp.refInKey) h += `<div class="g7-key"><span><i class="dash" aria-hidden="true"></i>${esc(sp.ref.t)}</span></div>`;
    return h + `<p class="g7-hint">${wk ? 'Tap a week to see its 7 days.' : 'Tap a day to see it on this page.'}</p>`;
  };
  /** The card on Food → More (calories.js chart()). */
  const eb = () => `<section class="card g7-card g2-card" id="kcChart" aria-label="Eaten and burnt"><div class="g7-head g8-head"><span class="g7-chip" aria-hidden="true">${ic('flame', 22)}</span><span class="grow"><b class="g7-title">Eaten and burnt</b><span class="g7-sub">${wk ? 'Calories a day, week by week' : 'Calories each day'}</span></span><button type="button" class="n-link rn-span" data-act="g2Span" aria-label="${wk ? 'Show 7 days, one day at a time' : 'Show 5 weeks, one week at a time'}">${wk ? '7 days' : '5 weeks'}</button></div>${slot('eb')}<div class="g2-end"><button type="button" class="btn" data-act="kcWeek">Weekly report</button></div></section>`;
  function reCard(dir) { const c = $('#kcChart.g2-card'); if (!c) return; c.outerHTML = eb(); bind(); redo('eb', dir); }
  function step(d) { if (d < 0 ? !can.back : !can.fwd) return; if (wk) back = Math.max(0, back + (d < 0 ? 1 : -1)); else { const e = I7.plus(end && end < today() ? end : today(), 7 * d); end = e >= today() ? 0 : e; } redo('eb', d < 0 ? 'r' : 'l'); const b = $(`#kcChart .g7-nav[data-d="${d}"]`); if (b && !b.disabled && b.focus) b.focus({ preventScroll: true }); }
  ACT.g2Step = el => step(+el.dataset.d < 0 ? -1 : 1); ACT.g2Span = () => { wk = !wk; back = 0; end = 0; reCard(); };
  ACT.g2Week = el => { if (Date.now() - swiped < 450) return; const e = I7.plus(+el.dataset.t, 6); end = e >= today() ? 0 : e; wk = false; reCard('l'); };
  // a sideways slide steps to the ones before or after, as on Insights
  function bind() {
    const c = $('#kcChart.g2-card'); if (!c || c.dataset.bound) return; c.dataset.bound = '1'; let p = null;
    c.addEventListener('pointerdown', e => { p = e.button > 0 ? null : { x: e.clientX, y: e.clientY, id: e.pointerId }; }); c.addEventListener('pointercancel', () => { p = null; });
    c.addEventListener('pointerup', e => { if (!p || p.id !== e.pointerId) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p = null; if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.8) { swiped = Date.now(); step(dx > 0 ? -1 : 1); } });
    c.addEventListener('click', e => { if (Date.now() - swiped < 450 && e.target.closest('.g7-day')) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  { const a0 = A.afterRender; A.afterRender = function () { const r = a0 ? a0.apply(this, arguments) : undefined; bind(); return r; }; }
  { const V = VIEWS.calories; if (V) { const l0 = V.leave; V.leave = function () { wk = false; end = 0; back = 0; return l0 ? l0.apply(this, arguments) : undefined; }; } }

  // ---------------- Today: the last 7 days ----------------
  let hk = '';
  /** Today's card (daily.js homeCard), when it is switched on: line = its one sentence. */
  const home = line => `<div class="card g7-card g2-card" id="diCard"><div class="g7-head g8-head"><span class="g7-chip" aria-hidden="true">${ic('chart', 22)}</span><span class="grow"><b class="g7-title">Last 7 days</b><span class="g7-sub">${esc(line)}</span></span></div>${slot('home')}<div class="rn-end"><button type="button" class="n-link" data-act="diOpen"><span>All your graphs in Insights</span>${ic('chevR', 18, 2.2)}</button></div></div>`;
  DRAW.home = (el, w) => {
    const l = DY.lanesOf(DY.daysBack(7), 4).map(x => x.L); if (!l.length) return ''; if (!l.some(L => L.k === hk)) hk = l[0].k;
    return `${l.length > 1 ? `<div class="g8-top"><div class="chips" role="group" aria-label="What the graph shows">${l.map(L => `<button type="button" class="chip${L.k === hk ? ' on' : ''}" data-act="g2Kind" data-k="${L.k}" aria-pressed="${L.k === hk}">${esc(L.name)}</button>`).join('')}</div></div>` : ''}${I7.one(hk, { fixed: w, high: 210, act: 'diDay' }).html}`;
  };
  ACT.g2Kind = el => { hk = el.dataset.k; redo('home'); };

  // ---------------- an exercise's Progress tab: in 12 weeks ----------------
  const range = id => slot('range', { id });          // (insights.js rangeCard)
  DRAW.range = (el, w) => {
    const r = window.Patterns && window.Patterns.liftRange(el.dataset.id); if (!r || r.kind !== 'range') return ''; const u = r.unit, f = v => A.fmtW(v), g = r.goal && r.goal.w <= Math.max(r.hi, r.startR) * 1.2 ? r.goal.w : 0;
    const vals = r.dots.map(p => p.v).concat(r.wk.map(x => x.lo), r.wk.map(x => x.hi), [r.startR]), sc = I7.scaleOf('x', vals, g || null, { ints: true, frac: true, minSpan: 5 }), ticks = sc.marks.map(v => (sc.step < 1 ? v.toFixed(1) : f(v)));
    const { W, H, G, TF, RF } = K.geomFor([{ ticks }], 6, w, 220), t0 = Math.min(r.now - 56 * DAY, r.dots.length ? r.dots[0].t : r.now), t1 = r.last + 84 * DAY, X = t => AX + 8 + (W - 22) * (t - t0) / (t1 - t0), Y = v => TOP + (sc.hi - v) / (sc.hi - sc.lo) * H, base = TOP + H, c = v => v.toFixed(1);
    const at = [{ t: r.last, lo: r.startR, mid: r.startR, hi: r.startR }].concat(r.wk.map(x => ({ t: r.last + x.w * 7 * DAY, lo: x.lo, mid: x.mid, hi: x.hi })));
    const marks = [{ t: r.now - 56 * DAY }, { t: r.now - 28 * DAY }, { t: r.now, now: 1 }].concat(r.wk.map(x => ({ t: r.last + x.w * 7 * DAY })));
    let s = ''; for (const v of sc.marks) s += `<line class="g7-grid" x1="${AX}" x2="${AX + W}" y1="${c(Y(v))}" y2="${c(Y(v))}"/><line class="g7-axis" x1="0" x2="${AX}" y1="${c(Y(v))}" y2="${c(Y(v))}"/>`;
    for (const m of marks) s += `<line class="${m.now ? 'g2-now' : 'g7-grid'}" x1="${c(X(m.t))}" x2="${c(X(m.t))}" y1="${TOP}" y2="${base}"/><line class="g7-axis" x1="${c(X(m.t))}" x2="${c(X(m.t))}" y1="${base}" y2="${base + 6}"/>`;
    s += `<line class="g7-axis" x1="${AX}" x2="${AX}" y1="${TOP - 8}" y2="${base}"/><line class="g7-axis" x1="${AX}" x2="${AX + W}" y1="${base}" y2="${base}"/>`;
    if (g) s += `<line class="g7-ref" x1="${AX}" x2="${AX + W}" y1="${c(Y(g))}" y2="${c(Y(g))}"/><text class="g7-reft" x="${AX + 8}" y="${c(Y(g) - 8 - RF > 0 ? Y(g) - 8 : Y(g) + RF + 3)}" font-size="${RF}">Goal ${f(g)} ${u}</text>`;
    s += `<polygon class="g2-band" points="${at.map(p => `${c(X(p.t))},${c(Y(p.hi))}`).concat(at.slice().reverse().map(p => `${c(X(p.t))},${c(Y(p.lo))}`)).join(' ')}"/><polyline class="g2-mid" points="${at.map(p => `${c(X(p.t))},${c(Y(p.mid))}`).join(' ')}"/>`;
    const rad = r.dots.length > 12 ? 5 : 6.5, xy = r.dots.map(p => [X(p.t), Y(p.v)]);          // the line only where it shows between two dots, not as a speck
    if (xy.length > 1) s += `<path class="g7-ln" d="${xy.map((q, i) => `${i && Math.hypot(q[0] - xy[i - 1][0], q[1] - xy[i - 1][1]) > 2 * rad + 10 ? 'L' : 'M'}${c(q[0])},${c(q[1])}`).join(' ')}"/>`; for (const q of xy) s += `<circle class="g7-dt" cx="${c(q[0])}" cy="${c(q[1])}" r="${rad}"/>`;
    const gut = sc.marks.map((v, i) => `<span style="top:${c(Y(v) - 10)}px;font-size:${TF}px">${esc(ticks[i])}</span>`).join(''), fs = Math.min(K.fsNow(), 1.2), lab = m => (m.now ? `<b>Today</b>` : `<b>${K.dd(m.t)}</b><span>${K.mo3(m.t)}</span>`);
    const label = `Your heaviest sets over the last 8 weeks, then where they could be: ${r.wk.map(x => `in ${x.w} weeks ${r.one || x.lo === x.hi ? 'about ' + f(x.mid) : f(x.lo) + ' to ' + f(x.hi)} ${u}`).join(', ')}`;
    const three = r.wk.map(x => (r.one || x.lo === x.hi ? f(x.mid) : `${f(x.lo)} to ${f(x.hi)}`)), RFS = K.fit(three, (w - 32) / 3 - 10, Math.round(17 * fs), 12, 700);
    // under a mark: its date, never closer than its letters are wide (a last workout some weeks ago pushes the marks together)
    let lx = -99; const dates = marks.map(m => { const x = G + X(m.t), wide = m.now ? K.tw('Today', 15 * fs, 700) : 34 * fs; if (x - lx < wide * 0.5 + 19 * fs) return ''; lx = x + (m.now ? wide * 0.5 - 17 * fs : 0); return `<span class="${m.now ? 'on' : ''}" style="left:${c(x)}px">${lab(m)}</span>`; }).join('');
    return `<div class="g7-yname">Heaviest set (${u})</div><div class="g7-plot"><div class="g7-gut" style="width:${G}px;height:${base + 6}px" aria-hidden="true">${gut}</div><svg class="g7-svg" width="${AX + W}" height="${base + 6}" viewBox="0 0 ${AX + W} ${base + 6}" role="img" aria-label="${esc(label)}" focusable="false">${s}</svg></div>
      <div class="g2-dates" aria-hidden="true" style="font-size:${Math.round(15 * fs)}px">${dates}</div><div class="g7-xname">Date (the last 8 weeks, then the next 12)</div>
      <div class="g2-3" aria-hidden="true">${r.wk.map((x, i) => `<div><span>In ${x.w} weeks</span><b style="font-size:${RFS}px">${three[i]}</b><em>${r.one || x.lo === x.hi ? u : `likely ${f(x.mid)}`}</em></div>`).join('')}</div>
      <div class="g7-key"><span><i aria-hidden="true"></i>Your heaviest sets</span><span><i class="g2-kb" aria-hidden="true"></i>Likely range</span><span><i class="dash g2-kd" aria-hidden="true"></i>Most likely</span></div>`;
  };

  // ---------------- a tile's number stays on one line, clear of its small i ("32 h 50 min" broke in two, "5 h 37 min" ran into the i) ----------------
  function tiles() {
    const l = $$('#view .stats > .stat > .v'); if (!l.length || !document.createRange) return;
    const m = l.map(v => { v.style.fontSize = ''; const r = document.createRange(); r.selectNodeContents(v); const b = r.getClientRects(); let w = 0, h = new Set(); for (const x of b) { w += x.width; h.add(Math.round(x.top)); } const cs = getComputedStyle(v); return { v, w, rows: h.size, room: v.clientWidth - (v.closest('.why') ? 6 : 0), fs: parseFloat(cs.fontSize) || 24 }; });
    for (const x of m) if (x.w > x.room && !/[a-z]{12}/i.test(x.v.textContent)) { const f = Math.max(17, Math.floor(x.fs * x.room / x.w * 2) / 2 - 0.5); if (f < x.fs) x.v.style.fontSize = f + 'px'; }
  }
  { const a0 = A.afterRender; A.afterRender = function (name) { const r = a0 ? a0.apply(this, arguments) : undefined; if (N.on()) tiles(); return r; }; }

  window.Graph172 = { on, week, weigh, eb, home, range, fill, state: () => ({ wk, end, back, hk, can: Object.assign({}, can) }), reset: () => { wk = false; end = 0; back = 0; hk = ''; }, eaten };
})();
