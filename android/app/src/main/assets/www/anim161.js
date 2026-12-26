/* GymDay 1.61 · Small moves that show what a tap did (anim161.js).
   14 A choice's highlight glides from the old choice to the new one (Settings' pills, the Library's three views, List / Calendar).
   15 A button that is working (Sending…, Deleting…) fills with a moving bar until it is done.
   16 Content that replaces its grey placeholders fades in where they were.
   17 Deleting your account, a day or everything, signing out and wiping, and ending a club challenge: hold the button (a bar
      fills), or tap it twice, so it can't happen by one stray tap.
   18 GymDay's own dropdown list grows out of the box you tapped, and a sheet rises from the side you tapped.
   19 A search box opens up when you tap it: a ring round it and its magnifier comes forward.
   20 A switch's knob squashes as you press it (style.css).
   21 Your reaction fills its chip like a liquid, and a favourite heart fills from the bottom.
   22 An exercise you carry leans the way it moves (exorder.js).
   Nothing here changes what a tap does. With Reduce motion on in the phone, everything moves no more than before (a held
   button's bar fades in instead of sliding). */
(function () {
  const A = window.App, S = window.Store;
  if (!A) return;
  const ACT = A.ACT;
  const $ = s => document.querySelector(s);
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const buzz = ms => { try { if (S.isAndroid && window.Android.vibrate) window.Android.vibrate(ms); } catch (e) { } };
  const view = () => $('#view');
  let lastTap = null;          // where the finger last went down (for 18), and on what
  document.addEventListener('pointerdown', e => { lastTap = { x: e.clientX, y: e.clientY, el: e.target, t: Date.now() }; }, true);

  // ---------------- 14: the highlight glides to the new choice ----------------
  const GROUPS = '.set-pills, .lib-seg, .sec-h .seg';
  const keyOf = g => { const all = [...document.querySelectorAll(GROUPS)]; return (g.getAttribute('aria-label') || '') + '|' + g.className + '|' + all.filter(x => x.className === g.className).indexOf(g); };
  const chosen = g => g.querySelector('input:checked + span, .on');
  let glide = null;
  document.addEventListener('pointerdown', e => {
    const g = e.target.closest && e.target.closest(GROUPS); if (!g || calm()) { glide = null; return; }
    const on = chosen(g); glide = on ? { key: keyOf(g), r: on.getBoundingClientRect(), t: Date.now() } : null;
  }, true);
  function playGlide() {
    const gl = glide; if (!gl || Date.now() - gl.t > 1500) return; glide = null;
    const g = [...document.querySelectorAll(GROUPS)].find(x => keyOf(x) === gl.key); if (!g) return;
    const on = chosen(g); if (!on) return;
    const to = on.getBoundingClientRect(), gr = g.getBoundingClientRect();
    if (Math.abs(to.left - gl.r.left) < 2 && Math.abs(to.top - gl.r.top) < 2) return;
    if (Math.abs(to.top - gl.r.top) > to.height / 2) return;          // on another line (the group wrapped): no glide
    const st = getComputedStyle(on), pill = document.createElement('span');
    pill.className = 'glide161';
    if (getComputedStyle(g).position === 'static') g.style.position = 'relative';
    const gx = gr.left + g.clientLeft, gy = gr.top + g.clientTop;
    Object.assign(pill.style, { left: (gl.r.left - gx) + 'px', top: (to.top - gy) + 'px', width: gl.r.width + 'px', height: to.height + 'px',
      borderRadius: st.borderRadius, background: st.backgroundColor === 'rgba(0, 0, 0, 0)' ? 'var(--accent)' : st.backgroundColor });
    g.insertBefore(pill, g.firstChild);
    on.classList.add('glide161-to');
    requestAnimationFrame(() => requestAnimationFrame(() => { pill.style.left = (to.left - gx) + 'px'; pill.style.width = to.width + 'px'; }));
    setTimeout(() => { on.classList.remove('glide161-to'); pill.remove(); }, 260);
  }
  document.addEventListener('change', e => { if (e.target.closest && e.target.closest('.set-pills')) requestAnimationFrame(playGlide); });
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.lib-seg, .sec-h .seg')) requestAnimationFrame(playGlide); });

  // ---------------- 15 and 16: working buttons, and content that replaces its placeholders ----------------
  const SKEL = '.skel, .skel133';
  const busy = b => b.disabled && /…\s*$/.test(b.textContent || '');
  // 1.69: only what stands where the placeholder stood comes in softly. A page that is drawn again as a whole (an exercise's Club tab)
  // brings back everything else as it was, and that must not fade a second time.
  const els = l => Array.from(l).filter(n => n.nodeType === 1);
  function arrived(olds, news, sk) {
    const at = olds.findIndex(n => n === sk || n.contains(sk)); if (at < 0) return [];
    const o = olds[at], n = news[at];
    if (o === sk || !n) return news.slice(at, Math.max(at, news.length - (olds.length - 1 - at)));
    return o.tagName !== n.tagName || o.className !== n.className ? [n] : arrived(els(o.children), els(n.children), sk);
  }
  const watch = new MutationObserver(list => {
    const fresh = calm() ? 0 : 1;
    for (const m of list) {
      if (m.type === 'attributes') {
        const b = m.target; if (!b.matches || !b.matches('button.btn')) continue;
        b.classList.toggle('busy161', busy(b));
        continue;
      }
      if (!fresh) continue;
      let sk = null;
      m.removedNodes.forEach(n => { if (!sk && n.nodeType === 1) sk = n.matches(SKEL) ? n : n.querySelector(SKEL); });
      if (sk) arrived(els(m.removedNodes), els(m.addedNodes), sk).forEach(n => { if (!n.matches(SKEL) && !n.querySelector(SKEL)) { n.classList.add('handoff161'); setTimeout(() => n.classList.remove('handoff161'), 450); } });
      m.addedNodes.forEach(n => {
        if (n.nodeType !== 1) return;
        if (n.matches('.nsel-layer') || n.querySelector('.nsel-pop')) popFromTap(n.matches('.nsel-pop') ? n : n.querySelector('.nsel-pop'));
        if (reacted && Date.now() - reacted < 4000) { const c = n.matches('.rxc.on') ? n : n.querySelector && n.querySelector('.rxc.on'); if (c) { reacted = 0; liquid(c); } }
      });
    }
  });
  watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled'] });

  // ---------------- 17: hold to confirm (or tap twice) ----------------
  const HOLD = new Set(['acctDeleteYes', 'clubChallengeEndYes', 'deleteDay', 'resetYes', 'signOutWipe']);
  const HOLD_MS = 900;
  let hold = null, swallowUntil = 0;
  const holdBtn = t => { const b = t && t.closest && t.closest('button[data-act]'); return b && HOLD.has(b.dataset.act) && !b.disabled && (!A.guardOk || A.guardOk(b)) ? b : null; };      // 1.62 (A2): a look-alike without the token is not held either
  const endHold = () => { if (!hold) return; const h = hold; hold = null; clearTimeout(h.timer); h.b.classList.remove('holding161'); };
  document.addEventListener('pointerdown', e => {
    const b = holdBtn(e.target); if (!b || e.button > 0) return;
    endHold();
    b.classList.add('hold161'); b.style.setProperty('--hold-ms', HOLD_MS + 'ms'); void b.offsetWidth;
    const h = { b, timer: 0 }; hold = h;
    b.classList.add('holding161');
    h.timer = setTimeout(() => {
      if (hold !== h) return; hold = null;
      b.classList.remove('holding161'); b.classList.add('held161'); buzz(25);
      swallowUntil = Date.now() + 900;          // the click that comes when the finger lifts is not a second tap (nor a tap on what is under it)
      const fn = ACT[b.dataset.act]; if (fn && document.body.contains(b) && !b.disabled) fn(b, e);
      setTimeout(() => b.classList.remove('held161'), 400);
    }, HOLD_MS);
  }, true);
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, endHold, true));
  document.addEventListener('pointerleave', e => { if (hold && e.target === hold.b) endHold(); }, true);
  document.addEventListener('click', e => {
    if (Date.now() < swallowUntil) { swallowUntil = 0; e.stopImmediatePropagation(); e.preventDefault(); return; }
    const b = e.target.closest && e.target.closest('button[data-act]'); if (!b || !HOLD.has(b.dataset.act)) return;
    const now = Date.now();
    if (b._tap161 && now - b._tap161 < 3000) { b._tap161 = 0; return; }       // a second tap: for anyone who can't hold
    b._tap161 = now; e.stopImmediatePropagation(); e.preventDefault();
    b.classList.add('hint161'); setTimeout(() => b.classList.remove('hint161'), 600);
    if (window.toast) window.toast('Hold the button to confirm, or tap it again');
  }, true);

  // ---------------- 18: from where you tapped ----------------
  function popFromTap(pop) {
    if (!pop || calm() || !lastTap || Date.now() - lastTap.t > 1200) return;
    requestAnimationFrame(() => {
      const r = pop.getBoundingClientRect(); if (!r.width) return;
      const ox = Math.max(0, Math.min(r.width, lastTap.x - r.left)), oy = Math.max(0, Math.min(r.height, lastTap.y - r.top));
      pop.style.transformOrigin = `${ox}px ${oy}px`; pop.classList.add('pop161');
      setTimeout(() => pop.classList.remove('pop161'), 260);
    });
  }
  const sheetEl = $('#sheet');
  let sheetShown = !!sheetEl && !sheetEl.classList.contains('hidden');
  if (sheetEl) new MutationObserver(() => {
    const shown = !sheetEl.classList.contains('hidden'), opened = shown && !sheetShown; sheetShown = shown;
    if (!opened || calm() || !lastTap || Date.now() - lastTap.t > 600) return;
    const p = sheetEl.querySelector('.panel'); if (!p) return;
    const w = window.innerWidth || 1; p.style.setProperty('--ox161', Math.round(lastTap.x / w * 100) + '%');
    p.classList.add('from161'); setTimeout(() => { p.style.animation = 'none'; p.classList.remove('from161'); }, 380);          // 1.71.2: (without the first half the plain rise began when the class went, so every menu opened by a tap came up twice)
  }).observe(sheetEl, { attributes: true, attributeFilter: ['class'] });

  // ---------------- 21: a reaction fills like a liquid; a favourite heart fills from the bottom ----------------
  let reacted = 0;
  function liquid(el) {
    if (!el || calm()) return;
    el.classList.add('liquid161'); setTimeout(() => el.classList.remove('liquid161'), 900);
  }
  ['reactSet', 'cfReactSet'].forEach(k => { const f = ACT[k]; if (typeof f !== 'function') return; ACT[k] = function (el) { if (el && el.dataset && el.dataset.k) reacted = Date.now(); return f.apply(this, arguments); }; });
  const fav0 = ACT.favToggle;
  if (typeof fav0 === 'function') ACT.favToggle = function (el) {
    const id = el && el.dataset ? el.dataset.id : null, r = fav0.apply(this, arguments);
    requestAnimationFrame(() => { const b = id && document.querySelector(`[data-act="favToggle"][data-id="${CSS.escape(id)}"]`); if (b && /♥/.test(b.textContent)) liquid(b); });
    return r;
  };

  window.Anim161 = { HOLD, HOLD_MS };          // for the tests
})();
