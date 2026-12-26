/* GymDay 1.67 · Insights, redrawn (daily167.js).
   The page, top to bottom: 7 days | 5 weeks · the dates with ‹ › (a graph also slides sideways to the week before) · a summary,
   one row a measure · one graph card a measure (the four main ones first, the rest under "Show N more graphs").
   A graph card: what is plotted, the big number, one sentence, the NAME of the upright axis, the plot with four to six marks and a
   faint grid, a dashed line with its name written on it, the days written out under it with the name of that axis, and a row with
   each day's number. A dot's colour is its zone (daily.js: zonesOf, zstat); training is bars. Over 5 weeks there is one point a
   week, Monday to Sunday (training: one block a workout), and a tap on a week opens its seven days.
   Every number comes from Daily.facts and Daily.LANES, as on the page before. Nothing is stored but the tab (meta.diN, as before).
   Off: window.__ins167 = false gives the 1.66.1 page back. With the old look, or with the clean charts off, that page stays too. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, DY = window.Daily;
  if (!A || !A.VIEWS || !A.VIEWS.insights || !S || !DY || !DY.zonesOf) return;
  const { $, $$, esc, ACT, VIEWS } = A, D = S.data, M = S.meta;
  const on = () => window.__ins167 !== false && !!DY.clean && DY.clean();
  const NI = () => window.N166;
  const ic = (n, s, w) => (NI() ? NI().ic(n, s, w) : '');
  const n0 = v => Math.round(v || 0).toLocaleString('en-US');
  const day0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const plus = (t0, n) => { const d = new Date(t0); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };
  const hm = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h${r ? ' ' + r + ' min' : ''}` : `${r} min`; };
  const hs = m => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m}m`; };      // inside a graph: 6h51
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = A.MONTHS_LONG || ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const mo3 = t => MONTHS[new Date(t).getMonth()].slice(0, 3), dd = t => new Date(t).getDate(), wd = t => WD[new Date(t).getDay()];
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const have = a => a.filter(v => v != null);
  const sum = a => have(a).reduce((x, y) => x + y, 0);
  const mean = a => { const b = have(a); return b.length ? b.reduce((x, y) => x + y, 0) / b.length : null; };
  const cap1 = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const fsNow = () => (window.Look && window.Look.fsNow ? window.Look.fsNow() : 1);
  const today = () => day0(Date.now());
  const weekGoal = () => (D.settings.weekGoal == null ? 3 : +D.settings.weekGoal || 0);
  const monday = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime(); };
  const MAIN = ['sleep', 'train', 'eaten', 'ready'];
  const unit = () => (A.unit ? A.unit() : 'kg');
  const META = {
    sleep: { ic: 'moon', sub: 'Hours slept each night', y: 'Hours slept', strip: 'Slept', note: 'average a night', wsub: 'Hours a night, week by week', wy: 'Hours slept (average a night)', per: 'night' },
    train: { ic: 'dumbbell', sub: 'Minutes of training each day', y: 'Minutes of training', strip: 'Minutes', wsub: 'Workouts in each week', wy: 'Workouts in the week', per: 'day' },
    eaten: { ic: 'food', sub: 'Calories eaten each day', y: 'Calories eaten (kcal)', strip: 'Eaten', note: 'average a day', wsub: 'Calories a day, week by week', wy: 'Calories eaten (kcal, average a day)', per: 'day' },
    protein: { ic: 'drop', sub: 'Protein eaten each day', y: 'Protein (g)', strip: 'Protein', note: 'average a day', wsub: 'Protein a day, week by week', wy: 'Protein (g, average a day)', per: 'day' },
    steps: { ic: 'walk', sub: 'Steps each day', y: 'Steps', strip: 'Steps', note: 'average a day', wsub: 'Steps a day, week by week', wy: 'Steps (average a day)', per: 'day' },
    burnt: { ic: 'flame', sub: 'Calories burnt each day', y: 'Calories burnt (kcal)', strip: 'Burnt', note: 'average a day', wsub: 'Calories burnt a day, week by week', wy: 'Calories burnt (kcal, average a day)', per: 'day' },
    ready: { ic: 'bolt', sub: 'Readiness score each day', y: 'Readiness score', strip: 'Score', note: 'average, out of 100', wsub: 'Readiness, week by week', wy: 'Readiness score (average)', per: 'day' },
    rest: { ic: 'heart', sub: 'Resting heart rate each day', y: 'Resting heart rate (bpm)', strip: 'bpm', note: 'average', wsub: 'Resting heart rate, week by week', wy: 'Resting heart rate (bpm, average)', per: 'day' },
    hrv: { ic: 'heart', sub: 'Heart rate variability each day', y: 'HRV (ms)', strip: 'ms', note: 'average', wsub: 'HRV, week by week', wy: 'HRV (ms, average)', per: 'day' },
    weight: { ic: 'scale', sub: 'Body weight at each weigh-in', y: () => `Body weight (${unit()})`, strip: () => unit(), note: 'latest weigh-in', wsub: 'Body weight, week by week', wy: () => `Body weight (${unit()}, last of the week)`, per: 'time' },
  };
  const txt = v => (typeof v === 'function' ? v() : v);
  const INTS = { train: 1, eaten: 1, protein: 1, steps: 1, burnt: 1, ready: 1, rest: 1, hrv: 1, weight: 1 };      // steps of 1, 2 or 5 (weight: also tenths)

  // ---------- what is shown: the tab, the last of the 7 days, how many blocks of 5 weeks back ----------
  const tab = () => (M.diN === 30 ? 'w' : 'd');
  let end7 = 0, wk0 = 0, dir = '', swiped = 0;
  let innerFix = 0, innerUsed = 0, fixing = false;
  const endDay = () => (end7 && end7 < today() ? end7 : today());
  const daysOf = e => { const out = []; for (let i = 6; i >= 0; i--) out.push(DY.facts(plus(e, -i), true)); return out; };
  function weeksOf(back) {
    const m0 = monday(today()), first = plus(m0, -7 * (4 + 5 * back)), t1 = today(), out = [];
    for (let i = 0; i < 5; i++) { const t = plus(first, 7 * i), days = []; for (let d = 0; d < 7; d++) { const x = plus(t, d); if (x <= t1) days.push(DY.facts(x, true)); } out.push({ t, days, cur: t === m0 }); }
    return out;
  }

  // ---------- letters as big as their column allows (measured, not guessed) ----------
  let cv = null, fam = '';
  function tw(text, size, weight) {
    try {
      if (!cv) { cv = document.createElement('canvas').getContext('2d'); fam = getComputedStyle(document.body).fontFamily || 'sans-serif'; }
      cv.font = `${weight || 600} ${size}px ${fam}`; return cv.measureText(String(text)).width;
    } catch (e) { return String(text).length * size * 0.58; }
  }
  const fit = (texts, room, max, min, weight) => { let s = max; while (s > min && Math.max(0, ...texts.map(t => tw(t, s, weight))) > room) s -= 1; return s; };

  // ---------- the marks of the upright axis: round numbers, never more than six, the dashed line never on the frame ----------
  const r6 = v => Math.round(v * 1e6) / 1e6;
  function niceStep(raw, ints) { if (!(raw > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p, c = ints ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10]; return r6((c.find(x => x >= f - 1e-9) || 10) * p); }
  function scaleOf(k, vals, ref, o) {
    o = o || {}; const hv = have(vals); let lo = hv.length ? Math.min(...hv) : 0, hi = hv.length ? Math.max(...hv) : 1;
    if (ref != null) { lo = Math.min(lo, ref); hi = Math.max(hi, ref); }
    if (o.zero) lo = 0;
    const list = o.count ? [1, 2, 5, 10, 20, 50] : k === 'sleep' ? [0.5, 1, 2, 3, 4, 6] : o.mins ? [5, 10, 15, 20, 30, 60, 90, 120, 180, 240, 360] : null;
    let step = list ? list[0] : niceStep(Math.max(hi - lo, o.minSpan || 0) / 4, o.ints); if (o.ints && !o.frac && step < 1) step = 1;
    let a, b;
    const frame = () => {
      a = Math.floor(lo / step + 1e-9) * step; b = Math.ceil(hi / step - 1e-9) * step;
      if (b - a < step * 2 - 1e-9) { b += step; if (!o.zero && b - a < step * 2 - 1e-9) a -= step; }
      if (!o.zero && lo - a < step * 0.12) a -= step;                         // a dot is not drawn on the lower axis
      if (ref != null) { if (!o.zero && Math.abs(ref - a) < 1e-9) a -= step; if (Math.abs(ref - b) < 1e-9) b += step; }
      if (o.floor != null && a < o.floor) a = o.floor; if (o.cap != null && b > o.cap) b = o.cap;
      a = r6(a); b = r6(b);
    };
    frame();
    for (let i = 0; i < 12 && (b - a) / step > 5 + 1e-9; i++) { step = list ? (list[list.indexOf(step) + 1] || step * 2) : niceStep(step * 1.01, o.ints); frame(); }
    const marks = []; for (let v = a; v <= b + 1e-9; v = r6(v + step)) marks.push(v);
    return { lo: a, hi: b, step, marks };
  }
  const tickOf = (k, v, step, count) => (k === 'sleep' ? `${Math.floor(v + 1e-9)}h${Math.round((v % 1) * 60) ? String(Math.round((v % 1) * 60)).padStart(2, '0') : ''}`
    : k === 'weight' ? v.toFixed(step < 1 ? 1 : 0) : k === 'train' && !count ? String(Math.round(v)) : n0(v));
  const shortOf = (L, v) => (v == null ? '–' : L.k === 'sleep' ? hs(v * 60) : L.k === 'weight' ? L.fmt(v).replace(/ [a-zA-Z]+$/, '') : L.k === 'eaten' || L.k === 'burnt' || L.k === 'steps' ? n0(v) : String(Math.round(v)));
  const kform = t => { const v = +String(t).replace(/,/g, ''); return !(v >= 1000) ? t : (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k'; };

  // ---------- one measure over 7 days: its numbers, zones, dashed line, marks and words ----------
  const MARK = { s: '✓', w: '!', d: '⚠' }, TONE = { s: 's', w: 'w', d: 'd', '': 'n' };
  const say = (tone, words, arrow) => `<div class="g7-say"><i class="g7-m ${TONE[tone] || 'n'}" aria-hidden="true">${arrow || MARK[tone] || ''}</i><span>${esc(words)}</span></div>`;
  function refOf(L, z, goal) {
    const k = L.k;
    if ((k === 'sleep' || k === 'eaten' || k === 'protein') && goal > 0 && L.goalTxt) return { v: goal, t: cap1(L.goalTxt(goal)) };
    if (k === 'ready' && z && z.s) return { v: z.s[0], t: `Safe zone from ${z.s[0]}` };
    if (k === 'rest' && z && z.w) return { v: z.w[0], t: `Usual: ${z.sTxt}` };
    if (k === 'hrv' && z && z.w) return { v: z.w[1], t: `Usual: ${z.sTxt}` };
    return null;
  }
  const scaleOpt = k => ({ zero: k === 'train', mins: k === 'train', ints: !!INTS[k], frac: k === 'weight', floor: k === 'ready' || k === 'steps' || k === 'burnt' || k === 'eaten' || k === 'protein' ? 0 : null, cap: k === 'ready' ? 100 : null, minSpan: k === 'weight' ? 1 : k === 'rest' || k === 'hrv' ? 6 : 0 });
  function spec7(x, days) {
    const { L, vals, z } = x, k = L.k, goal = L.goal ? (L.goal(days) || 0) : 0;
    const sofar = days.map(f => !!(L.soFar && f.isToday));
    const st = vals.map((v, i) => (v == null ? '' : DY.zstat(L, z, days[i], v)));
    const ref = refOf(L, z, goal), sc = scaleOf(k, vals, ref ? ref.v : null, scaleOpt(k));
    const sp = { L, k, vals, z, goal, st, sofar, ref, sc, kind: k === 'train' ? 'bars' : 'line', ticks: sc.marks.map(v => tickOf(k, v, sc.step)), cells: vals.map(v => shortOf(L, v)) };
    sp.cls = vals.map((v, i) => (v == null ? '' : sofar[i] || !st[i] ? 'bl' : st[i] + 'z'));
    Object.assign(sp, gist7(sp, days));
    return sp;
  }
  function gist7(sp, days) {
    const { L, k, vals, z, goal, st, sofar } = sp, hv = have(vals), avg = mean(vals);
    if (k === 'sleep') {
      const need = goal || DY.needH(), okN = hv.filter(v => DY.slOk(v * 60, need)).length, n = hv.length, all = okN === n;
      return { num: hm(avg * 60), note: 'average', cnote: 'average a night', tone: z ? DY.zstat(L, z, null, avg) : '',
        short: all ? (n === 1 ? 'Enough sleep' : `Enough on all ${n} nights`) : `Enough on ${okN} of ${plural(n, 'night')}`,          // (1.69: up to 15 minutes short counts as enough, so "reached 7 h" was not exact)
        long: all ? (n === 1 ? 'The night logged was enough' : `Enough sleep on all ${n} nights`) : `Enough sleep on ${okN} of ${plural(n, 'night')}` };
    }
    if (k === 'train') {
      const ws = days.reduce((a, f) => a + f.ws.length, 0), sp2 = days.reduce((a, f) => a + f.sp.length, 0), g = weekGoal(), hit = g > 0 && ws >= g;
      const what = [ws ? plural(ws, 'workout') : '', sp2 ? (sp2 === 1 ? '1 activity' : sp2 + ' activities') : ''].filter(Boolean).join(' and ') || 'no workouts';
      return { num: hm(sum(vals)), note: 'total', cnote: `in ${what}`, tone: hit ? 's' : '',
        short: hit ? `${plural(ws, 'workout')}, your goal is ${g}` : g ? `${ws} of the ${g} workouts you aim for` : cap1(what),
        long: hit ? `Your goal of ${g} workouts a week is reached` : g ? `${ws} of the ${g} workouts you aim for in a week` : `${cap1(what)} in these 7 days` };
    }
    if (k === 'weight') {
      const idx = vals.map((v, i) => (v == null ? -1 : i)).filter(i => i >= 0), a = idx[0], b = idx[idx.length - 1], dl = Math.round((vals[b] - vals[a]) * 10) / 10;
      const words = idx.length < 2 ? '1 weigh-in in these days' : dl === 0 ? `The same as on ${wd(days[a].t0)} ${dd(days[a].t0)}` : `${L.fmt(Math.abs(dl))} ${dl > 0 ? 'more' : 'less'} than on ${wd(days[a].t0)} ${dd(days[a].t0)}`;
      return { num: L.fmt(vals[b]), note: 'latest', cnote: txt(META.weight.note), tone: '', short: words, long: words };
    }
    const num = L.fmt(avg), note = 'average', cnote = (META[k] || {}).note || 'average';
    if (z) {
      const idx = vals.map((v, i) => (v != null && !sofar[i] ? i : -1)).filter(i => i >= 0), n = idx.length, inS = idx.filter(i => st[i] === 's').length;
      const sWord = z.sName ? z.sName.toLowerCase() : k === 'eaten' ? 'close to your target' : k === 'protein' ? 'at your target' : 'in the safe zone';
      const tone = n ? DY.zstat(L, z, null, mean(idx.map(i => vals[i]))) : '';
      if (!n) return { num, note, cnote, tone: '', short: 'Today is still going', long: 'Today is still going' };
      if (inS === n) { const w = `${cap1(sWord)} on ${n === 1 ? 'the day logged' : `all ${n} days`}`; return { num, note, cnote, tone, short: w, long: w }; }
      if (!inS && (k === 'eaten' || k === 'protein') && goal > 0 && idx.every(i => vals[i] < goal)) return { num, note, cnote, tone, short: n === 1 ? 'Under your target' : 'Under your target every day', long: `Under your target of ${L.fmt(goal)}${n === 1 ? '' : ' every day'}` };
      const w = `${inS} of ${plural(n, 'day')} ${sWord}`; return { num, note, cnote, tone, short: w, long: w };
    }
    const bi = vals.reduce((m, v, i) => (v != null && (m < 0 || v > vals[m]) ? i : m), -1);
    const w = hv.length > 1 ? `Most ${days[bi].isToday ? 'today' : `on ${wd(days[bi].t0)} ${dd(days[bi].t0)}`}: ${L.fmt(vals[bi])}` : `1 day with a number`;
    return { num, note, cnote, tone: '', short: w, long: w };
  }

  // ---------- one measure over 5 weeks ----------
  function specW(x, weeks) {
    const { L, z } = x, k = L.k, all = [].concat(...weeks.map(w => w.days)), goal = L.goal ? (L.goal(all) || 0) : 0, count = k === 'train';
    const per = weeks.map(w => { const vals = w.days.map(f => L.get(f)), hv = have(vals);
      const v = count ? w.days.reduce((a, f) => a + f.ws.length, 0) : !hv.length ? null : k === 'weight' ? hv[hv.length - 1] : mean(vals);
      return { v: count && !w.days.length ? null : v, n: hv.length, mins: count ? sum(vals) : 0 }; });
    const vals = per.map(p => p.v), g = count ? weekGoal() : 0;
    const ref = count ? (g > 0 ? { v: g, t: `Goal ${g}` } : null) : refOf(L, z, goal);
    const sc = count ? scaleOf(k, vals.concat([5]), ref ? ref.v : null, { zero: true, ints: true, count: true }) : scaleOf(k, vals, ref ? ref.v : null, Object.assign(scaleOpt(k), { zero: false, mins: false }));
    const st = vals.map(v => (v == null || count ? '' : DY.zstat(L, z, null, v)));
    const sp = { L, k, vals, z, goal, st, ref, sc, per, count, weekly: true, kind: count ? 'blocks' : 'line', ticks: sc.marks.map(v => tickOf(k, v, sc.step, count)), cells: vals.map(v => (v == null ? '–' : count ? String(v) : shortOf(L, v))) };
    sp.cls = vals.map((v, i) => (v == null ? '' : count ? (g > 0 && v >= g ? 'sz' : 'bl') : st[i] ? st[i] + 'z' : 'bl'));
    Object.assign(sp, gistW(sp, weeks, all));
    return sp;
  }
  function gistW(sp, weeks, all) {
    const { L, k, vals, z, goal, per, count } = sp, last = weeks.length - 1, m = META[k] || {};
    const i1 = vals.reduce((a, v, i) => (v != null ? i : a), -1), i0 = vals.slice(0, Math.max(0, i1)).reduce((a, v, i) => (v != null ? i : a), -1);
    const nowW = weeks[i1] && weeks[i1].cur, lead = i1 < 0 ? '' : nowW ? 'This week so far' : `The week of ${dd(weeks[i1].t)} ${mo3(weeks[i1].t)}`, than = nowW ? 'last week' : 'the week before';
    if (count) {
      const g = weekGoal(), full = weeks.map((w, i) => i).filter(i => !weeks[i].cur && weeks[i].days.length === 7), hit = full.filter(i => vals[i] >= g).length, tot = sum(vals), mins = per.reduce((a, p) => a + p.mins, 0);
      const words = !g ? `${plural(tot, 'workout')} in these 5 weeks` : !full.length ? `${vals[last] || 0} of the ${g} workouts you aim for this week` : hit === full.length ? `Your ${g} a week reached in ${full.length === 1 ? 'the full week' : `all ${full.length} full weeks`}` : `Your ${g} a week reached in ${hit} of ${plural(full.length, 'full week')}`;
      return { num: plural(tot, 'workout'), note: '', cnote: `${hm(mins)} in all`, tone: g && full.length && hit === full.length ? 's' : '', arrow: '', short: !g || !full.length ? words : hit === full.length ? `Goal reached in ${full.length === 1 ? 'the full week' : `all ${full.length} full weeks`}` : `Goal reached in ${hit} of ${plural(full.length, 'full week')}`, long: words };
    }
    const dayVals = all.map(f => L.get(f)), hv = have(dayVals);
    const num = k === 'weight' ? L.fmt(hv[hv.length - 1]) : k === 'sleep' ? hm(mean(dayVals) * 60) : L.fmt(mean(dayVals)), note = k === 'weight' ? 'latest' : 'average', cnote = txt(m.note) || 'average';
    if (i1 < 0 || i0 < 0) { const w = i1 < 0 ? 'Nothing logged in these weeks' : `${lead}: ${k === 'sleep' ? hm(vals[i1] * 60) : L.fmt(vals[i1])}`; return { num, note, cnote, tone: '', arrow: '', short: w, long: w }; }
    // the difference between the two numbers as they are shown, so the sentence and the graph agree
    const u = k === 'sleep' ? 1 / 60 : k === 'weight' ? 0.1 : 1, d = (Math.round(vals[i1] / u) - Math.round(vals[i0] / u)) * u, small = k === 'sleep' ? 5 / 60 : k === 'eaten' || k === 'burnt' ? 40 : k === 'steps' ? 300 : k === 'weight' ? 0.2 : k === 'protein' ? 4 : 2;
    const amt = k === 'sleep' ? `${Math.round(Math.abs(d) * 60)} min` : L.fmt(Math.abs(d)), same = Math.abs(d) < small - 1e-9;
    const rel = same ? `about the same as ${than}` : `${amt} ${d > 0 ? 'more' : 'less'} than ${than}`, shown = k === 'sleep' ? hm(vals[i1] * 60) : L.fmt(vals[i1]);
    // good or not: only where a target or a zone says which way is better
    let tone = '';
    if (!same) { if (k === 'sleep' && goal > 0) tone = vals[i1] >= goal - 0.25 && vals[i0] >= goal - 0.25 ? '' : d > 0 ? 's' : 'w';
      else if ((k === 'eaten' || k === 'protein') && goal > 0) tone = Math.abs(vals[i1] - goal) < Math.abs(vals[i0] - goal) ? 's' : 'w'; else if (k === 'ready') tone = d > 0 ? 's' : 'w'; }
    return { num, note, cnote, tone, arrow: same ? '→' : d > 0 ? '↑' : '↓', short: cap1(rel), long: `${lead} ${shown}: ${rel}` };
  }

  // ---------- drawing one graph ----------
  const TOP = 12, AX = 6;
  const Xof = (n, W) => i => AX + W / n * (i + 0.5);
  function plot(sp, W, H, G, TF, RF, label) {
    const n = sp.vals.length, X = Xof(n, W), sc = sp.sc, Y = v => TOP + (sc.hi - v) / (sc.hi - sc.lo) * H, base = TOP + H, col = W / n;
    let g = '', pts = [];
    for (const v of sc.marks) g += `<line class="g7-grid" x1="${AX}" x2="${AX + W}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/>`;
    for (let i = 0; i < n; i++) g += `<line class="g7-grid" x1="${X(i).toFixed(1)}" x2="${X(i).toFixed(1)}" y1="${TOP}" y2="${base}"/>`;
    for (const v of sc.marks) g += `<line class="g7-axis" x1="0" x2="${AX}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/>`;
    for (let i = 0; i < n; i++) g += `<line class="g7-axis" x1="${X(i).toFixed(1)}" x2="${X(i).toFixed(1)}" y1="${base}" y2="${base + 6}"/>`;
    g += `<line class="g7-axis" x1="${AX}" x2="${AX}" y1="${TOP - 8}" y2="${base}"/><line class="g7-axis" x1="${AX}" x2="${AX + W}" y1="${base}" y2="${base}"/>`;
    if (sp.ref) g += `<line class="g7-ref" x1="${AX}" x2="${AX + W}" y1="${Y(sp.ref.v).toFixed(1)}" y2="${Y(sp.ref.v).toFixed(1)}"/>`;
    if (sp.kind === 'bars') {
      const bw = Math.min(30, Math.round(col * 0.6));
      sp.vals.forEach((v, i) => { if (v == null) return; const x = X(i) - bw / 2, y = Y(v), r = Math.min(7, bw / 2, Math.max(0, base - 1 - y));
        g += `<path class="g7-bar ${sp.cls[i]}" d="M${x.toFixed(1)},${base - 1} V${(y + r).toFixed(1)} Q${x.toFixed(1)},${y.toFixed(1)} ${(x + r).toFixed(1)},${y.toFixed(1)} H${(x + bw - r).toFixed(1)} Q${(x + bw).toFixed(1)},${y.toFixed(1)} ${(x + bw).toFixed(1)},${(y + r).toFixed(1)} V${base - 1} Z"/>`;
        for (let yy = y; yy < base; yy += 8) pts.push([x, yy], [x + bw, yy]); pts.push([X(i), y]); });
    } else if (sp.kind === 'pair') {          // 1.72: two measures of one scale, two bars side by side (graphs172.js: eaten and burnt)
      const bw = Math.max(5, Math.min(17, Math.floor((col - 8) / 2)));
      [[sp.vals, 'bl', -bw - 1], [sp.vals2, 'b2', 1]].forEach(([vs, c, dx]) => vs.forEach((v, i) => { if (!(v > 0)) return; const x = X(i) + dx, y = Y(v), r = Math.min(4, bw / 2, Math.max(0, base - 1 - y));
        g += `<path class="g7-bar ${c}" d="M${x.toFixed(1)},${base - 1} V${(y + r).toFixed(1)} Q${x.toFixed(1)},${y.toFixed(1)} ${(x + r).toFixed(1)},${y.toFixed(1)} H${(x + bw - r).toFixed(1)} Q${(x + bw).toFixed(1)},${y.toFixed(1)} ${(x + bw).toFixed(1)},${(y + r).toFixed(1)} V${base - 1} Z"/>`;
        for (let yy = y; yy < base; yy += 8) pts.push([x, yy], [x + bw, yy]); }));
    } else if (sp.kind === 'blocks') {
      const bw = Math.min(30, Math.round(col * 0.5)), gap = 3;
      sp.vals.forEach((v, i) => { for (let b = 0; b < (v || 0); b++) { const y1 = Y(b + 1) + gap / 2, y0 = Y(b) - gap / 2; g += `<rect class="g7-blk ${sp.cls[i]}" x="${(X(i) - bw / 2).toFixed(1)}" y="${y1.toFixed(1)}" width="${bw}" height="${Math.max(2, y0 - y1).toFixed(1)}" rx="6"/>`; }
        if (v > 0) for (let yy = Y(v); yy < base; yy += 8) pts.push([X(i) - bw / 2, yy], [X(i) + bw / 2, yy]); });
    } else {
      let d = '', pen = false, prev = null;
      sp.vals.forEach((v, i) => { if (v == null) { if (!sp.L.join) pen = false; return; } const p = [X(i), Y(v)]; d += `${pen ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)} `;
        if (pen && prev) { const len = Math.hypot(p[0] - prev[0], p[1] - prev[1]), k = Math.max(1, Math.round(len / 8)); for (let j = 1; j < k; j++) pts.push([prev[0] + (p[0] - prev[0]) * j / k, prev[1] + (p[1] - prev[1]) * j / k]); }
        pts.push(p); prev = p; pen = true; });
      if (d) g += `<path class="g7-ln" d="${d.trim()}"/>`;
      sp.vals.forEach((v, i) => { if (v != null) g += `<circle class="g7-dt ${sp.cls[i]}" cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="7.5"/>`; });
    }
    // the dashed line's name, written on it where no dot, line or bar is in the way; if nowhere is free it goes into the key
    sp.refInKey = false;
    if (sp.ref) {
      const tWid = tw(sp.ref.t, RF, 700) + 6, yR = Y(sp.ref.v), th = RF + 4, x1 = AX + W - 4, x0 = AX + 8;
      const spots = [[x1 - tWid, yR - 7 - th, 'end', x1, yR - 8], [x0, yR - 7 - th, 'start', x0, yR - 8], [x1 - tWid, yR + 5, 'end', x1, yR + RF + 3], [x0, yR + 5, 'start', x0, yR + RF + 3]]
        .filter(b => b[1] >= 0 && b[1] + th <= base - 2);
      const free = b => !pts.some(p => p[0] > b[0] - 9 && p[0] < b[0] + tWid + 9 && p[1] > b[1] - 9 && p[1] < b[1] + th + 9);
      const b = spots.find(free);
      if (b) g += `<text class="g7-reft" x="${b[3].toFixed(1)}" y="${b[4].toFixed(1)}" text-anchor="${b[2]}" font-size="${RF}">${esc(sp.ref.t)}</text>`; else sp.refInKey = true;
    }
    let gut = '';
    sc.marks.forEach((v, i) => { gut += `<span style="top:${(Y(v) - 10).toFixed(1)}px;font-size:${TF}px">${esc(sp.ticks[i])}</span>`; });
    return `<div class="g7-plot"><div class="g7-gut" style="width:${G}px;height:${base + 6}px" aria-hidden="true">${gut}</div><svg class="g7-svg" width="${AX + W}" height="${base + 6}" viewBox="0 0 ${AX + W} ${base + 6}" role="img" aria-label="${esc(label)}" focusable="false">${g}</svg></div>`;
  }
  const KEYW = { s: 'Safe zone', w: 'Needs improvement', d: 'Danger zone' };
  function keyOf(sp) {
    const out = [], z = sp.z;
    if (sp.kind === 'bars') out.push(['bl', 'A workout or activity']);
    else if (sp.kind === 'blocks') { if (sp.cls.includes('sz')) out.push(['sz', 'Goal reached']); if (sp.cls.includes('bl')) out.push(['bl', sp.ref ? 'Under the goal, or still going' : 'One block is one workout']); }
    else if (z) for (const c of ['s', 'w', 'd']) if (sp.cls.includes(c + 'z') && z[c]) out.push([c + 'z', `${z[c + 'Name'] || KEYW[c]}: ${z[c + 'Txt']}`]);
    if (sp.sofar && sp.sofar.some((x, i) => x && sp.vals[i] != null)) out.push(['bl', 'Today, so far']);
    if (sp.refInKey && sp.ref) out.push(['dash', sp.ref.t]);
    return out.length ? `<div class="g7-key">${out.map(([c, t]) => `<span><i class="${c}" aria-hidden="true"></i>${esc(t)}</span>`).join('')}</div>` : '';
  }
  function card(sp, cols, xname, geo, hint, readout) {
    const m = META[sp.k] || {}, L = sp.L;
    return `<section class="card g7-card" id="g7-${sp.k}" data-k="${sp.k}">
      <button type="button" class="g7-head" data-act="diPage" data-k="${sp.k}" aria-label="${esc(L.name)}: open its page"><span class="g7-chip" aria-hidden="true">${ic(m.ic || 'chart', 22)}</span><span class="grow"><b class="g7-title">${esc(L.name)}</b><span class="g7-sub">${esc(txt(sp.weekly ? m.wsub : m.sub) || '')}</span></span>${ic('chevR', 20, 2)}</button>
      ${inner(sp, cols, xname, geo, readout)}${hint ? `<p class="g7-hint">${esc(hint)}</p>` : ''}</section>`;
  }
  // from the big number to the key (1.69: also for Recovery's Your nights, nights169.js)
  function inner(sp, cols, xname, geo, readout, plain) {          // plain (1.72): without the big number and its sentence, where the page around it has them
    const m = META[sp.k] || {}, L = sp.L, { W, H, G, TF, RF } = geo, n = cols.length, col = W / n, f = Math.min(fsNow(), 1.2);
    const NF = fit(cols.map(c => c.a), col - (n > 5 ? 4 : 9), Math.round((n > 5 ? 17 : 16) * f), 12, 700), DF = fit(cols.map(c => c.b), col - 2, Math.round((n > 5 ? 15 : 14) * f), 12, 500);
    let cells = sp.cells, CF = fit(cells, col - 5, Math.round(17 * f), 11, 700);
    if (CF < 15 && cells.some(c => /^\d,\d{3}$/.test(c))) { cells = cells.map(c => c.replace(/^(\d),(\d{3})$/, '$1$2')); CF = fit(cells, col - 5, Math.round(17 * f), 11, 700); }
    if (CF < 13) { cells = sp.cells.map(kform); CF = fit(cells, col - 5, Math.round(17 * f), 12, 700); }
    const stripL = txt(sp.weekly && sp.count ? 'Count' : m.strip) || '', SF = fit([stripL], G + AX - 8, Math.round(14 * f), 12, 600);
    const label = `${L.name}: ${sp.long}. ${cols.map((c, i) => `${c.say} ${sp.vals[i] == null ? 'nothing' : readout(sp, i)}`).join('; ')}`;
    return `${plain ? '' : `<div class="g7-big"><b>${esc(sp.num)}</b><span>${esc(sp.cnote || '')}</span></div>${say(sp.tone, sp.long, sp.arrow)}`}
      <div class="g7-yname">${esc(txt(sp.weekly ? m.wy : m.y) || L.name)}</div>
      ${plot(sp, W, H, G, TF, RF, label)}
      <div class="g7-days" style="margin-left:${G + AX}px;width:${W}px">${cols.map(c => `<button type="button" class="g7-day${c.on ? ' on' : ''}" data-act="${c.act}" data-t="${c.t}" aria-label="${esc(c.open)}"><b style="font-size:${NF}px">${esc(c.a)}</b><span style="font-size:${DF}px">${esc(c.b)}</span></button>`).join('')}</div>
      <div class="g7-xname" style="margin-left:${G + AX}px;width:${W}px">${esc(xname)}</div>
      <div class="g7-strip" aria-hidden="true"><span class="g7-sl" style="width:${G + AX}px;font-size:${SF}px">${esc(stripL)}</span><span class="g7-cells" style="width:${W}px">${cells.map(c => `<span${c === '–' ? ' class="off"' : ''} style="font-size:${CF}px">${esc(c)}</span>`).join('')}</span></div>
      ${keyOf(sp)}`;
  }

  // ---------- the page ----------
  const rangeText = (a, b) => `${wd(a)} ${dd(a)}${mo3(a) !== mo3(b) ? ' ' + mo3(a) : ''} to ${wd(b)} ${dd(b)} ${mo3(b)}`;
  const xnameDays = (a, b) => { const ma = MONTHS[new Date(a).getMonth()], mb = MONTHS[new Date(b).getMonth()]; return `Day (${dd(a)}${ma !== mb ? ' ' + ma : ''} to ${dd(b)} ${mb})`; };
  function geomFor(specs, n, fixed, high) {
    const v = $('#view'), cs = v ? getComputedStyle(v) : null, content = (v ? v.clientWidth : window.innerWidth) - (cs ? (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) : 32);
    const inner = fixed != null ? fixed || Math.max(236, content + 10) : innerFix || Math.max(236, content + 10); if (fixed == null) innerUsed = inner;                  // the card reaches 12 px past the page's margin on each side
    const f = Math.min(fsNow(), high ? 1.05 : 1.2), TF = Math.round(16 * f), RF = Math.round(16 * f);          // (high: a graph inside another card has less room)
    const G = Math.max(38, Math.ceil(Math.max(0, ...[].concat(...specs.map(s => s.ticks)).map(t => tw(t, TF, 600)))) + 9);
    const W = Math.max(150, Math.floor(inner - G - AX)), H = high || Math.max(240, Math.min(360, Math.round(W * 1.06)));
    return { W, H, G, TF, RF, inner };
  }
  // 1.69: one measure for another page, with that page's own dates: k (sleep, rest, hrv …), week (5 weeks, not 7 days), end (the last of the 7 days),
  // back (blocks of 5 weeks back), fixed (the measured width of the card's inside, 0 = not known yet). spec is null when nothing was logged.
  function one(k, o) {
    const first = DY.firstDay ? DY.firstDay() : 0; let sp, cols, xname, when, canBack, canFwd, vals = [];
    if (!o.week) {
      const e = o.end && o.end < today() ? o.end : today(), days = daysOf(e), a = days[0].t0, x = DY.lanesOf(days, 0, k)[0]; sp = x ? spec7(x, days) : null; vals = x ? x.vals : [];
      cols = days.map(f => ({ a: wd(f.t0), b: String(dd(f.t0)), on: o.sel ? f.t0 === o.sel : f.isToday, t: f.t0, act: o.act || 'insDay', say: `${WDL[new Date(f.t0).getDay()]} ${dd(f.t0)}`, open: `Open ${f.isToday ? 'today' : `${WDL[new Date(f.t0).getDay()]} ${dd(f.t0)} ${MONTHS[new Date(f.t0).getMonth()]}`}` }));
      xname = xnameDays(a, e); when = rangeText(a, e); canBack = !first || plus(e, -7) >= first; canFwd = e < today();
    } else {
      const weeks = weeksOf(o.back || 0), all = [].concat(...weeks.map(w => w.days)), a = weeks[0].t, e = all.length ? all[all.length - 1].t0 : plus(weeks[4].t, 6), x = all.length ? DY.lanesOf(all, 0, k)[0] : null; sp = x ? specW(x, weeks) : null; vals = x ? x.vals : [];
      cols = weeks.map((w, i) => ({ a: `${dd(w.t)} ${mo3(w.t)}`, b: w.cur ? 'so far' : sp ? plural(sp.per[i].n, (META[k] || {}).per || 'day') : '', on: w.cur, t: w.t, act: o.wact || 'insWeek', say: `week of ${dd(w.t)} ${MONTHS[new Date(w.t).getMonth()]}`, open: `Show the 7 days of the week of ${dd(w.t)} ${MONTHS[new Date(w.t).getMonth()]}` }));
      xname = 'Week starting on Monday'; when = `${dd(a)} ${mo3(a)} to ${dd(e)} ${mo3(e)}`; canBack = !first || plus(a, -1) >= first; canFwd = (o.back || 0) > 0;
    }
    const geo = sp ? geomFor([sp], cols.length, o.fixed || 0, o.high) : null, m = META[k] || {};
    return { spec: sp, vals: have(vals), when, canBack, canFwd, sub: txt(o.week ? m.wsub : m.sub) || '', icon: m.ic, used: geo ? geo.inner : 0, html: sp ? inner(sp, cols, xname, geo, (s, i) => (k === 'sleep' ? hm(s.vals[i] * 60) : s.L.fmt(s.vals[i])), o.plain) : '' };
  }
  function fold(specs) {
    let first = specs.filter(s => MAIN.includes(s.k)); if (first.length < 2) first = specs.slice(0, 4);
    const rest = specs.filter(s => !first.includes(s));
    return rest.length < 2 ? { first: specs, rest: [], open: true } : { first, rest, open: !!M.diAll };
  }
  const moreBtn = f => { const names = f.rest.map(s => s.L.name), list = names.map((t, i) => (i ? t.replace(/^[A-Z](?![A-Z])/, c => c.toLowerCase()) : t)).join(', ');
    return `<button type="button" class="di-morebtn g7-morebtn" id="diMoreBtn" data-act="diMoreCharts" aria-expanded="${f.open}"><span class="grow"><b>${f.open ? 'Show fewer graphs' : `Show ${f.rest.length} more graphs`}</b>${f.open ? '' : `<span class="di-mbs">${esc(list)}</span>`}</span>${ic('chevD', 22)}</button>`; };
  function summary(title, specs) {
    return `<section class="card g7-sum" aria-label="${esc(title)}"><h2 class="g7-sumh">${esc(title)}</h2>${specs.map(sp => { const m = META[sp.k] || {};
      return `<button type="button" class="g7-row" data-act="insJump" data-k="${sp.k}" aria-label="${esc(`${sp.L.name}: ${sp.note ? sp.note + ' ' : ''}${sp.num}. ${sp.short}. Go to its graph`)}"><span class="g7-chip" aria-hidden="true">${ic(m.ic || 'chart', 22)}</span><span class="g7-rowt"><span class="g7-rown"><b>${esc(sp.L.name)}</b><span class="g7-num">${sp.note ? `<small>${esc(sp.note)}</small>` : ''}${esc(sp.num)}</span></span>${say(sp.tone, sp.short, sp.arrow)}</span>${ic('chevR', 18, 2.2)}</button>`; }).join('')}${srcLine('sleep', 'kcal', 'heart', 'ready')}</section>`;
  }
  function html() {
    const t = tab(), ask = window.Ask && window.Ask.ON && window.Ask.ON(), first = DY.firstDay ? DY.firstDay() : 0;
    let h = `<div class="top g7-top"><button class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Insights</h1></div>${ask ? `<button type="button" class="g7-tb" data-act="askOpen" aria-label="Ask a question">${ic('chat', 22)}</button>` : ''}</div>
      <div class="g7" id="g7"><div class="g7-tabs">${NI().seg([['d', '7 days'], ['w', '5 weeks']], t, 'insTab', 'How long')}</div>`;
    let specs, cols, xname, title, when, canBack, canFwd, hint, readout, emptyWords;
    if (t === 'd') {
      const e = endDay(), days = daysOf(e), a = days[0].t0;
      specs = DY.lanesOf(days).map(x => spec7(x, days));
      cols = days.map(f => ({ a: wd(f.t0), b: String(dd(f.t0)), on: f.isToday, t: f.t0, act: 'insDay', say: `${WDL[new Date(f.t0).getDay()]} ${dd(f.t0)}`, open: `Open ${f.isToday ? 'today' : `${WDL[new Date(f.t0).getDay()]} ${dd(f.t0)} ${MONTHS[new Date(f.t0).getMonth()]}`}` }));
      xname = xnameDays(a, e); title = e === today() ? 'The last 7 days' : 'These 7 days'; when = rangeText(a, e);
      canBack = !first || plus(e, -7) >= first; canFwd = e < today(); hint = 'Tap a day to open it. Slide the graph sideways for the week before.';
      readout = (sp, i) => (sp.k === 'sleep' ? hm(sp.vals[i] * 60) : sp.L.fmt(sp.vals[i])); emptyWords = 'Nothing was logged in these 7 days.';
    } else {
      const weeks = weeksOf(wk0), all = [].concat(...weeks.map(w => w.days)), a = weeks[0].t, e = all.length ? all[all.length - 1].t0 : plus(weeks[4].t, 6);
      specs = all.length ? DY.lanesOf(all).map(x => specW(x, weeks)) : [];
      const second = (sp, i) => (weeks[i].cur ? 'so far' : sp.count ? (sp.per[i].mins ? hs(sp.per[i].mins) : 'none') : plural(sp.per[i].n, (META[sp.k] || {}).per || 'day'));
      cols = weeks.map((w, i) => ({ a: `${dd(w.t)} ${mo3(w.t)}`, on: w.cur, t: w.t, act: 'insWeek', say: `week of ${dd(w.t)} ${MONTHS[new Date(w.t).getMonth()]}`, open: `Open the 7 days of the week of ${dd(w.t)} ${MONTHS[new Date(w.t).getMonth()]}` }));
      specs.forEach(sp => { sp.cols = cols.map((c, i) => Object.assign({}, c, { b: second(sp, i) })); });
      xname = 'Week starting on Monday'; title = wk0 ? 'These 5 weeks' : 'The last 5 weeks'; when = `${dd(a)} ${mo3(a)} to ${dd(e)} ${mo3(e)}`;
      canBack = !first || plus(a, -1) >= first; canFwd = wk0 > 0; hint = 'Tap a week to see its 7 days.';
      readout = (sp, i) => (sp.count ? plural(sp.vals[i], 'workout') : sp.k === 'sleep' ? hm(sp.vals[i] * 60) : sp.L.fmt(sp.vals[i])); emptyWords = 'Nothing was logged in these 5 weeks.';
    }
    h += `<div class="g7-when" role="group" aria-label="Which ${t === 'd' ? '7 days' : '5 weeks'}"><button type="button" class="g7-nav" data-act="insStep" data-d="-1" aria-label="${t === 'd' ? 'The 7 days before' : 'The 5 weeks before'}"${canBack ? '' : ' disabled'}>${ic('chevL', 22, 2.2)}</button><div class="g7-range" id="g7Range" aria-live="polite">${esc(when)}</div><button type="button" class="g7-nav" data-act="insStep" data-d="1" aria-label="${t === 'd' ? 'The 7 days after' : 'The 5 weeks after'}"${canFwd ? '' : ' disabled'}>${ic('chevR', 22, 2.2)}</button></div>`;
    const anyEver = specs.length || end7 || wk0 || (first && first < today());
    if (!specs.length) {
      h += anyEver ? `<div class="card g7-none"><p>${emptyWords}</p>${canFwd ? `<button type="button" class="btn" data-act="insNow">Back to now</button>` : ''}</div></div>`
        : `</div><div class="empty"><div class="big">📊</div><h2>Nothing to chart yet</h2><p>Log a workout, some food, last night's sleep or your body weight, and each one gets a graph here, a day beside a day.</p><div class="mt16"><button class="btn primary" data-act="quickAdd">+ Add something</button></div></div>`;
      dir = ''; return h + (anyEver ? tail(false) : '');
    }
    const f = fold(specs), shown = f.open ? f.first.concat(f.rest) : f.first, geo = geomFor(shown, cols.length);
    h += summary(title, f.first) + `<div class="g7-cards${dir && !calm() ? ' g7-in-' + dir : ''}">${shown.map((sp, i) => card(sp, sp.cols || cols, xname, geo, i ? '' : hint, readout)).join('')}</div>${f.rest.length ? moreBtn(f) : ''}</div>`;
    dir = '';
    return h + tail(specs.some(s => s.z));
  }
  const tail = zones => `<details class="di-how g7-how"><summary>How to read these graphs</summary><p class="di-hint">Each graph has its days along the bottom and its numbers up the left side, and both sides say what they count. The row under the days gives each day's number, so nothing has to be read off the line. A dashed line is your target, or where a zone begins, and its name is written on it. Slide a graph sideways, or use the arrows by the dates, to go to the week before. Tap a day to open it.${zones ? ` A dot is green in the safe zone, amber where it needs improvement and red in the danger zone; under each graph is what those mean for it. Resting heart rate and HRV are compared with your own usual, not with a health range. <button class="linkish" data-act="diZones">What the zones mean</button>` : ''}</p></details><p class="xs dim di-hint">General fitness information, not medical advice.</p>
    <div class="row di-more"><span class="xs muted">More:</span>${window.Report && ACT.reportOpen ? `<button class="chip" data-act="reportOpen" aria-label="One-page report as a PDF">PDF report</button>` : ''}${window.Patterns ? `<button class="chip" data-act="patOpen">Patterns</button>` : ''}<button class="chip" data-act="openRecap">This month</button>${window.WeekRecap && window.__v163 !== false && ACT.weekRecapOpen ? '<button class="chip" data-act="weekRecapOpen">Week recap</button>' : ''}<button class="chip" data-act="openYear">Year</button>${D.settings.recovery !== false ? `<button class="chip" data-act="openRecovery">Recovery</button>` : ''}</div>`;

  // ---------- taps and slides ----------
  function step(d) {
    if (tab() === 'd') { const e = endDay(), first = DY.firstDay ? DY.firstDay() : 0, n = plus(e, 7 * d); if (d > 0 ? e >= today() : first && n < first) return false; end7 = n >= today() ? 0 : n; }
    else if (d > 0) { if (wk0 <= 0) return false; wk0 -= 1; }
    else { const first = DY.firstDay ? DY.firstDay() : 0; if (first && plus(monday(today()), -7 * (4 + 5 * wk0) - 1) < first) return false; wk0 += 1; }
    dir = d < 0 ? 'r' : 'l'; A.rerender(); return true;
  }
  ACT.insStep = el => { step(+el.dataset.d < 0 ? -1 : 1); const b = $(`.g7-nav[data-d="${+el.dataset.d < 0 ? -1 : 1}"]`); if (b && !b.disabled && b.focus) b.focus({ preventScroll: true }); };
  ACT.insNow = () => { end7 = 0; wk0 = 0; dir = 'l'; A.rerender(); };
  ACT.insTab = el => { const w = el.dataset.v === 'w'; if ((tab() === 'w') === w) return; M.diN = w ? 30 : 7; if (S.saveMeta) S.saveMeta(); dir = ''; A.rerender(); };
  ACT.insDay = el => { if (Date.now() - swiped < 450) return; DY.openDay(+el.dataset.t); };
  ACT.insWeek = el => { if (Date.now() - swiped < 450) return; const e = plus(+el.dataset.t, 6); end7 = e >= today() ? 0 : e; M.diN = 7; if (S.saveMeta) S.saveMeta(); dir = ''; A.rerender(); window.scrollTo(0, 0); };
  ACT.insJump = el => { const c = document.getElementById('g7-' + el.dataset.k); if (c && c.scrollIntoView) c.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); };
  function mount() {
    const box = $('#g7');
    if (box && !box.dataset.bound) {
      box.dataset.bound = '1'; let p = null;
      box.addEventListener('pointerdown', e => { p = e.button > 0 || !e.target.closest('.g7-card') ? null : { x: e.clientX, y: e.clientY, id: e.pointerId }; });
      box.addEventListener('pointerup', e => { if (!p || p.id !== e.pointerId) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p = null;
        if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.8) { swiped = Date.now(); const y = window.scrollY; if (step(dx > 0 ? -1 : 1)) window.scrollTo(0, y); } });
      box.addEventListener('pointercancel', () => { p = null; });
    }
    // the real width of a card's inside, once: the letters and the plot are then drawn to the pixel
    const r = $('.g7-plot');
    if (r && !fixing) { const w = Math.round(r.clientWidth); if (w > 0 && Math.abs(w - innerUsed) > 1) { innerFix = w; fixing = true; try { A.rerender(); } finally { fixing = false; } } }
  }
  let rsT = 0;
  window.addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => { if (on() && A.top && A.top().name === 'insights') { innerFix = 0; A.rerender(); } }, 160); });

  // the letters are measured in the page's font: when it arrives after the first draw, the page is drawn once more
  const fontsIn = () => { cv = null; if (on() && A.top && A.top().name === 'insights' && !fixing) { innerFix = 0; A.rerender(); } };
  try { if (document.fonts) { if (document.fonts.ready) document.fonts.ready.then(fontsIn); if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', fontsIn); } } catch (e) { /* no font events: the first measure stays */ }

  const V = VIEWS.insights, html0 = V.html, mount0 = V.mount;
  V.html = function (p) { return on() && NI() ? html() : html0.call(this, p); };
  V.mount = function () { return on() && NI() ? mount() : (mount0 ? mount0.call(this) : undefined); };
  { const a0 = A.afterRender; A.afterRender = name => { if (a0) a0(name); document.body.classList.toggle('ins167', name === 'insights' && on()); }; }
  // 1.68: the same drawing for the other charts (graphs168.js): the plot, the letters fitted to their column, the sentence line
  window.Ins167 = { on, one, plus, today, scaleOf, state: () => ({ tab: tab(), end: endDay(), wk0 }), reset: () => { end7 = 0; wk0 = 0; innerFix = 0; },
    kit: { plot, fit, tw, say, ic, kform, AX, TOP, calm, fsNow, newFont: () => { cv = null; }, geomFor, daysOf, weeksOf, rangeText, xnameDays, dd, mo3, wd } };
})();
