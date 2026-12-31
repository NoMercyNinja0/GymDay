/* GymDay – motion and touch: screens that slide in, sheets you can swipe down, swiping between the main tabs,
   a ripple and a light buzz under your finger, bars that grow, and a little confetti for a record or a badge.
   Nothing here changes what the app does; with "reduce motion" switched on in the phone the animations are skipped. */
(function () {
  const A = window.App, S = window.Store;
  const $ = s => document.querySelector(s);
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const buzz = ms => { try { if (S.isAndroid && window.Android.vibrate) window.Android.vibrate(ms); } catch (e) { } };
  const sheetOpen = () => !$('#sheet').classList.contains('hidden');

  // ---------------- screens: forward slides in from the right, back from the left, a tab change rises ----------------
  let lastName = '', lastDepth = 0, clearT = null;
  const after0 = A.afterRender;
  A.afterRender = name => {
    if (after0) after0(name);
    const depth = A.depth(), v = $('#view');
    const kind = name === lastName ? '' : depth > lastDepth ? 'f' : depth < lastDepth ? 'b' : 't';
    lastName = name; lastDepth = depth;
    if (!kind || !v || calm() || (window.Anim166 && window.Anim166.moving())) return;          // 1.66: a page that grows out of its card does not slide in too
    const had = v.classList.contains('vin-f') || v.classList.contains('vin-b') || v.classList.contains('vin-t'); v.classList.remove('vin-f', 'vin-b', 'vin-t'); if (had) void v.offsetWidth; v.classList.add('vin-' + kind);          // (1.78, 26: only a slide that still runs has to be started over)
    clearTimeout(clearT); clearT = setTimeout(() => v.classList.remove('vin-f', 'vin-b', 'vin-t'), 520);
  };

  // ---------------- menus (sheets): pulled down to close; a menu that closes slides away ----------------
  // 1.71.2: the menu itself
  // moves, on a layer of its own, and what dims the page under it is a layer of its own too. While a finger is on the menu only those two
  // layers are moved: nothing is drawn again. (Before, each picture drew the whole menu and blurred the whole screen again, and a menu that was
  // let go was first copied, line by line, and the copy then started from standing still.) Let go, it slides on from where the finger left
  // it, at the finger's speed; the page under it takes touches at once, and is drawn again only after the slide is on its way.
  const sheet = $('#sheet');
  const veil = document.createElement('div'); veil.id = 'veil'; veil.className = 'veil'; veil.setAttribute('aria-hidden', 'true'); sheet.parentNode.insertBefore(veil, sheet);
  let drag = null;
  let off = null;          // the menu that is sliding away: { panel, moves, told: the page knows it is closed, o: how dim the page was, t }
  let hush = null;          // that menu's panel: what it still says (a box that loses the keyboard) is not for the page any more
  let dim0 = { o: 0, t: -1e9 };          // how dim the page was when the last menu was taken away: one that opens in the same moment goes on from there
  const at = y => `translate3d(0, ${Math.round(y * 10) / 10}px, 0)`;
  const EASE = 'cubic-bezier(.2, .8, .2, 1)';
  sheet.addEventListener('touchstart', e => {
    if (drag && e.touches.length > 1) { const d = drag; drag = null; if (d.on) backUp(d); }          // 1.35: a second finger (a pinch on a body map) is never a drag of the menu
    const panel = sheet.querySelector('.panel'); if (!panel || off || e.touches.length !== 1) return;
    const t = e.target;
    if (!panel.contains(t) || panel.scrollTop > 0) return;
    if (t.closest('input, textarea, select, .chat-list, .cm-list, .bz.zoomed, [data-nodrag], .ar-grip, .fv-grip')) return;          // (1.78, 115: a finger on ≡ carries that row; the menu went down with it and closed)      // 1.35: a zoomed body map drags the body
    for (let n = t; n && n !== panel; n = n.parentElement) if (n.scrollTop > 0) return;          // 1.71.2: a list inside the menu that is scrolled down (What's new): a pull scrolls it back, it does not close the menu
    drag = { panel, y: e.touches[0].clientY, x: e.touches[0].clientX, dy: 0, from: 0, on: false, h: 0, last: [[e.timeStamp, e.touches[0].clientY]] };
  }, { passive: true });
  // the menu goes back up where it was
  function backUp(d) {
    d.panel.style.transform = ''; const o = veil.style.opacity; veil.style.opacity = '';
    if (calm() || !d.panel.animate) return;
    const y = Math.max(0, d.dy - d.from); if (y < 1) return;
    d.panel.animate([{ transform: at(y) }, { transform: 'none' }], { duration: 220, easing: EASE }); if (o) veil.animate([{ opacity: +o }, { opacity: 1 }], { duration: 220, easing: EASE });
  }
  sheet.addEventListener('touchmove', e => {
    if (!drag) return;
    if (e.touches.length > 1) { const d = drag; drag = null; if (d.on) backUp(d); return; }
    if (!drag.on && drag.panel.querySelector('.ar-lift, .fv-lift')) { drag = null; return; }          // 1.78 (115): a row that was pressed and held is being carried
    const y = e.touches[0].clientY, dy = y - drag.y, dx = e.touches[0].clientX - drag.x;
    if (!drag.on) {
      if (dy < -6 || Math.abs(dx) > Math.abs(dy) + 6) { drag = null; return; }      // scrolling up or sideways: not ours
      if (dy < 8) return;
      drag.on = true; drag.from = Math.min(dy, 24); drag.h = drag.panel.offsetHeight || 1; drag.panel.style.animation = 'none';          // it starts from where it is, not with a jump
    }
    drag.dy = Math.max(0, dy);
    const L = drag.last, now = e.timeStamp; L.push([now, y]); while (L.length > 2 && now - L[0][0] > 90) L.shift();
    const m = Math.max(0, drag.dy - drag.from); drag.panel.style.transform = at(m); veil.style.opacity = String(Math.round(Math.max(.15, 1 - m / drag.h) * 1000) / 1000);
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  const endDrag = e => {
    if (!drag) return; const d = drag; drag = null; if (!d.on) return;
    // the finger's speed as it leaves (its last 90 ms): a flick closes the menu, a menu held still or pushed back up does not
    const L = d.last, a = L[0], z = L[L.length - 1], still = e.timeStamp - z[0] > 110, v = !still && z[0] > a[0] ? (z[1] - a[1]) / (z[0] - a[0]) : 0;
    if (e.type !== 'touchcancel' && v > -.25 && (d.dy > 110 || (v > .45 && d.dy > 28))) { buzz(6); slideOff(Math.max(0, d.dy - d.from), v); } else backUp(d);
  };
  sheet.addEventListener('touchend', endDrag); sheet.addEventListener('touchcancel', endDrag);

  // a menu was opened (again: it was open already and is drawn again, so it does not rise again): the page under it dims
  function opened(again) {
    settle(); drag = null; sheet.classList.toggle('again', !!again); veil.style.opacity = '';          // (drawn again under a finger: what the finger was on is gone, so the new one simply stands there)
    if (veil.classList.contains('on')) return;
    veil.classList.add('on'); const o = performance.now() - dim0.t < 50 ? dim0.o : 0; if (!calm() && veil.animate && o < .98) veil.animate([{ opacity: o }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
  }
  // A.closeSheet asks for this: true when the menu slides away by itself (it stays in its place until it is gone, then it is emptied)
  function leave(from, v) {
    const panel = sheet.querySelector('.panel');
    if (off && off.panel === panel) { off.told = true; return true; }
    if (calm() || !panel || !panel.animate || document.visibilityState === 'hidden') { veil.classList.remove('on'); veil.style.opacity = ''; return false; }
    const h = panel.offsetHeight, y = from > 0 ? from : drag && drag.on ? Math.max(0, drag.dy - drag.from) : 0, way = Math.max(30, h - y) + 24, ms = Math.round(Math.max(110, Math.min(165, way / Math.max(v || 0, 2.8)))), o = +veil.style.opacity || 1;
    drag = null; hush = panel; const f = document.activeElement; if (f && f !== panel && panel.contains(f)) f.blur();          // the keyboard goes with it
    sheet.classList.add('going'); panel.style.transform = at(y);
    const slide = panel.animate([{ transform: at(y) }, { transform: at(y + way) }], { duration: ms, easing: v > 0 ? 'cubic-bezier(.25, .5, .5, 1)' : 'cubic-bezier(.3, .3, .6, 1)', fill: 'forwards' });
    const fade = veil.animate([{ opacity: o }, { opacity: 0 }], { duration: ms, easing: 'linear', fill: 'forwards' });
    off = { panel, moves: [slide, fade], told: true, o, t: setTimeout(settle, ms + 140) }; slide.onfinish = () => { if (off && off.moves[0] === slide) settle(); };
    return true;
  }
  // the finger let go: first the slide (the phone's graphics chip does it alone), and two pictures later the page is told, which may draw itself again
  function slideOff(from, v) {
    if (!leave(from, v)) { A.closeSheet(); return; }
    const o = off, tell = () => { if (off === o && !o.told) A.closeSheet(); }; o.told = false;
    const go = () => requestAnimationFrame(() => setTimeout(tell, 0)); if (o.moves[0].ready) o.moves[0].ready.then(go, go); else go();
    setTimeout(tell, 90);
  }
  // the menu that was sliding away is gone (or another one takes its place now)
  function settle() {
    const o = off; if (!o) return;
    if (!o.told) { A.closeSheet(); if (off !== o) return; }
    off = null; hush = null; clearTimeout(o.t); sheet.classList.remove('going');
    let p = 1; try { const x = o.moves[1].effect.getComputedTiming().progress; p = x == null ? 1 : x; } catch (x) { /* as if it was over */ } dim0 = { o: o.o * (1 - p), t: performance.now() };
    if (sheet.classList.contains('hidden')) { sheet.innerHTML = ''; veil.classList.remove('on'); }
    veil.style.opacity = ''; o.moves.forEach(m => { try { m.cancel(); } catch (x) { /* already over */ } });
  }
  for (const k of ['change', 'input', 'focusin', 'focusout', 'click', 'keydown']) window.addEventListener(k, e => { if (hush && e.target && e.target.nodeType === 1 && hush.contains(e.target)) e.stopImmediatePropagation(); }, true);
  sheet.addEventListener('click', e => { if (e.target === sheet && !off) slideOff(0, 0); });          // a tap beside the menu closes it

  // 1.35.2: the swipe left / right on a page that changed the main tab is gone (it was easy to set off while scrolling a row
  // sideways, and it went in an old order). Tabs change by tapping the bottom bar, or by sliding a finger along it (below).
  // ---------------- a ripple where you touch, and a light buzz on the main controls ----------------
  const RIP = '.btn, .chip, .nav-btn, .card.tap, .ex-card, .opt, .stat.tap, .bdg';
  document.addEventListener('pointerdown', e => {
    if (calm() || e.button > 0) return;
    const el = e.target.closest && e.target.closest(RIP); if (!el || el.disabled) return;
    const r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2, s = document.createElement('span');
    s.className = 'rip'; s.style.width = s.style.height = d + 'px'; s.style.left = (e.clientX - r.left - d / 2) + 'px'; s.style.top = (e.clientY - r.top - d / 2) + 'px';
    el.appendChild(s); setTimeout(() => s.remove(), 520);
  }, { passive: true });
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.nav-btn, .btn.primary, .chip, .rxpick button, .fab')) buzz(8); }, true);

  // ---------------- confetti when the "Workout saved" sheet shows a record, a reached goal or a new badge ----------------
  function celebrate() {
    if (calm()) return;
    const box = document.createElement('div'); box.className = 'confetti';
    const cols = [K178('#22E3FF'), K178('#3D9BFF'), '#34E3A0', '#FFFFFF', K178('#7CB8FF')];
    for (let i = 0; i < 26; i++) {
      const p = document.createElement('i');
      p.style.left = (8 + Math.random() * 84) + '%'; p.style.background = cols[i % cols.length];
      p.style.animationDelay = (Math.random() * 0.25) + 's'; p.style.animationDuration = (1.1 + Math.random() * 0.7) + 's';
      p.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px'); p.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
      box.appendChild(p);
    }
    document.body.appendChild(box); buzz(20); setTimeout(() => box.remove(), 2200);
  }
  new MutationObserver(() => { const h2 = sheet.querySelector('.panel h2'); if (h2 && !window.Anim166 && /Workout saved/.test(h2.textContent) && sheet.querySelector('.pr') && !sheet.dataset.party) { sheet.dataset.party = '1'; celebrate(); } if (!sheet.querySelector('.panel')) delete sheet.dataset.party; })
    .observe(sheet, { childList: true });

  window.Motion = { celebrate, opened, leave, slideOff, settle, dragging: () => !!(drag && drag.on) };
})();

/* ---------------------------------------------------------------------------------------------------
   v1.7 – the bottom bar's sliding highlight and drag, and small touch details:
   hold − / + to run a weight up or down, tap a number to replace it, Next on the keyboard walks
   weight → reps → next set, a ticked set pops, finishing an exercise glides to the next one,
   "Removed · Undo" for small removals, pull down to refresh where a screen can be refreshed,
   numbers that count up when a screen opens, press and hold a day for its quick actions.
   --------------------------------------------------------------------------------------------------- */
(function () {
  const A = window.App, S = window.Store, D = S.data, ACT = A.ACT;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const buzz = ms => { try { if (S.isAndroid && window.Android.vibrate) window.Android.vibrate(ms); } catch (e) { } };
  const nav = $('#nav');

  // ---------------- bottom bar (1.63: the Pill is the only bar) ----------------
  // The open tab shows its icon and name in a pill that slides and widens to the next tab; the other tabs make room and show only their
  // icons. A finger dragged along the bar carries the pill: it floats over the tabs (they keep one width, so nothing moves under the
  // finger), is as wide as the icon and name of the tab under the finger, and the screen changes as the finger goes. (1.62 also had
  // Lens, Hop and Notch; they are gone.)
  const pill = document.createElement('span'); pill.id = 'navpill'; pill.innerHTML = '<span class="np-ic" aria-hidden="true"></span><span class="np-t" aria-hidden="true"></span>'; nav.insertBefore(pill, nav.firstChild); nav.classList.add('has-pill');
  const npIc = pill.firstChild, npT = pill.lastChild;
  const btns = () => $$('#nav .nav-btn').filter(b => !b.hidden && b.offsetWidth > 0 && getComputedStyle(b).display !== 'none');          // 1.35.2: not a hidden tab (Clubs when signed out)
  let lastX = new Map();
  const ease = 'cubic-bezier(.2, .9, .25, 1)';
  const tabName = q => { const ic = q.querySelector('.nav-ic'), t = ic && ic.nextElementSibling; return t && t.tagName === 'SPAN' ? t.textContent.trim() : ''; };          // (a tap's ripple is a span too, but it comes after the name)
  const fill = q => { const ic = q.querySelector('.nav-ic'); npIc.innerHTML = ic ? ic.innerHTML : ''; npT.textContent = tabName(q); };          // the pill's own copy of a tab's icon and name (shown only while a finger slides)
  // the pill slides and widens to the new tab; the other tabs glide to their new places (they move because the open one is wider),
  // and the new tab's name fades in
  function placePill({ b, instant, x0, w0, x1, w1, at }) {
    const moves = [], anim = !instant && !calm() && !!pill.animate && x0 != null;
    if (anim) at.forEach(([q, now]) => { const was = lastX.get(q); if (was != null && Math.abs(was - now) > 1) moves.push([q, was - now]); });
    lastX = new Map(at);
    pill.style.transition = 'none'; pill.style.opacity = '1'; pill.style.width = w1 + 'px'; pill.style.transform = `translateX(${x1}px)`;
    if (!anim || (Math.abs(x1 - x0) < 1 && Math.abs(w1 - w0) < 1 && !moves.length)) return;
    try {
      if (pill._lens) pill._lens.cancel();
      pill._lens = pill.animate([{ transform: `translateX(${x0}px)`, width: w0 + 'px' }, { transform: `translateX(${x1}px)`, width: w1 + 'px' }], { duration: 320, easing: ease });
      moves.forEach(([q, dx]) => { if (q._flip) q._flip.cancel(); q._flip = q.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 320, easing: ease }); });
      const ic = b.querySelector('.nav-ic'), t = ic && ic.nextElementSibling && ic.nextElementSibling.tagName === 'SPAN' ? ic.nextElementSibling : null;          // the name (a tap's ripple is a span too)
      if (t && Math.abs(x1 - x0) > 1) t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 110, easing: 'ease-out', fill: 'backwards' });
    } catch (e) { }
  }
  // first where everything is, then the pill and the tabs are moved (1.78, 26: with the other helpers that look at a new page)
  const measure = (b, instant) => { if (!b) return null; const w1 = b.offsetWidth, x1 = b.offsetLeft, m = /translateX\((-?[\d.]+)px\)/.exec(pill.style.transform || ''); return { b, instant, x0: m ? parseFloat(m[1]) : null, w0: parseFloat(pill.style.width) || w1, x1, w1, at: btns().map(q => [q, q.offsetLeft]) }; };
  const placeOn = instant => window.Fast.after(() => measure($('#nav .nav-btn.on'), instant), m => { if (m) placePill(m); else pill.style.opacity = '0'; });
  let first = true;
  const after1 = A.afterRender;
  A.afterRender = name => { if (after1) after1(name); if (!nav.classList.contains('dragging')) placeOn(first); first = false; };      // while a finger slides the pill, the finger places it
  window.addEventListener('resize', () => placeOn(true));
  placeOn(true);

  let nd = null;                                   // a drag along the bar
  // the pill under a finger: centred on it, never outside the bar's own inner edges, as wide as the tab it is on needs
  function dragPlace() {
    if (!nd || !nd.on || !nd.to) return;
    const cs = getComputedStyle(nav), padL = parseFloat(cs.paddingLeft) || 0, padR = parseFloat(cs.paddingRight) || 0;
    const w = Math.max(nd.pw.get(nd.to) || 0, pill.getBoundingClientRect().width || 0);          // (while it narrows, its old width still counts, so it never pokes out)
    nd.cx = Math.max(padL + w / 2, Math.min(nav.clientWidth - padR - w / 2, nd.fx));
    pill.style.transform = `translateX(${nd.cx.toFixed(1)}px) translateX(-50%)`;
  }
  pill.addEventListener('transitionend', e => { if (e.propertyName === 'width') dragPlace(); });          // the new width has arrived: the pill's edge may now go closer to the end of the bar
  window.NavBar162 = {
    restyle() { lastX = new Map(); if (pill._lens) { try { pill._lens.cancel(); } catch (e) { } } btns().forEach(q => { if (q._flip) { try { q._flip.cancel(); } catch (e) { } } }); placeOn(true); },
    mode: () => 'pill',
    state: () => ({ dragging: nav.classList.contains('dragging'), to: nd && nd.to ? nd.to.dataset.nav : null, cx: nd ? nd.cx : null }),          // (for the tests)
  };
  nav.addEventListener('touchstart', e => { if (e.touches.length === 1) nd = { x: e.touches[0].clientX, on: false, to: null, fx: 0, cx: 0, pw: null }; }, { passive: true });
  nav.addEventListener('touchmove', e => {
    if (!nd) return; const x = e.touches[0].clientX;
    if (!nd.on) {
      if (Math.abs(x - nd.x) < 12) return;
      nd.on = true; nav.classList.add('dragging');
      if (pill._lens) { try { pill._lens.cancel(); } catch (err) { } }
      lastX = new Map(btns().map(q => [q, q.offsetLeft]));          // the tabs are all one width while a finger drags (anim162.css)
      // how wide the pill is on each tab, measured once through the pill's own rules (its padding, gap, icon and name), the width left to the content
      pill.style.transition = 'none'; pill.style.opacity = '1'; pill.style.width = 'auto';
      const five = document.documentElement.dataset.bar === 'five';          // 1.66: every tab keeps its icon and name, so the highlight is simply as wide as a tab
      nd.pw = new Map(btns().map(q => { if (five) return [q, q.offsetWidth]; fill(q); return [q, pill.getBoundingClientRect().width]; }));
      pill.style.transition = calm() ? 'none' : 'width .16s ease';
    }
    const r = nav.getBoundingClientRect(), list = btns(), w = list[0].offsetWidth;
    nd.fx = x - r.left - nav.clientLeft;          // the finger, in the bar's own coordinates (the pill's left: 0 is the bar's inner edge)
    const b = list.reduce((best, cur) => (Math.abs(cur.offsetLeft + w / 2 - nd.fx) < Math.abs(best.offsetLeft + w / 2 - nd.fx) ? cur : best), list[0]);
    if (b !== nd.to) { nd.to = b; list.forEach(q => q.classList.toggle('aim', q === b)); fill(b); pill.style.width = nd.pw.get(b) + 'px'; switchTo(b); }
    dragPlace();
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  // the screen changes as soon as the finger reaches another tab, not when it lifts; one redraw per frame at most
  let wantTab = null, tabFrame = 0;
  const goNow = () => { tabFrame = 0; const b = wantTab; wantTab = null; if (b && !b.classList.contains('on')) { buzz(6); b.click(); } };
  function switchTo(b) { wantTab = b; if (!tabFrame) tabFrame = requestAnimationFrame(goNow); }
  const navEnd = e => {
    if (!nd) return; const d = nd; nd = null;
    if (tabFrame) { cancelAnimationFrame(tabFrame); goNow(); }      // a quick flick: the last tab it reached
    let x0 = 0, w0 = 0;
    if (d.on) { const pr = pill.getBoundingClientRect(), nr = nav.getBoundingClientRect(); x0 = pr.left - nr.left - nav.clientLeft; w0 = pr.width; }          // where the pill is now (it may still be widening)
    nav.classList.remove('dragging'); btns().forEach(q => q.classList.remove('aim'));
    if (!d.on) return;
    if (e.cancelable) e.preventDefault();          // the drag is not also a tap
    pill.style.transition = 'none'; pill.style.width = w0 + 'px'; pill.style.transform = `translateX(${x0.toFixed(2)}px)`;          // its left edge, so it glides from here onto the open tab
    placeOn();
  };
  nav.addEventListener('touchend', navEnd); nav.addEventListener('touchcancel', navEnd);
  // tapping the tab you are already on, at its first screen, glides back to the top instead of redrawing it
  nav.addEventListener('click', e => {
    const b = e.target.closest('.nav-btn'); if (!b || !b.classList.contains('on') || A.depth() !== 1 || window.scrollY < 40) return;
    e.stopPropagation(); window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
  }, true);

  // ---------------- hold − / + on a weight to keep it moving ----------------
  let hold = null, swallow = false;              // swallow: the tap that ends a hold must not count as one more step
  const stopHold = () => { if (!hold) return; clearTimeout(hold.t); clearInterval(hold.i); if (hold.ran) { swallow = true; setTimeout(() => { swallow = false; }, 350); } hold = null; };
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('.stb[data-act="wStep"], .stb[data-act="rStep"]'); if (!b) return;
    stopHold(); swallow = false;
    const h = { ran: false, t: 0, i: 0 }; hold = h;
    h.t = setTimeout(() => { h.i = setInterval(() => { if (hold !== h || !document.body.contains(b)) return stopHold(); h.ran = true; ACT[b.dataset.act](b); buzz(3); }, 85); }, 420);
  });
  ['pointerup', 'pointercancel', 'touchend', 'touchcancel'].forEach(t => document.addEventListener(t, stopHold));
  window.addEventListener('blur', stopHold);
  document.addEventListener('click', e => { if (swallow && e.target.closest && e.target.closest('.stb')) { swallow = false; e.stopPropagation(); e.preventDefault(); } }, true);

  // ---------------- numbers in a workout: tap to replace, Next walks on ----------------
  document.addEventListener('focusin', e => {
    const el = e.target; if (!el.matches || !el.matches('.set-row input.num, .npick input')) return;
    el.setAttribute('enterkeyhint', 'next');
    setTimeout(() => { if (document.activeElement !== el || (el.readOnly && window.GYMDAY_IOS)) return; try { el.select(); } catch (err) { } }, 0);          // (1.79.1: only while it has the focus: in Safari's engine select() also takes it)
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.target.matches || !e.target.matches('.set-row input.num')) return;
    const all = $$('.sx.open .set-row input.num'), i = all.indexOf(e.target); if (i < 0) return;
    e.preventDefault(); if (all[i + 1]) all[i + 1].focus(); else e.target.blur();
  });

  // ---------------- a ticked set pops; finishing an exercise glides to the next one ----------------
  const wrap = (name, fn) => { const f0 = ACT[name]; if (f0) ACT[name] = function (el) { const r = f0.apply(this, arguments); try { fn(el); } catch (e) { } return r; }; };
  wrap('setDone', el => {
    const b = $(`.set-row .ok[data-si="${el.dataset.si}"][data-ri="${el.dataset.ri}"]`); if (!b || calm()) return;
    if (b.closest('.set-row').classList.contains('done')) { b.classList.add('pop'); buzz(12); setTimeout(() => b.classList.remove('pop'), 400); }
  });
  wrap('sxDone', () => {
    const next = $$('#view .sx').find(x => !x.classList.contains('done') && !x.classList.contains('skipped')); if (!next) return;
    setTimeout(() => next.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }), 60);
  });

  // ---------------- messages: "Removed · Undo", "Try again", and plain ones; they stack (1.62, 20) ----------------
  // The newest message shows in #toast. When another one arrives while it is still there, the one showing moves into a small pile
  // beside it (#toastStack162: above it, or below when the message sits at the top), keeping its own buttons and its own timer, so
  // an Undo is not lost to the next message. Three show at most; the oldest leaves when a fourth comes, and when the newest goes
  // the one before it comes back to the front for what it had left. `end(why)` is what a message does when it goes ('undo' when
  // Undo was tapped, 'button', 'time', 'pushed' or 'hide'), so a delete that waits for its Undo (5) can be sent to the server when
  // the time runs out and never when Undo was tapped.  entry = { msg, btns: [{ label, fn, alt, undo }], ms, hold, end, timer, el, due }
  const MAXMSG = 3;
  let curE = null; const piled = [];                    // piled: oldest first
  const mainEl = () => $('#toast');
  function stackEl() {
    let s = $('#toastStack162');
    if (!s) { s = document.createElement('div'); s.id = 'toastStack162'; s.className = 'toast tstack162 hidden'; s.setAttribute('role', 'group'); s.setAttribute('aria-label', 'Earlier messages'); document.body.appendChild(s); }
    return s;
  }
  function placeStack() {
    const s = stackEl(), t = mainEl();
    s.style.setProperty('--mh', (t.classList.contains('hidden') ? 0 : t.offsetHeight) + 'px');
    s.classList.toggle('hidden', (!piled.length && !s.querySelector('.tcard162')) || t.classList.contains('hidden'));       // a card still folding away keeps its place until it has gone
  }
  const btnsHtml = e => e.btns.map((b, i) => `<button class="undo${b.alt ? ' alt' : ''}" data-i="${i}">${A.esc(b.label)}</button>`).join('');
  function wireBtns(root, e) { root.querySelectorAll('button.undo').forEach(b => { b.onclick = () => { const bt = e.btns[+b.dataset.i]; finish(e, bt && bt.undo ? 'undo' : 'button'); if (bt && bt.fn) bt.fn(); }; }); }
  const arm = (e, ms) => { clearTimeout(e.timer); e.due = Date.now() + ms; e.timer = setTimeout(() => finish(e, 'time'), ms); };
  function dropCard(e, quick) {
    if (!e.el) return; const el = e.el; e.el = null;
    if (quick || calm()) el.remove(); else { el.classList.add('out'); setTimeout(() => { el.remove(); placeStack(); }, 220); }
  }
  function finish(e, why) {
    if (e.gone) return; e.gone = true; clearTimeout(e.timer);
    if (e === curE) {
      curE = null; const t = mainEl(); t.classList.add('hidden'); t.classList.remove('with-undo'); t.onpointerdown = t.onpointerup = t.onpointercancel = null;
      const nx = piled.pop();                           // the one before it comes back to the front for the time it had left
      if (nx) { dropCard(nx, true); curE = nx; showMain(nx, Math.max(nx.btns.length ? 1500 : 900, (nx.due || 0) - Date.now())); }
    } else { const i = piled.indexOf(e); if (i >= 0) piled.splice(i, 1); dropCard(e); }
    try { if (typeof e.end === 'function') e.end(why); } catch (err) { }
    placeStack();
  }
  function showMain(e, ms) {
    const t = mainEl();
    if (e.btns.length) { t.innerHTML = `<span>${A.esc(e.msg)}</span>${btnsHtml(e)}`; t.classList.add('with-undo'); wireBtns(t, e); }
    else { t.textContent = e.msg; t.classList.remove('with-undo'); }
    t.onpointerdown = t.onpointerup = t.onpointercancel = null;
    if (e.hold) { t.onpointerdown = () => clearTimeout(e.timer); t.onpointerup = t.onpointercancel = () => arm(e, 3000); }
    t.classList.remove('hidden');
    arm(e, ms == null ? e.ms : ms);
  }
  function demote(e) {                                  // the message that was showing goes into the pile, for the time it had left
    const s = stackEl(), card = document.createElement('div');
    card.className = 'tcard162' + (e.btns.length ? ' with-undo' : '');
    if (!e.btns.length) card.setAttribute('aria-hidden', 'true');
    card.innerHTML = `<span>${A.esc(e.msg)}</span>${btnsHtml(e)}`; wireBtns(card, e);
    e.el = card; piled.push(e); s.insertBefore(card, s.firstChild);      // the newest in the pile sits next to the message
    clearTimeout(e.timer); const left = Math.max(e.btns.length ? 1500 : 900, (e.due || 0) - Date.now()); arm(e, left);
    while (piled.length > MAXMSG - 1) finish(piled[0], 'pushed');
  }
  function push(e) {
    const t = mainEl(), shown = curE && !curE.gone && !t.classList.contains('hidden');
    if (shown && !curE.btns.length && !e.btns.length && curE.msg === e.msg) { arm(curE, e.ms); return; }       // the same plain message again: it stays, for longer
    if (shown) demote(curE);
    curE = e; showMain(e); placeStack();
    if (piled.length && !calm()) { t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; }
  }
  new MutationObserver(placeStack).observe(mainEl(), { attributes: true, attributeFilter: ['class'], childList: true, characterData: true });
  // v1.23: `more` = { label, fn } adds a second button before Undo (Edit, for a meal logged straight from its photo)
  // 1.62: `end(why)` (optional) is told how the message went (see above)
  function undoToast(msg, undo, more, end) {
    // 1.42 (67): a long message stays longer (about a second for every 15 letters, 10 s at most), and not while a finger is on it
    const nw = window.__calm !== false, ms = nw ? Math.min(10000, Math.max(more ? 8000 : 5000, 2500 + String(msg).length * 65)) : more ? 8000 : 5000;
    push({ msg: String(msg), btns: (more ? [{ label: more.label, fn: more.fn, alt: true }] : []).concat([{ label: 'Undo', fn: undo, undo: true }]), ms, hold: nw, end });
  }
  window.toast = m => push({ msg: String(m), btns: [], ms: 2200 });
  // 1.62 (12): a delete the server cannot take back (your chat message, a comment, a plan, stopping a shared link): the thing is hidden at once
  // by hide(), and the server is told (send) only when the Undo is over: its time ran out, another message pushed it off, or the page was
  // hidden or closed. Undo first brings it back (show) and nothing is sent. If the server says no, show() puts it back and says so.
  window.Motion.later = (msg, hide, show, send, failMsg) => {
    let settled = false; const back = e => { try { show(); } catch (x) { } if (failMsg !== false) window.toast(((e && e.message) || failMsg || "That couldn't be done.") + ' It is back.'); };
    try { hide(); } catch (e) { }
    undoToast(msg, () => { if (settled) return; settled = true; try { show(); } catch (e) { } }, null, why => {
      if (settled || why === 'undo') return; settled = true;
      try { const r = send(); if (r && typeof r.catch === 'function') r.catch(back); } catch (e) { back(e); }
    });
  };
  window.Motion.pageHidden = () => { [curE].concat(piled).forEach(e => { if (e && !e.gone && e.end) finish(e, 'hide'); }); };      // a message waiting on its Undo is settled when the page goes away
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') window.Motion.pageHidden(); });
  window.addEventListener('pagehide', () => window.Motion.pageHidden());
  // 1.33 (47): something that could not be done, in plain words, with Try again when trying again can help (no internet, the
  // server busy); a "no" from the server (not allowed, not found) is only said
  A.failToast = (e, retry) => {
    const msg = (e && e.message) || String(e || 'Something went wrong'), again = retry && (!e || e.offline || !e.status || e.status >= 500 || e.status === 429);
    if (!again) { window.toast(msg); return; }
    push({ msg, btns: [{ label: 'Try again', fn: retry }], ms: 7000 });
  };
  // removing an exercise from a day: straight away, with a way back, instead of a question first
  ACT.dayRemove = el => {
    const d = S.getDay(el.dataset.id), i = +el.dataset.i; if (!d || !d.items[i]) return;
    const item = d.items.splice(i, 1)[0], ex = S.getEx(item.ex);
    S.save(true); A.rerender(); buzz(8);
    undoToast((ex ? ex.name : 'Exercise') + ' removed', () => { const dd = S.getDay(d.id); if (!dd) return; dd.items.splice(Math.min(i, dd.items.length), 0, item); S.save(true); if (A.top().name === 'day') A.rerender(); });
  };
  // removing an exercise from a workout goes straight away, with a way back (1.33: ticked sets too; Recently deleted keeps the workout)
  ACT.sxRemoveYes = el => {
    const s = A.curSession(), i = +el.dataset.i, item = s && s.items[i]; if (!item) return;
    const ex = S.getEx(item.ex);
    s.items.splice(i, 1); S.save(true); A.closeSheet(); A.rerender();
    const n = item.sets.filter(x => x.done).length;          // 1.33 (25): with ticked sets too, at once and with Undo
    undoToast((ex ? ex.name : 'Exercise') + ' removed' + (n ? ` with its ${n} ticked set${n === 1 ? '' : 's'}` : ''), () => { const cur = A.curSession(); if (cur !== s) return; s.items.splice(Math.min(i, s.items.length), 0, item); S.save(true); if (['session', 'sessionEdit'].includes(A.top().name)) A.rerender(); });
  };

  // ---------------- pull down to refresh (on screens that say how: VIEWS[name].refresh) ----------------
  let pd = null; const ptr = document.createElement('div'); ptr.id = 'ptr'; ptr.innerHTML = '<i></i>'; document.body.appendChild(ptr);
  const canRefresh = () => { const v = A.VIEWS[A.top().name]; return v && typeof v.refresh === 'function' && $('#sheet').classList.contains('hidden') && !document.body.classList.contains('sel-mode'); };          // (not while ticking several)
  const unpull = () => { const on = pd && pd.on; pd = null; if (on) { ptr.classList.remove('ready'); ptr.style.opacity = '0'; ptr.style.transform = ''; } };          // 1.78 (115): a pull the phone takes away (its own shade, a call), or that a second finger joins, takes its ring with it: it stayed on the page before
  document.addEventListener('touchcancel', unpull);
  // (a page drawn again under the finger, by a sync: the finger's events then go only to the element it first touched, so they are heard there too)
  let pEl = null; const unhear = () => { if (pEl) { pEl.removeEventListener('touchmove', pull); pEl.removeEventListener('touchend', pullEnd); pEl.removeEventListener('touchcancel', unpull); pEl = null; } };
  document.addEventListener('touchstart', e => { unpull(); unhear(); if (e.touches.length === 1 && window.scrollY <= 0 && canRefresh() && !e.target.closest('.chat-list, input, textarea, #nav, .bz.zoomed, #rlX') && !((e.target.closest('.rl') || {}).scrollTop > 0)) { pd = { y: e.touches[0].clientY, x: e.touches[0].clientX, d: 0, on: false }; pEl = e.target; pEl.addEventListener('touchmove', pull, { passive: true }); pEl.addEventListener('touchend', pullEnd); pEl.addEventListener('touchcancel', unpull); } }, { passive: true });
  document.addEventListener('touchmove', pull, { passive: true });
  function pull(e) {
    if (!pd) return;
    if (document.body.classList.contains('kc-dragging')) { pd = null; ptr.classList.remove('ready'); ptr.style.opacity = '0'; ptr.style.transform = ''; return; }      // a food being dragged to another meal
    const dy = e.touches[0].clientY - pd.y, dx = e.touches[0].clientX - pd.x;
    if (!pd.on) { if (dy < 0 || Math.abs(dx) > Math.abs(dy)) { pd = null; return; } if (dy < 14) return; pd.on = true; }
    pd.d = Math.min(110, dy * 0.5); ptr.style.transform = `translate(-50%, ${pd.d}px)`; ptr.style.opacity = String(Math.min(1, pd.d / 60)); ptr.classList.toggle('ready', pd.d >= 64);
  }
  document.addEventListener('touchend', pullEnd);
  function pullEnd() {
    unhear(); if (!pd) return; const d = pd; pd = null; if (!d.on) return;
    if (d.d >= 64 && canRefresh()) { ptr.classList.add('spin'); buzz(10); try { A.VIEWS[A.top().name].refresh(A.top().params || {}); } catch (e) { } setTimeout(() => { ptr.classList.remove('spin', 'ready'); ptr.style.opacity = '0'; ptr.style.transform = ''; }, 700); }
    else { ptr.classList.remove('ready'); ptr.style.opacity = '0'; ptr.style.transform = ''; }
  }

  // ---------------- numbers count up when a screen opens ----------------
  let lastView = '';
  const after2 = A.afterRender;
  A.afterRender = name => {
    if (after2) after2(name);
    if (name === lastView || calm()) { lastView = name; return; } lastView = name;
    $$('#view .stat .v, #view .mrow .n, #view .countup').forEach(el => {
      const m = /^(\d{1,6})(\.\d)?$/.exec(el.textContent.trim()); if (!m || el.children.length) return;
      const to = parseFloat(m[0]), dec = m[2] ? 1 : 0, t0 = performance.now(), full = el.textContent; if (to < 2) return; el.dataset.full = full;          // (1.78: what it will say; a11y.js names the button by it, not by the number on its way)
      const step = now => { const k = Math.max(0, Math.min(1, (now - t0) / 520)), e = 1 - Math.pow(1 - k, 3);          /* 1.72: the first picture's own time can lie before the start: it showed a number below zero for a moment */ if (!document.body.contains(el)) return; el.textContent = k >= 1 ? full : (to * e).toFixed(dec); if (k < 1) requestAnimationFrame(step); else delete el.dataset.full; };
      requestAnimationFrame(step);
    });
  };

  // ---------------- press and hold a day for its quick actions ----------------
  let lp = null, ate = 0;          // ate (1.78, 115): 1 while the finger that opened the menu is still down, then the time it lifted
  const lpStop = () => { if (lp) { clearTimeout(lp.t); lp = null; } };
  document.addEventListener('touchstart', e => {
    lpStop(); const c = e.target.closest && e.target.closest('.card.tap[data-act="openDay"]'); if (!c || e.touches.length !== 1 || e.target.closest('button')) return;
    const x = e.touches[0].clientX, y = e.touches[0].clientY;
    lp = { x, y, t: setTimeout(() => { lp = null; const d = S.getDay(c.dataset.id); if (!d || !c.isConnected) return; buzz(18); c.dataset.held = '1'; setTimeout(() => { delete c.dataset.held; }, 900); ate = 1; dayMenu(d); }, 520) };
  }, { passive: true });
  document.addEventListener('touchmove', e => { if (lp && (Math.abs(e.touches[0].clientX - lp.x) > 10 || Math.abs(e.touches[0].clientY - lp.y) > 10)) lpStop(); }, { passive: true });
  const lpEnd = () => { lpStop(); if (ate === 1) ate = Date.now(); }; document.addEventListener('touchend', lpEnd); document.addEventListener('touchcancel', lpEnd);
  document.addEventListener('click', e => { if (!ate) return; const own = ate === 1 || Date.now() - ate < 400; ate = 0; if (own) { e.stopPropagation(); e.preventDefault(); } }, true);          // the finger lifts over the menu it opened: where that click lands is not a tap beside the menu, which closed it again
  document.addEventListener('click', e => { const c = e.target.closest && e.target.closest('.card.tap[data-held]'); if (c) { delete c.dataset.held; e.stopPropagation(); e.preventDefault(); } }, true);   // the hold is not also a tap
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.card.tap[data-act="openDay"]')) e.preventDefault(); });
  function dayMenu(d) {
    A.openSheet(`<h2>${A.esc(d.name)}</h2><div class="menu">
      ${d.items.length ? `<button class="btn block primary" data-act="dayMenuStart" data-id="${d.id}">▶&nbsp; Start this day</button>` : ''}
      <button class="btn block" data-act="dayMenuOpen" data-id="${d.id}">Open and edit</button>
      <button class="btn block" data-act="dayDuplicate" data-id="${d.id}">Make a copy</button>
      <button class="btn block danger" data-act="deleteDay"${A.tok} data-id="${d.id}">Delete this day</button></div>`);
  }
  ACT.dayMenuOpen = el => { A.closeSheet(); A.go('day', { id: el.dataset.id }); };
  ACT.dayMenuStart = el => { A.closeSheet(); ACT.startDay(el); };
  ACT.dayDuplicate = el => {
    const d = S.getDay(el.dataset.id); if (!d) return;
    const names = D.days.map(x => x.name); let name = d.name + ' copy', n = 2; while (names.includes(name)) name = `${d.name} copy ${n++}`;
    S.addDay(name, d.items.map(i => ({ ex: i.ex, sets: i.sets, reps: i.reps }))); S.save(true); A.closeSheet(); A.rerender(); window.toast('Copied as ' + name);
  };

  window.Motion.undoToast = undoToast;
  window.Motion.note = (msg, label, fn) => push({ msg: String(msg), btns: [{ label, fn, alt: true }], ms: 9000, hold: true });          // 1.78: a message with one button that isn't Undo
})();
