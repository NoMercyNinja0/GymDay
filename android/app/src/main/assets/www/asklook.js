/* GymDay 1.63 · Ask looks through your whole log (asklook.js), spec 10.
   Ask sends a question and a short summary of the log. When the summary cannot answer ("how many leg days did I do in November?",
   "my best bench ever", "my average sleep this year") the AI asks for up to 3 LOOKUPS. This file works each one out on the phone,
   over the whole log, and the result goes back as plain text: counts, totals, averages, dates, the names of the person's own
   exercises, days and foods, and up to 20 entries (sets, weigh-ins, sleep, steps), at most 2,000 letters. Nothing here is sent anywhere: ask.js sends what run() makes, and only when the person
   has allowed it (Settings → More features, or "One more thing GymDay sends").
   A lookup is DATA from the AI, so: fixed lists of allowed values, no eval, no property name taken from a lookup, text used only for
   matching (and never repeated back), a lookup with a wrong value is not run ("LOOKUP 2 could not be run."). Anything else in it is
   ignored. Dates are kept between the first day of the log and today.
   AskLook.run(list) -> { found, done: [{ label }] }. found is "" when nothing was asked. */
(function () {
  const A = window.App, S = window.Store;
  if (!A || !S) return;
  const D = S.data;

  // ---------------- what a lookup may hold (the table in the spec) ----------------
  const FROMS = ['workouts', 'sets', 'food', 'sleep', 'weight', 'steps'];
  const GETS = ['count', 'sum', 'avg', 'max', 'min', 'list', 'first', 'last'];
  const OFS = { workouts: ['workouts', 'minutes', 'lifted', 'sets'], sets: ['sets', 'reps', 'weight', 'e1rm', 'volume'], food: ['days', 'kcal', 'protein', 'carbs', 'fat', 'fibre', 'times'], sleep: ['hours', 'nights'], weight: ['kg'], steps: ['steps'] };
  const TIME_BY = ['week', 'month', 'weekday'];
  const BYS = { workouts: TIME_BY.concat(['exercise', 'muscle', 'day']), sets: TIME_BY.concat(['exercise', 'muscle', 'day']), food: TIME_BY.concat(['meal', 'food']), sleep: TIME_BY, weight: TIME_BY, steps: TIME_BY };
  const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'];
  const MAX_TEXT = 60, MAX_SPECS = 3, MAX_LETTERS = 2000, MAX_GROUPS = 24, MAX_ROWS = 20, MAX_DATES = 12, MIN_SETS = 3;          // a workout is "for" a muscle when 3 or more of its working sets are mainly for it
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // ---------------- small helpers ----------------
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const pad = n => String(n).padStart(2, '0');
  const keyOf = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const msOf = k => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(k || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : NaN; };
  const day0 = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const dayAdd = (t, n) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };
  const realDate = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (!m) return false; const y = +m[1], mo = +m[2], d = +m[3], x = new Date(y, mo - 1, d); return y >= 1970 && y <= 2100 && x.getFullYear() === y && x.getMonth() === mo - 1 && x.getDate() === d; };
  const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; };
  const fold = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const toks = s => { const T = window.Ask && window.Ask.toks; return T ? T(s) : fold(s).split(' ').filter(Boolean); };          // Ask's own word matcher (ask.js)
  const unit = () => (A.unit ? A.unit() : 'kg');
  const repsOk = () => (A.repsOn ? A.repsOn() : true);
  const plural = (n, w) => (n === 1 ? w : w + 's');
  const fmt = v => (Math.round(v * 10) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 });
  const fmt0 = v => Math.round(v).toLocaleString('en-US');
  const dur = min => { min = Math.round(min); const h = Math.floor(min / 60), r = min % 60; return h ? `${h} h${r ? ' ' + r + ' min' : ''}` : `${r} min`; };
  const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 40);          // a name from the log, as it goes into the result
  const dm = t => { const d = new Date(t); return `${d.getDate()} ${MON[d.getMonth()]}`; };
  const dmy = t => { const d = new Date(t); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
  const wkOf = t => { if (A.weekStartOf) return A.weekStartOf(t); const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime(); };
  const wdOf = t => (new Date(t).getDay() + 6) % 7;          // Monday = 0

  // ---------------- checking one lookup ----------------
  // Returns { from, since, until, exercise, muscle, day, meal, food, get, of, by } with only valid values, or null: a wrong value
  // anywhere means the lookup is not run. A filter that does not fit its kind (a meal on workouts) is ignored.
  function norm(spec) {
    if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return null;
    const g = k => (has(spec, k) ? spec[k] : undefined), absent = v => v === undefined || v === null || v === '';
    const from = g('from'); if (typeof from !== 'string' || !FROMS.includes(from)) return null;
    const out = { from }, lifts = from === 'workouts' || from === 'sets';
    for (const k of ['since', 'until']) { const v = g(k); if (absent(v)) continue; if (typeof v !== 'string' || !realDate(v)) return null; out[k] = v; }
    if (out.since && out.until && out.since > out.until) return null;
    const FITS = { exercise: lifts, muscle: lifts, day: lifts, food: from === 'food' };
    for (const k of ['exercise', 'muscle', 'day', 'food']) {
      const v = g(k); if (absent(v)) continue;
      if (typeof v !== 'string' || v.length > MAX_TEXT || !fold(v)) return null;
      if (FITS[k]) out[k] = v;
    }
    { const v = g('meal'); if (!absent(v)) { if (typeof v !== 'string' || !MEALS.includes(v)) return null; if (from === 'food') out.meal = v; } }
    { const v = g('get'); if (absent(v)) out.get = 'count'; else if (typeof v === 'string' && GETS.includes(v)) out.get = v; else return null; }
    { const v = g('of'); if (absent(v)) out.of = OFS[from][0]; else if (typeof v === 'string' && OFS[from].includes(v)) out.of = v; else return null; }
    { const v = g('by'); if (!absent(v)) { if (typeof v !== 'string' || !BYS[from].includes(v)) return null; out.by = v; } }
    if (['lifted', 'volume', 'reps', 'e1rm'].includes(out.of) && !repsOk()) return null;          // reps are not logged: nothing to add up
    return out;
  }

  // ---------------- the first day of the log, and the range ----------------
  function firstDay() {
    let lo = Infinity; const see = t => { if (isFinite(t) && t > 0 && t < lo) lo = t; };
    for (const s of D.sessions || []) if (s) see(s.start);
    for (const f of D.food || []) if (f) see(f.t);
    for (const b of D.body || []) if (b) see(b.t);
    for (const c of D.checks || []) if (c && c.d && c.sleep > 0) see(msOf(c.d));
    for (const a of D.acts || []) if (a && a.d && (a.steps > 0 || a.sleep > 0)) see(msOf(a.d));
    return lo === Infinity ? null : day0(lo);
  }
  // since/until kept between the first day of the log and today; a range wholly outside the log is "empty" (and keeps the dates asked for)
  function rangeOf(sp, now) {
    const first = firstDay(), today = day0(now), a = sp.since ? msOf(sp.since) : null, b = sp.until ? msOf(sp.until) : null;
    let lo = a != null ? a : first != null ? first : today, hi = b != null ? b : today;
    if (first == null) return { empty: true, why: 'nothing is logged yet', lo, hi, first, today };
    if (hi < first || lo > today) return { empty: true, why: `nothing was logged then (the log runs from ${dmy(first)} to ${dmy(today)})`, lo, hi, first, today };
    lo = Math.max(lo, first); hi = Math.min(hi, today);
    return { empty: false, lo, hi, end: dayAdd(hi, 1), first, today };
  }
  function rangeText(lo, hi, short) {
    const a = new Date(lo), b = new Date(hi);
    if (lo === hi) return dmy(lo);
    if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) return short ? `${a.getDate()} to ${dm(hi)}` : `${dm(lo)} to ${dmy(hi)}`;
    if (a.getFullYear() === b.getFullYear()) return short ? `${dm(lo)} to ${dm(hi)}` : `${dm(lo)} to ${dmy(hi)}`;
    return `${dmy(lo)} to ${dmy(hi)}`;
  }
  // dates as "2, 5, 9 Nov, 3 Dec" (the year only for a month that is not in the range's last year)
  function datesText(times, lastYear) {
    const out = []; let cur = null;
    for (const t of times) {
      const d = new Date(t), ym = d.getFullYear() * 12 + d.getMonth();
      if (!cur || cur.ym !== ym) { cur = { ym, y: d.getFullYear(), m: d.getMonth(), days: [] }; out.push(cur); }
      cur.days.push(d.getDate());
    }
    return out.map(c => `${c.days.join(', ')} ${MON[c.m]}${c.y !== lastYear ? ' ' + c.y : ''}`).join(', ');
  }

  // ---------------- exercises, muscles, days ----------------
  const exSets = new Map();
  const exToks = ex => { let c = exSets.get(ex.id); if (!c || c.n !== ex.name) { c = { n: ex.name, s: new Set(toks(ex.name)) }; exSets.set(ex.id, c); } return c.s; };
  // Ask's own matcher: a whole name takes just that exercise; a loose word ("bench") takes every exercise with that word
  function exMatcher(text) {
    const want = toks(text); if (!want.length) return null;
    const f = fold(text), exact = (S.allExercises ? S.allExercises() : []).filter(e => fold(e.name) === f).map(e => e.id);
    if (exact.length) { const ids = new Set(exact); return ex => ids.has(ex.id); }
    return ex => { const have = exToks(ex); return want.every(w => have.has(w)); };
  }
  // the parts an exercise is mainly for: its hardest-worked ones (as Insights counts them)
  function mainOf(ex, memo) {
    let m = memo.get(ex.id); if (m) return m;
    m = new Set(); const F = window.BodyFig;
    try { const lv = (F && F.levels && F.levels(ex)) || {}, top = Math.max(0, ...Object.values(lv)); if (top > 0) for (const [p, l] of Object.entries(lv)) if (l === top) m.add(p); } catch (e) { /* no parts */ }
    memo.set(ex.id, m); return m;
  }
  const GROUP_SETS = { legs: ['Quads', 'Hamstrings', 'Glutes', 'Calves'], arms: ['Biceps', 'Triceps', 'Forearms'], 'upper body': ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms'], 'lower body': ['Quads', 'Hamstrings', 'Glutes', 'Calves'], core: ['Core'], abs: ['Core'] };
  // a muscle word: the body-part groups ("legs" = quads, hamstrings, glutes, calves), else MuscleMenu's words; { parts: Set, label } or null
  function muscleOf(text) {
    const F = window.BodyFig; if (!F) return null;
    const t = fold(text).replace(/\b(muscles?|days?|training)\b/g, ' ').replace(/\s+/g, ' ').trim(); if (!t) return null;
    const sing = t.replace(/s$/, ''), key = has(GROUP_SETS, t) ? t : has(GROUP_SETS, t + 's') ? t + 's' : has(GROUP_SETS, sing + 's') ? sing + 's' : '';
    let groups = key ? GROUP_SETS[key] : null, label = key || t;
    if (!groups) { const g = (F.GROUPS || []).find(x => fold(x) === t || fold(x) === sing || fold(x) === t + 's'); if (g) { groups = [g]; label = g.toLowerCase(); } }
    if (groups) { const parts = new Set(groups.flatMap(g => F.inGroup(g))); return parts.size ? { parts, label } : null; }
    const M = window.MuscleMenu, m = M && M.match ? M.match(t) : null;
    if (m && m.parts && m.parts.length) return { parts: new Set(m.parts), label: clean(String(m.name || t).toLowerCase(), 30) };
    return null;
  }
  const hits = (main, parts) => { for (const p of main) if (parts.has(p)) return true; return false; };
  const dayHas = (name, want) => { const have = new Set(toks(name || 'Workout')); return want.every(w => have.has(w)); };

  // ---------------- the records of each kind ----------------
  // A record: { t, v (null = not part of this measure), key, label (for "by"), desc }.
  const isTime = ex => !!ex && ex.track === 'time';
  const e1rm = (w, r) => (r <= 1 ? w : w * (1 + r / 30));
  const okE = (w, r) => w > 0 && r >= 1 && r <= 12;
  const itemVol = (ex, ws, t) => (isTime(ex) ? 0 : ws.reduce((a, x) => a + (S.volOf ? S.volOf(ex, x, t) : num(x.w) * num(x.r)), 0));
  const itemsOf = s => {
    const out = [];
    for (const it of s.items || []) { if (!it || it.skipped) continue; const ex = S.getEx(it.ex); if (!ex) continue; out.push({ ex, ws: (it.sets || []).filter(S.work) }); }
    return out;
  };

  // workouts and sets share the filters; returns { recs, used: Map(id -> name) } (used: the exercises the filter took, with data in the range)
  function sessionRecs(sp, r, F) {
    const recs = [], used = new Map(), days = new Map(), memo = new Map(), kind = sp.from, FB = window.BodyFig;
    const groupsOf = ex => { const out = [], m = mainOf(ex, memo); for (const g of (FB && FB.GROUPS) || []) if (FB.inGroup(g).some(p => m.has(p))) out.push(g); return out; };
    for (const s of D.sessions || []) {
      if (!s || !(s.start >= r.lo && s.start < r.end)) continue;
      if (F.dayW && !dayHas(s.dayName, F.dayW)) continue;
      let items = itemsOf(s);
      const dn0 = clean(s.dayName || 'Workout', 40);
      if (F.exOk) { items = items.filter(x => F.exOk(x.ex)); if (!items.some(x => x.ws.length)) continue; }
      if (F.mu) { items = items.filter(x => hits(mainOf(x.ex, memo), F.mu.parts)); if (items.reduce((a, x) => a + x.ws.length, 0) < (kind === 'workouts' ? MIN_SETS : 1)) continue; }
      const filtered = !!(F.exOk || F.mu), sname = dn0, use = filtered ? items : itemsOf(s);
      if (F.dayW) days.set(fold(dn0), dn0);
      for (const x of use) if (x.ws.length && F.exOk) used.set(x.ex.id, clean(x.ex.name));
      if (kind === 'workouts') {
        const whole = Math.max(0, S.gymMs ? S.gymMs(s) : (s.end || s.start) - s.start) / 60000;
        const val = (its) => sp.of === 'workouts' ? 1 : sp.of === 'minutes' ? whole : sp.of === 'sets' ? its.reduce((a, x) => a + x.ws.length, 0) : its.reduce((a, x) => a + itemVol(x.ex, x.ws, s.start), 0);
        if (sp.by === 'exercise') { for (const x of use) if (x.ws.length) recs.push({ t: s.start, v: val([x]), key: x.ex.id, label: clean(x.ex.name), desc: sname }); }
        else if (sp.by === 'muscle') {
          const by = new Map();
          for (const x of use) for (const g of groupsOf(x.ex)) { if (!by.has(g)) by.set(g, []); by.get(g).push(x); }
          for (const [g, its] of by) if (its.reduce((a, x) => a + x.ws.length, 0) >= MIN_SETS) recs.push({ t: s.start, v: val(its), key: g, label: g, desc: sname });
        } else recs.push({ t: s.start, v: val(use), key: sp.by === 'day' ? fold(sname) : '', label: sname, desc: sname });
      } else {
        for (const x of use) {
          if (!x.ws.length) continue;
          const groups = sp.by === 'muscle' ? groupsOf(x.ex) : null, time = isTime(x.ex);
          for (const st of x.ws) {
            const w = num(st.w), rp = num(st.r);
            let v = null;
            if (sp.of === 'sets') v = 1;
            else if (time) v = null;
            else if (sp.of === 'reps') v = rp > 0 ? rp : null;
            else if (sp.of === 'weight') v = w > 0 ? w : null;
            else if (sp.of === 'e1rm') v = okE(w, rp) ? e1rm(w, rp) : null;
            else if (sp.of === 'volume') { const vv = S.volOf ? S.volOf(x.ex, st, s.start) : w * rp; v = vv > 0 ? vv : null; }
            const desc = clean(x.ex.name) + (time ? '' : w > 0 || rp > 0 ? ' ' + (w > 0 ? fmt(w) + ' ' + unit() : 'bodyweight') + (rp > 0 ? ' × ' + fmt(rp) : '') : '');
            if (sp.by === 'exercise') recs.push({ t: s.start, v, key: x.ex.id, label: clean(x.ex.name), desc });
            else if (sp.by === 'day') recs.push({ t: s.start, v, key: fold(sname), label: sname, desc });
            else if (sp.by === 'muscle') { for (const g of groups) recs.push({ t: s.start, v, key: g, label: g, desc }); }
            else recs.push({ t: s.start, v, key: '', label: '', desc });
          }
        }
      }
    }
    return { recs, used, days };
  }
  const mealAt = t => { const d = new Date(t), m = d.getHours() * 60 + d.getMinutes(); return m < 240 ? 'dinner' : m < 630 ? 'breakfast' : m < 720 ? 'snacks' : m < 930 ? 'lunch' : m < 1140 ? 'snacks' : 'dinner'; };
  const mealOf = f => { const Fd = window.Food, c = Fd && Fd.mealOf ? Fd.mealOf(f) : ''; return c === 'b' ? 'breakfast' : c === 'l' ? 'lunch' : c === 'd' ? 'dinner' : c === 'ms' || c === 'es' ? 'snacks' : mealAt(f.t); };
  function foodRecs(sp, r, F) {
    const recs = [], used = new Map(), cells = new Map();
    for (const f of D.food || []) {
      if (!f || !(f.t >= r.lo && f.t < r.end)) continue;
      const left = f.src === 'left', meal = mealOf(f);
      if (sp.meal && meal !== sp.meal) continue;
      if (F.fw) { if (left) continue; const have = new Set(toks(f.name)); if (!F.fw.every(w => have.has(w))) continue; }
      if (sp.by === 'food' && left) continue;
      const nm = clean(f.name), key = sp.by === 'meal' ? meal : sp.by === 'food' ? fold(f.name) : '';
      if (!left) used.set(fold(f.name), nm);
      if (sp.of === 'times') { if (!left) recs.push({ t: f.t, v: 1, key, label: sp.by === 'meal' ? meal : nm, desc: `${nm} (${meal})` }); continue; }
      const ck = keyOf(f.t) + '|' + key; let c = cells.get(ck);
      if (!c) { c = { t: day0(f.t), n: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, key, label: sp.by === 'meal' ? meal : nm, desc: sp.by === 'food' ? nm : '' }; cells.set(ck, c); }
      if (!left) c.n++;
      c.kcal += num(f.kcal); c.protein += num(f.p); c.carbs += num(f.c); c.fat += num(f.f); c.fibre += num(f.fib);
    }
    for (const c of cells.values()) if (c.n) recs.push({ t: c.t, v: sp.of === 'days' ? 1 : c[sp.of], key: c.key, label: c.label, desc: c.desc });
    return { recs, used };
  }
  function sleepRecs(sp, r) {
    const dates = new Set(); for (const c of D.checks || []) if (c && c.d && c.sleep > 0) dates.add(c.d); for (const a of D.acts || []) if (a && a.d && a.sleep > 0) dates.add(a.d);
    const P = window.Progress, recs = [];
    for (const k of dates) {
      const t = msOf(k); if (!(t >= r.lo && t < r.end)) continue;
      let min = 0; try { const sl = P && P.sleepOf ? P.sleepOf(t) : null; min = sl && sl.min > 0 ? sl.min : 0; } catch (e) { min = 0; }
      if (min > 0) recs.push({ t, v: sp.of === 'nights' ? 1 : min / 60, key: '', label: '', desc: '' });
    }
    return { recs };
  }
  const weightRecs = (sp, r) => ({ recs: (D.body || []).filter(b => b && b.kg > 0 && b.t >= r.lo && b.t < r.end).map(b => ({ t: b.t, v: +b.kg, key: '', label: '', desc: '' })) });
  const stepRecs = (sp, r) => ({ recs: (D.acts || []).filter(a => a && a.d && a.steps > 0 && msOf(a.d) >= r.lo && msOf(a.d) < r.end).map(a => ({ t: msOf(a.d), v: +a.steps, key: '', label: '', desc: '' })) });

  // ---------------- the numbers and the words ----------------
  const REC = { workouts: ['workout', 'workouts'], sets: ['set', 'sets'], food: ['day', 'days'], sleep: ['night', 'nights'], weight: ['weigh-in', 'weigh-ins'], steps: ['day', 'days'] };
  const NOUN = {
    workouts: { workouts: 'workouts', minutes: 'time in the gym', lifted: 'weight lifted', sets: 'sets' },
    sets: { sets: 'sets', reps: 'reps', weight: 'weight on a set', e1rm: 'estimated one-rep max', volume: 'weight lifted (weight × reps)' },
    food: { days: 'days with food logged', kcal: 'calories', protein: 'protein', carbs: 'carbs', fat: 'fat', fibre: 'fibre', times: 'times eaten' },
    sleep: { hours: 'sleep a night', nights: 'nights with sleep logged' },
    weight: { kg: 'body weight' },
    steps: { steps: 'steps' },
  };
  const TALLY = new Set(['workouts', 'sets', 'days', 'times', 'nights']);
  const TALLY_NOUN = { workouts: ['workout', 'workouts'], sets: ['set', 'sets'], days: ['day', 'days'], times: ['time', 'times'], nights: ['night', 'nights'] };          // what a tally measure counts (sets of workouts are sets, not workouts)
  const recName = (sp, n) => (sp.from === 'food' && sp.of === 'times' ? (n === 1 ? 'time' : 'times') : REC[sp.from][n === 1 ? 0 : 1]);
  function valText(sp, v) {
    const of = sp.of;
    if (of === 'minutes') return dur(v);
    if (of === 'hours') return dur(v * 60);
    if (of === 'lifted' || of === 'volume' || of === 'weight' || of === 'e1rm' || of === 'kg') return `${fmt(v)} ${unit()}`;
    if (of === 'kcal') return `${fmt0(v)} kcal`;
    if (of === 'protein' || of === 'carbs' || of === 'fat' || of === 'fibre') return `${fmt(v)} g`;
    if (of === 'steps') return `${fmt0(v)} steps`;
    return fmt0(v);
  }
  // one record as text: "12 Nov Push day: 8,400 kg", "12 Nov Bench Press 100 kg × 5", "12 Nov: 72.4 kg"
  function rowText(sp, x) {
    const showV = !TALLY.has(sp.of) && !(sp.from === 'sets' && (sp.of === 'weight' || sp.of === 'reps'));
    return `${dm(x.t)}${x.desc ? ' ' + x.desc : ''}${showV ? ': ' + valText(sp, x.v) : ''}`;
  }
  function stats(list) {
    const L = list.filter(x => x.v != null && isFinite(x.v)); if (!L.length) return null;
    let sum = 0, max = L[0], min = L[0]; for (const x of L) { sum += x.v; if (x.v > max.v) max = x; if (x.v < min.v) min = x; }
    const byT = L.slice().sort((a, b) => a.t - b.t);
    return { n: L.length, sum, avg: sum / L.length, max, min, first: byT[0], last: byT[byT.length - 1], list: byT, days: [...new Set(L.map(x => day0(x.t)))].sort((a, b) => a - b) };
  }
  // the answer for one group (or for all of it); grp: one of several groups, so no list of dates
  function one(sp, st, lastY, grp) {
    const noun = NOUN[sp.from][sp.of];
    switch (sp.get) {
      case 'count': return `${fmt0(st.n)} ${recName(sp, st.n)}${grp ? '' : st.days.length !== st.n ? ` on ${st.days.length} ${plural(st.days.length, 'day')}` : ''}${!grp && st.days.length <= MAX_DATES ? ` (${datesText(st.days, lastY)})` : ''}`;
      case 'sum': return TALLY.has(sp.of) ? `${fmt0(st.sum)} ${TALLY_NOUN[sp.of][st.sum === 1 ? 0 : 1]}` : `${valText(sp, st.sum)} in all, over ${fmt0(st.n)} ${recName(sp, st.n)}`;
      case 'avg': return `${valText(sp, st.avg)} on average per ${recName(sp, 1)} (${fmt0(st.n)} ${recName(sp, st.n)})`;
      case 'max': return `highest ${noun}: ${rowText(sp, st.max)}`;
      case 'min': return `lowest ${noun}: ${rowText(sp, st.min)}`;
      case 'first': return `first: ${rowText(sp, st.first)}`;
      case 'last': return `latest: ${rowText(sp, st.last)}`;
      default: return '';
    }
  }
  function groupRecs(recs, by, lastY) {
    const m = new Map();
    for (const x of recs) {
      let k, label, order = 0;
      if (by === 'week') { const w = wkOf(x.t); k = 'w' + w; label = 'week of ' + dm(w) + (new Date(w).getFullYear() !== lastY ? ' ' + new Date(w).getFullYear() : ''); order = w; }
      else if (by === 'month') { const d = new Date(x.t); k = 'm' + (d.getFullYear() * 12 + d.getMonth()); label = MON[d.getMonth()] + ' ' + d.getFullYear(); order = d.getFullYear() * 12 + d.getMonth(); }
      else if (by === 'weekday') { k = 'd' + wdOf(x.t); label = WD[wdOf(x.t)]; order = wdOf(x.t); }
      else { k = 'k' + x.key; label = x.label || x.key; }
      let g = m.get(k); if (!g) { g = { label, order, recs: [] }; m.set(k, g); }
      g.recs.push(x);
    }
    return [...m.values()];
  }
  const sortValue = (sp, st) => (sp.get === 'count' ? st.n : sp.get === 'avg' ? st.avg : sp.get === 'max' ? st.max.v : sp.get === 'min' ? -st.min.v : sp.get === 'first' ? -st.first.t : sp.get === 'last' ? st.last.t : st.sum);
  const NAMES = used => { const a = [...used.values()]; return a.slice(0, 6).join(', ') + (a.length > 6 ? ` and ${a.length - 6} more` : ''); };

  // ---------------- one lookup ----------------
  // 1.78: the records of one lookup, before they are put into words: { sp, F, r, built } or null (not run)
  function prep(spec, now) {
    const sp = norm(spec); if (!sp) return null;
    // the filters first: a word that matches nothing it can use means the lookup is not run (never "everything")
    const F = { exOk: sp.exercise ? exMatcher(sp.exercise) : null, mu: sp.muscle ? muscleOf(sp.muscle) : null, dayW: sp.day ? toks(sp.day) : null, fw: sp.food ? toks(sp.food) : null };
    if ((sp.exercise && !F.exOk) || (sp.muscle && !F.mu) || (sp.day && !F.dayW.length) || (sp.food && !F.fw.length)) return null;
    const r = rangeOf(sp, now); let built;
    if (r.empty) built = { recs: [], used: new Map() };
    else if (sp.from === 'workouts' || sp.from === 'sets') built = sessionRecs(sp, r, F);
    else if (sp.from === 'food') built = foodRecs(sp, r, F);
    else built = sp.from === 'sleep' ? sleepRecs(sp, r) : sp.from === 'weight' ? weightRecs(sp, r) : stepRecs(sp, r);
    return { sp, F, r, built };
  }
  /** The same lookup as numbers, for the answers worked out on the phone (asklog178.js): { r, st: { n, sum, avg, max, min, first, last, list, days } or null, used: [names] } or null (not run). */
  function pull(spec, now) { const p = prep(spec, now || Date.now()); return p ? { r: p.r, st: stats(p.built.recs), used: [...(p.built.used || new Map()).values()], used8: [...(p.built.used || new Map()).keys()] } : null; }
  // { text, label, ran } or null (not run)
  function runOne(spec, now) {
    const P0 = prep(spec, now); if (!P0) return null; const { sp, F, r, built } = P0, lastY = new Date(r.hi).getFullYear(), isT = TIME_BY.includes(sp.by), words = [], short = [];
    const used = built.used || new Map(), lifts = sp.from === 'workouts' || sp.from === 'sets';
    if (lifts) {
      if (sp.exercise) { const n = used.size; words.push(sp.from === 'workouts' ? `that included ${n ? NAMES(used) : 'an exercise of that name'}` : `of ${n ? NAMES(used) : 'that exercise'}`); short.push(n ? [...used.values()][0] + (n > 1 ? ` +${n - 1}` : '') : 'that exercise'); }
      if (sp.muscle) { words.push(sp.from === 'workouts' ? `with ${MIN_SETS} or more sets for ${F.mu.label}` : `for ${F.mu.label}`); short.push(F.mu.label); }
      if (sp.day) { const dn = [...(built.days || new Map()).values()], names = dn.length ? dn.slice(0, 4).join(', ') + (dn.length > 4 ? ` and ${dn.length - 4} more` : '') : 'a name like that'; words.push(`${sp.from === 'workouts' ? 'on days' : 'in workouts on days'} named ${names}`); short.push(dn.length ? dn[0] + (dn.length > 1 ? ` +${dn.length - 1}` : '') : 'that day'); }
    } else if (sp.from === 'food') {
      if (sp.meal) { words.push(`at ${sp.meal}`); short.push(sp.meal); }
      if (sp.food) { const n = used.size; words.push(`of ${n ? NAMES(used) : 'a food of that name'}`); short.push(n ? [...used.values()][0] + (n > 1 ? ` +${n - 1}` : '') : 'that food'); }
    }
    const label = `${sp.from}${short.length ? ' for ' + short.join(' and ') : ''}, ${rangeText(r.lo, r.hi, true)}`;
    const head = `${sp.from === 'sleep' ? 'sleep (dated by the morning it ended)' : sp.from}${words.length ? ' ' + words.join(' and ') : ''}, ${rangeText(r.lo, r.hi)}`;
    if (r.empty) return { text: `${head}: ${r.why}`, label, ran: true };
    if (sp.exercise && lifts && !(S.allExercises ? S.allExercises() : []).some(e => F.exOk(e))) return { text: `${head}: none of the person's exercises matches that name`, label, ran: true };
    const recs = built.recs.filter(x => x.v != null && isFinite(x.v));
    if (!recs.length) return { text: `${head}: ${sp.get === 'count' || sp.get === 'sum' ? '0 (none in that time)' : 'none in that time'}`, label, ran: true };
    if (!sp.by) {
      const st = stats(recs);
      if (sp.get === 'list') {
        const last = st.list.slice(-MAX_ROWS), rows = [];
        for (const x of last) { const t = rowText(sp, x), q = rows[rows.length - 1]; if (q && q.t === t) q.n++; else rows.push({ t, n: 1 }); }          // the same set again and again is one row and a count
        return { text: `${head}: ${last.length < st.list.length ? `latest ${last.length} of ${st.list.length}: ` : ''}${rows.map(x => (x.n > 1 ? `${x.t} (${x.n} ${recName(sp, x.n)})` : x.t)).join('; ')}`, label, ran: true };
      }
      return { text: `${head}: ${one(sp, st, lastY, false)}`, label, ran: true };
    }
    let gs = groupRecs(recs, sp.by, lastY).map(g => Object.assign(g, { st: stats(g.recs) })).filter(g => g.st), note = '';
    if (isT) gs.sort((a, b) => a.order - b.order); else gs.sort((a, b) => sortValue(sp, b.st) - sortValue(sp, a.st) || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0));
    if (gs.length > MAX_GROUPS) { const recent = isT && sp.by !== 'weekday'; note = ` (${recent ? 'latest' : 'top'} ${MAX_GROUPS} of ${gs.length})`; gs = recent ? gs.slice(-MAX_GROUPS) : gs.slice(0, MAX_GROUPS); }
    const byWord = { week: 'week', month: 'month', weekday: 'weekday', exercise: 'exercise', muscle: 'muscle', day: 'day name', meal: 'meal', food: 'food' }[sp.by], g2 = Object.assign({}, sp, { get: sp.get === 'list' ? 'sum' : sp.get });
    return { text: `${head}, by ${byWord}${note}: ${gs.map(g => `${clean(g.label, 40)}: ${one(g2, g.st, lastY, true)}`).join('; ')}`, label, ran: true };
  }

  // ---------------- the lookups of one question ----------------
  function fit(s, cap) {
    if (s.length <= cap) return s;
    const cut = s.slice(0, cap - 1), i = Math.max(cut.lastIndexOf('; '), cut.lastIndexOf(', '), cut.lastIndexOf(' '));
    return (i > cap * 0.5 ? cut.slice(0, i) : cut) + '…';
  }
  // list: what the server asked for (at most 3 are looked at). -> { found: the text to send, done: [{ label }] for the lookups that ran }
  function run(list, now) {
    now = now || Date.now();
    const specs = Array.isArray(list) ? list.slice(0, MAX_SPECS) : [], cap = specs.length ? Math.floor(MAX_LETTERS / specs.length) : MAX_LETTERS, blocks = [], done = [];
    specs.forEach((spec, i) => {
      let res = null; try { res = runOne(spec, now); } catch (e) { res = null; }
      if (!res || !res.ran) { blocks.push(`LOOKUP ${i + 1} could not be run.`); return; }
      blocks.push(fit(`LOOKUP ${i + 1}: ${res.text}.`, cap));
      done.push({ label: res.label });
    });
    return { found: blocks.join('\n').slice(0, MAX_LETTERS), done };
  }

  window.AskLook = { pull, run, runOne, norm, rangeOf, firstDay, muscleOf, exMatcher, FROMS, GETS, OFS, BYS, MEALS };
})();
