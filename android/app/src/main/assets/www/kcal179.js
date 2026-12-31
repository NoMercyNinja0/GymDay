/* GymDay 1.79 · the calorie check, and "your target changed" (kcal179.js).
   On 30 Dec 2026 the calorie numbers were read again from the sources and worked out again, for every age and every goal: for
   teenagers they were far too high (calories.js: the equations; food.js: the goals):
   · 10 to 18 years: the National Academies' 2023 equations (height, weight, age, sex, four activity groups) take the place of the
     FAO/WHO/UNU 2004 method, which went by weight alone and started from an average, sporty adolescent's day;
   · 19 to 22: step by step to the adult numbers (ICMR-NIN 2020), and no jump at 30 or 60 either;
   · a phone's own Health Connect calories (resting + steps, no heart rate) no longer pass as a watch's whole day or workout;
   · a fourth goal, Gain weight; a typed target is at least 1,200 kcal; no cut for an adult who is underweight.
   A number that people live by must not change behind their back. So whoever had GymDay before 1.79, and whose target (or, without
   one, whose everyday burn) is another one now, is told so at the first opening: from what to what, why, and everything it is made
   of (weight, height and age, how active the day is, the goal, the workouts, the sum). Each part can be put right there, and the
   person confirms it, or keeps the old number. Until then it stands on Today and on the Food tab. Nobody else is asked anything.
   Later on, whatever moves the target says from what to what: a new weight, About me or another goal in the message at the bottom;
   a birthday, or a weight that came in by itself, in a row on the Food tab until it is confirmed.
   Kept: meta.kc9 = { due, k: 'tg' | 'ev' | 'none', tg, ev, mc (carbs, fat, fibre, protein; all before the update), why, shown } and meta.kcT = what the target was made
   of when it was last told (both on this phone); settings.kcChk9 (the account: confirmed, so no other phone asks again).
   window.__kc179 = false: none of this. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, C = window.Calories; if (!A || !S || !C) return;
  const { $, esc, ACT } = A, D = S.data, M = S.meta, st = () => D.settings, n0 = v => Math.round(v || 0).toLocaleString('en-US'), r10 = v => Math.round(v / 10) * 10;
  const F = () => window.Food, t0 = () => new Date().setHours(0, 0, 0, 0), up1 = s => s.charAt(0).toUpperCase() + s.slice(1);
  const on = () => window.__kc179 !== false && !!C.kc9 && C.kc9() && (!C.on || C.on());
  if (window.__kc179 !== false && !M.kc9 && S.hasData && S.hasData() && M.seenVer != null && M.seenVer < 117) { M.kc9 = { due: 1 }; S.saveMeta(); }
  const redraw = () => { const t = A.top().name; if (['calories', 'days', 'settings', 'setPage', 'body'].includes(t)) A.rerender(); };
  const ageGroup = () => { const p = C.everydayParts ? C.everydayParts(Date.now()) : null; return p ? p.eq : 'a'; };          // y: 10 to 18, m: 19 to 22, a: adults

  // ---------------- what the target is made of, now ----------------
  /** The calories follow GymDay's formula: nothing was typed, or only other numbers were (the protein, say). */
  const follows = T => !!T && (!!T.auto || (Array.isArray(T.own) && !T.own.includes('kcal') && T.upkeep > 0));
  const lastW = () => (D.body || []).filter(b => b && b.kg > 0).sort((a, b) => b.t - a.t)[0] || null;
  function look() {
    const f = F(), T = f && f.targets ? f.targets(t0()) : null, me = st().me || {}, w = lastW();
    return { tg: T && T.kcal ? T.kcal : 0, auto: follows(T) ? 1 : 0, g: T ? T.goal || '' : '', ev: C.everyday(t0()) || 0, w: w ? w.kg : 0, h: +me.h || 0, a: C.ageNow ? C.ageNow() || 0 : 0, lvl: C.actLevel(), T };
  }
  // the same, the way the version before worked it out, from the log as it is
  const oldWay = f => { const w = window.__kc179, g = window.__grow9; window.__kc179 = false; window.__grow9 = false; try { return f(); } finally { window.__kc179 = w; window.__grow9 = g; } };
  const goalName = g => ((F().GOALS || []).find(x => x[0] === g) || ['', 'No goal'])[1];

  // the targets that follow the calories: they are said from what to what too, in one sentence
  const MC = [['c', 'carbs'], ['f', 'fat'], ['fib', 'fibre'], ['p', 'protein']], mcOf = T => MC.map(x => Math.round((T && T[x[0]]) || 0)), andL = L => (L.length > 1 ? L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1] : L[0] || '');
  function withIt(o, T) {
    if (!Array.isArray(o) || !T) return ''; const n = mcOf(T), mv = [], as = [];
    MC.forEach((x, i) => { if (!(o[i] > 0 || n[i] > 0)) return; if (o[i] === n[i]) as.push(`${x[1]} ${n0(n[i])} g`); else mv.push(`${x[1]} <span class="kc9-n">${n0(o[i])} → ${n0(n[i])} g</span>`); });
    return mv.length ? `<p class="small muted mt8" id="kc9Mc">${up1(andL(mv))} ${mv.length > 1 ? 'move' : 'moves'} with it.${as.length ? ` As before: ${andL(as)}.` : ''}</p>` : '';
  }

  // ---------------- did the update change this person's numbers? worked out once, at the first opening ----------------
  function due() {
    const q = M.kc9; if (!on() || !q || !q.due || st().kcChk9) return null; if (q.k) return q;
    const n = look(), w = oldWay(look), tg = n.auto && w.auto && w.tg > 0 && n.tg !== w.tg, ev = C.mode() === 'all' && n.ev > 0 && w.ev > 0 && n.ev !== w.ev;          // (any other number than before, at any age)
    q.k = tg ? 'tg' : ev ? 'ev' : 'none'; if (q.k === 'none') q.due = 0; else { q.tg = w.tg; q.ev = w.ev; if (tg) q.mc = mcOf(w.T); q.why = n.ev !== w.ev ? 'eq' : n.g === 'lose' && n.tg > w.tg && n.T.kcal >= n.T.upkeep ? 'thin' : n.T && n.T.grow ? 'grow' : 'hc'; q.grow = n.T && n.T.grow ? 1 : 0; }
    S.saveMeta(); return q.due ? q : null;
  }
  const canKeep = (q, n) => { const up = n.T && n.T.upkeep, room = F().mayLose && !F().mayLose() ? 100 : 300; return !!q && q.k === 'tg' && q.tg >= 1200 && q.tg <= 10000 && q.tg !== n.tg && !(n.a > 0 && n.a < 18 && up && q.tg < up - room); };

  // ---------------- later on: it moved by itself since it was last told ----------------
  function told() { if (!on()) return; const n = look(); if (n.auto) M.kcT = { tg: n.tg, ev: n.ev, w: n.w, h: n.h, a: n.a, lvl: n.lvl, g: n.g }; else if (M.kcT) delete M.kcT; else return; S.saveMeta(); }
  function moved() {
    if (!on() || due()) return null; const q = M.kcT, n = look();
    if (!n.auto || !q || !q.tg) { if (n.auto || q) told(); return null; }
    const d = n.ev - q.ev, g = q.g !== n.g; if (!(Math.abs(d) >= 30 || g)) return null;          // (the average of the last two weeks' workouts moves it a little every day: that is no news)
    const why = [q.a && n.a && q.a !== n.a ? `you are ${n.a} now` : '', q.w && n.w && Math.abs(q.w - n.w) >= 0.05 ? `your weight went from ${A.fmtW(q.w)} to ${A.fmtW(n.w)} ${A.unit()}` : '', n.h && q.h !== n.h ? `your height is ${A.hText(n.h)} now` : '', q.lvl !== n.lvl ? `your day counts as “${C.ACTS[n.lvl][1]}” now` : '', g ? (n.T.grow ? 'your weight is within the healthy range for your age now, so nothing is taken off any more' : `your goal is “${goalName(n.g)}” now`) : ''].filter(Boolean);
    if (!why.length) { told(); return null; }
    const up = n.T.upkeep, a = g ? q.tg : r10(n.tg - d * (up > 0 ? n.tg / up : 1)); if (Math.abs(a - n.tg) < 20) { told(); return null; }
    return { a, b: n.tg, why: andL(why), mc: n.T.auto && F().split ? mcOf(F().split(a, q.w || 70, q.g === 'lose')) : null };
  }
  /** "Saved" and, when the day's target moved with what was just saved, from what to what. before = look() from before it. */
  function say(before, said) { if (!on()) return said; const n = look(); told(); return !before || !before.tg || !n.tg || Math.abs(n.tg - before.tg) < 10 ? said : `${said}. Your target: ${n0(before.tg)} → ${n0(n.tg)} kcal a day`; }

  // ---------------- where it stands until it is confirmed ----------------
  const from = (q, n) => (q.k === 'tg' ? [q.tg, n.tg, 'Your calorie target changed'] : [q.ev, n.ev, 'Your everyday burn changed']);
  let asked = false, wait9 = 0, tries = 0;
  const covered = () => { const h = $('#hello166'); return document.hidden || !$('#sheet').classList.contains('hidden') || !!(h && !h.classList.contains('go') && h.getClientRects().length) || !!document.querySelector('#wait:not(.gone), #lock, #lightbox, #aiAsk, #agBar .ag-panel, #vxPanel:not(.hidden)'); };
  function byItself() {          // once, at the first opening after the update: on Today, when nothing else is open (another question at the start comes first)
    wait9 = 0; const q = due(); if (!q || q.shown || asked || window.__kc9open === false || A.top().name !== 'days' || D.active) return;
    if (covered()) { if (tries++ < 500) wait9 = setTimeout(byItself, 600); return; }
    asked = true; q.shown = Date.now(); S.saveMeta(); sheet();
  }
  /** Today: the card, before every other suggestion ('' when there is nothing to confirm). */
  function today() {
    const q = D.active ? null : due(); if (!q) return ''; if (!q.shown && !asked && !wait9) wait9 = setTimeout(byItself, window.__kc9wait || 900); const [a, b, t] = from(q, look());
    return `<section class="card fw5 kc9-td" id="kc9Today" aria-label="${t}"><h2>${t}</h2><p class="mt8"><b>${n0(a)} → ${n0(b)} kcal</b> a day</p><p class="small muted mt4">See what it is made of, change what isn’t right, and confirm it.</p><button type="button" class="btn sm primary mt12" data-act="kc9Open">Check it</button></section>`;
  }
  /** The Food tab, on today: a row under the day's numbers (food166.js draws it). */
  function card(day) {
    if (day !== t0() || !on()) return ''; const q = due(), m = q ? null : moved(); if (!q && !m) return '';
    const [a, b, t] = q ? from(q, look()) : [m.a, m.b, 'Your calorie target moved'], sub = `${n0(a)} → ${n0(b)} kcal a day${m ? ': ' + m.why : '. Check and confirm it'}`;
    return `<div class="card tap kc-smart" id="kc9" data-act="kc9Open" data-title="${esc(t)}" data-sub="${esc(sub)}"><div class="row" style="gap:10px;align-items:center"><div class="grow"><div class="k2">🧮 ${esc(t)}</div><div class="small mt4">${esc(sub)}</div></div><span class="accent" aria-hidden="true">›</span></div></div>`;
  }

  // ---------------- the sheet: from what to what, why, what it is made of, the sum ----------------
  const whyHtml = () => {
    const g = ageGroup(), p = t => `<p class="small mt8">${t}</p>`;
    return (g === 'a' ? p('<b>Your everyday burn</b> still follows ICMR-NIN’s numbers for Indian adults. One thing is new: the number no longer jumps on a 30th or a 60th birthday, where its age groups meet. It changes over a few years instead.')
      : p('<b>Your everyday burn</b> now follows the equations that the US National Academies published in 2023 for ages 3 to 18. They use your height as well as your weight, and they come from measuring what young people of every size really use in a day. The method before went by weight alone and started from an average, sporty teenager’s day, so with your workouts added on top it read too high.')
        + (g === 'm' ? p('From 19 to 22 the number moves step by step to ICMR-NIN’s for adults, where it used to drop by several hundred kcal on a 19th birthday.') : ''))
      + p('<b>Days from Health Connect</b> count as your watch’s only when a heart rate shows a watch or band was worn. A phone alone works its calories out from steps, with no workout in them, and that had been taken for a whole day’s burn.')
      + p('<b>Goals</b>: losing takes off about 15%, at most 500 kcal (under 18: 10%, at most 250, and only when the weight is above the healthy range for the age). Gaining muscle adds about 10%, at most 300 kcal. Gaining weight, the new fourth goal, adds about 15%, between 300 and 500 kcal. A target is never set under a safe minimum.')
      + p('It is still an estimate: for one person it can be a few hundred kcal off. Weigh yourself a few times a week and the smart target corrects it from your own trend.');
  };
  const GROW = 'Under 18, GymDay takes calories off only when your weight is above the healthy range for your age (the World Health Organization’s). Yours isn’t, so nothing is taken off and your goal is “Keep my weight” now.';
  const reason = (q, a, b) => (q.grow ? GROW + (q.why === 'grow' ? '' : ' ') : '') + (q.why === 'grow' ? '' : q.why === 'thin' ? 'Your weight is low for your height, so GymDay no longer takes anything off to lose weight.' : q.why === 'hc' ? 'Workouts that only your phone’s step counter had measured are now counted by their time and how hard they were.' : { y: 'Calories were worked out again from newer sources, with your height as well as your weight.' + (b < a ? ' For ages 10 to 18 they read too high before.' : ''), m: 'Calories were worked out again. From 19 to 22 the number now moves step by step to the one for adults, with no jump on a birthday.', a: 'Calories were worked out again. The number no longer jumps where the age groups for adults meet, at 30 and 60.' }[ageGroup()]);
  let un = '';          // the part that is unfolded
  const part = (k, label, val, sub) => `<button type="button" class="kc9-r" data-act="${k === 'me' ? 'kc9Me' : k === 'own' ? 'kc9Own' : 'kc9Row'}" data-k="${k}"${k === 'me' || k === 'own' ? '' : ` aria-expanded="${un === k}"`}><span class="grow"><i>${label}</i><b>${val}</b>${sub ? `<i>${sub}</i>` : ''}</span><em>${un === k ? 'Close' : 'Change'}</em></button>`;
  const chips = (act, list) => `<div class="row kc-acts" style="gap:8px;flex-wrap:wrap" role="group">${list.map(x => `<button type="button" class="chip ${x.on ? 'on' : ''}" data-act="${act}" data-v="${x.v}" aria-pressed="${!!x.on}">${x.t}<span class="sub">${x.s}</span></button>`).join('')}</div>`;
  function sheet(stay) {
    const q = due(), m = q ? null : moved(), n = look(); if (!q && !m) return;
    const P0 = $('#sheet .panel'), y = stay && P0 ? P0.scrollTop : 0, d0 = $('#kc9Why'), open = !!(stay && d0 && d0.open); if (!stay) un = '';
    const [a, b, title] = q ? from(q, n) : [m.a, n.tg, 'Your calorie target moved'], T = n.T || {}, w = lastW();
    const X = n.auto ? T.formula - n.ev : 0, adj = n.auto ? T.adj || 0 : 0, G = n.auto ? T.kcal - T.upkeep : 0, sg = v => `${v < 0 ? '−' : '+'} ${n0(Math.abs(v))}`;
    const sl = F().stepsLevel ? F().stepsLevel() : null, steps = sl && sl.band < n.lvl ? ` Your phone counted about ${n0(Math.round(sl.med / 100) * 100)} steps a day: that is a ${esc(C.ACTS[sl.band][1].toLowerCase())} day.` : '';
    const rows = [part('w', w ? `Weight, ${esc(A.fmtDate(w.t).replace(/^(Today|Yesterday)$/, x => x.toLowerCase()))}` : 'Weight', w ? `${A.fmtW(w.kg)} ${A.unit()}` : 'Not logged: 70 kg is assumed'),
      un === 'w' ? `<div class="kc9-u"><div class="row fl-row"><div class="grow">${A.fl({ id: 'kc9Kg', label: 'Today’s weight', suffix: A.unit(), attrs: 'inputmode="decimal" autocomplete="off" enterkeyhint="done"' })}</div><button type="button" class="btn primary fl-btn" data-act="kc9KgOk">Save</button></div></div>` : '',
      part('me', 'Height and age', [n.h ? esc(A.hText(n.h)) : '', n.a ? `${n.a} years` : ''].filter(Boolean).join(', ') || 'Not given yet'),
      part('lvl', 'Your day outside workouts', esc(C.ACTS[n.lvl][1]), un === 'lvl' ? '' : 'This decides the most'),
      un === 'lvl' ? `<div class="kc9-u">${chips('kc9Lvl', C.ACTS.map((x, i) => ({ v: i, on: i === n.lvl, t: x[1], s: `${C.ACT_SUB[i]}${C.everydayAt ? ` · about ${n0(C.everydayAt(t0(), i))} kcal` : ''}` })))}<p class="xs dim mt8">Leave workouts and sports out: GymDay adds those from your log.${steps}</p></div>` : '',
      n.auto ? part('goal', 'Goal', esc(goalName(n.g))) + (un === 'goal' ? `<div class="kc9-u">${chips('kc9Goal', (F().goalsNow ? F().goalsNow() : F().GOALS).map(([k, nm]) => { const g = F().auto(k, t0()); return { v: k, on: k === n.g, t: nm, s: g ? `${n0(g.kcal)} kcal a day` : '' }; }))}</div>` : '') : n.tg ? part('own', 'Daily target', `${n0(n.tg)} kcal`, 'Typed by you, so it stays') : ''].join('');
    const li = (t, v, c) => `<div${c ? ` class="${c}"` : ''}><span>${t}</span><b>${v}</b></div>`;
    const sum = n.auto ? li('Everyday burn', n0(n.ev)) + li('Workouts, average of 14 days', sg(X)) + (adj ? li('Smart target', sg(adj)) : '') + (G ? li(esc(goalName(n.g)), sg(G)) : '') + li('Your target', `${n0(T.kcal)} kcal`, 't') : '';
    A.openSheet(`<h2>${title}</h2>
      <div class="kc9-ch" id="kc9Ch" role="img" aria-label="From ${n0(a)} to ${n0(b)} kcal a day"><s>${n0(a)}</s><span aria-hidden="true">→</span><b>${n0(b)}</b><span>kcal a day</span></div>
      <p class="small muted" id="kc9Now">${q ? reason(q, a, b) : up1(m.why) + '.'}</p>
      <div class="kc9-l">${rows}</div>
      ${sum ? `<div class="kc9-s" id="kc9Sum">${sum}</div>` : ''}
      ${n.auto ? withIt(q ? q.mc : m.mc, T) : ''}
      ${n.auto && T.note && (n.g !== 'keep' || adj) ? `<p class="xs dim mt8" id="kc9Note">${esc(T.note)}</p>` : ''}
      <details class="kc-more-d mt12" id="kc9Why"${open ? ' open' : ''}><summary>${q ? 'What changed, and the sources' : 'How it is worked out, and the sources'}</summary>${whyHtml()}${window.srcRows ? window.srcRows('kcal') : ''}</details>
      <div class="ff166 kc9-f">${canKeep(q, n) ? `<button type="button" class="btn grow" data-act="kc9Keep">Keep ${n0(q.tg)}</button>` : ''}<button type="button" class="btn primary grow" data-act="kc9Ok">That’s right</button></div>`);
    const P = $('#sheet .panel'); if (P && y) P.scrollTop = y;
    const i = $('#kc9Kg'); if (i) i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ACT.kc9KgOk(); } });
  }
  ACT.kc9Open = () => sheet();
  ACT.kc9Row = el => { un = un === el.dataset.k ? '' : el.dataset.k; sheet(true); const i = $('#kc9Kg'); if (un === 'w' && i) i.focus({ preventScroll: true }); };
  ACT.kc9Lvl = el => { const i = Math.round(+el.dataset.v); if (!C.ACTS[i]) return; if (i !== C.actLevel()) { due(); st().kcAct = C.ACTS[i][0]; S.save(true); redraw(); } un = ''; sheet(true); };
  ACT.kc9Goal = el => { const g = el.dataset.v, pl = st().kcPlan || {}; if (!(F().GOALS || []).some(x => x[0] === g)) return; const own = pl.auto === false && look().auto; if (g !== pl.goal || !(pl.auto || own)) { due(); st().kcPlan = own ? Object.assign({}, pl, { goal: g }) : Object.assign({ goal: g, auto: true }, pl.auto && pl.adj ? { adj: pl.adj, adjAt: pl.adjAt } : {}); if (!own) st().kcGoal = 0; S.save(true); redraw(); } un = ''; sheet(true); };
  ACT.kc9KgOk = () => {
    const raw = (($('#kc9Kg') || {}).value || '').trim(), v = A.num(raw), lb = A.unit() === 'lb';
    if (!(v >= (lb ? 44 : 20))) { A.fieldErr('kc9Kg', raw ? `That doesn’t look right. Type it in ${A.unit()}, like ${lb ? '160' : '72.5'}.` : 'Type your weight first.'); return; } if (v > (lb ? 1100 : 500)) { A.fieldErr('kc9Kg', `${A.fmtW(v)} ${A.unit()} is more than anyone weighs. Check the number.`); return; }
    window.Insights.addWeight(v, Date.now()); if (window.Native && window.Native.changed) { try { window.Native.changed(); } catch (e) { /* not on a phone */ } } redraw(); un = ''; sheet(true);
  };
  // height, age and the rest of About me: its own sheet, and back here after it
  ACT.kc9Me = () => {
    due(); const o0 = A.openSheet; A.openSheet = (h, m) => o0.call(A, h, m, () => setTimeout(() => { if ($('#sheet').classList.contains('hidden')) sheet(); }, 0));          // (saved, cancelled or swiped away: back here; not when another sheet took its place)
    try { ACT.kcMe(); } finally { A.openSheet = o0; }
  };
  ACT.kc9Own = () => { A.closeSheet(); if (ACT.kcPlan) ACT.kcPlan(); };
  function done(said) { const q = M.kc9; st().kcChk9 = Date.now(); S.save(true); if (q) { q.due = 0; S.saveMeta(); } told(); A.closeSheet(); redraw(); window.toast(said); }
  ACT.kc9Ok = () => {
    { const pl = st().kcPlan; if (pl && pl.goal === 'lose' && F().goalOf && F().goalOf(pl) !== 'lose') { pl.goal = F().goalOf(pl); S.save(true); } }          // 1.79 (39): said and confirmed, so it is the goal from now on
    if (!due()) { told(); A.closeSheet(); redraw(); return; }          // it had moved: seen
    const n = look(); done(n.tg ? `Your target is ${n0(n.tg)} kcal a day. Change it any time: Food → Target` : `Your everyday burn is ${n0(n.ev)} kcal`);
  };
  ACT.kc9Keep = () => {
    const q = due(), n = look(); if (!canKeep(q, n)) return; const T = n.T, pl = st().kcPlan || {}, own = pl.auto === false && Array.isArray(pl.own) ? pl.own.filter(k => k !== 'kcal') : [];
    st().kcPlan = { goal: n.g || 'keep', auto: false, own: ['kcal', ...own], kcal: q.tg, p: T.p, c: T.c, f: T.f, fib: T.fib }; st().kcGoal = q.tg; done(`Your target stays ${n0(q.tg)} kcal. Change it any time: Food → Target`);
  };
  window.Kcal179 = { on, due: () => !!due(), card, today, look, say, told, moved };
})();
