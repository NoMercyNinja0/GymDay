/* GymDay 1.62 (11): swipe a row left for quick actions.
   One touch handler for the whole app; every list registers itself:
     Swipe.add({ row: '<css selector>', actions(rowEl) -> [{ id, label, icon, danger, full, run(rowEl) }] })
   `actions` gives at most 2; the MAIN one is the LAST (it sits at the far right). `full: true` on the main one means a long swipe
   (past 60% of the row) runs it at once; only for actions that have an Undo. Everything a swipe offers is also reachable by tapping
   the row (its own sheet): a swipe is only a quicker way.
   Who owns a touch: see the design spec, section 4.1. In short: a swipe starts only after the finger has moved 10 px to the left and
   1.5 times as far sideways as up or down, never after a hold (the finger still for 420 ms: that is a drag), never near the screen
   edges, never in the day swipe (#diDay), the bottom bar, sideways scrollers, a focused input, select mode or while something is
   being dragged. The laptop copy has no swipe (touch only). */
(function () {
  'use strict';
  const A = window.App, S = window.Store;
  if (!A || !S) return;
  const REG = [];
  const W = 72, SLOP = 10, RATIO = 1.5, EDGE = 28, HOLD = 420, HSLOP = 6, FULL = 0.6, OPEN_AT = 36;
  const calm = () => window.__calm === false || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const buzz = ms => { try { if (S.isAndroid && window.Android && window.Android.vibrate) window.Android.vibrate(ms); } catch (e) { } };
  const ICON = {
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
    again: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>',
    stop: '<circle cx="12" cy="12" r="8"/><path d="M8 8l8 8"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
  };
  const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ICON.x}</svg>`;

  // ---- the lists that have swipes get touch-action: pan-y, so the page still scrolls up and down and the sideways moves reach us
  const style = document.createElement('style');
  document.head.appendChild(style);
  function add(r) { if (!r || !r.row || typeof r.actions !== 'function') return; REG.push(r); style.textContent = REG.map(x => `${x.row} { touch-action: pan-y; }`).join('\n'); }

  let T = null;           // the touch being followed: { id, x0, y0, row, reg, on, held, moved, xs, base, off, ... }
  let OPEN = null;        // the row that is open: { row, box, acts, reg, off, sy }
  let swallow = 0;        // a click this soon after a swipe is not a tap
  let peeking = false;

  const bodyBusy = () => { const b = document.body; return !!(b.dataset.hold || b.classList.contains('kc-dragging') || b.classList.contains('sx-dragging') || b.classList.contains('sel-mode')); };
  function rowAt(t) {
    if (!t || !t.closest) return null;
    for (const reg of REG) { let row = null; try { row = t.closest(reg.row); } catch (e) { } if (row) return { row, reg }; }
    return null;
  }
  // a sideways scroller anywhere above the touch (chips, carousels, the pinned supplements): its own sideways moves win
  function sideways(el) {
    for (let n = el; n && n.nodeType === 1 && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && n.scrollWidth > n.clientWidth + 1 && n.id !== 'chatList' && !/(^|\s)(chat-list|cm-list)(\s|$)/.test(n.className || '')) return true;
    }
    return false;
  }
  const BLOCK = '#diDay, #nav, .grip, .sx-grip, .kc-selrow, [data-noswipe], canvas, .bz, .chips, .no-swipe, .swa162';

  function onStart(e) {
    if (peeking) return;
    if (e.touches.length !== 1) { cancel(); return; }
    const t = e.touches[0], hit = rowAt(e.target);
    if (OPEN && (!hit || hit.row !== OPEN.row)) close(OPEN);          // a touch anywhere else closes the open row
    cancel();
    if (!hit) return;
    const x = t.clientX;
    if (bodyBusy() || x < EDGE || x > window.innerWidth - EDGE) return;
    if (e.target.closest && e.target.closest(BLOCK)) return;          // (also: a tap on an open row's action is a tap)
    const ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && (ae === e.target || ae.contains(e.target))) return;       // a focused input is for typing
    if (sideways(e.target)) return;
    T = { id: t.identifier, x0: x, y0: t.clientY, row: hit.row, reg: hit.reg, on: false, held: false, moved: false, xs: 0, base: 0, off: 0, last: null, prev: null };
    T.tm = setTimeout(() => { if (T && !T.moved && !T.on) T.held = true; }, HOLD);          // the finger still for 420 ms: a hold, which is a drag's start, not a swipe's
    hit.row.addEventListener('touchmove', onMove, { passive: false });
    hit.row.addEventListener('touchend', onEnd, { passive: true });
    hit.row.addEventListener('touchcancel', onCancel, { passive: true });
  }
  function unhook(row) { if (!row) return; row.removeEventListener('touchmove', onMove); row.removeEventListener('touchend', onEnd); row.removeEventListener('touchcancel', onCancel); }
  function cancel() { if (!T) return; clearTimeout(T.tm); unhook(T.row); const tt = T; T = null; if (tt.on) { delete document.body.dataset.swiping; abort(tt); } }
  function abort(tt) { const keep = !!(OPEN && OPEN.row === tt.row); settle(tt.row, tt.box, keep ? OPEN.off : 0, keep, tt.pos); }
  const onCancel = () => cancel();

  function mkBox(row, acts) {
    const box = document.createElement('div'); box.className = 'swa162';
    box.innerHTML = acts.map((a, i) => `<button type="button" class="swb162${a.danger ? ' danger' : ''}${i === acts.length - 1 ? ' main' : ''}" data-i="${i}" aria-label="${A.esc(a.label)}"><span class="swi162">${svg(a.icon)}</span><span class="swl162">${A.esc(a.label)}</span></button>`).join('');
    row.appendChild(box);
    // the row slides left under its card's edge (the card clips it), and the tiles reach to the card's right edge, not to the row's
    const par = row.parentElement;
    if (par) { par.classList.add('swp162'); const pr = par.getBoundingClientRect(), rr = row.getBoundingClientRect(); box.style.setProperty('--swx', Math.max(0, Math.round(pr.right - (parseFloat(getComputedStyle(par).borderRightWidth) || 0) - rr.right)) + 'px'); }
    return box;
  }
  const unpar = par => { if (par && par.classList && !(OPEN && OPEN.row && OPEN.row.parentElement === par)) par.classList.remove('swp162'); };
  function begin(tt) {
    let acts; try { acts = tt.reg.actions(tt.row) || []; } catch (e) { acts = []; }
    acts = acts.slice(0, 2); if (!acts.length) return false;
    if (OPEN && OPEN.row !== tt.row) close(OPEN, true);
    const row = tt.row;
    if (OPEN && OPEN.row === row) { tt.box = OPEN.box; tt.acts = OPEN.acts; tt.base = OPEN.off; tt.pos = OPEN.pos; }
    else { tt.box = mkBox(row, acts); tt.acts = acts; tt.base = 0; }
    tt.total = W * tt.acts.length; tt.rw = row.getBoundingClientRect().width || window.innerWidth;
    tt.full = !!tt.acts[tt.acts.length - 1].full;
    if (getComputedStyle(row).position === 'static') { row.style.position = 'relative'; tt.pos = true; }
    row.classList.add('swr162', 'swd162'); row.classList.remove('swt162');
    document.body.dataset.swiping = '1'; tt.on = true;
    return true;
  }
  function paint(row, box, off) { row.style.transform = off ? `translateX(${-off}px)` : ''; if (box) box.style.setProperty('--swd', off + 'px'); }
  function drag(tt, x) {
    let off = Math.max(0, tt.base + (tt.xs - x));
    const cap = tt.full ? tt.rw : tt.total + 24;
    if (off > tt.total) off = tt.total + (off - tt.total) * (tt.full ? 1 : 0.3);
    off = Math.min(off, cap);
    tt.off = off; paint(tt.row, tt.box, off);
    const past = !!tt.full && off > tt.rw * FULL;
    if (past !== !!tt.past) { tt.past = past; tt.box.classList.toggle('run', past); if (past) buzz(10); }
  }
  function onMove(e) {
    if (!T) return;
    if (!T.row.isConnected) { cancel(); return; }          // the page was drawn again under the finger (a sync, the food list loading): leave it
    const t = Array.from(e.touches).find(x => x.identifier === T.id); if (!t) return;
    const dx = t.clientX - T.x0, dy = t.clientY - T.y0, ax = Math.abs(dx), ay = Math.abs(dy);
    if (!T.on) {
      if (bodyBusy()) { cancel(); return; }
      if ((ax > HSLOP || ay > HSLOP) && !T.moved) { T.moved = true; clearTimeout(T.tm); if (T.held) { cancel(); return; } }
      if (ay > SLOP && ay * RATIO >= ax) { cancel(); return; }             // mostly up or down: the page scrolls
      const left = -dx >= SLOP && ax > RATIO * ay, right = !!(OPEN && OPEN.row === T.row) && dx >= SLOP && ax > RATIO * ay;
      if (!left && !right) return;
      if (!begin(T)) { cancel(); return; }
      T.xs = t.clientX;
    }
    if (e.cancelable) e.preventDefault();          // once a swipe has begun the page does not scroll
    T.prev = T.last; T.last = { x: t.clientX, t: Date.now() };
    drag(T, t.clientX);
  }
  function onEnd() {
    const tt = T; if (!tt) return; clearTimeout(tt.tm); unhook(tt.row); T = null;
    if (!tt.on) return;
    delete document.body.dataset.swiping;
    if (!tt.row.isConnected) return;
    swallow = Date.now() + 400;                     // lifting the finger after a swipe is not a tap
    const v = tt.prev && tt.last && tt.last.t > tt.prev.t ? (tt.last.x - tt.prev.x) / (tt.last.t - tt.prev.t) : 0;         // px per ms, negative = to the left
    const off = tt.off;
    if (tt.full && off > tt.rw * FULL) { runMain(tt); return; }
    if (off > OPEN_AT || (v < -0.6 && off > 12)) { settle(tt.row, tt.box, tt.total, true, tt.pos); OPEN = { row: tt.row, box: tt.box, acts: tt.acts, reg: tt.reg, off: tt.total, sy: window.scrollY, pos: tt.pos }; }
    else { settle(tt.row, tt.box, 0, false, tt.pos); if (OPEN && OPEN.row === tt.row) OPEN = null; }
  }
  function settle(row, box, off, keep, pos) {
    const fin = () => {
      row.classList.remove('swt162', 'swd162');
      if (!keep) { if (box && box.parentNode) box.remove(); row.style.transform = ''; row.classList.remove('swr162'); if (pos) row.style.position = ''; unpar(row.parentElement); }
    };
    row.classList.remove('swd162');
    if (calm()) { paint(row, box, off); fin(); return; }
    row.classList.add('swt162'); paint(row, box, off); setTimeout(fin, 260);
  }
  function close(o, instant) {
    if (!o) return; if (o === OPEN) OPEN = null;
    if (!o.row.isConnected) return;
    if (instant) { o.row.classList.remove('swt162', 'swd162', 'swr162'); o.row.style.transform = ''; if (o.pos) o.row.style.position = ''; if (o.box && o.box.parentNode) o.box.remove(); unpar(o.row.parentElement); return; }
    settle(o.row, o.box, 0, false, o.pos);
  }
  function runMain(tt) {
    const a = tt.acts[tt.acts.length - 1], row = tt.row;
    const go = () => {
      if (OPEN && OPEN.row === row) OPEN = null;
      try { a.run(row); } catch (e) { }
      if (row.isConnected) settle(row, tt.box, 0, false, tt.pos);          // the action did not redraw the list (a sheet opened, say): the row comes back
    };
    if (calm()) { go(); return; }
    row.classList.remove('swd162'); row.classList.add('swt162'); paint(row, tt.box, tt.rw); setTimeout(go, 200);
  }

  // ---- taps: an action runs; a tap on the open row's body only closes it; the click that ends a swipe is thrown away
  document.addEventListener('click', e => {
    const tgt = e.target; if (!tgt || !tgt.closest) return;
    const b = tgt.closest('.swb162');
    if (b) {
      e.preventDefault(); e.stopPropagation();
      const o = OPEN && OPEN.row.contains(b) ? OPEN : null; if (!o) return;
      const a = o.acts[+b.dataset.i]; OPEN = null;
      try { if (a) a.run(o.row); } catch (err) { }
      if (o.row.isConnected) settle(o.row, o.box, 0, false, o.pos);
      return;
    }
    if (OPEN && OPEN.row.contains(tgt)) { e.preventDefault(); e.stopPropagation(); close(OPEN); return; }
    if (Date.now() < swallow && rowAt(tgt)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  // an open row closes on a scroll of more than 8 px, when a sheet opens, and when its page is drawn again
  window.addEventListener('scroll', () => { if (OPEN && Math.abs(window.scrollY - OPEN.sy) > 8) close(OPEN); }, { passive: true });
  const sh = document.getElementById('sheet');
  if (sh && window.MutationObserver) new MutationObserver(() => { if (OPEN && !sh.classList.contains('hidden') && !OPEN.row.closest('#sheet')) close(OPEN, true); }).observe(sh, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('touchstart', onStart, { passive: true });
  const after0 = A.afterRender;
  A.afterRender = name => { if (after0) after0(name); if (OPEN && !OPEN.row.isConnected) OPEN = null; if (!OPEN) document.querySelectorAll('.swp162').forEach(x => x.classList.remove('swp162')); setTimeout(hint, 1300); };

  // ---- the first time: the first row peeks 44 px and comes back (Reduce motion: a line of text instead). Once per install.
  function hint() {
    const m = S.meta || {};
    if (window.__tips === false || (navigator.webdriver && window.__swipeHint !== true) || ((m.tips || {}).swipe && !(window.Small179 && !window.Small179.told('swipe'))) || peeking || OPEN || T) return;          // (a test page only sees it when asked: window.__swipeHint)
    if (document.visibilityState === 'hidden' || (document.getElementById('sheet') && !document.getElementById('sheet').classList.contains('hidden')) || bodyBusy()) return;
    const view = document.getElementById('view'); if (!view) return;
    let found = null;
    for (const reg of REG) {
      for (const row of view.querySelectorAll(reg.row)) {
        const r = row.getBoundingClientRect();
        if (r.width < 120 || r.bottom < 60 || r.top > window.innerHeight - 90) continue;
        let acts = []; try { acts = reg.actions(row) || []; } catch (e) { }
        if (acts.length) { found = { row, acts: acts.slice(0, 2) }; break; }
      }
      if (found) break;
    }
    if (!found) return;
    m.tips = Object.assign({}, m.tips, { swipe: 1 }); if (S.saveMeta) S.saveMeta();
    if (calm() && !(window.Small179 && !window.Small179.told('swipe'))) { window.toast('Swipe a row left for quick actions'); return; }
    peeking = true; const { row, acts } = found, box = mkBox(row, acts);
    let pos = false; if (getComputedStyle(row).position === 'static') { row.style.position = 'relative'; pos = true; }
    row.classList.add('swr162', 'swt162'); row.style.pointerEvents = 'none';
    const back9 = () => { row.style.pointerEvents = ''; if (box.parentNode) box.remove(); row.classList.remove('swr162', 'swt162'); row.style.transform = ''; if (pos) row.style.position = ''; unpar(row.parentElement); peeking = false; };
    if (window.Small179 && window.Small179.firstSwipe(row, acts, o => { paint(row, box, o); if (!o && !window.Small179.showing()) setTimeout(back9, 320); })) return;          // 1.79 (5): a moving hand does it, with the words under it
    requestAnimationFrame(() => { paint(row, box, 44); setTimeout(() => { paint(row, box, 0); setTimeout(() => { row.style.pointerEvents = ''; if (box.parentNode) box.remove(); row.classList.remove('swr162', 'swt162'); row.style.transform = ''; if (pos) row.style.position = ''; unpar(row.parentElement); peeking = false; }, 300); }, 750); });
  }

  // =====================================================================================================================================
  // the lists (section 4.3 of the design spec). Each action is the one the row already has in its own sheet, with its own Undo.
  // =====================================================================================================================================
  const ACT = A.ACT, esc = A.esc;
  const textOf = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  async function copyText(t) {
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { }
    if (!ok) { try { const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e) { } }
    window.toast(ok ? 'Copied' : "Couldn't copy that");
  }
  const food = () => window.Food;

  // 1. food rows: Copy to… | Delete
  add({
    row: '#kcFood .kc-meal .list-item[data-act="kcInfo"]',
    actions: row => { const id = row.dataset.id, F = food(); if (!id || !F || !F.swipeDel) return []; return [{ id: 'copy', label: 'Copy to…', icon: 'copy', run: r => F.swipeCopy(r.dataset.id) }, { id: 'del', label: 'Delete', icon: 'trash', danger: true, full: true, run: r => F.swipeDel(r.dataset.id) }]; },
  });
  // 2. sets in a workout: Copy | Delete (a set can be deleted unless it is the only one; Copy is the "copy these numbers to the other sets" of the row)
  add({
    row: '#view .sx .sets .set-row:not(.cur)',          // (1.66: the set in hand is a panel, not a row: its sheet removes it)
    actions: row => {
      const n = row.querySelector('button.n[data-si]'); if (!n) return [];
      const si = n.dataset.si, ri = n.dataset.ri, cs = A.curSession && A.curSession(), it = cs && cs.items[+si], src = it && it.sets[+ri]; if (!src) return [];
      const kind = x => (x && (x.kind === 'w' || x.kind === 'd') ? x.kind : '');
      const has = v => v != null && v !== '';
      const out = [];
      if ((has(src.w) || has(src.r)) && it.sets.some((x, r) => r !== +ri && !x.done && kind(x) === kind(src))) out.push({ id: 'copy', label: 'Copy', icon: 'copy', run: () => ACT.setsAll({ dataset: { i: si, ri } }) });
      if (it.sets.length > 1) out.push({ id: 'del', label: 'Delete', icon: 'trash', danger: true, full: true, run: () => ACT.setDelAt({ dataset: { si, ri } }) });
      return out;
    },
  });
  // 3. the exercises of a day (the day's page): Remove
  add({
    row: '#dayList .day-row',
    actions: row => { const b = row.querySelector('[data-act="dayRemove"],[data-act="pgExMenu"]'); if (!b) return []; return [{ id: 'rm', label: 'Remove', icon: 'x', danger: true, full: true, run: () => ACT.dayRemove({ dataset: { id: b.dataset.id, i: b.dataset.i } }) }]; },
  });
  // 4. History: Again (when the day is still there) | Delete
  add({
    row: '#view .hist-item[data-act="openSession"]',
    actions: row => {
      const id = row.dataset.id, s = (S.data.sessions || []).find(x => x.id === id); if (!s) return [];
      const out = [], d = s.dayId && S.getDay && S.getDay(s.dayId);
      if (d) out.push({ id: 'again', label: 'Again', icon: 'again', run: () => ACT.startDay({ dataset: { id: d.id } }) });
      out.push({ id: 'del', label: 'Delete', icon: 'trash', danger: true, full: true, run: () => ACT.sessionDelQuick({ dataset: { id } }) });
      return out;
    },
  });
  // 5. supplements (My supplements): Edit | Remove
  add({
    row: '#view .list-item[data-act="spEdit"]',
    actions: row => { const id = row.dataset.id; if (!id) return []; return [{ id: 'edit', label: 'Edit', icon: 'edit', run: () => ACT.spEdit({ dataset: { id } }) }, { id: 'rm', label: 'Remove', icon: 'x', danger: true, full: true, run: () => ACT.spSwipeDel({ dataset: { id } }) }]; },
  });
  // 6. weigh-ins: Delete
  add({
    row: '#view .wi162',
    actions: row => { const b = row.querySelector('[data-act="bodyDel"]'); if (!b) return []; return [{ id: 'del', label: 'Delete', icon: 'trash', danger: true, full: true, run: () => ACT.bodyDel({ dataset: { id: b.dataset.id } }) }]; },
  });
  // 7. measurements: Delete
  add({
    row: '#view .ms162',
    actions: row => { const b = row.querySelector('[data-act="measDel"]'); if (!b) return []; return [{ id: 'del', label: 'Delete', icon: 'trash', danger: true, full: true, run: () => ACT.measDel({ dataset: { id: b.dataset.id } }) }]; },
  });
  // 8. your own chat messages: Copy | Delete (the server is told when the Undo ends)
  add({
    row: '#chatList .msg.me:not(.pending)',
    actions: row => {
      const b = row.querySelector('[data-act="chatDel"]'), t = row.querySelector('.txt'); if (!b) return [];
      return [{ id: 'copy', label: 'Copy', icon: 'copy', run: () => copyText(textOf(t && t.textContent)) }, { id: 'del', label: 'Delete', icon: 'trash', danger: true, full: true, run: () => ACT.chatDel({ dataset: { id: b.dataset.id, m: b.dataset.m } }) }];
    },
  });
  // 9. your own comments (on a club mate's workout, or on a posted meal): Copy | Delete
  add({
    row: '#cmList .cm:not(.pending), #cfCmList .cm:not(.pending)',
    actions: row => {
      const w = row.querySelector('[data-act="commentDel"]'), m = row.querySelector('[data-act="cfCmDel"]'), b = w || m, t = row.querySelector('.cm-b'); if (!b) return [];
      return [{ id: 'copy', label: 'Copy', icon: 'copy', run: () => copyText(textOf(t && t.textContent)) }, { id: 'del', label: 'Delete', icon: 'trash', danger: true, full: true, run: () => ACT[w ? 'commentDel' : 'cfCmDel']({ dataset: { c: b.dataset.c } }) }];
    },
  });
  // 10. links you have shared (the sheet): Copy link | Stop (the server is told when the Undo ends)
  add({
    row: '#sheet .sl162',
    actions: row => {
      const b = row.querySelector('[data-act="sdStop"]'); if (!b) return []; const C = window.Cloud;
      return [{ id: 'copy', label: 'Copy link', icon: 'copy', run: () => { try { copyText(C.daysLink(b.dataset.code)); } catch (e) { window.toast("Couldn't copy that"); } } }, { id: 'stop', label: 'Stop', icon: 'stop', danger: true, full: true, run: () => ACT.sdStop(b) }];
    },
  });

  window.Swipe = { add, W, close: () => { if (OPEN) close(OPEN); }, isOpen: () => !!OPEN, rows: () => REG.length, hint };
})();
