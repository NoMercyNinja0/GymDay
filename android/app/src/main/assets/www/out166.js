/* GymDay 1.66 · what GymDay shows outside its page (out166.js): the numbers and names the home-screen widgets and the notifications need
   beside the day's own (native.js sends them as "x"; Face.java says what each is), and what was logged from them in one tap.
   The one-tap log: a widget or a notification offers the usual meal of this time of the day, a food of the person's own that brings
   the protein still to go, or "Taken" for a supplement. The phone keeps the tap (WLog.java) and gives it to this page, which adds it once,
   at the time it was tapped, also when GymDay was closed then. */
(function () {
  'use strict';
  const A = window.App, S = window.Store; if (!A || !S) return;
  const D = S.data, M = S.meta, st = () => D.settings, num = v => { const n = +v; return isFinite(n) ? n : 0; };
  const day0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const gymOn = () => !window.Use || window.Use.gym();

  // ---------------- a food's name in two or three words ----------------
  // "2 masala dosa" -> "Masala dosa"; "Curd (yogurt), whole milk" -> "Curd"; a typed meal: its foods, "Masala dosa, curd"
  const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
  function short(name) {
    let s = String(name || '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    s = s.replace(/^(?:\d+(?:[.\/]\d+)?\s*|[½¼¾]\s*|(?:half|one|two|three|four|a|an)\s+)?(?:(?:g|gm|grams?|kg|ml|cups?|katoris?|bowls?|glass(?:es)?|plates?|pieces?|slices?|scoops?|handfuls?|tbsp|tsp)\s+)?(?:of\s+)?(?=[^\d\s])/i, '');
    return cap(s.split(/,|\s[-–]\s/)[0].trim()) || cap(String(name || '').trim());
  }
  const foodsOf = e => (Array.isArray(e.items) && e.items.length > 1 ? e.items.map(x => short(x.name)) : [short(e.name)]);
  const low = s => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
  const listed = names => { const u = [...new Set(names.filter(Boolean))].map((x, i) => (i ? low(x) : x)); return { n: u.slice(0, 3).join(', ') + (u.length > 3 ? ` + ${u.length - 3}` : ''), s: u.length > 1 ? `${u[0]} + ${u.length - 1}` : u[0] || '' }; };

  // ---------------- what a widget offers to add in one tap ----------------
  function usuals(t0) {
    const F = window.Food, out = {}; if (!F || !F.usualMeal || !F.MEALS) return out;
    for (const m of F.MEALS) {
      const u = F.usualMeal(m[0], t0); if (!u) continue;
      const w = listed(u.items.flatMap(foodsOf)); if (!w.n) continue;
      out[m[0]] = { n: w.n.slice(0, 60), s: w.s.slice(0, 40), kcal: Math.round(u.kcal), p: Math.round(u.p * 10) / 10, ids: u.items.map(e => e.id) };
    }
    return out;
  }
  // foods of their own that bring protein: had at least twice in 60 days (alone or as one food of a typed meal), 8 g or more, the most
  // protein for its calories first. A food inside a meal is named "<entry>#<which>"
  function proteins() {
    const F = window.Food, by = new Map(), since = Date.now() - 60 * 864e5; if (!F || !F.history) return [];
    const add = (name, x, id, t) => { if (!(num(x.kcal) > 0)) return; const s = short(name), k = s.toLowerCase(), b = by.get(k); if (!b) by.set(k, { s, x, id, t, n: 1 }); else { b.n++; if (t > b.t) { b.x = x; b.id = id; b.t = t; } } };
    for (const e of D.food) {
      if (!(e.t >= since) || e.src === 'left' || e.sp) continue;
      if (Array.isArray(e.items) && e.items.length > 1) e.items.forEach((x, i) => add(x.name, x, `${e.id}#${i}`, e.t)); else add(e.name, e, String(e.id), e.t);
    }
    return [...by.values()].filter(b => b.n >= 2 && num(b.x.p) >= 8).map(b => ({ b, k: num(b.x.p) * 4 / num(b.x.kcal) + Math.min(b.n, 6) * 0.03 })).filter(q => q.k >= 0.3).sort((p, q) => q.k - p.k).slice(0, 6).map(({ b }) => {
      const per = String(b.x.per || (b.x.g ? Math.round(b.x.g) + ' g' : '')).replace(/\s*\([^)]*\)/g, '').trim();
      return { n: (per && per.length <= 12 && !/^same as/.test(per) ? `${b.s}, ${per}` : b.s).slice(0, 60), s: b.s.slice(0, 40), kcal: Math.round(num(b.x.kcal)), p: Math.round(num(b.x.p) * 10) / 10, ids: [b.id] };
    });
  }

  // ---------------- the day's own part ----------------
  // the usual minute of the day training starts: the middle one of the last twelve workouts in 60 days (three at least)
  function usualStart(now) {
    const L = D.sessions.filter(s => s.start > now - 60 * 864e5).slice(0, 12).map(s => { const d = new Date(s.start); return d.getHours() * 60 + d.getMinutes(); }).sort((a, b) => a - b);
    return L.length >= 3 ? L[L.length >> 1] : 0;
  }
  function x(now) {
    now = now || Date.now();
    const W = window.New166, R = window.Ready, T = window.Today, F = window.Food, C = window.Calories, B = window.BodyFig, t0 = day0(now), gym = gymOn();
    const o = { gym, sex: B && B.sex ? B.sex() : 'm', at: gym ? usualStart(now) : 0, days: {}, str: 0, us: {}, got: [], pr: [] };
    try { const r = gym && R && R.readiness ? R.readiness(now) : null; if (r) o.adv = r.advice; } catch (e) { }
    if (gym && W && W.litOf) for (const d of D.days.slice(0, 14)) { try { const lit = W.litOf(d.items); o.days[d.id] = { n: (d.items || []).length, m: W.aboutMin ? W.aboutMin(d) : 0, lit: Object.fromEntries(Object.entries(lit).filter(e => e[1] > 0)) }; } catch (e) { } }
    try { const nd = gym && !st().schedule && T && T.nextDay ? T.nextDay() : null; if (nd) o.nx = nd.id; } catch (e) { }
    try { if (gym && T && T.week) o.str = T.week().streak || 0; } catch (e) { }
    if (C && C.on && C.on() && F) {
      try { o.us = usuals(t0); } catch (e) { }
      try { o.got = [...new Set(C.dayOf(t0).food.filter(e => e.src !== 'left' && !e.sp).map(e => F.mealOf ? F.mealOf(e) : e.meal).filter(Boolean))]; } catch (e) { }
      try { o.pr = proteins(); } catch (e) { }
    }
    return o;
  }
  // the minutes trained on each day of the week, Monday first (for the Week widget's bars)
  function weekMins(ws) {
    const m = [0, 0, 0, 0, 0, 0, 0];
    D.sessions.forEach(s => { if (s.start >= ws && s.end > s.start) m[Math.min(6, Math.floor((s.start - ws) / 864e5))] += Math.max(1, Math.round((S.gymMs ? S.gymMs(s) : s.end - s.start) / 60000)); });
    return m;
  }

  // a workout finished from its card or a widget: the numbers and muscles for the picture in "saved" (WorkoutNotifier.saved)
  function saved(a, title, text) {
    try {
      const s = D.sessions.find(q => String(q.id) === String(a.id)) || a, st0 = A.sessStat(s), W = window.New166, its = (s.items || []).filter(i => !i.skipped && (i.sets || []).some(q => q.done));
      const pr = (s.prs || []).find(p => p.kind === 'Heaviest weight') || (s.prs || [])[0], ex = pr ? S.getEx(pr.ex) : null;
      return { title, text, name: s.dayName || 'Workout', min: Math.max(1, Math.round(S.gymMs(s) / 60000)), sets: st0.sets, kg: st0.vol > 0 ? `${A.fmtBig(st0.vol)} ${A.unit()}` : '',
        rec: ex ? `${ex.name} ${String(pr.text).replace(/\s*\(was.*$/, '')}` : '', lit: W && W.litOf ? Object.fromEntries(Object.entries(W.litOf(its)).filter(e => e[1] > 0)) : {} };
    } catch (e) { return null; }
  }

  // ---------------- what was logged in one tap ----------------
  // the entries a tap copies, with the tap's own time and meal; when they are gone from the log, one with the name and numbers it showed
  function made(a) {
    const F = window.Food, by = new Map(D.food.map(e => [String(e.id), e]));
    const src = (a.ids || []).map(i => {
      const [id, k] = String(i).split('#'), e = by.get(id); if (!e || k == null) return e;
      const x = (e.items || [])[+k]; if (!x) return null;          // one food of a typed meal, on its own
      const o = { name: cap(String(x.name || 'Food')).slice(0, 80), kcal: Math.round(num(x.kcal)), src: 'typed', items: [Object.assign({}, x)] };
      for (const m of ['p', 'c', 'f', 'fib', 'g']) if (num(x[m]) > 0) o[m] = x[m]; if (e.rc) o.rc = e.rc; return o;
    }).filter(Boolean);
    const meal = F && F.MEALS && F.MEALS.some(m => m[0] === a.m) ? a.m : F && F.mealAt ? F.mealAt(a.t) : a.m;
    if (src.length && F && F.copyAt) return src.map(e => Object.assign(F.copyAt(e, meal, a.t), { wl: a.id }));
    return [Object.assign({ id: S.uid(), t: a.t, meal, name: String(a.n || 'Food').slice(0, 80), kcal: Math.max(0, Math.round(num(a.kcal))), src: 'typed', wl: a.id }, num(a.p) > 0 ? { p: Math.round(num(a.p) * 10) / 10 } : null)];
  }
  function take(w) {
    const done = new Set(Array.isArray(M.wlDone) ? M.wlDone : []), undo = new Set((w.undo || []).map(String)), ids = [...undo], names = []; let changed = false;
    if (undo.size) {
      const n0 = D.food.length; D.food = D.food.filter(e => !(e.wl && undo.has(e.wl))); changed = D.food.length !== n0;
      const P = window.Supps; for (const [id, rec] of Object.entries(M.wlSupp || {})) if (undo.has(id) && P && P.setTaken) { const p = (D.splans || []).find(q => String(q.id) === rec[0]); if (p) { P.setTaken(p, rec[1], rec[2]); changed = true; } delete M.wlSupp[id]; }
    }
    for (const a of w.add || []) {
      ids.push(a.id); if (!a || !a.id || !(a.t > 0) || a.t > Date.now() + 6e4) continue;
      if (done.has(a.id) || D.food.some(e => e.wl === a.id)) continue;          // added already (the phone had not heard back)
      done.add(a.id);
      if (a.k === 'supp') {
        const P = window.Supps, p = (D.splans || []).find(q => String(q.id) === String((a.ids || [])[0])); if (!p || !P || !P.setTaken) continue;
        const was = P.takenOn(p, a.day), one = num(p.d) || 1; (M.wlSupp = M.wlSupp || {})[a.id] = [String(p.id), a.day, was];
        if (was < one * (p.x || 1)) { P.setTaken(p, a.day, was + one); changed = true; names.push(a.n); }
      } else { made(a).forEach(e => D.food.push(e)); changed = true; names.push(a.n); }
    }
    M.wlDone = [...done].slice(-80); S.saveMeta();
    if (changed) S.save(true);
    return { ids, names, changed };
  }
  function logs(N) {
    let w = null; try { w = JSON.parse(N.widgetLogs() || 'null'); } catch (e) { w = null; }
    if (!w || (!(w.add || []).length && !(w.undo || []).length)) return null;
    const r = take(w); try { N.widgetLogsDone(JSON.stringify(r.ids)); } catch (e) { }
    if (r.changed) {
      const on = A.top().name, sheet = document.querySelector('#sheet');
      if (['days', 'calories', 'supps'].includes(on) && (!sheet || sheet.classList.contains('hidden'))) A.rerender();
      if (r.names.length && document.visibilityState === 'visible') window.toast(r.names.length === 1 ? `${r.names[0]} added` : `${r.names.length} things added`);
    }
    return r;
  }
  window.Out166 = { saved, x, short, usuals, proteins, usualStart, weekMins, take, logs };
})();
