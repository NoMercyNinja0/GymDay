/* GymDay 1.78 · Fun mode: the switch, the colours, a colour for each workout day (fun178.js).
   Off (as it is to start with) GymDay looks and works exactly as before; every page and feature stays where it is with it on. Kept in settings.fun8, so a second
   phone looks the same: { on, w: the world ('mine' = the wheel), h, v, back: the world from before a festival, un: worlds that have been opened, snd, pal (0: no companion) }.
   The other parts: funfx178.js (big moments, sounds, buzz, touches), funplay178.js (companion, plant, levels, quest, words), funclub178.js (stickers, the picture
   builder), story178.js (the month). Each adds its rows to the page with Fun178.part(). window.__fun178 = false, before the page loads: none of it. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, C8 = window.Colour178, N = window.N166; if (!A || !S || !C8 || !N || !N.on() || window.__fun178 === false) return;
  const { ACT, VIEWS, esc } = A, M = S.meta, st = () => S.data.settings, H = document.documentElement, ic = N.ic, B = S.isAndroid ? window.Android : (window.__native || null), has = f => !!B && typeof B[f] === 'function', call = (f, ...a) => { try { return B[f](...a); } catch (e) { return undefined; } };
  const F = () => (st().fun8 && typeof st().fun8 === 'object' ? st().fun8 : {}), on = () => !!F().on, keep = () => S.save(true);
  const put = o => { const n = Object.assign({}, F(), o); for (const k of Object.keys(n)) if (n[k] == null || n[k] === '') delete n[k]; st().fun8 = n; keep(); };

  // ---------------- the worlds: a place on the wheel and how strong ----------------
  // the last four open with what has been done; once open they stay open
  const WORLDS = [['electric', 'Electric', null], ['sunset', 'Sunset', { h: 36, v: 100 }], ['lava', 'Lava', { h: 22, v: 120 }], ['sand', 'Sand', { h: 82, v: 45 }], ['mint', 'Mint', { h: 165, v: 100 }], ['ocean', 'Ocean', { h: 212, v: 100 }], ['grape', 'Grape', { h: 300, v: 110 }], ['mono', 'Mono', { h: 253, v: 0 }],
    ['gold', 'Gold', { h: 92, v: 115 }, 100, 'workouts'], ['steel', 'Steel', { h: 253, v: 32 }, 25, 'records'], ['neon', 'Neon', { h: 332, v: 130 }, 12, 'weeks in a row']];
  // days with a world of their own, offered on those days and never switched on by themselves: [from, to] as month and day, or one entry for each year
  const FEST = [['newyear', 'New Year', { h: 285, v: 120 }, ['12-31', '01-01']], ['pongal', 'Pongal', { h: 74, v: 115 }, ['01-14', '01-17']], ['republic', 'Republic Day', { h: 55, v: 115 }, ['01-26', '01-26']], ['independence', 'Independence Day', { h: 55, v: 115 }, ['08-15', '08-15']], ['christmas', 'Christmas', { h: 28, v: 105 }, ['12-24', '12-25']],
    ['diwali', 'Diwali', { h: 80, v: 125 }, { 2027: ['10-28', '10-30'], 2028: ['10-16', '10-18'], 2029: ['11-04', '11-06'], 2030: ['10-25', '10-27'] }], ['holi', 'Holi', { h: 345, v: 130 }, { 2027: ['03-21', '03-23'], 2028: ['03-10', '03-11'], 2029: ['02-28', '03-01'], 2030: ['03-19', '03-20'] }], ['eid', 'Eid', { h: 160, v: 115 }, { 2027: ['03-09', '03-11'], 2028: ['02-26', '02-28'], 2029: ['02-14', '02-16'], 2030: ['02-04', '02-06'] }]];
  const two = n => (n < 10 ? '0' : '') + n, md = d => `${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  function feast(t) { const d = new Date(t || Date.now()), k = md(d), f = FEST.find(x => { const r = Array.isArray(x[3]) ? x[3] : x[3][d.getFullYear()]; return !!r && (r[0] <= r[1] ? k >= r[0] && k <= r[1] : k >= r[0] || k <= r[1]); }); return f || null; }
  const worldOf = id => WORLDS.find(w => w[0] === id) || FEST.find(w => w[0] === id) || null;
  // what opens a world: counted in the log
  const count = { workouts: () => S.data.sessions.length, records: () => S.data.sessions.reduce((n, s) => n + new Set((s.prs || []).map(p => p.ex)).size, 0),
    'weeks in a row': () => { const g = st().weekGoal == null ? 3 : +st().weekGoal || 0; if (!g || !S.data.sessions.length) return 0; let best = 0, run = 0; const first = Math.min(...S.data.sessions.map(s => s.start)), now = Date.now(); for (let b = 0; b < 520; b++) { const a = A.weekStartOf(now, b), z = b ? A.weekStartOf(now, b - 1) : Infinity; if (z <= first) break; if (A.doneIn(a, z) >= g) { run++; best = Math.max(best, run); } else run = 0; } return best; } };
  const open = w => !w[3] || Array.isArray(w[3]) || typeof w[3] === 'object' || !!(F().un || {})[w[0]] || count[w[4]]() >= w[3];
  /** Worlds that are open for the first time: kept, so that a deleted workout never closes one. */
  function unlock() { const un = Object.assign({}, F().un), fresh = WORLDS.filter(w => w[3] && !un[w[0]] && count[w[4]]() >= w[3]); if (!fresh.length) return []; fresh.forEach(w => { un[w[0]] = Date.now(); }); put({ un }); return fresh; }

  // ---------------- the look that is chosen ----------------
  const phoneCol = () => { const c = has('phoneAccent') ? String(call('phoneAccent') || '') : ''; return /^#[0-9a-f]{6}$/i.test(c) ? { h: Math.round(C8.hueOf(...[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)))), v: 100 } : null; };
  function look() {
    const f = F(); if (!f.on) return null; if (f.w === 'mine') return C8.tidy({ h: f.h, v: f.v }); if (f.w === 'phone') return phoneCol(); const w = worldOf(f.w); if (!w) return null;
    return FEST.includes(w) && feast() !== w ? (worldOf(f.back) || [0, 0, null])[2] : w[2];
  }
  let shown = null; const same = (a, b) => (a ? a.h + '/' + a.v : '') === (b ? b.h + '/' + b.v : '');
  function apply(first) {
    if (on()) H.dataset.fun = '1'; else delete H.dataset.fun; const l = look(); C8.set(l); const was = shown; shown = C8.now(); toPhone(); if (window.Look && !(first && !shown)) window.Look.apply(); return !same(was, shown);          // (the phone first: Look.apply has it paint what stands around the page)
  }
  // the phone's own things in GymDay's colour: the widgets and the workout card (Android), for later pictures of them
  let sent = null; function toPhone() { if (!has('funLook')) return; const K = window.K178, j = shown ? JSON.stringify({ a: K('#3D9BFF'), a2: K('#22E3FF'), al: K('#1565E0'), al2: K('#0B84BC'), h: shown.h, v: shown.v }) : ''; if (j !== sent) { sent = j; call('funLook', j); } }

  // ---------------- the page ----------------
  const parts = []; let wheelOn = false, tmp = null;
  const pair = l => { const t = c => 'rgb(' + C8.turn(...c, l ? l.h - C8.HOME : 0, l ? l.v / 100 : 1).join(',') + ')'; return `background:linear-gradient(135deg, ${t([0x22, 0xE3, 0xFF])}, ${t([0x3D, 0x8B, 0xFF])})`; };
  const NAMES = [[12, 'pink'], [34, 'red'], [62, 'orange'], [82, 'amber'], [112, 'yellow'], [142, 'lime'], [172, 'green'], [198, 'teal'], [232, 'cyan'], [272, 'blue'], [312, 'violet'], [350, 'magenta'], [360, 'pink']], nameOf = h => (NAMES.find(n => h <= n[0]) || NAMES[0])[1];
  const row = (act, icon, t, s, v) => `<button type="button" class="f8-row" data-act="${act}"><span class="f8-i">${ic(icon, 22, 1.9)}</span><span class="grow"><b>${t}</b><span class="f8-s">${s}</span></span>${v ? `<span class="f8-v">${v}</span>` : ''}${ic('chevR', 20, 2, 'n-chev')}</button>`;
  const sw = (bind, icon, t, s, y) => `<label class="row f8-row"><span class="f8-i">${ic(icon, 22, 1.9)}</span><span class="grow"><b>${t}</b><span class="f8-s">${s}</span></span><input type="checkbox" data-bind="${bind}" ${y ? 'checked' : ''}></label>`;
  const chosen = () => { const f = F(), w = f.w || 'electric', x = worldOf(w); return x && FEST.includes(x) && feast() !== x ? f.back || 'electric' : w; };
  function swatch(w, k) { const o = open(w), y = k === w[0], left = o ? '' : `${w[3]} ${w[4]}`; return `<button type="button" class="f8-w${y ? ' on' : ''}${o ? '' : ' shut'}" data-act="f8World" data-v="${w[0]}" aria-pressed="${y}" aria-label="${esc(w[1])}${o ? '' : `, opens with ${left}`}"><i style="${pair(w[2])}">${o ? (y ? ic('check', 24, 3) : '') : ic('lock', 20, 2.2)}</i><span>${esc(w[1])}</span>${left ? `<small>${left}</small>` : ''}</button>`; }
  function wheelHtml() {
    const l = tmp || (F().w === 'mine' ? C8.tidy(F()) : null) || C8.now() || { h: C8.HOME, v: 100 }; tmp = l; const c = (h, v) => 'rgb(' + C8.turn(0x3D, 0x9B, 0xFF, h - C8.HOME, v / 100).join(',') + ')', ring = v => `conic-gradient(${Array.from({ length: 37 }, (_, i) => c(i * 10, v)).join(',')})`;
    return `<div class="f8-wheel" id="f8Wheel"><div class="f8-ring" role="slider" tabindex="0" aria-label="Colour" aria-valuemin="0" aria-valuemax="359" aria-valuenow="${l.h}" aria-valuetext="${nameOf(l.h)}" style="background:${ring(Math.max(40, l.v))}"><b class="f8-hub" style="${pair(l)}"></b><i class="f8-knob" style="transform:rotate(${l.h}deg) translateY(-94px);background:${c(l.h, l.v)}"></i></div>
      <label class="f8-soft"><span>Soft</span><input type="range" id="f8Soft" min="0" max="130" step="5" value="${l.v}" aria-label="Soft to vivid"><span>Vivid</span></label><p class="small muted f8-note">Words stay as easy to read in every colour. Green, amber and red keep their meaning.</p></div>`;
  }
  const paintWheel = () => { const b = document.getElementById('f8Wheel'); if (!b) return; const t = document.createElement('div'); t.innerHTML = wheelHtml(); const n = t.firstElementChild, r0 = b.querySelector('.f8-ring'), r1 = n.querySelector('.f8-ring'); r0.setAttribute('style', r1.getAttribute('style')); for (const a of ['aria-valuenow', 'aria-valuetext']) r0.setAttribute(a, r1.getAttribute(a)); for (const q of ['.f8-hub', '.f8-knob']) b.querySelector(q).setAttribute('style', n.querySelector(q).getAttribute('style')); };
  VIEWS.fun = {
    html() {
      const f = F(), y = on(); let h = `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Fun mode</h1></div></div><div class="set-page">
        <div class="card f8-card">${sw('f8On', 'party-popper', 'Fun mode', y ? 'On. Every page is where it was' : 'The same GymDay, livelier', y)}</div>`;
      if (!y) return h + `<div class="card f8-card f8-what"><h2>What it brings</h2>${[['palette', 'Any colour', 'Ready-made worlds, or your own from a wheel'], ['trophy', 'Bigger moments', 'For a record, a milestone, a week’s goal'], ['sparkles', 'A companion and a daily quest', 'A small friend on Today, one small thing to try'], ['trending-up', 'Levels, stickers, your own picture', 'And your month as a story']].map(([i, t, s]) => `<div class="f8-row"><span class="f8-i">${ic(i, 22, 1.9)}</span><span class="grow"><b>${t}</b><span class="f8-s">${s}</span></span></div>`).join('')}<p class="small muted f8-note">Switch it off again at any time: nothing you logged changes.</p></div>${iconCard()}</div>`;
      const k = chosen(), fe = feast(), ph = phoneCol(), days = S.data.days.length, mine = F().w === 'mine' ? C8.tidy(F()) : null;
      h += `<div class="card f8-card"><h2>Colour</h2><div class="f8-ws">${fe ? swatch(fe, k).replace('</span></button>', '</span><small>today</small></button>') : ''}${WORLDS.map(w => swatch(w, k)).join('')}
        <button type="button" class="f8-w${k === 'mine' ? ' on' : ''}" data-act="f8Mine" aria-pressed="${k === 'mine'}" aria-expanded="${wheelOn}"><i class="f8-any"${mine ? ` style="${pair(mine)}"` : ''}>${k === 'mine' ? ic('check', 24, 3) : ic('palette', 22, 2)}</i><span>Your own</span></button>${ph ? `<button type="button" class="f8-w${k === 'phone' ? ' on' : ''}" data-act="f8World" data-v="phone" aria-pressed="${k === 'phone'}"><i style="${pair(ph)}">${ic(k === 'phone' ? 'check' : 'smartphone', 22, k === 'phone' ? 3 : 2)}</i><span>Like my phone</span></button>` : ''}</div>${wheelOn ? wheelHtml() : ''}
        ${days ? row('f8Days', 'calendar', 'A colour for each workout day', 'On the day, in the calendar and on its workouts', days ? S.data.days.filter(d => d.hue != null).length || '' : '') : ''}</div>`;
      for (const p of parts) { try { h += p() || ''; } catch (e) { setTimeout(() => { throw e; }, 0); } } return h + iconCard() + '</div>';
    },
    leave() { wheelOn = false; tmp = null; }
  };
  // ---------------- GymDay's sign on the home screen, in the eight ready-made colours (81) ----------------
  const ICONS = ['electric', 'sunset', 'lava', 'sand', 'mint', 'ocean', 'grape', 'mono'], iconNow = () => (has('appIcon') ? String(call('appIcon', '') || '') : '');
  const signOf = id => { const l = worldOf(id)[2], c = (r, g, b) => 'rgb(' + C8.turn(r, g, b, l ? l.h - C8.HOME : 0, l ? l.v / 100 : 1).join(',') + ')'; return `<svg viewBox="0 0 108 108" aria-hidden="true" focusable="false"><rect width="108" height="108" fill="${c(5, 8, 15)}"/><g transform="translate(-8 -8) scale(1.15)"><g fill="${c(0x3D, 0x9B, 0xFF)}"><path d="M38 51h32v6H38z"/><rect x="28" y="42" width="12" height="24" rx="2"/><rect x="68" y="42" width="12" height="24" rx="2"/></g><g fill="${c(0x22, 0xE3, 0xFF)}"><rect x="19" y="46" width="10" height="16" rx="2"/><rect x="79" y="46" width="10" height="16" rx="2"/></g></g></svg>`; };
  const iconCard = () => { const n = iconNow(); return n && (on() || n !== 'electric') ? `<div class="card f8-card"><h2>On your home screen</h2><button type="button" class="f8-row" data-act="f8Icon"><span class="f8-sg">${signOf(ICONS.includes(n) ? n : 'electric')}</span><span class="grow"><b>App icon</b><span class="f8-s">In eight colours</span></span><span class="f8-v">${esc(worldOf(ICONS.includes(n) ? n : 'electric')[1])}</span>${ic('chevR', 20, 2, 'n-chev')}</button></div>` : ''; };
  const iconSheet = want => { const n = iconNow(), ios = !!window.GYMDAY_IOS; want = want || n; A.openSheet(`<h2>App icon</h2><div class="f8-ics" role="group" aria-label="App icon">${ICONS.map(i => `<button type="button" class="${i === want ? 'on' : ''}" data-act="f8IconPick" data-v="${i}" aria-pressed="${i === want}"><i>${signOf(i)}</i><span>${worldOf(i)[1]}</span></button>`).join('')}</div>${want !== n && !ios ? '<p class="small muted mt12">GymDay closes to change it. Open it again from your apps. Some home screens drop the old icon: drag the new one there from your apps.</p>' : ''}<button type="button" class="btn primary block mt12" data-act="f8IconSet" data-v="${want}"${want === n ? ' disabled' : ''}>Use this icon</button>`); };
  ACT.f8Icon = () => iconSheet(); ACT.f8IconPick = el => iconSheet(el.dataset.v);
  ACT.f8IconSet = el => { const v = el.dataset.v; if (!ICONS.includes(v)) return; if (S.data.active && !window.GYMDAY_IOS) { window.toast('Finish your workout first'); return; } S.save(true); A.closeSheet(); setTimeout(() => { call('appIcon', v); if (A.top().name === 'fun') redo(); }, 260); };
  window.__iconIs = () => { if (A.top().name === 'fun') redo(); };          // (iPhone: it has changed, or iOS said no)

  const redo = () => { const y = window.scrollY; A.rerender(); window.scrollTo(0, y); };
  ACT.f8Open = () => A.go('fun', {});
  ACT.f8World = el => {
    const id = el.dataset.v, w = worldOf(id); if (id !== 'phone' && !w) return; if (w && !FEST.includes(w) && !open(w)) { const n = count[w[4]](); window.toast(`${w[1]} opens with ${w[3]} ${w[4]}. You have ${n}`); return; }
    const o = { w: id === 'electric' ? null : id }; if (w && FEST.includes(w)) o.back = FEST.some(x => x[0] === F().w) ? F().back : F().w || null; else o.back = null; wheelOn = false; tmp = null; put(o); apply(); redo();
  };
  ACT.f8Mine = () => { wheelOn = !wheelOn; tmp = null; if (wheelOn && F().w !== 'mine' && C8.tidy(F())) { put({ w: 'mine', back: null }); apply(); } redo(); const e = document.getElementById('f8Wheel'); if (e) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  const settle = () => { if (!tmp) return; put({ w: 'mine', h: tmp.h, v: tmp.v, back: null }); apply(); const l = tmp; redo(); tmp = l; };
  // a finger on the wheel: the wheel and its middle follow at once, the whole app when the finger is lifted
  let drag = 0; const angle = (r, e) => { const q = r.getBoundingClientRect(); return (Math.round(Math.atan2(e.clientY - q.top - q.height / 2, e.clientX - q.left - q.width / 2) * 180 / Math.PI) + 450) % 360; };
  document.addEventListener('pointerdown', e => { const r = e.target && e.target.closest && e.target.closest('.f8-ring'); if (!r || e.button > 0) return; drag = e.pointerId || 1; try { r.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } tmp = { h: angle(r, e), v: tmp ? tmp.v : 100 }; paintWheel(); e.preventDefault(); });
  document.addEventListener('pointermove', e => { if (!drag) return; const r = document.querySelector('.f8-ring'); if (!r) { drag = 0; return; } const h = angle(r, e); if (!tmp || tmp.h !== h) { tmp = { h, v: tmp ? tmp.v : 100 }; paintWheel(); } });
  const lift = () => { if (!drag) return; drag = 0; settle(); }; document.addEventListener('pointerup', lift); document.addEventListener('pointercancel', lift);
  document.addEventListener('keydown', e => { const r = e.target && e.target.closest && e.target.closest('.f8-ring'); if (!r) return; const s = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 }[e.key]; if (!s) return; e.preventDefault(); tmp = { h: ((tmp || { h: C8.HOME }).h + s + 360) % 360, v: tmp ? tmp.v : 100 }; settle(); const n = document.querySelector('.f8-ring'); if (n) n.focus({ preventScroll: true }); });
  document.addEventListener('input', e => { if (e.target && e.target.id === 'f8Soft' && tmp) { tmp = { h: tmp.h, v: +e.target.value }; paintWheel(); } });
  document.addEventListener('change', e => {
    const t = e.target; if (!t) return; if (t.id === 'f8Soft') { if (tmp) { tmp = { h: tmp.h, v: +t.value }; settle(); } return; } if (!t.dataset || t.dataset.bind !== 'f8On') return;
    put({ on: t.checked ? 1 : null }); apply(); if (t.checked) unlock(); redo(); if (t.checked && window.FunFx178) window.FunFx178.welcome();
  });

  // ---------------- a colour for each workout day (66) ----------------
  const HUES = [350, 25, 55, 90, 130, 165, 200, 235, 270, 310], hueCol = (h, light) => { const c = light ? C8.turn(0x15, 0x65, 0xE0, h - 258, 1) : C8.turn(0x5C, 0xB0, 0xFF, h - 246, 1); return `rgb(${c.join(',')})`; }, isL = () => H.dataset.theme === 'light';
  const dayOf = d => (typeof d === 'string' ? S.getDay(d) : d), dot = (d, cls) => { d = on() && d ? dayOf(d) : null; return d && d.hue != null ? `<i class="f8-dot${cls ? ' ' + cls : ''}" style="background:${hueCol(+d.hue, isL())}" aria-hidden="true"></i>` : ''; };
  VIEWS.funDays = { html() { return `<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Your days’ colours</h1><div class="sub">Shown on the day, in the calendar and on its workouts</div></div></div>${S.data.days.map(d => `<div class="card f8-day"><b>${dot(d)}${esc(d.name)}</b><div class="f8-hs" role="group" aria-label="Colour of ${esc(d.name)}">${HUES.map(h => `<button type="button" class="${+d.hue === h && d.hue != null ? 'on' : ''}" data-act="f8Hue" data-id="${esc(d.id)}" data-v="${h}" aria-pressed="${+d.hue === h && d.hue != null}" aria-label="${nameOf(h)}"><i style="background:${hueCol(h, isL())}"></i></button>`).join('')}<button type="button" class="${d.hue == null ? 'on' : ''}" data-act="f8Hue" data-id="${esc(d.id)}" data-v="" aria-pressed="${d.hue == null}" aria-label="No colour"><i class="no">${ic('close', 16, 2.4)}</i></button></div></div>`).join('') || '<div class="card"><p class="small muted">You have no workout days yet.</p></div>'}`; } };
  ACT.f8Days = () => A.go('funDays', {}); ACT.f8Hue = el => { const d = S.getDay(el.dataset.id); if (!d) return; if (el.dataset.v === '') delete d.hue; else d.hue = +el.dataset.v; S.save(true); redo(); };

  // ---------------- the row in Settings, and when it looks again ----------------
  const SR = () => { const K = window.SetKit, w = chosen(), n = w === 'mine' ? 'Your own colour' : w === 'phone' ? 'Your phone’s colour' : (worldOf(w) || ['', 'Electric'])[1]; return `<button type="button" class="card set-card f8-set" data-act="f8Open"><span class="row">${K && K.tile ? K.tile(K.has && K.has('party-popper') ? 'party-popper' : 'sparkles') : ''}<span class="grow"><span class="set-t">Fun mode</span><span class="xs dim">${on() ? `On · ${esc(n)}` : 'Any colour, big moments, a companion, a daily quest'}</span></span><span class="chev">›</span></span></button>`; };
  if (window.Look) { const s0 = window.Look.settingsCard; window.Look.settingsCard = function () { return SR() + s0.apply(this, arguments); }; }
  { const a0 = A.afterRender; A.afterRender = function () { const r = a0 ? a0.apply(this, arguments) : undefined; if (!same(look(), shown) || on() !== (H.dataset.fun === '1')) { if (apply()) setTimeout(() => A.rerender(), 0); } return r; }; }          // changed on another phone; a festival that is over
  apply(true);
  window.Fun178 = { on, put, get: F, look, apply, part: f => parts.push(f), row, sw, redo, feast, WORLDS, FEST, count, open, unlock, dot, hueCol, HUES, nameOf, pair, chosen };
})();
