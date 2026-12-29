/* GymDay 1.78 · Fun mode: big moments, sounds, buzz and small touches (funfx178.js; styles in fun178.css).
   · a record (the first one of an exercise in a workout), a goal week, a new level and a new world fill the screen for two seconds; a tap ends it. The usual cards stay
     for everything else, and the workout's page can play its records again;
   · sounds are made by the app itself (Web Audio: no files), off to start with, never on silent or vibrate, never while GymDay is listening;
   · the ring on Today wobbles when it is tapped, a badge spins while it is held, and pulling a page down lifts a bar.
   With the phone's "Reduce motion" on, a moment is a still card and nothing moves. Only in Fun mode; otherwise nothing here does anything. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, F = window.Fun178, V = window.Anim166; if (!A || !S || !F) return;
  const { ACT, VIEWS, esc } = A, N = window.N166, ic = N.ic, K = window.K178, calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches), wait = ms => new Promise(r => setTimeout(r, ms));
  const B = S.isAndroid ? window.Android : (window.__native || null), has = f => !!B && typeof B[f] === 'function', call = (f, ...a) => { try { return B[f](...a); } catch (e) { return undefined; } };

  // ---------------- buzz: a pattern of its own for each kind of moment (69) ----------------
  const PAT = { tick: [[0, 12]], record: [[0, 28], [90, 28], [190, 70]], finish: [[0, 22], [130, 46]], level: [[0, 20], [80, 20], [160, 20], [260, 60]], pop: [[0, 8]] };
  function buzz(k) { if (!F.on() || !has('vibrate')) return; for (const [at, ms] of PAT[k] || []) at ? setTimeout(() => call('vibrate', ms), at) : call('vibrate', ms); }

  // ---------------- sounds, made here (68) ----------------
  let ac = null, playing = 0; const listening = () => { const s = window.Speech && window.Speech.state ? window.Speech.state() : ''; return !!s && s !== 'idle' && s !== 'off'; };
  const loud = () => !has('ringerOn') || call('ringerOn') !== false, soundOn = () => F.on() && !!F.get().snd && loud() && !listening() && !document.hidden;
  // [when (s), how high (Hz), how long (s), how loud, wave]
  const TUNES = { tick: [[0, 880, .06, .05, 'sine'], [.045, 1318, .09, .06, 'sine']], pop: [[0, 520, .07, .06, 'sine'], [.03, 780, .06, .05, 'sine']], record: [[0, 523.25, .16, .1, 'triangle'], [.1, 659.25, .16, .1, 'triangle'], [.2, 783.99, .18, .1, 'triangle'], [.31, 1046.5, .55, .12, 'triangle']],
    finish: [[0, 261.63, 1.3, .07, 'sine'], [.04, 329.63, 1.3, .06, 'sine'], [.08, 392, 1.3, .06, 'sine'], [.14, 523.25, 1.4, .07, 'triangle']], level: [[0, 392, .18, .09, 'triangle'], [.13, 523.25, .18, .09, 'triangle'], [.26, 659.25, .18, .09, 'triangle'], [.39, 783.99, .7, .11, 'triangle']] };
  function sound(k, sure) {
    if (!(sure ? F.on() && loud() : soundOn()) || !TUNES[k]) return 0; const C = window.AudioContext || window.webkitAudioContext; if (!C) return 0;
    try {
      if (!ac || ac.state === 'closed') ac = new C(); if (ac.state === 'suspended') ac.resume().catch(() => { }); const t0 = ac.currentTime + .01; let n = 0;
      for (const [at, hz, len, vol, wave] of TUNES[k]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = wave; o.frequency.value = hz; g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol, t0 + at + Math.min(.03, len / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len); o.connect(g); g.connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + len + .02); playing++; n++; o.onended = () => { playing--; try { o.disconnect(); g.disconnect(); } catch (e) { /* gone */ } if (!playing) rest(); }; } return n;
    } catch (e) { return 0; }
  }
  let restT = 0; const rest = () => { clearTimeout(restT); restT = setTimeout(() => { if (ac && !playing && ac.state === 'running') ac.suspend().catch(() => { }); }, 1500); };          // nothing is left running

  // ---------------- a big moment (67) ----------------
  // { k: record | goal | level | world | hello, top: the small line, big: the number or word, from: it counts up from here, unit, name, sub }
  let queue = Promise.resolve(), gone = null; const COL = () => [K('#22E3FF'), K('#3D9BFF'), '#FFD98F', '#FFFFFF', K('#7CB8FF'), '#FF9A6B'];
  function shower(cv, ms) {          // paper and dots, drawn on a canvas for as long as the moment lasts
    const g = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, Hh = innerHeight, cols = COL(), P = []; if (!g) return; cv.width = W * dpr; cv.height = Hh * dpr; g.scale(dpr, dpr);
    for (let i = 0; i < 120; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.5, v = 380 + Math.random() * 560; P.push({ x: W / 2 + (Math.random() - .5) * 60, y: Hh * .56, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6.3, w: (Math.random() - .5) * 11, s: 5 + Math.random() * 7, c: cols[i % cols.length], d: i % 3 }); }
    const t0 = performance.now(); let last = t0; (function step(t) { if (!cv.isConnected) return; const dt = Math.min(.04, (t - last) / 1000), left = 1 - (t - t0) / ms; last = t; g.clearRect(0, 0, W, Hh); if (left <= 0) return; g.globalAlpha = Math.min(1, left * 3.2);
      for (const p of P) { p.vy += 820 * dt; p.vx *= 1 - .9 * dt; p.vy *= 1 - .45 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt; if (p.y > Hh + 20) continue; g.fillStyle = p.c; if (p.d) { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillRect(-p.s / 2, -p.s * .3, p.s, p.s * .6 * Math.max(.25, Math.abs(Math.cos(p.r * 1.7)))); g.restore(); } else { g.beginPath(); g.arc(p.x, p.y, p.s * .42, 0, 7); g.fill(); } } requestAnimationFrame(step); })(t0);
  }
  const ICON = { record: 'trophy', goal: 'flame', level: 'trending-up', world: 'palette', hello: 'party-popper' }, NUM = /^-?[\d,]+(?:\.\d+)?$/;
  function count(el, from, to) { const n = s => +String(s).replace(/,/g, ''), a = n(from), b = n(to), dec = (/\.(\d+)$/.exec(String(to)) || ['', ''])[1].length, f = x => x.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: /,/.test(String(to)) }); if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) return; const t0 = performance.now(), D = 900; el.textContent = f(a); (function step(t) { const q = Math.min(1, (t - t0) / D), e = 1 - (1 - q) ** 3; el.textContent = q >= 1 ? String(to) : f(a + (b - a) * e); if (q < 1 && el.isConnected) requestAnimationFrame(step); })(t0); }
  function one(m) {
    return new Promise(done => {
      if (document.hidden) { done(); return; } const d = document.createElement('div'), still = calm(), P = window.FunPlay178, pal = P && P.pal ? P.pal(m.k === 'hello' ? 'wave' : 'flex') : ''; d.id = 'fx8'; d.className = 'fx8 ' + m.k + (still ? ' still' : ''); d.setAttribute('role', 'status');
      d.innerHTML = `<canvas aria-hidden="true"></canvas><i class="fx8-glow" aria-hidden="true"></i><div class="fx8-in">${pal ? `<div class="fx8-pal" aria-hidden="true">${pal}</div>` : `<span class="fx8-ic" aria-hidden="true">${ic(ICON[m.k] || 'sparkles', 44, 1.9)}</span>`}<span class="fx8-t">${esc(m.top || '')}</span><span class="fx8-b"><b>${esc(m.big || '')}</b>${m.unit ? `<small> ${esc(m.unit)}</small>` : ''}</span>${m.name ? `<span class="fx8-n">${esc(m.name)}</span>` : ''}${m.sub ? `<span class="fx8-s">${esc(m.sub)}</span>` : ''}</div>`;
      document.body.appendChild(d); const b = d.querySelector('.fx8-b b'), ms = still ? 2600 : m.ms || 2700; let t = 0, over = false; const end = () => { if (over) return; over = true; gone = null; clearTimeout(t); d.classList.add('out'); setTimeout(() => { d.remove(); done(); }, still ? 0 : 240); }; gone = end;
      requestAnimationFrame(() => { d.classList.add('on'); if (!still) { shower(d.querySelector('canvas'), ms + 200); if (m.from != null && NUM.test(String(m.big)) && NUM.test(String(m.from))) count(b, m.from, m.big); } }); buzz(m.k === 'level' ? 'level' : m.k === 'record' ? 'record' : 'finish'); sound(m.k === 'record' ? 'record' : m.k === 'level' || m.k === 'world' ? 'level' : 'finish'); d.addEventListener('click', end); t = setTimeout(end, ms);
    });
  }
  /** One after the other. */
  const show = l => { l = (Array.isArray(l) ? l : [l]).filter(Boolean).slice(0, 4); for (const m of l) queue = queue.then(() => (F.on() ? one(m) : null)).catch(() => { }); return queue; };
  const back0 = window.appBack; if (back0) window.appBack = function () { if (gone) { gone(); return true; } return back0.apply(this, arguments); };
  const welcome = () => show({ k: 'hello', top: 'Fun mode', big: 'It’s on', sub: 'Pick a colour below' });

  // a record, the moment it happens: the first one of each exercise in a workout fills the screen, the next ones get the usual card
  const seen = new Set(); const recOf = p => { const v = V.parse(p), e = S.getEx(p.ex); return { k: 'record', top: p.kind === 'Strongest set' ? 'Strongest set yet' : 'New record', big: v.now, unit: v.unit, from: v.was || null, name: e ? e.name : 'Exercise', sub: v.was ? `was ${v.was}${v.unit ? ' ' + v.unit : ''}` : '' }; };
  if (V && V.record) {
    const r0 = V.record; V.record = o => { const a = S.data.active, k = (a ? a.id : 'x') + '|' + (o && o.ex); if (!F.on() || !o || seen.has(k)) return r0(o); seen.add(k); show(recOf(o)); };
    const f0 = V.finish; V.finish = function (s, parts, again) {
      const r = f0.apply(this, arguments); if (!F.on() || again) return r; const L = [], T = window.Today, w = T && T.week ? T.week() : null, live = (s.prs || []).some(p => seen.has(s.id + '|' + p.ex)), rec = (s.prs || [])[0];
      if (rec && !live && s.keep !== false) L.push(recOf(rec)); if (w && w.g && w.n === w.g && s.keep !== false && s.start >= A.weekStartOf(Date.now())) L.push({ k: 'goal', top: 'Week’s goal reached', big: String(w.streak > 1 ? w.streak : w.g), unit: w.streak > 1 ? 'weeks in a row' : `of ${w.g} workouts`, from: String(w.streak > 1 ? w.streak - 1 : w.g - 1) });
      const P = window.FunPlay178, up = P && P.levelUp ? P.levelUp(s) : null; if (up) L.push(up); for (const x of F.unlock()) L.push({ k: 'world', top: 'A new colour is open', big: x[1], sub: 'Settings → Fun mode' });
      if (L.length) setTimeout(() => show(L), 650); else { buzz('finish'); sound('finish'); } return r;
    };
  }
  // the workout's page plays its records again
  if (VIEWS.sessionDetail) { const h0 = VIEWS.sessionDetail.html; VIEWS.sessionDetail.html = function (p) { const h = h0.call(this, p); if (!F.on()) return h; const s = S.data.sessions.find(x => x.id === (p || {}).id); if (!s || !(s.prs || []).length) return h; const i = h.lastIndexOf('</div>'); return h + `<button type="button" class="card f8-again" data-act="fxAgain" data-id="${esc(s.id)}">${ic('play', 20, 2)}<span class="grow">Play the record${s.prs.length > 1 ? 's' : ''} again</span></button>`; }; }
  ACT.fxAgain = el => { const s = S.data.sessions.find(x => x.id === el.dataset.id); if (!s) return; const by = new Map(); (s.prs || []).forEach(p => { if (!by.has(p.ex)) by.set(p.ex, p); }); show([...by.values()].slice(0, 3).map(recOf)); };

  // ---------------- a tick, and small touches (76) ----------------
  { const d0 = ACT.setDone; if (d0) ACT.setDone = function (el) { const it = S.data.active && S.data.active.items, n = () => (it || []).reduce((q, i) => q + i.sets.filter(x => x.done).length, 0), a = n(), r = d0.apply(this, arguments); if (F.on() && n() > a) { buzz('tick'); sound('tick'); } return r; }; }
  document.addEventListener('click', e => { if (!F.on() || calm() || !e.target || !e.target.closest) return; const r = e.target.closest('.n-ring, .th-ring, .ring166, #todayTop svg'); if (r && r.animate) r.animate([{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(-7deg) scale(1.05)' }, { transform: 'rotate(6deg) scale(1.05)' }, { transform: 'rotate(-3deg) scale(1.02)' }, { transform: 'rotate(0) scale(1)' }], { duration: 520, easing: 'ease-out' }); }, true);
  let hold = 0; document.addEventListener('pointerdown', e => { clearTimeout(hold); if (!F.on() || calm() || !e.target || !e.target.closest) return; const b = e.target.closest('.bdg svg, .badge svg, .medal, .md svg, .bd-ic svg'); if (b && b.animate) hold = setTimeout(() => { buzz('pop'); b.animate([{ transform: 'perspective(400px) rotateY(0)' }, { transform: 'perspective(400px) rotateY(720deg)' }], { duration: 1100, easing: 'cubic-bezier(.2, .7, .2, 1)' }); }, 420); });
  for (const n of ['pointerup', 'pointercancel', 'pointermove']) document.addEventListener(n, e => { if (n !== 'pointermove' || Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clearTimeout(hold); });

  // pulling a page down: a barbell comes with the finger, goes up when it is far enough, and is pressed while the page is refreshed
  { const p = document.getElementById('ptr'); if (p) p.insertAdjacentHTML('beforeend', '<svg class="ptr8" viewBox="0 0 56 34" aria-hidden="true" focusable="false"><g class="br"><path d="M4 17 H52"/><path class="pl" d="M12 7 V27 M18 10 V24 M44 7 V27 M38 10 V24"/></g></svg>'); }

  // ---------------- its switch on the page ----------------
  F.part(() => `<div class="card f8-card"><h2>Sounds</h2>${F.sw('f8Snd', 'sound', 'Sounds', 'A tick for a set, a rise for a record. Never on silent', !!F.get().snd)}${F.get().snd ? `<div class="f8-try">${[['tick', 'Set'], ['record', 'Record'], ['finish', 'Finish']].map(([k, t]) => `<button type="button" class="btn sm" data-act="fxHear" data-v="${k}">${t}</button>`).join('')}</div>` : ''}</div>`);
  ACT.fxHear = el => { if (!loud()) { window.toast('Your phone is on silent'); return; } sound(el.dataset.v, true); buzz(el.dataset.v); };
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.bind === 'f8Snd') { F.put({ snd: t.checked ? 1 : null }); if (t.checked) sound('record'); F.redo(); } });
  window.FunFx178 = { show, buzz, sound, welcome, recOf, busy: () => !!gone, state: () => ({ playing, ac: ac ? ac.state : '' }), soundOn, TUNES };
})();
