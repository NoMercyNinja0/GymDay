/* GymDay 1.81 · "Cards or lists?" (look181.js, look181.css).
   One page, once: two small phones side by side, each playing the person's own Today, as cards and as the long page. What is tapped is chosen. Later the same page stands
   in Settings, Look, with a switch for each of the four places. Kept: settings.cards = { t: 1, w: 1, a: 1, x: 1 } (cards181.js); that it was asked: meta.look81. */
(function () {
  'use strict';
  const A = window.App, S = window.Store, N = window.N166, C = window.Cards181; if (!A || !S || !N || !C || !C.preview) return;
  const { ACT, VIEWS, esc } = A, D = S.data, M = S.meta, { ic } = N, st = () => D.settings, $ = q => document.querySelector(q);
  const PLACES = [['t', 'Today', 'What is next, food, sleep'], ['w', 'During a workout', 'One set on each screen'], ['a', 'After a workout', 'Numbers, records, badges'], ['x', 'Exercises', 'Swipe through the Library']];
  const now = () => st().cards || {}, any = () => PLACES.some(p => now()[p[0]]); let pick = 'cards';
  const all = v => { const c = {}; if (v) PLACES.forEach(p => { c[p[0]] = 1; }); st().cards = c; S.save(true); };

  // ---------------- the two small phones: the real pages, made small
  const clean = h => h.replace(/\sid="[^"]*"/g, '').replace(/\sdata-act="[^"]*"/g, '').replace(/<button/g, '<span').replace(/<\/button>/g, '</span>').replace(/<(input|select|textarea)\b[^>]*>/g, '');          // (shown, not used: no taps, and no second element with the same name)
  function phone(kind) {
    const L = kind === 'cards' ? C.preview() : [], h = kind === 'cards' ? `<div class="rl lk-s">${L.map(clean).join('')}</div>` : `<div class="lk-l">${clean(C.listPreview())}</div>`;
    return `<div class="lk-ph ${kind}" aria-hidden="true" inert><div class="lk-in">${h}</div></div>`;
  }
  const opt = (v, t, s) => `<div class="lk-c${pick === v ? ' on' : ''}" role="radio" tabindex="0" aria-checked="${pick === v}" aria-label="${t}. ${s}" data-act="lkPick" data-v="${v}">${phone(v)}<b>${t}</b><span class="lk-s1">${s}</span><i class="lk-k" aria-hidden="true">${ic('check', 18, 3)}</i></div>`;
  // the small phones: two fifths of a real one, or what the screen has room for, so that the button below them is in view
  const flat = () => innerWidth > innerHeight && innerHeight < 500;
  const zoom = () => { const c = (Math.min(innerWidth, 560) - 32 - 12) / 2 - 26, f = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs')) || 1; return Math.max(.2, Math.min(.4, c / 354, flat() ? .25 : (innerHeight - 330 * f) / 640)).toFixed(3); };
  const fit = () => { const b = $('.lk-go'), g = $('.lk-2'); if (!b || !g) return; const over = b.getBoundingClientRect().bottom + 10 - innerHeight; if (over > 0) g.style.setProperty('--z', Math.max(.17, parseFloat(getComputedStyle(g).getPropertyValue('--z')) - over / 640).toFixed(3)); };
  window.addEventListener('resize', () => { if ($('.lk-x')) A.rerender(); });
  const two = () => `<div class="lk-2${flat() ? ' flat' : ''}" style="--z:${zoom()}" role="radiogroup" aria-label="Cards or lists">${opt('cards', 'Cards', 'One thing at a time. Swipe up for the next.')}${opt('list', 'Lists', 'Everything on one page. Scroll down.')}</div>`;
  // the cards go up one by one, with a rest on each; the long page rolls down and back up
  function play() {
    fit();     if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; const c = $('.lk-s'), l = $('.lk-l'); if (!c || !l || !c.animate || c.__on) return; c.__on = 1;
    const n = c.children.length, k = [], E = 'cubic-bezier(.4, 0, .2, 1)'; for (let i = 0; i < n; i++) { const y = `translateY(${-640 * i}px)`; k.push({ transform: y, offset: i / n, easing: E }, { transform: y, offset: (i + .74) / n, easing: E }); } k.push({ transform: 'none', offset: 1 });
    if (n > 1) c.animate(k, { duration: n * 2300, iterations: Infinity }); const y = Math.max(0, l.scrollHeight - 600); if (y > 40) l.animate([{ transform: 'none', offset: 0, easing: E }, { transform: 'none', offset: .12, easing: E }, { transform: `translateY(${-y}px)`, offset: .5, easing: E }, { transform: `translateY(${-y}px)`, offset: .62, easing: E }, { transform: 'none', offset: 1 }], { duration: 8600, iterations: Infinity });
  }
  VIEWS.look81 = {
    noNav: true,
    html(p) {
      const set = !!(p && p.set); if (set) pick = any() ? 'cards' : 'list';
      setTimeout(play, 60); return `<div class="lk-x${set ? ' set' : ''}">${set ? '<div class="top"><button type="button" class="back" data-act="back" aria-label="Back">‹</button><div class="grow"><h1>Cards or lists</h1></div></div>' : '<h1 class="lk-h">Cards or lists?</h1><p class="lk-p">You can change it any time in Settings.</p>'}${two()}
        ${set ? `<div class="card set-card lk-r">${PLACES.map(([k, t, s]) => `<div class="row"><div class="grow"><div class="lk-t">${t}</div><div class="xs dim">${s}</div></div><input type="checkbox" data-bind="lk81" data-k="${k}" aria-label="${t} as cards"${now()[k] ? ' checked' : ''}></div>`).join('')}</div>` : `<button type="button" class="btn primary lk-go" data-act="lkGo"><span>${pick === 'cards' ? 'Use cards' : 'Use lists'}</span></button>`}</div>`;
    },
  };
  const say = v => { document.querySelectorAll('.lk-c').forEach(b => { const on = b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); };
  ACT.lkPick = el => {
    pick = el.dataset.v; say(pick); const g = $('.lk-go span'); if (g) { g.textContent = pick === 'cards' ? 'Use cards' : 'Use lists'; return; }
    all(pick === 'cards'); document.querySelectorAll('[data-bind="lk81"]').forEach(c => { c.checked = !!now()[c.dataset.k]; }); window.toast(pick === 'cards' ? 'Cards everywhere' : 'Lists everywhere');
  };
  document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset || t.dataset.bind !== 'lk81') return; const c = Object.assign({}, now()); if (t.checked) c[t.dataset.k] = 1; else delete c[t.dataset.k]; st().cards = c; S.save(true); pick = any() ? 'cards' : 'list'; say(pick); });
  ACT.lkGo = () => { all(pick === 'cards'); M.look81 = { ok: Date.now(), v: pick }; S.saveMeta(); A.setRoot('days'); window.scrollTo(0, 0); };
  ACT.lkOpen = () => A.go('look81', { set: 1 });

  // ---------------- asked once: when GymDay has just been opened on Today and nothing else is on the screen
  const due = () => !M.look81 && !(st().cards && typeof st().cards === 'object') /* (answered on another phone of this account) */ && window.__noLook81 !== true && (!navigator.webdriver || window.__look81 === true) && (S.hasData() || D.days.length > 0) && !(M.setup && !M.setup.end) && !(window.Setup178 && window.Setup178.due && window.Setup178.due());
  const covered = () => { const h = $('#hello166'), s = $('#sheet'); return document.hidden || (s && !s.classList.contains('hidden')) || !!(h && !h.classList.contains('go') && h.getClientRects().length) || !!$('#wait:not(.gone), #lock, #lightbox, #aiAsk, .welcome, .auth, .auth2'); };
  let tries = 0, opened = false; function look() { if (!due() || tries++ > 300) return; if (D.active || covered() || A.depth() !== 1 || A.top().name !== 'days') { setTimeout(look, 400); return; } pick = 'cards'; A.go('look81'); }
  const after0 = A.afterRender; A.afterRender = function () { const r = after0 ? after0.apply(this, arguments) : undefined; if (!opened) { opened = true; setTimeout(look, 700); } return r; };

  // Settings, Look: one row
  const set0 = VIEWS.settings.html; VIEWS.settings.html = function (p) {
    const h = set0.call(this, p), K = window.SetKit, n = PLACES.filter(x => now()[x[0]]), t = n.length === PLACES.length ? 'Cards everywhere' : n.length ? `Cards: ${n.map(x => x[1].toLowerCase()).join(', ')}` : 'Lists everywhere';
    return h.replace(/(<div class="card set-card"><h3>Look<\/h3>)/, `$1<div class="list-item set-nav" data-act="lkOpen" role="button" tabindex="0">${K ? K.tile('sparkles') : ''}<div class="grow"><div class="set-t">Cards or lists</div><div class="xs dim">${esc(t)}</div></div><span class="chev">›</span></div>`);
  };
  /** Do it for me: "show my workout as cards", "lists everywhere". What was asked for is set at once; { ok, did, text } or null when the name is about something else. */
  function byName(name, value) {
    const n = String(name || '').toLowerCase(), v = String(value == null ? '' : value).toLowerCase(), w = n + ' ' + v; if (!/\b(cards?|lists?)\b/.test(w) || /food list|shopping|report card|share card|check ?list/.test(w)) return null;
    const P = PLACES.filter(([k]) => ({ t: /\btoday|home ?page|home screen|first page\b/, w: /\b(during|my|the|a)? ?workouts?\b(?! summary)|\bsets?\b|\btraining\b/, a: /\bafter\b|summary|finish/, x: /\bexercises?\b|library|feed/ })[k].test(n)), af = P.find(p => p[0] === 'a'), L = af ? P.filter(p => p[0] !== 'w') : P;
    const off = /\blists?\b/.test(v) || /^(off|no|false|0|disable|disabled)$/.test(v.trim()) || (!v.trim() && /\blists?\b/.test(n) && !/\bcards?\b/.test(n)), c = Object.assign({}, now()), to = L.length ? L : PLACES, was = to.filter(p => !!c[p[0]] === !off).length === to.length, where = L.length ? L.map(p => p[1]).join(' and ') : 'Everywhere';
    if (was) return { ok: true, text: `${where}: ${off ? 'lists' : 'cards'} already.` }; for (const p of to) { if (off) delete c[p[0]]; else c[p[0]] = 1; } st().cards = c; M.look81 = M.look81 || { ok: Date.now(), v: off ? 'list' : 'cards' }; S.saveMeta(); S.save(true); if (A.depth() === 1) A.rerender();
    return { ok: true, did: `${where}: ${off ? 'lists' : 'cards'}`, text: `${where} ${L.length === 1 || !L.length ? 'is' : 'are'} shown as ${off ? 'lists' : 'cards'} now. Settings, Look, Cards or lists changes it.` };
  }
  window.Look181 = { due, all, any, byName };
})();
