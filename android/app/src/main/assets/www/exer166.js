/* GymDay 1.66 · an exercise's page in the new look (exer166.js; the shared pieces are in nav166.js, the styles in exer166.css).
   Under the animation and the tabs: the target muscles as two small figures with their names beside them, and one row of muscles to
   light up on their own; how to do it as numbered steps; the tip and the common mistake; then what it always had. The page itself is
   drawn by app.js as before: this file takes its parts and sets them out again. window.__new166 = false: the page from before. */
(function () {
  'use strict';
  const N = window.N166, A = window.App, S = window.Store;
  if (!N || !N.on() || !A || !A.VIEWS || !A.VIEWS.exercise) return;
  const { VIEWS, esc } = A, D = S.data, { ic } = N, old = VIEWS.exercise.html;
  const low = t => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
  // "Triceps (lateral head)", "Triceps (long head)" → triceps, once
  const names = list => [...new Set(list.map(t => low(t.replace(/\s*\([^)]*\)\s*$/, '').trim())))];
  VIEWS.exercise.html = function (p) {
    const h0 = old.call(this, p), t = document.createElement('template'); t.innerHTML = h0; const P = t.content, q = s => P.querySelector(s), top = q('.top'); if (!top) return h0;
    const fav = top.querySelector('[data-act="favToggle"]'); if (fav) { const on = !!(D.ex[p.id] && D.ex[p.id].fav); fav.className = 'n-ib nx-fav' + (on ? ' on' : ''); fav.removeAttribute('style'); fav.setAttribute('aria-pressed', String(on)); fav.innerHTML = ic('heart', 24, 2); }
    const sub = top.querySelector('.sub'); if (sub) sub.textContent = sub.textContent.replace('★ ', '');
    const tabs = q('.ex-tabs'); if (tabs && window.Moves166) { const c = window.Moves166.tempo(p.id); if (c) tabs.insertAdjacentHTML('beforebegin', c); }
    const tm = q('.tm-card');
    if (tm) {
      const figs = tm.querySelector('#tmFigs'), parts = tm.querySelector('.gd-parts'), rows = parts ? [...parts.querySelectorAll(':scope > *')].filter(r => r.querySelector('button[data-region]')) : [];
      const of = r => (r ? names([...r.querySelectorAll('button[data-region]')].map(b => b.textContent)) : []), main = of(rows[0]), also = of(rows[1]);
      if (figs && parts && main.length) {
        const btns = [...parts.querySelectorAll('button[data-region]')], tap = parts.querySelector('.gd-tap'), first = new Set(rows[0] ? [...rows[0].querySelectorAll('button')] : []);
        btns.forEach(b => { b.classList.add('chip'); b.classList.add(first.has(b) ? 'nx-m1' : 'nx-m2'); });
        const chips = `<div class="tm-names gd-parts nx-parts"><div class="nx-chips" role="group" aria-label="Light up one muscle">${btns.map(b => b.outerHTML).join('')}</div>${tap ? tap.outerHTML : ''}</div>`;
        tm.classList.add('nx-tm'); tm.innerHTML = `<div class="nx-tmr">${figs.outerHTML}<div class="grow"><h3>Target muscles</h3><div class="nx-leg"><i class="d1"></i><span>Main: ${esc(main.join(', '))}</span></div>${also.length ? `<div class="nx-leg"><i class="d2"></i><span>Also: ${esc(also.join(', '))}</span></div>` : ''}</div></div>${chips}`;
      }
    }
    // the steps before the tip and the mistake, so the page reads in the order it is done
    const hint = q('.gd-hint, .tipcard'), steps = q('ol.steps'), sc = steps && steps.closest('.card'); if (hint && sc) sc.after(hint);
    const go = q('.ex-do'); if (go) { const a = go.querySelector('[data-act="addToDay"]'), s = go.querySelector('[data-act="exStartNow"]'); if (a) a.innerHTML = ic('plus', 20, 2.2) + '<span>Add to a day</span>'; if (s) { const w = s.textContent.replace(/^[^\p{L}]+/u, '').trim(); s.innerHTML = ic(D.active ? 'plus' : 'play', 20, D.active ? 2.2 : 1.6) + `<span>${esc(w)}</span>`; } }
    const vid = q('[data-act="video"]'); if (vid) vid.innerHTML = ic('play', 20, 1.6) + `<span>${esc(vid.textContent.replace(/^[^\p{L}]+/u, '').trim())}</span>`;
    const box = document.createElement('div'); box.appendChild(P); return box.innerHTML;
  };
})();
