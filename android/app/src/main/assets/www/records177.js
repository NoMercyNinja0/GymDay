/* GymDay 1.77 · Records: every exercise with a weight, and a ladder of round numbers for each (records177.js; its styles are at the
   end of usual175.css):
   · Records lists every exercise that has a weight logged (it stopped at ten, and the milestones were only the five main lifts). A row
     says the heaviest weight, the day it was first lifted, and how far the next milestone is. The main lifts stand first.
   · A tap opens that exercise's milestones: the round numbers it has passed, each with the day it was first lifted and the workout (a
     tap opens it), the next one with how far it is and about how long at the pace of the last 12 weeks, and those still to come.
     Round numbers as the milestones always had them: every 5 kg up to 40, then every 10; every 10 lb up to 100, then every 25.
     1.78: the ladder goes up to 1,000 kg (2,200 lb), in steps that
     widen with the weight (Mile178 in gym128.js). After the next few, those still to come are folded by their step ("225 to 500 kg").
   · That page also has what the row used to say: the best set with its estimate, and the most lifted in one workout, each with its day.
   · A bodyweight move without added weight has its milestones in reps: every 5 in one set (as the milestones of 1.28 had them). One done
     both ways has both, with a switch at the top of its page.
   What counts is what Records counts (App.recordsFor): ticked sets of kept workouts, warm-ups left out. A record's day is the day it
   was set: the first time, not the latest time the same weight was lifted.
   Also here: a list of workouts that Undo had left with the oldest first (fixed in app.js) is put right once.
   window.__rec177 = false, before the page loads: Records as 1.76 has it. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166, W = window.New166;
  // found on 28 Dec 2026: Undo after deleting a workout sorted the list the wrong way round. A list saved like that is put right here
  if (S && S.data && Array.isArray(S.data.sessions) && S.data.sessions.some((s, i, l) => i > 0 && s.start > l[i - 1].start)) { S.data.sessions.sort((a, b) => b.start - a.start); S.save(true); }
  if (!A || !S || !N || !N.on() || !W || !A.VIEWS.records || window.__rec177 === false) return;
  const { VIEWS, ACT, esc } = A, D = S.data, { ic } = N, { plural } = W, num = A.num, WEEK = 7 * 864e5, lb = () => A.unit() === 'lb', M8 = window.Mile178;
  // k: 'w' = the weight, 'r' = the reps of one set without added weight. "+10 kg" for a bodyweight move
  const fw = v => (v >= 1000 ? (Math.round(v * 100) / 100).toLocaleString('en-IN') : A.fmtW(v));          // 1,000 with its comma
  const pre = ex => (ex && ex.track === 'bw' ? '+' : ''), wv = (v, k, ex) => (k === 'r' ? `${A.fmtW(v)}\u00a0${v === 1 ? 'rep' : 'reps'}` : `${pre(ex)}${fw(v)}\u00a0${A.unit()}`), away = (v, k) => (k === 'r' ? wv(v, k) : `${fw(v)}\u00a0${A.unit()}`);
  const setOf = (p, k, ex) => (k !== 'r' && A.repsOn() && p.r ? `${pre(ex)}${A.fmtW(p.v)}\u00a0${A.unit()}\u00a0×\u00a0${A.fmtW(p.r)}` : wv(p.v, k, ex));

  // ---------------------------------------------------------------- the numbers
  // the heaviest set of each kept workout (k 'r': the one with the most reps without added weight), the oldest first: [{ t, v, r, id }]
  function tops(ex, k) {
    const out = []; if (ex.assist || (k === 'r' && (ex.track !== 'bw' || !A.repsOn()))) return out;
    for (const rec of S.sessionsFor(ex.id)) { const s = rec.session; if (s.keep === false) continue; let v = 0, r = 0; for (const x of rec.sets) { const w = num(x.w), n = num(x.r); if (k === 'r') { if (!(w > 0) && n > v) v = n; } else if (w > v || (w === v && w > 0 && n > r)) { v = w; r = n; } } if (v > 0) out.push({ t: s.start, v, r, id: s.id }); }
    const p0 = window.Own180 ? window.Own180.point(ex, k) : null; if (p0) out.push(p0);          // 1.80: the best from before GymDay is where the ladder begins
    return out.reverse();
  }
  const dayOf = p => (p.pre ? window.Own180.whenTxt(p) : A.fmtDate(p.t)), openOf = (p, ex) => (p.pre ? `data-act="bfLift" data-id="${esc(ex.id)}"` : `data-act="openSession" data-id="${esc(p.id)}"`);
  const kinds = ex => (!ex || ex.track === 'time' ? [] : ['w', 'r'].filter(k => tops(ex, k).length));
  // the round numbers: the first one above v (0 when v is at the top, 1 tonne), and the highest one that v has reached (0: none yet)
  const nextRung = (v, k) => (k === 'r' ? Math.floor(v / 5 + 1e-9) * 5 + 5 : M8.next(v, lb()));
  const rungAt = (v, k) => { let r = 0; for (let n = nextRung(0, k), i = 0; n && n <= v + 1e-9 && i < 400; n = nextRung(n, k), i++) r = n; return r; };
  // the pace of the last 12 weeks: a straight line through each workout's heaviest set, in kg (or lb) a week; 0 when it is flat or there are too few
  function slope(T) {
    const P = T.filter(p => p.t > Date.now() - 12 * WEEK); if (P.length < 3) return 0;
    const xs = P.map(p => p.t / WEEK), ys = P.map(p => p.v), mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length, sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
    const k = sxx > 0 ? xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / sxx : 0; return k > 0.05 ? k : 0;
  }
  /** One exercise's ladder: { T, best, first, passed: [{ v, p, start }] (the oldest first), next (0 at the top), come: [v…], folds: [{ from, to, step, v: [v…] }], k }, or null with nothing logged. */
  function ladder(ex, more, kd) {
    const T = tops(ex, kd); if (!T.length) return null;
    const best = T.reduce((m, p) => (p.v > m.v ? p : m), T[0]), first = T[0], start = rungAt(first.v, kd), passed = [];
    if (start > 0) passed.push({ v: start, p: first, start: true });          // where it began: the round numbers under it were never steps
    for (let v = nextRung(start, kd), i = 0; v && v <= best.v + 1e-9 && i < 400; v = nextRung(v, kd), i++) passed.push({ v, p: T.find(q => q.v >= v - 1e-9) });
    const come = []; let v = nextRung(best.v, kd); for (let i = 0; v && i < 6 + (more || 0); v = nextRung(v, kd), i++) come.push(v);
    // a weight's ladder ends at 1 tonne: the ones after the first six, folded by their step
    const folds = []; if (kd !== 'r') for (let i = 0; v && i < 100; v = nextRung(v, kd), i++) { const b = M8.bands(lb()).find(x => v <= x[0] + 1e-9), f = folds[folds.length - 1]; if (f && f.step === b[1]) { f.to = v; f.v.push(v); } else folds.push({ from: v, to: v, step: b[1], v: [v] }); }
    return { T, best, first, passed, next: come[0] || 0, come, folds, k: slope(T) };
  }
  // the best set (by its one-rep estimate) and the most lifted in one workout, each on the day it was first reached
  function facts(ex) {
    let e = null, vol = null;
    for (const rec of S.sessionsFor(ex.id).reverse()) { const s = rec.session; if (s.keep === false) continue; let v = 0;
      for (const x of rec.sets) { const w = num(x.w), r = num(x.r); if (A.okForE(x)) { const est = A.e1rm(w, r); if (!e || est > e.v + 1e-9) e = { v: est, w, r, t: s.start, id: s.id }; } v += S.volOf(ex, x, s.start); }
      if (v > 0 && (!vol || v > vol.v + 1e-9)) vol = { v, t: s.start, id: s.id }; }
    const p0 = window.Own180 && !ex.assist ? window.Own180.lift(ex.id) : null; if (p0 && p0.w > 0 && p0.r >= 1 && p0.r <= 12) { const v = A.e1rm(p0.w, p0.r); if (!e || v > e.v + 1e-9) e = { v, w: p0.w, r: p0.r, t: 0, id: '', pre: 1, own: p0.own }; }          // 1.80
    return { e, vol };
  }
  // (1.80: the best from before GymDay is not where the person stands now: then from the best of the last 12 weeks)
  const nowAt = L => (L.best.pre ? Math.max(0, ...L.T.filter(p => p.t > Date.now() - 12 * WEEK).map(p => p.v)) : L.best.v), weeksTo = (L, v) => (L.k > 0 && nowAt(L) > 0 ? Math.ceil((v - nowAt(L)) / L.k) : 0);
  const paceText = (L, v, first) => { const w = weeksTo(L, v); if (!(w > 0) || w > 52 || (first && w > 26)) return ''; return w <= 12 ? `about ${plural(w, 'week')} at your pace` : `about ${Math.round(w / 4.345)} months at your pace`; };
  // every exercise with a weight logged, and every bodyweight move: the main lifts first (most done in the last 12 weeks), then the others by name
  function list() {
    const ids = [...new Set(D.sessions.flatMap(s => s.items.filter(it => !it.skipped && it.sets.some(x => x.done)).map(it => it.ex)).concat(window.Own180 ? window.Own180.lifts().map(x => x.ex.id) : []))];
    const rows = ids.map(id => S.getEx(id)).filter(Boolean).map(ex => ({ ex, k: kinds(ex)[0] })).filter(x => x.k).sort((a, b) => a.ex.name.localeCompare(b.ex.name));
    const main = window.Gym128 && window.Gym128.mainLifts ? window.Gym128.mainLifts().map(e => e.id) : [], m = main.map(id => rows.find(x => x.ex.id === id)).filter(Boolean);
    return { main: m, rest: rows.filter(x => !m.includes(x)), n: rows.length };
  }
  const pcOf = L => { if (!L.next) return 100; const prev = L.passed.length ? L.passed[L.passed.length - 1].v : 0; return L.next > prev ? Math.max(0, Math.min(100, Math.round((L.best.v - prev) / (L.next - prev) * 100))) : 0; }, left = L => Math.max(0, Math.round((L.next - L.best.v) * 100) / 100), TOP = 'Past the last milestone, 1 tonne';

  // ---------------------------------------------------------------- Records
  const r0 = VIEWS.records.html;
  function rowHtml({ ex, k }) {
    const L = ladder(ex, 0, k);
    return `<button type="button" class="n-row rc7-row" data-act="ldOpen" data-id="${esc(ex.id)}">${A.thumb(ex)}<span class="n-rowt"><span class="n-rown">${esc(ex.name)}</span><span class="n-rows">${esc(dayOf(L.best))}</span><span class="rc7-b" aria-hidden="true"><i style="width:${pcOf(L)}%"></i></span><span class="n-rows rc7-nx">${L.next ? `Next ${esc(wv(L.next, k, ex))} · ${esc(away(left(L), k))} to go` : TOP}</span></span><span class="pg-num"><b>${k === 'r' ? '' : pre(ex)}${fw(L.best.v)}</b> ${k === 'r' ? (L.best.v === 1 ? 'rep' : 'reps') : A.unit()}</span></button>`;
  }
  VIEWS.records.html = function (p) {
    const l = list(); if (!l.n) return r0.call(this, p);          // nothing yet: the page as it was
    let h = `<div class="top pg-top"><button class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Records</h1><div class="sub">Your best on ${plural(l.n, 'exercise')}</div></div></div>
      <p class="small muted rc7-lead">Your ${l.main.concat(l.rest).every(x => x.k === 'r') ? 'most reps' : 'heaviest'} on each, and its next milestone. Tap one for all its milestones.</p>`;
    if (l.main.length) h += `<div class="sec-h"><span>Your main lifts</span></div><div class="card n-rowsbox pg-recs rc7-list" id="rc7Main">${l.main.map(rowHtml).join('')}</div>`;
    if (l.rest.length) h += `<div class="sec-h"><span>${l.main.length ? 'Your other exercises' : 'Your best lifts'}</span><span class="dim">${l.rest.length}</span></div><div class="card n-rowsbox pg-recs rc7-list" id="rc7Rest">${l.rest.map(rowHtml).join('')}</div>`;
    return h + `<p class="xs dim rc7-note">A milestone is the next round number, up to ${lb() ? '2,200 lb (about 1 tonne)' : '1,000 kg (1 tonne)'}.${l.main.concat(l.rest).some(x => x.k === 'r') ? ' For a bodyweight move without added weight: every 5 reps in one set.' : ''}${l.main.length ? ' Your main lifts are what you did most in the last 12 weeks.' : ''}</p>`;
  };
  ACT.ldOpen = el => { const ex = S.getEx(el.dataset.id); if (ex) A.go('ladder', { id: ex.id }); };

  // ---------------------------------------------------------------- one exercise's ladder
  let more = 0, moreOf = '', kd = '', open8 = '';          // how many more to come are shown (reps), on which exercise, which of its two ladders, and which folded part is open
  const gap = (a, b) => { const d = Math.round((b - a) / 864e5); return d < 1 ? 'the same day' : d < 14 ? `${plural(d, 'day')} later` : d < 84 ? `${Math.round(d / 7)} weeks later` : `${Math.round(d / 30.4)} months later`; };
  VIEWS.ladder = {
    html({ id }) {
      const ex = S.getEx(id), K = kinds(ex); if (moreOf !== id) { more = 0; moreOf = id; kd = ''; open8 = ''; } if (!K.includes(kd)) kd = K[0] || 'w'; const k = kd, w = v => esc(wv(v, k, ex));
      const L = ex && K.length ? ladder(ex, more, k) : null, top = `<div class="top pg-top"><button class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>${esc(ex ? ex.name : 'Exercise')}</h1><div class="sub">Milestones</div></div></div>`;
      if (!L) return top + `<div class="card n-hero"><h2 class="n-h">No weight yet</h2><div class="n-p">Log a set with a weight on this exercise and its milestones start here.</div></div>`;
      const F = facts(ex), reps = A.repsOn(), u = A.unit(), nx = L.next, pace = paceText(L, nx, true), num1 = v => (k === 'r' ? `<b>${A.fmtW(v)}</b> reps` : `<b>${pre(ex)}${fw(v)}</b> ${u}`);
      let h = top + (K.length > 1 ? `<div class="seg ld7-seg" role="group" aria-label="Which milestones">${[['w', 'Added weight'], ['r', 'Reps']].map(([v, t]) => `<button type="button" class="chip${v === k ? ' on' : ''}" data-act="ldKind" data-v="${v}" aria-pressed="${v === k}">${t}</button>`).join('')}</div>` : '');
      h += `<div class="card ld7-nx" id="ld7Next">${A.thumb(ex)}<div class="grow"><small>${nx ? 'Next' : 'The top of the ladder'}</small><b>${nx ? w(nx) : '1 tonne'}</b><span class="lf7-b"><i style="width:${pcOf(L)}%"></i></span><span class="ld7-w">${k === 'r' ? 'Most in one set' : 'Heaviest'} ${w(L.best.v)}${nx ? ` · ${esc(away(left(L), k))} to go${pace ? ` · ${pace}` : ''}` : ''}</span></div></div>`;
      // passed: the newest first
      const P = L.passed.slice().reverse();
      if (P.length) h += `<div class="sec-h"><span>Passed</span><span class="dim">${P.length}</span></div><div class="card n-rowsbox ld7-list" id="ld7Passed">${P.map((x, i) => { const before = P[i + 1]; return `<button type="button" class="n-row ld7-row ok" ${openOf(x.p, ex)}><span class="ld7-v">${num1(x.v)}</span><span class="n-rowt"><span class="n-rown">${esc(dayOf(x.p))}</span><span class="n-rows">${x.start ? `${x.p.pre ? 'Your best then' : 'Where you started'}: ${esc(setOf(x.p, k, ex))}` : `${esc(setOf(x.p, k, ex))}${before && !before.p.pre && !x.p.pre ? ` · ${gap(before.p.t, x.p.t)}` : ''}`}</span></span>${ic('chevR', 18, 2, 'n-chev')}</button>`; }).join('')}</div>`;
      // still to come: those after the next one
      const comeRow = v => { const pt = paceText(L, v, false); return `<div class="n-row ld7-row"><span class="ld7-v">${num1(v)}</span><span class="n-rowt"><span class="n-rown">${esc(away(Math.round((v - L.best.v) * 100) / 100, k))} to go</span>${pt ? `<span class="n-rows">${pt}</span>` : ''}</span></div>`; };
      // a folded part: "225 to 500 kg · 12 milestones, every 25 kg"; a tap opens it, one at a time
      const fold = f => { const id8 = String(f.from), on = open8 === id8; return f.v.length === 1 ? comeRow(f.from) : `<button type="button" class="n-row ld8-fold${on ? ' on' : ''}" data-act="ldFold" data-g="${id8}" aria-expanded="${on}"><span class="n-rowt"><span class="n-rown">${pre(ex)}${fw(f.from)} to ${fw(f.to)}\u00a0${u}</span><span class="n-rows">${plural(f.v.length, 'milestone')}, every ${f.step} ${u}</span></span>${ic('chevD', 18, 2, 'n-chev')}</button>${on ? f.v.map(comeRow).join('') : ''}`; };
      if (L.come.length > 1) h += `<div class="sec-h"><span>Still to come</span>${k === 'r' ? '' : `<span class="dim">up to ${lb() ? '2,200 lb' : '1,000 kg'}</span>`}</div><div class="card n-rowsbox ld7-list ld7-come" id="ld7Come">${L.come.slice(1).map(comeRow).join('')}${L.folds.map(fold).join('')}</div>${k === 'r' ? '<button type="button" class="btn block mb12" data-act="ldMore">Show 5 more</button>' : ''}`;
      // its records, each with its day
      const fact = (nm, v, p) => `<button type="button" ${openOf(p, ex)} class="n-row ld7-f"><span class="n-rowt"><span class="n-rows">${nm}</span><span class="n-rown">${v}</span><span class="n-rows">${esc(dayOf(p))}</span></span>${ic('chevR', 18, 2, 'n-chev')}</button>`;
      h += `<div class="sec-h"><span>Your records on it</span></div><div class="card n-rowsbox ld7-facts" id="ld7Facts">${fact(k === 'r' ? 'Most reps in one set' : 'Heaviest', esc(setOf(L.best, k, ex)), L.best)}${k === 'w' && reps && F.e ? fact('Best set', `${pre(ex)}${A.fmtW(F.e.w)}\u00a0${u}\u00a0×\u00a0${A.fmtW(F.e.r)}${ex.track === 'weight' ? ` <span class="ld7-est">(1\u00a0rep ≈ ${A.fmtW(Math.round(F.e.v * 2) / 2)}\u00a0${u})</span>` : ''}`, F.e) : ''}${reps && F.vol ? fact('Most in one workout', `${A.fmtBig(F.vol.v)}\u00a0${u}`, F.vol) : ''}</div>
        <button type="button" class="btn block mb12" data-act="openEx" data-id="${esc(ex.id)}">See the exercise</button>
        <p class="xs dim ld7-note">${k === 'r' ? 'A milestone is every 5 reps in one set without added weight. Each day here is the first time. The pace is a straight line through your best set of each workout in the last 12 weeks.' : `A milestone is a round number: ${M8.say(lb())}. Each day here is the first time. The pace is a straight line through your heaviest set of each workout in the last 12 weeks.`}</p>`;
      return h + (k === 'w' && reps && F.e && ex.track === 'weight' ? `<div class="src-page">${window.srcLine('orm')}</div>` : '');
    },
    leave() { more = 0; moreOf = ''; kd = ''; open8 = ''; }
  };
  ACT.ldMore = () => { more += 5; const y = window.scrollY; A.rerender(); window.scrollTo(0, y); };
  ACT.ldFold = el => { const id = el.dataset.g; open8 = open8 === id ? '' : id; const y = window.scrollY; A.rerender(); window.scrollTo(0, y); const b = document.querySelector(`.ld8-fold[data-g="${id}"]`); if (b) b.focus({ preventScroll: true }); };
  ACT.ldKind = el => { kd = el.dataset.v === 'r' ? 'r' : 'w'; more = 0; open8 = ''; A.rerender(); const b = document.querySelector(`.ld7-seg [data-v="${kd}"]`); if (b) b.focus({ preventScroll: true }); };

  // the exercise's own page: its next milestone, and a way to all of them. (A main lift had a "Next milestone" card there, which opened nothing: this one takes its place)
  if (window.Extras && window.Extras.exerciseExtra) { const ee0 = window.Extras.exerciseExtra;
    window.Extras.exerciseExtra = ex => {
      const h = ee0(ex), k = kinds(ex)[0]; if (!k) return h; const L = ladder(ex, 0, k), pace = paceText(L, L.next, true);
      const card = `<button type="button" class="card ld7-go" id="ld7Go" data-act="ldOpen" data-id="${esc(ex.id)}"><span class="grow"><small>${L.next ? 'Next milestone' : 'The top of the ladder'}</small><b>${L.next ? esc(wv(L.next, k, ex)) : '1 tonne'}</b><span class="lf7-b"><i style="width:${pcOf(L)}%"></i></span><span>${k === 'r' ? 'Most in one set' : 'Heaviest'} ${esc(wv(L.best.v, k, ex))}${L.next ? ` · ${esc(away(left(L), k))} to go${pace ? ` · ${pace}` : ''}` : ''}</span></span>${ic('chevR', 20, 2)}</button>`;
      const old = /<div class="card" id="exMile">[\s\S]*?<\/div><\/div><\/div><\/div>/; return old.test(h) ? h.replace(old, card) : h + card;
    }; }

  window.Records177 = { tops, kinds, ladder, facts, nextRung, rungAt, slope, list, weeksTo, paceText };
})();
