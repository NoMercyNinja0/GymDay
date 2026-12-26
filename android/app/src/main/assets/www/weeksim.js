/* GymDay 1.63 (29) Try a week: lay your days out over Monday to Sunday and see, before anything is saved, how many sets each body part
   gets in the week and how rested each training day would be.
   - Sets are counted as the Muscles page counts them (a full set for each body part an exercise is for, half for each that helps; planned
     sets, 3 when none is set) against the person's own weekly targets (Plus.setsGoal).
   - Rest is the Recovery rule of progress.js (8 hard sets tire a part fully; it is back after 48 to 72 hours) on the planned workouts: each
     one at the person's usual start time (the middle of the last 10; 18:00 with none), lasting their usual time, every planned set done,
     no sleep or food factor. The week is run twice and the second shown, so Monday feels last week's weekend.
   - Nothing is saved until "Use this week" (settings.week and settings.schedule, with Undo).
   WeekSim.run(plan, opts) is a plain function (plan = 7 day ids or days, Monday first, '' for rest); WeekSim.recAt is the same maths as
   Progress.recovery for a list of workouts, so a test can hold the two together. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, I = window.Insights, F = window.BodyFig;
  if (!A || !A.VIEWS || !S || !I || !F || !I.partsOf || !I.exAreas) return;
  const { esc, ACT, VIEWS, $ } = A, D = S.data, toast = m => window.toast(m);
  const DAY = 86400000, HOUR = 3600000, MIN = 60000;
  const on = () => window.__v163 !== false;
  const WDN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], WDS = WDN.map(n => n.slice(0, 3));
  const dow = slot => (slot + 1) % 7;                              // slot 0 is Monday (getDay 1) … slot 6 is Sunday (getDay 0)
  const BODY0 = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Core', 'Quads', 'Hamstrings', 'Glutes', 'Calves'];
  const bodyList = () => (window.Plus && window.Plus.SG_BODY && window.Plus.SG_BODY.length ? window.Plus.SG_BODY : BODY0);
  const goalOf = g => (window.Plus && window.Plus.setsGoal ? window.Plus.setsGoal(g) : 10);
  const capOf = g => Math.max(20, goalOf(g) + 10);                // as the Muscles page: over this is "over 20" (or over your target + 10)
  const whole = v => (v > 0 && v < 0.5 ? '<1' : String(Math.round(v)));
  const setWord = w => (w === '1' || w === '<1' ? 'set' : 'sets');
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const nOf = it => Math.max(1, +it.sets || 3);                    // planned sets (progress.js dayRest counts the same)
  const dayObj = x => (x && typeof x === 'object' ? x : x ? S.getDay(x) : null);
  const dayList = () => (D.days || []).filter(d => d && d.id);
  const clock = m => (A.clockOf ? A.clockOf(Math.floor(m / 60), m % 60) : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);          // the app's own 12 or 24 hour clock
  const recLevel = p => (p >= 100 ? 'rc-g' : p >= 65 ? 'rc-b' : p >= 35 ? 'rc-y' : 'rc-r');          // as the Recovery screen: green, blue, yellow, red

  // =====================================================================================================
  // The numbers
  // =====================================================================================================
  // Planned sets per body part for a list of days (the Muscles page's counting, as if every planned set is done)
  function setsOf(days) {
    const sets = {}; bodyList().forEach(g => { sets[g] = 0; });
    for (const d of days) for (const it of (d.items || [])) {
      const ex = S.getEx(it.ex); if (!ex) continue;
      const n = nOf(it), p = I.partsOf(ex);
      p.main.forEach(g => { if (g in sets) sets[g] += n; });
      p.help.forEach(g => { if (g in sets) sets[g] += n / 2; });
    }
    return sets;
  }
  // The Recovery rule (progress.js recovery(): same filter, same load, same hours, same rounding) on planned workouts:
  // list = [{ start, end, items: [{ ex, n }] }]; k = how fast parts come back (1 = usual). Returns how recovered each part is just then.
  function recAt(now, list, k, areas) {
    k = k > 0 ? k : 1; areas = areas || (ex => I.exAreas(ex));
    const fat = {}, left = {}; F.AREAS.forEach(a => { fat[a.id] = 0; left[a.id] = 0; });
    for (const w of list) {
      const end = w.end || w.start;
      if (!(end > now - 5 * DAY && w.start <= now)) continue;
      const sets = {};
      for (const it of w.items) { const ex = S.getEx(it.ex); if (!ex || !(it.n > 0)) continue; const p = areas(ex); for (const a of Object.keys(p.lv)) sets[a] = (sets[a] || 0) + it.n * p.w(a); }
      const h = Math.max(0, (now - end) / HOUR);
      for (const a of Object.keys(sets)) { const load = Math.min(1, sets[a] / 8), T = (48 + 24 * load) / k; if (h < T) { fat[a] += load * (1 - h / T); left[a] = Math.max(left[a], T - h); } }
    }
    const rec = {}; F.AREAS.forEach(a => { rec[a.id] = Math.round((1 - Math.min(1, fat[a.id])) * 20) * 5; });
    return { rec, left };
  }
  // which earlier workout tires part `a` the most just before `now`
  function causeOf(now, list, a, k, areas) {
    let best = null;
    for (const w of list) {
      const end = w.end || w.start; if (!(end > now - 5 * DAY && w.start <= now)) continue;
      let sets = 0;
      for (const it of w.items) { const ex = S.getEx(it.ex); if (!ex || !(it.n > 0)) continue; const p = areas(ex); if (a in p.lv) sets += it.n * p.w(a); }
      if (!sets) continue;
      const load = Math.min(1, sets / 8), T = (48 + 24 * load) / k, h = Math.max(0, (now - end) / HOUR); if (h >= T) continue;
      const c = load * (1 - h / T);
      if (!best || c > best.c + 1e-9 || (Math.abs(c - best.c) <= 1e-9 && w.start > best.w.start)) best = { w, c };
    }
    return best && best.w;
  }
  // the person's usual start time and length of a workout: the middle of their last 10 (18:00 and an hour with none)
  function usual() {
    const last = (D.sessions || []).filter(s => s && s.start).slice().sort((a, b) => b.start - a.start).slice(0, 10);
    if (!last.length) return { startMin: 18 * 60, lenMin: 60, n: 0 };
    const med = a => { a = a.slice().sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
    const starts = last.map(s => { const d = new Date(s.start); return d.getHours() * 60 + d.getMinutes(); });
    const lens = last.filter(s => s.end > s.start).map(s => (s.end - s.start) / MIN);
    return { startMin: Math.round(med(starts)), lenMin: lens.length ? Math.max(20, Math.min(180, Math.round(med(lens)))) : 60, n: last.length };
  }
  // one planned workout seen from just before it starts: how rested its day is (as dayRest on the Recovery screen: what its exercises
  // are for, weighted by planned sets), its most tired body part, and which earlier day tired it
  function measure(wk, r, list, k, areas) {
    let sum = 0, wt = 0, sets = 0; const gs = [], gw = {};
    for (const it of wk.items) {
      const ex = S.getEx(it.ex); if (!ex) continue; sets += it.n;
      areas(ex).main.forEach(a => { sum += r.rec[a] * it.n; wt += it.n; const g = F.group(a); if (g) { if (!gs.includes(g)) gs.push(g); gw[g] = (gw[g] || 0) + it.n; } });
    }
    const pct = wt ? Math.round(sum / wt) : null; let tired = null, from = null;
    if (pct != null) {
      for (const g of gs) {
        let lo = 100, at = null; F.PARTS.forEach(id => { if (F.group(id) === g && r.rec[id] < lo) { lo = r.rec[id]; at = id; } });
        if (lo < 100 && (!tired || lo < tired.pct || (lo === tired.pct && gw[g] > gw[tired.g]))) tired = { g, pct: lo, at };
      }
      if (tired) { const c = causeOf(wk.start, list, tired.at, k, areas); if (c) from = { slot: c.slot, id: c.d.id, name: c.d.name, days: Math.round((wk.start - c.start) / DAY) }; }
    }
    return { slot: wk.slot, id: wk.d.id, name: wk.d.name, sets, pct, tired: tired ? { g: tired.g, pct: tired.pct } : null, from };
  }
  // plan = seven day ids (or days), Monday first, '' or null for rest. Returns the second of two runs of the week.
  function run(plan, o) {
    o = o || {}; plan = plan || [];
    const u = usual(), startMin = o.startMin != null ? o.startMin : u.startMin, lenMin = o.lenMin != null ? o.lenMin : u.lenMin, k = o.k > 0 ? o.k : 1;
    const base = o.base != null ? o.base : A.weekStartOf(Date.now()), memo = new Map();
    const areas = ex => { let p = memo.get(ex.id); if (!p) { p = I.exAreas(ex); memo.set(ex.id, p); } return p; };
    const days = [0, 1, 2, 3, 4, 5, 6].map(s => dayObj(plan[s])), list = [], out = [];
    for (let w = 0; w < 2; w++) days.forEach((d, slot) => {
      if (!d) return;
      const start = base + (w * 7 + slot) * DAY + startMin * MIN;
      const wk = { slot, d, start, end: start + lenMin * MIN, items: (d.items || []).map(it => ({ ex: it.ex, n: nOf(it) })) };
      if (w === 1) out.push(measure(wk, recAt(start, list, k, areas), list, k, areas));
      list.push(wk);
    });
    const real = days.filter(Boolean), pcts = out.map(x => x.pct).filter(x => x != null);
    return { days: out, sets: setsOf(real), min: pcts.length ? Math.min(...pcts) : null, sum: pcts.reduce((a, b) => a + b, 0), startMin, lenMin, n: real.length };
  }
  // =====================================================================================================
  // One line of advice
  // =====================================================================================================
  const gapWord = n => ({ 1: 'one day', 2: 'two days', 3: 'three days' }[n] || plural(n, 'day'));
  function advice(plan, res, o) {
    if (!res.n) return null;
    const low = res.days.filter(x => x.pct != null && x.pct < 65).sort((a, b) => a.pct - b.pct || a.slot - b.slot)[0];
    if (low) {
      // swap the day with another weekday: the swap that leaves the most tired training day the least tired (then the best total, then the nearest weekday)
      let best = null;
      for (let j = 0; j < 7; j++) {
        if (j === low.slot) continue;
        const p2 = plan.slice(); p2[low.slot] = plan[j]; p2[j] = plan[low.slot];
        const r2 = run(p2, o); if (r2.min == null) continue;
        if (!best || r2.min > best.min || (r2.min === best.min && (r2.sum > best.sum || (r2.sum === best.sum && Math.abs(j - low.slot) < Math.abs(best.j - low.slot))))) best = { j, min: r2.min, sum: r2.sum };
      }
      if (best && (best.min >= 65 || best.min >= res.min + 10)) {
        const there = dayObj(plan[best.j]);
        const lead = low.from ? `${low.name} comes ${gapWord(low.from.days)} after ${low.from.name}` : `${low.name} starts at ${low.pct}% rested`;
        return { kind: 'swap', a: low.slot, b: best.j, text: `${lead}: ${there ? 'swap it with' : 'move it to'} ${WDN[best.j]}?` };
      }
      return { kind: 'rest', slot: low.slot, text: `${low.name} starts at ${low.pct}% rested${low.tired ? ` (${low.tired.g} ${low.tired.pct}%)` : ''}: a rest day before it would help.` };
    }
    // a body part under its target (one the person cares about: it has sets in the plan, was trained in the last 4 weeks, or has a target of their own)
    const own = D.settings.setsGoal || {};
    let recent = {}; try { recent = I.muscleStats(Date.now() - 28 * DAY, Date.now() + DAY).sets || {}; } catch (e) { }
    const cand = bodyList().filter(g => (res.sets[g] || 0) < goalOf(g) && ((res.sets[g] || 0) > 0 || recent[g] > 0 || +own[g] >= 2))
      .sort((a, b) => (goalOf(b) - res.sets[b]) - (goalOf(a) - res.sets[a]))[0];
    if (cand) {
      const v = res.sets[cand] || 0, w = whole(v), verb = /s$/.test(cand) ? 'get' : 'gets';
      return { kind: 'sets', part: cand, text: v === 0 ? `${cand} ${verb} no sets a week: add an exercise or a day.` : `${cand} ${verb} ${w} ${setWord(w)} a week: add sets or a day.` };
    }
    return { kind: 'ok', text: 'Every training day starts at least 65% rested.' };
  }
  // =====================================================================================================
  // The page
  // =====================================================================================================
  let sim = null;            // { plan: [7 ids], start: [7 ids], moved: [slots] } while the page is open; nothing here is saved
  let dragged = false;       // a press-and-hold drag has just ended: the click that follows is not a tap
  // where it starts: the weekly schedule, else the order of the last 7 days (each workout on its weekday), else empty
  function startPlan() {
    const wk = D.settings.week || {}, out = ['', '', '', '', '', '', ''];
    let any = false; for (let s = 0; s < 7; s++) { const id = wk[dow(s)]; if (id && S.getDay(id)) { out[s] = id; any = true; } }
    if (any) return out;
    const t0 = new Date(); t0.setHours(0, 0, 0, 0); const from = t0.getTime() - 6 * DAY, to = t0.getTime() + DAY;
    for (const s of (D.sessions || []).slice().sort((a, b) => a.start - b.start)) {
      if (!(s.start >= from && s.start < to) || !s.dayId || !S.getDay(s.dayId)) continue;
      const slot = (new Date(s.start).getDay() + 6) % 7; if (!out[slot]) out[slot] = s.dayId;
    }
    return out;
  }
  const fresh = () => { const p = startPlan(); return { plan: p.slice(), start: p.slice(), moved: [] }; };
  const daySets = d => (d.items || []).reduce((a, it) => a + (S.getEx(it.ex) ? nOf(it) : 0), 0);
  const dayCount = d => (d.items || []).filter(it => S.getEx(it.ex)).length;

  function slotHtml(s) {
    const d = sim.plan[s] && S.getDay(sim.plan[s]), mv = sim.moved.includes(s);
    return `<div class="ws-slot ${d ? 'ws-has' : 'ws-off'}${mv ? ' ws-moved' : ''}" role="button" tabindex="0" data-act="wsPick" data-slot="${s}" aria-label="${WDN[s]}: ${d ? esc(d.name) : 'Rest'}. Tap to change${d ? ', press and hold to move it' : ''}.">
      <span class="ws-wd">${WDS[s]}</span><span class="ws-nm">${d ? esc(d.name) : 'Rest'}</span>${d ? `<span class="ws-end"><span class="ws-n">${plural(daySets(d), 'set')}</span><span class="ws-grip" aria-hidden="true">≡</span></span>` : ''}</div>`;
  }
  function setsHtml(res) {
    const list = bodyList(), SC = Math.max(25, ...list.map(capOf), ...list.map(g => res.sets[g] || 0));
    const own = !!(window.Plus && window.Plus.customGoals && window.Plus.customGoals());
    return list.map(g => {
      const v = res.sets[g] || 0, gl = goalOf(g), cap = capOf(g), z = v > cap ? 'hi' : v >= gl ? 'ok' : 'lo';
      const note = z === 'ok' ? (gl === 10 ? 'in 10–20 ✓' : `your ${gl} ✓`) : z === 'hi' ? `over ${cap}` : `${whole(gl - v)} short`;
      return `<div class="ws-row" data-g="${esc(g)}" data-z="${z}"><div class="row"><span class="nm grow">${esc(g)}</span><span class="ws-t ws-${z}">${note}</span><span class="n">${whole(v)}</span></div>
        <div class="ws-bar"><i style="left:${(gl * 100 / SC).toFixed(2)}%;width:${((cap - gl) * 100 / SC).toFixed(2)}%"></i><b class="ws-${z}" style="width:${Math.min(100, v / SC * 100).toFixed(1)}%"></b></div></div>`;
    }).join('') + `<p class="xs dim mt8">Planned sets, counted as on the Muscles page: a full set for each body part an exercise is for, half for each that helps. ${own ? 'The band is your own target.' : 'The band is 10 to 20 sets.'} <button class="linkish" data-act="setsGoalOpen">Your targets</button></p>`;
  }
  function restHtml(res) {
    const rows = res.days.map(x => {
      if (x.pct == null) return `<div class="ws-rest" data-slot="${x.slot}"><div class="row"><span class="grow"><b>${WDS[x.slot]}</b> · ${esc(x.name)}</span><span class="xs muted">no exercises yet</span></div></div>`;
      const lv = recLevel(x.pct);
      const why = x.pct >= 100 || !x.tired ? 'Fully rested' : `Most tired: ${esc(x.tired.g)} ${x.tired.pct}%${x.from ? ` · ${esc(x.from.name)}, ${plural(x.from.days, 'day')} before` : ''}`;
      return `<div class="ws-rest" data-slot="${x.slot}" data-lv="${lv}"><div class="row"><span class="grow"><b>${WDS[x.slot]}</b> · ${esc(x.name)}</span><span class="small rc-t ${lv}">${x.pct}%</span></div>
        <div class="bar mt4 ${lv}"><div style="width:${x.pct}%"></div></div><div class="xs muted mt4">${why}</div></div>`;
    }).join('');
    return rows + `<p class="xs dim mt8">Worked out with the Recovery rule: each workout starts at ${esc(clock(res.startMin))} (your usual time) and lasts ${esc(A.fmtDur ? A.fmtDur(res.lenMin * MIN) : res.lenMin + ' min')}, and every planned set gets done. Sleep and food are not counted, so a real day can come out a little lower.</p>`;
  }
  function body() {
    if (!dayList().length) return `<div class="card ws-none" id="wsNone"><h3>Make a day first</h3><p class="small muted mt4">A day is your list of exercises, like Push day or Leg day. Once you have one or two, you can lay them out over the week here and see what the week would do.</p><button class="btn primary mt12" data-act="newDay">Create a day</button></div>`;
    const res = run(sim.plan), adv = advice(sim.plan, res);
    let h = `<div class="card ws-plan"><div class="ws-slots" id="wsSlots" role="group" aria-label="Your week">${[0, 1, 2, 3, 4, 5, 6].map(slotHtml).join('')}</div>
      <p class="xs dim mt8">Tap a day to change it. Press and hold a day, then drag it onto another weekday to swap them.</p></div>`;
    if (!res.n) h += `<div class="card"><p class="small muted">Give the weekdays you train a day. The sets each body part gets and how rested you would be show up here.</p></div>`;
    else {
      h += `<div class="card ws-sets" id="wsSets"><h3>Sets a week</h3>${setsHtml(res)}</div>
        <div class="card" id="wsRest"><h3>How rested you'd be</h3><p class="xs dim mb8">Just before each training day.</p>${restHtml(res)}${srcLine('rec', 'sets')}</div>
        <div class="card ws-adv" id="wsAdvice" data-kind="${adv.kind}"><div class="row"><div class="grow small">${esc(adv.text)}</div>${adv.kind === 'swap' ? `<button class="btn sm primary" data-act="wsTry" data-a="${adv.a}" data-b="${adv.b}">Try it</button>` : ''}</div></div>`;
    }
    return h + `<div class="row ws-foot mt12"><button class="btn" data-act="wsReset">Start over</button><button class="btn primary grow" data-act="wsUse" ${res.n ? '' : 'disabled'}>Use this week</button></div>
      <p class="xs dim mt8">Nothing is saved until you press Use this week. It sets your weekly schedule and switches it on.</p>`;
  }
  function refresh(say) {
    const el = $('#wsBody'); if (!el || !sim) return;
    el.innerHTML = body();
    const live = $('#wsLive'); if (live && say) live.textContent = say;
  }
  function chooseHtml(slot) {
    const cur = sim.plan[slot] || '';
    const row = (id, title, sub) => `<div class="list-item ws-opt${cur === id ? ' ws-cur' : ''}" role="button" tabindex="0" data-act="wsSet" data-slot="${slot}" data-id="${esc(id)}" aria-pressed="${cur === id}"><div class="grow" style="min-width:0"><div class="ellipsis" style="font-weight:600">${title}</div><div class="xs muted">${sub}</div></div>${cur === id ? '<span class="ws-tick" aria-hidden="true">✓</span>' : ''}</div>`;
    return `<h2>${WDN[slot]}</h2>${row('', 'Rest', 'No workout')}${dayList().map(d => row(d.id, esc(d.name), `${plural(dayCount(d), 'exercise')} · ${plural(daySets(d), 'set')}`)).join('')}<button class="btn block mt12" data-act="closeSheet">Close</button>`;
  }
  const nameAt = s => { const d = sim.plan[s] && S.getDay(sim.plan[s]); return d ? d.name : 'Rest'; };
  function swap(a, b, say) {
    const p = sim.plan, t = p[a]; p[a] = p[b]; p[b] = t; sim.moved = [a, b];
    refresh(say || `${nameAt(a)} on ${WDN[a]}, ${nameAt(b)} on ${WDN[b]}`);
  }
  VIEWS.weeksim = {
    html() {
      if (!sim) sim = fresh();
      return `<div class="top"><button class="back" data-act="back">‹</button><div class="grow"><h1>Try a week</h1><div class="sub">See the week before you train it</div></div></div>
        <div id="wsBody">${body()}</div><div class="sr-only" role="status" aria-live="polite" id="wsLive"></div>`;
    },
    mount() { wire(); },
    leave() { sim = null; dragged = false; }
  };
  ACT.weekSimOpen = () => { sim = null; A.go('weeksim'); };
  ACT.wsPick = el => { if (!sim || dragged) return; const s = +el.dataset.slot; if (s >= 0 && s < 7) A.openSheet(chooseHtml(s)); };
  ACT.wsSet = el => {
    if (!sim) return; const s = +el.dataset.slot, id = el.dataset.id || '';
    if (!(s >= 0 && s < 7) || (id && !S.getDay(id))) return;
    if ((sim.plan[s] || '') === id) { A.closeSheet(); return; }                       // the same choice again changes nothing
    sim.plan[s] = id; sim.moved = [s]; A.closeSheet(); refresh(`${WDN[s]}: ${nameAt(s)}`);
  };
  ACT.wsTry = el => {
    if (!sim) return; const a = +el.dataset.a, b = +el.dataset.b; if (!(a >= 0 && a < 7 && b >= 0 && b < 7) || a === b) return;
    const name = nameAt(a); swap(a, b); toast(`${name} is on ${WDN[b]} now`);
  };
  ACT.wsReset = () => { if (!sim) return; sim.plan = sim.start.slice(); sim.moved = []; refresh('Back to where you started'); };
  ACT.wsUse = () => {
    if (!sim || !sim.plan.some(id => id && S.getDay(id))) return;
    const st = D.settings, had = Object.prototype.hasOwnProperty.call(st, 'week'), old = had ? JSON.parse(JSON.stringify(st.week)) : null, sched = st.schedule;
    const wk = {}; sim.plan.forEach((id, s) => { if (id && S.getDay(id)) wk[dow(s)] = id; });
    const changed = () => { S.save(true); if (window.Native && window.Native.changed) window.Native.changed(); };
    st.week = wk; st.schedule = true; changed();
    const n = Object.keys(wk).length, msg = `Your weekly schedule is set: ${plural(n, 'training day')}`;
    A.back();
    const undoFn = () => {
      if (had) st.week = old; else delete st.week;
      if (sched === undefined) delete st.schedule; else st.schedule = sched;
      changed(); A.rerender(); toast('Your old schedule is back');
    };
    if (window.Motion && window.Motion.undoToast) window.Motion.undoToast(msg, undoFn); else toast(msg);
  };

  // Press and hold a day, then drag it onto another weekday: they swap. A tap (no hold) opens the choice. Scrolling works until the hold.
  function wire() {
    const root = $('#wsBody'); if (!root || root.dataset.ws) return; root.dataset.ws = '1';
    let g = null, hold = 0;
    const rows = () => [...root.querySelectorAll('.ws-slot')];
    const stop = () => { clearTimeout(hold); hold = 0; };
    const lift = () => {
      if (!g || g.on || !document.body.contains(g.row)) return;
      g.on = true; dragged = true; g.rows = rows(); g.rects = g.rows.map(r => r.getBoundingClientRect());
      try { g.row.setPointerCapture(g.id); } catch (e) { }
      g.row.classList.add('ws-lift'); root.classList.add('ws-dragging');
      if (S.isAndroid && window.Android && window.Android.vibrate) { try { window.Android.vibrate(15); } catch (e) { } }
    };
    const clear = () => { root.classList.remove('ws-dragging'); rows().forEach(r => { r.classList.remove('ws-lift', 'ws-over'); r.style.transform = ''; }); };
    root.addEventListener('pointerdown', e => {
      if (g || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const row = e.target.closest ? e.target.closest('.ws-slot.ws-has') : null; if (!row) return;
      g = { row, from: +row.dataset.slot, to: +row.dataset.slot, id: e.pointerId, x0: e.clientX, y0: e.clientY, on: false };
      stop(); hold = setTimeout(lift, 380);
    });
    root.addEventListener('pointermove', e => {
      if (!g || e.pointerId !== g.id) return;
      if (!g.on) { if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 10) { stop(); g = null; } return; }       // moved before the hold: it is a scroll
      e.preventDefault();
      g.row.style.transform = `translateY(${e.clientY - g.y0}px)`;
      const y = e.clientY, last = g.rects.length - 1; let to = g.from;
      g.rects.forEach((r, i) => { if (y >= r.top && y < r.bottom) to = i; });
      if (y < g.rects[0].top) to = 0; else if (y >= g.rects[last].bottom) to = last;
      if (to !== g.to) { g.to = to; g.rows.forEach((r, i) => r.classList.toggle('ws-over', i === to && i !== g.from)); }
    });
    root.addEventListener('pointerup', e => {
      if (!g || e.pointerId !== g.id) return;
      stop(); const d = g; g = null; if (!d.on) return;                      // a tap: the click that follows opens the choice
      clear(); setTimeout(() => { dragged = false; }, 400);                 // the click that follows a drag is not a tap
      if (d.to !== d.from) swap(d.from, d.to); else refresh();
    });
    root.addEventListener('pointercancel', e => {
      if (!g || e.pointerId !== g.id) return;
      stop(); const on = g.on; g = null; if (on) { clear(); setTimeout(() => { dragged = false; }, 400); refresh(); }
    });
    root.addEventListener('touchmove', e => { if (g && g.on && e.cancelable) e.preventDefault(); }, { passive: false });
    root.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.ws-slot')) e.preventDefault(); });
    root.addEventListener('click', e => { if (dragged) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  // =====================================================================================================
  // Ways in: Settings → More features → Weekly schedule (insights.js draws the link), the Muscles page, Find
  // =====================================================================================================
  const mh = VIEWS.muscles && VIEWS.muscles.html;
  if (mh) VIEWS.muscles.html = function () {
    const h = mh.apply(this, arguments);
    return on() ? h + `<div class="card tap ws-link" data-act="weekSimOpen" role="button" tabindex="0"><div class="row"><div class="grow"><div class="title">Try a week</div><div class="xs muted mt4">Lay your days out over Monday to Sunday and see these numbers, and how rested you would be, before you train it.</div></div><span class="dim" aria-hidden="true">›</span></div></div>` : h;
  };
  window.WeekSim = { run, recAt, setsOf, advice, usual, startPlan, WDN };
})();
