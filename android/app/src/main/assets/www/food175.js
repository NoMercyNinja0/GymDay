/* GymDay 1.75 (113) on the Food page: "Forgot something?" (one quiet line in the evening when a food had on most days at one meal is not in
   today's log; about the log only, never about eating more or less, and no notification), and Your food patterns (the foods had most, what
   goes with what, where the protein comes from; no targets, no advice, nothing ranked by calories). Off: window.__food175 = false. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, D = S.data, { esc, ACT, VIEWS } = A, US = window.Us175, N = window.N166; if (!US || window.__food175 === false) return;
  const DAY = 864e5, F = () => window.Food, C = () => window.Calories, K = window.Read && window.Read.kit, num = v => { const x = +v; return isFinite(x) ? x : 0; }, toast = m => window.toast(m);
  const MN = { b: 'breakfast', ms: 'morning snack', l: 'lunch', es: 'evening snack', d: 'dinner' }, low = s => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s), on = () => window.__food175 !== false && window.__calm !== false;
  const linesOf = e => (Array.isArray(e.items) && e.items.length ? e.items : [e]), keyOf = x => US.keyOf(x.nm || x.name), eaten = e => e.src !== 'left' && num(e.kcal) >= 0, mealOf = e => e.meal || (F() && F().mealOf ? F().mealOf(e) : '');

  // ---------------------------------------------------------------- Forgot something?
  // had at one meal on 60 % or more of the last 14 logged days (5 at least), not in today's log, that meal well past
  function missing(now) {
    const C0 = C(), t0 = C0 && C0.foodToday ? C0.foodToday() : new Date(new Date(now).setHours(0, 0, 0, 0)).getTime(), h = new Date(now).getHours(), late = now - t0 >= DAY || h < 4;
    if (!late && h < 19) return null; const today = [], days = new Map(), usual = US.usuals();
    for (const e of D.food) { if (!eaten(e) || e.src === 'supp') continue; if (e.t >= t0) { if (e.t < t0 + DAY) today.push(e); continue; } if (e.t < t0 - 45 * DAY) continue; const d = Math.floor((e.t - t0) / DAY); if (!days.has(d)) days.set(d, []); days.get(d).push(e); }
    if (!today.length || days.size < 5) return null; const last = [...days.keys()].sort((a, b) => b - a).slice(0, 14), have = new Set(today.flatMap(e => linesOf(e).map(keyOf))), in1 = new Set([...have].flatMap(k => k.split(' '))), fg = US.U().fg || {}, tk = new Date(t0).toDateString();
    for (const c of usual) {
      if (have.has(c.key) || in1.has(US.head(c.name)) || !US.numsOf(c)) continue; const f = fg[c.key]; if (f && (f.n >= 3 || f.d === tk)) continue;          // (in1: "oats with banana" has the banana in it)
      const m = Object.entries(c.m).sort((a, b) => b[1] - a[1])[0]; if (!m || !MN[m[0]]) continue; const n = last.filter(d => days.get(d).some(e => mealOf(e) === m[0] && linesOf(e).some(x => keyOf(x) === c.key))).length; if (last.length < 5 || n < 5 || n / last.length < 0.6) continue;
      if (m[0] === 'd' ? !today.some(e => mealOf(e) === 'd' && now - e.t > 30 * 6e4) : m[0] === 'es' && !late && h < 20) continue;          // dinner: only once dinner is logged
      return { c, m: m[0] };
    }
    return null;
  }
  // the food list is opened a moment after the page: the line comes in then, into the page as it stands
  let seen = null, tick = 0;
  function soon(d) { seen = d; if (tick) return; let n = 0; tick = setInterval(() => { const Fd = F(), b = document.getElementById('kcFood'), here = A.top().name === 'calories' && b; if (here && Fd.dbReady()) { if (!document.getElementById('fg175')) { const h = forgot(seen); if (h) b.insertAdjacentHTML('afterbegin', h); } } else if (here && ++n < 40) return; clearInterval(tick); tick = 0; }, 400); }
  function forgot(d) {
    if (!on() || !US.on() || !d || !C() || !C().foodToday || d.t0 !== C().foodToday()) return ''; const Fd = F(); if (Fd && Fd.dbReady && !Fd.dbReady()) { soon({ t0: d.t0 }); return ''; }
    const q = missing(Date.now()); if (!q) return ''; const c = q.c;
    return `<div class="fg175" id="fg175"><div class="grow"><b>Had your usual ${esc(low(c.name))}?</b><span class="xs muted">It isn’t logged at ${MN[q.m]} yet.</span></div><button class="btn sm" data-act="fgAdd" data-k="${esc(c.key)}" data-m="${q.m}">Add</button><button class="btn sm ghost" data-act="fgNo" data-k="${esc(c.key)}">Not today</button></div>`;
  }
  ACT.fgAdd = el => {
    const c = US.byKey(el.dataset.k), m = el.dataset.m, it = c && US.itemOf(c), Fd = F(); if (!it) return; it.hd = 1; const l = K.lineOf(it), v = K.vals(it), f = C().addFood({ name: it.name, kcal: v.kcal, p: v.p, c: v.c, f: v.f, fib: v.fib, src: 'typed', meal: m, t: Fd && Fd.stampMeal ? Fd.stampMeal(m) : 0 });
    f.items = [l]; f.rd = 1; if (Fd && Fd.RC) f.rc = Fd.RC; const u = US.U(); if (u.fg) delete u.fg[c.key]; S.save(true); A.rerender();
    const un = window.Motion && window.Motion.undoToast, back = () => { const i = D.food.indexOf(f); if (i >= 0) D.food.splice(i, 1); S.save(true); A.rerender(); }; if (un) un(`${c.name}, ${K.amount(it)}, added to ${MN[m]}`, back); else toast(`${c.name} added`);
  };
  ACT.fgNo = el => { const u = US.U(), g = u.fg || (u.fg = {}), k = el.dataset.k, o = g[k] || (g[k] = { n: 0 }); o.n++; o.d = new Date(C().foodToday()).toDateString(); o.t = Date.now(); S.save(true); if (o.n >= 3) toast('Not asked about this one again'); A.rerender(); };

  // ---------------------------------------------------------------- Your food patterns
  const SPAN = 60;
  function facts() {
    const now = Date.now(), days = new Set(), by = new Map(), P = new Map(), names = new Map(US.all().map(c => [c.key, c.name])); let meals = 0, prot = 0;
    for (const e of D.food) {
      if (!eaten(e) || !(e.t >= now - SPAN * DAY) || e.t > now + DAY) continue; const day = new Date(e.t).toDateString(); days.add(day); const here = new Set(), supp = e.src === 'supp' || e.sp;
      for (const x of linesOf(e)) { const k = supp ? 's:' + (e.name || '') : keyOf(x); if (!k) continue; const nm = supp ? String(e.name || 'Supplement') : names.get(k) || ''; if (!supp && nm) here.add(k); const p = num(x.p); if (p > 0) { prot += p; const o = P.get(k) || { n: nm || US.cut(x.nm || x.name), p: 0 }; o.p += p; P.set(k, o); } }
      if (here.size) { const mk = day + '|' + mealOf(e); if (!by.has(mk)) { by.set(mk, new Set()); meals++; } here.forEach(k => by.get(mk).add(k)); }
    }
    const n = new Map(), pair = new Map(); for (const s of by.values()) { const l = [...s]; for (const a of l) { n.set(a, (n.get(a) || 0) + 1); for (const b of l) if (a !== b) pair.set(a + '\n' + b, (pair.get(a + '\n' + b) || 0) + 1); } }
    const top = [...n.entries()].map(([k, v]) => ({ k, nm: names.get(k), n: v })).filter(x => x.nm).sort((a, b) => b.n - a.n).slice(0, 10), seen = new Set(), withs = [];
    for (const [q, v] of [...pair.entries()].sort((x, y) => y[1] - x[1])) { const [a, b] = q.split('\n'), na = n.get(a), nb = n.get(b), id = [a, b].sort().join('\n'); if (v < 3 || seen.has(id) || !names.get(a) || !names.get(b)) continue; const from = v / na >= v / nb ? a : b, to = from === a ? b : a, nf = n.get(from); if (v / nf < 0.6) continue; seen.add(id); withs.push({ a: names.get(from), b: names.get(to), v, n: nf }); if (withs.length >= 6) break; }
    const D0 = Math.max(1, days.size), pl = [...P.values()].sort((a, b) => b.p - a.p), six = pl.slice(0, 6), rest = pl.slice(6).reduce((s, x) => s + x.p, 0);
    return { days: days.size, meals, top, withs, prot: { day: prot / D0, l: six.map(x => ({ nm: x.n, g: x.p / D0, s: prot > 0 ? x.p / prot : 0 })), rest: { g: rest / D0, s: prot > 0 ? rest / prot : 0, n: Math.max(0, pl.length - 6) } } };
  }
  const bar = (nm, w, v, sub, tone) => `<li class="fp-b"><div class="fp-t"><span class="fp-n">${esc(nm)}</span><b>${v}</b></div><span class="fp-l" aria-hidden="true"><i${tone ? ` class="${tone}"` : ''} style="width:${Math.max(3, Math.min(100, Math.round(w * 100)))}%"></i></span>${sub ? `<span class="fp-s">${sub}</span>` : ''}</li>`;
  const g = v => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10) + ' g', times = n => `${n} time${n === 1 ? '' : 's'}`;
  VIEWS.foodPattern = {
    html() {
      const f = facts(), T = `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Your food patterns</h1><div class="sub">The last ${SPAN} days</div></div></div>`;
      if (f.days < 5 || f.meals < 10) return T + `<div class="card"><p class="small">Log your meals for a few more days and this page shows the foods you have most, what you have with what, and where your protein comes from.</p><p class="small muted mt8">So far: ${f.meals} meal${f.meals === 1 ? '' : 's'} on ${f.days} day${f.days === 1 ? '' : 's'}.</p></div>`;
      const mx = f.top.length ? f.top[0].n : 1, pm = Math.max(0.001, ...f.prot.l.map(x => x.g), f.prot.rest.g);
      return T + `<section class="card fp-c" aria-label="Foods you have most"><h2>Foods you have most</h2><p class="fp-h">Meals with each food, of ${f.meals} meals logged on ${f.days} days.</p><ol class="fp">${f.top.map(x => bar(x.nm, x.n / mx, times(x.n))).join('')}</ol></section>
        ${f.withs.length ? `<section class="card fp-c" aria-label="What goes with what"><h2>What goes with what</h2><p class="fp-h">When the first food was in a meal, how often the second one was too.</p><ol class="fp">${f.withs.map(x => bar(`${x.a} with ${low(x.b)}`, x.v / x.n, `${x.v} of ${x.n}`, '', 'fp-g')).join('')}</ol></section>` : ''}
        ${f.prot.day >= 5 ? `<section class="card fp-c" aria-label="Where your protein comes from"><h2>Where your protein comes from</h2><p class="fp-h">Grams a day on the days you logged food: ${g(f.prot.day)} in all.</p><ol class="fp">${f.prot.l.map(x => bar(x.nm, x.g / pm, g(x.g), `${Math.round(x.s * 100)}% of it`)).join('')}${f.prot.rest.n ? bar(`${f.prot.rest.n} other food${f.prot.rest.n === 1 ? '' : 's'}`, f.prot.rest.g / pm, g(f.prot.rest.g), `${Math.round(f.prot.rest.s * 100)}% of it`, 'fp-o') : ''}</ol></section>` : ''}
        <p class="xs dim fp-e">Worked out on this phone from your log. The same food under two names counts as one; salt, sugar and oil are left out of the first two.</p>`;
    }
  };
  ACT.foodPattern = () => { const Fd = F(); A.go('foodPattern'); if (Fd && Fd.loadDb && Fd.dbReady && !Fd.dbReady()) Fd.loadDb().then(() => { if (A.top().name === 'foodPattern') A.rerender(); }, () => { }); };
  window.Food175 = { on, forgot, missing, facts, row: () => (on() && N ? N.row('foodPattern', 'chart', 'Your food patterns', 'What you have most, and with what') : '') };
})();
