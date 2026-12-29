/* GymDay 1.78 · tablets, foldables and a phone on its side (wide178.js, with wide178.css).
   From 700 px on, the pages that are a list of cards stand in two columns: what is read top to bottom on a phone is read down the left side, then down the right one. The cards are put into two
   real columns after the page is drawn (the styles' own columns report wrong places for what is inside them in Safari, and dragging, graphs and "Where is it" go by those places).
   The page's name stands on body, so that the styles know which page it is. The workout page needs none of this: it is a grid (wide178.css). window.__wide178 = false: one column everywhere, as before. */
(function () {
  'use strict';
  const A = window.App; if (!A) return;
  const a0 = A.afterRender, mq = window.matchMedia ? window.matchMedia('(min-width: 700px)') : null, view = () => document.getElementById('view');
  // where the right side starts on each page (null: where both sides come out about as long), and what stays over both
  const PAGES = { days: null, workouts: '.n-btns', history: '.np-sh', calories: '#kcFood', muscles: null, sessionDetail: null, exercise: '.ex-tabs', settings: null, insights: null };
  const BOX = { settings: '#view > .set-page', insights: '#g7 .g7-cards' }, HEAD = '.top, .tip, .n-seg, .nf-day, .wr-nav';
  let pg = '', busy = false;
  // moved, not made again. Newer phones can move a part of the page without it losing its state (moveBefore); the others go through keep()
  const mv = (box, e, before) => { if (box.moveBefore) try { box.moveBefore(e, before); return; } catch (x) { } box.insertBefore(e, before); };
  // a box that is typed in stays the one typed in: the keyboard doesn't go away when the phone is turned
  function keep(f) {
    const a = document.activeElement, v = view(), mine = a && a !== document.body && v && v.contains(a); let s = null;
    if (mine) try { s = [a.selectionStart, a.selectionEnd]; } catch (e) { }
    f();
    if (mine && a.isConnected && document.activeElement !== a) { try { a.focus({ preventScroll: true }); if (s && s[0] != null) a.setSelectionRange(s[0], s[1]); } catch (e) { } }
  }
  function one(w) { const box = w.parentNode; if (!box) return; keep(() => { for (const side of [...w.children]) for (const e of [...side.children]) mv(box, e, w); w.remove(); }); }
  function two(box) {
    const kids = [...box.children]; let i = 0; while (i < kids.length && kids[i].matches(HEAD)) i++;
    const rest = kids.slice(i), n = rest.length; if (n < 2) return false;
    const w = document.createElement('div'), l = document.createElement('div'), r = document.createElement('div'); w.className = 'wd8'; l.className = 'wd8-l'; r.className = 'wd8-r'; w.append(l, r);
    document.body.classList.add('wd8-on'); box.insertBefore(w, rest[0]);
    keep(() => {
      for (const e of rest) mv(l, e, null);
      let k = PAGES[pg] ? rest.findIndex(e => e.matches(PAGES[pg])) : -1;
      if (k < 1) {          // measured at the width they will have: the split that leaves the longer side shortest, never right after a heading
        const y0 = l.getBoundingClientRect().top, ends = []; let y = 0; for (const e of rest) { const q = e.getBoundingClientRect(); if (q.height) y = Math.max(y, q.bottom - y0); ends.push(y); }
        let best = Infinity; for (let j = 1; j < n; j++) { if (rest[j - 1].classList.contains('sec-h') || !ends[j - 1]) continue; const m = Math.max(ends[j - 1], y - ends[j - 1]); if (m <= best) { best = m; k = j; } }
        if (k < 1) k = n;
      }
      for (const e of rest.slice(k)) mv(r, e, null);
    });
    return true;
  }
  function set() {
    if (busy) return; const v = view(); if (!v) return; busy = true;
    try {
      const w = v.querySelector('.wd8'), on = window.__wide178 !== false && mq && mq.matches && pg in PAGES && !v.classList.contains('session-mode') && !v.classList.contains('choose-mode');
      if (!on) { if (w) one(w); document.body.classList.remove('wd8-on'); }
      else if (!w) { const box = BOX[pg] ? document.querySelector(BOX[pg]) : v; if (!box || !two(box)) document.body.classList.remove('wd8-on'); }
    } finally { busy = false; }
  }
  // The sides stand before a page's own work on what was drawn (graphs measure their width then), and once more after it, if that brought another card.
  const count = w => w.children[0].children.length + w.children[1].children.length;
  function draw(name) { pg = name || ''; document.body.dataset.pg = pg; set(); }
  A.afterRender = function (name) {
    draw(name); const v = view(), w = v && v.querySelector('.wd8'), n = w ? count(w) : 0, r = a0 ? a0.apply(this, arguments) : undefined;
    if (w && w.isConnected && PAGES[pg] === null && count(w) !== n) one(w);
    set(); return r;
  };
  for (const n of Object.keys(PAGES)) { const V = A.VIEWS && A.VIEWS[n]; if (!V) continue; const m0 = V.mount; V.mount = function () { draw(n); return m0 ? m0.apply(this, arguments) : undefined; }; }
  // a page that draws itself again without the usual way (the graphs' range, a list that comes later) gets its two sides back before it is seen. Watched on wide screens only: a phone does no work for it
  const mo = window.MutationObserver && view() ? new MutationObserver(() => { if (!busy && mq.matches && pg in PAGES && !view().querySelector('.wd8')) set(); }) : null;
  const turned = () => { set(); if (mo) { mo.disconnect(); if (mq.matches) mo.observe(view(), { childList: true, subtree: true }); } };
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', turned); else if (mq.addListener) mq.addListener(turned); turned(); }
  window.Wide178 = { set };
})();
