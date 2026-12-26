/* GymDay 1.69 · Your nights on Recovery, drawn like Insights (nights169.js). Three small charts one under another become one large graph, and the words above it choose
   what it shows: sleep, resting heart rate or HRV. Both its sides are named, the marks are round numbers, and each night's number stands under its
   day. 7 nights, or 5 weeks; the arrows by the dates, or a sideways slide, go to the ones before; a tap on a day opens it.
   The drawing and every number are the Insights page's own (daily167.js: Ins167.one). Nothing is stored.
   window.__nights169 = false: the three charts of 1.66.1. They also stay while the redrawn Insights page is off. */
(function () {
  'use strict';
  const A = window.App, I7 = window.Ins167, N = window.N166;
  if (!A || !I7 || !I7.one || !N) return;
  const { $, esc, ACT } = A, { ic } = N, on = () => window.__nights169 !== false && N.on() && I7.on();
  const KS = [['sleep', 'Sleep'], ['rest', 'Resting heart'], ['hrv', 'HRV']], calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let k = 'sleep', week = false, end = 0, back = 0, fixed = 0, vw = 0, used = 0, fixing = false, dir = '', swiped = 0, seen = null;          // seen: { at, l }: which measures the last 5 weeks have
  const opt = o => Object.assign({ week, end, back, fixed: vw === window.innerWidth ? fixed : 0, act: 'rnDay', wact: 'rnWeek' }, o || {});
  // the measures that have anything in the last 5 weeks (looked up again when the log changes, at most every 3 s)
  function kinds() {
    if (seen && Date.now() - seen.at < 3000) return seen.l;
    const l = KS.filter(([x]) => { try { return !!I7.one(x, { week: true, back: 0 }).spec; } catch (e) { return false; } }).map(x => x[0]); seen = { at: Date.now(), l }; return l;
  }
  // o: { watch, need, night(t), debtLine(hours, need) } from progress.js
  function card(o) {
    const l = kinds(); if (!l.length) return '';          // nothing in 5 weeks: progress.js says what will show here
    if (!l.includes(k)) k = l[0]; const g = I7.one(k, opt()); used = g.used;
    const nav = (d, name, can) => `<button type="button" class="g7-nav" data-act="rnStep" data-d="${d}" aria-label="${name}"${can ? '' : ' disabled'}>${ic(d < 0 ? 'chevL' : 'chevR', 22, 2.2)}</button>`, what = week ? '5 weeks' : '7 nights';
    let more = '';
    if (!week) {          // blood oxygen and breathing: the averages of the nights shown, as before
      const e = end && end < I7.today() ? end : I7.today(), ns = [6, 5, 4, 3, 2, 1, 0].map(i => o.night(I7.plus(e, -i))), avg = f => { const b = ns.map(f).filter(v => v > 0); return b.length ? b.reduce((x, y) => x + y, 0) / b.length : 0; }, ox = avg(n => n.spo2 || 0), br = avg(n => n.br || 0);
      if (k === 'sleep' && g.vals.length) more += o.debtLine(g.vals, o.need);
      if (ox || br) more += `<p class="rn-x">${ox ? `Blood oxygen: average <b>${Math.round(ox)}%</b>` : ''}${ox && br ? ' · ' : ''}${br ? `Breathing: average <b>${Math.round(br * 10) / 10}</b> a minute` : ''}</p>`;
    }
    if (k !== 'sleep') more += '<p class="rn-x dim">A higher HRV and a lower resting heart rate than usual mostly mean you are well recovered. Watches measure these differently, so compare with your own usual.</p>';
    const anim = dir && !calm() ? ' g7-in-' + dir : ''; dir = '';
    return `<section class="card g7-card g8-card0 rn-card" id="rcTrend" aria-label="Your nights"><div class="g7-head g8-head"><span class="g7-chip" aria-hidden="true">${ic(k === 'sleep' ? 'moon' : 'heart', 22)}</span><span class="grow"><b class="g7-title">Your nights</b><span class="g7-sub">${esc(g.sub)}</span></span><button type="button" class="n-link rn-span" data-act="rnSpan" data-v="${week ? 'd' : 'w'}" aria-label="${week ? 'Show 7 nights, one point a night' : 'Show 5 weeks, one point a week'}">${week ? '7 nights' : '5 weeks'}</button></div>
      ${l.length > 1 ? `<div class="g8-top"><div class="chips" role="group" aria-label="What the graph shows">${KS.filter(x => l.includes(x[0])).map(([x, t]) => `<button type="button" class="chip${x === k ? ' on' : ''}" data-act="rnKind" data-k="${x}" aria-pressed="${x === k}">${t}</button>`).join('')}</div></div>` : ''}
      <div class="g7-when g8-when" role="group" aria-label="Which ${what}">${nav(-1, `The ${what} before`, g.canBack)}<div class="g7-range" aria-live="polite">${esc(g.when)}</div>${nav(1, `The ${what} after`, g.canFwd)}</div>
      <div class="rn-pic${anim}">${g.html || `<p class="rn-none">Nothing was logged in these ${what}.</p>`}</div>${more}
      ${window.Daily && window.Daily.openAt ? `<div class="rn-end"><button type="button" class="n-link" data-act="rcOpenIns" id="rcOpenIns"><span>All your graphs in Insights</span>${ic('chevR', 18, 2.2)}</button></div>` : ''}</section>`;
  }
  const redraw = () => { const y = window.scrollY; A.rerender(); window.scrollTo(0, y); };
  function step(d) {
    const g = I7.one(k, opt()); if (d < 0 ? !g.canBack : !g.canFwd) return false;
    if (week) back = Math.max(0, back + (d < 0 ? 1 : -1)); else { const e = I7.plus(end && end < I7.today() ? end : I7.today(), 7 * d); end = e >= I7.today() ? 0 : e; }
    dir = d < 0 ? 'r' : 'l'; redraw(); return true;
  }
  ACT.rnStep = el => { const d = +el.dataset.d < 0 ? -1 : 1; step(d); const b = $(`#rcTrend .g7-nav[data-d="${d}"]`); if (b && !b.disabled && b.focus) b.focus({ preventScroll: true }); };
  ACT.rnKind = el => { if (KS.some(x => x[0] === el.dataset.k)) k = el.dataset.k; redraw(); };
  ACT.rnSpan = el => { const w = el.dataset.v === 'w'; if (w === week) return; week = w; if (w) back = 0; else end = 0; redraw(); };
  ACT.rnDay = el => { if (Date.now() - swiped < 450) return; if (window.Daily && window.Daily.openDay) window.Daily.openDay(+el.dataset.t); };
  ACT.rnWeek = el => { if (Date.now() - swiped < 450) return; const e = I7.plus(+el.dataset.t, 6); end = e >= I7.today() ? 0 : e; week = false; redraw(); };
  // the real width of the card's inside, once: the letters and the plot are then drawn to the pixel. And a sideways slide steps, as on Insights
  function after() {
    const c = $('#rcTrend.rn-card'); if (!c) return;
    if (!c.dataset.bound) {
      c.dataset.bound = '1'; let p = null;
      c.addEventListener('pointerdown', e => { p = e.button > 0 ? null : { x: e.clientX, y: e.clientY, id: e.pointerId }; }); c.addEventListener('pointercancel', () => { p = null; });
      c.addEventListener('pointerup', e => { if (!p || p.id !== e.pointerId) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p = null; if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.8) { swiped = Date.now(); step(dx > 0 ? -1 : 1); } });
    }
    const r = c.querySelector('.g7-plot'); if (!r || fixing) return; const w = Math.round(r.clientWidth);
    if (w > 0 && Math.abs(w - used) > 1) { fixed = w; vw = window.innerWidth; fixing = true; try { redraw(); } finally { fixing = false; } }
  }
  { const a0 = A.afterRender; A.afterRender = function (name) { const r = a0 ? a0.apply(this, arguments) : undefined; if (on() && name === 'recovery') after(); return r; }; }
  const V = A.VIEWS && A.VIEWS.recovery; if (V) { const l0 = V.leave; V.leave = function () { end = 0; back = 0; seen = null; return l0 ? l0.apply(this, arguments) : undefined; }; }          // opened again: the newest nights
  let t = 0; const again = () => { if (on() && !fixing && $('#rcTrend.rn-card')) { fixed = 0; redraw(); } };
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(again, 180); });
  try { if (document.fonts) { if (document.fonts.ready) document.fonts.ready.then(again); if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', again); } } catch (e) { /* no font events: the first measure stays */ }
  window.Nights169 = { on, card, state: () => ({ k, week, end, back }), reset: () => { k = 'sleep'; week = false; end = 0; back = 0; fixed = 0; seen = null; } };
})();
