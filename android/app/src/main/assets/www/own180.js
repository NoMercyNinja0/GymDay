/* GymDay 1.80 · Numbers you can type (own180.js, own180.css). The numbers GymDay only counted or worked out by itself:
   1 · the time of one exercise in a saved workout (Edit, the exercise opened);
   2 · the steps of a day the phone did not count (Food, Burnt and activities; the Day page);
   3 · the calories of a whole meal, in one number (a tap on the meal's total, or its three dots);
   4 · what was there before GymDay: the heaviest lifts, the farthest run, the fastest 5 km, and the totals (workouts, weight lifted, km). They count in Records and the
       milestones, in the badges and in Lifted so far, and a new record has to beat them from then on. Goals, calories and the clubs' tables don't change.
   Every one of them says what it was and what it is, and Undo takes it back. Kept: items[].tm (a typed time), acts[].ts (typed steps; s0: what the phone had counted),
   settings.before = { n, wt, km, far, t5, l: { exercise: [weight, reps, when it was typed, 1: on the exercise's own page] } } (weights in the person's unit; t5 in seconds).
   window.__own180 = false, before the page loads: none of it. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166; if (!A || !S || !N || !N.on() || window.__own180 === false) return;
  const { ACT, VIEWS, esc, num } = A, D = S.data, { ic, row } = N, $ = s => document.querySelector(s), st = () => D.settings, C = () => window.Calories, F = () => window.Food, MIN = 60000;
  const n0 = v => Math.round(v || 0).toLocaleString('en-US'), plural = (n, w) => `${n0(n)} ${w}${Math.round(n) === 1 ? '' : 's'}`, lb = () => A.unit() === 'lb', kgOf = v => num(v) * (lb() ? 0.45359237 : 1);
  const val = id => { const i = $('#' + id); return i ? String(i.value || '').trim() : ''; }, bad = id => { const i = $('#' + id); return !!(i && i.validity && i.validity.badInput); };
  const day0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }, keyOf = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const dayLow = t => { const s = A.fmtDate(t); return /^(Today|Yesterday)$/.test(s) ? s.toLowerCase() : `on ${s}`; };
  /** A change to the log: done, saved, told in one line, and taken back with Undo (back: puts the old numbers in again, whatever else has changed since). */
  function change(f, say, back) {
    f(); S.save(true); A.rerender(); const m = typeof say === 'function' ? say() : say;
    if (window.Motion && window.Motion.undoToast) window.Motion.undoToast(m, () => { back(); S.save(true); A.rerender(); }); else window.toast(m);
  }
  const copy = o => (o == null ? null : JSON.parse(JSON.stringify(o))), into0 = (o, was) => { const u = o.u; for (const k of Object.keys(o)) delete o[k]; Object.assign(o, copy(was)); if (u != null) o.u = u; };
  const foot = (act, del) => `<div class="row mt16"><button type="button" class="btn" data-act="closeSheet">Cancel</button><button type="button" class="btn primary grow" data-act="${act}">Save</button></div>${del ? `<button type="button" class="btn danger block mt12" data-act="${del[0]}">${del[1]}</button>` : ''}`;
  // a sheet with a box or two: the first one in hand, Enter saves
  const ready = (id, act, more) => sh => {
    const i = sh.querySelector('#' + id); if (i) setTimeout(() => { try { i.focus(); if (i.value) i.select(); } catch (e) { /* the box is there to be tapped */ } }, 60);
    sh.querySelector('.panel').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); ACT[act](); } }); if (more) more(sh);
  };

  // ---------------------------------------------------------------- 1 · the time of one exercise in a saved workout
  const spent = ms => A.fmtDur(Math.max(1, Math.round(ms / MIN)) * MIN).replace(/ /g, '\u00a0');
  let T = null; const gymTxt = s => A.fmtDur(Math.round(S.gymMs(s) / MIN) * MIN);          // (as Edit says it)
  const timeLink = (it, i, ex) => `<button type="button" class="n-link ow8-t" data-act="owTime" data-i="${i}" aria-label="${num(it.ms) >= 1000 ? `Time on ${esc(ex.name)}: ${spent(it.ms)}. Change it` : `Add the time ${esc(ex.name)} took`}">${ic('clock', 18, 2)}<span>${num(it.ms) >= 1000 ? spent(it.ms) : 'Add its time'}</span></button>`;
  ACT.owTime = el => {
    const s = A.curSession(), i = +el.dataset.i, it = s && s.items[i], ex = it && S.getEx(it.ex); if (!it || !ex || !A.inEdit()) return; T = { id: s.id, i, ex: it.ex };
    A.openSheet(`<h2>Time on ${esc(ex.name)}</h2><p class="small muted ow8-s">From its first set to its last, with the rest between them.</p>${A.fl({ id: 'owMin', label: 'Time', kind: 'num', mode: 'numeric', suffix: 'min', value: num(it.ms) >= MIN / 2 ? Math.round(it.ms / MIN) : '', attrs: 'min="0" max="600" enterkeyhint="done"' })}
      <p class="xs dim mt8">The whole workout was ${gymTxt(s)}. Leave it empty to show no time.</p>${foot('owTimeSave')}`, ready('owMin', 'owTimeSave'), () => { T = null; });
  };
  ACT.owTimeSave = () => {
    const t = T, s = t && D.sessions.find(x => x.id === t.id), it = s && s.items[t.i]; if (!it || it.ex !== t.ex) { A.closeSheet(); return; }
    const v = Math.round(num(val('owMin'))), gym = Math.round(S.gymMs(s) / MIN); if (bad('owMin') || v < 0 || v > 600) { A.fieldErr('owMin', 'Type the minutes, like 12'); return; }
    if (v > 0 && gym > 0 && v > gym) { A.fieldErr('owMin', `The whole workout was ${gymTxt(s)}`); return; }
    const was = num(it.ms) >= 1000 ? Math.max(1, Math.round(it.ms / MIN)) : 0; A.closeSheet(); if (v === was) return; const nm = S.getEx(it.ex).name, ms0 = it.ms, tm0 = it.tm;
    change(() => { if (v) { it.ms = v * MIN; it.tm = 1; } else { it.ms = 0; delete it.tm; } }, `${nm}: ${was ? `${spent(was * MIN)} → ` : ''}${v ? spent(v * MIN) : 'no time'}`,
      () => { const x = D.sessions.find(z => z.id === t.id), y = x && x.items[t.i]; if (!y || y.ex !== t.ex) return; y.ms = ms0; if (tm0) y.tm = tm0; else delete y.tm; });
  };

  // ---------------------------------------------------------------- 2 · the steps of a day
  const actAt = t0 => (D.acts || []).find(a => a.d === keyOf(t0)) || null, BARE = new Set(['id', 'd', 'steps', 'ts', 's0', 'at', 'u']);
  /** A day's record that holds nothing but steps somebody typed: the watch's or the phone's numbers can still come in beside them. */
  const stepsOnly = a => !!a && a.ts === 1 && Object.keys(a).every(k => BARE.has(k));
  const pen = () => ic('edit', 20, 2, 'n-chev');
  function stepsRow(t0) {
    const a = actAt(t0), n = a && a.steps > 0 ? a.steps : 0;
    return `<div class="card n-rowsbox" id="owSteps">${row('owSteps', 'footprints', 'Steps', n ? `${n0(n)}${a.ts ? ', typed by you' : ''}` : `None counted ${t0 === day0(Date.now()) ? 'today' : 'that day'}. Type them`, { data: ` data-t="${t0}"`, end: pen() })}</div>`;
  }
  const stepsLink = (t0, n) => { const a = actAt(t0); return n && !(a && a.ts) ? '' : `<button type="button" class="n-link ow8-sl" data-act="owSteps" data-t="${t0}">${ic('edit', 18, 2)}<span>${n ? 'Change the steps' : 'Type your steps'}</span></button>`; };
  let ST = 0;
  ACT.owSteps = el => {
    const t = el && el.dataset ? +(el.dataset.t || el.dataset.id) : 0; ST = t > 0 ? day0(t) : day0(Date.now()); const a = actAt(ST), c = C(), d = c && c.dayOf ? c.dayOf(ST) : null, base = c && c.stepBase ? c.stepBase() : 0;
    const why = !d ? '' : d.onWatch ? 'Burnt stays at your watch’s number for this day.' : d.base != null && base && !st().kcStepsOff ? `Steps beyond a usual day for you (${n0(base)}) add a little to Burnt. Walks and runs you logged are left out, so nothing is counted twice.` : '';
    A.openSheet(`<h2>Your steps</h2><p class="small muted ow8-s">${esc(A.fmtDate(ST))}</p>${A.fl({ id: 'owStepsIn', label: 'Steps', kind: 'num', mode: 'numeric', value: a && a.steps > 0 ? Math.round(a.steps) : '', attrs: 'min="0" max="120000" enterkeyhint="done"' })}
      ${why ? `<p class="xs dim mt8">${why}</p>` : ''}${foot('owStepsSave')}`, ready('owStepsIn', 'owStepsSave'));
  };
  ACT.owStepsSave = () => {
    const t0 = ST, key = keyOf(t0), v = Math.round(num(val('owStepsIn'))), a = actAt(t0), was = a && a.steps > 0 ? Math.round(a.steps) : 0; if (bad('owStepsIn') || v < 0 || v > 120000) { A.fieldErr('owStepsIn', 'Check the number'); return; }
    A.closeSheet(); if (v === was) return; const c = C(), burnt = () => (c && c.dayOf ? Math.round(c.dayOf(t0).burnt) : 0), b0 = burnt(), old = copy(a);
    change(() => {
      const L = D.acts = D.acts || [], i = L.findIndex(x => x.d === key); let r = i >= 0 ? L[i] : null;
      if (!v) { if (!r) return; if (stepsOnly(r)) { L.splice(i, 1); return; } if (r.s0 > 0) r.steps = r.s0; else delete r.steps; delete r.ts; delete r.s0; return; }
      if (!r) { r = { id: 'act-' + key.replace(/-/g, ''), d: key, at: Date.now() }; L.push(r); } if (!r.ts && r.steps > 0) r.s0 = r.steps; r.steps = v; r.ts = 1;
    }, () => { const b1 = burnt(), n = actAt(t0); return `${n && n.steps ? plural(n.steps, 'step') : 'No steps'} ${dayLow(t0)}${b1 !== b0 && b0 > 0 ? `. Burnt ${n0(b0)} → ${n0(b1)} kcal` : ''}`; },
    () => { const L = D.acts || [], i = L.findIndex(x => x.d === key); if (!old) { if (i >= 0) L.splice(i, 1); } else if (i >= 0) into0(L[i], old); else (D.acts = L).push(old); });
  };

  // ---------------------------------------------------------------- 3 · a whole meal's calories in one number
  const mealName = k => ((F().MEALS || []).find(m => m[0] === k) || ['', 'Meal'])[1];
  const mealOf = (t0, k) => { const L = C().dayOf(t0).food.filter(e => F().mealOf(e) === k); return { L, sum: Math.round(L.reduce((a, e) => a + num(e.kcal), 0)) }; };
  let ML = null;
  ACT.owMeal = el => {
    const f = F(), c = C(), k = el.dataset.meal; if (!f || !c || !f.scaleNums) return; const t0 = c.day ? c.day() : day0(Date.now()), m = mealOf(t0, k), n = m.L.filter(e => e.src !== 'left').length; if (!n || !(m.sum > 0)) return; ML = { t0, k };
    if (f.loadDb) f.loadDb().catch(() => null);          // (what one food's numbers were is kept with it, so that changing it later starts from these)
    A.openSheet(`<h2>${esc(mealName(k))}, all of it</h2><p class="small muted ow8-s">${esc(A.fmtDate(t0))}. Type what the whole meal had. ${n === 1 ? 'Its food keeps its amount: the' : 'Its foods keep their amounts: their'} calories, protein, carbs, fat and fibre move together.</p>${A.fl({ id: 'owKcal', label: 'Calories in all', kind: 'num', mode: 'numeric', suffix: 'kcal', value: m.sum, attrs: 'min="1" max="15000" enterkeyhint="done"' })}<div id="owPv" class="ow8-pv" aria-live="polite"></div>${foot('owMealSave')}`,
      ready('owKcal', 'owMealSave', sh => sh.querySelector('#owKcal').addEventListener('input', paint)), () => { ML = null; }); paint();
  };
  // each food, from what it is to what it will be
  function paint() {
    const b = $('#owPv'), t = ML; if (!b || !t) return; const m = mealOf(t.t0, t.k), v = Math.round(num(val('owKcal'))), k = v / m.sum; if (!(v > 0) || v === m.sum || v > 15000) { b.innerHTML = ''; return; }
    const L = m.L.slice().sort((a, z) => Math.abs(z.kcal) - Math.abs(a.kcal)), few = L.slice(0, 5);
    b.innerHTML = few.map(e => `<div class="ow8-r"><span class="grow">${esc(e.src === 'left' ? 'Leftovers' : e.name)}</span><span class="nw">${n0(e.kcal).replace('-', '−')} → <b>${n0(num(e.kcal) * k).replace('-', '−')}</b></span></div>`).join('') + (L.length > few.length ? `<div class="ow8-r"><span class="grow">and ${L.length - few.length} more</span></div>` : '');
  }
  ACT.owMealSave = async () => {
    const t = ML; if (!t) { A.closeSheet(); return; } const m = mealOf(t.t0, t.k), v = Math.round(num(val('owKcal'))); if (bad('owKcal') || !(v >= 1 && v <= 15000)) { A.fieldErr('owKcal', 'Type the calories of the whole meal, like 650'); return; } if (v === m.sum || !(m.sum > 0)) { A.closeSheet(); return; }
    if (F().loadDb && F().dbReady && !F().dbReady()) await Promise.race([F().loadDb().catch(() => null), new Promise(r => setTimeout(r, 2500))]);
    if (ML !== t) return; A.closeSheet(); const k = v / m.sum, ids = m.L.map(e => e.id), old = m.L.map(copy);
    change(() => {
      const L = D.food.filter(e => ids.includes(e.id)); L.forEach(e => F().scaleNums(e, k));
      const off = v - L.reduce((a, e) => a + num(e.kcal), 0), big = L.filter(e => e.src !== 'left').sort((a, z) => z.kcal - a.kcal)[0]; if (off && big) { big.kcal += off; if (big.items && big.items.length) big.items.slice().sort((a, z) => z.kcal - a.kcal)[0].kcal += off; }          // rounding: the meal is exactly what was typed
    }, `${mealName(t.k)}: ${n0(m.sum)} → ${n0(v)} kcal`, () => { for (const o of old) { const e = D.food.find(x => x.id === o.id); if (e) into0(e, o); } });
  };

  // ---------------------------------------------------------------- 4 · before GymDay
  const B0 = () => { const b = st().before; return b && typeof b === 'object' && !Array.isArray(b) ? b : {}; };
  function keep(f) { const b = JSON.parse(JSON.stringify(B0())); f(b); if (b.l && !Object.keys(b.l).length) delete b.l; for (const k of Object.keys(b)) if (!b[k]) delete b[k]; if (Object.keys(b).length) st().before = b; else delete st().before; }
  const liftable = ex => !!ex && ex.track !== 'time' && !ex.assist;
  const lift = id => { const x = (B0().l || {})[id]; return Array.isArray(x) && (num(x[0]) > 0 || num(x[1]) > 0) ? { w: num(x[0]), r: Math.round(num(x[1])), at: num(x[2]), own: !!x[3] } : null; };
  const lifts = () => Object.keys(B0().l || {}).map(id => ({ ex: S.getEx(id), p: lift(id) })).filter(x => x.ex && x.p && liftable(x.ex)).sort((a, z) => a.ex.name.localeCompare(z.ex.name));
  const totals = () => ({ n: Math.max(0, Math.round(num(B0().n))), kg: Math.max(0, kgOf(B0().wt)), km: Math.max(0, num(B0().km)) }), runs = () => ({ far: num(B0().far), t5: Math.round(num(B0().t5)), km: num(B0().km) });
  const any = () => Object.keys(B0()).length > 0, whenTxt = p => (p && p.own ? 'Typed by you' : 'Before GymDay');
  /** What stood before a workout (App.recordsFor), with what was typed counted in when the workout ended after it was typed. */
  function into(r, ex, t) {
    const p = ex && liftable(ex) ? lift(ex.id) : null; if (!p || !(p.w > 0) || t < p.at) return r;
    if (!r.w || p.w > r.w.v) r.w = { v: p.w, r: p.r, date: 0, pre: 1 }; if (A.repsOn() && p.r >= 1 && p.r <= 12) { const v = A.e1rm(p.w, p.r); if (!r.e || v > r.e.v) r.e = { v, w: p.w, r: p.r, date: 0, pre: 1 }; } return r;
  }
  /** The first step of an exercise's ladder (records177.js): k 'w' the weight, 'r' the reps of a bodyweight set. */
  const point = (ex, k) => { const p = ex && liftable(ex) ? lift(ex.id) : null, v = !p ? 0 : k === 'r' ? (p.w > 0 ? 0 : p.r) : p.w; return v > 0 ? { t: 0, v, r: p.r, id: '', pre: 1, own: p.own } : null; };
  const liftTxt = (ex, p) => (p.w > 0 ? `${ex.track === 'bw' ? '+' : ''}${A.fmtW(p.w)}\u00a0${A.unit()}${p.r ? `\u00a0×\u00a0${p.r}` : ''}` : `${plural(p.r, 'rep')}`);
  const m5 = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, kmTxt = v => `${(+num(v).toFixed(2)).toLocaleString('en-US')}\u00a0km`, wTxt = v => `${A.fmtBig(num(v))}\u00a0${A.unit()}`;
  const loggedTop = id => { let m = 0; for (const r of S.sessionsFor(id).concat(D.active ? D.active.items.filter(it => it.ex === id && !it.skipped) : [])) for (const x of r.sets) if (S.work(x) && num(x.w) > m) m = num(x.w); return m; };          // (what is ticked in the running workout too)
  // the badges are counted again; those that only what was before GymDay earns have no day (1)
  function badges() { const h = st().badges; if (h) for (const k of Object.keys(h)) if (num(h[k]) <= 1) delete h[k]; const X = window.Extras; if (X && X.checkBadges && D.sessions.length + totals().n > 0) X.checkBadges(); return Object.values(st().badges || {}).filter(v => num(v) === 1).length; }
  // "Heaviest" on the exercise's own page follows
  function heaviest(id, was) {
    const xd = S.exData(id), p = lift(id), top = loggedTop(id), a = D.active; if (p && p.w > num(xd.max)) { xd.max = p.w; xd.maxDate = null; } else if (was && was.w > 0 && num(xd.max) === was.w && !(p && p.w >= was.w)) { xd.max = Math.max(top, p ? p.w : 0) || null; if (!xd.max || xd.max !== top) xd.maxDate = null; }
    if (a && a.tb && a.tb[id]) a.tb[id] = { max: xd.max, maxDate: xd.maxDate };
  }
  // what some of these numbers were, or one lift with the exercise's "Heaviest", to be put back: only those, so that a later change to another one stays
  const held = ks => { const was = ks.map(k => B0()[k]); return () => { keep(b => ks.forEach((k, i) => { b[k] = was[i]; })); badges(); }; };
  const heldLift = id => { const o = copy((B0().l || {})[id]), x = S.exData(id), m = [x.max, x.maxDate]; return () => { keep(b => { if (o) (b.l = b.l || {})[id] = o; else if (b.l) delete b.l[id]; }); const y = S.exData(id), a = D.active; y.max = m[0]; y.maxDate = m[1]; if (a && a.tb && a.tb[id]) a.tb[id] = { max: y.max, maxDate: y.maxDate }; }; };
  const totTxt = () => { const b = B0(); return [num(b.n) ? plural(b.n, 'workout') : '', num(b.wt) ? wTxt(b.wt) : '', num(b.km) ? kmTxt(b.km) : ''].filter(Boolean).join(' · '); };
  const runTxt = () => { const r = runs(); return [r.far ? `Farthest ${kmTxt(r.far)}` : '', r.t5 ? `5 km in ${m5(r.t5)}` : ''].filter(Boolean).join(' · '); };

  VIEWS.before = {
    html() {
      const L = lifts(), run = !window.Cardio178 || window.Cardio178.is(S.getEx('outdoor-run'));
      return `<div class="top pg-top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Before GymDay</h1><div class="sub">What you did before you had the app</div></div></div>
        <p class="small muted bf8-lead">It counts in your records and milestones, your badges and Lifted so far. Your goals, your calories and the clubs’ tables stay as they are.</p>
        <div class="card n-rowsbox" id="bfTop">${row('bfTot', 'medal', 'Totals', totTxt() || 'Workouts, weight lifted, distance', { end: pen() })}${run ? row('bfRun', 'run', 'Running', runTxt() || 'Your farthest run and your fastest 5 km', { end: pen() }) : ''}</div>
        <div class="sec-h"><span>Heaviest lifts</span>${L.length ? `<span class="dim">${L.length}</span>` : ''}</div>
        <div class="card n-rowsbox" id="bfLifts">${L.map(({ ex, p }) => `<button type="button" class="n-row" data-act="bfLift" data-id="${esc(ex.id)}">${A.thumb(ex)}<span class="n-rowt"><span class="n-rown">${esc(ex.name)}</span><span class="n-rows">${liftTxt(ex, p)}</span></span>${pen()}</button>`).join('')}${row('bfAdd', 'plus', L.length ? 'Add another lift' : 'Add a lift', L.length ? '' : 'The most you lifted on it', { end: '' })}</div>`;
    }
  };
  ACT.bfOpen = () => { if (A.top().name !== 'before') { A.closeSheet(); A.go('before'); } };

  // the totals
  ACT.bfTot = () => {
    const b = B0(); A.openSheet(`<h2>Totals before GymDay</h2><p class="small muted ow8-s">About is fine. Leave out what you don’t know.</p>${A.fl({ id: 'bfN', label: 'Workouts', kind: 'num', mode: 'numeric', value: num(b.n) || '', attrs: 'min="0" max="20000"' })}${A.fl({ id: 'bfW', label: 'Weight lifted, all sets together', kind: 'num', mode: 'decimal', suffix: A.unit(), value: num(b.wt) || '', attrs: 'min="0"' })}${A.fl({ id: 'bfK', label: 'Distance run', kind: 'num', mode: 'decimal', suffix: 'km', value: num(b.km) || '', attrs: 'min="0" enterkeyhint="done"' })}
      <p class="xs dim mt8">Weight lifted is weight × reps, added up: 3 sets of 10 with 50 ${A.unit()} is 1,500 ${A.unit()}.</p>${foot('bfTotSave')}`, ready('bfN', 'bfTotSave'));
  };
  ACT.bfTotSave = () => {
    const n = Math.round(num(val('bfN'))), w = num(val('bfW')), k = num(val('bfK')), b = B0(), e = []; if (bad('bfN') || n < 0 || n > 20000) e.push(['bfN', 'Check the number']); if (bad('bfW') || w < 0 || kgOf(w) > 5e7) e.push(['bfW', 'Check the number']); if (bad('bfK') || k < 0 || k > 200000) e.push(['bfK', 'Check the number']); if (e.length) { A.fieldErrs(e); return; }
    A.closeSheet(); if (n === num(b.n) && w === num(b.wt) && k === num(b.km)) return; let got = 0; const back = held(['n', 'wt', 'km']);
    change(() => { keep(x => { x.n = n; x.wt = Math.round(w * 100) / 100; x.km = Math.round(k * 100) / 100; }); got = badges(); }, () => (totTxt() ? `Counted in: ${totTxt()}${got ? `. ${plural(got, 'badge')} yours already` : ''}` : 'Nothing from before GymDay is counted'), back);
  };
  // the runs
  ACT.bfRun = () => {
    const r = runs(); A.openSheet(`<h2>Running before GymDay</h2><p class="small muted ow8-s">Leave out what you don’t know.</p>${A.fl({ id: 'bfFar', label: 'Farthest run', kind: 'num', mode: 'decimal', suffix: 'km', value: r.far || '', attrs: 'min="0"' })}
      <div class="lbl bf8-l">Fastest 5 km</div><div class="row fl-row"><div class="grow">${A.fl({ id: 'bfMin', label: 'Minutes', kind: 'num', mode: 'numeric', suffix: 'min', value: r.t5 ? Math.floor(r.t5 / 60) : '', attrs: 'min="0"' })}</div><div class="grow">${A.fl({ id: 'bfSec', label: 'Seconds', kind: 'num', mode: 'numeric', suffix: 's', value: r.t5 ? r.t5 % 60 : '', attrs: 'min="0" max="59" enterkeyhint="done"' })}</div></div>${foot('bfRunSave')}`, ready('bfFar', 'bfRunSave'));
  };
  ACT.bfRunSave = () => {
    const far = num(val('bfFar')), m = Math.round(num(val('bfMin'))), s = Math.round(num(val('bfSec'))), t = m * 60 + s, r = runs(), e = []; if (bad('bfFar') || far < 0 || far > 500) e.push(['bfFar', 'Check the distance']); if (bad('bfMin') || bad('bfSec') || m < 0 || s < 0 || s > 59) e.push(['bfMin', 'Minutes and seconds, like 27 and 30']); else if (t && (t < 720 || t > 10800)) e.push(['bfMin', t < 720 ? 'Nobody has run 5 km that fast' : 'Check the time']); if (e.length) { A.fieldErrs(e); return; }
    A.closeSheet(); if (far === r.far && t === r.t5) return; const back = held(['far', 't5']); change(() => keep(x => { x.far = Math.round(far * 100) / 100; x.t5 = t; }), () => (runTxt() ? `Before GymDay: ${runTxt()}` : 'No runs from before GymDay'), back);
  };
  // a lift: which exercise, then what it was
  const hit = (e, w) => { const n = ` ${e.name} ${(e.aka || []).join(' ')} ${e.group || ''}`.toLowerCase(); return w.every(x => n.includes(x)); };
  function found(q) {
    const w = q.toLowerCase().split(/\s+/).filter(Boolean), had = B0().l || {}; if (w.join('').length > 1) return S.allExercises().filter(e => liftable(e) && hit(e, w)).map(e => ({ e, k: (e.name.toLowerCase().startsWith(w[0]) ? 0 : 1) * 100 + e.name.length })).sort((a, z) => a.k - z.k).slice(0, 8).map(x => x.e);
    const n = {}; for (const s of D.sessions.slice(0, 60)) for (const it of s.items) n[it.ex] = (n[it.ex] || 0) + 1;          // nothing typed yet: what the person does most
    const L = Object.keys(n).sort((a, z) => n[z] - n[a]).map(id => S.getEx(id)).filter(e => liftable(e) && !had[e.id]); return (L.length ? L : ['bench-press', 'back-squat', 'conventional-deadlift'].map(id => S.getEx(id)).filter(e => e && liftable(e) && !had[e.id])).slice(0, 6);
  }
  const list = q => { const L = found(q); return L.map(e => `<button type="button" class="n-row" data-act="bfLift" data-id="${esc(e.id)}">${A.thumb(e)}<span class="n-rowt"><span class="n-rown">${esc(e.name)}</span><span class="n-rows">${esc(e.group || '')}</span></span>${ic('chevR', 18, 2, 'n-chev')}</button>`).join('') || `<p class="small muted mt12">No exercise with “${esc(q)}”. Try fewer letters.</p>`; };
  ACT.bfAdd = () => A.openSheet(`<h2>Which exercise?</h2><input class="input mt8" id="bfQ" type="search" placeholder="Search exercises" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Search exercises"><div class="n-rowsbox bf8-r" id="bfR">${list('')}</div><button type="button" class="btn block mt12" data-act="closeSheet">Cancel</button>`, sh => { const i = sh.querySelector('#bfQ'); i.addEventListener('input', () => { sh.querySelector('#bfR').innerHTML = list(i.value.trim()); }); });
  let LF = '';
  ACT.bfLift = el => {
    const ex = S.getEx(el.dataset.id); if (!liftable(ex)) return; LF = ex.id; const p = lift(ex.id), bw = ex.track === 'bw', two = ex.pair || (S.isPair && S.isPair(ex));
    A.openSheet(`<h2>${esc(ex.name)}</h2><p class="small muted ow8-s">Your best before GymDay${bw ? ': the added weight, or the most reps without any' : two ? ', in each hand' : ''}.</p><div class="row fl-row"><div class="grow">${A.fl({ id: 'bfLw', label: bw ? 'Added weight' : 'Weight', kind: 'num', mode: 'decimal', suffix: A.unit(), value: p && p.w ? p.w : '', attrs: 'min="0"' })}</div><div class="grow">${A.fl({ id: 'bfLr', label: 'Reps', kind: 'num', mode: 'numeric', value: p && p.r ? p.r : '', attrs: 'min="0" max="500" enterkeyhint="done"' })}</div></div>
      <p class="xs dim mt8">From now on, a new record has to beat it. What you logged stays as it is.${bw ? '' : ' You can leave the reps out.'}</p>${foot('bfLiftSave', p ? ['bfLiftDel', 'Remove it'] : null)}`, ready('bfLw', 'bfLiftSave'));
  };
  ACT.bfLiftSave = () => {
    const ex = S.getEx(LF), bw = ex && ex.track === 'bw', w = num(val('bfLw')), r = Math.round(num(val('bfLr'))), was = ex ? lift(ex.id) : null, e = []; if (!ex) { A.closeSheet(); return; }
    if (bad('bfLw') || w < 0 || kgOf(w) > 1000 || (!(w > 0) && !(bw && r > 0))) e.push(['bfLw', w > 0 ? 'Check the weight' : bw ? 'Type the added weight, or the reps' : 'Type the weight']); if (bad('bfLr') || r < 0 || r > 500) e.push(['bfLr', 'Check the reps']); if (e.length) { A.fieldErrs(e); return; }
    A.closeSheet(); if (was && was.w === w && was.r === r) return; const back = heldLift(ex.id); change(() => { keep(b => { (b.l = b.l || {})[ex.id] = [Math.round(w * 100) / 100, r, Date.now()]; }); heaviest(ex.id, was); }, () => `${ex.name}: ${was ? `${liftTxt(ex, was)} → ` : ''}${liftTxt(ex, lift(ex.id))}, before GymDay`, back);
  };
  ACT.bfLiftDel = () => { const ex = S.getEx(LF), was = ex ? lift(ex.id) : null; A.closeSheet(); if (!was) return; const back = heldLift(ex.id); change(() => { keep(b => { if (b.l) delete b.l[ex.id]; }); heaviest(ex.id, was); }, `${ex.name}: removed`, back); };
  // "Heaviest" typed on an exercise's own page, above everything logged: a record too. Typed down again, or emptied: no longer
  const save0 = ACT.saveMax;
  if (save0) ACT.saveMax = function (el) {
    const id = el.dataset.id, ex = S.getEx(id), i = $('#maxIn'), v = i ? Math.round(num(i.value) * 100) / 100 : 0, r = save0.apply(this, arguments); if (el.dataset.k === 'orm' || !i || !liftable(ex)) return r;
    const p = lift(id); if (v > loggedTop(id) + 1e-9) { if (!p || p.w !== v) { keep(b => { (b.l = b.l || {})[id] = [v, 0, Date.now(), 1]; }); S.save(true); A.rerender(); } } else if (p && p.w !== v) { keep(b => { if (b.l) delete b.l[id]; }); S.save(true); A.rerender(); } return r;
  };

  // where it is found: Records, Badges, Lifted so far
  const link = t => `<button type="button" class="n-link bf8-go" data-act="bfOpen"><span>${t}</span>${ic('chevR', 18, 2)}</button>`;
  const goRow = () => `<div class="card n-rowsbox bf8-c" id="bfGo">${row('bfOpen', 'clock', 'Before GymDay', any() ? 'Change your old records and totals' : 'Trained before? Add your old records and totals')}</div>`;
  if (VIEWS.records) { const r0 = VIEWS.records.html; VIEWS.records.html = function (p) { const h = r0.call(this, p), i = h.indexOf('<p class="xs dim rc7-note">'); return i < 0 ? h + goRow() : h.slice(0, i) + goRow() + h.slice(i); }; }
  if (VIEWS.badges) { const b0 = VIEWS.badges.html; VIEWS.badges.html = function (p) { const t = totals(); return b0.call(this, p) + link(t.n || t.kg ? 'Your totals from before GymDay count in' : 'Trained before GymDay? Count it in'); }; }
  // the weights follow when the unit is changed with its numbers (app.js convertWeights)
  const conv = f => { if (!any()) return; keep(b => { if (num(b.wt) > 0) b.wt = Math.round(f(num(b.wt))); for (const id of Object.keys(b.l || {})) if (num(b.l[id][0]) > 0) b.l[id][0] = f(num(b.l[id][0])); }); };

  window.Own180 = { timeLink, stepsRow, stepsLink, stepsOnly, lift, lifts, totals, runs, any, into, point, whenTxt, liftTxt, m5, link, conv, isPre: (id, v) => { const p = lift(id); return !!p && p.w > 0 && p.w === num(v) && loggedTop(id) < p.w ? p : null; } };
})();
