/* GymDay 1.23 · the typo catcher (odd.js): "Is this right?" for entries that look like a slip of the finger.
   - A set: a weight far above (or far below) what this exercise has ever seen, or a rep count no set has, is asked
     about BEFORE it is ticked, because a ticked set moves Top set and can set a record.
   - A food: one entry of 1,500 kcal or more (900 in a snack), 1.5 kg or more, or 15 or more pieces gets a line under it
     in the meal: Yes (kept, never asked again: entry.ok) or Change. Today's ring says when a food is waiting.
   - Body weight: outside 25–250 kg, or more than 8% away from the last weigh-in of the past 30 days.
   - An activity: longer than 5 hours, or more than 2,500 kcal.
   Nothing is ever changed or refused: the question has "Yes" on it.
   1.78 (idea 85): it knows what is usual for the exercise, from the person's own last 12 workouts of it. A number that turns into a
   usual one when a slip of the finger is undone (a point left out or a nought too many, a key hit twice, a digit missing, the two boxes
   swapped, pounds typed for kilograms) is asked with that number: "Did you mean 20 kg?", one tap puts it right and ticks the set. A
   weight far stronger than anything before is asked about, a jump of a size the person has made before is not.
   window.__odd178 = false, before the page loads: as in 1.77. */
(function () {
  const A = window.App, S = window.Store;
  if (!A) return;
  const { $, esc, ACT } = A, D = S.data;
  const num = A.num, n0 = v => Math.round(v || 0).toLocaleString('en-US');
  const lb = () => A.unit() === 'lb';
  const okSets = new WeakSet();

  // ---------------- 1.78: what is usual for an exercise, and which slip would make a number usual ----------------
  const V8 = () => window.__odd178 !== false, hold = ex => !!(A.isHold && A.isHold(ex)), sec = m => Math.round(num(m) * 60), r2 = v => Math.round(v * 100) / 100;
  const val = (ex, s) => (hold(ex) ? sec(s.w) : num(s.w));          // a hold is typed in seconds and kept in minutes
  const est = (w, r) => (w > 0 && r >= 1 && r <= 15 ? (r <= 1 ? w : w * (1 + r / 30)) : 0);
  /** { n: workouts, w: [lowest, highest], r: [lowest, highest], last: the last workout's heaviest, jump: the largest step up from one workout to the next, e: the best one-rep estimate, mid: the usual reps } */
  function usual(cs, it, s) {
    const ex = S.getEx(it.ex), L = S.sessionsFor(it.ex).filter(x => x.session !== cs && x.session.keep !== false).slice(0, 12), W = [], R = [], tops = []; let e = 0;
    const eat = y => { const w = val(ex, y), r = num(y.r); if (w > 0) W.push(w); if (r > 0) R.push(r); e = Math.max(e, est(w, r)); return w; };
    for (const x of L) { const top = Math.max(0, ...x.sets.filter(y => y.kind !== 'm').map(eat)); if (top > 0) tops.push(top); }
    for (const y of it.sets) if (y !== s && y.done && y.kind !== 'w' && y.kind !== 'm') eat(y);
    let jump = 0; for (let i = tops.length - 1; i > 0; i--) jump = Math.max(jump, tops[i - 1] - tops[i]);          // (tops: the newest first)
    const rng = l => (l.length ? [Math.min(...l), Math.max(...l)] : null), mid = R.slice().sort((a, b) => a - b)[Math.floor(R.length / 2)] || 0;
    return { n: L.length, w: rng(W), r: rng(R), last: tops[0] || (W.length ? Math.max(...W) : 0), jump, e, mid };
  }
  const near = (v, g, lo, hi) => !!g && v > 0 && v >= g[0] * lo - 1e-9 && v <= g[1] * hi + 1e-9;
  // the numbers a mistyped one may stand for: the point left out or a nought too many (÷ 10), a key hit twice (660 -> 60)
  function meant(v) { const t = String(r2(v)), out = [r2(v / 10)]; for (let i = 1; i < t.length; i++) if (t[i] === t[i - 1] && t[i] !== '.') out.push(num(t.slice(0, i) + t.slice(i + 1))); return [...new Set(out)]; }
  const closest = (l, to, g) => l.sort((a, b) => Math.abs(a - to) - Math.abs(b - to) || (a > g[1]) - (b > g[1]) || a - b)[0];          // (as near: the one that was lifted before)
  /** Which slip would make this set a usual one: { w, r (what it should be; only what changes), why } or null. In the units shown (a hold in seconds). */
  function slip(ex, s, U) {
    if (!V8() || !U.n && !U.w && !U.r) return null; const w = val(ex, s), r = num(s.r), reps = A.repsOn() && ex.track !== 'time';
    if (ex.track === 'weight' && reps && U.w && U.r && w > 0 && r > 0 && w < U.w[0] * 0.5 && near(w, U.r, 0.6, 1.6) && r >= U.r[1] * 2 && near(r, U.w, 0.7, 1.25)) return { w: r, r: w, why: 'swap' };
    if (U.w && w > 0 && (ex.track !== 'bw' || U.w[1] > 0)) {
      if (w >= U.w[1] * 4) { const c = meant(w).filter(v => near(v, U.w, 0.75, 1.3) && (!hold(ex) || Number.isInteger(v))); if (c.length) return { w: closest(c, U.last, U.w), why: 'big' }; }
      if (!s.kind && w <= U.w[0] * 0.25 && ex.track === 'weight' && near(w * 10, U.w, 0.75, 1.3)) return { w: r2(w * 10), why: 'small' };
      if (!lb() && ex.track === 'weight' && w >= U.w[1] * 1.6 && w > U.w[1] + Math.max(10, U.jump * 1.1) && near(w / 2.20462, U.w, 0.9, 1.12)) return { w: Math.round(w / 2.20462 * 2) / 2, why: 'lb' };
    }
    if (reps && U.r && r >= 20 && r >= U.r[1] * 3 && !(ex.track === 'weight' && U.w && w > 0 && w < U.w[0] * 0.6)) { const c = meant(r).filter(v => Number.isInteger(v) && near(v, U.r, 0.6, 1.5)); if (c.length) return { r: closest(c, U.mid, U.r), why: 'reps' }; }
    return null;
  }

  // ---------------- a set ----------------
  function oddSet(cs, it, s) {
    const ex = S.getEx(it.ex); if (!ex || s.kind === 'w') return '';
    const w = num(s.w), r = num(s.r), u = A.unit();
    if (s.kind === 'm') { const m = num((D.ex[ex.id] || {}).orm) || num((D.ex[ex.id] || {}).max); return m > 0 && w > Math.max(m * 1.3, m + (lb() ? 25 : 10)) ? `${A.fmtW(w)} ${u} is a big jump for a max: yours is ${A.fmtW(m)} ${u}` : r > 5 ? `${A.fmtW(r)} reps is not a max attempt` : ''; }          // 1.79
    if (A.isHold && A.isHold(ex)) return w > 20 ? `${A.holdText(w)} is a very long hold` : '';
    if (ex.track === 'time') return w > 180 ? `${A.fmtW(w)} minutes is a very long hold` : '';
    if (A.repsOn() && r > (ex.track === 'bw' ? 300 : 60)) return `${A.fmtW(r)} reps in one set`;
    if (ex.track !== 'weight' || !(w > 0)) return '';
    const before = cs && cs === D.active && cs.tb && cs.tb[ex.id] ? num(cs.tb[ex.id].max) : num((D.ex[ex.id] || {}).max);
    const others = it.sets.filter(x => x !== s && x.done && x.kind !== 'w').map(x => num(x.w));
    const ref = Math.max(before || 0, ...others, 0);
    if (ref > 0) {
      const U = V8() ? usual(cs, it, s) : null;
      if (U && U.n >= 3 && w > ref && w <= ref + U.jump * 1.1) return '';          // 1.78: a step of a size they have made before
      if (U && U.n >= 6 && U.e > 0 && A.repsOn() && w > ref + Math.max(lb() ? 10 : 5, 2 * U.jump) && w <= Math.max(ref * 1.5, ref + (lb() ? 45 : 20)) && est(w, Math.min(15, r || U.mid || 8)) > U.e * 1.3) return `${A.fmtW(w)} ${u}${r ? ` for ${A.fmtW(r)} rep${r === 1 ? '' : 's'}` : ''} would be far stronger than you have been here: your heaviest set of this so far is ${A.fmtW(ref)} ${u}`;
      if (w > Math.max(ref * 1.5, ref + (lb() ? 45 : 20))) return `${A.fmtW(w)} ${u} is a big jump: your heaviest set of this so far is ${A.fmtW(ref)} ${u}`;
      if (!s.kind && ref >= (lb() ? 45 : 20) && w < ref * 0.25) return `${A.fmtW(w)} ${u} is far below your usual here (${A.fmtW(ref)} ${u})`;
      return '';
    }
    return w > (lb() ? 660 : 300) ? `${A.fmtW(w)} ${u} is more than almost anyone lifts` : '';
  }
  const setDone0 = ACT.setDone;
  ACT.setDone = el => {
    const cs = A.curSession(), it = cs && cs.items[+el.dataset.si], s = it && it.sets[+el.dataset.ri];
    if (s && !s.done && !okSets.has(s)) {
      const ex8 = S.getEx(it.ex), U8 = V8() && ex8 && s.kind !== 'w' && s.kind !== 'm' ? usual(cs, it, s) : null, fix = U8 ? slip(ex8, s, U8) : null;
      if (fix) { ask8(el, ex8, s, U8, fix); return; }
      const why = oddSet(cs, it, s);
      if (why) {
        const ex = S.getEx(it.ex), u = ex.track === 'time' ? 'min' : A.unit();
        A.openSheet(`<h2>Is this right?</h2><p class="odd-big">${ex.track === 'bw' ? '' : A.isHold && A.isHold(ex) ? esc(A.holdText(s.w)) : `${esc(A.fmtW(num(s.w)))} ${u}`}${A.repsOn() && ex.track !== 'time' && num(s.r) ? `${ex.track === 'bw' ? '' : ' × '}${esc(A.fmtW(num(s.r)))}${ex.track === 'bw' ? ' reps' : ''}` : ''}</p><p class="muted">${esc(ex.name)}: ${esc(why)}.</p>
          <p class="small muted mt8">Ticking a set can move your heaviest and your records, so GymDay checks odd numbers first.</p>
          <div class="row mt16"><button class="btn grow" data-act="oddSetFix" data-si="${el.dataset.si}" data-ri="${el.dataset.ri}">Change it</button><button class="btn primary grow" data-act="oddSetYes" data-si="${el.dataset.si}" data-ri="${el.dataset.ri}">Yes, tick it</button></div>`);
        return;
      }
    }
    return setDone0(el);
  };
  // 1.78: "Did you mean 20 kg?": the number it would be, in words; what is usual; and what was typed, to keep
  const say = (ex, w, r) => { const W = w == null || w === '' ? '' : hold(ex) ? A.holdText(w / 60) : ex.track === 'time' ? `${A.fmtW(w)} min` : `${A.fmtW(w)} ${A.unit()}`, R = r == null ? '' : `${A.fmtW(r)} ${r === 1 ? 'rep' : 'reps'}`; return W && R ? `${W} × ${A.fmtW(r)}` : W || R; };
  const span = (ex, g) => (g[0] === g[1] ? say(ex, g[0]) : hold(ex) ? `${A.holdText(g[0] / 60)} to ${A.holdText(g[1] / 60)}` : `${A.fmtW(g[0])} to ${say(ex, g[1])}`);
  function ask8(el, ex, s, U, f) {
    const both = f.w != null && f.r != null, was = both ? say(ex, val(ex, s), num(s.r)) : f.r != null ? say(ex, null, num(s.r)) : say(ex, val(ex, s)), to = both ? say(ex, f.w, f.r) : f.r != null ? say(ex, null, f.r) : say(ex, f.w), at = ` data-si="${el.dataset.si}" data-ri="${el.dataset.ri}"`;
    const why = both ? 'The weight and the reps look swapped' : f.why === 'reps' ? `You usually do ${U.r[0] === U.r[1] ? say(ex, null, U.r[0]) : `${U.r[0]} to ${U.r[1]} reps`} here` : `Your usual here is ${span(ex, U.w)}`;
    A.openSheet(`<h2>Did you mean ${esc(to)}?</h2><p class="muted">${esc(ex.name)}: you typed ${esc(was)}. ${esc(why)}${f.why === 'lb' ? `, and ${esc(A.fmtW(val(ex, s)))} lb is ${esc(to)}` : ''}.</p>
      <button type="button" class="btn primary block mt16" id="odd8Yes" data-act="oddSetUse"${at}${f.w != null ? ` data-w="${f.w}"` : ''}${f.r != null ? ` data-r="${f.r}"` : ''}>Yes, ${esc(to)}</button>
      <div class="row mt12 odd8-b"><button type="button" class="btn grow" data-act="oddSetYes"${at}>No, ${esc(was)} is right</button><button type="button" class="btn" data-act="oddSetFix"${at}>Change it</button></div>`);
  }
  ACT.oddSetUse = el => {
    const cs = A.curSession(), it = cs && cs.items[+el.dataset.si], s = it && it.sets[+el.dataset.ri], ex = it && S.getEx(it.ex); A.closeSheet(); if (!s || s.done || !ex) return;
    if (el.dataset.w != null) s.w = hold(ex) ? String(Math.round(+el.dataset.w / 60 * 10000) / 10000) : A.fmtW(+el.dataset.w); if (el.dataset.r != null) s.r = A.fmtW(+el.dataset.r);
    okSets.add(s); S.save(); if (A.refreshSx) A.refreshSx(+el.dataset.si); setDone0({ dataset: { si: el.dataset.si, ri: el.dataset.ri } });
  };
  /** For sets typed in one line (typed175.js): a few words about the first one that looks wrong, or ''. sets: [{ w, r }] in the unit shown. */
  function look(ex, sets) {
    if (!V8() || !ex) return ''; const it = { ex: ex.id, sets: [] }, U = usual(null, it, null);
    for (const x of sets) { const s = { w: x.w, r: x.r, done: false }, f = slip(ex, s, U); if (f) return `Did you mean ${f.w != null && f.r != null ? say(ex, f.w, f.r) : f.r != null ? say(ex, null, f.r) : say(ex, f.w)}? ${f.why === 'reps' ? `You usually do ${U.r[0] === U.r[1] ? U.r[0] : `${U.r[0]} to ${U.r[1]}`} reps here.` : U.w ? `Your usual here is ${span(ex, U.w)}.` : ''}`; const why = oddSet(null, it, s); if (why) return `Is that right? ${why}.`; }
    return '';
  }
  ACT.oddSetYes = el => { const cs = A.curSession(), it = cs && cs.items[+el.dataset.si], s = it && it.sets[+el.dataset.ri]; A.closeSheet(); if (!s) return; okSets.add(s); setDone0({ dataset: { si: el.dataset.si, ri: el.dataset.ri } }); };
  ACT.oddSetFix = el => { A.closeSheet(); setTimeout(() => { const i = $(`.sx[data-i="${el.dataset.si}"] input[data-ri="${el.dataset.ri}"][data-f="w"], .sx[data-i="${el.dataset.si}"] input[data-ri="${el.dataset.ri}"]`); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); if (i.select && !i.readOnly) i.select(); } }, 80); };

  // ---------------- a food ----------------
  const COUNT_RE = /\b(g|gram|grams|ml|kg|l|oz|kcal)\b/i;
  function oddFood(e) {
    if (!e || e.ok || e.src === 'left' || !(e.kcal > 0)) return '';
    const many = (e.items || []).length > 1, meal = e.meal, snack = meal === 'ms' || meal === 'es';
    if (e.kcal >= (many ? 2500 : 1500)) return `${n0(e.kcal)} kcal ${many ? 'in one meal photo' : 'for one food'}`;
    if (!many && snack && e.kcal >= 900) return `${n0(e.kcal)} kcal is a lot for a snack`;
    if (!many && num(e.g) >= 1500) return `${n0(e.g)} g of it`;
    if (!many && num(e.q) >= 15 && e.un && !COUNT_RE.test(e.un) && e.un !== 'g' && e.un !== 'ml') return `${A.fmtW(num(e.q))} × ${e.un.replace(/^1\s+/, '')}`;
    return '';
  }
  const foodStrip = e => { const why = oddFood(e); return why ? `<div class="odd" data-id="${esc(e.id)}"><span class="odd-t"><b>Is this right?</b> ${esc(why)}.</span><button class="btn sm" data-act="oddFoodFix" data-id="${esc(e.id)}">Change</button><button class="btn sm primary" data-act="oddFoodYes" data-id="${esc(e.id)}">Yes</button></div>` : ''; };
  ACT.oddFoodYes = el => { const e = D.food.find(x => x.id === el.dataset.id); if (!e) return; e.ok = 1; S.save(true); const strip = el.closest('.odd'); if (strip) strip.remove(); if (A.top().name === 'days') A.rerender(); };
  ACT.oddFoodFix = el => { if (ACT.kcEdit) ACT.kcEdit({ dataset: { id: el.dataset.id } }); };
  const oddToday = () => { const t0 = new Date().setHours(0, 0, 0, 0); return D.food.filter(e => e.t >= t0 && e.t < t0 + 86400000 && oddFood(e)); };

  // ---------------- body weight ----------------
  function oddWeight(v) {
    const u = A.unit(), lo = lb() ? 55 : 25, hi = lb() ? 550 : 250;
    if (v < lo || v > hi) return `${A.fmtW(v)} ${u} is outside what GymDay expects for a body weight`;
    const now = Date.now(), last = (D.body || []).filter(b => b.t <= now + 60000).sort((a, b) => b.t - a.t)[0];
    if (last && now - last.t < 30 * 86400000 && Math.abs(v - last.kg) / last.kg > 0.08) return `last time (${A.fmtDate(last.t)}) you were ${A.fmtW(last.kg)} ${u}`;
    return '';
  }
  let okW = null;
  const guardWeight = (name, inputSel) => {
    const f0 = ACT[name]; if (!f0) return;
    ACT[name] = el => {
      const v = num(($(inputSel) || {}).value);
      if (v > 0 && okW !== v) {
        const why = oddWeight(v);
        if (why) {
          const box = $(inputSel), host = box && box.closest('.card, .panel');
          const old = host && host.querySelector('.odd'); if (old) old.remove();
          if (host) host.insertAdjacentHTML('beforeend', `<div class="odd odd-w mt12"><span class="odd-t"><b>Is this right?</b> ${esc(A.fmtW(v))} ${A.unit()}: ${esc(why)}.</span><button class="btn sm" data-act="oddWFix" data-sel="${esc(inputSel)}">Change</button><button class="btn sm primary" data-act="oddWYes" data-n="${name}" data-v="${v}">Yes</button></div>`);
          return;
        }
      }
      okW = null; return f0(el);
    };
  };
  guardWeight('bodyAdd', '#bodyIn'); guardWeight('kcWeighSave', '#kcWIn');
  const WSAVE = new Set(['bodyAdd', 'kcWeighSave']);          // 1.62: only the two weight saves this question guards
  ACT.oddWYes = el => { const n = el.dataset.n; if (!WSAVE.has(n) || typeof ACT[n] !== 'function') return; okW = +el.dataset.v; const strip = el.closest('.odd'); if (strip) strip.remove(); ACT[n](); };
  ACT.oddWFix = el => { const strip = el.closest('.odd'); if (strip) strip.remove(); const i = $(el.dataset.sel); if (i) { i.focus(); if (i.select) i.select(); } };

  // ---------------- an activity ----------------
  const mvSave0 = ACT.mvSave;
  let okMv = '';
  if (mvSave0) ACT.mvSave = el => {
    const sh = $('#sheet .panel'); if (!sh) return mvSave0(el);
    const mins = num((sh.querySelector('#mvMins, [data-mv="mins"], input[id*="Min"]') || {}).value), kc = num((sh.querySelector('#mvKc, [data-mv="kc"], input[id*="Kc"], input[id*="kcal"]') || {}).value);
    const why = mins > 300 ? `${n0(mins)} minutes is ${Math.round(mins / 6) / 10} hours` : kc > 2500 ? `${n0(kc)} kcal in one activity` : '', key = mins + '|' + kc;
    if (why && okMv !== key) {
      const old = sh.querySelector('.odd'); if (old) old.remove();
      const btn = sh.querySelector('[data-act="mvSave"]'), host = btn ? btn.closest('.row') || btn : null;
      (host || sh).insertAdjacentHTML(host ? 'beforebegin' : 'beforeend', `<div class="odd odd-w mt12"><span class="odd-t"><b>Is this right?</b> ${esc(why)}.</span><button class="btn sm primary" data-act="oddMvYes" data-k="${esc(key)}">Yes</button></div>`);
      const o = sh.querySelector('.odd'); if (o) o.scrollIntoView({ block: 'center' });
      return;
    }
    okMv = ''; return mvSave0(el);
  };
  ACT.oddMvYes = el => { okMv = el.dataset.k; const strip = el.closest('.odd'); if (strip) strip.remove(); ACT.mvSave(); };

  window.Odd = { usual, slip, look, meant, set: oddSet, food: oddFood, weight: oddWeight, foodStrip, today: oddToday };
})();
