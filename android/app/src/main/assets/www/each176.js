/* GymDay 1.76 · every workout keeps its real-life thing (each176.js; its styles are in usual175.css).
   Until now what a workout's weight comes to (a small car, two tigers) was said once, after Finish.
   Now it stays with the workout:
   · on its page, under the numbers: the picture, "You lifted a small car", the exact weight and what the thing weighs. A tap opens
     "Lifted so far", where the sources are;
   · in the list of workouts (Progress, All workouts, a search): one small line with its picture;
   · older workouts get theirs once, the oldest first, so each one knows the fifteen before it and the same thing does not come twice
     in a row. A workout that was edited until its thing no longer fits gets a new one (lifted171.js: of).
   The card after Finish, the picture to share, clubs and the evening line are as they were. It goes with the switch of 1.71
   (Real-life comparisons). window.__each176 = false, before the page loads: as in 1.75. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, L = window.Lifted171, N = window.N166; if (!A || !S || !L || !N || window.__each176 === false) return;
  const { VIEWS, esc } = A, D = S.data, ic = N.ic || (() => ''), on = () => L.on();
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1), words = c => `${c.short ? 'almost ' : ''}${L.things(c)}`;
  // every workout heavy enough has its thing kept with it. Counted again only when something was saved since
  let memo = '';
  function fill() {
    if (!on()) return 0; const z = D.sessions[0], k = [D.sessions.length, z && z.id, z && z.end, A.unit(), A.repsOn(), S.rev ? S.rev() : 0].join('|'); if (k === memo) return 0; let ch = 0;
    for (let i = D.sessions.length - 1; i >= 0; i--) { const s = D.sessions[i], c = L.of(s); if (c ? s.lk !== c.k : !!s.lk) { if (c) s.lk = c.k; else delete s.lk; ch++; } }
    if (ch) S.save(true); memo = [D.sessions.length, z && z.id, z && z.end, A.unit(), A.repsOn(), S.rev ? S.rev() : 0].join('|'); return ch;
  }
  const of = s => { if (!s || !on()) return null; fill(); return L.of(s); };
  /** One small line for a row in the list of workouts: its picture and "Lifted a small car". '' when there is nothing to say. */
  function row(s) { const c = of(s); return c ? `<div class="ea6-row">${L.pic(c.k)}<span>Lifted ${esc(words(c))}</span></div>` : ''; }
  /** The card on a workout's page. */
  function card(s) {
    const c = of(s); if (!c) return ''; const w = L.sum(s), T = L.T[c.k];
    return `<button type="button" class="card ea6" id="ea6" data-act="liftedOpen">${L.pic(c.k)}<span class="grow"><b>${esc(L.title(c))}</b><span>${esc(L.num(w.v))}${w.once ? ', each set’s weight counted once' : ''}. ${esc(T[3](L.wt(T[0])))}</span></span>${ic('chevR', 20, 2)}</button>`;
  }
  if (VIEWS.sessionDetail) { const d0 = VIEWS.sessionDetail.html;
    VIEWS.sessionDetail.html = function (p) {
      let h = d0.call(this, p); const s = D.sessions.find(x => x.id === (p && p.id)); if (!s || !on()) return h;
      const k = h.indexOf('<div class="card n-stats pg-sum">'), z = k < 0 ? -1 : h.indexOf('</div></div>', k); if (z < 0) return h;
      const c = card(s); return c ? h.slice(0, z + 12) + c + h.slice(z + 12) : h;
    }; }
  // 1.78 (23): the older workouts get theirs once the phone is quiet, not before the first screen; a page that shows one asks by itself (of). What was
  // looked through is remembered on this phone, so the next opening has nothing to do
  const M = S.meta || {}, mark = () => { const z = D.sessions[0]; return [D.sessions.length, z && z.id, z && z.end, A.unit(), A.repsOn()].join('|'); };
  window.Fast.quiet(() => { try { if (!on() || M.lk8 === mark()) return; fill(); M.lk8 = mark(); if (S.saveMeta) S.saveMeta(); } catch (e) { setTimeout(() => { throw e; }, 0); } }, 2500);
  window.Each176 = { on, fill, of, row, card, cap };
})();
