/* GymDay 1.80 · The page after a workout (after180.js, after180.css; its pieces are anim166.js's).
   · Its totals can be tapped and typed: the time; for a run or a ride also the distance, the heart rate and
     the calories; the sets and what was lifted open the workout to change. Afterwards it is back on this page, with everything worked out again. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, V = window.Anim166; if (!A || !S || !V || !V.finish || window.__after180 === false) return;
  const { ACT } = A, D = S.data, find = id => D.sessions.find(x => String(x.id) === String(id));

  ACT.fnTot = el => {
    const s = find(el.dataset.id), k = el.dataset.k, C = window.Cardio178; if (!s) return; const back = () => { if (D.sessions.includes(s) && A.top().name === 'history') A.summary(s); };
    if (k === 'run' && C && C.change && C.change(s, back)) return;
    if (k === 'time' && ACT.afOpen) { ACT.afOpen({ dataset: { id: String(s.id) }, then: back }); return; }
    A.closeSheet(); ACT.editSession({ dataset: { id: s.id } });
  };

  // ---------------------------------------------------------------- Finish: every set is ticked, so there is nothing to ask. Saved; the page after it has the way back
  const U = () => window.Undo179, ticked = a => { const L = a.items.filter(x => !x.skipped && S.getEx(x.ex)); return L.length > 0 && L.every(x => x.sets.length && x.sets.every(s => s.done)); };
  let last = null; const fin0 = ACT.finish;
  ACT.finish = function (el) {
    // asked as before: logged after training (its real time), a long break with nothing ticked (is it gym time?), and while that question is on the screen
    const a = D.active, X = window.After175, G = window.More177, up = document.querySelector('#sheet:not(.hidden) [data-act="saveSession"]'); if (!a || A.inEdit() || !U() || up || !ticked(a) || (X && X.looks && X.looks(a, S.liveMs(a))) || (G && G.gap && G.gap(a))) return fin0.apply(this, arguments);
    const was = U().shot(); A.saveSession(); last = { id: a.id, at: Date.now(), log: U().diff(was, U().shot()) }; const h = document.getElementById('finHero'); if (h && !document.querySelector('.fn8-b')) h.insertAdjacentHTML('afterend', backRow(a)); return undefined;
  };
  const canBack = s => !!last && !!s && last.id === s.id && Date.now() - last.at < 15 * 60000 && !D.active;
  const backRow = s => (canBack(s) ? '<button type="button" class="n-link fn8-b" data-act="fnBack"><span>Not finished yet? Go back to it</span></button>' : '');
  ACT.fnBack = () => {
    if (!last || D.active) return; const l = last, i = D.sessions.findIndex(x => x.id === l.id), k = 'sessions/' + l.id; last = null;
    // the saved copy goes, whatever was answered or typed on this page since (a changed one would be left alone, and the workout would be there twice)
    if (i >= 0) { if (S.bin && S.bin.not && S.preOf) S.bin.not(S.preOf('sessions') + l.id); D.sessions.splice(i, 1); } const log = new Map(l.log); log.delete(k); U().put(log);
    if (!D.active) return; A.closeSheet(); A.reset('days'); A.go('session');
  };

  window.After180 = { backRow, canBack };
})();
