/* GymDay 1.66 · the new movements (anim166.js, anim166.css).
    1A opening the app: the dumbbell loads its plates while the page is read, then becomes the readiness ring on Today
    2A opening a page: the card you tapped grows into the page, and Back shrinks it to the card again
    3A ticking a set: the circle fills, the tick is drawn, and the highlight moves on to your next set
    5B adding food: the circle on Food fills up like a glass
    6A reading a photo: a light passes over the plate; the foods it found come in one by one
    7A Ask, thinking: three lights circle, then the answer is written
    8A the muscles you trained light up one after the other
    9A a new record: the bar loads up and lifts to the new weight (in the workout and at its end)
   10B a finished workout: the muscles you trained light up beside your numbers
   11A a badge: the medal spins in and catches the light
   12B the week's goal: the flame grows and the number turns
   Calm and quick; each plays once. With the phone's Reduce motion on nothing moves and nothing is lost: everything is simply there. */
(function () {
  'use strict';
  if (window.__new166 === false) return;
  const A = window.App, S = window.Store; if (!A || !S) return;
  const D = S.data, ACT = A.ACT, esc = A.esc, root = document.documentElement, $ = s => document.querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const buzz = ms => { try { if (S.isAndroid && window.Android.vibrate) window.Android.vibrate(ms); } catch (e) { } };
  const num = v => { const n = +v; return isFinite(n) ? n : 0; }, plural = (n, w) => `${A.fmtBig(n)} ${w}${n === 1 ? '' : 's'}`;
  const errs = window.__anim166Err = [], feat = (name, fn) => { try { fn(); } catch (e) { errs.push(name + ': ' + (e && e.message)); } };
  const EASE = 'cubic-bezier(.16, 1, .3, 1)';
  const V = {};          // what the other files may call (window.Anim166)

  // ---------------- 1A: the app opens ----------------
  feat('hello', () => {
    const h = $('#hello166'); if (!h) return; const t0 = performance.now(); let done = false;
    const gone = () => { if (h.isConnected) h.remove(); };
    function leave() {
      if (done) return; done = true; const first = A.top().name === 'days' && !$('#auth, .auth162, #lock, .ob162'), ring = first && $('#ttReady svg'), r = ring && ring.getBoundingClientRect();
      if (calm() || !h.animate) { gone(); return; }
      if (!r || !r.width || r.top > innerHeight - 40) { h.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' }).onfinish = gone; setTimeout(gone, 700); return; }
      // the page shows; the ring is drawn round the dumbbell, which fades, and settles on Today's readiness ring
      const g = h.querySelector('.hl-g'), b = h.querySelector('.hl-bar'), c = h.querySelector('.hl-ring'), box = g.getBoundingClientRect(), k = r.width / (box.width * 124 / 160), dx = r.left + r.width / 2 - (box.left + box.width / 2), dy = r.top + r.height / 2 - (box.top + box.height / 2);
      h.classList.add('go'); h.animate([{ backgroundColor: getComputedStyle(h).backgroundColor }, { backgroundColor: 'rgba(0,0,0,0)' }], { duration: 220, delay: 60, easing: 'ease-out', fill: 'forwards' });
      b.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.6)' }], { duration: 170, easing: 'ease-in', fill: 'forwards' });
      const arc = ring.querySelector('.n-ra'), tone = arc ? getComputedStyle(arc).stroke : ''; if (tone && tone !== 'none') c.animate([{ stroke: K178('#22D3FF') }, { stroke: K178('#22D3FF'), offset: .45 }, { stroke: tone }], { duration: 400, fill: 'forwards' });
      c.animate([{ strokeDashoffset: 100, opacity: 1 }, { strokeDashoffset: 100 - Math.max(8, 100 * num((ring.closest('#ttReady').textContent.match(/\d+/) || [80])[0]) / 100), opacity: 1 }], { duration: 270, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'forwards' });
      g.animate([{ transform: 'none', opacity: 1 }, { transform: 'none', opacity: 1, offset: .3 }, { transform: `translate(${dx}px, ${dy}px) scale(${k})`, opacity: 1, offset: .92 }, { transform: `translate(${dx}px, ${dy}px) scale(${k})`, opacity: 0 }], { duration: 440, easing: 'cubic-bezier(.6, 0, .2, 1)', fill: 'forwards' }).onfinish = gone; setTimeout(gone, 1000);
    }
    V.hello = () => { if (calm()) return leave(); let at = t0; try { const f = performance.getEntriesByName('first-contentful-paint')[0]; if (f) at = f.startTime; } catch (e) { } setTimeout(leave, Math.max(0, 300 - (performance.now() - at))); };          // never longer than the plates need to load (1.78: a third quicker, and so is what follows: the page is there about 0.3 s sooner on every phone)
    const af = A.afterRender; let first = true; A.afterRender = name => { if (af) af(name); if (first) { first = false; requestAnimationFrame(() => V.hello()); } };
    if ($('#view') && $('#view').firstElementChild) { first = false; requestAnimationFrame(() => V.hello()); }          // the page was drawn before this file was read
    setTimeout(() => { if (!done) leave(); }, 6000);          // whatever happens, the page is never kept behind it
  });

  // ---------------- 2A: the card grows into its page ----------------
  feat('grow', () => {
    const OPENS = new Set(['openDay', 'openRecovery', 'findOpen', 'startDay', 'openPrograms', 'openMuscles', 'nfPart', 'epOpen', 'diOpen', 'openRecords', 'openBadges', 'openYear', 'diDay', 'openSession', 'npAll', 'setGo', 'helpOpen', 'openEx', 'rcOpenIns', 'weekSimOpen', 'diOpenSel', 'diOpenCard', 'diPage', 'patOpen', 'openRecap', 'weekRecapOpen', 'editSession', 'pgHelpTopic', 'npBody', 'openCalories', 'startNext']);
    const ROW = '.card, .list-item, .hist-item, .n-row, .ex-card, .n-stat, .np-t, .di-dco, .set-nav, .chip, .btn, .d, .th';
    const from = [];          // for each page opened this way: the depth it is at, the element it came from and where that was
    let pass = false, slow = 0, busy = false;
    const can = () => !pass && !busy && slow < 3 && !!document.startViewTransition && !calm() && document.visibilityState === 'visible' && $('#sheet').classList.contains('hidden') && !$('#lightbox, #lock, #aiAsk, .nsel-layer, #hello166:not(.go)');
    const box = r => ({ t: Math.max(0, r.top), l: Math.max(0, r.left), b: Math.max(0, innerHeight - r.bottom), r: Math.max(0, innerWidth - r.right) }), clip = (o, rad) => `inset(${o.t.toFixed(1)}px ${o.r.toFixed(1)}px ${o.b.toFixed(1)}px ${o.l.toFixed(1)}px round ${rad}px)`;
    const seen = r => r && r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    const name = el => (el.dataset.act ? { a: el.dataset.act, id: el.dataset.id || '', p: el.dataset.p || el.dataset.v || '', t: el.textContent.trim().slice(0, 60) } : null);
    function find(o) { if (!o.n) return null; const L = $$(`#view [data-act="${o.n.a}"]`).filter(x => (x.dataset.id || '') === o.n.id && (x.dataset.p || x.dataset.v || '') === o.n.p); const el = L.find(x => x.textContent.trim().slice(0, 60) === o.n.t) || L[0]; return el ? el.closest(ROW) || el : null; }
    // run(change, play): the change of page inside a view transition; play(vt) draws the movement, or nothing moves when it was no change of page
    // 1.78: what moved the two pictures is ended with the move. Left standing (they fill), it lay over the next move, and with a number marked in a box Chrome 158 ended the whole page there: a workout begun
    // with a tap on its day, a number touched, back. A marking is taken away before a move as well.
    let moves = [];
    function run(change, play) {
      const mine = moves = []; let over = false; try { const s = window.getSelection(); if (s && s.type === 'Range') s.removeAllRanges(); } catch (e) { /* nothing marked */ }
      busy = true; root.classList.add('vt166'); const t0 = performance.now(); let ran = false, moved = null, d0 = A.depth();
      const once = () => { if (ran) return; ran = true; const w = performance.now() - t0; slow = w > 160 ? slow + 1 : 0; V.vt = true; pass = true; try { change(); } finally { pass = false; V.vt = false; } moved = A.depth() !== d0; };
      const fin = () => { if (over) return; over = true; busy = false; root.classList.remove('vt166'); mine.forEach(a => { try { a.cancel(); } catch (e) { /* gone */ } }); };
      try {
        const vt = document.startViewTransition(once);
        vt.ready.then(() => { if (moved) play(); else vt.skipTransition(); }).catch(() => { }); vt.finished.then(fin, fin); setTimeout(() => { once(); }, 700); setTimeout(fin, 2500);
      } catch (e) { fin(); once(); }
    }
    const anim = (kf, o, el) => { try { moves.push(root.animate(kf, Object.assign({ fill: 'both', pseudoElement: `::view-transition-${el}(root)` }, o))); } catch (e) { } };
    function open(el, change) {
      const card = el.closest(ROW) || el, r = card.getBoundingClientRect(), rad = Math.min(26, parseFloat(getComputedStyle(card).borderRadius) || 16), d = A.depth(); if (!seen(r)) { pass = true; try { change(); } finally { pass = false; } return; }
      while (from.length && from[from.length - 1].d >= d) from.pop();
      const o = { d, n: name(el), r: { top: r.top, left: r.left, right: r.right, bottom: r.bottom, width: r.width, height: r.height }, rad };
      run(change, () => {
        from.push(o); const b = box(o.r), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        root.style.setProperty('--vx', cx + 'px'); root.style.setProperty('--vy', cy + 'px');
        anim({ clipPath: [clip(b, rad), clip({ t: 0, l: 0, b: 0, r: 0 }, 0)], opacity: [0, 1, 1], offset: [0, .16, 1] }, { duration: 360, easing: EASE }, 'new');
        anim({ transform: ['none', 'scale(.95)'], opacity: [1, .25] }, { duration: 360, easing: EASE }, 'old');
      });
    }
    function shrink(change) {
      const d = A.depth(), o = from.length && from[from.length - 1].d === d - 1 ? from.pop() : null;
      if (!o) { pass = true; try { return change(); } finally { pass = false; } }
      root.classList.add('vtb166');
      run(change, () => {
        const el = find(o); let r = el ? el.getBoundingClientRect() : null; if (!seen(r)) r = o.r;
        anim({ clipPath: [clip({ t: 0, l: 0, b: 0, r: 0 }, 0), clip(box(r), o.rad)], opacity: [1, 1, 0], offset: [0, .7, 1] }, { duration: 320, easing: 'cubic-bezier(.4, 0, .1, 1)' }, 'old');
        anim({ transform: ['scale(.95)', 'none'], opacity: [.3, 1] }, { duration: 320, easing: 'cubic-bezier(.2, .7, .2, 1)' }, 'new');
      });
      setTimeout(() => root.classList.remove('vtb166'), 900);
      return true;
    }
    window.addEventListener('click', e => {
      if (!e.isTrusted && !window.__vtTest) return; if (!can() || e.button > 0) return; const el = e.target && e.target.closest ? e.target.closest('[data-act]') : null; if (!el || el.disabled) return;
      const act = el.dataset.act, back = act === 'back' || act === 'nBack'; if (!back && !OPENS.has(act)) return; if (back && (A.depth() < 2 || !from.length || from[from.length - 1].d !== A.depth() - 1)) return; if (!$('#view').contains(el)) return;
      e.preventDefault(); e.stopImmediatePropagation(); const t = e.target, go = () => t.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, view: window }));
      if (back) shrink(go); else open(el, go);
    }, true);
    const back0 = window.appBack; window.appBack = function () { if (!can() || A.depth() < 2 || !from.length || from[from.length - 1].d !== A.depth() - 1) return back0.apply(this, arguments); return shrink(() => back0()); };
    V.moving = () => !!V.vt; V.grown = () => from.length;
  });

  // ---------------- 3A: a set is ticked ----------------
  feat('tick', () => {
    const f0 = ACT.setDone; if (!f0) return;
    ACT.setDone = function (el) {
      const si = el.dataset.si, ri = el.dataset.ri, card = $(`.sx[data-i="${si}"]`), was = card && card.querySelector('.nset.cur'), wr = was && was.getBoundingClientRect(), r = f0.apply(this, arguments); if (calm()) return r;
      try {
        const c2 = $(`.sx[data-i="${si}"]`), b = c2 && c2.querySelector(`.nset.done > .ok[data-ri="${ri}"]`), row = b && b.closest('.nset'); if (!row) return r;
        row.classList.add('tk166'); setTimeout(() => { row.querySelectorAll('.draw162').forEach(s => s.classList.remove('draw162')); row.classList.remove('tk166'); }, 900);          // 1.69: and not the older drawing of the tick after it (the tick was drawn twice)
        const nx = c2.querySelector('.nset.cur'); if (nx && wr && nx.animate) { const nr = nx.getBoundingClientRect(), dy = wr.top - nr.top; if (Math.abs(dy) < 400) nx.animate([{ transform: `translateY(${dy}px)`, opacity: .35 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: EASE }); }
      } catch (e) { errs.push('tick: ' + e.message); }
      return r;
    };
  });

  // ---------------- 5B: the food circle fills like a glass ----------------
  feat('glass', () => {
    let last = null, day = '';
    const af = A.afterRender; A.afterRender = name => {
      if (af) af(name); if (name !== 'calories') return; const g = $('#kcSum .nf-liq'); if (!g) return;
      const p = num(g.dataset.p), k = g.dataset.day || '', from = last != null && k === day ? last : p; last = p; day = k; if (calm() || Math.abs(from - p) < .004) return;
      g.style.setProperty('--p', from); g.classList.add('still'); void g.offsetWidth; g.classList.remove('still'); g.classList.add('mov'); requestAnimationFrame(() => g.style.setProperty('--p', p)); setTimeout(() => g.classList.remove('mov'), 2600);
    };
  });

  // ---------------- 6A and 7A: a photo being read; the answer is written ----------------
  feat('read', () => {
    const sh = $('#sheet'); if (!sh) return; let wasBusy = false;
    const look = () => {
      const p = sh.querySelector('.panel'); if (!p) { wasBusy = false; return; }
      const wait = p.querySelector('.kc-ai .aiw'), img = wait && $$('.kc-shot, .ph-strip img', p)[0];
      if (img && !img.closest('.shot166') && !calm()) { const w = document.createElement('span'); w.className = 'shot166'; img.replaceWith(w); w.append(img, Object.assign(document.createElement('i'), { className: 'ln' })); }
      const rows = !wait && wasBusy ? $$('#rdRows > *, #kcAi .kc-read-r, #kcAi .kc-alt', p).slice(0, 12) : []; wasBusy = !!wait;
      if (rows.length && !calm()) rows.forEach((x, i) => { x.classList.add('in166'); x.style.setProperty('--i', i); setTimeout(() => { x.classList.remove('in166'); }, 1400); });
    };
    new MutationObserver(look).observe(sh, { childList: true, subtree: true });
    // the last answer, once: its lines come one after the other
    V.answer = () => { if (calm()) return; const L = $$('#askBody .ask-a'), a = L[L.length - 1]; if (!a) return; a.classList.add('wr166'); [...a.children].forEach((x, i) => x.style.setProperty('--i', i)); setTimeout(() => a.classList.remove('wr166'), 2200); };
  });

  // ---------------- 8A: the muscles light up one after the other, when a page or a sheet with a figure opens ----------------
  feat('lit', () => {
    let view = ''; const F = window.BodyFig;
    function light(box) {
      if (!box || calm() || !F) return; const figs = $$('.bodyfig', box).filter(f => !f.closest('.no-lit, .thumb') && f.querySelector('.bm3, .bm2')); if (!figs.length) return;
      const order = [...new Set(figs.flatMap(f => $$('.bm3, .bm2', f).map(p => F.group(p.dataset.part))))].filter(Boolean); if (!order.length) return; const step = Math.min(130, 620 / order.length);
      const play = f => { f.classList.remove('wait166'); f.classList.add('lit166'); setTimeout(() => f.classList.remove('lit166'), 1500); };
      window.Fast.after(() => figs.map(f => f.getBoundingClientRect()), R => figs.forEach((f, k) => {          // (1.78, 26: where they all are first, then the lights)
        $$('.bm3, .bm2, .bf-glow path[data-part]', f).forEach(p => p.style.setProperty('--ld', (120 + order.indexOf(F.group(p.dataset.part)) * step) + 'ms'));
        const r = R[k]; if (r.top < innerHeight - r.height * .3 || !window.IntersectionObserver) { play(f); return; }
        f.classList.add('wait166'); const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); play(f); } }, { threshold: .3 }); io.observe(f);          // further down the page: it waits unlit until it is looked at
      }));
    }
    V.light = light;
    const af = A.afterRender; A.afterRender = name => { if (af) af(name); const opened = name !== view; view = name; if (opened) light($('#view')); };
    const sh = $('#sheet'); let shown = false; if (sh) new MutationObserver(() => { const on = !sh.classList.contains('hidden'); if (on && !shown) light(sh); shown = on; }).observe(sh, { attributes: true, attributeFilter: ['class'], childList: true });
  });

  // ---------------- gold light and sparks, a number that turns, the bar, the flame ----------------
  const GOLD = ['#FFD98F', '#FFB347', '#FFF3DA'];
  function sparks(box, x, y, n, spread, cols) {
    if (calm() || !box || !box.animate) return; const h = document.createElement('span'); h.className = 'sp166'; h.setAttribute('aria-hidden', 'true'); h.style.left = x; h.style.top = y; box.appendChild(h);
    for (let i = 0; i < n; i++) { const p = document.createElement('i'), a = (i / n) * Math.PI * 2 + Math.random() * .6, d = spread * (.55 + Math.random() * .5), s = 3 + Math.random() * 4; p.style.cssText = `width:${s}px;height:${s}px;background:${cols[i % cols.length]}`; h.appendChild(p); p.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${(Math.cos(a) * d).toFixed(1)}px,${(Math.sin(a) * d * .8 + 14).toFixed(1)}px) scale(.2)`, opacity: 0 }], { duration: 700 + Math.random() * 380, easing: 'cubic-bezier(.12, .8, .3, 1)', fill: 'forwards' }); }
    setTimeout(() => h.remove(), 1300);
  }
  // a number whose digits turn from the old one to the new one (the old one is not read out)
  // (the ones under the ones, the tenths under the tenths: 32.5 -> 80 turns 3 to 8 and 2 to 0)
  function turn(from, to) {
    const t = String(to), cut = s => { const i = s.indexOf('.'); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1)]; }, [fi, fd] = cut(String(from == null ? '' : from)), [ti] = cut(t), ones = fi.replace(/\D/g, ''), was = []; let j = ones.length, k = 0;
    for (let i = ti.length - 1; i >= 0; i--) was[i] = /\d/.test(t[i]) ? (j > 0 ? ones[--j] : ' ') : t[i]; for (let i = ti.length; i < t.length; i++) was[i] = i === ti.length ? t[i] : fd[i - ti.length - 1] || '0';
    return `<span class="od166"><span class="sr-only">${esc(t)}</span><span aria-hidden="true">${[...t].map((c, i) => (/\d/.test(c) && was[i] !== c ? `<span class="od" style="--i:${k++}"><span><b>${was[i] === ' ' ? '&nbsp;' : was[i]}</b><b>${c}</b></span></span>` : `<span>${esc(c)}</span>`)).join('')}</span></span>`;
  }
  const BAR = `<svg class="br166" viewBox="0 0 400 104" aria-hidden="true"><g class="lift"><rect x="46" y="48" width="308" height="8" rx="4" fill="#C9D3E4"/><rect x="118" y="46" width="7" height="12" rx="2" fill="#93A2BD"/><rect x="275" y="46" width="7" height="12" rx="2" fill="#93A2BD"/>${[[108, 86, 15, '#3D8BFF'], [90, 62, 13, '#22E3FF'], [75, 38, 10, '#FFC25A']].map(([x, h, w, c], i) => [[x, -1], [400 - x, 1]].map(([X, d]) => `<rect class="pl" style="--i:${i};--d:${d}" x="${X - w / 2}" y="${52 - h / 2}" width="${w}" height="${h}" rx="4" fill="${c}"/>`).join('')).join('')}</g></svg>`;
  const FL = 'M0 -46 C6 -22 30 -8 30 18 C30 36 17 48 0 48 C-17 48 -30 36 -30 18 C-30 5 -24 -5 -16 -12 C-15 -2 -10 5 -3 7 C-7 -10 -5 -28 0 -46 Z', FL2 = 'M1 4 C4 14 14 19 14 31 C14 41 8 47 0 47 C-8 47 -14 41 -14 32 C-14 25 -10 20 -6 16 C-5 21 -3 24 0 25 C-2 17 -2 11 1 4 Z';
  const FLAME = `<svg class="fl166" viewBox="-34 -50 68 102" aria-hidden="true"><defs><linearGradient id="fl166g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC45A"/><stop offset="1" stop-color="#FF6A2B"/></linearGradient></defs><path d="${FL}" fill="url(#fl166g)"/><path class="in" d="${FL2}" fill="#FFE9B8"/></svg>`;

  // ---------------- 9A: a record ----------------
  // "42.5 kg (was 32.5)" -> { now: '42.5', unit: 'kg', was: '32.5' };  "40 × 10 (was 40 × 8)" -> { now: '40 × 10', was: '40 × 8' }
  function parse(p) { const m = /^(.*?)\s*\(was\s*(.*?)\)\s*$/.exec(String(p.text || '')), a = (m ? m[1] : String(p.text || '')).trim(), k = /^([\d.,]+)\s*([a-z]+)$/i.exec(a); return { now: k ? k[1] : a, unit: k ? k[2] : '', was: m ? m[2].replace(/\s*[a-z]+$/i, '').trim() : '' }; }
  const RANK = { 'Heaviest weight': 0, 'Strongest set': 1, 'Most lifted in one workout': 2 };
  function recCard(p, live) {
    const ex = S.getEx(p.ex), v = parse(p), big = v.unit ? turn(v.was, v.now) : esc(v.now);
    return `<div class="mo166 rec${live ? ' live' : ''}"><i class="gl"></i><div class="mo-t"><span class="k">New record</span><span class="v">${big}${v.unit ? `<small> ${esc(v.unit)}</small>` : ''}</span><span class="s">${esc(ex ? ex.name : 'Exercise')}</span></div>${BAR}<i class="sw"></i></div>`;
  }
  // in the workout, the moment it happens: a card from the top that leaves by itself; a tap sends it away
  let liveT = 0;
  V.record = o => {
    const old = $('#rec166'); if (old) old.remove(); clearTimeout(liveT); const d = document.createElement('div'); d.id = 'rec166'; d.setAttribute('role', 'status'); d.innerHTML = recCard(o, true); document.body.appendChild(d); buzz(40);
    const c = d.firstChild; requestAnimationFrame(() => { c.classList.add('on'); if (!calm()) setTimeout(() => sparks(c, '50%', '66%', 16, 120, GOLD), 780); });
    const out = () => { if (!d.isConnected) return; d.classList.add('out'); setTimeout(() => d.remove(), 260); }; d.addEventListener('click', out); liveT = setTimeout(out, calm() ? 3200 : 3600);
  };

  // ---------------- the end of a workout: 10B, then what else happened ----------------
  function best(s, vol) { const o = D.sessions.filter(x => x.id !== s.id && x.start < s.start); return vol > 0 && o.length >= 3 && o.every(x => A.sessStat(x).vol < vol); }
  function hero(s) {
    const st = A.sessStat(s), exN = s.items.filter(it => !it.skipped && it.sets.some(x => x.done)).length, G = window.Share166, dur = A.fmtDur(st.ms), n = [];
    if (st.ms > 0) n.push([dur, 'in the gym', 'time']); if (st.vol > 0 && A.repsOn()) n.push([`${A.fmtBig(st.vol)} ${A.unit()}`, best(s, st.vol) ? 'lifted, your most yet' : 'lifted', 'sets']); n.push([plural(st.sets, 'set'), plural(exN, 'exercise'), 'sets']); const cd = window.Cardio178 ? window.Cardio178.stats(s) : null; if (cd) n.splice(0, n.length, ...cd.map(x => [x[0], x[1], 'run']));          // 1.78: a run says how far and how long
    const f = G && G.facts ? G.facts(s) : null, fig = f && G.figure ? G.figure(f.lit) : null, nm = String(s.dayName || 'Workout'), T8 = !!window.After180, word = window.FunPlay178 ? window.FunPlay178.done(s) : 'done';          // 1.80: "Saved", and a total is tapped to type it (a tester, 29 Dec: "we don't need to ask a user to tap Done again", "let totals be user editable fields")
    return `<div class="fin166" id="finHero"><i class="hal"></i><i class="rg"></i><i class="rg b"></i><div class="fig${fig && fig.full ? ' full' : ''}" id="finFig" aria-hidden="true"></div><div class="tx">${T8 ? `<div class="sv">${window.N166 ? window.N166.ic('check', 16, 2.8) : '✓'}<span>Saved</span></div>` : ''}<div class="h${nm.length > 22 ? ' s' : ''}">${esc(nm)}${T8 && word === 'done' ? '' : `, ${word}`}</div>${n.map(([a, b, k], i) => (T8 ? `<button type="button" class="n" style="--i:${i}" data-act="fnTot" data-k="${k}" data-id="${esc(s.id)}" aria-label="${esc(a)} ${esc(b)}. Change it"><b>${esc(a)}</b><span>${esc(b)}${window.N166 ? window.N166.ic('edit', 13, 2.2) : ''}</span></button>` : `<div class="n" style="--i:${i}"><b>${esc(a)}</b><span>${esc(b)}</span></div>`)).join('')}</div></div>`;
  }
  const mRow = (icon, a, b) => `<div class="mr166"><span class="ic">${window.N166 ? window.N166.ic(icon, 20, 2) : ''}</span><span class="grow"><b>${esc(a)}</b>${b ? `<small>${esc(b)}</small>` : ''}</span></div>`;
  function records(s) {
    const by = new Map(); (s.prs || []).slice().sort((a, b) => (RANK[a.kind] || 0) - (RANK[b.kind] || 0)).forEach(p => { if (!by.has(p.ex)) by.set(p.ex, []); by.get(p.ex).push(p); }); if (!by.size) return '';
    const all = [...by.values()], one = all[0][0], line = p => { const v = parse(p); return `${p.kind === 'Heaviest weight' ? 'heaviest' : p.kind === 'Strongest set' ? 'strongest set' : 'most lifted'} ${v.now}${v.unit ? ' ' + v.unit : ''}${v.was ? `, was ${v.was}` : ''}`; }, up = t => t.charAt(0).toUpperCase() + t.slice(1);
    const rest = [...(all[0].length > 1 ? [[S.getEx(one.ex) ? S.getEx(one.ex).name : 'Exercise', up(all[0].slice(1).map(line).join(' · '))]] : []), ...all.slice(1).map(L => [S.getEx(L[0].ex) ? S.getEx(L[0].ex).name : 'Exercise', up(L.map(line).join(' · '))])];
    return `<div class="play166">${recCard(one)}</div>${window.Real172 ? window.Real172.record(s, one) : ''}${rest.length ? `<div class="card mc166">${rest.map(([a, b]) => mRow('trophy', a, b)).join('')}</div>` : ''}`;
  }
  function weekDone(s) {
    const T = window.Today; if (!T || !T.week || s.keep === false) return ''; const w = T.week(); if (!w || !w.g || w.n !== w.g || !(s.start >= A.weekStartOf(Date.now()))) return '';
    const k = w.streak | 0; return `<div class="play166"><div class="mo166 wk"><i class="gl"></i><div class="fl-b">${FLAME}</div><div class="mo-t">${k > 1 ? `<span class="v">${turn(k - 1, k)}</span><span class="s1">weeks in a row</span>` : `<span class="v">${turn(w.g - 1, w.g)}<small> of ${w.g}</small></span><span class="s1">Week’s goal reached</span>`}<span class="s">${k > 1 ? `${w.n} of ${w.g} this week` : 'Done for this week'}</span></div></div></div>`;
  }
  const badges = L => (!L.length ? '' : `<div class="play166"><div class="mo166 bd"><i class="gl"></i><div class="md-r">${L.slice(0, 3).map((b, i) => `<div class="md" style="--i:${i}">${window.Medal ? window.Medal(b[0], true) : ''}<span class="shb"><i class="sh"></i></span></div>`).join('')}</div><div class="mo-t"><span class="k">${L.length > 1 ? `${L.length} new badges` : 'New badge'}</span><span class="s1">${L.map(b => esc(b[2])).join(', ')}</span>${L.length === 1 ? `<span class="s">${esc(b3(L[0]))}</span>` : ''}</div></div></div>`), b3 = b => b[3] || '';
  // the sheet after a workout. `parts`: what app.js and the other files add (how it felt, the muscles, the calories, the comparison)
  // again: back from Share, so it stands there finished
  V.finish = (s, parts, again) => {
    const goals = (parts.goals || []).map(id => mRow('target', `Goal reached: ${S.getEx(id).name}`, `${A.fmtW(D.ex[id].goal.w)} ${A.unit()}`)).join('');
    A.openSheet(`<h2 class="sr-only">Workout saved</h2>${hero(s)}${window.After180 ? window.After180.backRow(s) : ''}${parts.lift || ''}${records(s)}${goals ? `<div class="card mc166">${goals}</div>` : ''}${weekDone(s)}${badges(parts.badges || [])}${parts.html || ''}
      <div class="ff166"><button class="btn" data-act="shareCard" data-id="${esc(s.id)}">${window.N166 ? window.N166.ic('share', 20, 2) : ''}<span>Share</span></button><button class="btn${window.After180 ? '' : ' primary'} grow" data-act="closeSheet">${window.After180 ? 'Close' : 'Done'}</button></div>`, null, parts.close);
    const p = $('#sheet .panel'); if (p) p.classList.add('fp166'); if (p && again) p.classList.add('still166'); figure(s); if (again) $$('#sheet .play166 > *').forEach(x => x.classList.add('on')); else watch();
    V.back = () => V.finish(s, parts, true);
    if (!again && !calm()) buzz(20);
  };
  function figure(s) {
    const G = window.Share166, box = $('#finFig'); if (!G || !G.figure || !box) return;
    const put = () => { if (!box.isConnected) return; const f = G.facts(s), a = G.figure({}, f.lit), b = G.figure(f.lit); if (!a || !b) return; b.c.className = 'l'; box.append(a.c, b.c); requestAnimationFrame(() => { const h = $('#finHero'); if (h) h.classList.add('on'); }); };
    if (G.isReady()) put(); else G.ready().then(put);
  }
  // each moment plays when it comes into view, once
  function watch() {
    const L = $$('#sheet .play166'); if (!L.length) return; const go = b => { if (b.dataset.on) return; b.dataset.on = '1'; const c = b.firstElementChild; if (!c) return; c.classList.add('on'); if (calm()) return; const w = c.classList; setTimeout(() => { if (!c.isConnected) return; if (w.contains('rec')) sparks(c, '50%', '66%', 18, 130, GOLD); else if (w.contains('wk')) sparks(c, '27%', '52%', 18, 110, ['#FFD98F', '#FF9A3D', '#FFF1D2']); else if (w.contains('lf7')) { if (!w.contains('mile')) return; sparks(c, '50%', '48%', 20, 140, [K178('#7FE6FF'), K178('#3D8BFF'), '#FFFFFF']); } else sparks(c, '50%', '38%', 18, 120, GOLD); buzz(14); }, w.contains('rec') ? 780 : w.contains('wk') ? 520 : 900); };
    if (!window.IntersectionObserver) { L.forEach(go); return; } const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); go(e.target); } }), { root: $('#sheet .panel'), threshold: .45 }); L.forEach(b => io.observe(b));
  }
  V.sparks = sparks; V.turn = turn; V.parse = parse; V.calm = calm;
  window.Anim166 = V;
})();
