/* GymDay 1.79 · "Changed for you" (changed179.js). The calorie target has its own card and sheet (kcal179.js) and comes first. Everything else that an update moved for this person stands together in one card on Today until it is
   looked at: what, from what to what, one tap to the place where it can be changed. Someone for whom nothing moved sees nothing.
   add(key, () => null or { i: icon, t: what, s: from → to, act: where }). Kept: meta.chg9 = { key: 1 } for what was seen. window.__chg179 = false: not there. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166; if (!A || !S || !N || !N.on() || window.__chg179 === false) return;
  const { ACT, esc } = A, M = S.meta, L = [], on = () => window.__chg179 !== false && M.seenVer != null;
  const seen = () => (M.chg9 && typeof M.chg9 === 'object' ? M.chg9 : {});
  const add = (k, f) => { L.push([k, f]); };
  const items = all => (on() ? L.filter(x => all || !seen()[x[0]]).map(([k, f]) => { let r = null; try { r = f(); } catch (e) { r = null; } return r ? Object.assign({ k }, r) : null; }).filter(Boolean) : []);
  /** Today: one card for all of them ('' when there is none, or while a workout runs). */
  function card() {
    if (S.data.active) return ''; const l = items(); if (!l.length) return ''; const t = l.length === 1 ? l[0].t : `${l.length} things changed for you`;
    return `<section class="card fw5 kc9-td" id="chg9" aria-label="${esc(t)}"><h2>${esc(t)}</h2><p class="small muted mt8">${l.length === 1 ? esc(l[0].s) : esc(l.map(x => x.t).join(', ')) + '.'}</p><div class="row mt12"><button type="button" class="btn sm primary" data-act="chg9Open">See what changed</button></div></section>`;
  }
  ACT.chg9Open = () => {
    const l = items(true); if (!l.length) return;
    A.openSheet(`<h2>What changed for you</h2><p class="small muted">This version put some numbers right. Tap one to look at it and change it.</p>
      <div class="n-rowsbox mt12">${l.map(x => N.row(x.act, x.i, esc(x.t), esc(x.s))).join('')}</div>${window.srcLine ? window.srcLine(...new Set(l.map(x => ({ lvl: 'lvl', food: 'foods', food0: 'foods', list: 'foods', goalw: 'weight', goal: 'kcal' })[x.k]).filter(Boolean))) : ''}<div class="row mt16"><button type="button" class="btn primary grow" data-act="chg9Ok">OK</button></div>`);
  };
  ACT.chg9Ok = () => { M.chg9 = Object.assign({}, seen()); for (const x of items(true)) M.chg9[x.k] = 1; S.saveMeta(); A.closeSheet(); A.rerender(); };

  // ---------------- what this version moved ----------------
  add('lvl', () => { const P = window.Progress, l = P && P.moved9 ? P.moved9() : []; return l.length ? { i: 'dumbbell', t: 'Your strength levels', s: l.map(x => `${x[0]}: ${x[1]} → ${x[2]}`).join(', '), act: 'openStrength' } : null; });
  // the goal itself: someone who is growing had chosen Lose a little and is in the healthy range now. When the target's number moved too, its own sheet says it (kcal179.js)
  add('goal', () => { const F = window.Food, pl = S.data.settings.kcPlan, K = window.Kcal179; return F && F.mayLose && pl && pl.goal === 'lose' && pl.auto !== false && !F.mayLose() && !(K && K.due && K.due()) ? { i: 'food', t: 'Your goal', s: 'Lose a little → Keep my weight, while you are growing', act: 'kcPlan' } : null; });
  add('goalw', () => { const P = window.Patterns, g = +S.data.settings.goalKg || 0; return P && P.noLess && g > 0 && P.noLess(g) ? { i: 'scale', t: 'Your goal weight', s: `${A.fmtW(g)} ${A.unit()} → put aside while you are growing`, act: 'openBody' } : null; });
  add('food', () => {
    const F = window.Fixed179, l = F ? F.list() : []; if (!l.length) return null; const n = new Set(l.map(x => x.id)).size, r = l.find(x => x.b);
    return { i: 'food', t: n === 1 ? 'A food in your log' : `${n} foods in your log`, s: r ? `${r.n}: ${F.FIX[r.id][1][0]} → ${F.FIX[r.id][2][0]} kcal in 100 g${n > 1 ? ', and more' : ''}` : 'Their label was wrong. See which', act: 'fx9Open' };
  });
  // 1.80: the dry sweets put right after an answer to 1.79's list
  add('food0', () => { const F = window.Fixed179, l = F && F.N0 && seen().food ? F.list().filter(x => F.N0.has(x.id)) : [], r = l.find(x => x.b); return l.length ? { i: 'food', t: 'A food in your log', s: r ? `${r.n}: ${F.FIX[r.id][1][0]} → ${F.FIX[r.id][2][0]} kcal in 100 g` : 'Its numbers were wrong. See which', act: 'fx9Open' } : null; });
  window.Changed179 = { add, items, card };
})();
