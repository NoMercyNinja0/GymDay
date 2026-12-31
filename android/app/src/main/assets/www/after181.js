/* GymDay 1.81 · After a workout as cards (after181.js, after181.css): the same pieces as the long page (anim166.js, and what app.js adds to it), one thing on each screen
   and a swipe up to the next. First that it is saved, with its numbers; then what was lifted, a record, the badges, how it felt, the muscles, the calories, and how it
   compares. Share and Close stay at the bottom. settings.cards.a = 1 (cards181.js); without it, the long page. */
(function () {
  'use strict';
  const A = window.App, V = window.Anim166, C = window.Cards181, N = window.N166; if (!A || !V || !V.finish || !C || !N) return;
  const $ = q => document.querySelector(q), { ic } = N, calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const box = () => $('#fn81'), H = () => { const b = box(); return b ? b.clientHeight : 0; };
  // a screen with more on it than the phone is high is longer: one scrolls on in it, then to the next
  const scr = () => { const b = box(); return b ? [...b.children] : []; }, topOf = k => { const l = scr(); return l[k] ? l[k].offsetTop - l[0].offsetTop : 0; }, idx = () => { const b = box(), y = b.scrollTop + H() * .5, l = scr(); let k = 0; l.forEach((e, i) => { if (topOf(i) <= y) k = i; }); return k; };
  let at = 0, of = '';          // (the screen in view, for when the page is drawn again: after Share, or a number that was typed)

  // which pieces stand together: a big one alone; a line that belongs to the one before it with it; the cool-down with the question how it felt
  function plan(kids, h) {
    const L = [], put = (e, fresh) => { if (fresh || !L.length) L.push([]); L[L.length - 1].push(e); }, high = l => l.reduce((n, e) => n + e.offsetHeight + 12, 0); let cool = null;
    for (const e of kids) {
      if (e.id === 'finHero') put(e, true);
      else if (e.id === 'poFin' || e.matches('.fn8-b')) L.length ? L[0].push(e) : put(e, true);          // (a club's row comes in later: on the first screen)
      else if (e.matches('.cd-open')) cool = e;
      else if (e.matches('.wk12, .rl7-rec')) put(e, false);
      else if (e.matches('.mc166, .cp166') && L.length > 1 && !L[L.length - 1].some(q => q.matches('.fe166, .mw166')) && high(L[L.length - 1]) + e.offsetHeight < h * (e.matches('.cp166') ? .96 : .84)) put(e, false);
      else { put(e, true); if (e.matches('.mc166') && e.querySelector('.mr166') && !/^Goal/.test(e.textContent.trim())) { const t = document.createElement('h3'); t.className = 'f81-h'; t.textContent = 'More records'; L[L.length - 1].unshift(t); } }
    }
    if (cool) { const f = L.find(l => l.some(e => e.matches('.fe166'))); if (f) f.push(cool); else L.push([cool]); }
    return L;
  }
  // the question stays a question once it is answered (the long page says "Your own rating." there); what the watch said stands small below it
  function feelHead() { const c = $('.f81 .feel > .xs'); if (!c) return; const t = c.textContent; if (/^Your own/.test(t)) c.textContent = 'How did it feel?'; else if (/^From your watch/.test(t)) { c.textContent = 'How did it feel?'; const m = document.createElement('small'); m.textContent = t; c.appendChild(m); } }
  // a screen whose things are higher than it (a small phone, large text) gets smaller letters and gaps; what is still too much makes it longer
  function fits() { const b = box(); if (!b) return; b.style.marginBottom = ''; { const y = b.getBoundingClientRect().height; b.style.marginBottom = (y - Math.floor(y + .001)).toFixed(3) + 'px'; }          /* a whole number high: a thin line of the screen before stood at the top */ const h = H(); scr().forEach(q => { q.style.minHeight = ''; q.classList.remove('tight'); if (q.offsetHeight > h + 1) q.classList.add('tight'); const y = q.getBoundingClientRect().height; if (y > h + .01) q.style.minHeight = Math.ceil(y - .001) + 'px'; }); const u = $('.f81-u'), f = scr()[0], z = u && f && f.querySelector('.fn8-b'); if (u && f && (f.offsetHeight > h + 1 || (z && z.offsetWidth && z.getBoundingClientRect().bottom > u.getBoundingClientRect().top + 6))) u.remove(); }          /* (no room for the arrow under the last words: the dots at the right say it too) */
  window.addEventListener('resize', () => { const b = box(); if (!b) return; const k = at; fits(); b.classList.add('jump'); b.scrollTop = topOf(k); requestAnimationFrame(() => b.classList.remove('jump')); });
  if (A.ACT.feelSet) { const s0 = A.ACT.feelSet; A.ACT.feelSet = function () { const r = s0.apply(this, arguments); feelHead(); return r; }; }
  function wrap(s, again) {
    const p = $('#sheet .panel.fp166'), foot = p && p.querySelector(':scope > .ff166'), hero = $('#finHero'); if (!p || !foot || !hero) return;
    const kids = [...p.children].filter(e => e !== foot && !e.matches('.handle, h2.sr-only')), b = document.createElement('div'); p.querySelectorAll('details.mw166').forEach(d => { d.open = true; });
    p.classList.add('f81'); const room = Math.max(320, p.clientHeight - foot.offsetHeight - 20), L = plan(kids, room);
    b.className = 'f81-b'; b.id = 'fn81'; b.tabIndex = -1; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Your workout, one thing on each screen');
    L.forEach((l, i) => { const q = document.createElement('section'), n = document.createElement('div'); q.className = 'f81-p' + (i ? '' : ' first') + (l.some(e => e.matches('.play166')) ? ' full' : ''); n.className = 'f81-n'; q.appendChild(n); l.forEach(e => n.appendChild(e)); b.appendChild(q); });
    const r = document.createElement('div'); r.className = 'f81-r'; r.setAttribute('aria-hidden', 'true'); r.innerHTML = L.map((x, i) => `<i${i ? '' : ' class="c"'}></i>`).join('');
    const w = document.createElement('div'); w.className = 'f81-w'; w.append(b, r); if (L.length > 1 && !again) { const u = document.createElement('div'); u.className = 'f81-u'; u.setAttribute('aria-hidden', 'true'); u.innerHTML = ic('up', 22, 2.4); w.appendChild(u); }
    p.insertBefore(w, foot); feelHead(); fits(); if (of !== String(s.id)) at = 0; of = String(s.id); if (again && at) { b.classList.add('jump'); b.scrollTop = topOf(at); requestAnimationFrame(() => b.classList.remove('jump')); }
    // the letters may arrive a moment after the page (a workout ended right after the app was opened): measured once more then, and only if something is of another size
    const sig = () => b.clientHeight + '|' + [...b.querySelectorAll('.f81-n')].map(e => e.offsetHeight).join(); let was = sig(); const later = () => { if (!b.isConnected || sig() === was) return; const k = at; fits(); was = sig(); b.classList.add('jump'); b.scrollTop = topOf(k); requestAnimationFrame(() => b.classList.remove('jump')); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(later, 30)); setTimeout(later, 450);
    b.addEventListener('scroll', () => { const k = idx(); if (k === at) return; at = k; [...r.children].forEach((x, i) => x.classList.toggle('c', i === k)); const u = w.querySelector('.f81-u'); if (u && k) u.remove(); }, { passive: true });
  }
  const f0 = V.finish; V.finish = function (s, parts, again) {
    const r = f0.apply(this, arguments); if (C.on('a')) { try { wrap(s, !!again); } catch (e) { if (window.Diag168) window.Diag168.note('After a workout as cards: ' + e.message); } } return r;
  };
  window.After181 = { box, at: () => at, to: (k, smooth) => { const b = box(); if (b) b.scrollTo({ top: topOf(k), behavior: smooth && !calm() ? 'smooth' : 'auto' }); } };
})();
