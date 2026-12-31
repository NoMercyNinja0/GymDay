/* GymDay 1.80 · "Same food, same calories" (list180.js). Greek yogurt, 1 katori, from a photo and by hand gave two
   numbers, for two reasons: the bowl on a photo has its own weight (now said beside it), but the calories in 100 g came from two places, the AI and the food list. Now a food the list has under the same name takes the
   list's numbers however it is added (mealread.js toList, food.js sameFood). Here: Settings has it on or off, and whoever has such foods in their log is told once, from what to what, in
   "What changed for you" (changed179.js). What was logged stays as it is. Kept: settings.listNum = 0 (off), meta.l180 = { l: [[food, was, now]] }. window.__list180 = false: not there. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, K = window.Read && window.Read.kit; if (!A || !S || !K || !K.toList || window.__list180 === false) return;
  const { ACT, esc } = A, M = S.meta, st = () => S.data.settings, DAY = 864e5, on = () => st().listNum !== 0, F = () => window.Food;
  const setTo = v => { if (v) delete st().listNum; else st().listNum = 0; S.save(true); };
  const row = id => `<div class="row" style="padding:6px 0"><div class="grow">Same calories as by hand<div class="xs dim">A food from a photo, or from what you type or say, counts with the food list’s numbers when the list has it. Off: with the AI’s own estimate</div></div><input type="checkbox" data-bind="${id}" ${on() ? 'checked' : ''} style="width:22px;height:22px" aria-label="Same calories as by hand"></div>`;
  window.SettingsRows = window.SettingsRows || [];
  window.SettingsRows.push(() => (window.__calm !== false && window.Calories && window.Calories.on && window.Calories.on() ? row('optList') : ''));
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && (t.dataset.bind === 'optList' || t.dataset.bind === 'lsOn')) { setTo(t.checked); window.toast(t.checked ? 'The food list’s numbers' : 'The AI’s own estimates'); } });

  // the foods of the last 60 days that the AI read and that count differently from now on: looked for once, a food at a time, while nothing else is going on
  const idle = f => setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(f, { timeout: 4000 }) : f()), 250);
  let run = 0;
  function look() {
    if (run || M.l180 || !window.Changed179 || M.seenVer == null || S.data.active || !on() || !F() || !F().sameFood) return; run = 1;
    const by = new Map(), since = Date.now() - 60 * DAY; for (const e of S.data.food || []) if (e.rd && e.t > since) for (const x of e.items || []) if (x.how === 'n' && x.per && x.nm && !x.fid) { const k = String(x.nm).toLowerCase(), o = by.get(k) || { n: 0 }; o.n++; o.x = x; by.set(k, o); }
    const L = [...by.values()].sort((a, b) => b.n - a.n).slice(0, 15), out = [], end = () => { M.l180 = { l: out.slice(0, 8) }; S.saveMeta(); run = 0; if (out.length && A.top().name === 'days' && !document.querySelector('#sheet .panel')) A.rerender(); }; if (!L.length) { end(); return; }
    const one = () => { const o = L.shift(); if (!o) { end(); return; } try { const it = K.toList(K.itemOf(o.x)), a = it.ai ? Math.round(+it.ai.kcal || 0) : 0, b = Math.round(+it.per.kcal || 0); if (it.ai && Math.abs(a - b) >= Math.max(8, 0.1 * a)) out.push([it.name, a, b]); } catch (e) { /* the next one */ } idle(one); };
    F().loadDb().then(() => idle(one), () => { run = 0; });
  }
  const list = () => (M.l180 && Array.isArray(M.l180.l) ? M.l180.l : []);
  if (window.Changed179) window.Changed179.add('list', () => { const l = list(); if (!l.length) return null; const [n, a, b] = l[0]; return { i: 'food', t: 'Foods in your photos', s: `${n}: ${a} → ${b} kcal in 100 g, as by hand${l.length > 1 ? `, and ${l.length - 1} more` : ''}`, act: 'ls0Open' }; });
  ACT.ls0Open = () => {
    const l = list(); A.openSheet(`<h2>Same food, same calories</h2><p class="small muted">A food read from a photo had the AI’s calories, and the same food added by hand had the food list’s. Now both have the list’s. What you logged before stays as it is.</p>
      ${l.length ? `<div class="n-rowsbox mt12">${l.map(([n, a, b]) => `<div class="list-item"><div class="grow small" style="font-weight:600">${esc(n)}</div><div class="small" style="text-align:right">${a} → <b>${b}</b></div></div>`).join('')}</div><p class="xs muted mt8">Calories in 100 g. In Check your meal, tap a food to use the photo’s guess for it instead.</p>` : ''}
      <div class="mt12">${row('lsOn')}</div>${window.srcLine ? window.srcLine('foods') : ''}<div class="row mt16"><button type="button" class="btn primary grow" data-act="ls0Ok">OK</button></div>`);
  };
  ACT.ls0Ok = () => { M.chg9 = Object.assign({}, M.chg9 && typeof M.chg9 === 'object' ? M.chg9 : {}, { list: 1 }); S.saveMeta(); A.closeSheet(); A.rerender(); };
  setTimeout(look, 7000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(look, 5000); });
  window.List180 = { on, look, list };
})();
